# dsh-subagent-hub 设计（v2）

> 状态：0.16.0；版本验证范围见 [0.3.0-rc.2 兼容性说明](compatibility-0.3.0-rc.2.md) 与 [DSH 0.4 兼容性说明](compatibility-0.4.md)。
> 以下历史设计中的 rc.1 Team 行为按该版本理解；当前 Desktop 本地试用、热加载与设置页验收记录见 [兼容性说明](compatibility-rc2.md)。
> 旧方案（M0–M4）完整保留在 git tag **v0.3.0**，作为回滚点。

## 1. 方向

v1 做了四件事：派生 `<base>+hub` 预设、自有 `delegate` / `define_subagent` 工具、右侧栏路由页、设置页。
结论是这些都不是核心：`+hub` 引入了“模式”概念（新会话要先选对预设），自有工具和 Agent Teams / 其它子代理插件抢派发，界面也打不过官方 `dsh-client-ui-subagent`。

v2 不再替代官方派发，只给官方子代理补“怎么选”的信息：

| 能力 | v1 | v2 |
|---|---|---|
| 具名子 agent | 自建 `<base>+hub` 预设 + 自有工具 | 注册成**官方 Agent Preset**，走官方 `agent_preset` 参数 |
| 模型路由 | 插件自己选模型并写 `agentOptions` | 映射成官方 `subagent-model-selection` 的 `allowedModels` |
| 能力标签 | 自有 `needs` 参数 | 新增 system prompt 段落，告诉主 agent 什么任务配什么 |
| 路由约束 | 自有 `delegate` 在执行时限制 | 官方 `agent_preset` + `tools/pre-execute` 守卫 |
| 界面 | 右侧栏页 + 自建设置页 | 官方设置导航与 Plugins 行配置，共用表单；子 agent 运行界面沿用官方，标题栏补充只读模型标识 |
| 派发工具 | 自有 `delegate` | 官方 `subagent` / `subagent_fork` |

## 2. 原则

**保留官方派发与生命周期，不派生 `<base>+hub` 预设。** 独立任务继续使用官方工具；0.13.0 新增 `hub_spawn_teammate` 作为原生 Team 的公开扩展入口，通过原生子代理后端创建并在首次输入前绑定模型，消息、任务、继续运行和实际模型调用仍由宿主管理。可选的 `hub-configurator` 是专用配置模式，不改变默认主会话预设。界面通过官方设置与侧栏槽位提供。

## 3. 已定决策

| # | 问题 | 决策 |
|---|---|---|
| D1 | 具名 agent 存在哪一层 | **只来自插件配置 `agents`**（profile patch）。官方 `allowedAgentPresets` 是启动时读取的静态列表，会话内创建、工作区扫描、外部来源都无法可靠进入这个列表；v1 的四层来源（profile / workspace / external / session）随之删除。每个定义注册为稳定 id `hub-agent-<id>` 的 Agent Preset |
| D2 | 子 agent 的模型由谁决定 | 官方 `subagent-model-selection`。插件路由表里的每条 `{provider, model}` 就是 `allowedModels` 的一项；独立任务沿用官方选择；Hub Team 入口通过公开 `agent.model.select()` 显式绑定已校验路线，不写 `agentOptions`、不做回退 |
| D3 | 用什么工具派发 | rc.2 使用**原生具名委派**；0.2.2-rc.1 与 0.3.0-rc.2 的 Team 跨模型入口使用薄封装 `hub_spawn_teammate`，复用原生生命周期。不恢复 `delegate`，不替换或隐藏原生工具 |
| D4 | 界面放哪 | 沿用官方派发、会话与设置基础设施，不恢复 v1 独立路由侧栏。Plugins 配置卡片和设置入口共用表单；0.10.0 起标题栏补只读模型标识；0.13.0 从官方标题栏 actions 打开原生右侧栏中的只读子智能体总览，统一成员、任务、运行证据和拒绝诊断，详见 [总览契约](overview-design.md) |
| D5 | 是否替用户改官方配置 | 默认**不**。`manageOfficialSettings` 默认 `false`；只有显式打开时才通过 `configEditor` 写入 `allowedAgentPresets` 与模型允许列表 |
| D6 | 路由约束怎么表达 | 官方 `allowedAgentPresets` 只能约束“可选哪些预设”，不能约束“这个预设只能用哪些模型”。用 `tools/pre-execute` 守卫在读官方工具参数、派发发生之前拒绝越界组合 |

