// Pure route-constraint verdict for the official delegation tool.
// The official tool exposes `agent_preset` from its static `allowedAgentPresets`; this guard
// closes the remaining gap: a named agent that declares `routes` may not run on another model.

import { LAYERS, compareLayers, describePairs, includesPair, routePairs } from './policy.js'
import { routeLabel } from './router.js'

export const GUARD_PREFIX = 'subagent-hub:'

/**
 * @typedef {import('./router.js').Route} Route
 * @typedef {{ id: string, presetId: string, routes?: string[] }} GuardAgent
 * @typedef {{ routes: Map<string, Route>, byPreset: Map<string, GuardAgent> }} GuardCatalog
 * @typedef {{ provider?: unknown, model?: unknown, agent_preset?: unknown }} GuardArguments
 */

/**
 * Effective child route for one call: explicit provider/model, or the host's configured default
 * subagent route (DSH 0.3+/0.4 `subagentModelSelection.defaultRoute()`), or the route the child
 * would inherit from its parent. A half-specified pair is left to the official tool's own pairing error.
 * @param {GuardArguments} args
 * @param {any} parent
 * @param {{ provider?: unknown, model?: unknown } | undefined} [defaultRoute]
 * @returns {{ provider: string, model: string, source: 'requested' | 'default subagent' | 'inherited parent' } | undefined}
 */
export function effectiveRoute(args, parent, defaultRoute) {
  const provider = typeof args.provider === 'string' && args.provider !== '' ? args.provider : undefined
  const model = typeof args.model === 'string' && args.model !== '' ? args.model : undefined
  if (provider !== undefined && model !== undefined) return { provider, model, source: 'requested' }
  if (provider !== undefined || model !== undefined) return undefined
  if (defaultRoute !== undefined && defaultRoute !== null && typeof defaultRoute === 'object'
    && typeof defaultRoute.provider === 'string' && defaultRoute.provider !== ''
    && typeof defaultRoute.model === 'string' && defaultRoute.model !== '') {
    return { provider: defaultRoute.provider, model: defaultRoute.model, source: 'default subagent' }
  }
  const inherited = parentOptions(parent)
  if (inherited === undefined) return undefined
  if (typeof inherited.provider !== 'string' || typeof inherited.model !== 'string') return undefined
  return { provider: inherited.provider, model: inherited.model, source: 'inherited parent' }
}

/** Parent options without requiring the subagent package at module load (forward-compatible). */
function parentOptions(parent) {
  if (parent === undefined) return undefined
  const session = parent.session
  try {
    const fromSession = session?.requestHeader?.()?.config
    if (fromSession !== undefined && typeof fromSession === 'object') return fromSession
  } catch {
    // fall through to creation options
  }
  return parent.options
}

/**
 * Whether one delegation must be refused because the session already runs too many children.
 * `limit` is the plugin's per-session cap; 0 (or less) means unlimited.
 * @param {{ toolName: string, delegationTools: string[], limit: number, running: number }} input
 * @returns {string | undefined} a model-readable rejection reason, or undefined to allow.
 */
export function concurrencyVerdict({ toolName, delegationTools, limit, running }) {
  if (!Number.isFinite(limit) || limit <= 0) return undefined
  if (!delegationTools.includes(toolName)) return undefined
  if (running < limit) return undefined
  return `${GUARD_PREFIX} 这个会话已有 ${running} 个子 agent 正在运行（上限 ${limit}）。等其中一个结束后再派发，或者自己把剩下的工作做完。`
}

export const CREATION_TOOLS = ['subagent', 'subagent_fork', 'spawn_teammate']

/** Route effort is guidance enforced by retry, never by rewriting readonly tool arguments.
 * Any unavailable or malformed input leaves the call to the native tool.
 */
