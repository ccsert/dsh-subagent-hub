// Model-facing catalog section: which named agent to use for what, and which model carries
// which capability tags, including the optional plugin-owned native Team routing entry.

import { includesPair } from './policy.js'
import { knownTags, routeLabel } from './router.js'

/**
 * @typedef {import('./router.js').Route} Route
 * @typedef {import('./guard.js').GuardAgent & { description: string, needs?: string[] }} PromptAgent
 * @typedef {{ routes: Map<string, Route>, agents: PromptAgent[], tags: string[], problems: string[] }} PromptCatalog
 * @typedef {{ name: string, agentPreset: boolean, model: boolean, nameInput?: boolean, effort?: boolean }} DelegationInputs
 * @typedef {{ agentPreset: boolean, model: boolean, listModels?: boolean, independent?: DelegationInputs[], team?: { model?: boolean, agentPreset?: boolean, effort?: boolean, hubRouting?: boolean, nativeTool?: boolean } }} PromptParameters
 */

/**
 * Compose the section text. Parameters that the official tool does not expose in this
 * composition are described as informational instead of inviting a failing call.
 * Captured policy limits both paths. A live native policy only limits explicit
 * native selection; Hub Team selects through its own route guard.
 * @param {{ catalog: PromptCatalog, params: PromptParameters, limit?: number, limitTools?: string[],
 *   sessionRoutes?: Array<{provider: string, model: string}>, nativeRoutes?: Array<{provider: string, model: string}> }} input
 * @returns {string} section markdown, or '' when there is nothing to say.
 */