## 4. 关键设计

### 4.1 具名 agent → 官方 Agent Preset

启动时对每个 `agents` 定义：

1. `agentPresets.readDocument(basePreset)`（默认 `standard`）取出该预设的 plugin 行；
2. `deriveAgentPreset()`：rc.1 递归去除官方委派行；rc.2 保留基础 preset 原有委派行与限制，不新增权限、深度或 allowlist。两者都把 `instructions` 追加到 `@deepseek-ai/dsh-persona` 的 `prefix`；
3. `agentPresets.register({ id: 'hub-agent-<id>', name: agent.name || 'Hub agent · <id>', description, order: 10000, plugins })`。

id 稳定、不含指纹：它会被写进 profile patch 的 `allowedAgentPresets`，定义变化时必须保持同一个 id。`description` 会出现在官方工具 `agent_preset` 参数的枚举说明里（官方实现读取预设声明）。

### 4.2 路由表 → 官方 `allowedModels`

```js
allowedModels = routes.map(({ provider, model }) => ({ provider, model }))
```

写入 Host 的 `subagent-model-selection-settings`：`{ enabled: true, allowedModels }`。官方工具在开启该策略的新会话上暴露 `provider` / `model` / `reasoning_effort`，并拒绝不在列表中的精确路由。插件不再有“回退到下一个路由”的逻辑：模型永远由主 agent 或继承决定，越界由官方预检和本插件守卫拒绝。

### 4.3 system prompt 目录段落

一个 Host 级 system prompt 段落（order = `TOOL_SUBAGENT + 10`），在**官方委派工具可见**的 agent 上输出：

- 工具能选角色时，展示 preset ID、用途、标签和有序的路由 ID；Hub Team 另给出它接收的角色 ID。工具不能选角色时，只列名称并说明限制，不展开描述。
- 模型字典按路由 ID 列出 `provider/model`、标签、备注和默认推理强度。旧会话使用已记录的白名单与 Hub 实时配置的交集；DSH 0.3 的原生工具读取实时官方白名单。仅 Hub Team 可选的路由单独标记，不当成原生工具的选项。
- 工具没有对应参数时，不建议传入；如果原生 `list_subagent_models` 可见，可以用它核实模型，Hub 和角色的约束仍然生效。其它委派插件（例如 `subagent_codex`）不按名称推断能力。

段落注入不改变 tool schema，所以不会破坏官方请求前缀以外的缓存结构。

### 4.4 路由约束守卫

`tools/pre-execute` 在工具执行前检查，并明确区分两层白名单：

| 层 | 来源 | 读取时机 |
|---|---|---|
| 1/2 | 插件配置 `routes` | 每次调用实时读取，配置改动立即生效 |
| 2/2 | 官方 `subagent-model-selection` 写入 Session 的快照（投影 `subagentModelSelectionPolicy`） | Session 创建时记录一次，此后不再刷新 |

顺序与含义：

1. 非空全局 `routes` 对 `subagent`、`subagent_fork`、`spawn_teammate` 生效。
2. Session 快照优先：模型已确定但不在该 Session 记录的列表内时，即使实时配置已允许也拒绝，因为原生层随后同样会拒绝且不给可用列表。
3. 从当前 Session 的实际工具 schema 判断 `provider` / `model` 是否有效；没有这些输入时按父路由继承检查，忽略额外塞入的模型字段。
4. 显式选择或继承模型不在全局表内、无法确认模型或配置非空但没有有效路由时，返回 `{ kind: 'deny', reason }`，不启动子会话。
5. 具名 `agent_preset` 的 `agents[].routes` 在全局范围上继续收紧；半指定的受支持参数交给原生工具报告配对错误。
6. 每条拒绝都写明是哪一层拒绝的、该层实际允许哪些路由；两层不一致时再说明差异来自“需要新会话”。错误说明只推荐该工具实际支持的输入。