export function routeEffortVerdict(input) {
  try {
    const { toolName, arguments: args = {}, parent, catalog, parameters, explicitRouteEffortDefault = false, defaultRoute } = input
    if (!CREATION_TOOLS.includes(toolName)) return undefined
    if (!Object.hasOwn(parameters?.properties ?? {}, 'reasoning_effort')) return undefined
    const effort = args.reasoning_effort
    if (effort !== undefined && effort !== null && effort !== '') return undefined
    // Unlike the route guard's legacy fallback, any inspection exception here must allow.
    const headerConfig = parent?.session?.requestHeader?.()?.config
    const inherited = headerConfig !== null && typeof headerConfig === 'object' ? headerConfig : parent?.options
    const canSelectModel = modelSelectionAvailable(parameters)
    const route = effectiveRoute(canSelectModel ? args : {}, { options: inherited }, canSelectModel ? defaultRoute : undefined)
    if (route === undefined) return undefined
    const configured = [...catalog.routes.values()].find(item => item.provider === route.provider && item.model === route.model)
    if (typeof configured?.reasoningEffort !== 'string' || configured.reasoningEffort === '') return undefined
    // rc1 preserves compatible effort for explicit same-route calls; rc2/0.3/0.4 clear it.
    // DSH 0.3+/0.4 settings defaultRoute also clears reasoningEffort rather than inheriting parent effort.
    // Pure inheritance can still keep the latest parent effort on all hosts.
    if (route.source !== 'default subagent'
      && (!explicitRouteEffortDefault || route.source === 'inherited parent')
      && inherited?.provider === route.provider && inherited?.model === route.model
      && inherited.reasoningEffort === configured.reasoningEffort) return undefined
    const value = JSON.stringify(configured.reasoningEffort)
    // rc2/0.3/0.4 reject effort-only selection. Include the effective pair when retrying omitted routes.
    if (explicitRouteEffortDefault && !canSelectModel) return undefined
    const retry = explicitRouteEffortDefault && route.source !== 'requested'
      ? `Retry the original call, adding \`provider: ${JSON.stringify(route.provider)}\`, \`model: ${JSON.stringify(route.model)}\`, and \`reasoning_effort: ${value}\` together.`
      : `Retry the original call unchanged, adding only \`reasoning_effort: ${value}\`.`
    return `${GUARD_PREFIX} No child was started. Route ${routeLabel(route)} has configured default reasoning effort ${value}. ${retry} If the task needs a different effort, pass it explicitly; the Hub does not block explicit values.`
  } catch {
    return undefined
  }
}

export function modelSelectionAvailable(parameters) {
  const properties = parameters?.properties ?? {}
  return Object.hasOwn(properties, 'provider') && Object.hasOwn(properties, 'model')
}

/**
 * Check the actual route of every supported creation tool against the configured
 * child allowlist. Tool capabilities decide whether model arguments are effective;
 * extra arguments on a model-less fork/Team tool cannot disguise inheritance.
 *
 * Two lists are consulted, and a rejection names the one that refused. The Session's captured
 * allowlist (`sessionPolicy`) is checked first: the official runtime enforces it after this
 * guard and never refreshes it, so a route outside it cannot start a child even when the live
 * configuration now allows it.
 */
export function creationRouteVerdict({ toolName, arguments: args, parent, catalog, parameters,
  configured = catalog.routes.size > 0, sessionPolicy, defaultRoute }) {
  if (!CREATION_TOOLS.includes(toolName) || !configured) return undefined
  const allowed = [...catalog.routes.values()]
  const configLabels = describePairs(routePairs(allowed))
  if (allowed.length === 0) return `${GUARD_PREFIX} ${toolName} cannot verify its child model: the ${LAYERS.config} has no valid routes. Fix the Hub route configuration before delegating.`
  const canSelectModel = modelSelectionAvailable(parameters)
  if (canSelectModel) {
    const provider = typeof args?.provider === 'string' && args.provider !== ''
    const model = typeof args?.model === 'string' && args.model !== ''
    if (provider !== model) return undefined // the native tool reports its pairing error
  }
  const route = effectiveRoute(canSelectModel ? args ?? {} : {}, parent, canSelectModel ? defaultRoute : undefined)
  const mode = toolName === 'spawn_teammate' ? ` (${args?.context === 'fork' ? 'fork' : 'fresh'})` : ''
  const call = `${toolName}${mode}`
  const actual = route === undefined ? 'an unconfirmed model' : routeLabel(route)
  const alternative = canSelectModel
    ? 'Choose provider and model from the allowed routes.'
    : toolName === 'spawn_teammate'
      ? 'This spawn_teammate schema has no provider/model selector. Both fresh and fork inherit the Lead model; changing context does not choose a different model. Use a delegation tool only if its actual schema exposes model selection, or select an allowed Lead model before using Teams.'
      : `This ${toolName} schema has no provider/model selector and inherits the parent model. Use a delegation tool only if its actual schema exposes model selection, or select an allowed parent model first.`

  // Layer 2: the allowlist this Session captured when it started.
  const layers = compareLayers(allowed, sessionPolicy)
  const splitHint = route === undefined || includesPair(layers.config, route.provider, route.model) ? '' : [...layers.config, ...layers.session]
    .filter(pair => !includesPair([pair], route.provider, route.model)
      && `${pair.provider}/${pair.model}` === `${route.provider}/${route.model}`)
    .map(routeLabel)
    .filter((label, index, labels) => labels.indexOf(label) === index)
    .join(', ')
  const correction = splitHint === '' ? '' : ` The provider/model split is incorrect. Use the exact separate values: ${splitHint}.`
  if (route !== undefined && layers.session.length > 0 && !includesPair(layers.session, route.provider, route.model)) {
    if (splitHint !== '') return `${GUARD_PREFIX} refused by the ${LAYERS.session}, which allows ${describePairs(layers.session)}. The call ${call} would use ${actual}. No child was started.${correction}`
    const fresh = 'only a new top-level Session captures the current list again: a new child started under this Session inherits the list above'
    const stale = includesPair(layers.config, route.provider, route.model)
    const hint = stale
      ? `${canSelectModel ? '' : `${alternative} `}The ${LAYERS.config} allows this route, but this Session keeps the older list; ${fresh}.`
      : `${alternative} The ${LAYERS.config} allows ${configLabels}.`
    const drift = stale && layers.notInSession.length > 0
      ? ` The live configuration additionally allows ${describePairs(layers.notInSession)}, which only a new Session can use.`
      : ''
    return `${GUARD_PREFIX} refused by the ${LAYERS.session}, captured when this Session started: ${describePairs(layers.session)}. The call ${call} would use ${actual}.${drift} No child was started. ${hint}`
  }

  if (route !== undefined && allowed.some(allowed => allowed.provider === route.provider && allowed.model === route.model)) return undefined
  return `${GUARD_PREFIX} refused by the ${LAYERS.config}, which allows ${configLabels}. The call ${call} would use ${actual}. No child was started.${correction} ${alternative}`
}

