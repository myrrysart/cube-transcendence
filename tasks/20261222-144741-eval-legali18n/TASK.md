# Add English-only notice on Privacy Policy and Terms for fi and zh-CN

- STATUS: OPEN
- PRIORITY: 50
- TAGS: ready,kind-docs

## Goal

Prevent mixed-language confusion on `/privacy` and `/terms` when the selected UI language is Finnish (`fi`) or Simplified Chinese (`zh-CN`).

## Evidence / Context

- **QA Finding:** `20261221-132552/F-002` (Human Decision queue, `ux_friction` / `low`).
- **Code Pointers:** `srcs/frontend/src/LegalPage.tsx:1-21`, `srcs/frontend/src/main.tsx:11-17`, `docs/privacy-policy.md`, `docs/terms-of-service.md`.
- **Root Cause:** Navigation chrome (`← Back to game`, footer links) translates into `fi`/`zh-CN`, while the Markdown body remains English with no notice or `lang="en"` attribute.

## Acceptance Criteria

- When `language !== 'en'`, display a concise localized notice above `<article>` explaining the legal text is provided in English (and set `lang="en"` on `<article>`), **or** provide reviewed translations for `fi` and `zh-CN`.
- Re-check `/privacy` and `/terms` in `en`, `fi`, and `zh-CN`.
