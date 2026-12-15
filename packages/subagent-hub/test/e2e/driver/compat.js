import { load } from 'js-yaml'
import * as include from '@deepseek-ai/cordis-plugin-include'

// Same version bridge as lib/index.js: 0.3.0-rc.2 has parseEntryYaml; older SDKs have entryListSchema.
export function parseEntryDocument(content) {
  return typeof include.parseEntryYaml === 'function'
    ? include.parseEntryYaml(content)
    : load(content, { schema: include.entryListSchema })
}

// DSH 0.3.0-rc.2 moved tool visibility to scope-based reads (`tools.getAll(agent)`)
// and dropped the per-step `resolve()` / `schemas()` helpers. Older SDKs keep using them.
export const hasLegacyTools = ctx => typeof ctx.tools.schemas === 'function'

export async function resolveToolSet(ctx, agent, signal) {
  if (hasLegacyTools(ctx)) return ctx.tools.resolve({ agent, modelSelection: agent.model.current(), signal })
  return { dispose() {} }
}

export function toolSchemas(ctx, agent, toolSet) {
  if (hasLegacyTools(ctx)) return ctx.tools.schemas(agent, toolSet)
  return ctx.tools.getAll(agent)
}
