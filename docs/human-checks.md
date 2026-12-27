# Human Evaluation Checks

<!-- DOC_META: status=ready version=4 -->

`HUMAN_CHECK:` marks text that a human must verify or replace before the final
evaluation. It is intentionally plain text so it works in Markdown, source,
configuration, and comments.

```console
git grep -n 'HUMAN_CHECK:'
```

## Open checks

None — all human evaluation checks have been verified.

Remove a marker and its row only after the named owner has verified it.
