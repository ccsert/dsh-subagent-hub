import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildCatalog } from '../lib/catalog.js'
import { promptSection } from '../lib/prompt.js'

const catalog = buildCatalog({
  routes: [
    { id: 'flash', provider: 'deepseek-official', model: 'deepseek-flash', tags: ['fast', 'cheap'], note: 'DeepSeek Flash' },
    { id: 'pro', provider: 'deepseek-official', model: 'deepseek-v4-pro', tags: ['reasoning'] },
  ],
  agents: [
    { id: 'reviewer', description: 'Reviews a diff and reports findings', routes: ['pro'], needs: ['reasoning'] },
    { id: 'generalist', description: 'Handles any task' },
  ],
})
const both = { agentPreset: true, model: true }

test('the section says which named agent and which model serve which purpose', () => {
  const text = promptSection({ catalog, params: both })
  assert.match(text, /## Choosing a subagent/)
  assert.match(text, /`hub-agent-reviewer` — Reviews a diff and reports findings/)
  assert.match(text, /tags: reasoning/)
  assert.match(text, /routes: pro\)/)
  assert.match(text, /`hub-agent-generalist` — Handles any task/)
  assert.match(text, /`provider="deepseek-official" model="deepseek-flash"` — tags: fast, cheap; DeepSeek Flash/)
  assert.match(text, /`provider="deepseek-official" model="deepseek-v4-pro"` — tags: reasoning/)
  assert.match(text, /Capability tags: `cheap`, `fast`, `reasoning`\./)
  assert.match(text, /Pass `agent_preset` to choose a named agent/)
  assert.match(text, /must be one of that agent's routes/)
})

test('guidance adapts to the parameters the official tool actually exposes', () => {
  assert.match(promptSection({ catalog, params: { agentPreset: true, model: false } }), /does not expose child `provider`\/`model`/)
  assert.match(promptSection({ catalog, params: { agentPreset: false, model: true } }), /No named-agent parameter is exposed/)
  assert.match(promptSection({ catalog, params: { agentPreset: false, model: false } }), /set `manageOfficialSettings: true`/)
})

test('native named tools distinguish identity, roles and inherited fork composition', () => {
  const text = promptSection({ catalog, params: { ...both, independent: [
    { name: 'subagent', agentPreset: true, model: true, nameInput: true, effort: true },
    { name: 'subagent_fork', agentPreset: false, model: true, nameInput: true, effort: true },
  ] } })
  assert.match(text, /name never assigns a Hub role/)
  assert.match(text, /send_message/)
  assert.match(text, /paths shown by `list_agents`/)
  assert.match(text, /inactive agent is not evidence of task completion/)
  assert.match(text, /host maxDepth and authorization limits/)
  assert.match(text, /subagent_fork.*does not select a separate role preset/)
  assert.doesNotMatch(text, /spawn_teammate|hub_spawn_teammate|Team capacity/)
})
test('native effort guidance includes valid route-paired retries', () => {
  const text = promptSection({ catalog: buildCatalog({ routes: [{ id: 'pro', provider: 'p', model: 'm', reasoningEffort: 'high' }] }),
    params: { model: true, independent: [{ name: 'subagent', nameInput: true, model: true, effort: true }] } })
  assert.match(text, /explicit `provider`\/`model` selection without effort uses the model default/)
  assert.match(text, /reasoning_effort` requires both `provider` and `model`/)
  assert.match(text, /pass all three together/)
  assert.doesNotMatch(text, /spawn_teammate/)
})

test('an empty catalog produces no section', () => {
  assert.equal(promptSection({ catalog: buildCatalog({ routes: [], agents: [] }), params: both }), '')
  assert.equal(promptSection({ catalog: buildCatalog({ routes: [], agents: [] }), params: { agentPreset: false, model: false } }), '')
})

test('configuration problems are disclosed to the model instead of vanishing', () => {
  const broken = buildCatalog({
    routes: [{ id: 'flash', provider: 'p', model: 'flash' }],
    agents: [{ id: 'ghost', description: 'Broken', routes: ['nope'] }],
  })
  assert.match(promptSection({ catalog: broken, params: both }), /Ignored configuration problems: agent "ghost" names unknown route: nope/)
})

test('without a role selector the prompt keeps names but not full descriptions or route details', () => {
  const text = promptSection({ catalog, params: { agentPreset: false, model: true } })
  assert.match(text, /2 configured named agents.*hub-agent-reviewer.*hub-agent-generalist/)
  assert.match(text, /cannot select a Hub role/)
  assert.doesNotMatch(text, /Reviews a diff|Handles any task|Named agents:/)
  assert.match(text, /Hub route ID "pro"/)
})

test('the native Team role selector keeps details even without an independent tool', () => {
  const text = promptSection({ catalog, params: { independent: [], team: { model: false, agentPreset: true } } })
  assert.match(text, /Named agents:/)
  assert.match(text, /hub-agent-reviewer.*Reviews a diff/)
  assert.doesNotMatch(text, /Hub Team role ID/)
})

test('mixed Hub Team and native routes describe where each route can actually be selected', () => {
  const text = promptSection({ catalog, nativeRoutes: [catalog.routes.get('flash')], params: {
    ...both, independent: [{ name: 'subagent', agentPreset: true, model: true } ],
    team: { hubRouting: true, nativeTool: false },
  } })
  assert.match(text, /Hub Team role ID: "reviewer"/)
  assert.match(text, /Hub route ID "pro".*Hub Team only/)
  assert.doesNotMatch(text, /Hub route ID "flash".*Hub Team only/)
})
