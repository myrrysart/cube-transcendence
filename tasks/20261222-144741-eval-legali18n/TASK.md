# Add English-only notice on Privacy Policy and Terms for fi and zh-CN

- STATUS: CLOSED
- PRIORITY: 50
- TAGS: kind-docs

## Goal

Prevent mixed-language confusion on `/privacy` and `/terms` when the selected UI language is Finnish (`fi`) or Simplified Chinese (`zh-CN`).

## Evidence / Context

- **QA Finding:** `20261221-132552/F-002` (Human Decision queue, `ux_friction` / `low`).
- **Code Pointers:** `srcs/frontend/src/LegalPage.tsx:1-21`, `srcs/frontend/src/main.tsx:11-17`, `docs/privacy-policy.md`, `docs/terms-of-service.md`.
- **Root Cause:** Navigation chrome (`← Back to game`, footer links) translates into `fi`/`zh-CN`, while the Markdown body remains English with no notice or `lang="en"` attribute.

## Acceptance Criteria

- When `language !== 'en'`, display a concise localized notice above `<article>` explaining the legal text is provided in English (and set `lang="en"` on `<article>`), **or** provide reviewed translations for `fi` and `zh-CN`.
- Re-check `/privacy` and `/terms` in `en`, `fi`, and `zh-CN`.

## Closure Note

Fixed in PR #10 (`91de4e2` / `6b85ff1`): full Finnish and Simplified Chinese legal documents added with `<article lang={language}>`, bundled via `setup/frontend.Dockerfile`. Leaked internal reviewer sentences in `.fi.md` and `.zh-CN.md` body prose were removed on 2026-12-27 (`DOC_META` bumped to `version=2`). Verified by `srcs/frontend/test/evaluation.test.mjs` (`5/5` passed) and Lighthouse `/privacy` & `/terms` (`100/100/100/100`). Native-speaker review of the translations is tracked separately in `20261227-114843-eval-legal-review`.
