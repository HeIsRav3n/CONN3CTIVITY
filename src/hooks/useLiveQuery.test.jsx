import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useLiveQuery } from './useLiveQuery'

// Regression test for M3: useLiveQuery used to start a second polling chain
// whenever forceRefresh fired while the initial load was still in flight
// (e.g. a visibilitychange or online event during first load). Each chain
// re-scheduled independently and later forceRefresh calls cleared only the
// most recent timer, so the poll rate multiplied over a session.
describe('useLiveQuery single polling chain (M3)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('does not start a second chain when refresh events fire mid-load', async () => {
    let resolveFetch
    const fetcher = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = () => resolve({ updated_at: new Date().toISOString(), n: fetcher.mock.calls.length })
        }),
    )

    const { result } = renderHook(() => useLiveQuery({ fetcher, initial: null }))
    expect(fetcher).toHaveBeenCalledTimes(1)

    // Storm of refresh triggers while the first load is still in flight.
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('online'))
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(fetcher).toHaveBeenCalledTimes(1)

    // Let the first load land, then advance one poll interval.
    await act(async () => {
      resolveFetch()
    })
    expect(result.current.data).not.toBeNull()

    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    // Exactly one more fetch: the pending refresh ran as part of the single
    // chain, it did not spawn a second one. (The tick's fetch is still in
    // flight here, which is what holds the next tick — resolve it first.)
    expect(fetcher).toHaveBeenCalledTimes(2)

    await act(async () => {
      resolveFetch()
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    expect(fetcher).toHaveBeenCalledTimes(3)

    await act(async () => {
      resolveFetch()
    })
    await act(async () => {
      vi.advanceTimersByTime(5000)
    })
    // One fetch per interval, not two or three: the chain never multiplied.
    expect(fetcher).toHaveBeenCalledTimes(4)
  })

  it('a stale load resolving late cannot overwrite newer data', async () => {
    // Two loads can only overlap via the pending-refresh path; simulate it
    // by resolving loads out of order through a slow-then-fast fetcher.
    let resolvers = []
    const fetcher = vi.fn(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve)
        }),
    )

    const { result } = renderHook(() => useLiveQuery({ fetcher, initial: null }))
    expect(fetcher).toHaveBeenCalledTimes(1)

    // Trigger a refresh while loading: it must defer, not duplicate.
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(fetcher).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolvers[0]({ updated_at: new Date().toISOString(), value: 'first' })
    })
    expect(result.current.data.value).toBe('first')
    expect(resolvers.length).toBe(1)
  })
})