第 2 层无法被插件刷新：原生实现把列表作为一次性事件 `subagent/model-selection-policy` 写入 Session，投影只接受第一个值。原生解析顺序是“自身记录 → 父会话记录 → 实时设置（仅当 `firstLiveSeq === 0`，即全新会话）”，`recordSubagentModelSelection` 在已有记录时直接返回。因此：

- 已打开的会话：沿用创建时记录的列表，改配置不生效。
- 在旧会话下新开的子会话：先取**父会话的记录**，同样不生效。
- 只有**新的顶层会话**才会重新读取当前设置并记录。
- 创建时未启用模型选择的会话没有记录，但它的工具 schema 也不含 `provider`/`model`，配置变更不会补上（见“已有会话保留原工具 schema”）。

插件不尝试改写它，而是：

- 运行时上下文（`systemPrompt.context`）在该 Session 使用了旧快照时，于下一次装配的 prompt 里说明快照内容、当前配置内容与“只有新的顶层会话才可用”。
- 设置页保存涉及路由或预设的改动后，提示“路由变更从新的顶层会话起生效”。
- 具名预设声明的路由不在新会话将会采用的白名单内时，在**预设注册期**（`validatePresetRoutes`）写 warn 日志，并在设置页具名 agent 面板列出“哪条路由、白名单里有哪些”。托管开启时白名单由插件自己写入，因此不会不一致；托管关闭时读取用户自己的官方设置，读不到则不判断。

rc.1 原生新会话中，托管已启用的 `subagent` 可暴露模型参数；fork 与原生 Team 的能力以会话 schema 为准。rc.2 具名工具与 effort 差异见 [兼容性说明](compatibility-rc2.md)。实际请求、零被拒绝成员记录与框架无关 Host 入口回归见 [Team 模型路由](team-model-routing.md)。

全局空表保留原生继承。检查只覆盖创建工具，不重写现有成员、不拦截其后续 `send_message` 唤醒，也不覆盖其他插件的请求期模型改写。并发上限仍由 `delegationTools` 决定，未把原生 Team 容量冒充成 Hub 的独立子任务并发上限。

### 4.5a 每会话并发上限（0.8.0）

派发虽然由官方工具执行，但官方运行时会对每个子 agent 发出 `subagent/start` 与 `subagent/end`。插件在 `start` 时用 `ctx.agents.get(id)` 取子会话 header 的 `parentSession`，按父会话维护“运行中”集合，在 `end` 时移除。`tools/pre-execute` 守卫在调用名属于 `delegationTools`（默认 `subagent`、`subagent_fork`）且父会话运行中的子 agent 数已达 `maxConcurrent` 时返回 deny，理由以 `subagent-hub:` 开头。`maxConcurrent: 0` 不限制。官方 `subagent.maxActiveSubagents` 仍是全局上限，两者同时生效。

### 4.5 `manageOfficialSettings`（默认关闭）

为 `true` 时，等具名预设注册完成后用 `configEditor` 做幂等同步（已一致就不写，避免每次启动触发预设重载）。

**托管范围**：官方预设里 `name === '@deepseek-ai/dsh-tool-subagent'` 且 `config.provider === 'spawn'` 的委派行；Hub 只拥有该行的 `config.allowedAgentPresets`（保留其它插件写入的 id，替换本插件 `hub-agent-*` 前缀的旧值）。`modelSelectionSettings` 只在官方预设行本来声明它时保持或置为 `true`；0.2.2 起的 `modelSelection`/`modelDiscovery` 完全来自官方预设，插件不注入。模型行 `subagent-model-selection-settings` 仍写 `{ enabled: true, allowedModels }`。

**基线**：每次成功写入都把 `{ baseHash, writtenHash, foreign }` 记到 profile patch 旁的 `<patch>.subagent-hub-baseline.json`（由 `lib/sidecar.js` 提供，可注入假 store）。`baseHash` 是官方预设去掉 Hub 字段后的指纹，`writtenHash` 是 Hub 实际写入的完整 config 指纹，`foreign` 表示这份 override 属于用户、不再自动重接。写决策是 `lib/preset-migration.js` 的纯函数，`lib/mirror.js` 只按步执行写入。

