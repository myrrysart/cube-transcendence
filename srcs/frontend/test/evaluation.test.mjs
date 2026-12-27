import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
after(() => server.close())
const { RoundBoard } = await server.ssrLoadModule('/src/RoundBoard.tsx')
const { LegalPage } = await server.ssrLoadModule('/src/LegalPage.tsx')
const { LanguageProvider } = await server.ssrLoadModule('/src/language/LanguageContext.tsx')
const { evaluateGame } = await server.ssrLoadModule('../core/game-engine/index.ts')
const challenge = {
  challengeVersion: 2, challengeId: 'regression', projection: 'perspective', referenceFaceId: 'front',
  hitTolerance: 0.02, completionThreshold: 0.8,
  edges: [{ id: 'target', role: 'target', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }],
}
const render = (component, language = 'en') => {
  globalThis.localStorage = { getItem: () => language }
  globalThis.sessionStorage = { getItem: () => null }
  return renderToStaticMarkup(createElement(LanguageProvider, null, component))
}
const board = entries => {
  const result = evaluateGame({ inputVersion: 1, challenge, entries })
  const publication = {
    status: 'complete', challenge, result,
    participants: entries.map(entry => ({ participantId: entry.participantId, userId: entry.participantId, label: entry.participantId, timedOut: false })),
  }
  const html = render(createElement(RoundBoard, {
    prompt: { roundId: 'regression', startsAt: new Date(0).toISOString(), endsAt: null, closeRule: 'last_submission', referenceEdges: [] },
    publication, userId: entries[1].participantId,
  }))
  return { html, result }
}

test('rendered standings preserve the engine time tie-break and personal rank', () => {
  const entries = [100, 200, 300].map((elapsedMs, i) => ({ participantId: `p${i}`, elapsedMs, drawing: { inputVersion: 1, strokes: [] } }))
  const { html, result } = board(entries)
  assert.deepEqual(result.players.map(player => player.rank), [1, 2, 3])
  assert.deepEqual([...html.matchAll(/class="result-player-rank">#(\d+)/g)].map(match => Number(match[1])), [1, 2, 3])
  assert.match(html, /Your score: 0% · Rank 2/)
})

test('rendered standings preserve a real tie and the next competition rank', () => {
  const entries = [100, 100, 300].map((elapsedMs, i) => ({ participantId: `p${i}`, elapsedMs, drawing: { inputVersion: 1, strokes: [] } }))
  const { html, result } = board(entries)
  assert.deepEqual(result.players.map(player => player.rank), [1, 1, 3])
  assert.deepEqual([...html.matchAll(/class="result-player-rank">#(\d+)/g)].map(match => Number(match[1])), [1, 1, 3])
})

test('fractional score differences that round to the same integer keep distinct ranks', () => {
  const accurate = Array.from({ length: 400 }, (_, i) => ({ x: i / 399, y: i / 399 }))
  const entries = [
    { participantId: 'p0', elapsedMs: 200, drawing: { inputVersion: 1, strokes: [{ points: accurate }] } },
    { participantId: 'p1', elapsedMs: 100, drawing: { inputVersion: 1, strokes: [{ points: [...accurate, { x: 0, y: 1 }] }] } },
  ]
  const { html, result } = board(entries)
  assert.equal(Math.round(result.players[0].score), Math.round(result.players[1].score))
  assert.deepEqual(result.players.map(player => player.rank), [1, 2])
  assert.deepEqual([...html.matchAll(/class="result-player-rank">#(\d+)/g)].map(match => Number(match[1])), [1, 2])
  assert.match(html, /99\.75%/)
})

test('both legal pages render translated bodies and the correct content language', () => {
  for (const [language, headings] of Object.entries({ en: ['Privacy Policy', 'Terms of Service'], fi: ['Tietosuojakäytäntö', 'Käyttöehdot'], 'zh-CN': ['隐私政策', '服务条款'] })) {
    for (const [index, page] of ['privacy', 'terms'].entries()) {
      const html = render(createElement(LegalPage, { page }), language)
      assert.match(html, new RegExp(`<article lang="${language}"`))
      assert.ok(html.includes(`<h1>${headings[index]}</h1>`))
      assert.ok(html.includes('jyniemit@student.hive.fi'))
      assert.ok(!html.includes('DOC_TODO'))
      assert.equal((html.match(/<h2>/g) ?? []).length, page === 'privacy' ? 5 : 6)
    }
  }
})

test('dark theme primary text and button labels meet 4.5:1 on their surfaces', async () => {
  const css = await readFile(new URL('../src/theme/themes.css', import.meta.url), 'utf8')
  const indexCss = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')
  const dark = css.match(/\[data-theme="dark"\] \{([^}]+)\}/)[1]
  const color = key => dark.match(new RegExp(`--${key}: (#[a-f0-9]{6})`))[1]
  const luminance = hex => {
    const channels = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255).map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
  }
  const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)
  for (const surface of ['background', 'surface', 'surface-raised']) assert.ok(contrast(color('primary'), color(surface)) >= 4.5)
  assert.ok(contrast(color('primary-foreground'), color('primary')) >= 4.5)
  const roomActionBlock = indexCss.match(/\.multiplayer-action-card button,\n\.multiplayer-room-actions button \{([^}]+)\}/)[1]
  assert.match(roomActionBlock, /color:\s*var\(--primary-foreground\);/)
  assert.doesNotMatch(roomActionBlock, /color:\s*white;/)
})

test('player ID lookup pattern accepts UUIDs with surrounding whitespace and rejects non-UUIDs', async () => {
  const source = await readFile(new URL('../src/PlayerProfile.tsx', import.meta.url), 'utf8')
  const patternMatch = source.match(/findPlayerId'\)\}<input required value=\{lookupId\} pattern="([^"]+)"/)
  assert.ok(patternMatch, 'expected pattern attribute on Find player by ID input')
  const htmlRegex = new RegExp(`^(?:${patternMatch[1]})$`, 'v')
  const uuid = '123e4567-e89b-12d3-a456-426614174000'
  assert.equal(htmlRegex.test(uuid), true)
  assert.equal(htmlRegex.test(`  ${uuid}\t`), true)
  assert.equal(htmlRegex.test('not-a-uuid'), false)
  assert.equal(htmlRegex.test(`${uuid} extra`), false)
})
