import type { Challenge, GameResult } from './game-engine';

export type Account = { readonly id: string; readonly label: string; readonly avatarUrl?: string };
export type RoundCloseRule = 'last_submission' | 'first_submission';
export type RoundDurationSeconds = 15 | 30 | 60 | null;
export type RoomSettings = {
  readonly durationSeconds: RoundDurationSeconds;
  readonly closeRule: RoundCloseRule;
};
export type RoundPrompt = {
  readonly roundId: string; readonly startsAt: string; readonly endsAt: string | null;
  readonly closeRule: RoundCloseRule;
  readonly cubeEdges: Challenge['edges'];
  readonly referenceEdges: readonly { readonly points: Challenge['edges'][number]['points'] }[];
};
export type Publication = { readonly status: 'pending' } | {
  readonly status: 'complete'; readonly challenge: Challenge; readonly result: GameResult;
  readonly participants: readonly { readonly participantId: string; readonly userId: string; readonly label: string; readonly timedOut: boolean }[];
};
export type ChatMessage = {
  readonly id: string; readonly authorId: string; readonly label: string;
  readonly text: string; readonly createdAt: string;
};
export type RoomView = {
  readonly messages: readonly ChatMessage[];
  readonly roomId: string; readonly hostId: string;
  readonly settings: RoomSettings;
  readonly members: readonly { readonly userId: string; readonly label: string; readonly ready: boolean; readonly connected: boolean }[];
  readonly prompt: RoundPrompt | null; readonly publication: Publication | null;
};

export type PlayerStats = {
  readonly gamesPlayed: number;
  readonly wins: number;
  readonly averageScore: number;
  readonly bestScore: number | null;
};

export type PlayerProfile = {
  readonly id: string; readonly label: string; readonly bio: string;
  readonly avatarUrl: string; readonly joinedAt: string;
  readonly online: boolean; readonly isFriend: boolean;
};