| 情况 | 决策 |
|---|---|
| 无基线、没有用户 override | 从官方预设 + 托管字段派生并写入，记录 owned 基线 |
| 基线 owned、当前配置仍等于上次写入、官方基线未变 | 不写（幂等，重启也不写） |
| 基线 owned、当前仍等于上次写入、官方基线变了 | 整份重接到新官方预设 + 托管字段（DSH 升级自愈） |
| 基线 owned 但当前不等于上次写入（用户改过） | 只增量修补托管行与可证明失效的行，标记 foreign，不再自动重接 |
| 无基线、带 `hub-agent-*` 指纹的旧 Hub 快照 | adopt：删除可证明无法加载的行，spawn 行按当前官方行重建 + 托管字段，标记 foreign |
| 无基线、无指纹的用户 override | 只增量写 `allowedAgentPresets`，标记 foreign |
| foreign | 只增量修补；可证明失效的行仍可删除，但绝不整份重接 |

**修复信号（按优先级）**：① 官方预设的激活诊断——`agentPresets.list()` 的 `broken` 字段。只有以 `: never started` 结尾的行表示模块导入失败，属确定可删；`waiting for <services>` 表示已挂载但等待服务，绝不删除；诊断行若对应的行仍被官方预设声明（id+name），也不删除，只报告。② 包解析启发式——只有运行中安装自己的解析基准（`profileContext.installAnchor`）能给出结论：包根可解析、完整子路径不可解析才可删；开发符号链接、profile 本地依赖、`import.meta.resolve` 等回退基准一律返回 `unknown`，绝不把死行认证为可加载。两者都不能决定时只写 `unverified` 报告与日志，不删除用户行。

**写前备份**：每轮最多一次，在第一次可能改变文件的写入前把 profile patch 复制为 `<patch>.backup-<ISO>-subagent-hub`；备份失败则本轮不写。每个 `editor.edit` 都是一次 profile 重载，因此只有内容真的不同才写；每步独立，失败重试一次并记入 `failures`。

旧版本曾把整份官方预设写进 profile patch，冻结升级默认值并留下后来被删除的行；本版本用基线与托管范围修复，旧快照在第一次同步时自愈。关闭开关不会回滚已经写入的内容，只是不再维护。

### 4.6 配置卡片与 live 重配置（0.4.1）

`routes` / `agents` / `manageOfficialSettings` 声明为 schemastery **volatile** 字段，官方 `settings` 服务因此为 profile 行 `subagent-hub` 生成配置表单。Client 半侧（`lib/client.js`）把同一张表单注册到两个官方槽位：`settings.section`（设置左侧导航的“子代理中枢”，推荐入口）和 `plugins.row.config`（Plugins 页 `subagent-hub` 行的 Configure，key `dsh-subagent-hub#subagent-hub`）：

- 路由表、具名 agent、托管开关一次 `mutate` 原子保存（带修订号），Host 逐路径合并进 profile patch；
- 保存不会重载插件：Loader 把 volatile 值原地提交并发出 `loader/volatile-update`；
- Host 侧的 reconcile worker 在 HMR 事务**之外**启动，串行应用变更：只有 `id` / `description` / `basePreset` / `instructions` 变化时才重建具名预设，任何变更后都重做官方 allowlist 同步；
- prompt 与 guard 直接读取按需重建的 catalog，因此目录和路由约束立即反映新配置；
- 注册具名预设与写官方 allowlist 都由同一个后台 worker 承担：启动时的 `init` 可能处在 HMR 事务里，此时写配置会被判定为嵌套事务而失败；worker 在事务之外串行执行，并保证“注册 → 同步”只做一次；
- 官方 allowlist 的每次写入都是一次 profile 重载（官方预设树会被重建），因此写入按“内容不同才写”收敛，并优先写模型允许列表（它立刻带来 `provider`/`model` 参数）；客户端轮询官方配置，把同步进度如实显示出来；
- 客户端只用官方机制取数据：模型目录来自 `ctx.remote.session.modelCatalog()`（按 provider 分组的可用模型），官方预设列表来自 `ctx.remote.agentPresets.list()`；因此路由与具名 agent 的字段是**选择**而不是手填，标签是胶囊，基础预设是下拉；界面沿用官方主题变量，使用原生表单控件与可选官方图标，不依赖外部 UI 资源；
- 已有会话保留其 composition（官方行为），新会话拿到新的 `agent_preset` 枚举与 `provider`/`model` 允许列表。

