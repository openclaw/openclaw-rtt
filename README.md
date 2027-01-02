# OpenClaw RTT

![OpenClaw RTT banner](docs/assets/readme-banner.jpg)

The [OpenClaw QA harness](https://github.com/openclaw/openclaw) sends a controlled message and times how long the reply takes to appear in the channel. This repository stores those measurements and generates the dashboards below.

```text
test driver → channel → OpenClaw gateway and agent → channel → observed reply
```

RTT includes API latency, polling, routing and the agent turn. `p50` and `p95` are the median and 95th percentile of successful samples. RSS measures peak process memory and can include QA startup costs. Compare releases within a channel because each channel has a different scenario and harness.

The [import guide](docs/data-imports.md) covers data layout, RSS backfills and recovering a retained report. A pending report holds later imports across all channels and surfaces.

- [Dashboard](#dashboard)
- [Surface Dashboard](#surface-dashboard)
- [Release Coverage Matrix](#release-coverage-matrix)
- [Surface Release Coverage](#surface-release-coverage)
- [Telegram Release Runs](#telegram-release-runs)
- [Discord Release Runs](#discord-release-runs)
- [Slack Release Runs](#slack-release-runs)
- [WhatsApp Release Runs](#whatsapp-release-runs)

## Dashboard

Current `openclaw@main` channel snapshot. Channel jobs run on separate schedules, so the latest import time and latest version/ref sit above the compact table. If the newest run failed, the RTT columns keep the last usable passing sample and the Status column names the current failure.

<!-- latest-main:start -->

Latest imported channel run: `2027-01-02T07:06:04.672Z` · latest `2026.12.27` / `cd4a5df68d`

| Channel | RTT p50 | RTT p95 | RSS p50 | RSS p95 | Status |
|---|---:|---:|---:|---:|---|
| Telegram | `2,000ms` | `2,003ms` | `92MB` | `92MB` | ok |
| Discord | `3,061ms` | `3,271ms` | `1,871MB` | `1,900MB` | ok |
| Slack | `2,207ms` | `2,222ms` | `1,732MB` | `1,743MB` | stale: latest failed; showing last pass (failed) |
| WhatsApp | `3,143ms` | `3,638ms` | `1,049MB` | `1,055MB` | stale: latest failed; showing last pass (failed: QA command exited with status 1 after producing a missing summary.) |

<!-- latest-main:end -->

Operator notes: [Data imports and layout](docs/data-imports.md) · [Channel expansion](docs/channel-expansion.md).

## Surface Dashboard

RPC and Control UI rows use the same normalized RTT shape as channel rows, but they are not transport channels. RPC rows come only from direct loopback Gateway WebSocket calls in `rpc-gateway-smoke`; supported releases without an imported native result remain honest gaps. Control UI rows come from mocked browser/Gateway flows with explicit `control-ui.*` performance events or scenario RTT measurements.

<!-- surface-latest:start -->

Latest imported surface run: `2027-01-02T06:39:58.311Z` · latest `2026.12.27` / `e969d7355a`

| Surface | RTT p50 | RTT p95 | RSS p50 | RSS p95 | Status |
|---|---:|---:|---:|---:|---|
| RPC | `1ms` | `1ms` | `95MB` | `116MB` | ok: gateway RPC |
| Control UI | `294ms` | `310ms` | `600MB` | `1,870MB` | ok: browser/Gateway |

<!-- surface-latest:end -->

## Release Coverage Matrix

Version-by-version RTT coverage for release canaries and non-channel surfaces. The matrix, per-channel release tables, and surface coverage table follow the same imported release-version axis from `2026.4.24` onward. A `-` cell means no row has been imported for that target/version yet; `n/a` means the release predates that target's harness or has a known protocol/collection gap; `blocked`, `timeout`, `logged out`, and `auth 401` name imported failed runs without usable RTT.

Use this as release coverage and regression signal, not a channel speed ranking. Channel cells show RTT `p50` for that channel's release scenario; surface cells show RTT `p50` from that surface's own measurement harness. Channel timing is never reused as RPC data. `p50 σ` is the standard deviation across populated target p50 values for that release. Older Telegram/Discord-only history remains in the per-channel release tables below.

<!-- release-coverage:start -->

Latest imported release coverage run: `2027-01-02T07:04:11.863Z`

| Version | p50 σ | Telegram | Discord | Slack | WhatsApp | RPC | Control UI |
|---|---:|---:|---:|---:|---:|---:|---:|
| `2027.1.1-beta.1` | `893ms` | `2,000ms` | - | fail | fail | `0ms` | `235ms` |
| `2026.12.27` | `1,154ms` | `1,997ms` | `2,717ms` | fail | fail | `0ms` | `221ms` |
| `2026.12.26` | `1,262ms` | `2,000ms` | `3,041ms` | fail | fail | `1ms` | `221ms` |
| `2026.12.25` | `1,075ms` | `1,999ms` | `2,463ms` | fail | fail | `1ms` | `222ms` |
| `2026.12.24` | `1,070ms` | `2,000ms` | `2,450ms` | fail | fail | `1ms` | `230ms` |
| `2026.12.24-beta.3` | `1,101ms` | `1,999ms` | `2,566ms` | fail | fail | `1ms` | `248ms` |
| `2026.12.24-beta.2` | `1,087ms` | `2,001ms` | `2,497ms` | fail | fail | `1ms` | `217ms` |
| `2026.12.24-beta.1` | `1,298ms` | `2,000ms` | `3,127ms` | fail | fail | `1ms` | `193ms` |
| `2026.12.23` | `897ms` | `2,000ms` | - | fail | fail | `1ms` | `209ms` |
| `2026.12.22` | `896ms` | `1,998ms` | - | fail | fail | `0ms` | `212ms` |
| `2026.12.21` | `896ms` | `1,999ms` | - | fail | fail | `1ms` | `215ms` |
| `2026.12.21-beta.3` | `895ms` | `2,001ms` | - | fail | fail | `0ms` | `223ms` |
| `2026.12.21-beta.2` | `1,449ms` | `1,999ms` | `3,571ms` | fail | fail | `1ms` | `224ms` |
| `2026.12.21-beta.1` | `876ms` | `1,997ms` | - | fail | fail | `3ms` | `311ms` |
| `2026.12.20` | `896ms` | `1,999ms` | - | fail | fail | `0ms` | `214ms` |
| `2026.12.19` | `894ms` | `1,992ms` | - | fail | fail | `1ms` | `209ms` |
| `2026.12.18` | `818ms` | `1,998ms` | - | fail | fail | `2ms` | `840ms` |
| `2026.12.18-beta.3` | `897ms` | `2,000ms` | - | fail | fail | `1ms` | `213ms` |
| `2026.12.18-beta.2` | `897ms` | `1,999ms` | - | fail | fail | `1ms` | `209ms` |
| `2026.12.18-beta.1` | `896ms` | `1,999ms` | - | fail | fail | `1ms` | `212ms` |
| `2026.12.17` | `897ms` | `1,999ms` | - | fail | fail | `1ms` | `209ms` |
| `2026.12.16` | `898ms` | `1,999ms` | - | fail | fail | `0ms` | `206ms` |
| `2026.12.15` | `1,217ms` | `1,999ms` | `2,899ms` | fail | fail | `0ms` | `208ms` |
| `2026.12.15-beta.3` | `893ms` | `1,998ms` | - | fail | fail | `1ms` | `229ms` |
| `2026.12.15-beta.2` | `894ms` | `2,000ms` | - | fail | fail | `0ms` | `226ms` |
| `2026.12.15-beta.1` | `889ms` | `2,000ms` | - | fail | fail | `1ms` | `253ms` |
| `2026.12.14` | `1,300ms` | `2,000ms` | `3,149ms` | fail | fail | `1ms` | `220ms` |
| `2026.12.13` | `1,069ms` | `1,999ms` | `2,470ms` | fail | fail | `1ms` | `261ms` |
| `2026.12.12` | `1,142ms` | `1,998ms` | `2,719ms` | fail | fail | `1ms` | `282ms` |
| `2026.12.12-beta.3` | `1,163ms` | `1,999ms` | `2,731ms` | fail | fail | `1ms` | `204ms` |
| `2026.12.12-beta.2` | `1,178ms` | `2,002ms` | `2,785ms` | fail | fail | `1ms` | `216ms` |
| `2026.12.12-beta.1` | `1,157ms` | `1,998ms` | `2,780ms` | fail | fail | `1ms` | `305ms` |
| `2026.12.11` | `896ms` | `2,000ms` | timeout | fail | fail | `6ms` | `210ms` |
| `2026.12.10` | `898ms` | `2,001ms` | timeout | fail | fail | `5ms` | `203ms` |
| `2026.12.9` | `895ms` | `1,999ms` | timeout | fail | fail | `5ms` | `214ms` |
| `2026.12.9-beta.3` | `871ms` | `1,990ms` | timeout | fail | fail | `6ms` | `318ms` |
| `2026.12.9-beta.2` | `887ms` | `1,999ms` | timeout | fail | fail | `3ms` | `258ms` |
| `2026.12.9-beta.1` | `891ms` | `1,997ms` | timeout | fail | fail | `5ms` | `229ms` |
| `2026.12.8` | `899ms` | `1,999ms` | timeout | fail | fail | `4ms` | `193ms` |
| `2026.12.7` | `895ms` | `1,999ms` | timeout | fail | fail | `5ms` | `214ms` |
| `2026.12.6` | `901ms` | `1,999ms` | timeout | fail | fail | `5ms` | `183ms` |
| `2026.12.6-beta.3` | `888ms` | `2,000ms` | timeout | fail | fail | `5ms` | `250ms` |
| `2026.12.6-beta.2` | `900ms` | `1,999ms` | timeout | fail | fail | `6ms` | `185ms` |
| `2026.12.6-beta.1` | `897ms` | `1,999ms` | timeout | fail | fail | `5ms` | `203ms` |
| `2026.12.5` | `895ms` | `2,000ms` | timeout | fail | fail | `6ms` | `214ms` |
| `2026.12.4` | `900ms` | `1,998ms` | timeout | fail | fail | `1ms` | `192ms` |
| `2026.12.3` | `902ms` | `2,002ms` | timeout | fail | fail | `5ms` | `183ms` |
| `2026.12.2` | `899ms` | `2,000ms` | timeout | fail | fail | `7ms` | `194ms` |
| `2026.12.1` | `901ms` | `2,003ms` | timeout | fail | fail | `6ms` | `190ms` |
| `2026.12.1-beta.4` | `892ms` | `1,999ms` | timeout | fail | fail | `5ms` | `227ms` |
| `2026.12.1-beta.3` | `886ms` | `2,001ms` | timeout | fail | fail | `1ms` | `270ms` |
| `2026.12.1-beta.2` | `901ms` | `1,999ms` | timeout | fail | fail | `3ms` | `183ms` |
| `2026.12.1-beta.1` | `901ms` | `2,000ms` | timeout | fail | fail | `4ms` | `186ms` |
| `2026.11.36` | n/a | - | - | fail | fail | - | - |
| `2026.11.35` | n/a | - | - | fail | fail | - | - |
| `2026.11.34` | n/a | - | - | fail | fail | - | - |
| `2026.11.33` | n/a | - | - | fail | fail | - | - |
| `2026.11.13` | `900ms` | `2,000ms` | timeout | fail | fail | `6ms` | `187ms` |
| `2026.11.12` | `902ms` | `2,000ms` | timeout | fail | fail | `5ms` | `181ms` |
| `2026.11.11` | `900ms` | `1,998ms` | timeout | fail | fail | `5ms` | `187ms` |
| `2026.11.10` | `900ms` | `1,998ms` | timeout | fail | fail | `5ms` | `184ms` |
| `2026.11.10-beta.3` | `892ms` | `1,997ms` | timeout | fail | fail | `6ms` | `221ms` |
| `2026.11.10-beta.2` | `897ms` | `1,995ms` | timeout | fail | fail | `5ms` | `195ms` |
| `2026.11.10-beta.1` | `891ms` | `1,999ms` | timeout | fail | fail | `12ms` | `222ms` |
| `2026.11.9` | `433ms` | `1,000ms` | timeout | fail | fail | `6ms` | `181ms` |
| `2026.11.8` | `412ms` | `999ms` | timeout | fail | fail | `4ms` | `358ms` |
| `2026.11.7` | `438ms` | `1,000ms` | timeout | fail | fail | `6ms` | `155ms` |
| `2026.11.6` | `432ms` | `996ms` | timeout | fail | fail | `1ms` | `186ms` |
| `2026.11.5` | `436ms` | `995ms` | timeout | fail | fail | `1ms` | `160ms` |
| `2026.11.5-beta.4` | `433ms` | `1,000ms` | timeout | fail | fail | `1ms` | `194ms` |
| `2026.11.5-beta.3` | `438ms` | `1,001ms` | timeout | fail | fail | `1ms` | `165ms` |
| `2026.11.5-beta.2` | `429ms` | `998ms` | timeout | fail | fail | `1ms` | `209ms` |
| `2026.11.5-beta.1` | `435ms` | `999ms` | timeout | fail | fail | `1ms` | `176ms` |
| `2026.11.4` | `509ms` | `999ms` | `1,163ms` | fail | fail | `1ms` | `148ms` |
| `2026.11.3` | `454ms` | `1,000ms` | `1,124ms` | fail | fail | `2ms` | `407ms` |
| `2026.11.2` | `530ms` | `1,055ms` | `1,205ms` | fail | fail | `2ms` | `162ms` |
| `2026.11.1` | `517ms` | `1,004ms` | `1,201ms` | fail | fail | `1ms` | `168ms` |
| `2026.10.35` | n/a | - | - | fail | fail | - | - |
| `2026.10.34` | n/a | - | - | fail | fail | - | - |
| `2026.10.33` | n/a | - | - | fail | fail | - | - |
| `2026.10.10` | `466ms` | `1,000ms` | `1,011ms` | fail | fail | `2ms` | `158ms` |
| `2026.10.10-beta.5` | `485ms` | `1,002ms` | `1,077ms` | fail | fail | `1ms` | `153ms` |
| `2026.10.10-beta.4` | `472ms` | `998ms` | `1,037ms` | fail | fail | `2ms` | `160ms` |
| `2026.10.10-beta.3` | `483ms` | `1,002ms` | `1,123ms` | fail | fail | `2ms` | `227ms` |
| `2026.10.10-beta.2` | `572ms` | `1,001ms` | `1,375ms` | fail | fail | `3ms` | `157ms` |
| `2026.10.10-beta.1` | `514ms` | `1,014ms` | `1,219ms` | fail | fail | `3ms` | `215ms` |
| `2026.10.9` | `617ms` | `1,300ms` | `1,315ms` | fail | fail | `4ms` | `153ms` |
| `2026.10.8` | `765ms` | `1,862ms` | `1,379ms` | fail | fail | `10ms` | `273ms` |
| `2026.10.7` | `608ms` | `1,001ms` | `1,458ms` | fail | fail | `3ms` | `119ms` |
| `2026.10.6` | `549ms` | `1,090ms` | `1,264ms` | fail | fail | `9ms` | `177ms` |
| `2026.10.5` | `657ms` | `1,000ms` | `1,609ms` | fail | fail | `4ms` | `127ms` |
| `2026.10.5-beta.4` | `560ms` | `1,003ms` | `1,331ms` | fail | fail | `7ms` | `142ms` |
| `2026.10.5-beta.3` | `582ms` | `1,349ms` | `1,181ms` | fail | fail | `10ms` | `224ms` |
| `2026.10.5-beta.2` | `611ms` | `1,046ms` | `1,452ms` | fail | fail | `7ms` | `120ms` |
| `2026.10.5-beta.1` | `2,101ms` | `1,004ms` | `5,157ms` | fail | fail | `5ms` | `150ms` |
| `2026.10.4` | `2,220ms` | `1,001ms` | `5,436ms` | fail | fail | `3ms` | `154ms` |
| `2026.10.3` | `2,304ms` | `1,002ms` | `5,657ms` | fail | fail | `4ms` | `213ms` |
| `2026.10.2` | `2,245ms` | `999ms` | `5,491ms` | fail | fail | `3ms` | `143ms` |
| `2026.10.1` | `2,161ms` | `999ms` | `5,280ms` | fail | fail | `3ms` | `111ms` |
| `2026.10.1-beta.2` | `2,299ms` | `998ms` | `5,614ms` | fail | fail | `3ms` | `133ms` |
| `2026.10.1-beta.1` | `1,419ms` | `1,002ms` | `3,544ms` | fail | fail | `6ms` | `153ms` |
| `2026.9.37` | n/a | - | - | fail | fail | - | - |
| `2026.9.36` | n/a | - | - | fail | fail | - | - |
| `2026.9.35` | n/a | - | - | fail | fail | - | - |
| `2026.9.34` | n/a | - | - | fail | fail | - | - |
| `2026.9.33` | n/a | - | - | fail | fail | - | - |
| `2026.9.9` | `2,087ms` | `1,000ms` | `5,111ms` | fail | fail | `3ms` | `121ms` |
| `2026.9.8` | `2,215ms` | `1,002ms` | `5,407ms` | fail | fail | `2ms` | `110ms` |
| `2026.9.7` | `1,655ms` | `998ms` | `4,102ms` | fail | fail | `5ms` | `146ms` |
| `2026.9.6` | `1,439ms` | `1,000ms` | `3,590ms` | fail | fail | `1ms` | `154ms` |
| `2026.9.5` | `700ms` | `999ms` | `1,730ms` | fail | fail | `1ms` | `131ms` |
| `2026.9.4` | `912ms` | `1,000ms` | `2,294ms` | fail | fail | `1ms` | `145ms` |
| `2026.9.3` | `559ms` | `999ms` | `1,370ms` | fail | fail | `1ms` | `218ms` |
| `2026.9.2` | `1,199ms` | `1,001ms` | `1,314ms` | `3,328ms` | fail | `0ms` | `112ms` |
| `2026.9.1` | `1,491ms` | `1,002ms` | `3,692ms` | `2,925ms` | fail | `1ms` | `156ms` |
| `2026.9.1-beta.1` | `1,047ms` | `999ms` | `1,492ms` | `2,983ms` | fail | `1ms` | `334ms` |
| `2026.8.35` | n/a | - | - | - | fail | - | - |
| `2026.8.34` | n/a | - | - | - | fail | - | - |
| `2026.8.33` | n/a | - | - | - | fail | - | - |
| `2026.8.2` | `1,029ms` | `1,002ms` | `1,392ms` | `2,887ms` | fail | `0ms` | `207ms` |
| `2026.8.1` | `1,151ms` | `1,001ms` | `2,329ms` | `2,944ms` | fail | `1ms` | `260ms` |
| `2026.8.1-beta.3` | `737ms` | `1,016ms` | `1,862ms` | `1,618ms` | fail | `1ms` | `222ms` |
| `2026.8.1-beta.2` | `1,701ms` | `1,022ms` | timeout | `4,233ms` | fail | `1ms` | `194ms` |
| `2026.8.1-beta.1` | `1,486ms` | `1,023ms` | `3,700ms` | `2,935ms` | fail | `1ms` | `201ms` |
| `2026.7.35` | n/a | - | - | - | fail | - | - |
| `2026.7.34` | n/a | - | - | - | fail | - | - |
| `2026.7.33` | n/a | - | - | - | fail | - | - |
| `2026.7.2-beta.7` | `1,681ms` | `1,020ms` | `3,072ms` | `4,223ms` | fail | `0ms` | `109ms` |
| `2026.7.2-beta.6` | `1,423ms` | `1,051ms` | `2,996ms` | `3,369ms` | fail | `1ms` | `106ms` |
| `2026.7.2-beta.5` | `1,644ms` | `1,031ms` | `3,938ms` | `3,330ms` | fail | `13ms` | `102ms` |
| `2026.7.2-beta.4` | `1,266ms` | `1,024ms` | `2,149ms` | `3,344ms` | fail | `22ms` | `113ms` |
| `2026.7.2-beta.3` | `2,251ms` | `1,024ms` | `5,977ms` | `3,352ms` | fail | `5ms` | `313ms` |
| `2026.7.2-beta.2` | `1,076ms` | `1,018ms` | `2,042ms` | `2,889ms` | fail | `5ms` | `314ms` |
| `2026.7.2-beta.1` | `1,711ms` | `1,024ms` | `1,872ms` | `4,764ms` | fail | `6ms` | `306ms` |
| `2026.7.1-2` | `1,146ms` | `1,001ms` | `2,090ms` | `3,071ms` | fail | `4ms` | `281ms` |
| `2026.7.1-1` | `1,348ms` | `1,028ms` | `2,088ms` | `3,655ms` | fail | `8ms` | `195ms` |
| `2026.7.1` | `1,197ms` | `1,022ms` | `1,797ms` | `3,333ms` | fail | `7ms` | `280ms` |
| `2026.7.1-beta.6` | `1,191ms` | `1,024ms` | `1,808ms` | `3,335ms` | fail | `8ms` | `328ms` |
| `2026.7.1-beta.5` | `1,719ms` | `984ms` | `1,776ms` | `4,778ms` | fail | `6ms` | `288ms` |
| `2026.7.1-beta.4` | `1,345ms` | n/a | `1,787ms` | `3,378ms` | fail | `8ms` | `284ms` |
| `2026.7.1-beta.2` | `1,206ms` | `1,992ms` | `1,666ms` | `3,352ms` | fail | `6ms` | `341ms` |
| `2026.7.1-beta.1` | `1,259ms` | `1,903ms` | `1,889ms` | `3,549ms` | fail | `7ms` | `407ms` |
| `2026.6.35` | n/a | - | - | - | fail | - | - |
| `2026.6.34` | `1,182ms` | `1,000ms` | `1,770ms` | `3,348ms` | fail | `7ms` | `400ms` |
| `2026.6.33` | `1,012ms` | `1,029ms` | `1,425ms` | `2,909ms` | fail | `6ms` | `360ms` |
| `2026.6.11` | `1,127ms` | `999ms` | `1,728ms` | `3,213ms` | fail | `20ms` | `413ms` |
| `2026.6.11-beta.2` | `1,120ms` | `988ms` | `1,759ms` | `3,174ms` | fail | `6ms` | `413ms` |
| `2026.6.11-beta.1` | `1,123ms` | `1,850ms` | `1,876ms` | `3,120ms` | fail | `5ms` | `407ms` |
| `2026.6.10` | `1,645ms` | `1,961ms` | `1,790ms` | `4,698ms` | fail | `18ms` | `407ms` |
| `2026.6.10-beta.2` | `1,170ms` | `1,945ms` | `1,795ms` | `3,275ms` | fail | `17ms` | `402ms` |
| `2026.6.10-beta.1` | `1,252ms` | `1,955ms` | `1,971ms` | `3,518ms` | fail | `24ms` | `411ms` |
| `2026.6.9` | `1,208ms` | `1,974ms` | `2,166ms` | `3,301ms` | fail | `14ms` | `403ms` |
| `2026.6.9-beta.1` | `1,205ms` | `1,970ms` | `2,167ms` | `3,293ms` | fail | `17ms` | `405ms` |
| `2026.6.8` | `1,241ms` | `1,984ms` | `2,340ms` | `3,363ms` | fail | `20ms` | `417ms` |
| `2026.6.8-beta.2` | `1,756ms` | `1,927ms` | `2,016ms` | `4,978ms` | fail | `17ms` | `354ms` |
| `2026.6.8-beta.1` | `1,254ms` | `1,971ms` | `2,075ms` | `3,096ms` | `3,344ms` | `20ms` | `349ms` |
| `2026.6.7-beta.1` | `1,261ms` | `1,003ms` | `2,107ms` | `2,947ms` | `3,326ms` | `22ms` | `316ms` |
| `2026.6.6` | `1,191ms` | `1,038ms` | `2,249ms` | `3,172ms` | fail | `16ms` | `307ms` |
| `2026.6.6-beta.2` | `1,138ms` | `1,109ms` | `1,929ms` | `3,199ms` | fail | `19ms` | `407ms` |
| `2026.6.5` | `1,260ms` | `1,002ms` | `2,068ms` | `3,148ms` | `3,135ms` | `10ms` | `308ms` |
| `2026.6.5-beta.6` | `1,205ms` | `993ms` | `1,800ms` | `2,947ms` | `3,125ms` | `14ms` | `306ms` |
| `2026.6.5-beta.5` | `1,144ms` | `1,145ms` | `1,933ms` | `3,130ms` | `2,668ms` | `19ms` | `346ms` |
| `2026.6.5-beta.3` | `1,198ms` | `1,013ms` | `1,892ms` | `3,151ms` | `2,869ms` | `14ms` | `310ms` |
| `2026.6.5-beta.2` | `1,229ms` | `1,013ms` | `1,837ms` | `3,177ms` | `3,029ms` | `7ms` | `333ms` |
| `2026.6.5-beta.1` | `1,221ms` | `1,019ms` | `1,792ms` | `3,192ms` | `3,031ms` | `4ms` | `398ms` |
| `2026.6.2-beta.1` | `1,239ms` | `1,001ms` | `1,737ms` | `3,221ms` | `3,020ms` | `6ms` | `308ms` |
| `2026.6.1` | `1,292ms` | `1,059ms` | `1,862ms` | `3,190ms` | `3,303ms` | `6ms` | `303ms` |
| `2026.6.1-beta.3` | `1,244ms` | `1,089ms` | `1,852ms` | `3,209ms` | `3,147ms` | `6ms` | `401ms` |
| `2026.6.1-beta.2` | `1,165ms` | `988ms` | `1,824ms` | `2,940ms` | `3,072ms` | `7ms` | n/a |
| `2026.6.1-beta.1` | `1,203ms` | `1,009ms` | `1,865ms` | `2,915ms` | `3,267ms` | `9ms` | n/a |
| `2026.5.31-beta.4` | `1,189ms` | `1,139ms` | `1,953ms` | `3,241ms` | `2,957ms` | `7ms` | n/a |
| `2026.5.31-beta.3` | `1,300ms` | `998ms` | `2,030ms` | `3,353ms` | `3,293ms` | `11ms` | n/a |
| `2026.5.31-beta.2` | `1,236ms` | `993ms` | `1,829ms` | `3,355ms` | `2,977ms` | `15ms` | n/a |
| `2026.5.31-beta.1` | `1,237ms` | `1,003ms` | `1,779ms` | `3,251ms` | `3,113ms` | `12ms` | n/a |
| `2026.5.30-beta.1` | `1,469ms` | `998ms` | `3,344ms` | `3,500ms` | `3,446ms` | `8ms` | n/a |
| `2026.5.28` | `1,273ms` | `993ms` | `2,728ms` | `3,143ms` | `3,140ms` | `12ms` | n/a |
| `2026.5.28-beta.4` | `1,267ms` | `994ms` | `2,665ms` | `3,183ms` | `3,133ms` | `29ms` | n/a |
| `2026.5.28-beta.3` | `1,230ms` | `1,165ms` | `2,849ms` | `2,900ms` | `3,205ms` | `27ms` | n/a |
| `2026.5.28-beta.1` | `1,236ms` | `991ms` | `2,280ms` | `3,223ms` | `3,061ms` | `10ms` | n/a |
| `2026.5.27` | `1,186ms` | `1,487ms` | `4,340ms` | `4,427ms` | `3,630ms` | n/a | n/a |
| `2026.5.27-beta.1` | `94ms` | fail | `4,308ms` | `4,410ms` | `4,181ms` | n/a | n/a |
| `2026.5.26` | `1,520ms` | `1,017ms` | `4,649ms` | `4,432ms` | `4,486ms` | n/a | n/a |
| `2026.5.26-beta.2` | `1,537ms` | `1,050ms` | `4,682ms` | `4,525ms` | `4,584ms` | n/a | n/a |
| `2026.5.26-beta.1` | `1,380ms` | `1,417ms` | `4,557ms` | `4,934ms` | `4,102ms` | n/a | n/a |
| `2026.5.25-beta.1` | `1,338ms` | `1,348ms` | `4,502ms` | `4,603ms` | `4,126ms` | n/a | n/a |
| `2026.5.24-beta.2` | `4,180ms` | `2,927ms` | `14,617ms` | `8,610ms` | `10,153ms` | n/a | n/a |
| `2026.5.24-beta.1` | `5,671ms` | `2,318ms` | `17,943ms` | `7,152ms` | `8,215ms` | n/a | n/a |
| `2026.5.22` | `5,723ms` | `2,281ms` | `17,987ms` | `6,835ms` | `8,301ms` | n/a | n/a |
| `2026.5.22-beta.1` | `5,543ms` | `2,265ms` | `17,559ms` | `7,071ms` | `8,090ms` | n/a | n/a |
| `2026.5.20` | `2,336ms` | `1,004ms` | `5,189ms` | `4,957ms` | `7,506ms` | n/a | n/a |
| `2026.5.20-beta.2` | `2,635ms` | `1,002ms` | `7,346ms` | `5,813ms` | `7,515ms` | n/a | n/a |
| `2026.5.20-beta.1` | `2,774ms` | `1,054ms` | `7,047ms` | `4,609ms` | `8,336ms` | n/a | n/a |
| `2026.5.19` | `2,423ms` | `1,444ms` | `6,951ms` | `4,727ms` | `7,666ms` | n/a | n/a |
| `2026.5.19-beta.2` | `2,669ms` | `1,036ms` | `7,279ms` | `4,713ms` | `7,769ms` | n/a | n/a |
| `2026.5.19-beta.1` | `2,355ms` | `1,224ms` | `5,092ms` | `4,551ms` | `7,852ms` | n/a | n/a |
| `2026.5.18` | `2,659ms` | `1,061ms` | `7,318ms` | `4,253ms` | `7,618ms` | n/a | n/a |
| `2026.5.18-beta.1` | `2,513ms` | `1,017ms` | `5,957ms` | `5,497ms` | `7,875ms` | n/a | n/a |
| `2026.5.16-beta.7` | `2,425ms` | `1,583ms` | `7,307ms` | `4,704ms` | `7,607ms` | n/a | n/a |
| `2026.5.16-beta.6` | `2,469ms` | `1,417ms` | `7,844ms` | `4,719ms` | `6,886ms` | n/a | n/a |
| `2026.5.16-beta.5` | `2,643ms` | `1,386ms` | timeout | `4,877ms` | `7,853ms` | n/a | n/a |
| `2026.5.16-beta.4` | `9,795ms` | `1,221ms` | `26,263ms` | `4,255ms` | `6,888ms` | n/a | n/a |
| `2026.5.16-beta.3` | `9,873ms` | `1,112ms` | `26,771ms` | `4,690ms` | `8,644ms` | n/a | n/a |
| `2026.5.16-beta.2` | `9,836ms` | `1,050ms` | `26,639ms` | `4,751ms` | `8,377ms` | n/a | n/a |
| `2026.5.16-beta.1` | `7,659ms` | `1,196ms` | `21,140ms` | `4,205ms` | `6,714ms` | n/a | n/a |
| `2026.5.14-beta.2` | `7,725ms` | `990ms` | `21,273ms` | `4,621ms` | `6,439ms` | n/a | n/a |
| `2026.5.14-beta.1` | `8,082ms` | `1,004ms` | `22,035ms` | `4,211ms` | `6,636ms` | n/a | n/a |
| `2026.5.12` | `7,071ms` | `2,858ms` | `20,640ms` | `4,170ms` | `7,035ms` | n/a | n/a |
| `2026.5.9-beta.1` | `5,604ms` | `2,517ms` | `16,759ms` | `4,488ms` | `4,971ms` | n/a | n/a |
| `2026.5.7` | `6,981ms` | `3,499ms` | `18,948ms` | `4,877ms` | n/a | n/a | n/a |
| `2026.5.6` | `6,537ms` | `3,497ms` | `18,001ms` | `4,876ms` | n/a | n/a | n/a |
| `2026.5.4` | `6,926ms` | `3,504ms` | `18,937ms` | `5,121ms` | n/a | n/a | n/a |
| `2026.5.3` | `738ms` | `3,505ms` | n/a | `4,980ms` | n/a | n/a | n/a |
| `2026.5.2` | `8,323ms` | `3,501ms` | `20,146ms` | n/a | n/a | n/a | n/a |
| `2026.4.29` | n/a | `17,936ms` | n/a | n/a | n/a | n/a | n/a |
| `2026.4.27` | `16,110ms` | `4,639ms` | `36,858ms` | n/a | n/a | n/a | n/a |
| `2026.4.26` | `13,405ms` | `5,880ms` | `32,689ms` | n/a | n/a | n/a | n/a |
| `2026.4.25` | `20,925ms` | `7,508ms` | `49,357ms` | n/a | n/a | n/a | n/a |
| `2026.4.24` | `15,325ms` | `2,679ms` | `33,328ms` | n/a | n/a | n/a | n/a |

<!-- release-coverage:end -->

## Surface Release Coverage

The surface matrix tracks non-channel coverage separately so channel regressions do not get mixed with Gateway RPC or Control UI browser timing. RPC cells contain only native Gateway measurements starting at `2026.5.28-beta.1`; `-` marks a supported release with no imported native result, while earlier releases remain `n/a`. Control UI release cells require explicit surface measurements and start at `2026.6.1-beta.3`.

<!-- surface-release-coverage:start -->

Latest imported surface run: `2027-01-01T18:44:08.720Z`

| Version | RPC | Control UI |
|---|---:|---:|
| `2027.1.1-beta.1` | `0ms` | `235ms` |
| `2026.12.27` | `0ms` | `221ms` |
| `2026.12.26` | `1ms` | `221ms` |
| `2026.12.25` | `1ms` | `222ms` |
| `2026.12.24` | `1ms` | `230ms` |
| `2026.12.24-beta.3` | `1ms` | `248ms` |
| `2026.12.24-beta.2` | `1ms` | `217ms` |
| `2026.12.24-beta.1` | `1ms` | `193ms` |
| `2026.12.23` | `1ms` | `209ms` |
| `2026.12.22` | `0ms` | `212ms` |
| `2026.12.21` | `1ms` | `215ms` |
| `2026.12.21-beta.3` | `0ms` | `223ms` |
| `2026.12.21-beta.2` | `1ms` | `224ms` |
| `2026.12.21-beta.1` | `3ms` | `311ms` |
| `2026.12.20` | `0ms` | `214ms` |
| `2026.12.19` | `1ms` | `209ms` |
| `2026.12.18` | `2ms` | `840ms` |
| `2026.12.18-beta.3` | `1ms` | `213ms` |
| `2026.12.18-beta.2` | `1ms` | `209ms` |
| `2026.12.18-beta.1` | `1ms` | `212ms` |
| `2026.12.17` | `1ms` | `209ms` |
| `2026.12.16` | `0ms` | `206ms` |
| `2026.12.15` | `0ms` | `208ms` |
| `2026.12.15-beta.3` | `1ms` | `229ms` |
| `2026.12.15-beta.2` | `0ms` | `226ms` |
| `2026.12.15-beta.1` | `1ms` | `253ms` |
| `2026.12.14` | `1ms` | `220ms` |
| `2026.12.13` | `1ms` | `261ms` |
| `2026.12.12` | `1ms` | `282ms` |
| `2026.12.12-beta.3` | `1ms` | `204ms` |
| `2026.12.12-beta.2` | `1ms` | `216ms` |
| `2026.12.12-beta.1` | `1ms` | `305ms` |
| `2026.12.11` | `6ms` | `210ms` |
| `2026.12.10` | `5ms` | `203ms` |
| `2026.12.9` | `5ms` | `214ms` |
| `2026.12.9-beta.3` | `6ms` | `318ms` |
| `2026.12.9-beta.2` | `3ms` | `258ms` |
| `2026.12.9-beta.1` | `5ms` | `229ms` |
| `2026.12.8` | `4ms` | `193ms` |
| `2026.12.7` | `5ms` | `214ms` |
| `2026.12.6` | `5ms` | `183ms` |
| `2026.12.6-beta.3` | `5ms` | `250ms` |
| `2026.12.6-beta.2` | `6ms` | `185ms` |
| `2026.12.6-beta.1` | `5ms` | `203ms` |
| `2026.12.5` | `6ms` | `214ms` |
| `2026.12.4` | `1ms` | `192ms` |
| `2026.12.3` | `5ms` | `183ms` |
| `2026.12.2` | `7ms` | `194ms` |
| `2026.12.1` | `6ms` | `190ms` |
| `2026.12.1-beta.4` | `5ms` | `227ms` |
| `2026.12.1-beta.3` | `1ms` | `270ms` |
| `2026.12.1-beta.2` | `3ms` | `183ms` |
| `2026.12.1-beta.1` | `4ms` | `186ms` |
| `2026.11.36` | - | - |
| `2026.11.35` | - | - |
| `2026.11.34` | - | - |
| `2026.11.33` | - | - |
| `2026.11.13` | `6ms` | `187ms` |
| `2026.11.12` | `5ms` | `181ms` |
| `2026.11.11` | `5ms` | `187ms` |
| `2026.11.10` | `5ms` | `184ms` |
| `2026.11.10-beta.3` | `6ms` | `221ms` |
| `2026.11.10-beta.2` | `5ms` | `195ms` |
| `2026.11.10-beta.1` | `12ms` | `222ms` |
| `2026.11.9` | `6ms` | `181ms` |
| `2026.11.8` | `4ms` | `358ms` |
| `2026.11.7` | `6ms` | `155ms` |
| `2026.11.6` | `1ms` | `186ms` |
| `2026.11.5` | `1ms` | `160ms` |
| `2026.11.5-beta.4` | `1ms` | `194ms` |
| `2026.11.5-beta.3` | `1ms` | `165ms` |
| `2026.11.5-beta.2` | `1ms` | `209ms` |
| `2026.11.5-beta.1` | `1ms` | `176ms` |
| `2026.11.4` | `1ms` | `148ms` |
| `2026.11.3` | `2ms` | `407ms` |
| `2026.11.2` | `2ms` | `162ms` |
| `2026.11.1` | `1ms` | `168ms` |
| `2026.10.35` | - | - |
| `2026.10.34` | - | - |
| `2026.10.33` | - | - |
| `2026.10.10` | `2ms` | `158ms` |
| `2026.10.10-beta.5` | `1ms` | `153ms` |
| `2026.10.10-beta.4` | `2ms` | `160ms` |
| `2026.10.10-beta.3` | `2ms` | `227ms` |
| `2026.10.10-beta.2` | `3ms` | `157ms` |
| `2026.10.10-beta.1` | `3ms` | `215ms` |
| `2026.10.9` | `4ms` | `153ms` |
| `2026.10.8` | `10ms` | `273ms` |
| `2026.10.7` | `3ms` | `119ms` |
| `2026.10.6` | `9ms` | `177ms` |
| `2026.10.5` | `4ms` | `127ms` |
| `2026.10.5-beta.4` | `7ms` | `142ms` |
| `2026.10.5-beta.3` | `10ms` | `224ms` |
| `2026.10.5-beta.2` | `7ms` | `120ms` |
| `2026.10.5-beta.1` | `5ms` | `150ms` |
| `2026.10.4` | `3ms` | `154ms` |
| `2026.10.3` | `4ms` | `213ms` |
| `2026.10.2` | `3ms` | `143ms` |
| `2026.10.1` | `3ms` | `111ms` |
| `2026.10.1-beta.2` | `3ms` | `133ms` |
| `2026.10.1-beta.1` | `6ms` | `153ms` |
| `2026.9.37` | - | - |
| `2026.9.36` | - | - |
| `2026.9.35` | - | - |
| `2026.9.34` | - | - |
| `2026.9.33` | - | - |
| `2026.9.9` | `3ms` | `121ms` |
| `2026.9.8` | `2ms` | `110ms` |
| `2026.9.7` | `5ms` | `146ms` |
| `2026.9.6` | `1ms` | `154ms` |
| `2026.9.5` | `1ms` | `131ms` |
| `2026.9.4` | `1ms` | `145ms` |
| `2026.9.3` | `1ms` | `218ms` |
| `2026.9.2` | `0ms` | `112ms` |
| `2026.9.1` | `1ms` | `156ms` |
| `2026.9.1-beta.1` | `1ms` | `334ms` |
| `2026.8.35` | - | - |
| `2026.8.34` | - | - |
| `2026.8.33` | - | - |
| `2026.8.2` | `0ms` | `207ms` |
| `2026.8.1` | `1ms` | `260ms` |
| `2026.8.1-beta.3` | `1ms` | `222ms` |
| `2026.8.1-beta.2` | `1ms` | `194ms` |
| `2026.8.1-beta.1` | `1ms` | `201ms` |
| `2026.7.35` | - | - |
| `2026.7.34` | - | - |
| `2026.7.33` | - | - |
| `2026.7.2-beta.7` | `0ms` | `109ms` |
| `2026.7.2-beta.6` | `1ms` | `106ms` |
| `2026.7.2-beta.5` | `13ms` | `102ms` |
| `2026.7.2-beta.4` | `22ms` | `113ms` |
| `2026.7.2-beta.3` | `5ms` | `313ms` |
| `2026.7.2-beta.2` | `5ms` | `314ms` |
| `2026.7.2-beta.1` | `6ms` | `306ms` |
| `2026.7.1-2` | `4ms` | `281ms` |
| `2026.7.1-1` | `8ms` | `195ms` |
| `2026.7.1` | `7ms` | `280ms` |
| `2026.7.1-beta.6` | `8ms` | `328ms` |
| `2026.7.1-beta.5` | `6ms` | `288ms` |
| `2026.7.1-beta.4` | `8ms` | `284ms` |
| `2026.7.1-beta.2` | `6ms` | `341ms` |
| `2026.7.1-beta.1` | `7ms` | `407ms` |
| `2026.6.35` | - | - |
| `2026.6.34` | `7ms` | `400ms` |
| `2026.6.33` | `6ms` | `360ms` |
| `2026.6.11` | `20ms` | `413ms` |
| `2026.6.11-beta.2` | `6ms` | `413ms` |
| `2026.6.11-beta.1` | `5ms` | `407ms` |
| `2026.6.10` | `18ms` | `407ms` |
| `2026.6.10-beta.2` | `17ms` | `402ms` |
| `2026.6.10-beta.1` | `24ms` | `411ms` |
| `2026.6.9` | `14ms` | `403ms` |
| `2026.6.9-beta.1` | `17ms` | `405ms` |
| `2026.6.8` | `20ms` | `417ms` |
| `2026.6.8-beta.2` | `17ms` | `354ms` |
| `2026.6.8-beta.1` | `20ms` | `349ms` |
| `2026.6.7-beta.1` | `22ms` | `316ms` |
| `2026.6.6` | `16ms` | `307ms` |
| `2026.6.6-beta.2` | `19ms` | `407ms` |
| `2026.6.5` | `10ms` | `308ms` |
| `2026.6.5-beta.6` | `14ms` | `306ms` |
| `2026.6.5-beta.5` | `19ms` | `346ms` |
| `2026.6.5-beta.3` | `14ms` | `310ms` |
| `2026.6.5-beta.2` | `7ms` | `333ms` |
| `2026.6.5-beta.1` | `4ms` | `398ms` |
| `2026.6.2-beta.1` | `6ms` | `308ms` |
| `2026.6.1` | `6ms` | `303ms` |
| `2026.6.1-beta.3` | `6ms` | `401ms` |
| `2026.6.1-beta.2` | `7ms` | n/a |
| `2026.6.1-beta.1` | `9ms` | n/a |
| `2026.5.31-beta.4` | `7ms` | n/a |
| `2026.5.31-beta.3` | `11ms` | n/a |
| `2026.5.31-beta.2` | `15ms` | n/a |
| `2026.5.31-beta.1` | `12ms` | n/a |
| `2026.5.30-beta.1` | `8ms` | n/a |
| `2026.5.28` | `12ms` | n/a |
| `2026.5.28-beta.4` | `29ms` | n/a |
| `2026.5.28-beta.3` | `27ms` | n/a |
| `2026.5.28-beta.1` | `10ms` | n/a |
| `2026.5.27` | n/a | n/a |
| `2026.5.27-beta.1` | n/a | n/a |
| `2026.5.26` | n/a | n/a |
| `2026.5.26-beta.2` | n/a | n/a |
| `2026.5.26-beta.1` | n/a | n/a |
| `2026.5.25-beta.1` | n/a | n/a |
| `2026.5.24-beta.2` | n/a | n/a |
| `2026.5.24-beta.1` | n/a | n/a |
| `2026.5.22` | n/a | n/a |
| `2026.5.22-beta.1` | n/a | n/a |
| `2026.5.20` | n/a | n/a |
| `2026.5.20-beta.2` | n/a | n/a |
| `2026.5.20-beta.1` | n/a | n/a |
| `2026.5.19` | n/a | n/a |
| `2026.5.19-beta.2` | n/a | n/a |
| `2026.5.19-beta.1` | n/a | n/a |
| `2026.5.18` | n/a | n/a |
| `2026.5.18-beta.1` | n/a | n/a |
| `2026.5.16-beta.7` | n/a | n/a |
| `2026.5.16-beta.6` | n/a | n/a |
| `2026.5.16-beta.5` | n/a | n/a |
| `2026.5.16-beta.4` | n/a | n/a |
| `2026.5.16-beta.3` | n/a | n/a |
| `2026.5.16-beta.2` | n/a | n/a |
| `2026.5.16-beta.1` | n/a | n/a |
| `2026.5.14-beta.2` | n/a | n/a |
| `2026.5.14-beta.1` | n/a | n/a |
| `2026.5.12` | n/a | n/a |
| `2026.5.9-beta.1` | n/a | n/a |
| `2026.5.7` | n/a | n/a |
| `2026.5.6` | n/a | n/a |
| `2026.5.4` | n/a | n/a |
| `2026.5.3` | n/a | n/a |
| `2026.5.2` | n/a | n/a |
| `2026.4.29` | n/a | n/a |
| `2026.4.27` | n/a | n/a |
| `2026.4.26` | n/a | n/a |
| `2026.4.25` | n/a | n/a |
| `2026.4.24` | n/a | n/a |

<!-- surface-release-coverage:end -->

## Telegram Release Runs

Telegram release runs use the OpenClaw package Telegram live QA lane on Blacksmith with `mock-openai`, scenario `telegram-reply-chain-exact-marker`, 20 target RTT checks, a 240s scenario timeout, and a 30s per-check timeout. New rows import aggregate timing from `qa-evidence.json`; historical `channel-canary` rows and older rows imported by the retired package RTT wrapper keep their original scenario and per-sample arrays.

The system under test is the published package running its own Telegram bot. The OpenClaw repo only supplies the mock model server and Telegram driver. `p50` is the median normal-reply RTT. Log notes: [2026-05-02 Testbox stable sweep](logs/2026-05-02-testbox-stable-sweep.md).

<!-- release-sweep:start -->

| npm version | RTT p50 | RTT p95 | RSS p50 | RSS p95 | Status |
|---|---:|---:|---:|---:|---|
| `2027.1.1-beta.1` | `2,000ms` | `2,003ms` | `92MB` | `92MB` | ok |
| `2026.12.27` | `1,997ms` | `2,009ms` | `91MB` | `91MB` | ok |
| `2026.12.26` | `2,000ms` | `2,004ms` | `90MB` | `90MB` | ok |
| `2026.12.25` | `1,999ms` | `2,007ms` | `92MB` | `92MB` | ok |
| `2026.12.24` | `2,000ms` | `2,012ms` | `92MB` | `92MB` | ok |
| `2026.12.24-beta.3` | `1,999ms` | `2,006ms` | `91MB` | `91MB` | ok |
| `2026.12.24-beta.2` | `2,001ms` | `2,006ms` | `90MB` | `90MB` | ok |
| `2026.12.24-beta.1` | `2,000ms` | `2,007ms` | `91MB` | `91MB` | ok |
| `2026.12.23` | `2,000ms` | `2,022ms` | `92MB` | `92MB` | ok |
| `2026.12.22` | `1,998ms` | `2,009ms` | `90MB` | `90MB` | ok |
| `2026.12.21` | `1,999ms` | `2,005ms` | `90MB` | `90MB` | ok |
| `2026.12.21-beta.3` | `2,001ms` | `2,011ms` | `90MB` | `90MB` | ok |
| `2026.12.21-beta.2` | `1,999ms` | `2,005ms` | `91MB` | `91MB` | ok |
| `2026.12.21-beta.1` | `1,997ms` | `2,010ms` | `91MB` | `91MB` | ok |
| `2026.12.20` | `1,999ms` | `2,006ms` | `91MB` | `91MB` | ok |
| `2026.12.19` | `1,992ms` | `2,084ms` | `92MB` | `92MB` | ok |
| `2026.12.18` | `1,998ms` | `2,008ms` | `92MB` | `92MB` | ok |
| `2026.12.18-beta.3` | `2,000ms` | `2,011ms` | `92MB` | `92MB` | ok |
| `2026.12.18-beta.2` | `1,999ms` | `2,015ms` | `92MB` | `92MB` | ok |
| `2026.12.18-beta.1` | `1,999ms` | `2,008ms` | `90MB` | `90MB` | ok |
| `2026.12.17` | `1,999ms` | `2,007ms` | `90MB` | `90MB` | ok |
| `2026.12.16` | `1,999ms` | `2,006ms` | `90MB` | `90MB` | ok |
| `2026.12.15` | `1,999ms` | `2,005ms` | `90MB` | `90MB` | ok |
| `2026.12.15-beta.3` | `1,998ms` | `2,008ms` | `91MB` | `91MB` | ok |
| `2026.12.15-beta.2` | `2,000ms` | `2,005ms` | `91MB` | `91MB` | ok |
| `2026.12.15-beta.1` | `2,000ms` | `2,004ms` | `91MB` | `91MB` | ok |
| `2026.12.14` | `2,000ms` | `2,004ms` | `90MB` | `90MB` | ok |
| `2026.12.13` | `1,999ms` | `2,010ms` | `91MB` | `91MB` | ok |
| `2026.12.12` | `1,998ms` | `2,298ms` | `91MB` | `91MB` | ok |
| `2026.12.12-beta.3` | `1,999ms` | `2,012ms` | `90MB` | `90MB` | ok |
| `2026.12.12-beta.2` | `2,002ms` | `2,006ms` | `91MB` | `91MB` | ok |
| `2026.12.12-beta.1` | `1,998ms` | `2,010ms` | `92MB` | `92MB` | ok |
| `2026.12.11` | `2,000ms` | `2,010ms` | `90MB` | `90MB` | ok |
| `2026.12.10` | `2,001ms` | `2,008ms` | `91MB` | `91MB` | ok |
| `2026.12.9` | `1,999ms` | `2,005ms` | `91MB` | `91MB` | ok |
| `2026.12.9-beta.3` | `1,990ms` | `2,101ms` | `91MB` | `91MB` | ok |
| `2026.12.9-beta.2` | `1,999ms` | `2,005ms` | `91MB` | `91MB` | ok |
| `2026.12.9-beta.1` | `1,997ms` | `2,014ms` | `91MB` | `91MB` | ok |
| `2026.12.8` | `1,999ms` | `2,013ms` | `91MB` | `91MB` | ok |
| `2026.12.7` | `1,999ms` | `2,005ms` | `91MB` | `91MB` | ok |
| `2026.12.6` | `1,999ms` | `2,094ms` | `91MB` | `91MB` | ok |
| `2026.12.6-beta.3` | `2,000ms` | `2,013ms` | `91MB` | `91MB` | ok |
| `2026.12.6-beta.2` | `1,999ms` | `2,003ms` | `90MB` | `90MB` | ok |
| `2026.12.6-beta.1` | `1,999ms` | `2,007ms` | `91MB` | `91MB` | ok |
| `2026.12.5` | `2,000ms` | `2,010ms` | `91MB` | `91MB` | ok |
| `2026.12.4` | `1,998ms` | `2,405ms` | `90MB` | `90MB` | ok |
| `2026.12.3` | `2,002ms` | `2,008ms` | `91MB` | `91MB` | ok |
| `2026.12.2` | `2,000ms` | `2,011ms` | `90MB` | `90MB` | ok |
| `2026.12.1` | `2,003ms` | `2,006ms` | `89MB` | `89MB` | ok |
| `2026.12.1-beta.4` | `1,999ms` | `2,007ms` | `89MB` | `89MB` | ok |
| `2026.12.1-beta.3` | `2,001ms` | `2,011ms` | `89MB` | `89MB` | ok |
| `2026.12.1-beta.2` | `1,999ms` | `2,006ms` | `89MB` | `89MB` | ok |
| `2026.12.1-beta.1` | `2,000ms` | `2,003ms` | `88MB` | `88MB` | ok |
| `2026.11.36` | - | - | - | - | missing: no imported run |
| `2026.11.35` | - | - | - | - | missing: no imported run |
| `2026.11.34` | - | - | - | - | missing: no imported run |
| `2026.11.33` | - | - | - | - | missing: no imported run |
| `2026.11.13` | `2,000ms` | `2,011ms` | `90MB` | `90MB` | ok |
| `2026.11.12` | `2,000ms` | `2,002ms` | `89MB` | `89MB` | ok |
| `2026.11.11` | `1,998ms` | `2,092ms` | `88MB` | `88MB` | ok |
| `2026.11.10` | `1,998ms` | `2,006ms` | `87MB` | `87MB` | ok |
| `2026.11.10-beta.3` | `1,997ms` | `2,089ms` | `88MB` | `88MB` | ok |
| `2026.11.10-beta.2` | `1,995ms` | `2,105ms` | `87MB` | `87MB` | ok |
| `2026.11.10-beta.1` | `1,999ms` | `2,015ms` | `88MB` | `88MB` | ok |
| `2026.11.9` | `1,000ms` | `2,005ms` | `88MB` | `88MB` | ok |
| `2026.11.8` | `999ms` | `2,009ms` | `88MB` | `88MB` | ok |
| `2026.11.7` | `1,000ms` | `1,998ms` | `87MB` | `87MB` | ok |
| `2026.11.6` | `996ms` | `2,010ms` | `88MB` | `88MB` | ok |
| `2026.11.5` | `995ms` | `2,077ms` | `87MB` | `87MB` | ok |
| `2026.11.5-beta.4` | `1,000ms` | `2,068ms` | `86MB` | `86MB` | ok |
| `2026.11.5-beta.3` | `1,001ms` | `2,008ms` | `86MB` | `86MB` | ok |
| `2026.11.5-beta.2` | `998ms` | `2,007ms` | `86MB` | `86MB` | ok |
| `2026.11.5-beta.1` | `999ms` | `2,012ms` | `84MB` | `84MB` | ok |
| `2026.11.4` | `999ms` | `1,999ms` | `86MB` | `86MB` | ok |
| `2026.11.3` | `1,000ms` | `2,003ms` | `86MB` | `86MB` | ok |
| `2026.11.2` | `1,055ms` | `1,955ms` | `85MB` | `85MB` | ok |
| `2026.11.1` | `1,004ms` | `2,059ms` | `83MB` | `83MB` | ok |
| `2026.10.35` | - | - | - | - | missing: no imported run |
| `2026.10.34` | - | - | - | - | missing: no imported run |
| `2026.10.33` | - | - | - | - | missing: no imported run |
| `2026.10.10` | `1,000ms` | `2,008ms` | `83MB` | `83MB` | ok |
| `2026.10.10-beta.5` | `1,002ms` | `2,003ms` | `81MB` | `81MB` | ok |
| `2026.10.10-beta.4` | `998ms` | `2,013ms` | `80MB` | `80MB` | ok |
| `2026.10.10-beta.3` | `1,002ms` | `2,006ms` | `80MB` | `80MB` | ok |
| `2026.10.10-beta.2` | `1,001ms` | `2,002ms` | `77MB` | `77MB` | ok |
| `2026.10.10-beta.1` | `1,014ms` | `1,999ms` | `79MB` | `79MB` | ok |
| `2026.10.9` | `1,300ms` | `1,994ms` | `81MB` | `81MB` | ok |
| `2026.10.8` | `1,862ms` | `2,130ms` | `81MB` | `81MB` | ok |
| `2026.10.7` | `1,001ms` | `2,013ms` | `79MB` | `79MB` | ok |
| `2026.10.6` | `1,090ms` | `2,006ms` | `80MB` | `80MB` | ok |
| `2026.10.5` | `1,000ms` | `2,002ms` | `79MB` | `79MB` | ok |
| `2026.10.5-beta.4` | `1,003ms` | `2,004ms` | `78MB` | `78MB` | ok |
| `2026.10.5-beta.3` | `1,349ms` | `2,012ms` | `78MB` | `78MB` | ok |
| `2026.10.5-beta.2` | `1,046ms` | `1,999ms` | `77MB` | `77MB` | ok |
| `2026.10.5-beta.1` | `1,004ms` | `2,007ms` | `76MB` | `76MB` | ok |
| `2026.10.4` | `1,001ms` | `2,024ms` | `79MB` | `79MB` | ok |
| `2026.10.3` | `1,002ms` | `2,008ms` | `76MB` | `76MB` | ok |
| `2026.10.2` | `999ms` | `2,007ms` | `77MB` | `77MB` | ok |
| `2026.10.1` | `999ms` | `2,003ms` | `77MB` | `77MB` | ok |
| `2026.10.1-beta.2` | `998ms` | `2,010ms` | `76MB` | `76MB` | ok |
| `2026.10.1-beta.1` | `1,002ms` | `2,004ms` | `76MB` | `76MB` | ok |
| `2026.9.37` | - | - | - | - | missing: no imported run |
| `2026.9.36` | - | - | - | - | missing: no imported run |
| `2026.9.35` | - | - | - | - | missing: no imported run |
| `2026.9.34` | - | - | - | - | missing: no imported run |
| `2026.9.33` | - | - | - | - | missing: no imported run |
| `2026.9.9` | `1,000ms` | `2,006ms` | `76MB` | `76MB` | ok |
| `2026.9.8` | `1,002ms` | `2,009ms` | `77MB` | `77MB` | ok |
| `2026.9.7` | `998ms` | `2,059ms` | `74MB` | `74MB` | ok |
| `2026.9.6` | `1,000ms` | `2,004ms` | `75MB` | `75MB` | ok |
| `2026.9.5` | `999ms` | `2,007ms` | `77MB` | `77MB` | ok |
| `2026.9.4` | `1,000ms` | `2,006ms` | `87MB` | `87MB` | ok |
| `2026.9.3` | `999ms` | `2,005ms` | `86MB` | `86MB` | ok |
| `2026.9.2` | `1,001ms` | `2,005ms` | `87MB` | `87MB` | ok |
| `2026.9.1` | `1,002ms` | `2,004ms` | `86MB` | `86MB` | ok |
| `2026.9.1-beta.1` | `999ms` | `2,006ms` | `86MB` | `86MB` | ok |
| `2026.8.35` | - | - | - | - | missing: no imported run |
| `2026.8.34` | - | - | - | - | missing: no imported run |
| `2026.8.33` | - | - | - | - | missing: no imported run |
| `2026.8.2` | `1,002ms` | `2,009ms` | `86MB` | `86MB` | ok |
| `2026.8.1` | `1,001ms` | `2,010ms` | `86MB` | `86MB` | ok |
| `2026.8.1-beta.3` | `1,016ms` | `2,119ms` | `138MB` | `138MB` | ok |
| `2026.8.1-beta.2` | `1,022ms` | `2,033ms` | `137MB` | `137MB` | ok |
| `2026.8.1-beta.1` | `1,023ms` | `2,071ms` | `137MB` | `137MB` | ok |
| `2026.7.35` | - | - | - | - | missing: no imported run |
| `2026.7.34` | - | - | - | - | missing: no imported run |
| `2026.7.33` | - | - | - | - | missing: no imported run |
| `2026.7.2-beta.7` | `1,020ms` | `2,033ms` | `149MB` | `149MB` | ok |
| `2026.7.2-beta.6` | `1,051ms` | `1,937ms` | `149MB` | `149MB` | ok |
| `2026.7.2-beta.5` | `1,031ms` | `2,042ms` | `149MB` | `149MB` | ok |
| `2026.7.2-beta.4` | `1,024ms` | `2,057ms` | `149MB` | `149MB` | ok |
| `2026.7.2-beta.3` | `1,024ms` | `2,042ms` | `148MB` | `148MB` | ok |
| `2026.7.2-beta.2` | `1,018ms` | `2,048ms` | `151MB` | `151MB` | ok |
| `2026.7.2-beta.1` | `1,024ms` | `2,011ms` | `151MB` | `151MB` | ok |
| `2026.7.1-2` | `1,001ms` | `2,009ms` | `87MB` | `87MB` | ok |
| `2026.7.1-1` | `1,028ms` | `2,069ms` | `137MB` | `137MB` | ok |
| `2026.7.1` | `1,022ms` | `2,036ms` | `150MB` | `150MB` | ok |
| `2026.7.1-beta.6` | `1,024ms` | `2,045ms` | `148MB` | `148MB` | ok |
| `2026.7.1-beta.5` | `984ms` | `2,068ms` | `151MB` | `151MB` | ok |
| `2026.7.1-beta.4` | - | - | - | - | not supported: published package omits @openclaw/ai required by the onboarding recovery path |
| `2026.7.1-beta.2` | `1,992ms` | `15,751ms` | `149MB` | `149MB` | ok |
| `2026.7.1-beta.1` | `1,903ms` | `13,706ms` | `151MB` | `151MB` | ok |
| `2026.6.35` | - | - | - | - | missing: no imported run |
| `2026.6.34` | `1,000ms` | `2,013ms` | `86MB` | `86MB` | ok |
| `2026.6.33` | `1,029ms` | `2,147ms` | `149MB` | `149MB` | ok |
| `2026.6.11` | `999ms` | `13,688ms` | `150MB` | `150MB` | ok |
| `2026.6.11-beta.2` | `988ms` | `13,814ms` | `149MB` | `149MB` | ok |
| `2026.6.11-beta.1` | `1,850ms` | `13,848ms` | `150MB` | `150MB` | ok |
| `2026.6.10` | `1,961ms` | `11,020ms` | `148MB` | `148MB` | ok |
| `2026.6.10-beta.2` | `1,945ms` | `12,426ms` | `150MB` | `150MB` | ok |
| `2026.6.10-beta.1` | `1,955ms` | `12,720ms` | `147MB` | `147MB` | ok |
| `2026.6.9` | `1,974ms` | `11,822ms` | `148MB` | `148MB` | ok |
| `2026.6.9-beta.1` | `1,970ms` | `12,843ms` | `150MB` | `150MB` | ok |
| `2026.6.8` | `1,984ms` | `2,983ms` | `137MB` | `137MB` | ok |
| `2026.6.8-beta.2` | `1,927ms` | `3,014ms` | `138MB` | `138MB` | ok |
| `2026.6.8-beta.1` | `1,971ms` | `2,986ms` | `148MB` | `148MB` | ok |
| `2026.6.7-beta.1` | `1,003ms` | `1,955ms` | `153MB` | `153MB` | ok |
| `2026.6.6` | `1,038ms` | `1,997ms` | `158MB` | `158MB` | ok |
| `2026.6.6-beta.2` | `1,109ms` | `2,007ms` | `153MB` | `153MB` | ok |
| `2026.6.5` | `1,002ms` | `2,019ms` | `157MB` | `157MB` | ok |
| `2026.6.5-beta.6` | `993ms` | `1,970ms` | `151MB` | `151MB` | ok |
| `2026.6.5-beta.5` | `1,145ms` | `16,852ms` | `153MB` | `153MB` | ok |
| `2026.6.5-beta.3` | `1,013ms` | `2,695ms` | `151MB` | `151MB` | ok |
| `2026.6.5-beta.2` | `1,013ms` | `1,994ms` | `150MB` | `150MB` | ok |
| `2026.6.5-beta.1` | `1,019ms` | `2,250ms` | `150MB` | `150MB` | ok |
| `2026.6.2-beta.1` | `1,001ms` | `17,759ms` | `150MB` | `150MB` | ok |
| `2026.6.1` | `1,059ms` | `2,044ms` | `149MB` | `149MB` | ok |
| `2026.6.1-beta.3` | `1,089ms` | `3,770ms` | `148MB` | `148MB` | ok |
| `2026.6.1-beta.2` | `988ms` | `2,029ms` | `149MB` | `149MB` | ok |
| `2026.6.1-beta.1` | `1,009ms` | `2,014ms` | `148MB` | `148MB` | ok |
| `2026.5.31-beta.4` | `1,139ms` | `2,023ms` | `147MB` | `147MB` | ok |
| `2026.5.31-beta.3` | `998ms` | `2,020ms` | `148MB` | `148MB` | ok |
| `2026.5.31-beta.2` | `993ms` | `2,027ms` | `147MB` | `147MB` | ok |
| `2026.5.31-beta.1` | `1,003ms` | `1,980ms` | `148MB` | `148MB` | ok |
| `2026.5.30-beta.1` | `998ms` | `2,051ms` | `147MB` | `147MB` | ok |
| `2026.5.28` | `993ms` | `2,022ms` | `149MB` | `149MB` | ok |
| `2026.5.28-beta.4` | `994ms` | `2,041ms` | `147MB` | `147MB` | ok |
| `2026.5.28-beta.3` | `1,165ms` | `2,031ms` | `148MB` | `148MB` | ok |
| `2026.5.28-beta.1` | `991ms` | `1,996ms` | `147MB` | `147MB` | ok |
| `2026.5.27` | `1,487ms` | `2,550ms` | `157MB` | `157MB` | ok |
| `2026.5.27-beta.1` | - | - | `156MB` | `156MB` | failed |
| `2026.5.26` | `1,017ms` | `2,035ms` | `155MB` | `155MB` | ok |
| `2026.5.26-beta.2` | `1,050ms` | `2,099ms` | `146MB` | `146MB` | ok |
| `2026.5.26-beta.1` | `1,417ms` | `2,406ms` | `147MB` | `147MB` | ok |
| `2026.5.25-beta.1` | `1,348ms` | `1,836ms` | `146MB` | `146MB` | ok |
| `2026.5.24-beta.2` | `2,927ms` | `3,770ms` | `147MB` | `147MB` | ok |
| `2026.5.24-beta.1` | `2,318ms` | `2,921ms` | `147MB` | `147MB` | ok |
| `2026.5.22` | `2,281ms` | `3,294ms` | `149MB` | `149MB` | ok |
| `2026.5.22-beta.1` | `2,265ms` | `2,840ms` | `147MB` | `147MB` | ok |
| `2026.5.20` | `1,004ms` | `2,344ms` | `147MB` | `147MB` | ok |
| `2026.5.20-beta.2` | `1,002ms` | `2,398ms` | `146MB` | `146MB` | ok |
| `2026.5.20-beta.1` | `1,054ms` | `12,248ms` | `139MB` | `139MB` | ok |
| `2026.5.19` | `1,444ms` | `2,346ms` | `145MB` | `145MB` | ok |
| `2026.5.19-beta.2` | `1,036ms` | `2,404ms` | `145MB` | `145MB` | ok |
| `2026.5.19-beta.1` | `1,224ms` | `2,703ms` | `145MB` | `145MB` | ok |
| `2026.5.18` | `1,061ms` | `12,713ms` | `140MB` | `140MB` | ok |
| `2026.5.18-beta.1` | `1,017ms` | `2,421ms` | `145MB` | `145MB` | ok |
| `2026.5.16-beta.7` | `1,583ms` | `2,601ms` | `147MB` | `147MB` | ok |
| `2026.5.16-beta.6` | `1,417ms` | `13,429ms` | `135MB` | `135MB` | ok |
| `2026.5.16-beta.5` | `1,386ms` | `3,823ms` | `145MB` | `145MB` | ok |
| `2026.5.16-beta.4` | `1,221ms` | `2,077ms` | `145MB` | `145MB` | ok |
| `2026.5.16-beta.3` | `1,112ms` | `2,172ms` | `145MB` | `145MB` | ok |
| `2026.5.16-beta.2` | `1,050ms` | `2,002ms` | `145MB` | `145MB` | ok |
| `2026.5.16-beta.1` | `1,196ms` | `1,969ms` | `145MB` | `145MB` | ok |
| `2026.5.14-beta.2` | `990ms` | `1,745ms` | `145MB` | `145MB` | ok |
| `2026.5.14-beta.1` | `1,004ms` | `3,915ms` | `146MB` | `146MB` | ok |
| `2026.5.12` | `2,858ms` | `23,061ms` | `135MB` | `135MB` | ok |
| `2026.5.9-beta.1` | `2,517ms` | `14,692ms` | `134MB` | `134MB` | ok |
| `2026.5.7` | `3,499ms` | `21,847ms` | `134MB` | `134MB` | ok |
| `2026.5.6` | `3,497ms` | `16,762ms` | `135MB` | `135MB` | ok |
| `2026.5.4` | `3,504ms` | `16,673ms` | `134MB` | `134MB` | ok |
| `2026.5.3` | `3,505ms` | `16,741ms` | `136MB` | `136MB` | ok |
| `2026.5.2` | `3,501ms` | `16,759ms` | `135MB` | `135MB` | ok |
| `2026.4.29` | `17,936ms` | `24,517ms` | n/a | n/a | ok |
| `2026.4.27` | `4,639ms` | `13,664ms` | `134MB` | `134MB` | ok |
| `2026.4.26` | `5,880ms` | `18,610ms` | `135MB` | `135MB` | ok |
| `2026.4.25` | `7,508ms` | `27,982ms` | `146MB` | `146MB` | ok |
| `2026.4.24` | `2,679ms` | `13,451ms` | `133MB` | `133MB` | ok |
| `2026.4.23` | `2,507ms` | `14,671ms` | `134MB` | `134MB` | ok |
| `2026.4.22` | `2,497ms` | `14,847ms` | `135MB` | `135MB` | ok |
| `2026.4.21` | `3,502ms` | `16,828ms` | `146MB` | `146MB` | ok |
| `2026.4.20` | `3,504ms` | `16,796ms` | `136MB` | `136MB` | ok |
| `2026.4.15` | `3,503ms` | `16,809ms` | `135MB` | `135MB` | ok |

<!-- release-sweep:end -->

## Discord Release Runs

Discord release runs use the OpenClaw Discord QA harness with `mock-openai`, scenario `discord-canary`, and Convex-managed CI credentials. Imported RTT requires a scenario RTT measurement or observed-message timestamps; whole-command duration is retained only as diagnostic metadata.

<!-- discord-release-sweep:start -->

| npm version | RTT p50 | RTT p95 | RSS p50 | RSS p95 | Status |
|---|---:|---:|---:|---:|---|
| `2027.1.1-beta.1` | - | - | - | - | missing: no imported run |
| `2026.12.27` | `2,717ms` | `3,085ms` | `5,207MB` | `5,253MB` | ok |
| `2026.12.26` | `3,041ms` | `3,367ms` | `5,232MB` | `5,271MB` | ok |
| `2026.12.25` | `2,463ms` | `2,823ms` | `5,266MB` | `5,327MB` | ok |
| `2026.12.24` | `2,450ms` | `2,715ms` | `5,233MB` | `5,274MB` | ok |
| `2026.12.24-beta.3` | `2,566ms` | `3,348ms` | `5,226MB` | `5,265MB` | ok |
| `2026.12.24-beta.2` | `2,497ms` | `2,756ms` | `5,259MB` | `5,310MB` | ok |
| `2026.12.24-beta.1` | `3,127ms` | `3,378ms` | `5,178MB` | `5,260MB` | ok |
| `2026.12.23` | - | - | - | - | missing: no imported run |
| `2026.12.22` | - | - | - | - | missing: no imported run |
| `2026.12.21` | - | - | - | - | missing: no imported run |
| `2026.12.21-beta.3` | - | - | - | - | missing: no imported run |
| `2026.12.21-beta.2` | `3,571ms` | `3,870ms` | `5,140MB` | `5,182MB` | ok |
| `2026.12.21-beta.1` | - | - | - | - | missing: no imported run |
| `2026.12.20` | - | - | - | - | missing: no imported run |
| `2026.12.19` | - | - | - | - | missing: no imported run |
| `2026.12.18` | - | - | - | - | missing: no imported run |
| `2026.12.18-beta.3` | - | - | - | - | missing: no imported run |
| `2026.12.18-beta.2` | - | - | - | - | missing: no imported run |
| `2026.12.18-beta.1` | - | - | - | - | missing: no imported run |
| `2026.12.17` | - | - | - | - | missing: no imported run |
| `2026.12.16` | - | - | - | - | missing: no imported run |
| `2026.12.15` | `2,899ms` | `3,222ms` | `5,227MB` | `5,277MB` | ok |
| `2026.12.15-beta.3` | - | - | - | - | missing: no imported run |
| `2026.12.15-beta.2` | - | - | - | - | missing: no imported run |
| `2026.12.15-beta.1` | - | - | - | - | missing: no imported run |
| `2026.12.14` | `3,149ms` | `3,482ms` | `5,212MB` | `5,277MB` | ok |
| `2026.12.13` | `2,470ms` | `2,967ms` | `5,281MB` | `5,326MB` | ok |
| `2026.12.12` | `2,719ms` | `3,018ms` | `5,268MB` | `5,315MB` | ok |
| `2026.12.12-beta.3` | `2,731ms` | `3,895ms` | `5,220MB` | `5,266MB` | ok |
| `2026.12.12-beta.2` | `2,785ms` | `2,974ms` | `5,251MB` | `5,292MB` | ok |
| `2026.12.12-beta.1` | `2,780ms` | `3,166ms` | `5,223MB` | `5,279MB` | ok |
| `2026.12.11` | - | - | `5,244MB` | `5,369MB` | timeout |
| `2026.12.10` | - | - | `5,261MB` | `5,299MB` | timeout |
| `2026.12.9` | - | - | `5,218MB` | `5,242MB` | timeout |
| `2026.12.9-beta.3` | - | - | `5,234MB` | `5,342MB` | timeout |
| `2026.12.9-beta.2` | - | - | `5,218MB` | `5,310MB` | timeout |
| `2026.12.9-beta.1` | - | - | `5,191MB` | `5,198MB` | timeout |
| `2026.12.8` | - | - | `5,220MB` | `5,256MB` | timeout |
| `2026.12.7` | - | - | `5,128MB` | `5,236MB` | timeout |
| `2026.12.6` | - | - | `5,211MB` | `5,237MB` | timeout |
| `2026.12.6-beta.3` | - | - | `5,201MB` | `5,207MB` | timeout |
| `2026.12.6-beta.2` | - | - | `5,266MB` | `5,332MB` | timeout |
| `2026.12.6-beta.1` | - | - | `5,152MB` | `5,201MB` | timeout |
| `2026.12.5` | - | - | `5,104MB` | `5,126MB` | timeout |
| `2026.12.4` | - | - | `5,174MB` | `5,242MB` | timeout |
| `2026.12.3` | - | - | `5,107MB` | `5,127MB` | timeout |
| `2026.12.2` | - | - | `5,218MB` | `5,289MB` | timeout |
| `2026.12.1` | - | - | `5,198MB` | `5,253MB` | timeout |
| `2026.12.1-beta.4` | - | - | `5,224MB` | `5,303MB` | timeout |
| `2026.12.1-beta.3` | - | - | `5,216MB` | `5,277MB` | timeout |
| `2026.12.1-beta.2` | - | - | `5,236MB` | `5,263MB` | timeout |
| `2026.12.1-beta.1` | - | - | `5,218MB` | `5,271MB` | timeout |
| `2026.11.36` | - | - | - | - | missing: no imported run |
| `2026.11.35` | - | - | - | - | missing: no imported run |
| `2026.11.34` | - | - | - | - | missing: no imported run |
| `2026.11.33` | - | - | - | - | missing: no imported run |
| `2026.11.13` | - | - | `5,195MB` | `5,262MB` | timeout |
| `2026.11.12` | - | - | `5,205MB` | `5,241MB` | timeout |
| `2026.11.11` | - | - | `5,217MB` | `5,265MB` | timeout |
| `2026.11.10` | - | - | `5,223MB` | `5,313MB` | timeout |
| `2026.11.10-beta.3` | - | - | `5,233MB` | `5,299MB` | timeout |
| `2026.11.10-beta.2` | - | - | `5,284MB` | `5,345MB` | timeout |
| `2026.11.10-beta.1` | - | - | `5,100MB` | `5,173MB` | timeout |
| `2026.11.9` | - | - | `5,202MB` | `5,259MB` | timeout |
| `2026.11.8` | - | - | `5,213MB` | `5,247MB` | timeout |
| `2026.11.7` | - | - | `5,218MB` | `5,289MB` | timeout |
| `2026.11.6` | - | - | `5,265MB` | `5,404MB` | timeout |
| `2026.11.5` | - | - | `5,262MB` | `5,335MB` | timeout |
| `2026.11.5-beta.4` | - | - | `5,153MB` | `5,228MB` | timeout |
| `2026.11.5-beta.3` | - | - | `5,231MB` | `5,279MB` | timeout |
| `2026.11.5-beta.2` | - | - | `5,215MB` | `5,265MB` | timeout |
| `2026.11.5-beta.1` | - | - | `5,210MB` | `5,254MB` | timeout |
| `2026.11.4` | `1,163ms` | `1,792ms` | `5,249MB` | `5,298MB` | ok |
| `2026.11.3` | `1,124ms` | `1,376ms` | `5,278MB` | `5,338MB` | ok |
| `2026.11.2` | `1,205ms` | `1,350ms` | `5,232MB` | `5,263MB` | ok |
| `2026.11.1` | `1,201ms` | `3,627ms` | `5,218MB` | `5,287MB` | ok |
| `2026.10.35` | - | - | - | - | missing: no imported run |
| `2026.10.34` | - | - | - | - | missing: no imported run |
| `2026.10.33` | - | - | - | - | missing: no imported run |
| `2026.10.10` | `1,011ms` | `1,875ms` | `5,225MB` | `5,274MB` | ok |
| `2026.10.10-beta.5` | `1,077ms` | `1,290ms` | `5,215MB` | `5,278MB` | ok |
| `2026.10.10-beta.4` | `1,037ms` | `1,238ms` | `5,208MB` | `5,284MB` | ok |
| `2026.10.10-beta.3` | `1,123ms` | `1,362ms` | `5,270MB` | `5,314MB` | ok |
| `2026.10.10-beta.2` | `1,375ms` | `1,591ms` | `5,161MB` | `5,197MB` | ok |
| `2026.10.10-beta.1` | `1,219ms` | `1,870ms` | `5,182MB` | `5,264MB` | ok |
| `2026.10.9` | `1,315ms` | `1,565ms` | `5,266MB` | `5,330MB` | ok |
| `2026.10.8` | `1,379ms` | `1,764ms` | `5,230MB` | `5,288MB` | ok |
| `2026.10.7` | `1,458ms` | `1,671ms` | `5,155MB` | `5,280MB` | ok |
| `2026.10.6` | `1,264ms` | `1,335ms` | `5,264MB` | `5,297MB` | ok |
| `2026.10.5` | `1,609ms` | `1,878ms` | `5,158MB` | `5,284MB` | ok |
| `2026.10.5-beta.4` | `1,331ms` | `1,455ms` | `5,160MB` | `5,285MB` | ok |
| `2026.10.5-beta.3` | `1,181ms` | `2,599ms` | `5,294MB` | `5,367MB` | ok |
| `2026.10.5-beta.2` | `1,452ms` | `1,805ms` | `5,161MB` | `5,186MB` | ok |
| `2026.10.5-beta.1` | `5,157ms` | `5,530ms` | `5,230MB` | `5,292MB` | ok |
| `2026.10.4` | `5,436ms` | `5,871ms` | `5,148MB` | `5,195MB` | ok |
| `2026.10.3` | `5,657ms` | `6,597ms` | `5,162MB` | `5,200MB` | ok |
| `2026.10.2` | `5,491ms` | `5,707ms` | `5,144MB` | `5,176MB` | ok |
| `2026.10.1` | `5,280ms` | `5,783ms` | `5,159MB` | `5,257MB` | ok |
| `2026.10.1-beta.2` | `5,614ms` | `6,134ms` | `5,154MB` | `5,193MB` | ok |
| `2026.10.1-beta.1` | `3,544ms` | `5,444ms` | `5,285MB` | `5,346MB` | ok |
| `2026.9.37` | - | - | - | - | missing: no imported run |
| `2026.9.36` | - | - | - | - | missing: no imported run |
| `2026.9.35` | - | - | - | - | missing: no imported run |
| `2026.9.34` | - | - | - | - | missing: no imported run |
| `2026.9.33` | - | - | - | - | missing: no imported run |
| `2026.9.9` | `5,111ms` | `5,807ms` | `5,154MB` | `5,199MB` | ok |
| `2026.9.8` | `5,407ms` | `6,376ms` | `5,161MB` | `5,217MB` | ok |
| `2026.9.7` | `4,102ms` | `4,980ms` | `5,168MB` | `5,247MB` | ok |
| `2026.9.6` | `3,590ms` | `3,845ms` | `5,130MB` | `5,190MB` | ok |
| `2026.9.5` | `1,730ms` | `1,884ms` | `5,139MB` | `5,203MB` | ok |
| `2026.9.4` | `2,294ms` | `2,597ms` | `5,138MB` | `5,264MB` | ok |
| `2026.9.3` | `1,370ms` | `1,809ms` | `5,159MB` | `5,231MB` | ok |
| `2026.9.2` | `1,314ms` | `1,839ms` | `5,166MB` | `5,215MB` | ok |
| `2026.9.1` | `3,692ms` | `3,692ms` | `5,109MB` | `5,109MB` | ok |
| `2026.9.1-beta.1` | `1,492ms` | `1,492ms` | `5,147MB` | `5,147MB` | ok |
| `2026.8.35` | - | - | - | - | missing: no imported run |
| `2026.8.34` | - | - | - | - | missing: no imported run |
| `2026.8.33` | - | - | - | - | missing: no imported run |
| `2026.8.2` | `1,392ms` | `1,392ms` | `5,080MB` | `5,080MB` | ok |
| `2026.8.1` | `2,329ms` | `2,329ms` | `5,204MB` | `5,204MB` | ok |
| `2026.8.1-beta.3` | `1,862ms` | `1,862ms` | `5,111MB` | `5,111MB` | ok |
| `2026.8.1-beta.2` | - | - | `5,223MB` | `5,266MB` | timeout |
| `2026.8.1-beta.1` | `3,700ms` | `3,700ms` | `5,137MB` | `5,137MB` | ok |
| `2026.7.35` | - | - | - | - | missing: no imported run |
| `2026.7.34` | - | - | - | - | missing: no imported run |
| `2026.7.33` | - | - | - | - | missing: no imported run |
| `2026.7.2-beta.7` | `3,072ms` | `3,206ms` | `3,147MB` | `3,192MB` | ok |
| `2026.7.2-beta.6` | `2,996ms` | `3,327ms` | `3,147MB` | `3,176MB` | ok |
| `2026.7.2-beta.5` | `3,938ms` | `4,181ms` | `3,141MB` | `3,170MB` | ok |
| `2026.7.2-beta.4` | `2,149ms` | `2,367ms` | `3,135MB` | `3,166MB` | ok |
| `2026.7.2-beta.3` | `5,977ms` | `5,977ms` | `3,168MB` | `3,168MB` | ok |
| `2026.7.2-beta.2` | `2,042ms` | `2,042ms` | `3,089MB` | `3,089MB` | ok |
| `2026.7.2-beta.1` | `1,872ms` | `2,429ms` | `1,033MB` | `1,050MB` | ok |
| `2026.7.1-2` | `2,090ms` | `2,090ms` | `5,125MB` | `5,125MB` | ok |
| `2026.7.1-1` | `2,088ms` | `2,088ms` | `5,230MB` | `5,230MB` | ok |
| `2026.7.1` | `1,797ms` | `2,138ms` | `1,367MB` | `1,367MB` | failed |
| `2026.7.1-beta.6` | `1,808ms` | `1,988ms` | `1,074MB` | `1,076MB` | ok |
| `2026.7.1-beta.5` | `1,776ms` | `2,022ms` | `1,049MB` | `1,138MB` | ok |
| `2026.7.1-beta.4` | `1,787ms` | `1,885ms` | `1,046MB` | `1,054MB` | ok |
| `2026.7.1-beta.2` | `1,666ms` | `1,909ms` | `1,205MB` | `1,248MB` | ok |
| `2026.7.1-beta.1` | `1,889ms` | `2,036ms` | `1,216MB` | `1,251MB` | ok |
| `2026.6.35` | - | - | - | - | missing: no imported run |
| `2026.6.34` | `1,770ms` | `2,237ms` | `5,178MB` | `5,210MB` | ok |
| `2026.6.33` | `1,425ms` | `1,425ms` | `3,143MB` | `3,143MB` | ok |
| `2026.6.11` | `1,728ms` | `1,957ms` | `1,185MB` | `1,215MB` | ok |
| `2026.6.11-beta.2` | `1,759ms` | `1,908ms` | `1,185MB` | `1,228MB` | ok |
| `2026.6.11-beta.1` | `1,876ms` | `2,024ms` | `1,176MB` | `1,258MB` | ok |
| `2026.6.10` | `1,790ms` | `1,919ms` | `1,200MB` | `1,225MB` | ok |
| `2026.6.10-beta.2` | `1,795ms` | `1,962ms` | `1,204MB` | `1,219MB` | ok |
| `2026.6.10-beta.1` | `1,971ms` | `2,119ms` | `1,208MB` | `1,233MB` | ok |
| `2026.6.9` | `2,166ms` | `2,507ms` | `1,192MB` | `1,236MB` | ok |
| `2026.6.9-beta.1` | `2,167ms` | `2,332ms` | `1,193MB` | `1,234MB` | ok |
| `2026.6.8` | `2,340ms` | `2,485ms` | `1,023MB` | `1,074MB` | ok |
| `2026.6.8-beta.2` | `2,016ms` | `2,140ms` | `1,032MB` | `1,084MB` | ok |
| `2026.6.8-beta.1` | `2,075ms` | `2,199ms` | `1,030MB` | `1,085MB` | ok |
| `2026.6.7-beta.1` | `2,107ms` | `2,377ms` | `930MB` | `947MB` | ok |
| `2026.6.6` | `2,249ms` | `2,459ms` | `925MB` | `955MB` | ok |
| `2026.6.6-beta.2` | `1,929ms` | `2,145ms` | `931MB` | `949MB` | ok |
| `2026.6.5` | `2,068ms` | `2,629ms` | `933MB` | `1,014MB` | ok |
| `2026.6.5-beta.6` | `1,800ms` | `2,005ms` | `925MB` | `1,011MB` | ok |
| `2026.6.5-beta.5` | `1,933ms` | `2,057ms` | `1,046MB` | `1,127MB` | ok |
| `2026.6.5-beta.3` | `1,892ms` | `1,982ms` | `1,048MB` | `1,141MB` | ok |
| `2026.6.5-beta.2` | `1,837ms` | `2,056ms` | `944MB` | `1,029MB` | ok |
| `2026.6.5-beta.1` | `1,792ms` | `1,939ms` | `942MB` | `1,045MB` | ok |
| `2026.6.2-beta.1` | `1,737ms` | `1,873ms` | `969MB` | `1,172MB` | ok |
| `2026.6.1` | `1,862ms` | `2,067ms` | `976MB` | `1,171MB` | ok |
| `2026.6.1-beta.3` | `1,852ms` | `2,084ms` | `956MB` | `1,170MB` | ok |
| `2026.6.1-beta.2` | `1,824ms` | `2,019ms` | `970MB` | `1,174MB` | ok |
| `2026.6.1-beta.1` | `1,865ms` | `2,087ms` | `961MB` | `1,157MB` | ok |
| `2026.5.31-beta.4` | `1,953ms` | `2,043ms` | `945MB` | `1,154MB` | ok |
| `2026.5.31-beta.3` | `2,030ms` | `2,136ms` | `887MB` | `1,094MB` | ok |
| `2026.5.31-beta.2` | `1,829ms` | `1,999ms` | `895MB` | `1,106MB` | ok |
| `2026.5.31-beta.1` | `1,779ms` | `1,966ms` | `889MB` | `1,053MB` | ok |
| `2026.5.30-beta.1` | `3,344ms` | `4,956ms` | `1,055MB` | `1,106MB` | ok |
| `2026.5.28` | `2,728ms` | `2,967ms` | `958MB` | `967MB` | ok |
| `2026.5.28-beta.4` | `2,665ms` | `2,827ms` | `955MB` | `1,029MB` | ok |
| `2026.5.28-beta.3` | `2,849ms` | `3,182ms` | `944MB` | `972MB` | ok |
| `2026.5.28-beta.1` | `2,280ms` | `2,450ms` | `892MB` | `1,003MB` | ok |
| `2026.5.27` | `4,340ms` | `4,709ms` | `804MB` | `818MB` | ok |
| `2026.5.27-beta.1` | `4,308ms` | `4,603ms` | `806MB` | `840MB` | ok |
| `2026.5.26` | `4,649ms` | `5,155ms` | `840MB` | `854MB` | ok |
| `2026.5.26-beta.2` | `4,682ms` | `4,991ms` | `849MB` | `857MB` | ok |
| `2026.5.26-beta.1` | `4,557ms` | `4,948ms` | `820MB` | `838MB` | ok |
| `2026.5.25-beta.1` | `4,502ms` | `4,630ms` | `809MB` | `819MB` | ok |
| `2026.5.24-beta.2` | `14,617ms` | `15,587ms` | `808MB` | `886MB` | ok |
| `2026.5.24-beta.1` | `17,943ms` | `19,372ms` | `803MB` | `855MB` | ok |
| `2026.5.22` | `17,987ms` | `18,731ms` | `782MB` | `805MB` | ok |
| `2026.5.22-beta.1` | `17,559ms` | `18,046ms` | `782MB` | `803MB` | ok |
| `2026.5.20` | `5,189ms` | `5,473ms` | `757MB` | `766MB` | ok |
| `2026.5.20-beta.2` | `7,346ms` | `7,571ms` | `754MB` | `762MB` | ok |
| `2026.5.20-beta.1` | `7,047ms` | `7,412ms` | `749MB` | `766MB` | ok |
| `2026.5.19` | `6,951ms` | `7,238ms` | `746MB` | `778MB` | ok |
| `2026.5.19-beta.2` | `7,279ms` | `7,506ms` | `745MB` | `789MB` | ok |
| `2026.5.19-beta.1` | `5,092ms` | `5,294ms` | `742MB` | `755MB` | ok |
| `2026.5.18` | `7,318ms` | `7,657ms` | `768MB` | `783MB` | ok |
| `2026.5.18-beta.1` | `5,957ms` | `6,083ms` | `770MB` | `783MB` | ok |
| `2026.5.16-beta.7` | `7,307ms` | `7,792ms` | `766MB` | `782MB` | ok |
| `2026.5.16-beta.6` | `7,844ms` | `7,844ms` | `3,193MB` | `3,193MB` | timeout |
| `2026.5.16-beta.5` | - | - | `3,164MB` | `3,164MB` | timeout |
| `2026.5.16-beta.4` | `26,263ms` | `28,304ms` | `779MB` | `815MB` | ok |
| `2026.5.16-beta.3` | `26,771ms` | `28,550ms` | `812MB` | `825MB` | ok |
| `2026.5.16-beta.2` | `26,639ms` | `27,767ms` | `808MB` | `820MB` | ok |
| `2026.5.16-beta.1` | `21,140ms` | `22,665ms` | `804MB` | `816MB` | ok |
| `2026.5.14-beta.2` | `21,273ms` | `21,924ms` | `793MB` | `816MB` | ok |
| `2026.5.14-beta.1` | `22,035ms` | `22,796ms` | `810MB` | `848MB` | ok |
| `2026.5.12` | `20,640ms` | `22,622ms` | `792MB` | `810MB` | ok |
| `2026.5.9-beta.1` | `16,759ms` | `18,006ms` | `775MB` | `803MB` | ok |
| `2026.5.7` | `18,948ms` | `22,954ms` | `792MB` | `823MB` | ok |
| `2026.5.6` | `18,001ms` | `18,832ms` | `797MB` | `807MB` | ok |
| `2026.5.4` | `18,937ms` | `19,896ms` | `794MB` | `810MB` | ok |
| `2026.5.3` | - | - | - | - | not supported: release omits Discord observed-message timing data |
| `2026.5.2` | `20,146ms` | `21,604ms` | `719MB` | `724MB` | ok |
| `2026.4.29` | - | - | - | - | not supported: release omits Discord observed-message timing data |
| `2026.4.27` | `36,858ms` | `38,863ms` | `842MB` | `961MB` | ok |
| `2026.4.26` | `32,689ms` | `34,092ms` | `762MB` | `779MB` | ok |
| `2026.4.25` | `49,357ms` | `52,963ms` | `869MB` | `884MB` | ok |
| `2026.4.24` | `33,328ms` | `34,734ms` | `767MB` | `842MB` | ok |

<!-- discord-release-sweep:end -->

## Slack Release Runs

Slack release runs use the OpenClaw Slack QA harness with `mock-openai`, scenario `slack-canary`, and Convex-managed CI credentials. RSS includes the QA-lab sample process.

<!-- slack-release-sweep:start -->

| npm version | RTT p50 | RTT p95 | RSS p50 | RSS p95 | Status |
|---|---:|---:|---:|---:|---|
| `2027.1.1-beta.1` | - | - | `5,553MB` | `5,553MB` | failed |
| `2026.12.27` | - | - | `5,543MB` | `5,543MB` | failed |
| `2026.12.26` | - | - | `5,607MB` | `5,607MB` | failed |
| `2026.12.25` | - | - | `5,519MB` | `5,519MB` | failed |
| `2026.12.24` | - | - | `5,551MB` | `5,551MB` | failed |
| `2026.12.24-beta.3` | - | - | `5,559MB` | `5,559MB` | failed |
| `2026.12.24-beta.2` | - | - | `5,614MB` | `5,614MB` | failed |
| `2026.12.24-beta.1` | - | - | `5,537MB` | `5,537MB` | failed |
| `2026.12.23` | - | - | `5,607MB` | `5,607MB` | failed |
| `2026.12.22` | - | - | `5,526MB` | `5,526MB` | failed |
| `2026.12.21` | - | - | `5,589MB` | `5,589MB` | failed |
| `2026.12.21-beta.3` | - | - | `5,601MB` | `5,601MB` | failed |
| `2026.12.21-beta.2` | - | - | `5,589MB` | `5,589MB` | failed |
| `2026.12.21-beta.1` | - | - | `5,473MB` | `5,473MB` | failed |
| `2026.12.20` | - | - | `5,477MB` | `5,477MB` | failed |
| `2026.12.19` | - | - | `5,645MB` | `5,645MB` | failed |
| `2026.12.18` | - | - | `5,460MB` | `5,460MB` | failed |
| `2026.12.18-beta.3` | - | - | `5,576MB` | `5,576MB` | failed |
| `2026.12.18-beta.2` | - | - | `5,401MB` | `5,401MB` | failed |
| `2026.12.18-beta.1` | - | - | `5,587MB` | `5,587MB` | failed |
| `2026.12.17` | - | - | `5,429MB` | `5,429MB` | failed |
| `2026.12.16` | - | - | `5,591MB` | `5,591MB` | failed |
| `2026.12.15` | - | - | `5,690MB` | `5,690MB` | failed |
| `2026.12.15-beta.3` | - | - | `5,818MB` | `5,818MB` | failed |
| `2026.12.15-beta.2` | - | - | `5,470MB` | `5,470MB` | failed |
| `2026.12.15-beta.1` | - | - | `5,540MB` | `5,540MB` | failed |
| `2026.12.14` | - | - | `5,359MB` | `5,359MB` | failed |
| `2026.12.13` | - | - | `5,430MB` | `5,430MB` | failed |
| `2026.12.12` | - | - | `5,540MB` | `5,540MB` | failed |
| `2026.12.12-beta.3` | - | - | `5,673MB` | `5,673MB` | failed |
| `2026.12.12-beta.2` | - | - | `5,444MB` | `5,444MB` | failed |
| `2026.12.12-beta.1` | - | - | `5,595MB` | `5,595MB` | failed |
| `2026.12.11` | - | - | `5,500MB` | `5,500MB` | failed |
| `2026.12.10` | - | - | `5,577MB` | `5,577MB` | failed |
| `2026.12.9` | - | - | `5,543MB` | `5,543MB` | failed |
| `2026.12.9-beta.3` | - | - | `5,307MB` | `5,307MB` | failed |
| `2026.12.9-beta.2` | - | - | `5,552MB` | `5,552MB` | failed |
| `2026.12.9-beta.1` | - | - | `5,458MB` | `5,458MB` | failed |
| `2026.12.8` | - | - | `5,378MB` | `5,378MB` | failed |
| `2026.12.7` | - | - | `5,475MB` | `5,475MB` | failed |
| `2026.12.6` | - | - | `5,506MB` | `5,506MB` | failed |
| `2026.12.6-beta.3` | - | - | `5,453MB` | `5,453MB` | failed |
| `2026.12.6-beta.2` | - | - | `5,581MB` | `5,581MB` | failed |
| `2026.12.6-beta.1` | - | - | `5,643MB` | `5,643MB` | failed |
| `2026.12.5` | - | - | `5,452MB` | `5,452MB` | failed |
| `2026.12.4` | - | - | `5,603MB` | `5,603MB` | failed |
| `2026.12.3` | - | - | `5,442MB` | `5,442MB` | failed |
| `2026.12.2` | - | - | `5,383MB` | `5,383MB` | failed |
| `2026.12.1` | - | - | `5,489MB` | `5,489MB` | failed |
| `2026.12.1-beta.4` | - | - | `5,413MB` | `5,413MB` | failed |
| `2026.12.1-beta.3` | - | - | `5,451MB` | `5,451MB` | failed |
| `2026.12.1-beta.2` | - | - | `5,631MB` | `5,631MB` | failed |
| `2026.12.1-beta.1` | - | - | `5,616MB` | `5,616MB` | failed |
| `2026.11.36` | - | - | `5,677MB` | `5,677MB` | failed |
| `2026.11.35` | - | - | `5,575MB` | `5,575MB` | failed |
| `2026.11.34` | - | - | `5,444MB` | `5,444MB` | failed |
| `2026.11.33` | - | - | `5,778MB` | `5,778MB` | failed |
| `2026.11.13` | - | - | `5,521MB` | `5,521MB` | failed |
| `2026.11.12` | - | - | `5,439MB` | `5,439MB` | failed |
| `2026.11.11` | - | - | `5,493MB` | `5,493MB` | failed |
| `2026.11.10` | - | - | `5,502MB` | `5,502MB` | failed |
| `2026.11.10-beta.3` | - | - | `5,414MB` | `5,414MB` | failed |
| `2026.11.10-beta.2` | - | - | `5,659MB` | `5,659MB` | failed |
| `2026.11.10-beta.1` | - | - | `5,416MB` | `5,416MB` | failed |
| `2026.11.9` | - | - | `5,551MB` | `5,551MB` | failed |
| `2026.11.8` | - | - | `5,589MB` | `5,589MB` | failed |
| `2026.11.7` | - | - | `5,539MB` | `5,539MB` | failed |
| `2026.11.6` | - | - | `5,373MB` | `5,373MB` | failed |
| `2026.11.5` | - | - | `5,456MB` | `5,456MB` | failed |
| `2026.11.5-beta.4` | - | - | `5,679MB` | `5,679MB` | failed |
| `2026.11.5-beta.3` | - | - | `5,462MB` | `5,462MB` | failed |
| `2026.11.5-beta.2` | - | - | `5,448MB` | `5,448MB` | failed |
| `2026.11.5-beta.1` | - | - | `5,769MB` | `5,769MB` | failed |
| `2026.11.4` | - | - | `5,580MB` | `5,580MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.3` | - | - | `5,356MB` | `5,356MB` | failed |
| `2026.11.2` | - | - | `5,541MB` | `5,541MB` | failed |
| `2026.11.1` | - | - | `5,583MB` | `5,583MB` | failed |
| `2026.10.35` | - | - | `5,487MB` | `5,487MB` | failed |
| `2026.10.34` | - | - | `5,750MB` | `5,750MB` | failed |
| `2026.10.33` | - | - | `5,534MB` | `5,534MB` | failed |
| `2026.10.10` | - | - | `5,433MB` | `5,433MB` | failed |
| `2026.10.10-beta.5` | - | - | `5,362MB` | `5,362MB` | failed |
| `2026.10.10-beta.4` | - | - | `5,394MB` | `5,394MB` | failed |
| `2026.10.10-beta.3` | - | - | `5,406MB` | `5,406MB` | failed |
| `2026.10.10-beta.2` | - | - | `5,421MB` | `5,421MB` | failed |
| `2026.10.10-beta.1` | - | - | `5,332MB` | `5,332MB` | failed |
| `2026.10.9` | - | - | `5,471MB` | `5,471MB` | failed |
| `2026.10.8` | - | - | `5,378MB` | `5,378MB` | failed |
| `2026.10.7` | - | - | `5,323MB` | `5,323MB` | failed |
| `2026.10.6` | - | - | `5,249MB` | `5,249MB` | failed |
| `2026.10.5` | - | - | `5,530MB` | `5,530MB` | failed |
| `2026.10.5-beta.4` | - | - | `5,281MB` | `5,281MB` | failed |
| `2026.10.5-beta.3` | - | - | `5,227MB` | `5,227MB` | failed |
| `2026.10.5-beta.2` | - | - | `5,343MB` | `5,343MB` | failed |
| `2026.10.5-beta.1` | - | - | `5,502MB` | `5,502MB` | failed |
| `2026.10.4` | - | - | `5,379MB` | `5,379MB` | failed |
| `2026.10.3` | - | - | `5,131MB` | `5,131MB` | failed |
| `2026.10.2` | - | - | `5,360MB` | `5,360MB` | failed |
| `2026.10.1` | - | - | `5,473MB` | `5,473MB` | failed |
| `2026.10.1-beta.2` | - | - | `5,418MB` | `5,418MB` | failed |
| `2026.10.1-beta.1` | - | - | `5,291MB` | `5,291MB` | failed |
| `2026.9.37` | - | - | `5,218MB` | `5,218MB` | failed |
| `2026.9.36` | - | - | `5,432MB` | `5,432MB` | failed |
| `2026.9.35` | - | - | `5,326MB` | `5,326MB` | failed |
| `2026.9.34` | - | - | `5,573MB` | `5,573MB` | failed |
| `2026.9.33` | - | - | `5,015MB` | `5,015MB` | failed |
| `2026.9.9` | - | - | `5,350MB` | `5,350MB` | failed |
| `2026.9.8` | - | - | `5,320MB` | `5,320MB` | failed |
| `2026.9.7` | - | - | `5,277MB` | `5,277MB` | failed |
| `2026.9.6` | - | - | `5,777MB` | `5,777MB` | failed |
| `2026.9.5` | - | - | `5,545MB` | `5,545MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.4` | - | - | `5,512MB` | `5,512MB` | failed |
| `2026.9.3` | - | - | `5,434MB` | `5,434MB` | failed |
| `2026.9.2` | `3,328ms` | `3,376ms` | `5,422MB` | `5,510MB` | ok |
| `2026.9.1` | `2,925ms` | `2,925ms` | `5,159MB` | `5,159MB` | ok |
| `2026.9.1-beta.1` | `2,983ms` | `2,983ms` | `5,097MB` | `5,097MB` | ok |
| `2026.8.35` | - | - | - | - | missing: no imported run |
| `2026.8.34` | - | - | - | - | missing: no imported run |
| `2026.8.33` | - | - | - | - | missing: no imported run |
| `2026.8.2` | `2,887ms` | `2,887ms` | `5,273MB` | `5,273MB` | ok |
| `2026.8.1` | `2,944ms` | `2,944ms` | `5,094MB` | `5,094MB` | ok |
| `2026.8.1-beta.3` | `1,618ms` | `1,618ms` | `5,194MB` | `5,194MB` | ok |
| `2026.8.1-beta.2` | `4,233ms` | `4,233ms` | `4,996MB` | `4,996MB` | ok |
| `2026.8.1-beta.1` | `2,935ms` | `2,935ms` | `5,375MB` | `5,375MB` | ok |
| `2026.7.35` | - | - | - | - | missing: no imported run |
| `2026.7.34` | - | - | - | - | missing: no imported run |
| `2026.7.33` | - | - | - | - | missing: no imported run |
| `2026.7.2-beta.7` | `4,223ms` | `4,223ms` | `5,357MB` | `5,357MB` | ok |
| `2026.7.2-beta.6` | `3,369ms` | `4,951ms` | `5,285MB` | `5,387MB` | ok |
| `2026.7.2-beta.5` | `3,330ms` | `4,825ms` | `5,222MB` | `5,425MB` | ok |
| `2026.7.2-beta.4` | `3,344ms` | `3,461ms` | `5,294MB` | `5,411MB` | ok |
| `2026.7.2-beta.3` | `3,352ms` | `3,393ms` | `5,330MB` | `5,438MB` | ok |
| `2026.7.2-beta.2` | `2,889ms` | `2,889ms` | `5,260MB` | `5,260MB` | failed |
| `2026.7.2-beta.1` | `4,764ms` | `4,764ms` | `1,114MB` | `1,114MB` | ok |
| `2026.7.1-2` | `3,071ms` | `3,071ms` | `883MB` | `883MB` | ok |
| `2026.7.1-1` | `3,655ms` | `3,655ms` | `857MB` | `857MB` | ok |
| `2026.7.1` | `3,333ms` | `3,333ms` | `899MB` | `899MB` | ok |
| `2026.7.1-beta.6` | `3,335ms` | `3,335ms` | `916MB` | `916MB` | ok |
| `2026.7.1-beta.5` | `4,778ms` | `4,778ms` | `976MB` | `976MB` | ok |
| `2026.7.1-beta.4` | `3,378ms` | `3,378ms` | `937MB` | `937MB` | ok |
| `2026.7.1-beta.2` | `3,352ms` | `3,352ms` | `858MB` | `858MB` | ok |
| `2026.7.1-beta.1` | `3,549ms` | `3,549ms` | `1,018MB` | `1,018MB` | ok |
| `2026.6.35` | - | - | - | - | missing: no imported run |
| `2026.6.34` | `3,348ms` | `3,348ms` | `5,368MB` | `5,368MB` | ok |
| `2026.6.33` | `2,909ms` | `2,909ms` | `897MB` | `897MB` | ok |
| `2026.6.11` | `3,213ms` | `3,213ms` | `1,025MB` | `1,025MB` | ok |
| `2026.6.11-beta.2` | `3,174ms` | `3,174ms` | `1,051MB` | `1,051MB` | ok |
| `2026.6.11-beta.1` | `3,120ms` | `3,120ms` | `1,059MB` | `1,059MB` | ok |
| `2026.6.10` | `4,698ms` | `4,698ms` | `1,024MB` | `1,024MB` | ok |
| `2026.6.10-beta.2` | `3,275ms` | `3,275ms` | `1,041MB` | `1,041MB` | ok |
| `2026.6.10-beta.1` | `3,518ms` | `3,518ms` | `1,055MB` | `1,055MB` | ok |
| `2026.6.9` | `3,301ms` | `3,301ms` | `976MB` | `976MB` | ok |
| `2026.6.9-beta.1` | `3,293ms` | `3,293ms` | `923MB` | `923MB` | ok |
| `2026.6.8` | `3,363ms` | `3,363ms` | `1,010MB` | `1,010MB` | ok |
| `2026.6.8-beta.2` | `4,978ms` | `4,978ms` | `1,025MB` | `1,025MB` | ok |
| `2026.6.8-beta.1` | `3,096ms` | `3,096ms` | `948MB` | `948MB` | ok |
| `2026.6.7-beta.1` | `2,947ms` | `2,947ms` | `1,012MB` | `1,012MB` | ok |
| `2026.6.6` | `3,172ms` | `3,237ms` | `981MB` | `993MB` | ok |
| `2026.6.6-beta.2` | `3,199ms` | `4,534ms` | `977MB` | `992MB` | ok |
| `2026.6.5` | `3,148ms` | `3,600ms` | `975MB` | `984MB` | ok |
| `2026.6.5-beta.6` | `2,947ms` | `4,232ms` | `968MB` | `984MB` | ok |
| `2026.6.5-beta.5` | `3,130ms` | `4,424ms` | `1,001MB` | `1,018MB` | ok |
| `2026.6.5-beta.3` | `3,151ms` | `4,456ms` | `1,010MB` | `1,028MB` | ok |
| `2026.6.5-beta.2` | `3,177ms` | `4,673ms` | `960MB` | `971MB` | ok |
| `2026.6.5-beta.1` | `3,192ms` | `4,632ms` | `963MB` | `977MB` | ok |
| `2026.6.2-beta.1` | `3,221ms` | `5,307ms` | `966MB` | `979MB` | ok |
| `2026.6.1` | `3,190ms` | `4,526ms` | `948MB` | `972MB` | ok |
| `2026.6.1-beta.3` | `3,209ms` | `4,498ms` | `959MB` | `970MB` | ok |
| `2026.6.1-beta.2` | `2,940ms` | `4,280ms` | `947MB` | `978MB` | ok |
| `2026.6.1-beta.1` | `2,915ms` | `4,183ms` | `950MB` | `962MB` | ok |
| `2026.5.31-beta.4` | `3,241ms` | `4,979ms` | `950MB` | `962MB` | ok |
| `2026.5.31-beta.3` | `3,353ms` | `4,608ms` | `939MB` | `970MB` | ok |
| `2026.5.31-beta.2` | `3,355ms` | `4,979ms` | `946MB` | `968MB` | ok |
| `2026.5.31-beta.1` | `3,251ms` | `4,506ms` | `947MB` | `974MB` | ok |
| `2026.5.30-beta.1` | `3,500ms` | `4,583ms` | `959MB` | `990MB` | ok |
| `2026.5.28` | `3,143ms` | `4,390ms` | `917MB` | `937MB` | ok |
| `2026.5.28-beta.4` | `3,183ms` | `4,488ms` | `896MB` | `930MB` | ok |
| `2026.5.28-beta.3` | `2,900ms` | `4,207ms` | `913MB` | `999MB` | ok |
| `2026.5.28-beta.1` | `3,223ms` | `4,570ms` | `906MB` | `935MB` | ok |
| `2026.5.27` | `4,427ms` | `4,655ms` | `781MB` | `796MB` | ok |
| `2026.5.27-beta.1` | `4,410ms` | `5,969ms` | `716MB` | `837MB` | ok |
| `2026.5.26` | `4,432ms` | `4,665ms` | `725MB` | `814MB` | ok |
| `2026.5.26-beta.2` | `4,525ms` | `5,840ms` | `725MB` | `813MB` | ok |
| `2026.5.26-beta.1` | `4,934ms` | `4,964ms` | `741MB` | `770MB` | ok |
| `2026.5.25-beta.1` | `4,603ms` | `6,077ms` | `723MB` | `759MB` | ok |
| `2026.5.24-beta.2` | `8,610ms` | `9,698ms` | `705MB` | `724MB` | ok |
| `2026.5.24-beta.1` | `7,152ms` | `8,406ms` | `699MB` | `753MB` | ok |
| `2026.5.22` | `6,835ms` | `8,094ms` | `742MB` | `764MB` | ok |
| `2026.5.22-beta.1` | `7,071ms` | `8,384ms` | `753MB` | `774MB` | ok |
| `2026.5.20` | `4,957ms` | `6,447ms` | `727MB` | `773MB` | ok |
| `2026.5.20-beta.2` | `5,813ms` | `5,978ms` | `685MB` | `804MB` | ok |
| `2026.5.20-beta.1` | `4,609ms` | `6,020ms` | `706MB` | `768MB` | ok |
| `2026.5.19` | `4,727ms` | `6,190ms` | `711MB` | `747MB` | ok |
| `2026.5.19-beta.2` | `4,713ms` | `5,988ms` | `713MB` | `751MB` | ok |
| `2026.5.19-beta.1` | `4,551ms` | `5,896ms` | `718MB` | `754MB` | ok |
| `2026.5.18` | `4,253ms` | `5,549ms` | `710MB` | `767MB` | ok |
| `2026.5.18-beta.1` | `5,497ms` | `5,497ms` | `904MB` | `904MB` | ok |
| `2026.5.16-beta.7` | `4,704ms` | `6,118ms` | `735MB` | `735MB` | failed: QA command exited with status 0 before writing a summary. |
| `2026.5.16-beta.6` | `4,719ms` | `5,051ms` | `724MB` | `760MB` | ok |
| `2026.5.16-beta.5` | `4,877ms` | `4,877ms` | `904MB` | `904MB` | ok |
| `2026.5.16-beta.4` | `4,255ms` | `5,484ms` | `671MB` | `709MB` | ok |
| `2026.5.16-beta.3` | `4,690ms` | `5,929ms` | `673MB` | `723MB` | ok |
| `2026.5.16-beta.2` | `4,751ms` | `5,868ms` | `672MB` | `696MB` | ok |
| `2026.5.16-beta.1` | `4,205ms` | `4,459ms` | `659MB` | `691MB` | ok |
| `2026.5.14-beta.2` | `4,621ms` | `5,344ms` | `671MB` | `722MB` | ok |
| `2026.5.14-beta.1` | `4,211ms` | `4,447ms` | `681MB` | `736MB` | ok |
| `2026.5.12` | `4,170ms` | `4,381ms` | `708MB` | `717MB` | ok |
| `2026.5.9-beta.1` | `4,488ms` | `4,708ms` | `621MB` | `626MB` | ok |
| `2026.5.7` | `4,877ms` | `4,928ms` | `643MB` | `681MB` | ok |
| `2026.5.6` | `4,876ms` | `5,564ms` | `649MB` | `671MB` | ok |
| `2026.5.4` | `5,121ms` | `5,482ms` | `651MB` | `659MB` | ok |
| `2026.5.3` | `4,980ms` | `5,146ms` | `628MB` | `631MB` | ok |
| `2026.5.2` | - | - | - | - | not supported: release predates the Slack QA canary |
| `2026.4.29` | - | - | - | - | not supported: release predates the Slack QA canary |
| `2026.4.27` | - | - | - | - | not supported: release predates the Slack QA canary |
| `2026.4.26` | - | - | - | - | not supported: release predates the Slack QA canary |
| `2026.4.25` | - | - | - | - | not supported: release predates the Slack QA canary |
| `2026.4.24` | - | - | - | - | not supported: release predates the Slack QA canary |

<!-- slack-release-sweep:end -->

## WhatsApp Release Runs

WhatsApp release runs use the OpenClaw WhatsApp QA harness with `mock-openai`, scenario `whatsapp-canary`, and Convex-managed CI credentials. RSS includes the QA-lab sample process.

<!-- whatsapp-release-sweep:start -->

| npm version | RTT p50 | RTT p95 | RSS p50 | RSS p95 | Status |
|---|---:|---:|---:|---:|---|
| `2027.1.1-beta.1` | - | - | `5,520MB` | `5,520MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.27` | - | - | `5,505MB` | `5,505MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.26` | - | - | `5,626MB` | `5,626MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.25` | - | - | `5,530MB` | `5,530MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.24` | - | - | `5,683MB` | `5,683MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.24-beta.3` | - | - | `5,507MB` | `5,507MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.24-beta.2` | - | - | `5,582MB` | `5,582MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.24-beta.1` | - | - | `5,593MB` | `5,593MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.23` | - | - | `5,587MB` | `5,587MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.22` | - | - | `5,647MB` | `5,647MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.21` | - | - | `5,355MB` | `5,355MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.21-beta.3` | - | - | `5,509MB` | `5,509MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.21-beta.2` | - | - | `5,531MB` | `5,531MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.21-beta.1` | - | - | `5,182MB` | `5,182MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.20` | - | - | `5,680MB` | `5,680MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.19` | - | - | `5,592MB` | `5,592MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.18` | - | - | `5,372MB` | `5,372MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.18-beta.3` | - | - | `5,466MB` | `5,466MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.18-beta.2` | - | - | `5,426MB` | `5,426MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.18-beta.1` | - | - | `5,512MB` | `5,512MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.17` | - | - | `5,452MB` | `5,452MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.16` | - | - | `5,526MB` | `5,526MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.15` | - | - | `5,717MB` | `5,717MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.15-beta.3` | - | - | `5,392MB` | `5,392MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.15-beta.2` | - | - | `5,510MB` | `5,510MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.15-beta.1` | - | - | `5,439MB` | `5,439MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.14` | - | - | `5,628MB` | `5,628MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.13` | - | - | `5,476MB` | `5,476MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.12` | - | - | `5,606MB` | `5,606MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.12-beta.3` | - | - | `5,548MB` | `5,548MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.12-beta.2` | - | - | `5,598MB` | `5,598MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.12-beta.1` | - | - | `5,669MB` | `5,669MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.11` | - | - | `5,322MB` | `5,322MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.10` | - | - | `5,456MB` | `5,456MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.9` | - | - | `5,622MB` | `5,622MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.9-beta.3` | - | - | `5,345MB` | `5,345MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.9-beta.2` | - | - | `5,398MB` | `5,398MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.9-beta.1` | - | - | `5,660MB` | `5,660MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.8` | - | - | `5,234MB` | `5,234MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.7` | - | - | `5,570MB` | `5,570MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.6` | - | - | `5,621MB` | `5,621MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.6-beta.3` | - | - | `5,638MB` | `5,638MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.6-beta.2` | - | - | `5,575MB` | `5,575MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.6-beta.1` | - | - | `5,496MB` | `5,496MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.5` | - | - | `5,525MB` | `5,525MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.4` | - | - | `5,470MB` | `5,470MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.3` | - | - | `5,447MB` | `5,447MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.2` | - | - | `5,359MB` | `5,359MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.1` | - | - | `5,603MB` | `5,603MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.1-beta.4` | - | - | `5,527MB` | `5,527MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.1-beta.3` | - | - | `5,282MB` | `5,282MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.1-beta.2` | - | - | `5,435MB` | `5,435MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.12.1-beta.1` | - | - | `5,546MB` | `5,546MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.36` | - | - | `5,634MB` | `5,634MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.35` | - | - | `5,449MB` | `5,449MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.34` | - | - | `5,285MB` | `5,285MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.33` | - | - | `5,452MB` | `5,452MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.13` | - | - | `5,454MB` | `5,454MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.12` | - | - | `5,554MB` | `5,554MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.11` | - | - | `5,620MB` | `5,620MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.10` | - | - | `5,441MB` | `5,441MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.10-beta.3` | - | - | `5,500MB` | `5,500MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.10-beta.2` | - | - | `5,402MB` | `5,402MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.10-beta.1` | - | - | `5,547MB` | `5,547MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.9` | - | - | `5,438MB` | `5,438MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.8` | - | - | `5,562MB` | `5,562MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.7` | - | - | `5,398MB` | `5,398MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.6` | - | - | `5,319MB` | `5,319MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.5` | - | - | `5,334MB` | `5,334MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.5-beta.4` | - | - | `5,657MB` | `5,657MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.5-beta.3` | - | - | `5,411MB` | `5,411MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.5-beta.2` | - | - | `5,342MB` | `5,342MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.5-beta.1` | - | - | `5,859MB` | `5,859MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.4` | - | - | `5,401MB` | `5,401MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.3` | - | - | `5,368MB` | `5,368MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.2` | - | - | `5,476MB` | `5,476MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.11.1` | - | - | `5,815MB` | `5,815MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.35` | - | - | `5,464MB` | `5,464MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.34` | - | - | `5,635MB` | `5,635MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.33` | - | - | `5,396MB` | `5,396MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.10` | - | - | `5,377MB` | `5,377MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.10-beta.5` | - | - | `5,334MB` | `5,334MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.10-beta.4` | - | - | `5,246MB` | `5,246MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.10-beta.3` | - | - | `5,458MB` | `5,458MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.10-beta.2` | - | - | `5,333MB` | `5,333MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.10-beta.1` | - | - | `5,356MB` | `5,356MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.9` | - | - | `5,248MB` | `5,248MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.8` | - | - | `5,318MB` | `5,318MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.7` | - | - | `5,421MB` | `5,421MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.6` | - | - | `5,257MB` | `5,257MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.5` | - | - | `5,445MB` | `5,445MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.5-beta.4` | - | - | `4,997MB` | `4,997MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.5-beta.3` | - | - | `4,856MB` | `4,856MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.5-beta.2` | - | - | `5,136MB` | `5,136MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.5-beta.1` | - | - | `5,464MB` | `5,464MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.4` | - | - | `5,495MB` | `5,495MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.3` | - | - | `5,174MB` | `5,174MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.2` | - | - | `5,338MB` | `5,338MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.1` | - | - | `5,284MB` | `5,284MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.1-beta.2` | - | - | `5,435MB` | `5,435MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.10.1-beta.1` | - | - | `5,454MB` | `5,454MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.37` | - | - | `5,568MB` | `5,568MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.36` | - | - | `4,961MB` | `4,961MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.35` | - | - | `5,445MB` | `5,445MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.34` | - | - | `5,386MB` | `5,386MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.33` | - | - | `4,955MB` | `4,955MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.9` | - | - | `5,323MB` | `5,323MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.8` | - | - | `5,340MB` | `5,340MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.7` | - | - | `4,979MB` | `4,979MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.6` | - | - | `5,343MB` | `5,343MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.5` | - | - | `5,310MB` | `5,310MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.4` | - | - | `5,293MB` | `5,293MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.3` | - | - | `5,256MB` | `5,256MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.2` | - | - | `5,249MB` | `5,249MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.1` | - | - | `5,234MB` | `5,234MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.9.1-beta.1` | - | - | `475MB` | `475MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.8.35` | - | - | `5,270MB` | `5,270MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.8.34` | - | - | `5,265MB` | `5,265MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.8.33` | - | - | `5,285MB` | `5,285MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.8.2` | - | - | `477MB` | `477MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.8.1` | - | - | `477MB` | `477MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.8.1-beta.3` | - | - | `725MB` | `725MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.8.1-beta.2` | - | - | `756MB` | `756MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.8.1-beta.1` | - | - | `730MB` | `730MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.7.35` | - | - | `4,943MB` | `4,943MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.7.34` | - | - | `5,228MB` | `5,228MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.7.33` | - | - | `5,059MB` | `5,059MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.7.2-beta.7` | - | - | `626MB` | `626MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.7.2-beta.6` | - | - | `631MB` | `631MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.7.2-beta.5` | - | - | `611MB` | `611MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.7.2-beta.4` | - | - | `559MB` | `559MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.7.2-beta.3` | - | - | `763MB` | `763MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.7.2-beta.2` | - | - | `750MB` | `750MB` | failed: QA command exited with status 1 before writing a summary. |
| `2026.7.2-beta.1` | - | - | `1,085MB` | `1,085MB` | failed |
| `2026.7.1-2` | - | - | `739MB` | `739MB` | failed |
| `2026.7.1-1` | - | - | `750MB` | `750MB` | failed |
| `2026.7.1` | - | - | `721MB` | `721MB` | failed |
| `2026.7.1-beta.6` | - | - | `729MB` | `729MB` | failed |
| `2026.7.1-beta.5` | - | - | `736MB` | `736MB` | failed |
| `2026.7.1-beta.4` | - | - | `735MB` | `735MB` | failed |
| `2026.7.1-beta.2` | - | - | `728MB` | `728MB` | failed |
| `2026.7.1-beta.1` | - | - | `705MB` | `705MB` | failed |
| `2026.6.35` | - | - | `5,310MB` | `5,310MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.6.34` | - | - | `670MB` | `670MB` | failed |
| `2026.6.33` | - | - | `670MB` | `670MB` | failed |
| `2026.6.11` | - | - | `666MB` | `666MB` | failed |
| `2026.6.11-beta.2` | - | - | `672MB` | `672MB` | failed |
| `2026.6.11-beta.1` | - | - | `669MB` | `669MB` | failed |
| `2026.6.10` | - | - | `635MB` | `635MB` | failed |
| `2026.6.10-beta.2` | - | - | `659MB` | `659MB` | failed |
| `2026.6.10-beta.1` | - | - | `641MB` | `641MB` | failed |
| `2026.6.9` | - | - | `636MB` | `636MB` | failed |
| `2026.6.9-beta.1` | - | - | `667MB` | `667MB` | failed |
| `2026.6.8` | - | - | `667MB` | `667MB` | failed |
| `2026.6.8-beta.2` | - | - | `5,540MB` | `5,540MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.6.8-beta.1` | `3,344ms` | `3,344ms` | `1,096MB` | `1,096MB` | ok |
| `2026.6.7-beta.1` | `3,326ms` | `3,326ms` | `1,098MB` | `1,098MB` | ok |
| `2026.6.6` | - | - | `5,576MB` | `5,576MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.6.6-beta.2` | - | - | `5,634MB` | `5,634MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.6.5` | `3,135ms` | `3,936ms` | `1,013MB` | `1,036MB` | ok |
| `2026.6.5-beta.6` | `3,125ms` | `4,420ms` | `1,017MB` | `1,041MB` | ok |
| `2026.6.5-beta.5` | `2,668ms` | `3,611ms` | `1,060MB` | `1,073MB` | ok |
| `2026.6.5-beta.3` | `2,869ms` | `3,938ms` | `1,058MB` | `1,080MB` | ok |
| `2026.6.5-beta.2` | `3,029ms` | `4,268ms` | `1,020MB` | `1,043MB` | ok |
| `2026.6.5-beta.1` | `3,031ms` | `4,253ms` | `1,018MB` | `1,045MB` | ok |
| `2026.6.2-beta.1` | `3,020ms` | `3,704ms` | `1,007MB` | `1,033MB` | ok |
| `2026.6.1` | `3,303ms` | `4,098ms` | `1,014MB` | `1,048MB` | ok |
| `2026.6.1-beta.3` | `3,147ms` | `3,584ms` | `1,017MB` | `1,029MB` | ok |
| `2026.6.1-beta.2` | `3,072ms` | `3,447ms` | `1,009MB` | `1,042MB` | ok |
| `2026.6.1-beta.1` | `3,267ms` | `3,811ms` | `1,001MB` | `1,041MB` | ok |
| `2026.5.31-beta.4` | `2,957ms` | `3,543ms` | `998MB` | `1,022MB` | ok |
| `2026.5.31-beta.3` | `3,293ms` | `4,031ms` | `980MB` | `1,015MB` | ok |
| `2026.5.31-beta.2` | `2,977ms` | `3,821ms` | `985MB` | `1,009MB` | ok |
| `2026.5.31-beta.1` | `3,113ms` | `3,780ms` | `982MB` | `1,007MB` | ok |
| `2026.5.30-beta.1` | `3,446ms` | `3,959ms` | `990MB` | `1,021MB` | ok |
| `2026.5.28` | `3,140ms` | `3,790ms` | `953MB` | `985MB` | ok |
| `2026.5.28-beta.4` | `3,133ms` | `3,906ms` | `938MB` | `990MB` | ok |
| `2026.5.28-beta.3` | `3,205ms` | `4,426ms` | `950MB` | `1,008MB` | ok |
| `2026.5.28-beta.1` | `3,061ms` | `4,186ms` | `941MB` | `966MB` | ok |
| `2026.5.27` | `3,630ms` | `5,209ms` | `746MB` | `754MB` | ok |
| `2026.5.27-beta.1` | `4,181ms` | `5,411ms` | `748MB` | `762MB` | ok |
| `2026.5.26` | `4,486ms` | `6,203ms` | `752MB` | `783MB` | ok |
| `2026.5.26-beta.2` | `4,584ms` | `5,543ms` | `759MB` | `778MB` | ok |
| `2026.5.26-beta.1` | `4,102ms` | `5,202ms` | `741MB` | `758MB` | ok |
| `2026.5.25-beta.1` | `4,126ms` | `5,055ms` | `741MB` | `785MB` | ok |
| `2026.5.24-beta.2` | `10,153ms` | `12,914ms` | `725MB` | `752MB` | ok |
| `2026.5.24-beta.1` | `8,215ms` | `9,664ms` | `725MB` | `740MB` | ok |
| `2026.5.22` | `8,301ms` | `9,291ms` | `702MB` | `777MB` | ok |
| `2026.5.22-beta.1` | `8,090ms` | `8,992ms` | `736MB` | `783MB` | ok |
| `2026.5.20` | `7,506ms` | `8,789ms` | `924MB` | `1,582MB` | ok |
| `2026.5.20-beta.2` | `7,515ms` | `9,050ms` | `1,074MB` | `1,579MB` | ok |
| `2026.5.20-beta.1` | `8,336ms` | `9,779ms` | `1,076MB` | `1,591MB` | ok |
| `2026.5.19` | `7,666ms` | `8,191ms` | `887MB` | `1,524MB` | ok |
| `2026.5.19-beta.2` | `7,769ms` | `8,881ms` | `901MB` | `1,115MB` | ok |
| `2026.5.19-beta.1` | `7,852ms` | `9,179ms` | `835MB` | `990MB` | ok |
| `2026.5.18` | `7,618ms` | `8,715ms` | `923MB` | `1,549MB` | ok |
| `2026.5.18-beta.1` | `7,875ms` | `8,927ms` | `876MB` | `1,592MB` | ok |
| `2026.5.16-beta.7` | `7,607ms` | `9,241ms` | `5,571MB` | `5,571MB` | failed: QA command exited with status 1 after producing a missing summary. |
| `2026.5.16-beta.6` | `6,886ms` | `7,819ms` | `891MB` | `1,368MB` | ok |
| `2026.5.16-beta.5` | `7,853ms` | `8,684ms` | `903MB` | `1,546MB` | ok |
| `2026.5.16-beta.4` | `6,888ms` | `8,290ms` | `868MB` | `1,599MB` | ok |
| `2026.5.16-beta.3` | `8,644ms` | `9,572ms` | `894MB` | `1,593MB` | ok |
| `2026.5.16-beta.2` | `8,377ms` | `10,642ms` | `1,006MB` | `1,495MB` | ok |
| `2026.5.16-beta.1` | `6,714ms` | `7,367ms` | `1,487MB` | `1,521MB` | ok |
| `2026.5.14-beta.2` | `6,439ms` | `7,602ms` | `740MB` | `872MB` | ok |
| `2026.5.14-beta.1` | `6,636ms` | `7,158ms` | `859MB` | `906MB` | ok |
| `2026.5.12` | `7,035ms` | `8,106ms` | `857MB` | `893MB` | ok |
| `2026.5.9-beta.1` | `4,971ms` | `6,231ms` | `851MB` | `879MB` | ok |
| `2026.5.7` | - | - | - | - | not supported: release predates the WhatsApp QA canary |
| `2026.5.6` | - | - | - | - | not supported: release predates the WhatsApp QA canary |
| `2026.5.4` | - | - | - | - | not supported: release predates the WhatsApp QA canary |
| `2026.5.3` | - | - | - | - | not supported: release predates the WhatsApp QA canary |
| `2026.5.2` | - | - | - | - | not supported: release predates the WhatsApp QA canary |
| `2026.4.29` | - | - | - | - | not supported: release predates the WhatsApp QA canary |
| `2026.4.27` | - | - | - | - | not supported: release predates the WhatsApp QA canary |
| `2026.4.26` | - | - | - | - | not supported: release predates the WhatsApp QA canary |
| `2026.4.25` | - | - | - | - | not supported: release predates the WhatsApp QA canary |
| `2026.4.24` | - | - | - | - | not supported: release predates the WhatsApp QA canary |

<!-- whatsapp-release-sweep:end -->
