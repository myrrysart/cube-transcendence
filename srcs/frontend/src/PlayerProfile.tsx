import { useEffect, useState } from 'react'
import type { Account, PlayerProfile as Profile, PlayerStats } from '../../core/protocol'
import { api, localizeApiError } from './api'
import { useLanguage } from './language/LanguageContext'

type Friends = { readonly players: readonly Profile[] }
export function PlayerProfile({ account, playerId, onOpen, onClose, onUpdated, onFriendsChanged }: {
  readonly account: Account; readonly playerId: string;
  readonly onOpen: (id: string) => void; readonly onClose: () => void;
  readonly onUpdated: (profile: Profile) => void;
  readonly onFriendsChanged?: (players: readonly Profile[]) => void;
}) {
  const { t, locale } = useLanguage()
  const [profile, setProfile] = useState<Profile>()
  const [stats, setStats] = useState<PlayerStats>()
  const [friends, setFriends] = useState<readonly Profile[]>([])
  const [label, setLabel] = useState('')
  const [bio, setBio] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [requestSent, setRequestSent] = useState(false)
  const [lookupId, setLookupId] = useState('')
  const own = playerId === account.id

  useEffect(() => {
    const state = { stopped: false }
    setProfile(undefined); setError(''); setMessage(''); setRequestSent(false)
    const load = async (initial: boolean) => {
      const [person, list] = await Promise.all([api<Profile>(`/players/${playerId}`), api<Friends>('/friends')])
      if (state.stopped) return
      if (!person.ok) { setError(localizeApiError(person.error, t)); return }
      setProfile(person.data)
      if (person.data.isFriend) {
        setRequestSent(false)
        setMessage(current => current === t('friendRequestSent') ? '' : current)
      }
      if (initial) { setLabel(person.data.label); setBio(person.data.bio) }
      if (list.ok) setFriends(list.data.players)
      if (!list.ok) setError(localizeApiError(list.error, t))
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
    if (!/^[\p{L}\p{N} _-]{2,32}$/u.test(label.trim())) { setError(t('nameValidation')); return }
    setBusy(true)
    const reply = await api<Profile>('/profile', 'PUT', { label: label.trim(), bio })
    setBusy(false)
    if (!reply.ok) { setError(localizeApiError(reply.error, t)); return }
    setProfile(reply.data); onUpdated(reply.data); setMessage(t('profileSaved'))
  }
  const avatar = async (method: 'POST' | 'DELETE', body?: unknown) => {
    setBusy(true); setError(''); setMessage('')
    const reply = await api<Profile>('/profile/avatar', method, body)
    setBusy(false)
    if (!reply.ok) { setError(localizeApiError(reply.error, t)); return }
    setProfile(reply.data); onUpdated(reply.data); setMessage(method === 'POST' ? t('avatarUploaded') : t('defaultAvatarRestored'))
  }
  const upload = (file: File | undefined) => {
    if (!file) return
    setError(''); setMessage('')
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 256 * 1024) { setError(t('avatarFileValidation')); return }
    setBusy(true)
    const reader = new FileReader()
    reader.onerror = () => { setBusy(false); setError(t('imageReadError')) }
    reader.onload = () => { void avatar('POST', { dataUrl: reader.result }) }
    reader.readAsDataURL(file)
  }
  const friend = async (id: string, method: 'request' | 'DELETE') => {
    setBusy(true); setError(''); setMessage('')
    if (method === 'request') {
      const reply = await api<unknown>(`/friends/${id}/request`, 'POST')
      setBusy(false)
      if (!reply.ok) { setError(localizeApiError(reply.error, t)); return }
      setRequestSent(true)
      setMessage(t('friendRequestSent'))
      return
    }
    const reply = await api<Friends>(`/friends/${id}`, 'DELETE')
    setBusy(false)
    if (!reply.ok) { setError(localizeApiError(reply.error, t)); return }
    setFriends(reply.data.players)
    onFriendsChanged?.(reply.data.players)
    if (profile?.id === id) setProfile({ ...profile, isFriend: false })
    setMessage(t('friendRemoved'))
  }

  return <section className="profile-area" aria-label={t("profileArea")}>
    <div className="action-row profile-toolbar"><button className="secondary" onClick={onClose}>{t("backToGame")}</button>{!own && <button className="secondary" onClick={() => onOpen(account.id)}>{t("myProfile")}</button>}</div>
    <p className="helper">{t("profileConnectionNote")}</p>
    {error && <p role="alert" className="import-error">{error}</p>}
    <p role="status" className="helper">{message}</p>
    <div className="profile-layout">
      <article className="card profile-main-card">
        {!profile ? <p>{error ? t('profileUnavailable') : t('loadingProfile')}</p> : <>
          <header className="player-header profile-hero"><img className="player-avatar" src={profile.avatarUrl} alt={t('avatarAlt').replace('{player}', profile.label)} width={96} height={96} /><div><h1>{profile.label}</h1><p className={`profile-presence ${profile.online ? 'is-online' : 'is-offline'}`}>
              <span aria-hidden="true" />
              {profile.online ? t('onlineStatus') : t('offlineStatus')}
            </p><p className="helper">{t("joined")} {new Date(profile.joinedAt).toLocaleDateString(locale)}</p></div></header>
          {(own || profile.isFriend) && <section className="profile-stats" aria-label={t("playerStatistics")}>
            <div className="profile-stats-heading">
              <h3>{t("performanceOverview")}</h3>
              <span>{t("lifetimeStatistics")}</span>
            </div>
            <div className="profile-stats-grid">
              <article className="profile-stat-card">
                <span>{t("challengesPlayed")}</span>
                <strong>{stats?.gamesPlayed ?? "—"}</strong>
              </article>
              <article className="profile-stat-card">
                <span>{t("multiplayerWins")}</span>
                <strong>{stats?.wins ?? "—"}</strong>
              </article>
              <article className="profile-stat-card">
                <span>{t("averageScore")}</span>
                <strong>{stats ? Number(stats.averageScore.toFixed(2)) : "—"}</strong>
              </article>
              <article className="profile-stat-card">
                <span>{t("bestScore")}</span>
                <strong>{stats?.bestScore == null ? "—" : Number.isInteger(stats.bestScore) ? stats.bestScore : Number(stats.bestScore.toFixed(2))}</strong>
                      </article>
            </div>
          </section>}
          {own && <div className="profile-player-id">
            <label>{t('playerIdLabel')}<input readOnly value={profile.id} onFocus={event => event.currentTarget.select()} /></label>
            <button type="button" className="secondary" onClick={() => {
              if (!navigator.clipboard) { setMessage(t('copyPlayerIdError')); return }
              void navigator.clipboard.writeText(profile.id).then(
                () => setMessage(t('playerIdCopied')),
                () => setMessage(t('copyPlayerIdError')),
              )
            }}>{t('copyId')}</button>
          </div>}
          {own ? <>
            <form className="profile-form" onSubmit={event => { void edit(event) }}>
              <label className="creator-field">{t("displayName")}<input required minLength={2} maxLength={32} value={label} onChange={event => setLabel(event.target.value)} /></label>
              <label className="creator-field">{t("bioOptional")}<textarea maxLength={280} rows={4} value={bio} onChange={event => setBio(event.target.value)} /></label>
              <p className="helper">{bio.length}/280</p>
              <button className="primary" disabled={busy}>{t("saveProfile")}</button>
            </form>
            <section className="control-group profile-avatar-settings" aria-label={t("avatarSettings")}><h3>{t("avatar")}</h3><label className="secondary avatar-upload-trigger"><span>{t('uploadImageButton')}</span><input className="sr-only" type="file" aria-label={t("uploadImage")} accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event => { upload(event.target.files?.[0]); event.target.value = '' }} /></label><p className="helper">{t("avatarRequirements")}</p><button className="secondary" disabled={busy || profile.avatarUrl === '/default-avatar.svg'} onClick={() => { void avatar('DELETE') }}>{t("useDefaultAvatar")}</button></section>
          </> : <><p className="player-bio profile-bio">{profile.bio || t('playerNoBio')}</p><button className={profile.isFriend ? 'secondary' : 'primary'} disabled={busy || (!profile.isFriend && requestSent)} onClick={() => { void friend(profile.id, profile.isFriend ? 'DELETE' : 'request') }}>{profile.isFriend ? t('removeFriend') : requestSent ? t('requestSent') : t('addFriend')}</button></>}
          {busy && <p role="status">{t("saving")}</p>}
        </>}
      </article>
      <aside className="card profile-friends-card"><h2 className="profile-section-heading">{t("friendsNetwork")}</h2><p className="helper">{t("friendNetworkNote")}</p>
        <form className="profile-form" onSubmit={event => { event.preventDefault(); onOpen(lookupId.trim()) }}>
          <label className="creator-field">{t('findPlayerId')}<input required value={lookupId} pattern="\s*[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\s*" onChange={event => setLookupId(event.target.value)} /></label>
          <button type="submit" className="secondary">{t('openPlayerProfile')}</button>
        </form>
        <ul className="friend-list">{friends.map(person => <li key={person.id}><img className="friend-avatar" src={person.avatarUrl} alt="" width={40} height={40} /><div><button className="profile-link" onClick={() => onOpen(person.id)}>{person.label}</button><span className="friend-status">{person.online ? t('onlineStatus') : t('offlineStatus')}</span></div><button className="secondary" disabled={busy} aria-label={t("removeFriendLabel").replace("{player}", person.label)} onClick={() => { void friend(person.id, 'DELETE') }}>{t("removeFriend")}</button></li>)}</ul>
        {friends.length === 0 && <p>{t("noFriendsYet")}</p>}

      </aside>
    </div>
  </section>
}