export function promptSection({ catalog, params, limit = 0, limitTools = ['subagent', 'subagent_fork'], sessionRoutes, nativeRoutes }) {
  const { agents, routes, problems } = catalog
  if (agents.length === 0 && routes.size === 0) return ''
  const lines = ['## Choosing a subagent']
  const namedTools = (params.independent ?? []).filter(tool => tool.nameInput)
  const nativeNamed = namedTools.length > 0
  const hubTeam = params.team?.hubRouting === true
  const nativePreset = params.agentPreset || (params.independent ?? []).some(tool => tool.agentPreset) || params.team?.agentPreset === true
  const nativeModel = params.model || (params.independent ?? []).some(tool => tool.model) || params.team?.model === true
  const visibleRoutes = new Map()
  const hubOnly = new Set()
  for (const [id, route] of routes) {
    if (sessionRoutes !== undefined && !includesPair(sessionRoutes, route.provider, route.model)) continue
    const nativeAllows = nativeRoutes === undefined || includesPair(nativeRoutes, route.provider, route.model)
    if (!nativeAllows && !hubTeam) continue
    visibleRoutes.set(id, route)
    if (hubTeam && nativeModel && !nativeAllows) hubOnly.add(id)
  }
  const tags = knownTags(visibleRoutes)
  if (params.team !== undefined && params.independent?.length === 0) {
    lines.push(params.team.hubRouting
      ? 'This session exposes native Agent Teams and the Hub explicit-route creation entry. Use `hub_spawn_teammate` for an independently selected member model.'
      : params.team.agentPreset
      ? 'This session exposes Agent Teams without an independent subagent creation tool. Choose a named role with `spawn_teammate.agent_preset`; the teammate name is its identity, not its role preset.'
      : 'This session exposes Agent Teams without an independent subagent creation tool. The named-agent catalog is informational here; use only the inputs present on the visible tool.')
  } else {
    lines.push(guidance(params))
  }
  if (nativeNamed) {
    lines.push(`Use the native ${namedTools.map(tool => `\`${tool.name}\``).join(' or ')} creation tool. Its \`name\` is the child's identity for messages and task ownership; a name never assigns a Hub role. Choose a role only with \`agent_preset\` on a tool whose schema exposes it.`)
    lines.push('Native subagents can continue through `send_message`; use the returned name and the paths shown by `list_agents` for nested agents. An inactive agent is not evidence of task completion. Nested delegation keeps the base preset\'s tools and restrictions and remains subject to the host maxDepth and authorization limits.')
    if (namedTools.some(tool => tool.name === 'subagent_fork' && !tool.agentPreset)) lines.push('`subagent_fork` inherits the completed conversation and its tool composition; its schema does not select a separate role preset. Use `subagent` with `agent_preset` when an independent role composition is required.')
  }
  if (params.team !== undefined) {
    if (params.team.hubRouting) {
      lines.push('For a durable Team member on a chosen Hub model, call `hub_spawn_teammate` with `name`, `description`, `prompt`, and `route` (the exact Hub route ID listed below). `context=fresh` starts without Lead history; `context=fork` copies completed history; both use the selected route. The Lead keeps its own model.')
      lines.push('Optionally pass `role` as an exact Hub role ID to apply its instruction snapshot and route limits. A member name never implies a role. This entry keeps the native inherited tool composition; roles with a custom basePreset are unsupported. Do not claim it applied a separate Agent Preset.')
      lines.push('Use the returned `target` with native send_message and shared task ownership. Initial-message acceptance is not task completion. The member model is pinned and restored from persisted selection; later configuration changes do not silently retarget existing members.')
      if (params.team.nativeTool !== false) lines.push('The native roster may display the model from inherited creation options rather than later durable model selections. The Hub creation result reports the selected route; actual request records in the Hub overview are the evidence of the model used. Do not infer an actual request from the native roster model label alone.')
    }
    // 0.3+ reuses native subagent/subagent_fork for Team work; only the legacy 0.2.2 host has spawn_teammate.
    if (params.team.nativeTool !== false) {
      if (params.team.model) {
        lines.push('`spawn_teammate` exposes model selection in this composition; choose provider and model from the configured child routes.')
      } else {
        lines.push(params.team.agentPreset
          ? '`spawn_teammate` has no `provider` or `model` input in this runtime. Both `context=fresh` and `context=fork` inherit the Lead model; context selects history, not a different model. The Hub rejects a teammate whose inherited model is outside the configured child routes.'
          : '`spawn_teammate` has no `provider`, `model`, or `agent_preset` input in this runtime. Both `context=fresh` and `context=fork` inherit the Lead model; context selects history, not a different model. The Hub rejects a teammate whose inherited model is outside the configured child routes.')
        const alternatives = (params.independent ?? []).filter(tool => tool.model).map(tool => `\`${tool.name}\``)
        if (alternatives.length > 0) lines.push(`For an explicit child model requirement, use ${alternatives.join(' or ')} with the provider/model inputs its schema exposes.`)
        else if (!params.team.hubRouting) lines.push('No visible independent delegation tool exposes model selection. If the inherited model cannot satisfy the requested model requirement, explain this limitation before delegating; do not start a different model and apologize afterwards.')
      }
      if (params.team.agentPreset) lines.push('With `context=fresh`, pass `agent_preset` to choose a Hub role for the teammate, and `name` only for its durable Team identity. `context=fork` keeps the inherited composition and cannot select an independent preset. A role\'s route limits apply before the member starts.')
      else if (agents.length > 0 && params.team.model) lines.push('This Team tool has no `agent_preset` input. The named-role catalog is informational for Team creation; do not infer a role from a teammate name.')
    }
  }
  if (agents.length > 0 && !nativePreset && !hubTeam) {
    const names = agents.map(agent => agent.name && agent.name !== agent.id
      ? `\`${agent.presetId}\` (${agent.name})` : `\`${agent.presetId}\``)
    lines.push('', `${agents.length} configured named agents: ${names.join(', ')}. Current tools cannot select a Hub role. If the user names one, explain this limitation; the Hub settings show full role details.`)
  } else if (agents.length > 0) {
    lines.push('', 'Named agents:')
    for (const agent of agents) {
      const details = []
      const needs = [...new Set([...(agent.needs ?? []), ...declaredTags(routes, agent.routes)])]
      if (needs.length > 0) details.push(`tags: ${needs.join(', ')}`)
      details.push(`routes: ${describeRouteRefs(routes, visibleRoutes, agent.routes)}`)
      const teamRole = !hubTeam ? '' : agent.basePreset && agent.basePreset !== 'standard'
        ? '; not selectable through Hub Team (custom basePreset)'
        : `; Hub Team role ID: ${JSON.stringify(agent.id)}`
      lines.push(`- \`${agent.presetId}\` — ${agent.description} (${details.join('; ')}${teamRole}).`)
    }
  }
  if (routes.size > 0 && visibleRoutes.size === 0) {
    lines.push('', 'No configured Hub route is available under the current child model policy. Do not retry a refused route.')
  }
  if (visibleRoutes.size > 0) {
    lines.push('', nativeModel || hubTeam ? 'Models:' : 'Models (reference only; current tools do not expose model selection):')
    for (const route of visibleRoutes.values()) {
      const tagsPart = route.tags.length > 0 ? ` — tags: ${route.tags.join(', ')}` : ''
      const notePart = route.note === undefined ? '' : `; ${route.note}`
      const effortPart = route.reasoningEffort === undefined ? '' : `; default reasoning_effort: ${JSON.stringify(route.reasoningEffort)}`
      const scope = hubOnly.has(route.id) ? ' (Hub Team only)' : ''
      lines.push(`- Hub route ID ${JSON.stringify(route.id)}: \`${routeLabel(route)}\`${tagsPart}${effortPart}${notePart}${scope}`)
    }
    if ([...visibleRoutes.values()].some(route => route.reasoningEffort !== undefined)) {
      const scope = params.team?.effort
        ? 'The same route default applies to `spawn_teammate`, whose schema exposes `reasoning_effort`; pass it explicitly. Workflow has no such guidance.'
        : params.team?.hubRouting && params.team.nativeTool === false
        ? 'The same route default applies to `hub_spawn_teammate`, whose schema exposes `reasoning_effort`; pass it explicitly. Workflow has no such guidance.'
        : nativeNamed ? 'This route effort guidance does not apply to `workflow`.'
        : 'This route effort guidance does not apply to `spawn_teammate` or `workflow`.'
      if (nativeNamed) lines.push('On this native named-subagent host, explicit `provider`/`model` selection without effort uses the model default, even for the parent route. `reasoning_effort` requires both `provider` and `model`; when correcting inherited effort, pass all three together.')
      lines.push(`When dispatching via \`subagent\` or \`subagent_fork\` whose schema exposes \`reasoning_effort\`, explicitly pass the route default in \`reasoning_effort\` unless the task clearly needs a different effort. Explicit values take precedence. ${scope}`)
    }
    if (tags.length > 0) lines.push(`Capability tags: ${tags.map(tag => `\`${tag}\``).join(', ')}.`)
    const creationTools = nativeNamed
      ? (params.independent ?? []).map(tool => `\`${tool.name}\``).join(', ')
      : '`subagent`, `subagent_fork`, and `spawn_teammate`'
    lines.push(`The configured child route list applies to ${creationTools}, including inherited models. If the parent model is not listed, use a tool that actually exposes provider/model to select an allowed child route.`
      + (params.team?.hubRouting ? ' `hub_spawn_teammate` instead validates its explicit Hub route before creation and checks that assignment before every member step.' : ''))
    const restricted = (nativePreset || hubTeam) && agents.some(agent => (agent.routes?.length ?? 0) > 0)
    if (restricted) lines.push('When a named agent lists routes, the child `provider`/`model` must be one of that agent\'s routes; any other route is rejected before the child starts.')
  }
  if (routes.size > 0 && params.listModels) lines.push('Use `list_subagent_models` to verify native model availability; Hub route limits still apply.')
  if (limit > 0) {
    if (params.team !== undefined) {
      const covered = (params.independent ?? []).filter(tool => limitTools.includes(tool.name)).map(tool => `\`${tool.name}\``)
      if (covered.length > 0) lines.push('', `The Hub per-session concurrency cap is ${limit}, enforced on ${covered.join(', ')}. Team creation follows the native Team capacity setting.`)
      if (params.team.hubRouting) lines.push(`The same Hub running-child cap of ${limit} also applies to \`hub_spawn_teammate\`; the native Team member capacity remains a separate limit.`)
    } else {
      lines.push('', `At most ${limit} child agents may run at the same time in one Session; a delegation beyond that is refused, so wait for one to finish instead of queueing more.`)
    }
  }
  if (problems.length > 0) lines.push('', `Ignored configuration problems: ${problems.join('; ')}`)
  return lines.join('\n')
}

