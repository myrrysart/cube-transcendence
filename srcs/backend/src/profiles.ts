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

  async add(userId: string, friendId: string): Promise<boolean> {
    const target = await this.db.user.findFirst({ where: { id: friendId, email: { not: null } }, select: { id: true } });
    if (!target) return false;
    await this.db.friend.createMany({ data: [{ userId, friendId }], skipDuplicates: true });
    return true;
  }

  async remove(userId: string, friendId: string): Promise<void> {
    await this.db.friend.deleteMany({ where: { userId, friendId } });
  }
}
