import { useEffect, useState } from 'react'
import { Box, Sparkles, Eye, EyeOff } from 'lucide-react'
import {
  CHALLENGE_PROJECTIONS,
  CHALLENGE_STYLES,
  type Account,
  type RoomView,
  type RoundCloseRule,
  type RoundDurationSeconds,
  type PlayerProfile as Profile,
} from '../../core/protocol'
import { api, localizeApiError } from './api'
import { RoundBoard } from './RoundBoard'
import { PlayerProfile } from './PlayerProfile'
import { RoomChat } from './RoomChat'
import { LoginCubeArtwork } from './LoginCubeArtwork'
import { SelectMenu } from './SelectMenu'
import { useLanguage } from './language/LanguageContext'

const roomKey = 'cube-room'

function avatarInitials(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
  return (parts[0] ?? '??').slice(0, 2).toUpperCase().padEnd(2, '?')
}

function challengeSettingLabel(
  value: string,
  t: (key: string) => string,
  fallbackKey: 'anyStyle' | 'anyProjection',
): string {
  if (value === 'any') return t(fallbackKey)
  const key = value.startsWith('single-') || value.startsWith('row-') ||
    value.startsWith('stack-') || value.startsWith('subdivided-')
    ? `style_${value.replaceAll('-', '_')}`
    : `projection_${value.replaceAll('-', '_')}`
  return t(key)
}

type FriendsReply = { readonly players: readonly Profile[] }
type NotificationsReply = {
  readonly friendRequests: readonly { readonly id: string; readonly createdAt: string; readonly from: Profile }[]
  readonly roomInvites: readonly { readonly id: string; readonly roomId: string; readonly createdAt: string; readonly from: Profile }[]
}

