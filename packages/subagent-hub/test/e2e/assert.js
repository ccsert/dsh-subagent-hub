// Assertions over the e2e driver report; exits non-zero on the first failure.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const report = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const results = []
const check = (name, fn) => {
  try {
    fn()
    results.push(`ok   ${name}`)
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`)
  }
}
const { checks } = report

check('Hub rejection history replays actual guard results through native projections', () => {
  assert.equal(report.dispatchHistory.total, 1)
  assert.equal(report.dispatchHistory.records[0].tool, 'subagent')
  assert.equal(report.dispatchHistory.records[0].reason, checks.outOfRoute.message)
})
check('no fatal error', () => assert.equal(report.fatal, undefined))
check('named agents registered as stable official presets', () => {
  assert.deepEqual(report.hub.registered, ['hub-agent-reviewer'])
  assert.ok(report.presets.includes('hub-agent-reviewer'))
  assert.equal(report.presetDescription, 'Reviews a diff and reports findings')
})
check('manageOfficialSettings writes the official allowlists', () => {
  assert.equal(report.official.enabled, true)
  assert.equal(report.official.modelSettings, 'written')
  assert.ok(report.official.presets.includes('preset-standard'), report.official.presets.join(','))
  assert.deepEqual(report.official.presetIds, ['hub-agent-reviewer'])
  assert.deepEqual(report.official.models, [
    { provider: 'deepseek-official', model: 'deepseek-flash' },
    { provider: 'deepseek-official', model: 'deepseek-v4-pro' },
  ])
})
check('route table mirrors the Host subagent-model-selection setting', () => {
  assert.deepEqual(report.modelSelection, {
    enabled: true,
    allowedModels: [
      { provider: 'deepseek-official', model: 'deepseek-flash' },
      { provider: 'deepseek-official', model: 'deepseek-v4-pro' },
    ],
  })
})
check('the official spawn row exposes the allowlist; the fork row is untouched', () => {
  const spawn = report.standardRows.find(row => row.provider === 'spawn')
  const fork = report.standardRows.find(row => row.provider === 'fork')
  assert.deepEqual(spawn.allow, ['hub-agent-reviewer'])
  // Older SDKs put this switch on the spawn row. Newer executor-based SDKs read the
  // globally verified model-selection settings instead and omit the old row field.
  assert.ok(spawn.models === undefined || spawn.models === true)
  assert.equal(fork.allow, undefined)
  assert.equal(fork.models, undefined)
})
check('the main agent sees provider/model/agent_preset on the official subagent tool', () => {
  for (const name of ['agent_preset', 'provider', 'model', 'reasoning_effort']) {
    assert.ok(report.subagentSchema.parameters.includes(name), `${name} missing from ${report.subagentSchema.parameters.join(',')}`)
  }
  assert.deepEqual(report.subagentSchema.presetEnum, ['hub-agent-reviewer'])
})
check('the prompt section lists named agents, capability tags, routes, and model tags', () => {
  const text = report.rootSection ?? ''
  for (const needle of [
    '## Choosing a subagent',
    '`hub-agent-reviewer`',
    'Reviews a diff and reports findings',
    'tags: fast',
    'routes: flash)',
    '`provider="deepseek-official" model="deepseek-flash"` — tags: fast, cheap',
    '`provider="deepseek-official" model="deepseek-v4-pro"` — tags: reasoning',
    'Pass `agent_preset` to choose a named agent',
    'must be one of that agent\'s routes',
  ]) assert.ok(text.includes(needle), `missing ${needle}`)
})
check('the Session captured allowlist is readable in the real runtime and matches the configuration', () => {
  const policy = report.sessionPolicy
  assert.ok(policy !== undefined, 'the driver must expose the session layers')
  assert.equal(policy.notice, '', 'an in-sync Session adds no prompt text')
  const configured = report.modelSelection?.allowedModels ?? []
  if (report.capabilities?.sessionAllowlist === false) {
    // 0.3.0-rc.2 reads the live allowlist on every call; there is no Session-captured copy.
    assert.deepEqual(policy.captured, [], 'the runtime no longer records an allowlist into the Session')
    return
  }
  assert.ok(Array.isArray(policy.captured) && policy.captured.length > 0,
    'the native subagent tool records the allowlist into the Session; the Hub reads that projection')
  assert.equal(policy.inSync, true, 'a fresh Session captures exactly the configured routes')
  assert.deepEqual(policy.captured.map(route => `${route.provider}/${route.model}`),
    configured.map(route => `${route.provider}/${route.model}`))
})
check('the actual prompt uses a captured policy on legacy DSH and live policy on modern DSH', () => {
  const routePrompt = checks.routePrompt
  assert.equal(routePrompt.livePolicy, report.capabilities?.sessionAllowlist === false)
  assert.equal(routePrompt.advertised, routePrompt.livePolicy)
  if (!routePrompt.livePolicy) {
    assert.equal(routePrompt.refused.isError, true)
    assert.match(routePrompt.refused.message, /Session model allowlist/)
  }
})
check('an out-of-route provider/model is rejected by the guard with a reason', () => {
  assert.equal(checks.outOfRoute.isError, true)
  assert.match(checks.outOfRoute.message, /^subagent-hub:/)
  assert.match(checks.outOfRoute.message, /named agent "reviewer" is limited to routes provider="deepseek-official" model="deepseek-flash"/)
  assert.match(checks.outOfRoute.message, /requested provider="deepseek-official" model="deepseek-v4-pro" is not allowed/)
  assert.match(checks.outOfRoute.message, /route ids: flash/)
})
check('a named agent selected through agent_preset runs its preset with the persona instructions', () => {
  assert.equal(checks.namedAllowed.isError, false)
  assert.equal(checks.namedAllowed.preset, 'hub-agent-reviewer')
  assert.ok(checks.namedAllowed.prompt.includes('HUB-REVIEWER-MARKER'), 'persona instructions missing')
  assert.equal(checks.namedAllowed.request, 'deepseek-official/deepseek-flash')
})
check('a named agent without provider/model inherits the allowed parent route', () => {
  assert.equal(checks.namedInherited.isError, false)
  assert.equal(checks.namedInherited.preset, 'hub-agent-reviewer')
  assert.equal(checks.namedInherited.request, `${report.parentModel.provider}/${report.parentModel.model}`)
})
check('a generic child is not route-confined by the named-agent guard', () => {
  assert.equal(checks.generic.isError, false)
  assert.equal(checks.generic.request, 'deepseek-official/deepseek-v4-pro')
})
check('the profile patch keeps the writes as ordinary profile overrides', () => {
  for (const needle of ['- id: preset-standard', 'allowedAgentPresets', 'subagent-model-selection-settings', 'hub-agent-reviewer']) {
    assert.ok(report.profilePatch.includes(needle), `profile patch missing ${needle}`)
  }
})

check('model badge: a named child displays its actual persisted request route', () => {
  assert.equal(checks.namedAllowed.modelBadge?.kind, 'recorded')
  assert.equal(checks.namedAllowed.modelBadge?.last.provider, 'deepseek-official')
  assert.equal(checks.namedAllowed.modelBadge?.last.model, 'deepseek-flash')
})
check('model badge: a child override displays pro rather than the parent flash route', () => {
  assert.equal(checks.generic.modelBadge?.kind, 'recorded')
  assert.equal(checks.generic.modelBadge?.last.model, 'deepseek-v4-pro')
  assert.notEqual(checks.generic.modelBadge?.last.model, report.parentModel.model)
})
check('model badge: a child with creation options but no request is still waiting', () => {
  assert.equal(report.modelBadge?.dormant.kind, 'waiting')
  assert.equal(report.modelBadge?.dormant.last, undefined)
})
check('model badge: the main session remains hidden', () => {
  assert.equal(report.modelBadge?.main.kind, 'hidden')
})

// ── Plugins-page configuration form and live editing ─────────────────────────────────────────
check('bundle: the client module is scanned and served from lib/client.js', () => {
  assert.equal(report.client.inGraph, true)
  assert.match(report.client.clientPath ?? '', /lib\/client\.js$/)
})
check('concurrency: a second delegation is refused while one child is still running', () => {
  const concurrency = report.checks.concurrency
  assert.ok(concurrency !== undefined, 'concurrency stage did not run')
  assert.equal(concurrency.held.isError, false, 'the held child should start')
  assert.equal(concurrency.blocked.isError, true)
  assert.match(concurrency.blocked.message, /^subagent-hub:/)
  assert.match(concurrency.blocked.message, /子 agent 正在运行（上限 1）/)
})
check('concurrency: an idle resident releases its slot and a woken turn occupies it again', () => {
  assert.equal(checks.concurrency?.afterSettle, 0)
  const wake = checks.concurrency?.wake
  // One-shot-only SDKs cannot wake a terminal child; the runtime driver probes the
  // authoritative catalog mode before exercising continuable message delivery.
  if (wake === undefined) return
  assert.equal(wake.running, true)
  assert.equal(wake.counted, 1)
  assert.equal(wake.blocked.isError, true)
  assert.match(wake.blocked.message, /上限 1/)
  assert.equal(wake.afterSettle, 0)
})

check('settings: saved official configuration can leave the syncing state', () => {
  assert.equal(report.syncObservation?.presetNamespace, 'unavailable')
  assert.equal(report.syncObservation?.modelNamespace, 'ready')
  assert.equal(report.syncObservation?.canFinish, true, JSON.stringify(report.syncObservation))
})
check('settings: live-save feedback completes through the public role roster', () => {
  assert.equal(report.checks.live?.sync?.canFinish, true, JSON.stringify(report.checks.live?.sync))
})
check('settings: the row exposes a writable form for routes, agents, and the official switch', () => {
  assert.ok(report.settings !== undefined, 'no subagent-hub settings descriptor')
  assert.equal(report.settings.writable, true)
  assert.equal(report.settings.routes, 2)
  assert.deepEqual(report.settings.agents, ['reviewer'])
  assert.equal(report.settings.manageOfficialSettings, true)
})
check('settings: a live edit re-registers presets and re-syncs the official allowlists', () => {
  const live = report.checks.live
  assert.ok(live !== undefined, 'live edit stage did not run')
  assert.deepEqual(live.presets.sort(), ['hub-agent-reviewer', 'hub-agent-scribe'])
  assert.deepEqual(live.allow, ['hub-agent-reviewer', 'hub-agent-scribe'])
  assert.equal(live.official.enabled, true)
  assert.ok(live.official.presets.includes('preset-standard'), live.official.presets.join(','))
  assert.deepEqual(live.schemaEnum, ['hub-agent-reviewer', 'hub-agent-scribe'])
  assert.equal(live.sectionHasScribe, true)
})
check('settings: an agent added live is usable through agent_preset with its instructions', () => {
  assert.equal(report.checks.live.scribe.isError, false)
  assert.equal(report.checks.live.scribe.preset, 'hub-agent-scribe')
  assert.ok(report.checks.live.scribe.prompt.includes('HUB-SCRIBE-MARKER'))
})

check('the native Hub configuration mode is registered without changing the Lead model', () => {
  assert.equal(report.configuration.registered, true)
  assert.equal(report.configuration.model.provider, report.parentModel.provider)
  assert.equal(report.configuration.model.model, report.parentModel.model)
  assert.ok(report.configuration.read.catalogGroups > 0)
})
check('configuration tools are scoped to their mode and have no shell or generic file writer', () => {
  assert.ok(report.configuration.schema.includes('hub_configuration_read'))
  assert.ok(report.configuration.schema.includes('hub_configuration_update'))
  assert.ok(!report.configuration.schema.some(name => /bash|write_file|subagent/.test(name)))
  assert.ok(!report.configuration.standardTools.includes('hub_configuration_update'))
})
check('role design previews leave the persistent Hub configuration unchanged', () => {
  assert.equal(report.configuration.preview.saved, false)
  assert.equal(report.configuration.previewUnchanged, true)
})
check('mode saves register a named role with its readable name', () => {
  assert.equal(report.configuration.saved.saved, true)
  assert.deepEqual(report.configuration.registeredRole, { id: 'hub-agent-configured-builder', name: '功能开发' })
})
check('stale assistant edits are refused and the test restores the previous role list', () => {
  assert.equal(report.configuration.stale.isError, true)
  assert.match(report.configuration.stale.reason, /SETTINGS_CONFLICT/)
  assert.equal(report.configuration.restored, true)
})

console.log(results.join('\n'))
if (results.some(line => line.startsWith('FAIL'))) process.exit(1)
