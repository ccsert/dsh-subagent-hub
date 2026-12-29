// Integration with the actual installed Desktop/SDK list-slot consumer, not a fake
// slots.register implementation. No renderer connection, profile writes, or model calls.
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
// Use the selected SDK for source inspection; do not depend on mutable package symlinks.
const sdk = process.env.DSH_SDK_DIR
const sdkRequire = sdk ? createRequire(path.join(sdk, 'package.json')) : require

function readAsarFile(archive, segments) {
  const rawFs = process.versions.electron ? require('original-fs') : require('node:fs')
  const fd = rawFs.openSync(archive, 'r')
  try {
    const prefix = Buffer.alloc(16)
    rawFs.readSync(fd, prefix, 0, 16, 0)
    const size = prefix.readUInt32LE(4)
    const bytes = Buffer.alloc(prefix.readUInt32LE(12))
    rawFs.readSync(fd, bytes, 0, bytes.length, 16)
    const header = JSON.parse(bytes.toString())
    const prefixPath = header.files.dsh?.files.node_modules ? 'dsh/' : ''
    let node = prefixPath ? header.files.dsh.files.node_modules : header.files.node_modules
    const parts = []
    for (const seg of segments) {
      if (!node?.files) return undefined
      const key = typeof seg === 'function' ? Object.keys(node.files).find(seg) : seg
      if (!key || !node.files[key]) return undefined
      parts.push(key)
      node = node.files[key]
    }
    const relative = `${prefixPath}node_modules/${parts.join('/')}`
    if (node.unpacked) return rawFs.readFileSync(path.join(archive + '.unpacked', relative), 'utf8')
    const data = Buffer.alloc(node.size)
    rawFs.readSync(fd, data, 0, data.length, 8 + size + Number(node.offset))
    return data.toString()
  } finally { rawFs.closeSync(fd) }
}
function desktopRenderer(archive) {
  const source = readAsarFile(archive, ['@deepseek-ai', 'dsh-web-frontend', 'dist', 'assets', name => /^index-.*\.js$/.test(name)])
  assert.ok(source, 'Desktop renderer entry is present')
  return source
}
function installedRenderer() {
  const archive = process.env.DSH_DESKTOP_ASAR ?? '/Applications/DeepSeek Harness.app/Contents/Resources/app.asar'
  if ((process.env.DSH_DESKTOP_ASAR || !sdk) && existsSync(archive)) {
    return { source: desktopRenderer(archive), kind: 'installed DSH Desktop', archive }
  }
  const manifest = sdkRequire.resolve('@deepseek-ai/dsh-web-frontend/package.json')
  const assets = path.join(path.dirname(manifest), 'dist/assets')
  const name = readdirSync(assets).find(name => /^index-.*\.js$/.test(name))
  assert.ok(name, 'Installed SDK renderer entry is present')
  return { source: readFileSync(path.join(assets, name), 'utf8'), kind: `DSH SDK ${sdk ?? '(default)'}` }
}
function actualListRegister(source) {
  const needle = source.indexOf('requires options.id')
  assert.ok(needle >= 0, 'Renderer list-slot validator is present')
  const matches = [...source.slice(0, needle).matchAll(/\bregister\s*\([^)]*\)\s*\{/g)]
  const start = matches.at(-1)?.index
  assert.ok(start !== undefined, 'Native registration method is present')
  // Let the JS parser find the method boundary: braces inside native error
  // templates must not be mistaken for the end of the function.
  for (let end = source.indexOf('}', needle); end >= 0 && end < start + 20000; end = source.indexOf('}', end + 1)) {
    let script
    try { script = new vm.Script('({' + source.slice(start, end + 1) + '}).register') }
    catch (error) { if (error.name === 'SyntaxError') continue; throw error }
    return script.runInNewContext()
  }
  throw new Error('Native register method boundary not found')
}

