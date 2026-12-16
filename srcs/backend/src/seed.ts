import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import type { Challenge, EdgeRole, Point, ProjectedEdge } from '../../core/game-engine';
import {
  isChallengeProjection,
  isChallengeStyle,
  type ChallengeProjection,
  type ChallengeStyle,
} from '../../core/protocol';
import { CHALLENGE_ID } from './rounds';

const db = new PrismaClient();
const geometry = {
  "challengeVersion": 2,
  "challengeId": "handoff-cube-01",
  "projection": "perspective",
  "referenceFaceId": "x:1",
  "edges": [
    {
      "id": "x:0:0",
      "role": "target",
      "points": [
        {
          "x": 0.5284,
          "y": 0.5602
        },
        {
          "x": 0.7227,
          "y": 0.6642
        }
      ]
    },
    {
      "id": "x:0:1",
      "role": "target",
      "points": [
        {
          "x": 0.5319,
          "y": 0.3205
        },
        {
          "x": 0.7625,
          "y": 0.3351
        }
      ]
    },
    {
      "id": "x:1:0",
      "role": "hidden",
      "points": [
        {
          "x": 0.3002,
          "y": 0.6255
        },
        {
          "x": 0.4464,
          "y": 0.8016
        }
      ]
    },
    {
      "id": "x:1:1",
      "role": "hidden",
      "points": [
        {
          "x": 0.2688,
          "y": 0.3295
        },
        {
          "x": 0.4324,
          "y": 0.3566
        }
      ]
    },
    {
      "id": "y:0:0",
      "role": "hidden",
      "points": [
        {
          "x": 0.5284,
          "y": 0.5602
        },
        {
          "x": 0.5319,
          "y": 0.3205
        }
      ]
    },
    {
      "id": "y:0:1",
      "role": "reference",
      "points": [
        {
          "x": 0.7227,
          "y": 0.6642
        },
        {
          "x": 0.7625,
          "y": 0.3351
        }
      ]
    },
    {
      "id": "y:1:0",
      "role": "hidden",
      "points": [
        {
          "x": 0.3002,
          "y": 0.6255
        },
        {
          "x": 0.2688,
          "y": 0.3295
        }
      ]
    },
    {
      "id": "y:1:1",
      "role": "reference",
      "points": [
        {
          "x": 0.4464,
          "y": 0.8016
        },
        {
          "x": 0.4324,
          "y": 0.3566
        }
      ]
    },
    {
      "id": "z:0:0",
      "role": "hidden",
      "points": [
        {
          "x": 0.5284,
          "y": 0.5602
        },
        {
          "x": 0.3002,
          "y": 0.6255
        }
      ]
    },
    {
      "id": "z:0:1",
      "role": "reference",
      "points": [
        {
          "x": 0.7227,
          "y": 0.6642
        },
        {
          "x": 0.4464,
          "y": 0.8016
        }
      ]
    },
    {
      "id": "z:1:0",
      "role": "hidden",
      "points": [
        {
          "x": 0.5319,
          "y": 0.3205
        },
        {
          "x": 0.2688,
          "y": 0.3295
        }
      ]
    },
    {
      "id": "z:1:1",
      "role": "reference",
      "points": [
        {
          "x": 0.7625,
          "y": 0.3351
        },
        {
          "x": 0.4324,
          "y": 0.3566
        }
      ]
    }
  ],
  "hitTolerance": 0.035,
  "completionThreshold": 0.8
};


type CatalogEntry = {
  readonly id: string;
  readonly collectionId: string;
  readonly style: ChallengeStyle;
  readonly projection: ChallengeProjection;
  readonly geometry: Challenge;
};

type CatalogParseResult =
  | { readonly ok: true; readonly data: readonly CatalogEntry[] }
  | { readonly ok: false; readonly error: string };

const CATALOG_PATH = resolve(__dirname, '../../../prisma/approved-challenges.json');
const ROLES: readonly EdgeRole[] = ['reference', 'target', 'hidden'];
const CHUNK_SIZE = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPoint(value: unknown): value is Point {
  return isRecord(value)
    && typeof value.x === 'number' && Number.isFinite(value.x) && value.x >= 0 && value.x <= 1
    && typeof value.y === 'number' && Number.isFinite(value.y) && value.y >= 0 && value.y <= 1;
}

function isProjectedEdge(value: unknown): value is ProjectedEdge {
  return isRecord(value)
    && typeof value.id === 'string' && value.id.length > 0
    && typeof value.role === 'string' && (ROLES as readonly string[]).includes(value.role)
    && Array.isArray(value.points) && value.points.length >= 2 && value.points.every(isPoint);
}

