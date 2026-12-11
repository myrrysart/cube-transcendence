import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHALLENGE_PROJECTIONS, CHALLENGE_STYLES } from '../../core/protocol';
import { CATALOG_PATH, parseChallengeCatalog } from '../src/seed';
import { validateRoomSettings } from '../src/http';

test('approved-challenges.json parses into all 20 style/projection collections', () => {
  const raw = JSON.parse(readFileSync(CATALOG_PATH, 'utf8')) as unknown;
  const parsed = parseChallengeCatalog(raw);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.data.length, 735);
  assert.equal(parsed.data.every(entry => entry.geometry.hitTolerance === 0.005), true);
  const pairs = new Set(parsed.data.map(entry => `${entry.style}:${entry.projection}`));
  for (const style of CHALLENGE_STYLES) {
    for (const projection of CHALLENGE_PROJECTIONS) {
      assert.ok(pairs.has(`${style}:${projection}`), `Missing pair ${style}:${projection}`);
    }
  }
});

test('parseChallengeCatalog rejects malformed, duplicate and out-of-range records', () => {
  const validRecord = {
    collectionId: 'col-grid-single-cube-opaque-none-perspective',
    challenge: {
      challengeVersion: 2,
      challengeId: 'sample-1',
      projection: 'perspective',
      referenceFaceId: 'x:1',
      edges: [
        { id: 'r1', role: 'reference', points: [{ x: 0.2, y: 0.2 }, { x: 0.5, y: 0.2 }] },
        { id: 't1', role: 'target', points: [{ x: 0.2, y: 0.2 }, { x: 0.2, y: 0.6 }] },
      ],
      hitTolerance: 0.018,
      completionThreshold: 0.8,
    },
  };
  assert.equal(parseChallengeCatalog({ batchVersion: 2, records: [validRecord] }).ok, true);
  assert.equal(parseChallengeCatalog({ batchVersion: 1, records: [validRecord] }).ok, false);
  assert.equal(parseChallengeCatalog({ batchVersion: 2, records: [] }).ok, false);
  assert.equal(parseChallengeCatalog({ batchVersion: 2, records: [validRecord, validRecord] }).ok, false);
  assert.equal(parseChallengeCatalog({
    batchVersion: 2,
    records: [{ ...validRecord, collectionId: 'col-grid-single-cube-opaque-none-curvilinear_fisheye' }],
  }).ok, false);
  assert.equal(parseChallengeCatalog({
    batchVersion: 2,
    records: [{
      ...validRecord,
      challenge: {
        ...validRecord.challenge,
        edges: [{ id: 'r1', role: 'reference', points: [{ x: 0.2, y: 0.2 }, { x: 0.5, y: 0.2 }] }],
      },
    }],
  }).ok, false);
  assert.equal(parseChallengeCatalog({
    batchVersion: 2,
    records: [{
      ...validRecord,
      challenge: {
        ...validRecord.challenge,
        edges: [
          ...validRecord.challenge.edges,
          { id: 't2', role: 'target', points: [{ x: 1.2, y: 0.2 }, { x: 0.5, y: 0.5 }] },
        ],
      },
    }],
  }).ok, false);
});

test('validateRoomSettings enforces exact allowed style and projection filters', () => {
  assert.deepEqual(validateRoomSettings({ style: 'any', projection: 'any' }), {
    ok: true,
    data: { style: 'any', projection: 'any' },
  });
  assert.deepEqual(validateRoomSettings({ style: 'row-x-opaque-none', projection: 'curvilinear_fisheye' }), {
    ok: true,
    data: { style: 'row-x-opaque-none', projection: 'curvilinear_fisheye' },
  });
  for (const invalid of [
    null,
    [],
    {},
    { style: 'any' },
    { style: 'any', projection: 'any', extra: true },
    { style: 'unknown-style', projection: 'perspective' },
    { style: 'single-cube-opaque-none', projection: 'orthographic' },
  ]) {
    assert.equal(validateRoomSettings(invalid).ok, false);
  }
});
