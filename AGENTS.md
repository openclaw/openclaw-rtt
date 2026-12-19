# Repository Instructions

## Source comments

Write first-party source without explanatory comments. Use clear names and control
flow. Cover important invariants with tests.

When removing source comments, preserve legal notices, shebangs, required type
tags, compiler and tooling directives, and comments with a verified external
consumer. Preserve runtime strings, docstrings and fixtures. Leave generated and
vendored code intact. Remove trailing whitespace and redundant blank lines left by
the removed comments.

The import test checks the measured latency, sample count and run status in the
saved observation. [Import tests](scripts/import-result.test.mjs)

## Shared Maintainer Skills

Before Crabbox work, read [shared skill installation](.agents/skills/AGENTS.md).

## Pull Requests

Keep **Allow edits from maintainers** enabled for PRs so maintainers can help
update the branch when needed.