const renderer = installedRenderer()
// DSH 0.3+ ships the slot registry as its own client module instead of bundling it into
// the renderer entry. Prefer that module when it carries the validator; older SDKs fall
// back to the renderer bundle.
let registerSource = renderer.source
if (renderer.archive) {
  const slots = readAsarFile(renderer.archive, ['@deepseek-ai', 'dsh-client-ui-slots', 'lib', 'client.js'])
  if (slots?.includes('requires options.id')) registerSource = slots
} else {
  try {
    const slots = readFileSync(sdkRequire.resolve('@deepseek-ai/dsh-client-ui-slots/client'), 'utf8')
    if (slots.includes('requires options.id')) registerSource = slots
  } catch {}
}
const register = actualListRegister(registerSource)
const slot = 'conversation.session.header.utilities'
const record = { spec: { kind: 'list', scope: 'session' }, entries: [] }
const registry = { records: new Map([[slot, record]]), markDirty() {}, releaseEntry() {} }
// The old wrong option really fails in this Desktop consumer.
assert.throws(() => register.call(registry, { name: slot, key: 'old-badge' }, () => null), /requires options\.id/)
let entry
vm.runInNewContext(readFileSync(new URL('../../lib/client.js', import.meta.url), 'utf8'), {
  window: { __ModuleLoader__: { load(value) { entry = value } } },
})
const client = entry.factory(id => id === 'react' ? React : {})
const route = { provider: 'minimax', model: 'MiniMax-M3.1-Flash' }
const face = value => ({ getSnapshot: () => value, subscribe: () => () => {} })
const session = { ...face({ subagent: { address: { parentSessionId: 'lead', childSessionId: 'member', mode: 'continuable' } } }),
  projections: { faceOf: () => face({ lastUsed: route, next: route }) } }
const t = (key, args = {}) => key + Object.values(args).join(' ')
const scope = {
  sessions: { binding: id => id === 'member' ? { session } : undefined },
  slots: { inject(name, callback) { assert.equal(name, slot); return callback() },
    register: (options, component) => register.call(registry, options, component) },
}
assert.doesNotThrow(() => client.registerModelBadge({ inject(_names, callback) { return callback(scope) } }, t),
  'The Hub badge must be accepted by the real Desktop list-slot consumer')
assert.equal(record.entries.length, 1, 'the native registry holds the model badge')
const contribution = record.entries[0]
assert.equal(contribution.options.id, 'subagent-hub-model')
const props = contribution.inject('member')
const html = renderToStaticMarkup(contribution.component(props))
assert.match(html, /sah-runtime-model/)
assert.match(html, /minimax · MiniMax-M3\.1-Flash/)
assert.match(html, /modelBadge.recorded/)
const dispose = register.call(registry, { name: slot, id: 'unrelated' }, () => null)
dispose()
assert.equal(record.entries.length, 1, 'the model badge survives unrelated cleanup')
// The same real consumer with a Host catalog: the summary is named, the panel keeps the ids.
const namedRecord = { spec: { kind: 'list', scope: 'session' }, entries: [] }
const namedRegistry = { records: new Map([[slot, namedRecord]]), markDirty() {}, releaseEntry() {} }
const namedScope = {
  sessions: scope.sessions,
  slots: { inject(name, callback) { assert.equal(name, slot); return callback() },
    register: (options, component) => register.call(namedRegistry, options, component) },
}
const catalogGroups = [{ id: 'minimax', name: 'MiniMax', models: [{ id: 'MiniMax-M3.1-Flash', name: 'M3.1-Flash · MiniMax Code' }] }]
const names = { getSnapshot: () => ({ status: 'ready', groups: catalogGroups }), subscribe: () => () => {}, load: () => {} }
client.registerModelBadge({ inject(_names, callback) { return callback(namedScope) }, remote: {} }, t, names)
const namedContribution = namedRecord.entries[0]
const namedHTML = renderToStaticMarkup(namedContribution.component(namedContribution.inject('member')))
assert.match(namedHTML.match(/<summary[\s\S]*?<\/summary>/)[0], /M3\.1-Flash · MiniMax Code/)
assert.doesNotMatch(namedHTML.match(/<summary[\s\S]*?<\/summary>/)[0], /MiniMax-M3\.1-Flash/)
assert.match(namedHTML, /<dd>minimax<\/dd>/, 'the panel keeps the exact provider')
assert.match(namedHTML, /<dd>MiniMax-M3\.1-Flash<\/dd>/, 'the panel keeps the exact model id')
// Native sidebar type registry and keyed body seat, using the installed Desktop/SDK implementation.
const sidebarSource = renderer.archive
  ? readAsarFile(renderer.archive, ['@deepseek-ai', 'dsh-client-ui-sidebar-right', 'lib', 'client.js'])
  : readFileSync(sdkRequire.resolve('@deepseek-ai/dsh-client-ui-sidebar-right/client'), 'utf8')
