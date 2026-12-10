import { Module } from '@nestjs/common';
import { Database } from './database';
import { HttpController } from './http';
import { Rounds } from './rounds';
import { Scoring } from './scoring';
import { Sessions } from './sessions';
import { Auth } from './auth';
import { Rooms } from './rooms';
import { Realtime } from './realtime';
import { Profiles } from './profiles';
import { ProfileController } from './profile-http';
import { ChatController } from './chat';

@Module({ controllers: [HttpController, ProfileController, ChatController], providers: [Database, Rounds, Sessions, Auth, Rooms, Realtime, Profiles] })
export class AppModule {}

@Module({ providers: [Database, Scoring] })
export class WorkerModule {}
