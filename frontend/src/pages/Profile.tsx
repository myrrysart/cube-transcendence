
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

interface ProfileProps {
  userId?: string | null;
  currentUserId: string;
  currentUserName: string;
  friendStatus?: 'pending' | 'friends';
  onAddFriend: (userId: string) => void;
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
    <div className="space-y-8 w-full max-w-6xl mx-auto pb-12">

      {/* Profile Header */}
      <Card className="bg-slate-900/80 border-slate-800 backdrop-blur-md p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />

        <div className="flex flex-col md:flex-row items-center gap-6 relative z-10">

          {/* Avatar */}
          <div className="relative group">
            <div className="h-28 w-28 rounded-full overflow-hidden border-2 border-emerald-500 shadow-[0_0_20px_rgba(52,211,153,0.3)] flex items-center justify-center bg-slate-950">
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
              <label className="absolute inset-0 bg-slate-950/70 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-emerald-400 text-xs font-mono">
                <Camera size={20} className="mb-1" />
                <span>Upload</span>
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
          <div className="flex-1 text-center md:text-left space-y-2">
            <div className="flex flex-col md:flex-row items-center gap-3">
              <h1 className="text-2xl font-black text-white tracking-wider">
                {username}
              </h1>

              <Badge variant="success">Cube Challenger</Badge>
            </div>

            <p className="text-xs font-mono text-slate-400">
              Player ID: #{userId || currentUserId} // Cube Challenge Multiplayer
            </p>

            <div className="flex flex-wrap justify-center md:justify-start gap-4 pt-2 text-xs font-mono text-slate-300">
              <span className="flex items-center gap-1.5">
                <Trophy size={14} className="text-emerald-400" />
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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Player Information and Statistics */}
        <Card className="lg:col-span-2 bg-slate-900/60 border-slate-800 backdrop-blur-md p-6 space-y-6">

          <h3 className="text-emerald-400 font-bold uppercase text-xs tracking-widest font-mono border-b border-slate-800 pb-2">
            Player Information
          </h3>

          {isEditing ? (
            <form onSubmit={handleProfileUpdate} className="space-y-4 font-mono text-xs">
              <div>
                <label className="block text-slate-400 mb-1 uppercase">
                  Player Name
                </label>

                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 uppercase">
                  Email
                </label>

                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-3 bg-slate-950 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <Button type="submit" variant="primary" size="sm" className="w-full">
                Save Changes
              </Button>
            </form>
          ) : (
            <div className="space-y-4 font-mono text-xs">
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 flex items-center gap-2">
                  <User size={14} /> Player Name
                </span>
                <span className="text-white">{username}</span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400 flex items-center gap-2">
                  <Mail size={14} /> Email
                </span>
                <span className="text-white">{email}</span>
              </div>
            </div>
          )}

          {/* Game Statistics */}
          <div className="pt-4 border-t border-slate-800 space-y-4">
            <h4 className="text-emerald-400 font-bold uppercase text-xs tracking-widest font-mono">
              Challenge Statistics
            </h4>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center font-mono">
                <p className="text-[10px] text-slate-500 uppercase">
                  Challenges
                </p>
                <p className="text-xl font-bold text-white mt-1">
                  {stats.challenges}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center font-mono">
                <p className="text-[10px] text-slate-500 uppercase">
                  Wins
                </p>
                <p className="text-xl font-bold text-emerald-400 mt-1">
                  {stats.wins}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center font-mono">
                <p className="text-[10px] text-slate-500 uppercase">
                  Win Rate
                </p>
                <p className="text-xl font-bold text-cyan-400 mt-1">
                  {stats.winRate}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-center font-mono">
                <p className="text-[10px] text-slate-500 uppercase">
                  Avg. Score
                </p>
                <p className="text-xl font-bold text-white mt-1">
                  {stats.averageScore}
                </p>
              </div>
            </div>
          </div>

          {/* Game Modes */}
          <div className="pt-4 border-t border-slate-800 space-y-4">
            <h4 className="text-emerald-400 font-bold uppercase text-xs tracking-widest font-mono">
              Game Modes
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3">
                <div className="p-3 rounded-lg bg-cyan-500/10 text-cyan-400">
                  <Pencil size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    Solo Practice
                  </p>
                  <p className="text-xs text-slate-500 font-mono">
                    {stats.soloRounds} challenges
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3">
                <div className="p-3 rounded-lg bg-emerald-500/10 text-emerald-400">
                  <Swords size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    Multiplayer
                  </p>
                  <p className="text-xs text-slate-500 font-mono">
                    {stats.multiplayerRounds} ranked rounds
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Friends Network */}
        <Card className="bg-slate-900/60 border-slate-800 backdrop-blur-md p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <h3 className="text-emerald-400 font-bold uppercase text-xs tracking-widest font-mono border-b border-slate-800 pb-2">
              Friends Network
            </h3>

            {isOwnProfile && (
              <form onSubmit={handleAddFriend} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Player name..."
                  value={newFriendName}
                  onChange={(e) => setNewFriendName(e.target.value)}
                  className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-slate-200 text-xs focus:outline-none focus:border-emerald-500"
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="px-3 shrink-0"
                >
                  <UserPlus size={14} />
                </Button>
              </form>
            )}

            <div className="space-y-3 max-h-[250px] overflow-y-auto">
              {friends.map((friend) => (
                <div
                  key={friend.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800"
                >
                  <div className="flex items-center gap-3">
                    <Avatar
                      fallback={friend.name.substring(0, 2).toUpperCase()}
                      size="sm"
                    />

                    <div>
                      <span className="text-xs font-mono text-slate-200 block">
                        {friend.name}
                      </span>

                      <span
                        className={`text-[9px] font-mono uppercase ${
                          friend.status === 'Online'
                            ? 'text-emerald-400'
                            : friend.status === 'In Match'
                              ? 'text-yellow-400'
                              : 'text-slate-500'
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
                      className="text-slate-600 hover:text-red-400 transition-colors p-1"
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

          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-mono">
            Compete in synchronized rounds with up to 4 players. Every player
            draws on a private canvas.
          </div>
        </Card>
      </div>

      {/* Match History */}
      <Card className="bg-slate-900/60 border-slate-800 backdrop-blur-md p-6 space-y-4">
        <h3 className="text-emerald-400 font-bold uppercase text-xs tracking-widest font-mono border-b border-slate-800 pb-2 flex items-center gap-2">
          <Award size={15} />
          Challenge History
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-500 uppercase text-[10px]">
                <th className="pb-3">Result</th>
                <th className="pb-3">Challenge</th>
                <th className="pb-3">Score</th>
                <th className="pb-3">Players</th>
                <th className="pb-3">Mode</th>
                <th className="pb-3 text-right">Date</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/60">
              {matchHistory.map((match) => (
                <tr
                  key={match.id}
                  className="hover:bg-slate-950/40 transition-colors"
                >
                  <td className="py-3 font-bold">
                    <span
                      className={
                        match.result === 'WIN'
                          ? 'text-emerald-400'
                          : 'text-red-400'
                      }
                    >
                      {match.result}
                    </span>
                  </td>

                  <td className="py-3 text-slate-300">
                    {match.challenge}
                  </td>
                  <td className="py-3 text-cyan-400">{match.score}</td>
                  <td className="py-3 text-slate-300">
                    <span className="flex items-center gap-1">
                      <Users size={12} />
                      {match.players}/4
                    </span>
                  </td>
                  <td className="py-3 text-slate-400">{match.mode}</td>
                  <td className="py-3 text-right text-slate-500">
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
