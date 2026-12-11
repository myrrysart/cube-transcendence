import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Camera, Copy, Trash2, UserPlus, Users } from 'lucide-react';
import type { Account, PlayerProfile } from '../../core/protocol';
import { api } from './api';
import { Avatar } from './components/ui/Avatar';
import { Badge } from './components/ui/Badge';
import { Button } from './components/ui/Button';
import { Card } from './components/ui/Card';

type FriendsReply = { readonly players: readonly PlayerProfile[] };

export function ProfilePage({
  account,
  playerId,
  onOpenProfile,
  onClose,
  onUpdated,
}: {
  readonly account: Account;
  readonly playerId: string;
  readonly onOpenProfile: (id: string) => void;
  readonly onClose: () => void;
  readonly onUpdated: (profile: PlayerProfile) => void;
}) {
  const [profile, setProfile] = useState<PlayerProfile>();
  const [friends, setFriends] = useState<readonly PlayerProfile[]>([]);
  const [label, setLabel] = useState('');
  const [bio, setBio] = useState('');
  const [lookup, setLookup] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const own = playerId === account.id;

  useEffect(() => {
    const state = { stopped: false };
    setProfile(undefined);
    setError('');
    setNotice('');

    const load = async (initial: boolean) => {
      const [person, list] = await Promise.all([
        api<PlayerProfile>(`/players/${encodeURIComponent(playerId)}`),
        api<FriendsReply>('/friends'),
      ]);
      if (state.stopped) return;
      if (!person.ok) {
        setError(person.error);
        return;
      }
      setProfile(person.data);
      if (initial) {
        setLabel(person.data.label);
        setBio(person.data.bio);
      }
      if (list.ok) setFriends(list.data.players);
      if (!list.ok) setError(list.error);
    };

    void load(true);
    const timer = window.setInterval(() => { void load(false); }, 15000);
    return () => {
      state.stopped = true;
      window.clearInterval(timer);
    };
  }, [playerId]);

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!/^[\p{L}\p{N} _-]{2,32}$/u.test(label.trim())) {
      setError('Use a 2–32 character name with letters, numbers, spaces, underscores or hyphens.');
      return;
    }
    setBusy(true);
    const reply = await api<PlayerProfile>('/profile', 'PUT', { label: label.trim(), bio });
    setBusy(false);
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    setProfile(reply.data);
    onUpdated(reply.data);
    setNotice('Profile saved.');
  };

  const updateAvatar = async (method: 'POST' | 'DELETE', body?: unknown) => {
    setBusy(true);
    setError('');
    setNotice('');
    const reply = await api<PlayerProfile>('/profile/avatar', method, body);
    setBusy(false);
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    setProfile(reply.data);
    onUpdated(reply.data);
    setNotice(method === 'POST' ? 'Avatar uploaded.' : 'Default avatar restored.');
  };

  const uploadAvatar = (file: File | undefined) => {
    if (!file) return;
    setError('');
    setNotice('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 256 * 1024) {
      setError('Choose a PNG, JPEG or WebP of at most 256 KiB.');
      return;
    }
    setBusy(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setBusy(false);
      setError('Could not read the image. Choose it again.');
    };
    reader.onload = () => { void updateAvatar('POST', { dataUrl: reader.result }); };
    reader.readAsDataURL(file);
  };

  const toggleFriend = async (id: string, method: 'PUT' | 'DELETE') => {
    setBusy(true);
    setError('');
    setNotice('');
    const reply = await api<FriendsReply>(`/friends/${encodeURIComponent(id)}`, method);
    setBusy(false);
    if (!reply.ok) {
      setError(reply.error);
      return;
    }
    setFriends(reply.data.players);
    if (profile?.id === id) setProfile({ ...profile, isFriend: method === 'PUT' });
    setNotice(method === 'PUT' ? 'Friend added to your list.' : 'Friend removed from your list.');
  };

  const openById = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = lookup.trim().toLowerCase();
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(cleaned)) {
      setError('Enter a complete player ID.');
      return;
    }
    setLookup('');
    onOpenProfile(cleaned);
  };

  const copyPlayerId = () => {
    if (!profile || !navigator.clipboard) return;
    void navigator.clipboard.writeText(profile.id).then(() => setNotice('Player ID copied.'));
  };

  return (
    <section className="mx-auto max-w-5xl space-y-4 py-2" aria-label="Player profiles">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            <ArrowLeft size={14} className="mr-1.5" />
            Back to Arena
          </Button>
          {!own && (
            <Button type="button" variant="secondary" size="sm" onClick={() => onOpenProfile(account.id)}>
              My Profile
            </Button>
          )}
        </div>
        <p className="text-xs text-muted">
          Your room stays connected while viewing profiles.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
          {error}
        </p>
      )}
      {notice && !error && (
        <p role="status" className="rounded-lg border border-secondary/30 bg-secondary/10 p-3 text-xs text-secondary">
          {notice}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          {!profile ? (
            <p className="text-sm text-muted">{error ? 'Profile unavailable.' : 'Loading profile…'}</p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar src={profile.avatarUrl} fallback={profile.label.slice(0, 2).toUpperCase()} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-foreground">{profile.label}</h2>
                    <Badge variant={profile.online ? 'success' : 'warning'}>
                      {profile.online ? 'Online' : 'Offline'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Joined {new Date(profile.joinedAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono">
                <span className="break-all text-muted">
                  Player ID: <strong className="text-foreground">{profile.id}</strong>
                </span>
                <Button type="button" variant="ghost" size="sm" onClick={copyPlayerId}>
                  <Copy size={13} className="mr-1" /> Copy
                </Button>
              </div>

              {own ? (
                <>
                  <form onSubmit={(event) => { void saveProfile(event); }} className="space-y-3">
                    <label className="block">
                      <span className="mb-1 block font-mono text-xs uppercase tracking-wider text-muted">
                        Display Name
                      </span>
                      <input
                        required
                        minLength={2}
                        maxLength={32}
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-mono text-xs uppercase tracking-wider text-muted">
                        Bio ({bio.length}/280)
                      </span>
                      <textarea
                        maxLength={280}
                        rows={3}
                        value={bio}
                        onChange={(event) => setBio(event.target.value)}
                        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                    </label>

                    <Button type="submit" variant="primary" isLoading={busy}>
                      Save Profile
                    </Button>
                  </form>

                  <div className="space-y-3 border-t border-border pt-4">
                    <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-foreground">
                      <Camera size={14} className="text-secondary" />
                      Avatar
                    </h3>
                    <input
                      type="file"
                      aria-label="Upload avatar"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={busy}
                      onChange={(event) => {
                        uploadAvatar(event.target.files?.[0]);
                        event.target.value = '';
                      }}
                      className="block w-full text-xs text-muted file:mr-3 file:rounded-md file:border file:border-border file:bg-surface-raised file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-foreground hover:file:border-primary"
                    />
                    <p className="text-xs text-muted">
                      PNG, JPEG or WebP up to 256 KiB (cropped square; no animations).
                    </p>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={busy || profile.avatarUrl === '/default-avatar.svg'}
                      onClick={() => void updateAvatar('DELETE')}
                    >
                      Use Default Avatar
                    </Button>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <p className="whitespace-pre-wrap rounded-lg border border-border bg-background p-3 text-sm text-foreground">
                    {profile.bio || 'This player has not added a bio.'}
                  </p>
                  <Button
                    type="button"
                    variant={profile.isFriend ? 'danger' : 'primary'}
                    disabled={busy}
                    onClick={() => void toggleFriend(profile.id, profile.isFriend ? 'DELETE' : 'PUT')}
                  >
                    {profile.isFriend ? (
                      <>
                        <Trash2 size={14} className="mr-1.5" /> Remove Friend
                      </>
                    ) : (
                      <>
                        <UserPlus size={14} className="mr-1.5" /> Add Friend
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between border-b border-border pb-3">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-foreground">
              <Users size={16} className="text-primary" />
              Your Friends ({friends.length})
            </h2>
            <span className="font-mono text-[10px] text-muted">15s refresh</span>
          </div>

          <p className="mb-4 text-xs text-muted">
            Personal friends list — adding someone does not add you to their list.
          </p>

          {friends.length === 0 ? (
            <p className="mb-4 rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted">
              No friends yet. Open a room member&apos;s profile or look up a player ID below.
            </p>
          ) : (
            <ul className="mb-5 space-y-2">
              {friends.map((person) => (
                <li
                  key={person.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={person.avatarUrl} fallback={person.label.slice(0, 2).toUpperCase()} size="sm" />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(person.id)}
                        className="block truncate text-sm font-semibold text-foreground hover:text-primary"
                      >
                        {person.label}
                      </button>
                      <span className={`text-[11px] font-mono ${person.online ? 'text-emerald-400' : 'text-muted'}`}>
                        {person.online ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    aria-label={`Remove ${person.label} from friends`}
                    onClick={() => void toggleFriend(person.id, 'DELETE')}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={openById} className="space-y-2 border-t border-border pt-4">
            <label className="block">
              <span className="mb-1 block font-mono text-xs uppercase tracking-wider text-muted">
                Open Player by ID
              </span>
              <input
                required
                value={lookup}
                onChange={(event) => setLookup(event.target.value)}
                placeholder="Paste player UUID…"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </label>
            <Button type="submit" variant="secondary" size="sm">
              Open Profile
            </Button>
          </form>
        </Card>
      </div>
    </section>
  );
}
