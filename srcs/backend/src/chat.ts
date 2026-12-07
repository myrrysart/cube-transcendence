import { Body, Controller, ForbiddenException, Get, HttpException, Param, ParseUUIDPipe, Post, Req, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { Database } from './database';
import { Sessions } from './sessions';
import { Rooms } from './rooms';
import type { ChatMessage } from '../../core/protocol';

export function validateMessage(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  if (Object.keys(body).length !== 1 || typeof body.text !== 'string') return null;
  const text = body.text.trim();
  if (!text || text.length > 500 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) return null;
  return text;
}

type Posted = { readonly ok: true; readonly message: ChatMessage } | { readonly ok: false; readonly error: 'not_found' | 'rate_limited' };

@Controller()
export class ChatController {
  constructor(private readonly db: Database, private readonly sessions: Sessions, private readonly rooms: Rooms) {}

  @Get('rooms/:id/messages') async history(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request) {
    const userId = await this.account(req);
    const room = await this.rooms.view(id, userId);
    if (!room.ok) throw new HttpException({ error: 'Room not found.' }, 404);
    return { messages: room.data.messages };
  }

  @Post('rooms/:id/messages') async send(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request, @Body() body: unknown) {
    const userId = await this.account(req);
    const text = validateMessage(body);
    if (text === null) throw new HttpException({ error: 'Write a message of 1–500 characters.' }, 400);
    const posted: Posted = await this.db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Room" WHERE id = ${id}::uuid FOR UPDATE`;
      const member = await tx.roomParticipant.findUnique({ where: { roomId_userId: { roomId: id, userId } }, select: { userId: true } });
      if (!member) return { ok: false, error: 'not_found' };
      const now = new Date();
      const recent = await tx.roomMessage.findFirst({ where: { roomId: id, authorId: userId, createdAt: { gt: new Date(now.getTime() - 1000) } }, select: { id: true } });
      if (recent) return { ok: false, error: 'rate_limited' };
      const message = await tx.roomMessage.create({ data: { roomId: id, authorId: userId, text, createdAt: now }, include: { author: { select: { label: true } } } });
      return { ok: true, message: { id: message.id, authorId: userId, label: message.author.label, text: message.text, createdAt: message.createdAt.toISOString() } };
    });
    if (!posted.ok) throw new HttpException({ error: posted.error === 'rate_limited' ? 'Wait a second before sending another message.' : 'Room not found.' }, posted.error === 'rate_limited' ? 429 : 404);
    return { message: posted.message };
  }

  private async account(req: Request): Promise<string> {
    const userId = await this.sessions.identify(req.headers.cookie);
    if (!userId) throw new UnauthorizedException();
    const user = await this.db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } });
    if (!user.email) throw new ForbiddenException('Sign in with a registered account.');
    return userId;
  }
}
