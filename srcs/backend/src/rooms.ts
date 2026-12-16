import { Injectable } from '@nestjs/common';
import { randomInt } from 'node:crypto';
import {
  CHALLENGE_PROJECTIONS,
  CHALLENGE_STYLES,
  DEFAULT_CHALLENGE_PROJECTION,
  DEFAULT_CHALLENGE_STYLE,
  isChallengeProjectionFilter,
  isChallengeStyleFilter,
  isRoundDurationSeconds,
  type ChallengeProjectionFilter,
  type ChallengeStyleFilter,
  type RoomSettingsUpdate,
  type RoomView,
  type RoundDurationSeconds,
} from '../../core/protocol';
import { Database } from './database';
import { Rounds, type Outcome } from './rounds';

function toStyleFilter(value: string): ChallengeStyleFilter {
  return isChallengeStyleFilter(value) ? value : DEFAULT_CHALLENGE_STYLE;
}

function toProjectionFilter(value: string): ChallengeProjectionFilter {
  return isChallengeProjectionFilter(value) ? value : DEFAULT_CHALLENGE_PROJECTION;
}

function toRoundDuration(value: number | null): RoundDurationSeconds {
  return isRoundDurationSeconds(value) ? value : null;
}

@Injectable()
export class Rooms {
  constructor(private readonly db: Database, private readonly rounds: Rounds) {}

  async create(userId: string): Promise<Outcome<RoomView>> {
    const room = await this.db.room.create({ data: { hostId: userId, members: { create: { userId } } } });
    return this.view(room.id, userId);
  }

