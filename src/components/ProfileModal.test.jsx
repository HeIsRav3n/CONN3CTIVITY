import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { ProfileModal } from './ProfileModal'

const upsertMock = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }))

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({
      upsert: upsertMock,
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
        }),
      }),
    }),
  },
  userAvatarSrc: () => '/avatar.png',
}))

const user = {
  id: 'user-1',
  discord_id: '123456789',
  username: 'Tester',
  avatar_url: '/avatar.png',
}

// Regression test for H2: any signed-in user could previously set their own
// public role (e.g. "Founder") from this modal and have it displayed on the
// public map card. Role is now team-managed: the form shows it read-only
// and the upsert payload must not contain a role key at all.
describe('ProfileModal role handling (H2)', () => {
  it('shows the role read-only and never sends it in the upsert payload', async () => {
    render(<ProfileModal isOpen onClose={() => {}} user={user} />)

    // The role is displayed from the database, marked as team-assigned.
    expect(screen.getByText('Set by the team')).toBeTruthy()
    // No way to pick a role in the form any more (no Founder option).
    expect(screen.queryByText('Founder')).toBeNull()

    // Wait for the profile fetch to settle: the button reads "Saving..."
    // while it loads.
    const doneButton = await screen.findByText('Done')
    fireEvent.click(doneButton)

    await waitFor(() => expect(upsertMock).toHaveBeenCalled())
    const payload = upsertMock.mock.calls[0][0]
    expect(payload).not.toHaveProperty('role')
    // The editable fields still save.
    expect(payload).toHaveProperty('id', 'user-1')
    expect(payload).toHaveProperty('username', 'Tester')
  })
})
