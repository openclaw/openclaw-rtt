# Shared Maintainer Skills

The Crabbox skill is maintained in [openclaw/crabbox](https://github.com/openclaw/crabbox).
Maintainers must install the skill before running Crabbox proof.

Review any existing `crabbox` directory or symlink in the selected skill
directory. Move that entry to an unused backup path outside active skill
discovery directories. For a symlink, move the link itself and preserve its
target. Install once the `crabbox` destination is absent.

```sh
gh skill install openclaw/crabbox skills/crabbox --pin 6b3bbea1b6b999e440c5f945280e2a58841602f9 --dir "$HOME/.agents/skills"
```

Read the complete installed `~/.agents/skills/crabbox/SKILL.md` and its required
references before use. Honor an alternate installation location configured by
the operator. If the skill is missing, report that prerequisite.

Repository test, platform, live-access, and approval rules still apply. Installing
a skill grants no credentials or authority to run remote or live operations.
Follow the [source comment rules](../../AGENTS.md#source-comments) for repository-owned tooling.
Keep shared workflow changes in their owning repositories.
