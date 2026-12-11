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

export type CatalogEntry = {
  readonly id: string;
  readonly collectionId: string;
  readonly style: ChallengeStyle;
  readonly projection: ChallengeProjection;
  readonly geometry: Challenge;
};

type CatalogParseResult =
  | { readonly ok: true; readonly data: readonly CatalogEntry[] }
  | { readonly ok: false; readonly error: string };

const ROLES: readonly EdgeRole[] = ['reference', 'target', 'hidden'];
const COLLECTION_PREFIX = 'col-grid-';
const CHUNK_SIZE = 100;

export const CATALOG_PATH = resolve(__dirname, '../../../prisma/approved-challenges.json');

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
  if (!collectionId.startsWith(COLLECTION_PREFIX) || !collectionId.endsWith(suffix)) return null;
  const style = collectionId.slice(COLLECTION_PREFIX.length, -suffix.length);
  return isChallengeStyle(style) ? style : null;
}

export function parseChallengeCatalog(input: unknown): CatalogParseResult {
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
    if (!style) {
      return { ok: false, error: `Record ${index} has unrecognized collectionId ${record.collectionId}.` };
    }
    if (seen.has(raw.challengeId)) {
      return { ok: false, error: `Duplicate challengeId ${raw.challengeId}.` };
    }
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
    entries.push({ id: raw.challengeId, collectionId: record.collectionId, style, projection: raw.projection, geometry });
  }
  return { ok: true, data: entries };
}

async function runSeed(): Promise<void> {
  const parsed = parseChallengeCatalog(JSON.parse(readFileSync(CATALOG_PATH, 'utf8')) as unknown);
  if (!parsed.ok) {
    console.error(`Challenge catalog validation failed: ${parsed.error}`);
    process.exitCode = 1;
    return;
  }
  const db = new PrismaClient();
  await db.$transaction(async tx => {
    for (let offset = 0; offset < parsed.data.length; offset += CHUNK_SIZE) {
      const chunk = parsed.data.slice(offset, offset + CHUNK_SIZE);
      const rows = chunk.map(item => Prisma.sql`(${item.id}, ${item.collectionId}, ${item.style}, ${item.projection}, ${JSON.stringify(item.geometry)}::jsonb)`);
      await tx.$executeRaw`
        INSERT INTO "Challenge" ("id", "collectionId", "style", "projection", "geometry")
        VALUES ${Prisma.join(rows)}
        ON CONFLICT ("id") DO UPDATE SET
          "collectionId" = EXCLUDED."collectionId",
          "style" = EXCLUDED."style",
          "projection" = EXCLUDED."projection",
          "geometry" = EXCLUDED."geometry"`;
    }
  }).then(() => console.log(`Seeded ${parsed.data.length} approved challenges.`))
    .finally(() => db.$disconnect())
    .catch(() => { console.error('Challenge seed failed.'); process.exitCode = 1; });
}

if (require.main === module) {
  void runSeed().catch(() => { console.error('Challenge seed failed.'); process.exitCode = 1; });
}
