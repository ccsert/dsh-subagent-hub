<p align="center">
  <img src="https://raw.githubusercontent.com/ccsert/dsh-subagent-hub/v0.14.0/docs/assets/hero.webp" alt="Subagent Hub — Named roles. Clear routes. Visible models." width="100%">
</p>

<p align="center">
  <a href="https://github.com/ccsert/dsh-subagent-hub/releases/tag/v0.14.0"><img src="https://img.shields.io/badge/version-0.14.0-66c8ab" alt="Version 0.14.0"></a>
  <a href="https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <a href="https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/install.md"><img src="https://img.shields.io/badge/DSH_SDK-0.2.2--rc.1_--_0.3.0--rc.2-7087ad" alt="Tested with DSH SDK 0.2.2-rc.1 and 0.3.0-rc.2"></a>
  <a href="https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/CONTRIBUTING.md"><img src="https://img.shields.io/badge/development-316_unit-66c8ab" alt="316 development unit tests verified"></a>
</p>

<p align="center"><a href="https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/README.md">简体中文</a> · <b>English</b></p>

# Subagent Hub

Version 0.14.0 supports native named delegation on rc.2 and improves Settings and the agent overview. See the [rc.2 compatibility and verification notes](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/compatibility-rc2.md).

0.14.0 also supports DSH 0.3.0-rc.2: the plugin uses the tool registry, Include's YAML entry parser, and native named delegation; on 0.3.0-rc.2 the cross-model Team entry `hub_spawn_teammate` uses the public subagent API with Team mode. See the [0.3.0-rc.2 compatibility notes](https://github.com/ccsert/dsh-subagent-hub/blob/main/docs/compatibility-0.3.0-rc.2.md).

**Roles, model selection context, and route boundaries for official DeepSeek Harness subagents.** Give the main agent useful reviewer, tester, or research roles; manage allowed models in Settings; inspect the most recent model request from a child conversation.

Uses official `subagent` / `subagent_fork` dispatch, Agent Presets, and conversation UI. Keep your existing main-agent preset.

**Cross-model collaboration:** 0.2.2-rc.2 uses native `subagent` / `subagent_fork`; `name` identifies the member and `agent_preset` selects the role. 0.2.2-rc.1 and 0.3.0-rc.2 use `hub_spawn_teammate` for cross-model Team members (enable Team mode first on 0.3.0-rc.2). The real Qoder checks are historical 0.13.0 evidence. See [Team model routing](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/team-model-routing.md).