### 4.6a 客户端编辑状态（0.9.0）

`draftsOf` / `valuesOf` 保持配置形状不变。编辑器另外给每行分配稳定的 `_key`，路由保留 `_referenceId`；这两个字段不会写入配置。草稿比较包含所有未完成行，避免空字段被序列化过滤后误判为“没有修改”。改名只有在非空且不冲突时更新引用，删除与撤销按 agent 行身份恢复引用，不依赖可变化的数组位置。

保存必须等待 `form.mutate` 明确返回 `true` 才更新本地基准，失败保留草稿。成功后通过公开的 `agentPresets.list()` 核对角色注册，通过 `subagent-model-selection-settings` 的表单快照核对模型白名单。`preset-standard` 是预设条目 id，真实 Host 不把它服务为 Settings 表单；0.9.0 对它的轮询无法成功结束，已在 0.9.1 修正。快照未就绪不算成功。observer 有独立的 15 秒截止计时，网络请求不返回也能退出忙碌状态；用户可只读重新核对。新一轮保存、放弃、卸载以及超时都会拒绝旧请求的晚到结果。

字段标签、错误与帮助通过 `label` / `aria-labelledby` / `aria-describedby` 关联；保存错误可聚焦到相应字段。浏览器 fixture 内嵌实际 Client 模块与测试数据，验证用户交互但不触碰真实 profile，详见 [验收记录](ui-acceptance.md)。

### 4.6b 子会话最近请求模型（0.10.0）

Client 通过可选的 `sessions` 注入，注册官方 session 范围的 `conversation.session.header.utilities` 列表贡献。`binding(sessionId).session` 提供当前保留代的 Session face；读取其生命周期 `subagent` 判断子会话，读取 `session.projections.faceOf('modelSelection')` 订阅模型记录。整个路径不保留新 Session、不调用模型选择 RPC、不查询模型目录；缺少 binding 时不展示。

公开投影的 `lastUsed` 来自 `request/header.config`；`next` 表示 pending selection 或 lastUsed。只把 lastUsed 用作最近请求显示，next 不同则作为“尚未请求”的计划另列。null 的 lastUsed 表示尚无请求，缺少/不完整投影表示未确认。继承历史也属于 Session 历史，因此不声称这是 fork 后首个新请求，也不据请求记录判断成功或费用。

原生 details/summary 保留键盘和展开语义；状态播报在可折叠内容之外。会话 binding 替换时关闭详情，React 外部存储订阅释放旧代。浮层按视口定位，测量祖先 CSS zoom 的比例和原点，防止混用视口与局部坐标。

### 4.7 删除清单（v1 → v2）

| 删除 | 原因 |
|---|---|
| `lib/client.js`、locale、`icon.svg`、`package.json` 的 `dsh.client`/UI exports | 0.4.0 不再有界面；0.4.1 只把 `lib/client.js` + `dsh.client` + locale 作为 Plugins 页配置卡片恢复，不恢复侧栏页 |
| `lib/delegate.js`（`delegate` + `define_subagent`） | 不再有自有派发工具 |
| `lib/budget.js`、`maxTokensPerSession` | token 预算没有落点：不经过本插件派发。`maxConcurrent` 在 0.8.0 以“每会话并发上限”回归，见 4.5a |
| `lib/projection.js`、`subagentHub` / `subagentHubDefine` 投影 | 只服务路由面板与会话层定义 |
| `deriveHubPreset` | 不再派生 `<base>+hub` |
| `basePresets` | 只用于派生 `+hub` |
| workspace / external / session 定义层、`define_subagent` 晋升 | 无法进入静态 `allowedAgentPresets`（见 D1） |

### 4.8 典型用法：贵模型统筹，便宜模型执行