function LoginScreen({
  signup,
  setSignup,
  email,
  setEmail,
  password,
  setPassword,
  label,
  setLabel,
  busy,
  error,
  onSubmit,
}: {
  signup: boolean
  setSignup: (value: boolean) => void
  email: string
  setEmail: (value: string) => void
  password: string
  setPassword: (value: string) => void
  label: string
  setLabel: (value: string) => void
  busy: boolean
  error: string
  onSubmit: (event: React.FormEvent) => void
}) {
  const [showPassword, setShowPassword] = useState(false)
  const { t } = useLanguage()

  return (
    <main id="main-content" className="login-screen relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10 font-sans text-foreground">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px)',
          backgroundSize: '55px 55px',
          maskImage: 'linear-gradient(to bottom, black, transparent 90%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-40 -top-40 h-[36rem] w-[36rem] rounded-full"
        style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--primary) 16%, transparent), transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -right-32 h-[40rem] w-[40rem] rounded-full"
        style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--secondary) 14%, transparent), transparent 70%)' }}
      />

      <div className="login-layout relative z-10 grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,1fr)_440px_minmax(0,1fr)]">
        <div className="login-cube login-cube-left" aria-hidden="true">
          <LoginCubeArtwork variant="single" />
        </div>
        <div className="login-content relative z-10 w-full max-w-md">
          <div className="login-brand mb-8 text-center">
            <div className="login-emblem relative mx-auto mb-5 grid h-20 w-20 place-items-center rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/25 to-secondary/20 shadow-[0_0_45px_rgba(255,45,149,0.2)]">
              <svg
                className="login-emblem-c"
                viewBox="0 0 80 80"
                aria-hidden="true"
              >
                <path d="M66 13H21Q13 13 13 21V59Q13 67 21 67H66" />
              </svg>
              <Box className="h-9 w-9 text-secondary" strokeWidth={1.7} />
            </div>
            <h1 className="login-title font-display text-3xl font-black tracking-wider text-foreground sm:text-4xl">
              CUBE<span className="text-primary">.ARENA</span>
            </h1>
            <p className="login-tagline mt-3 flex items-center justify-center gap-2 font-display text-xs font-bold tracking-[0.24em] text-secondary">
              <Sparkles className="h-4 w-4" />
              {t('loginTagline')}
              <Sparkles className="h-4 w-4" />
            </p>
            <p className="login-supporting-text mt-3 text-center text-xs leading-relaxed text-muted">
              {t('loginSupportingText')}
            </p>
          </div>

          <section className="login-card rounded-xl border border-primary/20 bg-surface p-6 shadow-[0_4px_25px_rgba(0,0,0,0.2)] sm:p-8">
            <div className="mb-6">
              <p className="login-eyebrow mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-secondary">
                {t('systemAuthentication')}
              </p>
              <h2 className="login-heading text-xl font-bold tracking-wide text-foreground">
                {signup ? t('createProfile') : t('welcomeBack')}
              </h2>
              <p className="login-description mt-2 text-sm leading-relaxed text-muted">
                {signup
                  ? t('signupDescription')
                  : t('signinDescription')}
              </p>
            </div>

            <form onSubmit={onSubmit} className="login-form grid gap-5">
              {signup && (
                <div className="grid gap-2">
                  <label htmlFor="auth-label" className="text-xs font-bold uppercase tracking-wider text-muted">
                    {t('displayName')}
                  </label>
                  <input
                    id="auth-label"
                    type="text"
                    autoComplete="nickname"
                    required
                    minLength={2}
                    maxLength={32}
                    value={label}
                    onChange={event => setLabel(event.target.value)}
                    placeholder={t("arenaName")}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'auth-label-hint auth-error' : 'auth-label-hint'}
                    className="login-input h-11 w-full rounded-md border border-border bg-background/80 px-3 text-sm font-medium normal-case tracking-normal text-foreground outline-none transition placeholder:text-muted/50 focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                  <span id="auth-label-hint" className="text-[10px] font-medium normal-case tracking-normal text-muted">
                    {t('displayNameHint')}
                  </span>
                </div>
              )}

              <div className="grid gap-2">
                <label htmlFor="auth-email" className="text-xs font-bold uppercase tracking-wider text-muted">
                  {t('emailAddress')}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'auth-error' : undefined}
                  className="login-input h-11 w-full rounded-md border border-border bg-background/80 px-3 text-sm font-medium normal-case tracking-normal text-foreground outline-none transition placeholder:text-muted/50 focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="grid gap-2">
                <label htmlFor="auth-password" className="text-xs font-bold uppercase tracking-wider text-muted">
                  {t('password')}
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={signup ? 'new-password' : 'current-password'}
                    required
                    minLength={8}
                    maxLength={128}
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    placeholder={t("passwordPlaceholder")}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'auth-password-hint auth-error' : 'auth-password-hint'}
                    className="login-input h-11 w-full rounded-md border border-border bg-background/80 px-3 pr-11 text-sm font-medium normal-case tracking-normal text-foreground outline-none transition placeholder:text-muted/50 focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(value => !value)}
                    aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                    className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted transition hover:text-primary"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                <span id="auth-password-hint" className="text-[10px] font-medium normal-case tracking-normal text-muted">
                  {t('passwordRequirement')}
                </span>
              </div>

              {error && (
                <p
                  id="auth-error"
                  role="alert"
                  className="login-error rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-400"
                >
                  <strong>⚠ {t('errorPrefix')}:</strong> {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="login-submit mt-1 inline-flex h-12 items-center justify-center rounded-md bg-primary px-6 text-sm font-bold tracking-wider text-primary-foreground shadow-[0_0_20px_rgba(255,45,149,0.16)] transition-all duration-200 hover:bg-accent hover:shadow-[0_0_26px_rgba(255,45,149,0.28)] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background disabled:pointer-events-none disabled:opacity-50"
              >
                {busy
                  ? t('pleaseWait')
                  : signup
                    ? t('createAccount')
                    : t('signIn')}
              </button>
            </form>

            <div className="login-divider relative my-6 flex items-center">
              <div className="h-px flex-1 bg-border" />
              <span className="px-3 font-mono text-[10px] uppercase tracking-widest text-muted">
                {t('or')}
              </span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <button
              type="button"
              onClick={() => setSignup(!signup)}
              className="login-switch w-full rounded-md border border-border bg-surface-raised px-4 py-3 text-xs font-bold tracking-wide text-foreground transition hover:border-primary hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {signup
                ? t('existingAccount')
                : t('newAccount')}
            </button>
          </section>

          <p className="login-footnote mt-6 text-center font-mono text-[10px] uppercase tracking-widest text-muted/70">
            {t('arenaAwaits')}
          </p>
        </div>
        <div aria-hidden="true" className="login-cube login-cube-right">
          <LoginCubeArtwork variant="stacked" />
        </div>
      </div>
    </main>
  )
}

export type MultiplayerAccountActions = {
  openProfile: () => void
  signOut: () => void
}

