import { useEffect, useState } from 'react'
import type { Account, PlayerProfile as Profile, PlayerStats } from '../../core/protocol'
import { api } from './api'

type Friends = { readonly players: readonly Profile[] }
export function PlayerProfile({ account, playerId, onOpen, onClose, onUpdated, onFriendsChanged }: {
  readonly account: Account; readonly playerId: string;
  readonly onOpen: (id: string) => void; readonly onClose: () => void;
  readonly onUpdated: (profile: Profile) => void;
  readonly onFriendsChanged?: (players: readonly Profile[]) => void;
}) {
  const [profile, setProfile] = useState<Profile>()
  const [stats, setStats] = useState<PlayerStats>()
  const [friends, setFriends] = useState<readonly Profile[]>([])
  const [label, setLabel] = useState('')
  const [bio, setBio] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [requestSent, setRequestSent] = useState(false)
  const own = playerId === account.id

  useEffect(() => {
    const state = { stopped: false }
    setProfile(undefined); setError(''); setMessage(''); setRequestSent(false)
    const load = async (initial: boolean) => {
      const [person, list] = await Promise.all([api<Profile>(`/players/${playerId}`), api<Friends>('/friends')])
      if (state.stopped) return
      if (!person.ok) { setError(person.error); return }
      setProfile(person.data)
      if (initial) { setLabel(person.data.label); setBio(person.data.bio) }
      if (list.ok) setFriends(list.data.players)
      if (!list.ok) setError(list.error)
    }
    void load(true)
    const timer = window.setInterval(() => { void load(false) }, 15000)
    return () => { state.stopped = true; window.clearInterval(timer) }
  }, [playerId])

  useEffect(() => {
    if (!own && !profile?.isFriend) { setStats(undefined); return }
    let stopped = false
    const endpoint = own ? '/profile/stats' : `/players/${playerId}/stats`
    void api<PlayerStats>(endpoint).then(reply => {
      if (!stopped) setStats(reply.ok ? reply.data : undefined)
    })
    return () => { stopped = true }
  }, [own, playerId, profile?.isFriend])

  const edit = async (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setMessage('')
    if (!/^[\p{L}\p{N} _-]{2,32}$/u.test(label.trim())) { setError('Use a 2–32 character name with letters, numbers, spaces, underscores or hyphens.'); return }
    setBusy(true)
    const reply = await api<Profile>('/profile', 'PUT', { label: label.trim(), bio })
    setBusy(false)
    if (!reply.ok) { setError(reply.error); return }
    setProfile(reply.data); onUpdated(reply.data); setMessage('Profile saved.')
  }
  const avatar = async (method: 'POST' | 'DELETE', body?: unknown) => {
    setBusy(true); setError(''); setMessage('')
    const reply = await api<Profile>('/profile/avatar', method, body)
    setBusy(false)
    if (!reply.ok) { setError(reply.error); return }
    setProfile(reply.data); onUpdated(reply.data); setMessage(method === 'POST' ? 'Avatar uploaded.' : 'Default avatar restored.')
  }
  const upload = (file: File | undefined) => {
    if (!file) return
    setError(''); setMessage('')
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 256 * 1024) { setError('Choose a PNG, JPEG or WebP of at most 256 KiB.'); return }
    setBusy(true)
    const reader = new FileReader()
    reader.onerror = () => { setBusy(false); setError('Could not read the image. Choose it again.') }
    reader.onload = () => { void avatar('POST', { dataUrl: reader.result }) }
    reader.readAsDataURL(file)
  }
  const friend = async (id: string, method: 'request' | 'DELETE') => {
    setBusy(true); setError(''); setMessage('')
    if (method === 'request') {
      const reply = await api<unknown>(`/friends/${id}/request`, 'POST')
      setBusy(false)
      if (!reply.ok) { setError(reply.error); return }
      setRequestSent(true)
      setMessage('Friend request sent. They must accept it before you become friends.')
      return
    }
    const reply = await api<Friends>(`/friends/${id}`, 'DELETE')
    setBusy(false)
    if (!reply.ok) { setError(reply.error); return }
    setFriends(reply.data.players)
    onFriendsChanged?.(reply.data.players)
    if (profile?.id === id) setProfile({ ...profile, isFriend: false })
    setMessage('Friend removed.')
  }

  return <section className="profile-area" aria-label="Player profiles">
    <div className="action-row profile-toolbar"><button className="secondary" onClick={onClose}>Back to game</button>{!own && <button className="secondary" onClick={() => onOpen(account.id)}>My profile</button>}</div>
    <p className="helper">Your room stays connected. A running round's timer continues while you view profiles.</p>
    {error && <p role="alert" className="import-error">{error}</p>}
    <p role="status" className="helper">{message}</p>
    <div className="profile-layout">
      <article className="card profile-main-card">
        {!profile ? <p>{error ? 'Profile unavailable.' : 'Loading profile…'}</p> : <>
          <header className="player-header profile-hero"><img className="player-avatar" src={profile.avatarUrl} alt={`${profile.label}'s avatar`} width={96} height={96} /><div><h2>{profile.label}</h2><p className={`profile-presence ${profile.online ? 'is-online' : 'is-offline'}`}>
              <span aria-hidden="true" />
              {profile.online ? 'Online' : 'Offline'}
            </p><p className="helper">Joined {new Date(profile.joinedAt).toLocaleDateString()}</p></div></header>
          {(own || profile.isFriend) && <section className="profile-stats" aria-label="Player statistics">
            <div className="profile-stats-heading">
              <h3>Performance Overview</h3>
              <span>Lifetime statistics</span>
            </div>
            <div className="profile-stats-grid">
              <article className="profile-stat-card">
                <span>Challenges Played</span>
                <strong>{stats?.gamesPlayed ?? "—"}</strong>
              </article>
              <article className="profile-stat-card">
                <span>Multiplayer Wins</span>
                <strong>{stats?.wins ?? "—"}</strong>
              </article>
              <article className="profile-stat-card">
                <span>Average Score</span>
                <strong>{stats ? Number(stats.averageScore.toFixed(2)) : "—"}</strong>
              </article>
              <article className="profile-stat-card">
                <span>Best Score</span>
                <strong>{stats?.bestScore == null ? "—" : Number.isInteger(stats.bestScore) ? stats.bestScore : Number(stats.bestScore.toFixed(2))}</strong>
                      </article>
            </div>
          </section>}
          {own ? <>
            <form className="profile-form" onSubmit={event => { void edit(event) }}>
              <label className="creator-field">Display name<input required minLength={2} maxLength={32} value={label} onChange={event => setLabel(event.target.value)} /></label>
              <label className="creator-field">Bio (optional, 280 characters)<textarea maxLength={280} rows={4} value={bio} onChange={event => setBio(event.target.value)} /></label>
              <button className="primary" disabled={busy}>Save profile</button>
            </form>
            <section className="control-group profile-avatar-settings" aria-label="Avatar settings"><h3>Avatar</h3><label className="creator-field">Upload image<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event => { upload(event.target.files?.[0]); event.target.value = '' }} /></label><p className="helper">PNG, JPEG or WebP, up to 256 KiB and four million pixels. Images are cropped square. Animated images are not supported.</p><button className="secondary" disabled={busy || profile.avatarUrl === '/default-avatar.svg'} onClick={() => { void avatar('DELETE') }}>Use default avatar</button></section>
          </> : <><p className="player-bio profile-bio">{profile.bio || 'This player has not added a bio.'}</p><button className={profile.isFriend ? 'secondary' : 'primary'} disabled={busy || (!profile.isFriend && requestSent)} onClick={() => { void friend(profile.id, profile.isFriend ? 'DELETE' : 'request') }}>{profile.isFriend ? 'Remove friend' : requestSent ? 'Request sent' : 'Add friend'}</button></>}
          {busy && <p role="status">Saving…</p>}
        </>}
      </article>
      <aside className="card profile-friends-card"><h2 className="profile-section-heading">Friends Network</h2><p className="helper">Friend requests must be accepted. Online status refreshes every 15 seconds.</p>
        <ul className="friend-list">{friends.map(person => <li key={person.id}><img className="friend-avatar" src={person.avatarUrl} alt="" width={40} height={40} /><div><button className="profile-link" onClick={() => onOpen(person.id)}>{person.label}</button><span className="friend-status">{person.online ? 'Online' : 'Offline'}</span></div><button className="secondary" disabled={busy} aria-label={`Remove ${person.label} from friends`} onClick={() => { void friend(person.id, 'DELETE') }}>Remove</button></li>)}</ul>
        {friends.length === 0 && <p>No friends yet. Open a room member's profile and send a friend request.</p>}

      </aside>
    </div>
  </section>
}