插件的价值不在“更多子 agent”，而在**把贵模型的用量压到不可替代的判断上**。主 agent 用最强（通常也最贵）的模型，负责理解需求、拆解、审查产出与最终整合；阅读、试写、跑测试这类高 token 低判断的工作交给标注为免费/低价的路由。

这条用法依赖前面四节各出一部分，缺一不可：

- **选择信息**：4.3 的 system prompt 段落给出 `Models:` 列表、能力标签和 `note`，主 agent 据此决定哪条路由适合哪类子任务。
- **硬约束**：具名 agent 的 `routes` 把角色钉在便宜路由上，4.4 的守卫在派发前拒绝越界组合；这是“子 agent 不会顺手用掉贵模型”的保证，而非提示词约定。
- **参数可用**：`manageOfficialSettings: true` 且 `routes` 非空（4.5）。此时插件把 `allowedAgentPresets` 与模型允许列表同步到官方配置；官方 `subagent` 工具是否暴露 `provider`/`model` 取决于当前 DSH 自带预设里的 `modelSelection`/`modelDiscovery`（旧版为 `modelSelectionSettings`），插件不臆造。否则主 agent 只能继承自身模型，整套分工无从落地。
- **并行与预算**：4.5a 的每会话并发上限限制同时运行的子 agent 数量，是这条用法的成本闸门；官方全局并行容量同时生效。

适用边界：rc.1 原生 Team（`spawn_teammate`）继承 Lead 模型；Hub 的 rc.1 Team 入口与 rc.2 原生具名委派分别按其公开能力选择路线。另见 [Team 模型路由](team-model-routing.md)。

不承诺：插件不校验价格、不估算费用、不做自动回退。标签是用户维护的语义；子 agent 仍有自身 token 与工具开销，任务拆分本身要划算；深度推理、架构决策与最终审查留在贵模型上才可能净省，否则通常以返工换回省下的量。

## 5. 包结构

```
packages/subagent-hub
├─ lib/index.js             Host 服务：注册预设、prompt 段落、pre-execute 守卫、官方设置同步、live 重配置
├─ lib/client.js            官方 Plugins 页的行配置卡片（路由 / 具名 agent / 托管开关）
├─ lib/catalog.js           配置 → 路由表 + 具名 agent + 稳定 preset id + 配置问题
├─ lib/definitions.js       具名 agent 定义校验
├─ lib/presets.js           从基础预设派生具名 agent 预设（按宿主能力保留或去除委派行 + persona 追加）
├─ lib/router.js            路由索引、标签、allowedModels 映射
├─ lib/guard.js             路由约束判定（纯函数），拒绝时标明层与允许列表
├─ lib/policy.js            两层白名单比较：会话快照、配置、预设越界诊断
├─ lib/prompt.js            system prompt 目录段落（纯函数）
├─ lib/official-settings.js manageOfficialSettings 的计划与配置改写（纯函数）
├─ lib/preset-migration.js  预设写决策（纯函数）：基线指纹、重接/采纳/foreign、`broken` 诊断解析与可证明失效行修剪
├─ lib/sidecar.js          Host 侧副作用：基线 sidecar、写前备份、插件 specifier 解析
├─ lib/mirror.js           官方设置镜像：按步写入、失败隔离、报告
├─ locale/                  Plugins 卡片标题/说明
└─ test/                    单元测试 + e2e（临时 DSH_HOME + 真实 dsh 0.2.1-rc.2）
```

## 6. 前提验证

v1 的 M0 spike（[`spikes/m0-runtime/README.md`](../spikes/m0-runtime/README.md)）仍保留：S1（预设与 `agentOptions` 正交）、S2（`tools.restrict` 藏不掉官方工具）、S2b（可派生预设）、S3（前端可读子会话模型）。v2 另外在真实运行时里验证了（覆盖进 e2e）：

