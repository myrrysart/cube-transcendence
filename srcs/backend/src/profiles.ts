import { Injectable } from '@nestjs/common';
import type { PlayerProfile } from '../../core/protocol';
import { Database } from './database';
import type { ProfileEdit } from './profile-input';

type PublicUser = {
  readonly id: string; readonly label: string; readonly bio: string;
  readonly avatarUpdatedAt: Date | null; readonly createdAt: Date;
  readonly sessions: readonly { readonly userId: string }[];
};
const profile = (user: PublicUser, isFriend: boolean): PlayerProfile => ({
  id: user.id, label: user.label, bio: user.bio, joinedAt: user.createdAt.toISOString(),
  avatarUrl: user.avatarUpdatedAt ? `/api/players/${user.id}/avatar?v=${user.avatarUpdatedAt.getTime()}` : '/default-avatar.svg',
  online: user.sessions.length > 0, isFriend,
});

@Injectable()
export class Profiles {
  constructor(private readonly db: Database) {}

  private fields() {
    return { id: true, label: true, bio: true, avatarUpdatedAt: true, createdAt: true,
      sessions: { where: { kind: 'account', expiresAt: { gt: new Date() }, lastSeenAt: { gt: new Date(Date.now() - 45000) } }, select: { userId: true }, take: 1 },
    } as const;
  }

  async view(id: string, viewer: string): Promise<PlayerProfile | null> {
    const user = await this.db.user.findFirst({ where: { id, email: { not: null } }, select: this.fields() });
    if (!user) return null;
    const friend = await this.db.friend.findUnique({ where: { userId_friendId: { userId: viewer, friendId: id } }, select: { userId: true } });
    return profile(user, !!friend);
  }

  async edit(userId: string, data: ProfileEdit): Promise<void> {
    await this.db.user.update({ where: { id: userId }, data });
  }

  async avatar(userId: string, avatar: Buffer | null): Promise<void> {
    await this.db.user.update({ where: { id: userId }, data: { avatar: avatar ? Uint8Array.from(avatar) : null, avatarUpdatedAt: avatar ? new Date() : null } });
  }

  async friends(userId: string): Promise<readonly PlayerProfile[]> {
    const rows = await this.db.friend.findMany({ where: { userId }, select: { friend: { select: this.fields() } }, orderBy: [{ friend: { label: 'asc' } }, { friendId: 'asc' }] });
    return rows.map(row => profile(row.friend, true));
  }

  async canViewStats(viewerId: string, playerId: string): Promise<boolean> {
    if (viewerId === playerId) return true;
    const friendship = await this.db.friend.findUnique({
      where: { userId_friendId: { userId: viewerId, friendId: playerId } },
      select: { userId: true },
    });
    return !!friendship;
  }

  async stats(userId: string) {
    const rows = await this.db.roundParticipant.findMany({
      where: { userId },
      select: { id: true, round: { select: { result: { select: { result: true } } } } },
    });
    let gamesPlayed = 0;
    let wins = 0;
    let totalScore = 0;
    let bestScore: number | null = null;

    for (const row of rows) {
      const result = row.round.result?.result;
      if (!result || typeof result !== 'object' || !('players' in result) || !Array.isArray(result.players)) continue;
      const player = result.players.find((entry: unknown) =>
        !!entry && typeof entry === 'object' && 'participantId' in entry && entry.participantId === row.id
      );
      if (!player || typeof player !== 'object' || !('score' in player) || !('rank' in player)) continue;
      const score = player.score;
      const rank = player.rank;
      if (typeof score !== 'number' || !Number.isFinite(score) || typeof rank !== 'number') continue;
      gamesPlayed++;
      if (rank === 1) wins++;
      totalScore += score;
      bestScore = bestScore === null ? score : Math.max(bestScore, score);
    }

    return {
      gamesPlayed,
      wins,
      averageScore: gamesPlayed ? Math.round(totalScore / gamesPlayed) : 0,
      bestScore,
    };
  }

  async sendFriendRequest(senderId: string, recipientId: string) {
    if (senderId === recipientId) return { status: 'invalid' as const };
    const target = await this.db.user.findFirst({
      where: { id: recipientId, email: { not: null } }, select: { id: true },
    });
    if (!target) return { status: 'not_found' as const };

    const existing = await this.db.friend.findFirst({
      where: { OR: [
        { userId: senderId, friendId: recipientId },
        { userId: recipientId, friendId: senderId },
      ] }, select: { userId: true },
    });
    if (existing) return { status: 'friends' as const };

    const reverse = await this.db.friendRequest.findUnique({
      where: { senderId_recipientId: { senderId: recipientId, recipientId: senderId } },
      select: { id: true },
    });
    if (reverse) {
      await this.db.$transaction([
        this.db.friend.createMany({
          data: [
            { userId: senderId, friendId: recipientId },
            { userId: recipientId, friendId: senderId },
          ], skipDuplicates: true,
        }),
        this.db.friendRequest.delete({ where: { id: reverse.id } }),
      ]);
      return { status: 'accepted' as const };
    }

    await this.db.friendRequest.createMany({
      data: [{ senderId, recipientId }], skipDuplicates: true,
    });
    return { status: 'requested' as const };
  }

  async acceptFriendRequest(userId: string, requestId: string) {
    return this.db.$transaction(async tx => {
      const request = await tx.friendRequest.findFirst({
        where: { id: requestId, recipientId: userId },
      });
      if (!request) return false;
      await tx.friend.createMany({
        data: [
          { userId: request.senderId, friendId: userId },
          { userId, friendId: request.senderId },
        ], skipDuplicates: true,
      });
      await tx.friendRequest.delete({ where: { id: request.id } });
      return true;
    });
  }

  async declineFriendRequest(userId: string, requestId: string) {
    const result = await this.db.friendRequest.deleteMany({
      where: { id: requestId, recipientId: userId },
    });
    return result.count > 0;
  }

  async notifications(userId: string) {
    const [friendRequests, roomInvites] = await Promise.all([
      this.db.friendRequest.findMany({
        where: { recipientId: userId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, createdAt: true, sender: { select: this.fields() } },
      }),
      this.db.roomInvitation.findMany({
        where: { recipientId: userId, acceptedAt: null, declinedAt: null },
        orderBy: { createdAt: 'desc' },
        select: { id: true, roomId: true, createdAt: true, sender: { select: this.fields() } },
      }),
    ]);
    return {
      friendRequests: friendRequests.map(item => ({
        id: item.id, createdAt: item.createdAt.toISOString(),
        from: profile(item.sender, false),
      })),
      roomInvites: roomInvites.map(item => ({
        id: item.id, roomId: item.roomId, createdAt: item.createdAt.toISOString(),
        from: profile(item.sender, false),
      })),
    };
  }

  async add(userId: string, friendId: string): Promise<boolean> {
    const target = await this.db.user.findFirst({ where: { id: friendId, email: { not: null } }, select: { id: true } });
    if (!target) return false;
    await this.db.friend.createMany({ data: [{ userId, friendId }], skipDuplicates: true });
    return true;
  }

  async remove(userId: string, friendId: string): Promise<void> {
    await this.db.friend.deleteMany({ where: { OR: [{ userId, friendId }, { userId: friendId, friendId: userId }] } });
  }
}
