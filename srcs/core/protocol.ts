import type { Challenge, GameResult } from './game-engine';

export const CHALLENGE_STYLES = [
  'single-cube-opaque-none',
  'single-cube-opaque-x',
  'single-cube-opaque-plus',
  'single-cube-transparent-none',
  'row-x-opaque-none',
  'row-y-opaque-none',
  'row-z-opaque-none',
  'stack-four-opaque-none',
  'stack-missing-corner-opaque-none',
  'subdivided-cube-opaque-none',
] as const;

export type ChallengeStyle = (typeof CHALLENGE_STYLES)[number];
export type ChallengeStyleFilter = ChallengeStyle | 'any';
export const CHALLENGE_PROJECTIONS = ['perspective', 'curvilinear_fisheye'] as const;
export type ChallengeProjection = (typeof CHALLENGE_PROJECTIONS)[number];
export type ChallengeProjectionFilter = ChallengeProjection | 'any';

export const DEFAULT_CHALLENGE_STYLE: ChallengeStyle = 'single-cube-opaque-none';
export const DEFAULT_CHALLENGE_PROJECTION: ChallengeProjection = 'perspective';

export const ROUND_DURATION_OPTIONS = [15, 30, 60, null] as const;
export type RoundDurationSeconds = (typeof ROUND_DURATION_OPTIONS)[number];
export const ROUND_CLOSE_RULES = ['last_submission', 'first_submission'] as const;
export type RoundCloseRule = (typeof ROUND_CLOSE_RULES)[number];

export type RoomSettingsUpdate = {
  readonly style?: ChallengeStyleFilter;
  readonly projection?: ChallengeProjectionFilter;
  readonly durationSeconds?: RoundDurationSeconds;
  readonly closeRule?: RoundCloseRule;
};

export function isChallengeStyle(value: unknown): value is ChallengeStyle {
  return typeof value === 'string' && (CHALLENGE_STYLES as readonly string[]).includes(value);
}

export function isChallengeStyleFilter(value: unknown): value is ChallengeStyleFilter {
  return value === 'any' || isChallengeStyle(value);
}

export function isChallengeProjection(value: unknown): value is ChallengeProjection {
  return typeof value === 'string' && (CHALLENGE_PROJECTIONS as readonly string[]).includes(value);
}

export function isChallengeProjectionFilter(value: unknown): value is ChallengeProjectionFilter {
  return value === 'any' || isChallengeProjection(value);
}

export function isRoundDurationSeconds(value: unknown): value is RoundDurationSeconds {
  return value === null || value === 15 || value === 30 || value === 60;
}

export function isRoundCloseRule(value: unknown): value is RoundCloseRule {
  return typeof value === 'string' && (ROUND_CLOSE_RULES as readonly string[]).includes(value);
}

export type Account = { readonly id: string; readonly label: string; readonly avatarUrl?: string };
export type SessionStatus = { readonly authenticated: false; readonly account: null } | { readonly authenticated: true; readonly account: Account };
export type RoundPrompt = {
  readonly roundId: string; readonly startsAt: string; readonly endsAt: string | null;
  readonly closeRule: RoundCloseRule;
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
  readonly challengeStyle: ChallengeStyleFilter;
  readonly challengeProjection: ChallengeProjectionFilter;
  readonly roundDurationSeconds: RoundDurationSeconds;
  readonly roundCloseRule: RoundCloseRule;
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
