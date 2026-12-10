import { useEffect, useState } from 'react'
import { Box, Sparkles } from 'lucide-react'
import type { Account, RoomView, PlayerProfile as Profile } from '../../core/protocol'
import { api } from './api'
import { RoundBoard } from './RoundBoard'
import { PlayerProfile } from './PlayerProfile'
import { RoomChat } from './RoomChat'

const roomKey = 'cube-room'
type FriendsReply = { readonly players: readonly Profile[] }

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
  return (
    <main className="login-screen relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10 font-sans text-foreground">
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
        className="pointer-events-none absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-primary/20 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -right-32 h-[32rem] w-[32rem] rounded-full bg-secondary/15 blur-[130px]"
      />

      <div className="login-content relative z-10 w-full max-w-md">
        <div className="login-brand mb-8 text-center">
          <div className="login-emblem mx-auto mb-5 grid h-20 w-20 place-items-center rounded-2xl border border-primary/40 bg-gradient-to-br from-primary/25 to-secondary/20 shadow-[0_0_45px_rgba(255,45,149,0.2)]">
            <div className="grid h-14 w-14 place-items-center rounded-xl border border-border bg-surface/90">
              <Box className="h-9 w-9 text-secondary" strokeWidth={1.7} />
            </div>
          </div>
          <h1 className="login-title font-display text-3xl font-black tracking-wider text-foreground sm:text-4xl">
            Cube<span className="text-primary">Arena</span>
          </h1>
          <p className="login-tagline mt-3 flex items-center justify-center gap-2 font-display text-xs font-bold tracking-[0.24em] text-secondary">
            <Sparkles className="h-4 w-4" />
            ENTER THE ARENA
            <Sparkles className="h-4 w-4" />
          </p>
        </div>

        <section className="login-card rounded-xl border border-primary/20 bg-surface/90 p-6 shadow-[0_4px_25px_rgba(0,0,0,0.2)] backdrop-blur-sm sm:p-8">
          <div className="mb-6">
            <p className="login-eyebrow mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-secondary">
              System Authentication
            </p>
            <h2 className="login-heading text-xl font-bold tracking-wide text-foreground">
              {signup ? 'Create Your Profile' : 'Welcome Back'}
            </h2>
            <p className="login-description mt-2 text-sm leading-relaxed text-muted">
              {signup
                ? 'Create your account and get ready to challenge other players.'
                : 'Sign in to enter the arena and continue your journey.'}
            </p>
          </div>

          <form onSubmit={onSubmit} className="login-form grid gap-5">
            {signup && (
              <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                Display Name
                <input
                  type="text"
                  autoComplete="nickname"
                  required
                  minLength={2}
                  maxLength={32}
                  value={label}
                  onChange={event => setLabel(event.target.value)}
                  placeholder="Your arena name"
                  className="login-input h-11 w-full rounded-md border border-border bg-background/80 px-3 text-sm font-medium normal-case tracking-normal text-foreground outline-none transition placeholder:text-muted/50 focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </label>
            )}

            <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">
              Email Address
              <input
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={event => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="login-input h-11 w-full rounded-md border border-border bg-background/80 px-3 text-sm font-medium normal-case tracking-normal text-foreground outline-none transition placeholder:text-muted/50 focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </label>

            <label className="grid gap-2 text-xs font-bold uppercase tracking-wider text-muted">
              Password
              <input
                type="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
                required
                minLength={15}
                maxLength={128}
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="15–128 characters"
                className="login-input h-11 w-full rounded-md border border-border bg-background/80 px-3 text-sm font-medium normal-case tracking-normal text-foreground outline-none transition placeholder:text-muted/50 focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <span className="text-[10px] font-medium normal-case tracking-normal text-muted">
                Password must contain 15–128 characters.
              </span>
            </label>

            {error && (
              <p
                role="alert"
                className="login-error rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs leading-relaxed text-red-400"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="login-submit mt-1 inline-flex h-12 items-center justify-center rounded-md bg-primary px-6 text-sm font-bold tracking-wider text-primary-foreground shadow-[0_0_20px_rgba(255,45,149,0.16)] transition-all duration-200 hover:bg-accent hover:shadow-[0_0_26px_rgba(255,45,149,0.28)] focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background disabled:pointer-events-none disabled:opacity-50"
            >
              {busy
                ? 'Please wait…'
                : signup
                  ? 'Create Account'
                  : 'Sign In'}
            </button>
          </form>

          <div className="login-divider relative my-6 flex items-center">
            <div className="h-px flex-1 bg-border" />
            <span className="px-3 font-mono text-[10px] uppercase tracking-widest text-muted">
              Or
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <button
            type="button"
            onClick={() => setSignup(!signup)}
            className="login-switch w-full rounded-md border border-border bg-surface-raised px-4 py-3 text-xs font-bold tracking-wide text-foreground transition hover:border-primary hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            {signup
              ? 'Already have an account? Sign In'
              : 'Create a New Account'}
          </button>
        </section>

        <p className="login-footnote mt-6 text-center font-mono text-[10px] uppercase tracking-widest text-muted/70">
          CubeArena · Your Arena Awaits
        </p>
      </div>
    </main>
  )
}

export type MultiplayerAccountActions = {
  openProfile: () => void
  signOut: () => void
}

export function Multiplayer({
  onBack,
  onAccountChange,
  onAccountActionsChange,
}: {
  onBack: () => void
  onAccountChange?: (account?: Account) => void
  onAccountActionsChange?: (actions?: MultiplayerAccountActions) => void
}) {
  const [account, setAccount] = useState<Account>()
  const [profileId, setProfileId] = useState<string>()
  const [checked, setChecked] = useState(false)
  const [signup, setSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [label, setLabel] = useState('')
  const [roomId, setRoomId] = useState<string | null>(() => localStorage.getItem(roomKey))
  const [room, setRoom] = useState<RoomView>()
  const [joinId, setJoinId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [connection, setConnection] = useState('Disconnected')
  const [friends, setFriends] = useState<readonly Profile[]>([])
  const [friendsError, setFriendsError] = useState('')

  useEffect(() => {
    void api<Account>('/auth/me').then(reply => {
      if (reply.ok) setAccount(reply.data)
      setChecked(true)
    })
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
          setError('Your session or room membership ended. Sign in or leave this room.')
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
        setError(reply.error)
        return
      }
      setRoom(reply.data)
      connect()
    })
    return () => {
      state.stopped = true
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
        setFriends(reply.data.players)
        setFriendsError('')
      } else {
        setFriendsError(reply.error)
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
      setError(reply.error)
      return
    }
    setAccount(reply.data)
    setRoom(undefined)
    setProfileId(undefined)
  }

  const act = async (path: string, body?: unknown) => {
    setBusy(true)
    setError('')
    const reply = await api<RoomView>(path, 'POST', body)
    setBusy(false)
    if (!reply.ok) {
      setError(reply.error)
      return
    }
    setRoom(reply.data)
    setRoomId(reply.data.roomId)
    localStorage.setItem(roomKey, reply.data.roomId)
  }

  const leave = async () => {
    if (roomId) {
      const reply = await api(`/rooms/${roomId}/leave`, 'POST')
      if (!reply.ok && reply.status !== 404 && reply.status !== 401) {
        setError(reply.error)
        return
      }
    }
    setRoomId(null)
    setRoom(undefined)
    localStorage.removeItem(roomKey)
    setError('')
  }

  const logout = async () => {
    if (roomId) await api(`/rooms/${roomId}/leave`, 'POST')
    const reply = await api('/auth/logout', 'POST')
    if (!reply.ok) {
      setError(reply.error)
      return
    }
    setAccount(undefined)
    setProfileId(undefined)
    setRoom(undefined)
    setRoomId(null)
    localStorage.removeItem(roomKey)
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
  const activeRound = !!room?.prompt && room.publication?.status !== 'complete'

  if (!checked) {
    return (
      <main className="grid min-h-screen place-items-center bg-background text-foreground">
        <p className="font-display text-xs tracking-[0.2em] text-secondary">
          RESTORING SESSION…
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
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-5 border-b border-border pb-5">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-secondary">
              Multiplayer · 1–4 players
            </p>
            <h1 className="text-2xl font-bold sm:text-3xl">
              Draw together. Compare afterward.
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted">
              Everyone receives the same prompt and server timer. Your strokes
              stay private until scoring.
            </p>
          </div>
          <button
            className="rounded-md border border-border bg-surface-raised px-4 py-2 text-sm font-bold transition hover:border-primary hover:text-primary"
            onClick={onBack}
          >
            Back to local tools
          </button>
        </header>

        {error && (
          <section className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4">
            <p role="alert" className="text-sm text-red-400">
              {error}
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
              setAccount({ id: person.id, label: person.label })
            }
          />
        )}

        <div hidden={!!profileId} className="multiplayer-dashboard">
          <section className="rounded-xl border border-primary/20 bg-surface/80 p-5 shadow-lg backdrop-blur-sm">
            {!roomId ? (
              <>
                <button
                  className="rounded-md bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:bg-accent disabled:opacity-50"
                  disabled={busy}
                  onClick={() => {
                    void act('/rooms')
                  }}
                >
                  Create room
                </button>
                <form
                  className="mt-5 flex flex-wrap items-end gap-3 border-t border-border pt-5"
                  onSubmit={event => {
                    event.preventDefault()
                    if (
                      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
                        joinId.trim(),
                      )
                    ) {
                      setError('Enter a complete room ID.')
                      return
                    }
                    void act(`/rooms/${joinId.trim()}/join`)
                  }}
                >
                  <label className="grid min-w-0 flex-1 gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                    Room ID
                    <input
                      required
                      aria-label="Room ID"
                      value={joinId}
                      onChange={event => setJoinId(event.target.value)}
                      className="h-11 min-w-0 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </label>
                  <button
                    className="rounded-md border border-border bg-surface-raised px-5 py-3 text-sm font-bold transition hover:border-primary disabled:opacity-50"
                    disabled={busy}
                  >
                    Join room
                  </button>
                </form>
              </>
            ) : (
              <>
                <p className="break-all text-sm">
                  Room ID: <strong>{roomId}</strong>
                </p>
                <p className="mt-2 text-sm text-muted">
                  {connection} · Share this ID with up to three other players.
                </p>
                <ul className="mt-4 grid gap-2">
                  {room?.members.map(member => (
                    <li
                      key={member.userId}
                      className="flex flex-wrap items-center gap-2 border-b border-border/70 py-2 text-sm"
                    >
                      <button
                        className="font-bold text-secondary underline-offset-4 hover:underline"
                        onClick={() => setProfileId(member.userId)}
                      >
                        {member.label}
                      </button>
                      {member.userId === account.id ? ' (you)' : ''}
                      {member.userId === room.hostId ? ' · host' : ''}
                      <span className="text-muted">
                        · {member.connected ? 'online' : 'offline'} ·{' '}
                        {member.ready ? 'ready' : 'not ready'}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-wrap gap-3 border-t border-border pt-5">
                  <button
                    className="rounded-md border border-border bg-surface-raised px-4 py-2 text-sm font-bold transition hover:border-primary disabled:opacity-50"
                    disabled={busy || activeRound || !room}
                    onClick={() => {
                      void act(`/rooms/${roomId}/ready`, {
                        ready: !me?.ready,
                      })
                    }}
                  >
                    {me?.ready ? 'Not ready' : 'Ready'}
                  </button>
                  {room?.hostId === account.id && (
                    <button
                      className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:bg-accent disabled:opacity-50"
                      disabled={
                        busy ||
                        activeRound ||
                        !room.members.every(member => member.ready)
                      }
                      onClick={() => {
                        void act(`/rooms/${roomId}/start`)
                      }}
                    >
                      Start round
                    </button>
                  )}
                  <button
                    className="text-sm font-bold text-muted hover:text-primary"
                    onClick={() => {
                      void leave()
                    }}
                  >
                    Leave room
                  </button>
                </div>
              </>
            )}
          </section>

          <aside className="card multiplayer-activity" aria-label="Player activity">
            <div className="multiplayer-activity-heading">
              <h2>Player Activity</h2>
              <span>YOUR NETWORK</span>
            </div>
            <div className="multiplayer-activity-stats">
              <div>
                <span>Active Players</span>
                <strong aria-label="Unavailable">—</strong>
              </div>
              <div>
                <span>Friends Online</span>
                <strong>{friends.filter(person => person.online).length}</strong>
              </div>
            </div>
            <div className="multiplayer-friends-heading">
              <h3>Friends Online</h3>
              <span>{friends.length} total</span>
            </div>
            {friendsError && <p className="helper" role="status">{friendsError}</p>}
            {friends.length > 0 ? (
              <ul className="multiplayer-friend-list">
                {friends.map(person => (
                  <li key={person.id}>
                    <img src={person.avatarUrl} alt="" width={34} height={34} />
                    <button type="button" onClick={() => setProfileId(person.id)}>{person.label}</button>
                    <span className={person.online ? 'is-online' : 'is-offline'}>
                      {person.online ? 'Online' : 'Offline'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              !friendsError && <p className="helper">No friends yet. Open a room member's profile to connect.</p>
            )}
            <p className="multiplayer-activity-note">Friend status refreshes every 15 seconds.</p>
          </aside>

          <div className="multiplayer-game-chat">
            <div>
              {room?.prompt && (
                <RoundBoard
                  key={room.prompt.roundId}
                  prompt={room.prompt}
                  publication={room.publication}
                  userId={account.id}
                />
              )}
            </div>
            {room ? (
              <RoomChat
                key={room.roomId}
                roomId={room.roomId}
                messages={room.messages}
                connected={connection === 'Connected'}
                onProfile={setProfileId}
              />
            ) : (
              <aside className="card multiplayer-chat-placeholder">
                <h2>Room chat</h2>
                <p className="helper">
                  Create or join a room to chat with its members. Messages are
                  shared with room participants.
                </p>
              </aside>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
