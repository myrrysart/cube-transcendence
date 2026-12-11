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

export const CHALLENGE_STYLE_INFO: Readonly<Record<ChallengeStyle, { readonly label: string; readonly cue: string }>> = {
  'single-cube-opaque-none': {
    label: 'Single cube',
    cue: 'Draw the remaining visible edges of the solid cube.',
  },
  'single-cube-opaque-x': {
    label: 'Single cube (X markings)',
    cue: 'Draw the remaining visible edges of the cube and the X diagonals across its visible faces.',
  },
  'single-cube-opaque-plus': {
    label: 'Single cube (+ markings)',
    cue: 'Draw the remaining visible edges of the cube and the + centerlines across its visible faces.',
  },
  'single-cube-transparent-none': {
    label: 'Single cube (transparent)',
    cue: 'Draw all remaining edges of the transparent cube, including the hidden back edges.',
  },
  'row-x-opaque-none': {
    label: '4-cube row (X)',
    cue: 'Draw the remaining visible edges of the 4-cube horizontal row.',
  },
  'row-y-opaque-none': {
    label: '4-cube tower (Y)',
    cue: 'Draw the remaining visible edges of the 4-cube vertical tower.',
  },
  'row-z-opaque-none': {
    label: '4-cube row (Z)',
    cue: 'Draw the remaining visible edges of the 4-cube horizontal row.',
  },
  'stack-four-opaque-none': {
    label: '2×2 cube wall',
    cue: 'Draw the remaining visible edges of the 2×2 stack of four cubes.',
  },
  'stack-missing-corner-opaque-none': {
    label: '3-cube L-stack',
    cue: 'Draw the remaining visible edges of the 3-cube stack with one missing corner.',
  },
  'subdivided-cube-opaque-none': {
    label: '2×2×2 subdivided cube',
    cue: 'Draw the remaining visible outer and subdivision edges of the 2×2×2 cube.',
  },
};

export const CHALLENGE_PROJECTION_LABELS: Readonly<Record<ChallengeProjection, string>> = {
  perspective: 'Perspective',
  curvilinear_fisheye: 'Curvilinear fisheye',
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

export type Account = { readonly id: string; readonly label: string };
export type RoundPrompt = {
  readonly roundId: string; readonly startsAt: string; readonly endsAt: string;
  readonly style: ChallengeStyle; readonly projection: ChallengeProjection;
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
  readonly challengeStyle: ChallengeStyleFilter; readonly challengeProjection: ChallengeProjectionFilter;
  readonly members: readonly { readonly userId: string; readonly label: string; readonly ready: boolean; readonly connected: boolean }[];
  readonly prompt: RoundPrompt | null; readonly publication: Publication | null;
};

export type PlayerProfile = {
  readonly id: string; readonly label: string; readonly bio: string;
  readonly avatarUrl: string; readonly joinedAt: string;
  readonly online: boolean; readonly isFriend: boolean;
};