  async join(roomId: string, userId: string): Promise<Outcome<RoomView>> {
    const joined: Outcome<null> = await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${roomId}::uuid FOR UPDATE`;
      const room = await tx.room.findUnique({ where: { id: roomId }, include: { members: true, activeRound: { include: { result: true } } } });
      if (!room) return { ok: false, error: 'not_found' };
      if (room.members.some(member => member.userId === userId)) return { ok: true, data: null };
      if (room.activeRound && !room.activeRound.result) return { ok: false, error: 'closed' };
      if (room.members.length >= 4) return { ok: false, error: 'full' };
      await tx.roomParticipant.create({ data: { roomId, userId } });
      return { ok: true, data: null };
    });
    if (!joined.ok) return joined;
    return this.view(roomId, userId);
  }

  async invite(roomId: string, senderId: string, recipientId: string): Promise<Outcome<{ readonly invited: true }>> {
    if (senderId === recipientId) return { ok: false, error: 'not_found' };
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${roomId}::uuid FOR UPDATE`;
      const room = await tx.room.findUnique({
        where: { id: roomId },
        include: { members: true, activeRound: { include: { result: true } } },
      });
      if (!room || !room.members.some(member => member.userId === senderId)) return { ok: false, error: 'not_found' };
      if (room.activeRound && !room.activeRound.result) return { ok: false, error: 'closed' };
      if (room.members.length >= 4 || room.members.some(member => member.userId === recipientId)) return { ok: false, error: 'full' };

      const [target, friendship] = await Promise.all([
        tx.user.findFirst({ where: { id: recipientId, email: { not: null } }, select: { id: true } }),
        tx.friend.findFirst({ where: { OR: [
          { userId: senderId, friendId: recipientId },
          { userId: recipientId, friendId: senderId },
        ] }, select: { userId: true } }),
      ]);
      if (!target || !friendship) return { ok: false, error: 'not_found' };

      await tx.roomInvitation.upsert({
        where: { roomId_recipientId: { roomId, recipientId } },
        create: { roomId, senderId, recipientId },
        update: { senderId, createdAt: new Date(), acceptedAt: null, declinedAt: null },
      });
      return { ok: true, data: { invited: true } };
    });
  }

  async acceptInvitation(invitationId: string, userId: string): Promise<Outcome<RoomView>> {
    const roomId = await this.db.$transaction(async tx => {
      const invitation = await tx.roomInvitation.findFirst({
        where: { id: invitationId, recipientId: userId, acceptedAt: null, declinedAt: null },
        select: { roomId: true },
      });
      if (!invitation) return null;
      await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${invitation.roomId}::uuid FOR UPDATE`;
      const room = await tx.room.findUnique({
        where: { id: invitation.roomId },
        include: { members: true, activeRound: { include: { result: true } } },
      });
      if (!room || (room.activeRound && !room.activeRound.result) || room.members.length >= 4 ||
          room.members.some(member => member.userId === userId)) return null;
      await tx.roomParticipant.create({ data: { roomId: room.id, userId } });
      await tx.roomInvitation.update({ where: { id: invitationId }, data: { acceptedAt: new Date() } });
      return room.id;
    });
    if (!roomId) return { ok: false, error: 'closed' };
    return this.view(roomId, userId);
  }

  async declineInvitation(invitationId: string, userId: string): Promise<boolean> {
    const result = await this.db.roomInvitation.updateMany({
      where: { id: invitationId, recipientId: userId, acceptedAt: null, declinedAt: null },
      data: { declinedAt: new Date() },
    });
    return result.count > 0;
  }

  async ready(roomId: string, userId: string, ready: boolean): Promise<Outcome<RoomView>> {
    const updated: Outcome<null> = await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${roomId}::uuid FOR UPDATE`;
      const room = await tx.room.findUnique({ where: { id: roomId }, include: { activeRound: { include: { result: true } } } });
      const member = await tx.roomParticipant.findUnique({ where: { roomId_userId: { roomId, userId } } });
      if (!room || !member) return { ok: false, error: 'not_found' };
      if (room.activeRound && !room.activeRound.result) return { ok: false, error: 'closed' };
      await tx.roomParticipant.update({ where: { roomId_userId: { roomId, userId } }, data: { ready } });
      return { ok: true, data: null };
    });
    if (!updated.ok) return updated;
    return this.view(roomId, userId);
  }

  async settings(
    roomId: string,
    userId: string,
    update: RoomSettingsUpdate,
  ): Promise<Outcome<RoomView>> {
    const updated: Outcome<null> = await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${roomId}::uuid FOR UPDATE`;
      const room = await tx.room.findUnique({
        where: { id: roomId },
        include: { members: true, activeRound: { include: { result: true } } },
      });
      if (!room || !room.members.some(member => member.userId === userId)) {
        return { ok: false, error: 'not_found' };
      }
      if (room.hostId !== userId) return { ok: false, error: 'not_host' };
      if (room.activeRound && !room.activeRound.result) return { ok: false, error: 'closed' };

      const nextStyle = update.style ?? toStyleFilter(room.challengeStyle);
      const nextProjection = update.projection ?? toProjectionFilter(room.challengeProjection);
      const nextDuration = update.durationSeconds !== undefined ? update.durationSeconds : toRoundDuration(room.roundDurationSeconds);
      const nextCloseRule = update.closeRule ?? room.roundCloseRule;

      if (
        room.challengeStyle !== nextStyle ||
        room.challengeProjection !== nextProjection ||
        room.roundDurationSeconds !== nextDuration ||
        room.roundCloseRule !== nextCloseRule
      ) {
        await tx.room.update({
          where: { id: roomId },
          data: {
            challengeStyle: nextStyle,
            challengeProjection: nextProjection,
            roundDurationSeconds: nextDuration,
            roundCloseRule: nextCloseRule,
          },
        });
        await tx.roomParticipant.updateMany({ where: { roomId }, data: { ready: false } });
      }
      return { ok: true, data: null };
    });
    if (!updated.ok) return updated;
    return this.view(roomId, userId);
  }

  async start(roomId: string, userId: string): Promise<Outcome<RoomView>> {
    const started: Outcome<null> = await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${roomId}::uuid FOR UPDATE`;
      const room = await tx.room.findUnique({ where: { id: roomId }, include: { members: true, activeRound: { include: { result: true } } } });
      if (!room || !room.members.some(member => member.userId === userId)) return { ok: false, error: 'not_found' };
      if (room.hostId !== userId) return { ok: false, error: 'not_host' };
      if (room.activeRound && !room.activeRound.result) return { ok: false, error: 'closed' };
      if (!room.members.length || !room.members.every(member => member.ready)) return { ok: false, error: 'not_ready' };

      const styleFilter = toStyleFilter(room.challengeStyle);
      const projectionFilter = toProjectionFilter(room.challengeProjection);
      const candidates = await tx.challenge.findMany({
        where: {
          style: styleFilter === 'any' ? { in: [...CHALLENGE_STYLES] } : styleFilter,
          projection: projectionFilter === 'any' ? { in: [...CHALLENGE_PROJECTIONS] } : projectionFilter,
        },
        select: { id: true },
      });
      if (candidates.length === 0) return { ok: false, error: 'challenge_unavailable' };

      const played = await tx.round.findMany({ where: { roomId }, select: { challengeId: true } });
      const playedIds = new Set(played.map(entry => entry.challengeId));
      const unplayed = candidates.filter(candidate => !playedIds.has(candidate.id));
      const pool = unplayed.length > 0 ? unplayed : candidates;
      const chosen = pool[randomInt(pool.length)];

      const startsAt = new Date(Date.now() + 1500);
      const durationSeconds = toRoundDuration(room.roundDurationSeconds);
      const endsAt = durationSeconds === null ? null : new Date(startsAt.getTime() + durationSeconds * 1000);
      const round = await tx.round.create({ data: {
        roomId, challengeId: chosen.id, startsAt, endsAt, closeRule: room.roundCloseRule,
        participants: { create: room.members.map(member => ({ userId: member.userId })) }, job: { create: {} },
      } });
      await tx.room.update({ where: { id: roomId }, data: { activeRoundId: round.id } });
      await tx.roomParticipant.updateMany({ where: { roomId }, data: { ready: false } });
      return { ok: true, data: null };
    });
    if (!started.ok) return started;
    return this.view(roomId, userId);
  }

  async leave(roomId: string, userId: string): Promise<Outcome<{ readonly left: true }>> {
    return this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${roomId}::uuid FOR UPDATE`;
      const room = await tx.room.findUnique({ where: { id: roomId }, include: { members: { orderBy: { userId: 'asc' } } } });
      if (!room || !room.members.some(member => member.userId === userId)) return { ok: false, error: 'not_found' };
      await tx.roomParticipant.delete({ where: { roomId_userId: { roomId, userId } } });
      const successor = room.members.find(member => member.userId !== userId);
      if (room.hostId === userId && successor) await tx.room.update({ where: { id: roomId }, data: { hostId: successor.userId } });
      return { ok: true, data: { left: true } };
    });
  }

  async view(roomId: string, userId: string): Promise<Outcome<RoomView>> {
    const room = await this.db.room.findFirst({ where: { id: roomId, members: { some: { userId } } }, include: { messages: { take: 50, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], include: { author: { select: { label: true } } } }, members: { include: { user: true }, orderBy: { userId: 'asc' } }, activeRound: { include: { participants: true } } } });
    if (!room) return { ok: false, error: 'not_found' };
    const participant = room.activeRound?.participants.some(p => p.userId === userId);
    const prompt = participant && room.activeRound ? await this.rounds.get(room.activeRound.id, userId) : null;
    const publication = participant && room.activeRound ? await this.rounds.result(room.activeRound.id, userId) : null;
    return { ok: true, data: {
      roomId: room.id, hostId: room.hostId,
      challengeStyle: toStyleFilter(room.challengeStyle),
      challengeProjection: toProjectionFilter(room.challengeProjection),
      roundDurationSeconds: toRoundDuration(room.roundDurationSeconds),
      roundCloseRule: room.roundCloseRule,
      messages: [...room.messages].reverse().map(message => ({ id: message.id, authorId: message.authorId, label: message.author.label, text: message.text, createdAt: message.createdAt.toISOString() })),
      members: room.members.map(member => ({ userId: member.userId, label: member.user.label, ready: member.ready, connected: !!member.lastSeenAt && Date.now() - member.lastSeenAt.getTime() < 30000 })),
      prompt: prompt?.ok ? prompt.data : null, publication: publication?.ok ? publication.data : null,
    } };
  }
}
