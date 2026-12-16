import { Body, Controller, Delete, ForbiddenException, Get, HttpException, Param, ParseUUIDPipe, Post, Put, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Database } from './database';
import { Sessions } from './sessions';
import { Profiles } from './profiles';
import { validateAvatar, validateProfile } from './profile-input';

@Controller()
export class ProfileController {
  constructor(private readonly db: Database, private readonly sessions: Sessions, private readonly profiles: Profiles) {}

  @Get('profile') async own(@Req() req: Request) {
    const id = await this.account(req);
    return this.profiles.view(id, id);
  }

  @Put('profile') async edit(@Req() req: Request, @Body() body: unknown) {
    const id = await this.account(req);
    const input = validateProfile(body);
    if (!input) throw new HttpException({ error: 'Use a 2–32 character display name and a bio of at most 280 characters.' }, 400);
    await this.profiles.edit(id, input);
    return this.profiles.view(id, id);
  }

  @Post('profile/avatar') async upload(@Req() req: Request, @Body() body: unknown) {
    const id = await this.account(req);
    const avatar = await validateAvatar(body);
    if (!avatar) throw new HttpException({ error: 'Choose a valid, non-animated PNG, JPEG or WebP of at most 256 KiB and four million pixels.' }, 400);
    await this.profiles.avatar(id, avatar);
    return this.profiles.view(id, id);
  }

  @Delete('profile/avatar') async removeAvatar(@Req() req: Request) {
    const id = await this.account(req);
    await this.profiles.avatar(id, null);
    return this.profiles.view(id, id);
  }

  @Get('players/:id') async player(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request) {
    const viewer = await this.account(req);
    const profile = await this.profiles.view(id, viewer);
    if (!profile) throw new HttpException({ error: 'Player not found.' }, 404);
    return profile;
  }

  @Get('players/:id/avatar') async avatar(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request, @Res() res: Response) {
    await this.account(req);
    const user = await this.db.user.findFirst({ where: { id, email: { not: null } }, select: { avatar: true } });
    if (!user?.avatar) { res.status(404).json({ error: 'Avatar not found.' }); return; }
    res.set({ 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    res.send(Buffer.from(user.avatar));
  }

  @Get('profile/stats') async stats(@Req() req: Request) {
    return this.profiles.stats(await this.account(req));
  }

  @Get('players/:id/stats') async playerStats(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request) {
    const viewer = await this.account(req);
    if (!(await this.profiles.canViewStats(viewer, id))) {
      throw new ForbiddenException({ error: 'Statistics are available to friends only.' });
    }
    return this.profiles.stats(id);
  }

  @Get('friends') async friends(@Req() req: Request) {
    return { players: await this.profiles.friends(await this.account(req)) };
  }

  @Post('friends/:id/request') async requestFriend(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request) {
    const userId = await this.account(req);
    const result = await this.profiles.sendFriendRequest(userId, id);
    if (result.status === 'invalid') throw new HttpException({ error: 'You cannot add yourself.' }, 400);
    if (result.status === 'not_found') throw new HttpException({ error: 'Player not found.' }, 404);
    return result;
  }

  @Get('notifications') async notifications(@Req() req: Request) {
    return this.profiles.notifications(await this.account(req));
  }

  @Post('friend-requests/:id/accept') async acceptFriendRequest(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request) {
    const userId = await this.account(req);
    if (!(await this.profiles.acceptFriendRequest(userId, id))) throw new HttpException({ error: 'Friend request not found.' }, 404);
    return { players: await this.profiles.friends(userId) };
  }

  @Post('friend-requests/:id/decline') async declineFriendRequest(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request) {
    const userId = await this.account(req);
    if (!(await this.profiles.declineFriendRequest(userId, id))) throw new HttpException({ error: 'Friend request not found.' }, 404);
    return { declined: true };
  }

  @Delete('friends/:id') async removeFriend(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: Request) {
    const userId = await this.account(req);
    await this.profiles.remove(userId, id);
    return { players: await this.profiles.friends(userId) };
  }

  @Post('profile/presence') async presence(@Req() req: Request) {
    const userId = await this.account(req);
    return { online: await this.sessions.touch(req.headers.cookie, userId) };
  }

  private async account(req: Request): Promise<string> {
    const id = await this.sessions.identify(req.headers.cookie);
    if (!id) throw new UnauthorizedException();
    const user = await this.db.user.findUniqueOrThrow({ where: { id }, select: { email: true } });
    if (!user.email) throw new ForbiddenException('Sign in with a registered account.');
    return id;
  }
}
