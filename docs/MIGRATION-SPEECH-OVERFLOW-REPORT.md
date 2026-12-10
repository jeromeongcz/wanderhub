# Migration report: approved projects with speech overflow

Decision D1 (approved): existing approved projects are preserved. Those with unresolved speech overflow are flagged "Approved · Timing needs correction". Nothing is revoked or deleted.

## Result

Source: `workspace/wanderer.sqlite` (the local workspace), read-only.
Method: every row in `creative_plans` with a non-null `approved` value was read, and its saved draft was evaluated with `evaluateCreativeReadiness` (the same rules the gate uses: scene-level speech and shot-level speech).

- Approved creative plans found: **0**
- Projects flagged "Timing needs correction": **0**

No project needs correction. The report is repeatable: the same read-only query can be run again on any workspace before a release.

## Scope

- The check covers the local workspace only. The test fixtures under `tests/fixtures/` are not user data and were not counted.
- Shot-level overflow is included.