function parseStyle(collectionId: string, projection: ChallengeProjection): ChallengeStyle | null {
  const suffix = `-${projection}`;
  if (!collectionId.startsWith('col-grid-') || !collectionId.endsWith(suffix)) return null;
  const style = collectionId.slice('col-grid-'.length, -suffix.length);
  return isChallengeStyle(style) ? style : null;
}

function parseChallengeCatalog(input: unknown): CatalogParseResult {
  if (!isRecord(input) || input.batchVersion !== 2 || !Array.isArray(input.records) || input.records.length === 0) {
    return { ok: false, error: 'Catalog must be a batchVersion 2 object with non-empty records.' };
  }

  const seen = new Set<string>();
  const entries: CatalogEntry[] = [];

  for (let index = 0; index < input.records.length; index += 1) {
    const record = input.records[index];
    if (!isRecord(record) || typeof record.collectionId !== 'string' || !isRecord(record.challenge)) {
      return { ok: false, error: `Record ${index} is missing collectionId or challenge.` };
    }

    const raw = record.challenge;
    if (
      raw.challengeVersion !== 2
      || typeof raw.challengeId !== 'string' || raw.challengeId.length === 0
      || !isChallengeProjection(raw.projection)
      || typeof raw.referenceFaceId !== 'string' || raw.referenceFaceId.length === 0
      || typeof raw.hitTolerance !== 'number' || !Number.isFinite(raw.hitTolerance) || raw.hitTolerance <= 0
      || raw.completionThreshold !== 0.8
      || !Array.isArray(raw.edges) || raw.edges.length === 0
      || !raw.edges.every(isProjectedEdge)
    ) {
      return { ok: false, error: `Record ${index} has an invalid Challenge v2 payload.` };
    }

    if (!raw.edges.some(edge => edge.role === 'reference') || !raw.edges.some(edge => edge.role === 'target')) {
      return { ok: false, error: `Record ${index} must contain both reference and target edges.` };
    }

    const style = parseStyle(record.collectionId, raw.projection);
    if (!style) return { ok: false, error: `Record ${index} has an unrecognized collectionId.` };
    if (seen.has(raw.challengeId)) return { ok: false, error: `Duplicate challengeId ${raw.challengeId}.` };
    seen.add(raw.challengeId);

    const geometry: Challenge = {
      challengeVersion: 2,
      challengeId: raw.challengeId,
      projection: raw.projection,
      referenceFaceId: raw.referenceFaceId,
      edges: raw.edges,
      hitTolerance: raw.hitTolerance,
      completionThreshold: 0.8,
    };

    entries.push({
      id: raw.challengeId,
      collectionId: record.collectionId,
      style,
      projection: raw.projection,
      geometry,
    });
  }

  return { ok: true, data: entries };
}

async function seedCatalog(): Promise<void> {
  const parsed = parseChallengeCatalog(JSON.parse(readFileSync(CATALOG_PATH, 'utf8')) as unknown);
  if (!parsed.ok) throw new Error(`Challenge catalog validation failed: ${parsed.error}`);

  await db.$transaction(async tx => {
    for (let offset = 0; offset < parsed.data.length; offset += CHUNK_SIZE) {
      const chunk = parsed.data.slice(offset, offset + CHUNK_SIZE);
      const rows = chunk.map(item => Prisma.sql`(
        ${item.id}, ${item.collectionId}, ${item.style}, ${item.projection},
        ${JSON.stringify(item.geometry)}::jsonb
      )`);

      await tx.$executeRaw`
        INSERT INTO "Challenge" ("id", "collectionId", "style", "projection", "geometry")
        VALUES ${Prisma.join(rows)}
        ON CONFLICT ("id") DO UPDATE SET
          "collectionId" = EXCLUDED."collectionId",
          "style" = EXCLUDED."style",
          "projection" = EXCLUDED."projection",
          "geometry" = EXCLUDED."geometry"
      `;
    }
  });

  console.log(`Seeded ${parsed.data.length} approved challenges.`);
}

async function runSeed(): Promise<void> {
  try {
    await db.challenge.upsert({
      where: { id: CHALLENGE_ID },
      create: { id: CHALLENGE_ID, geometry },
      update: {},
    });
    console.log('Development challenge is available.');

    await seedCatalog();
  } catch (error) {
    console.error('Challenge seed failed.', error);
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module) {
  void runSeed();
}