export function Multiplayer({
  onAccountChange,
  onAccountActionsChange,
}: {
  onAccountChange?: (account?: Account) => void
  onAccountActionsChange?: (actions?: MultiplayerAccountActions) => void
}) {
  const { t } = useLanguage()
  const [account, setAccount] = useState<Account>()
  const [profileId, setProfileId] = useState<string>()
  const [gameView, setGameView] = useState(false)
  const [checked, setChecked] = useState(false)
  const [signup, setSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [label, setLabel] = useState('')
  const [roomId, setRoomId] = useState<string | null>(() => localStorage.getItem(roomKey))
  const [room, setRoom] = useState<RoomView>()
  const [joinId, setJoinId] = useState('')
  const [roomIdCopied, setRoomIdCopied] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [connection, setConnection] = useState('Disconnected')
  const [friends, setFriends] = useState<readonly Profile[]>([])
  const [friendsError, setFriendsError] = useState('')
  const [notifications, setNotifications] = useState<NotificationsReply>({ friendRequests: [], roomInvites: [] })
  const [notificationError, setNotificationError] = useState('')
  const [settingsNotice, setSettingsNotice] = useState('')

  useEffect(() => {
    let cancelled = false

    void api<Profile>('/profile').then(reply => {
      if (cancelled) return

      if (reply.ok) {
        setAccount({
          id: reply.data.id,
          label: reply.data.label,
          avatarUrl: reply.data.avatarUrl,
        })
      }

      setChecked(true)
    })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    onAccountChange?.(account)
  }, [account, onAccountChange])

  useEffect(() => {
    if (!account || !roomId) return
    const state = {
      stopped: false,
      socket: undefined as WebSocket | undefined,
      timer: 0,
      attempts: 0,
    }
    const connect = () => {
      if (state.stopped) return
      setConnection('Connecting…')
      const socket = new WebSocket(
        `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/api/events?roomId=${encodeURIComponent(roomId)}`,
      )
      state.socket = socket
      socket.onopen = () => {
        state.attempts = 0
        setConnection('Connected')
      }
      socket.onmessage = event => {
        void Promise.resolve(String(event.data))
          .then(raw => {
            const snapshot = JSON.parse(raw) as {
              type: string
              room: RoomView
            }
            if (snapshot.type === 'room.snapshot') setRoom(snapshot.room)
          })
          .catch(() => socket.close(1002, 'Invalid server message.'))
      }
      socket.onerror = () => socket.close()
      socket.onclose = event => {
        if (state.stopped) return
        setConnection('Reconnecting…')
        if (event.code === 1008) {
          setError(t('errorSessionEnded'))
          setConnection('Disconnected')
          return
        }
        state.attempts += 1
        state.timer = window.setTimeout(
          connect,
          Math.min(5000, 500 * state.attempts),
        )
      }
    }
    void api<RoomView>(`/rooms/${roomId}`).then(reply => {
      if (state.stopped) return
      if (!reply.ok) {
        setError(localizeApiError(reply.error, t))
        return
      }
      setRoom(reply.data)
      connect()
    })
    const goOffline = () => {
      setConnection('Reconnecting…')
      state.socket?.close()
    }
    const goOnline = () => {
      if (state.socket?.readyState === WebSocket.OPEN) return
      clearTimeout(state.timer)
      state.attempts = 0
      connect()
    }
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      state.stopped = true
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
      clearTimeout(state.timer)
      state.socket?.close()
    }
  }, [account?.id, roomId])

  useEffect(() => {
    if (!account) {
      setFriends([])
      setFriendsError('')
      return
    }
    let stopped = false
    const loadFriends = async () => {
      const reply = await api<FriendsReply>('/friends')
      if (stopped) return
      if (reply.ok) {
        setFriends(prev => JSON.stringify(prev) === JSON.stringify(reply.data.players) ? prev : reply.data.players)
        setFriendsError('')
      } else {
        setFriendsError(localizeApiError(reply.error, t))
      }
    }
    void loadFriends()
    const friendsTimer = window.setInterval(() => { void loadFriends() }, 15000)
    return () => {
      stopped = true
      window.clearInterval(friendsTimer)
    }
  }, [account?.id])


  useEffect(() => {
    if (!account) {
      setNotifications({ friendRequests: [], roomInvites: [] })
      setNotificationError('')
      return
    }
    let stopped = false
    const loadNotifications = async () => {
      const reply = await api<NotificationsReply>('/notifications')
      if (stopped) return
      if (reply.ok) {
        setNotifications(prev => JSON.stringify(prev) === JSON.stringify(reply.data) ? prev : reply.data)
        setNotificationError('')
      } else {
        setNotificationError(localizeApiError(reply.error, t))
      }
    }
    void loadNotifications()
    const timer = window.setInterval(() => { void loadNotifications() }, 3000)
    return () => {
      stopped = true
      window.clearInterval(timer)
    }
  }, [account?.id])

  useEffect(() => {
    if (!account) return
    const touch = () => {
      void api('/profile/presence', 'POST')
    }
    touch()
    const timer = window.setInterval(touch, 15000)
    return () => window.clearInterval(timer)
  }, [account?.id])

  const authenticate = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (
      signup &&
      !/^[\p{L}\p{N} _-]{2,32}$/u.test(label.trim())
    ) {
      setError(
        'Use a 2–32 character name with letters, numbers, spaces, underscores or hyphens.',
      )
      return
    }
    setBusy(true)
    const reply = await api<Account>(
      `/auth/${signup ? 'signup' : 'login'}`,
      'POST',
      {
        email: email.trim(),
        password,
        ...(signup ? { label: label.trim() } : {}),
      },
    )
    setBusy(false)
    setPassword('')
    if (!reply.ok) {
      setError(localizeApiError(reply.error, t))
      return
    }
    const profileReply = await api<Profile>('/profile')
    setAccount(
      profileReply.ok
        ? {
            id: profileReply.data.id,
            label: profileReply.data.label,
            avatarUrl: profileReply.data.avatarUrl,
          }
        : reply.data,
    )
    setRoom(undefined)
    setProfileId(undefined)
  }

  const act = async (path: string, body?: unknown) => {
    setBusy(true)
    setError('')
    setSettingsNotice('')
    const reply = await api<RoomView>(path, 'POST', body)
    setBusy(false)
    if (!reply.ok) {
      setError(localizeApiError(reply.error, t))
      return
    }
    if (path.endsWith('/settings')) setSettingsNotice(t('settingsResetReady'))
    setRoom(reply.data)
    setRoomId(reply.data.roomId)
    localStorage.setItem(roomKey, reply.data.roomId)
  }

  const refreshNotifications = async () => {
    const reply = await api<NotificationsReply>('/notifications')
    if (reply.ok) setNotifications(prev => JSON.stringify(prev) === JSON.stringify(reply.data) ? prev : reply.data)
  }

  const updateSettings = async (
    body: Record<string, unknown>,
    optimistic: Partial<Pick<RoomView, 'challengeStyle' | 'challengeProjection' | 'roundDurationSeconds' | 'roundCloseRule'>>,
  ) => {
    if (!roomId || !room) return
    const previous = room
    setRoom({ ...room, ...optimistic })
    setError('')
    setSettingsNotice('')
    const reply = await api<RoomView>(`/rooms/${roomId}/settings`, 'POST', body)
    if (!reply.ok) {
      setRoom(previous)
      setError(localizeApiError(reply.error, t))
      return
    }
    setRoom(reply.data)
    setSettingsNotice(t('settingsResetReady'))
  }

  const acceptFriendRequest = async (id: string) => {
    setBusy(true)
    const reply = await api<unknown>(`/friend-requests/${id}/accept`, 'POST')
    setBusy(false)
    if (!reply.ok) { setError(localizeApiError(reply.error, t)); return }
    const list = await api<FriendsReply>('/friends')
    if (list.ok) setFriends(list.data.players)
    await refreshNotifications()
  }

  const declineFriendRequest = async (id: string) => {
    setBusy(true)
    const reply = await api<unknown>(`/friend-requests/${id}/decline`, 'POST')
    setBusy(false)
    if (!reply.ok) { setError(localizeApiError(reply.error, t)); return }
    await refreshNotifications()
  }

  const acceptRoomInvite = async (id: string) => {
    setBusy(true)
    setError('')
    const reply = await api<RoomView>(`/room-invitations/${id}/accept`, 'POST')
    setBusy(false)
    if (!reply.ok) { setError(localizeApiError(reply.error, t)); await refreshNotifications(); return }
    setRoom(reply.data)
    setRoomId(reply.data.roomId)
    localStorage.setItem(roomKey, reply.data.roomId)
    setGameView(false)
    await refreshNotifications()
  }

  const declineRoomInvite = async (id: string) => {
    setBusy(true)
    const reply = await api<unknown>(`/room-invitations/${id}/decline`, 'POST')
    setBusy(false)
    if (!reply.ok) { setError(localizeApiError(reply.error, t)); return }
    await refreshNotifications()
  }

  const inviteFriend = async (id: string) => {
    if (!roomId || gameView) return
    setBusy(true)
    setError('')
    const reply = await api<unknown>(`/rooms/${roomId}/invite`, 'POST', { userId: id })
    setBusy(false)
    if (!reply.ok) { setError(localizeApiError(reply.error, t)); return }
    setError('')
  }

  const leave = async () => {
    if (roomId) {
      const reply = await api(`/rooms/${roomId}/leave`, 'POST')
      if (!reply.ok && reply.status !== 404 && reply.status !== 401) {
        setError(localizeApiError(reply.error, t))
        return
      }
    }
    setRoomId(null)
    setRoom(undefined)
    localStorage.removeItem(roomKey)
    setError('')
    setSettingsNotice('')
  }

  const logout = async () => {
    if (roomId) await api(`/rooms/${roomId}/leave`, 'POST')
    const reply = await api('/auth/logout', 'POST')
    if (!reply.ok) {
      setError(localizeApiError(reply.error, t))
      return
    }
    setAccount(undefined)
    setProfileId(undefined)
    setGameView(false)
    setRoom(undefined)
    setRoomId(null)
    localStorage.removeItem(roomKey)
    setSignup(false)
    setEmail('')
    setPassword('')
    setLabel('')
    setError('')
    setSettingsNotice('')
  }

  useEffect(() => {
    onAccountActionsChange?.(
      account
        ? {
            openProfile: () => setProfileId(account.id),
            signOut: () => { void logout() },
          }
        : undefined,
    )
  }, [account, onAccountActionsChange, roomId])

  const me = room?.members.find(member => member.userId === account?.id)
  const activeRound = !!room?.prompt
  const roundInProgress = activeRound && room?.publication?.status !== 'complete'
  const allReady = !!room && room.members.every(member => member.ready)
  const returnLabel = room?.publication?.status === 'complete' ? t('viewRoundResults') : t('returnToActiveRound')

  const copyRoomId = async (value: string) => {
    const copied = await (navigator.clipboard?.writeText(value).then(() => true, () => false) ?? Promise.resolve(false))
    if (copied) return true
    const area = document.createElement('textarea')
    area.value = value
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.left = '-9999px'
    document.body.appendChild(area)
    area.select()
    const fallback = document.execCommand('copy')
    area.remove()
    return fallback
  }

  useEffect(() => {
    setGameView(activeRound)
  }, [activeRound, room?.prompt?.roundId])

  if (!checked) {
    return (
      <main className="grid min-h-screen place-items-center bg-background text-foreground">
        <p className="font-display text-xs tracking-[0.2em] text-secondary">
          {t('pleaseWait')}
        </p>
      </main>
    )
  }

  if (!account) {
    return (
      <LoginScreen
        signup={signup}
        setSignup={value => {
          setSignup(value)
          setError('')
        }}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        label={label}
        setLabel={setLabel}
        busy={busy}
        error={error}
        onSubmit={event => {
          void authenticate(event)
        }}
      />
    )
  }

  return (
    <main id="main-content" className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-6xl">
        {error && (
          <section className="multiplayer-error-banner mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4">
            <p role="alert" className="text-sm text-red-400">
              <strong>⚠ {t('errorPrefix')}:</strong> {error}
            </p>
          </section>
        )}

        {profileId && (
          <PlayerProfile
            key={profileId}
            account={account}
            playerId={profileId}
            onOpen={setProfileId}
            onClose={() => setProfileId(undefined)}
            onUpdated={person =>
              setAccount({ id: person.id, label: person.label, avatarUrl: person.avatarUrl })
            }
            onFriendsChanged={setFriends}
          />
        )}

        {!profileId && gameView && room?.prompt ? (
          <section className="multiplayer-game-view" aria-label={t("activeChallenge")}>
            <div className="multiplayer-game-view-header">
              <button type="button" onClick={() => setGameView(false)}>
                {t('backToLobby')}
              </button>
              <h1 className="multiplayer-game-title">{t('multiplayerChallenge')}</h1>
              {connection !== 'Connected' && (
                <span className="multiplayer-connection-badge" role="status" aria-live="polite">
                  {t(connection === 'Connecting…' ? 'connectionConnecting' : connection === 'Reconnecting…' ? 'connectionReconnecting' : 'connectionDisconnected')}
                </span>
              )}
            </div>
            <div className="multiplayer-game-content">
              <RoundBoard
                key={room.prompt.roundId}
                prompt={room.prompt}
                publication={room.publication}
                userId={account.id}
                onBackToLobby={() => setGameView(false)}
              />
              <aside className="multiplayer-game-sidebar" aria-label={t("roomChat")}>
                <RoomChat
                  key={room.roomId}
                  roomId={room.roomId}
                  messages={room.messages}
                  connected={connection === 'Connected'}
                  onProfile={setProfileId}
                />
              </aside>
            </div>
          </section>
        ) : (
          <div hidden={!!profileId} className="multiplayer-dashboard">
          <div className="multiplayer-main-column">
            <section className="multiplayer-lobby-panel">
              <div className="multiplayer-lobby-heading">
                <div>
                  <p className="multiplayer-eyebrow">{t('challengePlatform')}</p>
                  <h1>{t('multiplayerLobby')}</h1>
                  <p>{t('welcomePlayer').replace('{player}', account?.label ?? t('playerFallback'))}</p>
                </div>
              </div>

              {!roomId ? (
                <>
                <div className="multiplayer-lobby-actions">
                  <section className="multiplayer-action-card create-lobby-card">
                    <h2>{t('createLobby')}</h2>
                    <p>{t('createLobbyDescription')}</p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void act('/rooms')}
                    >
                      {busy ? t('creating') : t('createLobby')}
                    </button>
                  </section>

                  <section className="multiplayer-action-card join-lobby-card">
                    <h2>{t('joinLobby')}</h2>
                    <p>{t('joinLobbyDescription')}</p>
                    <form
                      onSubmit={event => {
                        event.preventDefault()
                        if (
                          !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(joinId.trim())
                        ) {
                          setError(t('enterCompleteRoomId'))
                          return
                        }
                        void act(`/rooms/${joinId.trim()}/join`)
                      }}
                    >
                      <input
                        required
                        aria-label={t("roomId")}
                        value={joinId}
                        onChange={event => setJoinId(event.target.value)}
                        placeholder={t("pasteRoomId")}
                      />
                      <button type="submit" disabled={busy || !joinId.trim()}>
                        {busy ? t('joining') : t('joinLobby')}
                      </button>
                    </form>
                  </section>
                </div>
                </>
              ) : (
                <div className="multiplayer-active-room">
                  <div className="multiplayer-room-id">
                    <span>{t('roomId').toUpperCase()}</span>
                    <div className="multiplayer-room-id-value">
                      <strong>{roomId}</strong>
                      <button
                        type="button"
                        className="multiplayer-copy-room-id"
                        onClick={() => {
                          void copyRoomId(roomId).then(copied => {
                            if (!copied) {
                              setError(t('copyRoomIdError'))
                              return
                            }
                            setRoomIdCopied(true)
                            window.setTimeout(() => setRoomIdCopied(false), 1800)
                          })
                        }}
                      >
                        {roomIdCopied ? t('roomIdCopied') : t('copyId')}
                      </button>
                    </div>
                    <span role="status" aria-live="polite">{t(connection === 'Connected' ? 'connectionConnected' : connection === 'Connecting…' ? 'connectionConnecting' : connection === 'Reconnecting…' ? 'connectionReconnecting' : 'connectionDisconnected')} · {t('shareRoomId')}</span>
                  </div>
                  <ul>
                    {room?.members.map(member => (
                      <li key={member.userId}>
                        <button type="button" onClick={() => setProfileId(member.userId)}>
                          {member.label}
                        </button>
                        {member.userId === account.id ? ' (' + t('you') + ')' : ''}
                        {member.userId === room.hostId ? ' · ' + t('host') : ''}
                        <span>
                          {' '}· {member.connected ? t('online') : t('offline')} · {member.ready ? t('ready').toLowerCase() : t('notReadyStatus')}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {room && (
                    <div className="multiplayer-challenge-settings">
                    <div>
                      <label id="room-challenge-style-label" htmlFor="room-challenge-style">{t("challengeStyle")}</label>
                      {room.hostId === account.id ? (
                        <SelectMenu<RoomView['challengeStyle']>
                          id="room-challenge-style"
                          labelledBy="room-challenge-style-label"
                          ariaLabel={t("challengeStyle")}
                          value={room.challengeStyle}
                          disabled={roundInProgress}
                          options={[
                            { value: 'any', label: t("anyStyle") },
                            ...CHALLENGE_STYLES.map(style => ({
                              value: style,
                              label: challengeSettingLabel(style, t, 'anyStyle'),
                            })),
                          ]}
                          onChange={style => {
                            void updateSettings({ style, projection: room.challengeProjection }, { challengeStyle: style })
                          }}
                        />
                      ) : (
                        <strong>{challengeSettingLabel(room.challengeStyle, t, 'anyStyle')}</strong>
                      )}
                    </div>
                    <div>
                      <label id="room-challenge-projection-label" htmlFor="room-challenge-projection">{t("projection")}</label>
                      {room.hostId === account.id ? (
                        <SelectMenu<RoomView['challengeProjection']>
                          id="room-challenge-projection"
                          labelledBy="room-challenge-projection-label"
                          ariaLabel={t("projection")}
                          value={room.challengeProjection}
                          disabled={roundInProgress}
                          options={[
                            { value: 'any', label: t("anyProjection") },
                            ...CHALLENGE_PROJECTIONS.map(projection => ({
                              value: projection,
                              label: challengeSettingLabel(projection, t, 'anyProjection'),
                            })),
                          ]}
                          onChange={projection => {
                            void updateSettings({ style: room.challengeStyle, projection }, { challengeProjection: projection })
                          }}
                        />
                      ) : (
                        <strong>{challengeSettingLabel(room.challengeProjection, t, 'anyProjection')}</strong>
                      )}
                    </div>
                    <div>
                      <label id="room-round-timer-label" htmlFor="room-round-timer">{t("roundTimer")}</label>
                      {room.hostId === account.id ? (
                        <SelectMenu<'15' | '30' | '60' | 'infinite'>
                          id="room-round-timer"
                          labelledBy="room-round-timer-label"
                          ariaLabel={t("roundTimer")}
                          value={room.roundDurationSeconds === null ? 'infinite' : String(room.roundDurationSeconds) as '15' | '30' | '60'}
                          disabled={roundInProgress}
                          options={[
                            { value: '15', label: '15s' },
                            { value: '30', label: '30s' },
                            { value: '60', label: '60s' },
                            { value: 'infinite', label: t("timerInfinite") },
                          ]}
                          onChange={raw => {
                            const durationSeconds: RoundDurationSeconds = raw === 'infinite' ? null : (Number(raw) as 15 | 30 | 60)
                            void updateSettings({ durationSeconds, closeRule: room.roundCloseRule }, { roundDurationSeconds: durationSeconds })
                          }}
                        />
                      ) : (
                        <strong>{room.roundDurationSeconds === null ? t("timerInfinite") : `${room.roundDurationSeconds}s`}</strong>
                      )}
                    </div>
                    <div>
                      <label id="room-close-rule-label" htmlFor="room-close-rule">{t("closeRoundOn")}</label>
                      {room.hostId === account.id ? (
                        <SelectMenu<RoundCloseRule>
                          id="room-close-rule"
                          labelledBy="room-close-rule-label"
                          ariaLabel={t("closeRoundOn")}
                          value={room.roundCloseRule}
                          disabled={roundInProgress}
                          options={[
                            { value: 'last_submission', label: t("closeRuleAllSubmitted") },
                            { value: 'first_submission', label: t("closeRuleFirstSubmission") },
                          ]}
                          onChange={closeRule => {
                            void updateSettings({ durationSeconds: room.roundDurationSeconds, closeRule }, { roundCloseRule: closeRule })
                          }}
                        />
                      ) : (
                        <strong>{room.roundCloseRule === 'first_submission' ? t("closeRuleFirstSubmission") : t("closeRuleAllSubmitted")}</strong>
                      )}
                    </div>
                    </div>
                  )}
                  <div className="multiplayer-room-actions">
                    <button
                      type="button"
                      disabled={busy || roundInProgress || !room}
                      onClick={() => void act(`/rooms/${roomId}/ready`, { ready: !me?.ready })}
                    >
                      {me?.ready ? t('notReady') : t('ready')}
                    </button>
                    {room?.hostId === account.id && (
                      <button
                        type="button"
                        disabled={busy || roundInProgress || !allReady}
                        onClick={() => void act(`/rooms/${roomId}/start`)}
                      >
                        {t('startRound')}
                      </button>
                    )}
                    {room?.prompt && !gameView && (
                      <button type="button" className="multiplayer-return-round" onClick={() => setGameView(true)}>
                        {returnLabel}
                      </button>
                    )}
                    <button type="button" onClick={() => void leave()}>
                      {t('leaveRoom')}
                    </button>
                  </div>
                  {room?.hostId === account.id && !roundInProgress && !allReady && (
                    <p className="helper">{t('startRoundNeedReady')}</p>
                  )}
                  {settingsNotice && <p className="helper" role="status" aria-live="polite">{settingsNotice}</p>}
                </div>
              )}
            </section>

            <section className="multiplayer-game-panel" aria-label={t("gameArena")}>
              <div className="multiplayer-game-placeholder">
                <div className="multiplayer-game-glow multiplayer-game-glow-one" />
                <div className="multiplayer-game-glow multiplayer-game-glow-two" />
                <div className="multiplayer-game-placeholder-content">
                  <div className="multiplayer-game-mark" aria-hidden="true">✦</div>
                  {!roomId ? (
                    <>
                      <h2>{t('howToPlayTitle')}</h2>
                      <ol className="multiplayer-how-to-play">
                        <li>{t('howToPlayStep1')}</li>
                        <li>{t('howToPlayStep2')}</li>
                        <li>{t('howToPlayStep3')}</li>
                      </ol>
                    </>
                  ) : (
                    <>
                      <h2>{t('yourGameSpace')}</h2>
                      <p>{roundInProgress ? t('roomSpaceInProgress') : allReady ? t('roomSpaceAllReady') : t('roomSpaceWaiting')}</p>
                      {room?.prompt && !gameView && (
                        <button type="button" className="multiplayer-return-round" onClick={() => setGameView(true)}>
                          {returnLabel}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </section>
          </div>

          <aside className="multiplayer-sidebar" aria-label={t("playerActivityChat")}>
            <section className="card multiplayer-notifications" aria-label={t("notifications")}>
              <div className="multiplayer-friends-heading">
                <h2>{t('notifications')}</h2>
                <span role="status" aria-live="polite">{notifications.friendRequests.length + notifications.roomInvites.length}</span>
              </div>
              {notificationError && <p className="helper" role="status">{notificationError}</p>}
              {notifications.friendRequests.map(item => (
                <div className="multiplayer-notification-item" key={`friend-${item.id}`}>
                  <span><strong>{item.from.label}</strong> {t('friendRequestReceived')}</span>
                  <div className="multiplayer-notification-actions">
                    <button type="button" disabled={busy} onClick={() => void acceptFriendRequest(item.id)}>{t('accept')}</button>
                    <button type="button" className="secondary" disabled={busy} onClick={() => void declineFriendRequest(item.id)}>{t('decline')}</button>
                  </div>
                </div>
              ))}
              {notifications.roomInvites.map(item => (
                <div className="multiplayer-notification-item" key={`room-${item.id}`}>
                  <span><strong>{item.from.label}</strong> {t('roomInviteReceived')}</span>
                  <div className="multiplayer-notification-actions">
                    <button type="button" disabled={busy} onClick={() => void acceptRoomInvite(item.id)}>{t('joinLobbyAction')}</button>
                    <button type="button" className="secondary" disabled={busy} onClick={() => void declineRoomInvite(item.id)}>{t('decline')}</button>
                  </div>
                </div>
              ))}
              {notifications.friendRequests.length === 0 && notifications.roomInvites.length === 0 &&
                !notificationError && <p className="helper">{t('allCaughtUp')}</p>}
            </section>

            <section className="card multiplayer-activity" aria-label={t("friendsOnline")}>
              <div className="multiplayer-friends-heading">
                <h2>{t('friendsOnline')}</h2>
                <span role="status" aria-live="polite">{friends.filter(person => person.online).length} {t('onlineStatus')}</span>
              </div>
              {friendsError && <p className="helper" role="status">{friendsError}</p>}
              {friends.filter(person => person.online).length > 0 ? (
                <ul className="multiplayer-friend-list">
                  {friends.filter(person => person.online).map(person => (
                    <li className="multiplayer-friend-row" key={person.id}>
                      {person.avatarUrl && person.avatarUrl !== '/default-avatar.svg' ? (
                        <img src={person.avatarUrl} alt="" width={34} height={34} />
                      ) : (
                        <span className="multiplayer-friend-avatar-fallback" aria-hidden="true">
                          {avatarInitials(person.label)}
                        </span>
                      )}
                      <button type="button" className="multiplayer-friend-name" onClick={() => setProfileId(person.id)}>{person.label}</button>
                      {roomId && !gameView && !room?.members.some(member => member.userId === person.id)
                        ? <button type="button" className="multiplayer-invite-button" disabled={busy} onClick={() => void inviteFriend(person.id)}>{t('invite')}</button>
                        : <span className="is-online">{t('online')}</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                !friendsError && <p className="helper">{t('noFriendsOnline')}</p>
              )}
            </section>

            {room ? (
              <RoomChat
                key={room.roomId}
                roomId={room.roomId}
                messages={room.messages}
                connected={connection === 'Connected'}
                onProfile={setProfileId}
              />
            ) : null}
          </aside>
        </div>
        )}
      </div>
    </main>
  )
}
