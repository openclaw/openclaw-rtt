# Shared Maintainer Skills

The Crabbox skill is maintained in [openclaw/crabbox](https://github.com/openclaw/crabbox).
Maintainers must install the skill before running Crabbox proof.

Follow the [Crabbox owner guide](https://github.com/openclaw/crabbox/blob/main/docs/integrations/agents.md)
for the [skill version pinned here](https://github.com/openclaw/crabbox/tree/6b3bbea1b6b999e440c5f945280e2a58841602f9/skills/crabbox).
For a first install, use an operator-owned skill discovery directory with no
`crabbox` entry. Its resolved path must be outside this repository checkout
and any shared catalog checkout. Keep any working installation active until
you can follow the owner's staged migration procedure.

Read the complete installed `~/.agents/skills/crabbox/SKILL.md` and its required
references before use. Honor an alternate installation location configured by
the operator. If the skill is missing, report that prerequisite.

Repository test, platform, live-access, and approval rules still apply. Installing
a skill grants no credentials or authority to run remote or live operations.
Follow the [source comment rules](../../AGENTS.md#source-comments) for repository-owned tooling.
Keep shared workflow changes in their owning repositories.