assert.ok(sidebarSource, 'installed native sidebar client module is present')
const classMatch = /(?:var|let|const)\s+SidebarRightTabRegistry\s*=\s*class\s*\{/.exec(sidebarSource)
assert.ok(classMatch, 'installed native sidebar registry is present')
const classStart = sidebarSource.indexOf('class', classMatch.index)
let NativeTabs
for (let end = sidebarSource.indexOf('}', classStart); end >= 0 && end < classStart + 30000; end = sidebarSource.indexOf('}', end + 1)) {
  try {
    const script = new vm.Script('(' + sidebarSource.slice(classStart, end + 1) + ')')
    NativeTabs = script.runInNewContext({
      DEFAULT_BAND: 'extension',
      _deepseek_ai_dsh_client_store: { notifySubscribers(listeners) { for (const listener of listeners) listener() } },
    })
    break
  } catch (error) { if (error.name !== 'SyntaxError') throw error }
}
assert.ok(NativeTabs, 'native sidebar registry class parses')
const cleanup = []
const effect = fn => { const dispose = fn(); if (typeof dispose === 'function') cleanup.push(dispose); return dispose }
const nativeTabs = new NativeTabs({ effect })
const overviewSlot = client.OVERVIEW_SLOT
const bodySlot = client.OVERVIEW_BODY_SLOT
const overviewRecord = { spec: { kind: 'list', scope: 'session' }, entries: [] }
const bodyRecord = { spec: { kind: 'keyed', scope: 'session' }, entries: [] }
registry.records.set(overviewSlot, overviewRecord)
registry.records.set(bodySlot, bodyRecord)
const opened = []
const overviewScope = {
  effect, sessions: {}, uiWorkspace: { openSession() {} }, sidebarRightTabs: nativeTabs,
  sidebarRight: { openTabIn: (sessionId, kind) => opened.push({ sessionId, kind }) },
  slots: { inject(name, callback) { assert.ok([overviewSlot, bodySlot].includes(name)); return callback() },
    register: (options, component) => register.call(registry, options, component) },
}
client.registerOverview({ configForms: { get: () => face({ status: 'ready', value: { showAgentOverview: true } }) },
  inject(_names, callback) { return callback(overviewScope) } }, t)
assert.equal(nativeTabs.get(client.OVERVIEW_KIND).id, client.OVERVIEW_KIND)
assert.equal(nativeTabs.guide()[0].kind, client.OVERVIEW_KIND)
assert.equal(overviewRecord.entries.length, 1)
assert.equal(bodyRecord.entries.length, 1)
const overviewContribution = overviewRecord.entries[0]
assert.equal(overviewContribution.options.id, 'subagent-hub-overview')
const sessionProps = {
  sessionId: 'lead', useSession: selector => selector({}),
  useSessions: selector => selector({ byId: {}, projectionsBySession: {} }),
  useSessionStatus: selector => selector(new Map()),
}
const overviewProps = { ...overviewContribution.inject('lead'), ...sessionProps }
const overviewHTML = renderToStaticMarkup(overviewContribution.component(overviewProps))
assert.match(overviewHTML, /sah-overview-trigger/)
assert.doesNotMatch(overviewHTML, /aria-haspopup="dialog"|popover=/)
overviewProps.openOverview()
assert.deepEqual(opened, [{ sessionId: 'lead', kind: client.OVERVIEW_KIND }], 'header opens the native tab in its owning Session')
const body = bodyRecord.entries[0]
assert.equal(body.options.key, nativeTabs.get(client.OVERVIEW_KIND).id, 'native type id dispatches to the body key')
const bodyHTML = renderToStaticMarkup(body.component({
  ...body.inject('lead'), ...sessionProps,
  useTabInfo: () => ({ tab: { id: 'native-tab', visible: true } }),
}))
assert.match(bodyHTML, /<section class="sah-overview"/)
assert.doesNotMatch(bodyHTML, /role="dialog"|popover=|data-overview-close/)
for (const dispose of cleanup.reverse()) dispose()
assert.equal(nativeTabs.get(client.OVERVIEW_KIND), undefined, 'unload releases native tab registration')
console.log(`Native slot regression passed against ${renderer.kind}: model badge, header entry and native sidebar body/type.`)
