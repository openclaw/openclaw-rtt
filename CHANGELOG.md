# Changelog

## Unreleased

- Reuse validated QA build outputs across Discord release measurements with the same patched harness. Both full builds still run before sampling.

- Use the final selected attempt in Discord, Slack and WhatsApp latency reports. A passing retry now counts as a pass. Scheduled Discord checks can stop after four verified failures on current QA reports.

- Stop scheduled Discord RTT measurements when the first four samples all fail. Keep the failed samples in the report. Runs with an early pass, manual measurements and RSS backfills keep their full sample counts.

- Bound scheduled Discord and Telegram release measurements to four versions per run and prevent overlapping scheduled Discord batches. Scheduled Telegram batches preserve completed measurements when another version produces no evidence and still fail the workflow. Manual backfills keep their existing coverage.

- Development: use the tiny AWS Crabbox class and automatic root disk sizing for routine checks.

- Check the syntax of every script in CI and `npm run check`, and align Crabbox with the measurement jobs on pnpm 12.29.0.

- Prevent scheduled imports timing out as report branches accumulate by checking merged reports in batches.

- Give routine dependency updates a seven-day Dependabot cooldown.

- Refresh CI and RTT collection to Node 24.24.0/26.15.0 and pnpm 11.29.1/12.29.0, keeping the existing runtime major versions.

- Refresh Node within the existing 24/26 runtime lines and pnpm within the existing 11/12 major versions for CI, hydration, and RTT collection.

- Use the shared Crabbox skill for maintainer proof instead of a vendored workflow copy; document installation and preserve repository approval rules.

- Publish all RTT measurements through verified pull-request merges, preserving pending reports and per-version RSS backfills under one shared writer queue.

- Label mixed Discord release runs with their passing sample count and the failed sample's reason, rather than quoting a later success. Thanks @SebTardif.

- Refresh the Docker builder action used by Telegram RTT jobs and the pnpm setup patch used by Crabbox hydration. Thanks @dependabot[bot].

- Update pnpm setup to 3.1.2 across the channel and surface QA workflows, retaining the pinned Node and pnpm runtimes. Thanks @dependabot[bot].

- Keep full weekly CodeQL analysis without duplicate main-push scans, isolate manual and scheduled runs, and scan PRs that change checkout attributes.

- Refresh pnpm within the existing major versions and update artifact actions to include rate-limit retry fixes.
- Fix Main RTT packaging failures by installing the complete Node/npm toolchain so generated locks preserve native-package platform constraints.
- Import Telegram timing from the unique effective measured observation when QA evidence also contains status-only observations; reject ambiguous timings and preserve failed observations.

- Fix concurrent release QA auth seeding leaking state directories between agents, and roll back partial compatibility patch writes while preserving file permissions. Thanks @petercheng.
- Fix channel imports, surface imports, and RSS backfills failing to find sample files in TSV lists with CRLF line endings.
- Fix surface imports recording incorrect run bounds for unordered samples or accepting invalid intermediate timestamps; normalize imported run timestamps to UTC.
- Fix aggregate channel reports counting legacy rows twice when the same channel also has versioned data files.
- Refresh pnpm setup to 3.2.0 across RTT collection workflows while retaining existing runtime pins. Thanks @dependabot[bot].
