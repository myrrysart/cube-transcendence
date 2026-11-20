import { useState } from 'react';
import type { FormEvent, ChangeEvent } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import {
  Trophy,
  User,
  Mail,
  Camera,
  UserPlus,
  Trash2,
  Target,
  Swords,
  Pencil,
  Users,
  Award,
} from 'lucide-react';

export interface RetryChallenge {
  challenge: string;
  mode: 'Solo' | 'Multiplayer';
  players: number;
}

interface ProfileProps {
  userId?: string | null;
  currentUserId: string;
  currentUserName: string;
  friendStatus?: 'pending' | 'friends';
  onAddFriend: (userId: string) => void;
  onRetryChallenge: (challenge: RetryChallenge) => void;
}

interface Friend {
  id: string;
  name: string;
  status: 'Online' | 'In Match' | 'Offline';
}

interface Match {
  id: number;
  challenge: string;
  result: 'WIN' | 'LOSS';
  score: string;
  players: number;
  mode: 'Solo' | 'Multiplayer';
  date: string;
}

export default function Profile({
  userId,
  currentUserId,
  currentUserName,
  friendStatus,
  onAddFriend,
  onRetryChallenge,
}: ProfileProps) {
  const playerNames: Record<string, string> = {
    '2': 'Anna',
    '3': 'Wassem',
    '4': 'Himel',
    '5': 'Alex',
    '6': 'Sarah',
    '7': 'Daniel',
    '8': 'Maya',
    '9': 'Oliver',
    '10': 'Liam',
    '11': 'Sophia',
  };

  const isOwnProfile = !userId || userId === currentUserId;

  const usernameForProfile = isOwnProfile
    ? currentUserName
    : playerNames[userId || ''] || `Player_${userId}`;

  const [username, setUsername] = useState(usernameForProfile);
  const [email, setEmail] = useState(
    isOwnProfile ? 'antor@hive.fi' : 'player@cubechallenge.game'
  );
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const [friends, setFriends] = useState<Friend[]>([
    { id: '2', name: 'Anna', status: 'Online' },
    { id: '3', name: 'Wassem', status: 'In Match' },
    { id: '4', name: 'Himel', status: 'Offline' },
  ]);

  const [newFriendName, setNewFriendName] = useState('');

  const stats = {
    challenges: 54,
    wins: 42,
    losses: 12,
    winRate: '77.8%',
    bestScore: '96.4%',
    averageScore: '84.2%',
    soloRounds: 18,
    multiplayerRounds: 36,
  };

  const matchHistory: Match[] = [
    {
      id: 1,
      challenge: 'Cube Structure #104',
      result: 'WIN',
      score: '94.8%',
      players: 4,
      mode: 'Multiplayer',
      date: '2026-11-08',
    },
    {
      id: 2,
      challenge: 'Cube Structure #103',
      result: 'WIN',
      score: '91.2%',
      players: 2,
      mode: 'Multiplayer',
      date: '2026-11-06',
    },
    {
      id: 3,
      challenge: 'Cube Structure #102',
      result: 'LOSS',
      score: '68.5%',
      players: 4,
      mode: 'Multiplayer',
      date: '2026-11-04',
    },
    {
      id: 4,
      challenge: 'Cube Structure #101',
      result: 'WIN',
      score: '96.4%',
      players: 1,
      mode: 'Solo',
      date: '2026-11-02',
    },
  ];

  const handleProfileUpdate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsEditing(false);
  };

  const handleAddFriend = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const name = newFriendName.trim();

    if (!name) return;

    setFriends([
      ...friends,
      {
        id: Date.now().toString(),
        name,
        status: 'Online',
      },
    ]);

    setNewFriendName('');
  };

  const removeFriend = (id: string) => {
    setFriends(friends.filter((friend) => friend.id !== id));
  };

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onloadend = () => {
      setAvatarUrl(reader.result as string);
    };

    reader.readAsDataURL(file);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 pb-12">
      {/* Profile Header */}
      <Card className="relative overflow-hidden border border-fuchsia-500/20 bg-[#160f2b]/90 p-8 shadow-[0_0_35px_rgba(217,70,239,0.08)] backdrop-blur-md">
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-fuchsia-500/10 blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-cyan-500/10 blur-[100px]" />

        <div className="relative z-10 flex flex-col items-center gap-6 md:flex-row">
          {/* Avatar */}
          <div className="group relative">
            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 border-fuchsia-400 bg-[#0b0718] shadow-[0_0_25px_rgba(217,70,239,0.3)]">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Player avatar"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Avatar
                  fallback={username.substring(0, 2).toUpperCase()}
                  size="lg"
                  className="h-full w-full text-2xl"
                />
              )}
            </div>

            {isOwnProfile && (
              <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center rounded-full bg-[#0b0718]/80 text-xs font-mono text-fuchsia-300 opacity-0 transition-opacity group-hover:opacity-100">
                <Camera size={20} className="mb-1" />
                <span>UPLOAD</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Player Details */}
          <div className="flex-1 space-y-2 text-center md:text-left">
            <div className="flex flex-col items-center gap-3 md:flex-row">
              <h1 className="font-display text-2xl font-black tracking-wider text-white">
                {username}
              </h1>
              <Badge variant="success">Cube Challenger</Badge>
            </div>

            <p className="font-mono text-xs text-purple-300/60">
              Player ID: #{userId || currentUserId} // CubeArena Multiplayer
            </p>

            <div className="flex flex-wrap justify-center gap-4 pt-2 font-mono text-xs text-purple-100/80 md:justify-start">
              <span className="flex items-center gap-1.5">
                <Trophy size={14} className="text-fuchsia-400" />
                {stats.wins} Victories
              </span>

              <span className="flex items-center gap-1.5">
                <Target size={14} className="text-cyan-400" />
                Best Score: {stats.bestScore}
              </span>
            </div>
          </div>

          {/* Profile Actions */}
          {isOwnProfile ? (
            <Button
              variant={isEditing ? 'secondary' : 'primary'}
              size="sm"
              onClick={() => setIsEditing(!isEditing)}
            >
              {isEditing ? 'Cancel Edit' : 'Edit Profile'}
            </Button>
          ) : (
            <Button
              variant={friendStatus ? 'secondary' : 'primary'}
              size="sm"
              disabled={!!friendStatus}
              onClick={() => userId && onAddFriend(userId)}
            >
              <UserPlus size={14} className="mr-2" />
              {friendStatus === 'friends'
                ? 'Friends'
                : friendStatus === 'pending'
                  ? 'Request Pending'
                  : 'Add Friend'}
            </Button>
          )}
        </div>
      </Card>

      {/* Main Profile Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Player Information and Statistics */}
        <Card className="space-y-6 border border-fuchsia-500/15 bg-[#160f2b]/80 p-6 backdrop-blur-md lg:col-span-2">
          <h3 className="border-b border-fuchsia-500/20 pb-2 font-mono text-xs font-bold uppercase tracking-widest text-fuchsia-400">
            Player Information
          </h3>

          {isEditing ? (
            <form
              onSubmit={handleProfileUpdate}
              className="space-y-4 font-mono text-xs"
            >
              <div>
                <label className="mb-1 block uppercase text-purple-300/70">
                  Player Name
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-lg border border-fuchsia-500/20 bg-[#0b0718] p-3 text-white outline-none transition-colors focus:border-fuchsia-400 focus:ring-1 focus:ring-fuchsia-400/30"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block uppercase text-purple-300/70">
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-fuchsia-500/20 bg-[#0b0718] p-3 text-white outline-none transition-colors focus:border-fuchsia-400 focus:ring-1 focus:ring-fuchsia-400/30"
                  required
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="w-full"
              >
                Save Changes
              </Button>
            </form>
          ) : (
            <div className="space-y-4 font-mono text-xs">
              <div className="flex items-center justify-between rounded-lg border border-fuchsia-500/10 bg-[#0b0718]/80 p-3">
                <span className="flex items-center gap-2 text-purple-300/60">
                  <User size={14} className="text-fuchsia-400" />
                  Player Name
                </span>
                <span className="text-white">{username}</span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-fuchsia-500/10 bg-[#0b0718]/80 p-3">
                <span className="flex items-center gap-2 text-purple-300/60">
                  <Mail size={14} className="text-cyan-400" />
                  Email
                </span>
                <span className="text-white">{email}</span>
              </div>
            </div>
          )}

          {/* Game Statistics */}
          <div className="space-y-4 border-t border-fuchsia-500/15 pt-4">
            <h4 className="font-mono text-xs font-bold uppercase tracking-widest text-fuchsia-400">
              Challenge Statistics
            </h4>

            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="rounded-xl border border-fuchsia-500/15 bg-[#0b0718]/80 p-4 text-center font-mono">
                <p className="text-[10px] uppercase text-purple-300/50">
                  Challenges
                </p>
                <p className="mt-1 text-xl font-bold text-white">
                  {stats.challenges}
                </p>
              </div>

              <div className="rounded-xl border border-fuchsia-500/15 bg-[#0b0718]/80 p-4 text-center font-mono">
                <p className="text-[10px] uppercase text-purple-300/50">
                  Wins
                </p>
                <p className="mt-1 text-xl font-bold text-fuchsia-400">
                  {stats.wins}
                </p>
              </div>

              <div className="rounded-xl border border-cyan-500/15 bg-[#0b0718]/80 p-4 text-center font-mono">
                <p className="text-[10px] uppercase text-purple-300/50">
                  Win Rate
                </p>
                <p className="mt-1 text-xl font-bold text-cyan-400">
                  {stats.winRate}
                </p>
              </div>

              <div className="rounded-xl border border-fuchsia-500/15 bg-[#0b0718]/80 p-4 text-center font-mono">
                <p className="text-[10px] uppercase text-purple-300/50">
                  Avg. Score
                </p>
                <p className="mt-1 text-xl font-bold text-white">
                  {stats.averageScore}
                </p>
              </div>
            </div>
          </div>

          {/* Game Modes */}
          <div className="space-y-4 border-t border-fuchsia-500/15 pt-4">
            <h4 className="font-mono text-xs font-bold uppercase tracking-widest text-fuchsia-400">
              Game Modes
            </h4>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-xl border border-cyan-500/15 bg-[#0b0718]/80 p-4">
                <div className="rounded-lg bg-cyan-400/10 p-3 text-cyan-400">
                  <Pencil size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Solo Practice</p>
                  <p className="font-mono text-xs text-purple-300/50">
                    {stats.soloRounds} challenges
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-fuchsia-500/15 bg-[#0b0718]/80 p-4">
                <div className="rounded-lg bg-fuchsia-400/10 p-3 text-fuchsia-400">
                  <Swords size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Multiplayer</p>
                  <p className="font-mono text-xs text-purple-300/50">
                    {stats.multiplayerRounds} ranked rounds
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Friends Network */}
        <Card className="flex flex-col justify-between space-y-6 border border-fuchsia-500/15 bg-[#160f2b]/80 p-6 backdrop-blur-md">
          <div className="space-y-4">
            <h3 className="border-b border-fuchsia-500/20 pb-2 font-mono text-xs font-bold uppercase tracking-widest text-fuchsia-400">
              Friends Network
            </h3>

            {isOwnProfile && (
              <form onSubmit={handleAddFriend} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Player name..."
                  value={newFriendName}
                  onChange={(e) => setNewFriendName(e.target.value)}
                  className="w-full rounded-lg border border-fuchsia-500/20 bg-[#0b0718] p-2 text-xs text-purple-100 outline-none transition-colors placeholder:text-purple-300/30 focus:border-fuchsia-400"
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="shrink-0 px-3"
                >
                  <UserPlus size={14} />
                </Button>
              </form>
            )}

            <div className="max-h-[250px] space-y-3 overflow-y-auto">
              {friends.map((friend) => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between rounded-lg border border-fuchsia-500/10 bg-[#0b0718]/80 p-2.5"
                >
                  <div className="flex items-center gap-3">
                    <Avatar
                      fallback={friend.name.substring(0, 2).toUpperCase()}
                      size="sm"
                    />

                    <div>
                      <span className="block font-mono text-xs text-purple-100">
                        {friend.name}
                      </span>

                      <span
                        className={`font-mono text-[9px] uppercase ${
                          friend.status === 'Online'
                            ? 'text-cyan-400'
                            : friend.status === 'In Match'
                              ? 'text-fuchsia-400'
                              : 'text-purple-300/40'
                        }`}
                      >
                        {friend.status}
                      </span>
                    </div>
                  </div>

                  {isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => removeFriend(friend.id)}
                      className="p-1 text-purple-300/40 transition-colors hover:text-red-400"
                      title="Remove friend"
                      aria-label={`Remove ${friend.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/5 p-4 font-mono text-[11px] text-cyan-300/80">
            Compete in synchronized rounds with up to 4 players. Every player
            draws on a private canvas.
          </div>
        </Card>
      </div>

      {/* Match History */}
      <Card className="space-y-4 border border-fuchsia-500/15 bg-[#160f2b]/80 p-6 backdrop-blur-md">
        <h3 className="flex items-center gap-2 border-b border-fuchsia-500/20 pb-2 font-mono text-xs font-bold uppercase tracking-widest text-fuchsia-400">
          <Award size={15} />
          Challenge History
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-fuchsia-500/15 text-[10px] uppercase text-purple-300/50">
                <th className="pb-3">Result</th>
                <th className="pb-3">Challenge</th>
                <th className="pb-3">Score</th>
                <th className="pb-3">Players</th>
                <th className="pb-3">Mode</th>
                <th className="pb-3 text-right">Date</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-fuchsia-500/10">
              {matchHistory.map((match) => (
                <tr
                  key={match.id}
                  className="transition-colors hover:bg-fuchsia-500/5"
                >
                  <td className="py-3 font-bold">
                    <span
                      className={
                        match.result === 'WIN'
                          ? 'text-cyan-400'
                          : 'text-red-400'
                      }
                    >
                      {match.result}
                    </span>
                  </td>

                  <td className="py-3">
                    <button
                      type="button"
                      onClick={() =>
                        onRetryChallenge({
                          challenge: match.challenge,
                          mode: match.mode,
                          players: match.players,
                        })
                      }
                      className="text-fuchsia-300 underline-offset-4 transition-colors hover:text-cyan-300 hover:underline"
                      title={`Try ${match.challenge} again`}
                    >
                      {match.challenge}
                    </button>
                  </td>

                  <td className="py-3 text-cyan-400">{match.score}</td>

                  <td className="py-3 text-purple-100/70">
                    <span className="flex items-center gap-1">
                      <Users size={12} />
                      {match.players}/4
                    </span>
                  </td>

                  <td className="py-3 text-purple-200/60">{match.mode}</td>

                  <td className="py-3 text-right text-purple-300/40">
                    {match.date}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
