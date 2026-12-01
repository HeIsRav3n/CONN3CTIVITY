import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  LIVE_BACKGROUND_POLL_MS,
  LIVE_POLL_MS,
  resolveDataStatus,
} from '../lib/api'

/**
 * Initial fetch + optional Supabase Realtime subscription + adaptive polling fallback.
 *
 * Single polling chain, guaranteed (M3): scheduling is guarded by a
 * `timerPending` flag, loads in flight are tracked by `loading`, and every
 * load carries a generation number — a stale response (an older load
 * resolving after a newer one) can never overwrite newer data.
 * `forceRefresh` while a load is in flight does not start a second chain;
 * it records a pending refresh that runs once the in-flight load lands.
 *
 * @param {object} options
 * @param {() => Promise<any>} options.fetcher
 * @param {(data: any) => string|null|undefined} [options.getUpdatedAt]
 * @param {string} [options.table] - Supabase table for postgres_changes
 * @param {(payload: object, prev: any) => any} [options.applyRealtime]
 * @param {any} [options.initial]
 * @param {boolean} [options.enabled]
 */
export function useLiveQuery({
  fetcher,
  getUpdatedAt = (data) => data?.updated_at ?? null,
  table = null,
  applyRealtime = null,
  initial = null,
  enabled = true,
}) {
  const [data, setData] = useState(initial)
  const [status, setStatus] = useState(initial != null ? 'cached' : 'offline')
  const [realtime, setRealtime] = useState(false)
  const dataRef = useRef(initial)
  const realtimeRef = useRef(false)
  const fetcherRef = useRef(fetcher)
  const applyRef = useRef(applyRealtime)
  const getUpdatedAtRef = useRef(getUpdatedAt)

  useEffect(() => { fetcherRef.current = fetcher }, [fetcher])
  useEffect(() => { applyRef.current = applyRealtime }, [applyRealtime])
  useEffect(() => { getUpdatedAtRef.current = getUpdatedAt }, [getUpdatedAt])
  useEffect(() => { dataRef.current = data }, [data])

  useEffect(() => {
    if (!enabled) return undefined

    let cancelled = false
    let timer = null
    let timerPending = false
    let loading = false
    let pendingRefresh = false
    let generation = 0
    let channel = null

    async function load() {
      // A load is already in flight: remember to refresh once it lands
      // instead of starting a second chain.
      if (loading) {
        pendingRefresh = true
        return
      }
      loading = true
      const gen = ++generation
      try {
        const next = await fetcherRef.current()
        // Stale guard: a newer load has already started, so this result
        // must not overwrite it. Also respect unmount.
        if (cancelled || gen !== generation) return
        dataRef.current = next
        setData(next)
        const hasData = Array.isArray(next) ? next.length > 0 : next != null
        const updatedAt = getUpdatedAtRef.current(next)
        setStatus(resolveDataStatus(updatedAt, { fetchedOk: true, hasData }))
      } catch {
        if (cancelled || gen !== generation) return
        const hasData = Array.isArray(dataRef.current)
          ? dataRef.current.length > 0
          : dataRef.current != null
        setStatus(resolveDataStatus(null, { fetchedOk: false, hasData }))
      } finally {
        loading = false
      }
    }

    const schedule = () => {
      if (cancelled || timerPending) return
      timerPending = true
      const delay = document.hidden ? LIVE_BACKGROUND_POLL_MS : LIVE_POLL_MS
      timer = setTimeout(async () => {
        timerPending = false
        await load()
        if (cancelled) return
        // A refresh was requested mid-load: run it now, then resume the
        // single chain. Otherwise schedule the next tick.
        if (pendingRefresh) {
          pendingRefresh = false
          await load()
          if (!cancelled) schedule()
        } else {
          schedule()
        }
      }, delay)
    }

    const forceRefresh = () => {
      if (cancelled) return
      if (loading) {
        pendingRefresh = true
        return
      }
      clearTimeout(timer)
      timerPending = false
      load().finally(() => {
        if (!cancelled) schedule()
      })
    }

    load().finally(() => {
      if (!cancelled) schedule()
    })

    document.addEventListener('visibilitychange', forceRefresh)
    window.addEventListener('online', forceRefresh)

    if (supabase && table) {
      channel = supabase
        .channel(`live:${table}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table },
          (payload) => {
            if (cancelled) return
            realtimeRef.current = true
            setRealtime(true)
            setStatus('live')
            if (typeof applyRef.current === 'function') {
              const next = applyRef.current(payload, dataRef.current)
              dataRef.current = next
              setData(next)
            } else {
              forceRefresh()
            }
          },
        )
        .subscribe((subStatus) => {
          if (subStatus === 'SUBSCRIBED') {
            realtimeRef.current = true
            setRealtime(true)
          }
          if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT' || subStatus === 'CLOSED') {
            realtimeRef.current = false
            setRealtime(false)
          }
        })
    }

    return () => {
      cancelled = true
      clearTimeout(timer)
      timerPending = false
      document.removeEventListener('visibilitychange', forceRefresh)
      window.removeEventListener('online', forceRefresh)
      if (channel) supabase?.removeChannel(channel)
    }
  }, [enabled, table])

  return { data, status, realtime, setData }
}