/**
 * Whether one official delegation call must be rejected.
 * @param {{ arguments?: GuardArguments, parent?: any, catalog: GuardCatalog }} input
 * @returns {string | undefined} a model-readable rejection reason, or undefined to allow.
 */
export function guardVerdict({ arguments: args, parent, catalog, canSelectModel = true, defaultRoute }) {
  const presetId = args?.agent_preset
  if (typeof presetId !== 'string') return undefined
  const agent = catalog.byPreset.get(presetId)
  if (agent === undefined) return undefined
  const declared = agent.routes ?? []
  if (declared.length === 0) return undefined

  const allowed = []
  const missing = []
  for (const id of declared) {
    const route = catalog.routes.get(id)
    if (route === undefined) missing.push(id)
    else allowed.push(route)
  }
  if (missing.length > 0) {
    return `${GUARD_PREFIX} named agent "${agent.id}" references unknown route${missing.length > 1 ? 's' : ''} ${missing.map(id => `"${id}"`).join(', ')}; fix the dsh-subagent-hub configuration before delegating to it.`
  }
  const requested = effectiveRoute(args ?? {}, parent, canSelectModel ? defaultRoute : undefined)
  if (requested === undefined) return undefined
  if (allowed.some(route => route.provider === requested.provider && route.model === requested.model)) return undefined

  const labels = allowed.map(routeLabel).join(', ')
  const split = allowed.filter(route => `${route.provider}/${route.model}` === `${requested.provider}/${requested.model}`)
  const correction = split.length === 0 ? '' : ` The provider/model split is incorrect. Use the exact separate values: ${split.map(routeLabel).join(', ')}.`
  const explicit = allowed.map(route => route.id).join(', ')
  const layer = `This is the ${LAYERS.agent}, which can only narrow the ${LAYERS.config}.`
  if (requested.source === 'inherited parent' || requested.source === 'default subagent') {
    const guidance = canSelectModel
      ? `Pass \`provider\` and \`model\` together, choosing one of: ${labels} (route ids: ${explicit}).`
      : 'This tool has no provider/model selector. Use a tool whose actual schema supports model selection, or an allowed parent model; do not pass unsupported model arguments.'
    const origin = requested.source === 'default subagent'
      ? `use the default subagent route ${routeLabel(requested)}`
      : `inherit the parent route ${routeLabel(requested)}`
    return `${GUARD_PREFIX} named agent "${agent.id}" is limited to routes ${labels}, but the child would ${origin}. ${guidance}${correction} ${layer}`
  }
  return `${GUARD_PREFIX} named agent "${agent.id}" is limited to routes ${labels}; requested ${routeLabel(requested)} is not allowed. Choose \`provider\` and \`model\` from: ${labels} (route ids: ${explicit}).${correction} ${layer}`
}
