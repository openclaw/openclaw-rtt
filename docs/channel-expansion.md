# Adding a channel

The [OpenClaw repository](https://github.com/openclaw/openclaw) owns the QA harness. This repository imports evidence, keeps one JSONL file per channel and version, and builds the dashboard. See the [import guide](data-imports.md) for paths and commands.

## Existing workflows

- Telegram imports aggregate timing for `telegram-reply-chain-exact-marker` from the package live lane. Direct imports default to the historical `channel-canary` scenario unless given `--scenario`.
- Discord uses `discord-canary`. Its importer checks structured timing, summary RTT and observed messages in that order. The release workflow fills gaps against the Telegram baseline and skips known protocol gaps.
- Slack and WhatsApp share the live transport workflow. It measures channels separately, then passes the artifacts to one report job. Scheduled release runs prioritize untried versions over retries.

Every six hours, scheduled Telegram and Discord runs select up to four releases per channel. They reserve two places for releases newer than the latest measurement when older gaps remain. Unused places go to the other group. Scheduled Discord batches run one at a time.

Scheduled coverage tracks gaps from `2026.12.1`, the start of the first month under batching. A later successful release cannot hide an unfinished version. Earlier Discord gaps in the Telegram baseline remain eligible. This boundary keeps the historical gaps before December out of the new backlog.

Each group reserves one place that rotates through all eligible versions by workflow run number. This gives recorded failures a turn even when other versions never produce reports. The remaining places go to untried versions first, then to the least recently attempted versions.

For scheduled Telegram runs, a version without QA evidence no longer stops the remaining measurements. The measurement job uploads completed results, then fails so a retry measures the packages again. The report job imports the uploaded samples even when that measurement was incomplete. If no version produced evidence, the measurement job fails before uploading a report.

To cover a larger backlog immediately, run the release workflow manually. Manual version lists and RSS backfills keep their own selection rules.

## Adding a live transport

1. Verify that `pnpm openclaw qa <channel>` in the OpenClaw checkout produces a QA summary with a stable scenario ID. Register the ID, command, scenario and label in `scripts/channel-rtt-config.mjs`.
2. Add the channel to the appropriate measurement matrix. Use the shared channel queue, Convex-managed CI credentials and `OPENCLAW_QA_REDACT_PUBLIC_METADATA=1`. Keep credentials in the sampling step and disable persisted credentials in secondary checkouts.
3. Capture peak RSS with `/usr/bin/time` and record the attempt count. Pass the selected summary, observed messages and resource metrics to `scripts/import-live-transport-rtt.mjs`. Preserve the declared sibling `qa-suite-summary.json` for releases that need it.
4. Add synthetic importer tests for the artifact shape. Check dashboard ordering and coverage in `scripts/update-readme.mjs`. Run `npm test` and `npm run check`.
5. Publish through the shared report writer. Its channel allowlist in `scripts/publish-rtt-report.mjs` must include the new data and run directories. Publish only the generated README and the measured channel’s rows and results.

CI checks script syntax, tests, data and dashboard regeneration. CodeQL analyzes changes to scripts. Live measurement runs use separate workflows.