/** One-line instruction keyed to the parameters the official tool currently exposes. */
function guidance({ agentPreset, model }) {
  if (agentPreset && model) {
    return 'Pass `agent_preset` to choose a named agent, and `provider` plus `model` together to choose the child model. Pick the model by capability tags; never invent a model id or a provider id that is not listed here.'
  }
  if (agentPreset) {
    return 'Pass `agent_preset` to choose a named agent. This composition does not expose child `provider`/`model`; children inherit the parent route.'
  }
  if (model) {
    return 'Pass `provider` plus `model` together to choose the child model. No named-agent parameter is exposed in this composition.'
  }
  return 'These official delegation tools expose neither `agent_preset` nor `provider`/`model`. The catalog below is informational; set `manageOfficialSettings: true` on dsh-subagent-hub (or configure the official allowlists yourself) to make it actionable.'
}

/** Tags advertised by the routes an agent is confined to. */
function declaredTags(routes, routeIds) {
  if (routeIds === undefined || routeIds.length === 0) return []
  return [...new Set(routeIds.flatMap(id => routes.get(id)?.tags ?? []))]
}

/** Role rows reference the single route dictionary; never print blocked model IDs as options. */
function describeRouteRefs(routes, visibleRoutes, routeIds) {
  if (routeIds === undefined || routeIds.length === 0) return 'any configured model allowed here'
  return routeIds.map(id => visibleRoutes.has(id) ? id : routes.has(id) ? `${id} (unavailable here)` : `${id} (unknown)`).join(', ')
}