[Install](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/install.md) · [Download a release](https://github.com/ccsert/dsh-subagent-hub/releases/latest) · [Configuration example](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/examples/subagent-hub.yml) · [Changelog](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/CHANGELOG.md) · [Contribute](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/CONTRIBUTING.md)

## Features

| Feature | Behavior |
|---|---|
| **Named roles** | Register official `hub-agent-<id>` presets and dispatch with `agent_preset` |
| **Model selection catalog** | Provide configured routes, capabilities, purposes, and role instructions to the main agent |
| **Route guard** | Check the global child routes before subagent, fork, and Team creation; named roles can narrow that range further |
| **Per-session concurrency** | Limit child agents in each parent session, alongside DSH's global capacity |
| **Native settings form** | Search, collapse, and reorder roles and models in separate Roles, Models and General tabs; filter models by provider |
| **Configuration assistant** | Design roles and adjust settings in the Hub 配置助手 mode; preview changes and save to the same configuration as the settings page |
| **Cross-model Team** | Native named delegation on 0.2.2-rc.2; `hub_spawn_teammate` on 0.2.2-rc.1 and 0.3.0-rc.2 |
| **Request model visibility** | Read the latest provider/model from the child header; expand for full IDs and recorded reasoning effort |
| **Route reasoning effort** | Give each route a default `reasoning_effort`; when the main agent omits it, the Hub refuses with an exact retry, and explicit values win |
| **Agent overview** (optional) | A live header monitor: each child's task, current action, plan, report, model and effort, token use by route, and new-result and stall alerts; off by default |

The default Usage analysis groups by the public preset projection, with input/cache/output tokens, retry coverage, and actual request routes. Configuration comparisons are informational: explicit overrides or later configuration changes can explain differences. Missing usage stays unknown, estimates are labeled, and incomplete route records are disclosed. The overview opens in the official right sidebar; DSH owns resizing, collapse, close, docking and session switching.

In the Usage tab, click status or model labels to hide or restore matching entries in both the treemap and the list. Combine exclusions or show all again; cumulative totals stay unchanged and a separate summary shows visible usage. Idle Team members are distinct from finished tasks. Usage filters survive tab switches and live refreshes while the monitor stays open. The shared task board combines status and owner filters, links to prerequisites and conflicting tasks, and opens owners only through authoritative Team membership. Task mutations remain with native Team tools.

## Screenshots

**Roles and the configuration assistant**

![Actual configuration component with demo models and named agents](https://raw.githubusercontent.com/ccsert/dsh-subagent-hub/v0.14.0/docs/assets/settings.webp)

**The latest child request**

![Child header naming the model, with the full provider, model ID and reasoning effort in the details](https://raw.githubusercontent.com/ccsert/dsh-subagent-hub/v0.14.0/docs/assets/model-badge.webp)

**Agent overview**

![Default usage analysis: roles, actual routes, cache and retry coverage](https://raw.githubusercontent.com/ccsert/dsh-subagent-hub/v0.14.0/docs/assets/overview-analysis.webp)

![Overview monitor: each agent's task, current action, plan and report](https://raw.githubusercontent.com/ccsert/dsh-subagent-hub/v0.14.0/docs/assets/overview-sidebar.webp)

**Usage by route**

![Usage tab: total and cache hits, a route-colored treemap and ranked agents](https://raw.githubusercontent.com/ccsert/dsh-subagent-hub/v0.14.0/docs/assets/usage-filters.webp)

**Shared task board**

![Native sidebar task filters, dependencies and owner navigation](https://raw.githubusercontent.com/ccsert/dsh-subagent-hub/v0.14.0/docs/assets/task-board-sidebar.webp)

These are the actual plugin components rendered with demo data. They contain no user profile, private conversation, or credentials. See [screenshot provenance](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/screenshots.md) for provenance and historical 0.13.0 views; historical narrow views do not establish mobile acceptance for this release. The Hero was generated with [dsh-image-gen](https://github.com/shanliuling/dsh-image-gen).

## Quick start

Development verification used isolated **`@deepseek-ai/dsh` 0.2.2-rc.1, 0.2.2-rc.2 and 0.3.0-rc.2** SDKs; the final release archive SDK gate is checked separately. Configure a working model provider in DSH first.

1. Download `dsh-subagent-hub-0.14.0.tgz` from [Releases](https://github.com/ccsert/dsh-subagent-hub/releases/latest).
2. Install it from the target profile directory:

   ```bash
   pnpm add /absolute/path/to/dsh-subagent-hub-0.14.0.tgz
   ```

3. **Append** `"dsh-subagent-hub"` to `dsh.profile.bundles` in that profile's package manifest. Preserve existing bundles and restart DSH to load the plugin code.
4. Open **Settings → Subagent Hub**, select models already available in your DSH, and add a role. Enable **Manage the official delegation settings** if you want Hub to synchronize the official allowlists. Save, then start a new conversation.

Git checkout installation, profile locations, upgrades, and removal are covered in the [installation guide](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/install.md). The package is published as [dsh-subagent-hub](https://www.npmjs.com/package/dsh-subagent-hub); fixed GitHub release archives are also available. The Team/inheritance guard requires 0.10.2 or newer.

## Configuration assistant

Click **Configuration assistant** in Settings, or select **Hub 配置助手** when starting a new conversation. Ask it to design roles, choose existing models and preview configuration changes before saving. It shares the settings namespace and rejects stale revisions. See [assistant and role setup](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/configuration-assistant.md).

## Minimal configuration

The settings form and profile patch edit the same configuration. The provider/model below must already be available in your DSH:

```yaml
- id: subagent-hub
  config:
    maxConcurrent: 4
    manageOfficialSettings: true
    routes:
      - id: flash
        provider: deepseek-official
        model: deepseek-flash
        tags: [fast, cheap]
    agents:
      - id: reviewer
        description: Reviews changes and reports concrete findings
        instructions: Read the diff, report actionable findings, and do not edit files.
        routes: [flash]
```

Try: **“Use reviewer to review the current changes. Report concrete findings without editing files.”**

The main agent selects a role based on the task and catalog. When the official tool exposes the parameter, `agent_preset: hub-agent-reviewer` selects this role. The route guard checks the delegation before dispatch.

## Design intent: an expensive orchestrator, cheap workers

The point of this plugin is not to run more agents. It is to **spend the expensive model only where it cannot be replaced**. Most of the cost usually comes from the main agent reading files one by one and retrying; hand that work to cheap or free routes and keep the expensive model for understanding the request, splitting the work, reviewing the output, and integrating it.

```
Main agent (expensive, e.g. Claude Opus 5.5)
understand → split → delegate → review → integrate → deliver
                        │
        ┌───────────────┴───────────────┐
        ↓                               ↓
Worker A (free route)             Worker B (free route)
reads code / small edits          runs tests / gathers evidence
```

Three settings make this work:

1. **Tag the cheap routes.** Mark free or low-cost models `tags: [free, fast]` and state their purpose in `note`. This catalog is injected into the main agent's system prompt, which is how it picks a model.
2. **Confine roles to cheap routes.** List only cheap routes in a named agent's `routes`. An out-of-range model is refused before dispatch, which saves money and stops a child from quietly using the expensive model.
3. **Enable managed official settings, and configure at least one route.** With `manageOfficialSettings: true` plus a non-empty `routes` list, the plugin synchronizes `allowedAgentPresets` and the model allowlist into the official configuration. Whether the official `subagent` tool exposes `provider`/`model` depends on the preset fields the installed DSH ships (`modelSelection`/`modelDiscovery`; `modelSelectionSettings` on older versions); the plugin never invents them. Without managed settings or a manually maintained allowlist, or when the native independent tool exposes no model parameters, `subagent` follows its native inheritance rules. The Hub Team entry separately checks public capabilities and the current session allowlist.

```yaml
- id: subagent-hub
  config:
    maxConcurrent: 4
    manageOfficialSettings: true
    routes:
      - id: cheap            # what children use
        provider: your-gateway
        model: free-model
        tags: [free, fast]
        note: Routine implementation, tests and evidence gathering
      - id: strong           # kept for the main session
        provider: your-gateway
        model: expensive-model
        tags: [reasoning]
    agents:
      - id: worker
        description: Implements a scoped change, runs the related tests, and reports the result
        instructions: Change only the files in scope, run the relevant tests, and report the changes, commands and evidence.
        routes: [cheap]
```

Then simply tell the main agent:

> Handle the plan and the final review yourself; give the implementation and tests to hub-agent-worker.

`maxConcurrent` caps how many children run at once, which is the concurrency gate on what this pattern can spend; the official global parallel capacity still applies.

**Choose the tool for the runtime.** Use native `subagent` / `subagent_fork` on 0.2.2-rc.2. On 0.2.2-rc.1 and 0.3.0-rc.2, use `hub_spawn_teammate` with an explicit Hub `route` and optional `role` for cross-model Team members (enable Team mode first on 0.3.0-rc.2).

What this saves is **expensive-model tokens**, not total cost, and it does not fit every task:

- Tags are your own vocabulary. The plugin verifies no price, estimates no cost, and implements no automatic fallback.
- Children still spend their own tokens and tool calls, and dispatch itself costs something; small tasks are not worth splitting.
- A child has its own context, so the task description must carry enough information; extra clarification rounds cost more than they save.
- Keep deep reasoning, architecture decisions, and the final review with the expensive model. Delegating them to a weaker model usually trades the saving back as rework.

## Behavior to keep in mind

- **rc.2 named and nested delegation.** `name` identifies a member; `agent_preset` selects a role. The standard fork schema inherits its model and role composition. Role presets retain existing base delegation rows without adding permissions, allowlists, or depth. The native default `maxDepth=1` rejects grandchildren; nested roles require sufficient host depth (for example 3) and valid `allowedAgentPresets` authorization in the base preset.
- **rc.2 effort.** Explicit `provider`/`model` without effort uses the model default, even on the parent route. Hub route defaults require an explicit effort; when inherited effort differs, retry with provider, model and `reasoning_effort` together. Explicit overrides are allowed.

- **rc.1 Team context selects history.** Both Hub `fresh` and `fork` creations accept an explicit route; native `spawn_teammate` still inherits the Lead. Hub roles apply instructions and route limits, not a different base preset or tool composition. Native roster labels can retain the inherited creation model; inspect member request records for the actual model. See [Team model routing](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/team-model-routing.md).
- **0.3.0-rc.2 Team requires Team mode.** `hub_spawn_teammate` appears after the root enables Team mode; members are created through public `startActivation`, accept an explicit route for `fresh` or `fork`, and keep Hub model pinning and cold recovery. Plain native Team members get no Hub binding.
- **Global routes also guard inheritance.** A nonempty `routes` list bounds all three creation tools; out-of-list or unconfirmed models are refused. An empty list retains native inheritance. Existing members and later request rewrites are outside this creation check.
- **Tags guide decisions.** Tags such as `fast`, `reasoning`, or `free` are maintained by you. Use a role's `routes` for a hard route boundary. Tags do not verify pricing or implement automatic fallback.
- **The guard runs before dispatch.** Model rewrites performed by other plugins during a later child request are outside this guard. Check those plugins when combining route policies.
- **Fork follows official capabilities.** The target fork provider does not support an independent `agent_preset`; named roles use `subagent`.
- **Managed settings are opt-in.** `manageOfficialSettings` defaults to `false`. Enabling it synchronizes official allowlists. Disabling it stops syncing and retains settings already written.
- **rc.1 managed-write upgrade protection.** The Hub owns only `allowedAgentPresets` on the spawn delegation row (`@deepseek-ai/dsh-tool-subagent` with `provider: spawn`) inside an official preset. Each successful write records a Hub-owned baseline in `cordis.patch.yml.subagent-hub-baseline.json`, and the first write of a run copies the profile patch to `cordis.patch.yml.backup-<timestamp>-subagent-hub` first. After a DSH upgrade, only a preset the Hub wrote and the user has not edited is re-derived wholesale from the new shipped preset; a user-edited preset gets additive repairs only and is marked foreign, so it is never rebased again. A frozen snapshot written by an older version self-heals on the next sync. The primary repair signal is the authoritative preset activation diagnostic (`agentPresets.list()` `broken`): only rows in a line ending exactly `: never started` are removed, and only when the current shipped preset does not declare them; `waiting for` pending rows and base-declared rows are never deleted. Package resolution is a conservative secondary signal: only the running installation's own resolution anchor may decide, a development symlink or profile-local copy can only make the answer ambiguous, and a row neither signal can judge is reported in the log, never deleted. The spawn row is then restored to the current shipped config plus `allowedAgentPresets`, and every other row is left untouched.
- **Existing conversations keep their tool schema.** Saved configuration is live; use a new conversation for newly added roles or tool parameters. Plugin code upgrades require a DSH restart.
- **Desktop model badges need 0.10.3 or newer.** This fixes the required native list-slot registration field. A component demo is distinct from a reload of the current Desktop window; see the [mounting fix record](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/model-badge-acceptance.md).
- **The model badge shows request history.** `lastUsed` identifies the latest request; a different `next` selection is shown separately. A ready empty history says “No request yet”; unavailable data says “Unconfirmed.” A request record does not establish success or billing, and forked history may include inherited requests.
- **The summary names the model; the details keep the ids.** The header summary shows the catalog display name the configuration page uses (for example `Qwen3.8-Flash · Qoder CN`), and falls back to `provider · id tail` when the catalog does not list the route. The expanded details, and a planned route in the agent overview, always keep the exact provider and model id as evidence.

## Development (repository checkout)

```bash
npm ci
npm run test:unit       # no model account required
npm run docs:check      # local documentation links, assets, and metadata
bash test.sh           # real DSH integration in a temporary DSH_HOME
npm run pack:check     # inspect the distributable archive
```

Development verification passed **316 unit tests**, 26 Settings and 18 overview browser component checks. Earlier isolated-SDK verification included 43+7 rc.2 and 97 rc.1 assertions and both SDK slot checks; the 0.3.0-rc.2 default e2e (31 assertions), Team routing (44 initial + 17 recovery assertions) and native slot check pass, with model streams intercepted. The final release archive SDK gate is checked separately. The 19 real Qoder checks are historical 0.13.0 evidence. Browser checks used actual component fixtures; they do not establish acceptance of the user GUI or mobile layout. See [rc.2 compatibility and verification](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/compatibility-rc2.md).

Issues and PRs are welcome. Read [CONTRIBUTING](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/CONTRIBUTING.md), the [design notes](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/design.md), and the [release guide](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/docs/releasing.md). The previous v0.3.0 architecture remains available at its tag.

[MIT License](https://github.com/ccsert/dsh-subagent-hub/blob/v0.14.0/LICENSE) · Maintained by [ccsert](https://github.com/ccsert)