| # | 问题 | 结论 |
|---|---|---|
| V1 | `configEditor` 能否改官方预设行（含嵌套 group 行） | 能；保留 YAML 注释与 `!!js` 条件 |
| V2 | 写入 `allowedAgentPresets` 后新会话是否出现 `agent_preset` | 能；枚举与描述来自注册的预设 |
| V3 | `tools/pre-execute` 能否拒绝一次官方派发 | 能，返回 `{kind:'deny', reason}` 即成为模型可见的工具错误 |
| V4 | 具名预设能否通过 `agent_preset` 生效且带上 instructions | 能；子会话 header 记录 `hub-agent-<id>`，persona 含追加指令 |

## 7. 测试与验收

版本验证与复现命令见 [rc.2 兼容与验收](compatibility-rc2.md)；隔离 SDK 使用临时 `DSH_HOME` 和脚本化模型流。以下断言列表记录早期 rc.1 契约。

e2e 断言覆盖：具名预设注册成功；`manageOfficialSettings` 写入预设行与模型设置；路由表与 Host 设置一致；spawn 行拿到 allowlist、fork 行不动；主 agent 的官方 `subagent` schema 出现 `agent_preset` / `provider` / `model` / `reasoning_effort`；prompt 段落含目录；越界 `provider/model` 被守卫拒绝；具名 agent 通过 `agent_preset` 生效且 persona 含 instructions；省略路由时继承父路由；普通子 agent 不被具名守卫限制；client bundle 上架；配置行有可写表单；通过 Host settings 服务 live 新增具名 agent 后，预设、`allowedAgentPresets`、新会话 schema、persona 全部更新。

## 8. 风险与限制

| 限制 | 说明 |
|---|---|
| 具名预设会出现在新会话预设选择器里（`Hub agent · <id>`，排最后） | 官方没有隐藏标记；用户照常用 `standard` 即可 |
| 配置卡片的修改对**已有会话**不改变工具 schema | 官方在会话组合/恢复时固定 preset 与模型选择策略；新会话生效 |
| 配置卡片依赖官方 `settings` 服务的 volatile 表单 | 若运行时移除该机制，仍可手改 profile patch（字段一致） |
| 具名 agent 只来自插件配置 | 这是静态 `allowedAgentPresets` 的硬约束（D1），不是偷懒 |
| fork 工具不能选具名预设 | 官方 fork provider `agentPreset: false`；具名 agent 只能走 `subagent` |
| `manageOfficialSettings` 会把被管理的预设 config 固定在 profile 层 | 见 4.5，显式开关 |
| 子 agent 的模型仍可能被 `dsh-subagent-default-model` 之类的插件在请求期改写 | 守卫管住派发时的路由组合；请求期改写不在本插件职责内，建议此类插件对本插件场景关闭故障转移 |
| 运行时仍是 rc，接口会变 | `bash test.sh` 的 e2e 是升级回归；spike 记录同版本结论 |

## 9. 回滚

- 代码：`git checkout v0.3.0`（或 revert 0.4.0 的提交）。
- profile：把 `cordis.patch.yml` 里 `subagent-hub` 的 `config` 换回 v0.3.0 字段（`maxConcurrent` / `routes` / `agents`），并把 `agent-preset-registry.default` 改回 `standard+hub`。
- 若开启过 `manageOfficialSettings`：删除 profile patch 里 `preset-standard`（以及 `preset-ptc` / `preset-cordis`）的完整 config override，以及 `subagent-model-selection-settings` 行，恢复官方默认。

## 10. 共存

| 插件 | 关系 |
|---|---|
| `dsh-subagent-default-model` | 它在请求期改写子 agent 路由，可绕过本插件的守卫（守卫在派发前）。两者都能用时建议关掉它的故障转移 |
| `dsh-subagent-library` / `@aiwayds/dsh-subagent-registry` | v2 不再提供 `delegate`，工具名不再冲突；它们仍是独立的派发插件 |
| `dsh-better-sidebar` | 互补：它展示子 agent 树与活动，不做选择信息 |
| 官方 `dsh-client-ui-subagent` | 使用它做界面；v2 不重复实现 |

## 0.13.0 扩展契约

跨模型 Team 的精确成员绑定、角色范围、持久化与兼容边界见 [Team 模型路由](team-model-routing.md)。可选配置助手及与设置页共用的版本检查写入见[配置助手与角色设置](configuration-assistant.md)。两项都不修改 DSH 源码。
