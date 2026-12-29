# Changelog

## 0.16.0 — DSH 0.4 兼容与默认子代理路由守卫

### 兼容性

- 支持 DeepSeek Harness 0.4.0-rc.1 及 0.3.0-rc.3 / rc.4：放宽 `engines.dsh` 与 `@deepseek-ai/dsh` `peerDependencies` 至 `>=0.2.2-rc.1 <0.5`，并在 `test.sh` 与 `test/e2e/run.sh` 纳入 `0.3.0-rc.3`–`rc.5` 与 `0.4.0-rc.1`（#11、#12、#13）。详见 [DSH 0.4 兼容性说明](docs/compatibility-0.4.md)。

### 修复与守卫

- 适配 DSH 0.3+/0.4 官方默认子代理模型 `subagentModelSelection.defaultRoute()`（`defaultModel`）：`SubagentHub.preExecute` 与 `guard.js`（`effectiveRoute`、`creationRouteVerdict`、`guardVerdict`、`routeEffortVerdict`）在支持模型选择的非 `spawn_teammate` 工具上优先按默认子代理路由判定，防止越界 `defaultModel` 绕过路由守卫，避免父模型未列但 `defaultModel` 合法时误拒，并在命中带默认推理强度的路线时要求显式传入 `provider`、`model` 与 `reasoning_effort`；官方设置镜像保留已有 `defaultModel`（#13）。

### 测试与文档

- 修复 `test/e2e/native-slot.js`，支持在仅指定 `DSH_DESKTOP_ASAR`（无 `DSH_SDK_DIR`）时直接从 macOS Desktop `app.asar` 读取客户端插槽与右侧栏模块；补充 5 项单测（共 330 项）与 DSH 0.4 兼容性文档（#13）。

感谢 [gengwg](https://github.com/gengwg) 贡献 #11 与 #12。

## 0.15.1 — 模型目录兼容修复

- 兼容新版宿主的 `models.catalog()` 模型目录接口，旧宿主继续使用 `session.modelCatalog()`；设置页、成员模型名称与总览共用相同读取逻辑。

## 0.15.0 — DSH 0.3.0-rc.2 兼容与会话提示修复

### 兼容性

- 支持 DSH 0.3.0-rc.2：版本声明放宽到 `<0.4`；配置解析改用 `parseEntryYaml` 并声明 `@deepseek-ai/cordis-plugin-include`；配置助手不再挂载已移除的旧工具执行器；e2e 适配工具注册表与新的 `subagent` 返回值。跨模型 Team 入口 `hub_spawn_teammate` 在 0.2.2-rc.1 与 0.3.0-rc.2 上可用；0.3.0-rc.2 的旧 `HUB_TEAM_E2E` 场景不再适用。详见 [0.3.0-rc.2 兼容性说明](docs/compatibility-0.3.0-rc.2.md)。

### 新功能

- 在 DSH 0.3.0-rc.2 上支持 Hub Team 路由：`hub_spawn_teammate` 通过公开 `startActivation` 的 `spawn` / `fork` 与 `agentOptions` 创建成员，仅在根会话开启 Team 模式后可见；保留模型钉住、角色指令、路由与上下文预检、冷恢复。普通原生 Team 成员不产生 Hub 绑定。

### 修复

- Team 模式开启时，添加首条或移除最后一条路由会刷新派发工具，无需切换模式或重启。
- [#3](https://github.com/ccsert/dsh-subagent-hub/issues/3)：按当前委派工具和模型策略生成提示；不再把旧会话不可选的模型列为可用，并压缩不能选择角色时的目录。

### 工具

- `npm run pack:check` 兼容 npm 12 的 `npm pack --json` 对象输出（旧版为数组）。

## 0.14.0 — 原生具名委派、用量分析与设置改进

### 新功能

- 总览递归显示成员树，默认提供按角色的用量分析、实际路线、信息性配置对照和需要处理的提示；未知用量、估算及不完整的分路线记录均明确标示。
- 设置页的角色和模型支持搜索、折叠和排序；模型可按供应商筛选、按名称或供应商查看，角色和模型均支持键盘及拖动排序。

### 兼容性

- 支持 rc.2 原生具名 `subagent` / `subagent_fork`，按公开能力检测保留 rc.1 `hub_spawn_teammate`；成员 `name` 与角色 `agent_preset` 分开，标准 fork 保留继承。rc.2 角色 preset 保留基础委派行，不增加权限；嵌套仍受宿主深度与角色授权限制。
- rc.2 显式选择模型但不传 effort 时使用模型默认值；Hub 路线默认要求显式传入，继承不匹配时提示同时补 provider、model 和 effort。

### 修复

- 任务负责人优先按 `ownerId` 精确匹配；投影注册等待并释放自有句柄，保留原生 policy key。

验证：316 项单测，设置页 26 项及总览 18 项桌面浏览器组件检查。最终发布归档分别通过隔离 SDK 门禁：rc.2 initial 43 + recovery 7、rc.1 97 项及两套原生插槽检查，模型流均被拦截。组件 fixture 使用模拟原生容器，Desktop 本地试用安装另有独立记录；本轮未验收移动端。0.13.0 的真实 Qoder 检查属于历史验证。详见 [rc.2 兼容与验收](docs/compatibility-rc2.md)。

## 0.13.0 — 跨模型 Team、配置助手与原生侧栏（2026-11-11）

- 增加仅插件实现的跨模型 Team 创建入口 `hub_spawn_teammate`：通过公开子代理后端扩展拿到预留成员 ID，在首次输入释放前使用 `agent.model.select()` 记录选定模型；Lead 保持原模型，消息、任务板和恢复仍交给原生 Team。支持显式 Hub 路由、可选角色指令与路由限制、fresh/fork 历史选择及路线思考强度。成员绑定使用插件会话记录与精确 ID，恢复读取原选择；路由被删除/改换或角色范围收紧时阻止后续请求。旧运行时不暴露此入口。角色不切换原生工具组合，不支持自定义基础预设。新增 fork 跨模型切换的 `contextWindow` 预检，缺失时在预留成员前拒绝。通过 58 项隔离 SDK 专项断言，包含另一 OS 进程恢复；专项回归不调用真实供应商模型；另以真实 Qoder 两款模型互换 Lead/成员完成 19 项流程检查。
- 新增「Hub 配置助手」模式，可读取配置、设计角色、校验并预览修改，再显式保存到同一设置空间；支持版本冲突保护，角色新增可读名称。
- 运行时最低要求提高到 `@deepseek-ai/dsh` 0.2.2-rc.1；本次验证为隔离 SDK 与真实 Qoder 通道，未将其视为用户 Desktop 加载验收。
- 设置页改为适配官方设置窗口的紧凑布局：保留角色、模型、常规分区，角色采用单列折叠列表，同一时间展开一个；名称按需编辑，用途、模型和指令直接在行内配置，角色标识、基础预设与删除入口收进高级设置。保留配置助手入口。
- 共享任务板增加状态与负责人组合筛选、空结果恢复、前置/冲突任务定位与精确负责人会话导航；就绪、阻塞原因与写入冲突直接展示，写入范围折叠查看。当前安装 SDK 未提供对应客户端写接口，任务变更仍交给原生 Team。
- 修复空闲但驻留的子智能体持续占用并发名额：准入时从原生 Agent 注册器读取实际运行状态与直接归属，覆盖消息唤醒、冷恢复与插件重载。真实集成 driver 适配单调用/批量工具执行契约，并等待原生 whenIdle，而非把接收句柄当成完成。
- Hub 按实际 Team schema 支持具名角色路由守卫与思考强度默认值；只有官方配置 schema 声明 allowedAgentPresets 时才托管 Team 角色列表。旧 Team 接口仍只检查继承路由，不注入未知参数。独立角色只用于 fresh，fork 保留继承组合。

- 子智能体总览迁入官方右侧栏：注册原生页签类型和页面插槽，标题栏入口打开所属会话的侧栏页签；移除自建 popover、窗口定位和重复关闭按钮。内容复用原有成员、用量、任务板和诊断页；高频刷新跟随原生页签可见性，隐藏或切换会话后停止。

- 用量页的状态与模型图例支持直接点击色块或整行隐藏、再次点击恢复，不额外显示勾选框，隐藏时色块变空心、文字变淡；组合筛选同步作用于矩形树图与列表，提供当前显示用量、空结果提示和“全部显示”。累计用量与模型图例保留完整口径，筛选期间仍可恢复被隐藏的项目，切换页签和实时刷新保留选择。
- 修正用量页状态：空闲的可继续成员、状态未知与真正结束的任务分别展示，隐藏“已结束”不会连带隐藏空闲 Team 成员。

## 0.12.1 — 用量页始终显示运行中的子智能体，并按状态区分色块

- 用量页：运行中的子智能体始终单独成格（还没有用量时也有最小面积），折叠的列表也会保留它们；格子按状态区分外观：运行中为亮边加脉动点，失败或中断为红色斜纹，已结束变暗；树图下方显示三种状态的数量。“另外 N 个”格子按面积参与排布，不再挤出细长条。
- 文档：用量页截图按新外观重拍。
- 验证：249 项单元测试、33 项真实运行时断言（含 Team）与已安装 Desktop 插槽回归（`bash test.sh`）。

## 0.12.0 — 路线推理强度生效，子智能体总览改为实时监控

- 修复 [#1](https://github.com/ccsert/dsh-subagent-hub/issues/1)：路线上配置的 `reasoningEffort` 此前只保存不生效。宿主 `tools/pre-execute` 契约不允许改写参数（参数冻结，决策只有 allow/deny/cancel/ask），因此改为：提示词列出每条路线的默认 effort 并要求显式传入；`subagent` / `subagent_fork` 漏传且实际 effort 不等于路线默认时，守卫拒绝并给出只加 `reasoning_effort` 的精确重试写法。显式值一律放行；子会话沿用的父会话 effort 等于默认时放行；判定异常时放行。`spawn_teammate` 与 workflow 没有 effort 参数，不受影响。
- 白名单拒绝改用无歧义的 `provider="…" model="…"` 展示；provider/model 拆分错误时直接给出正确拆法，不再误导为“需要新会话”。
- 子智能体总览重做为非模态右侧监控栏（popover 顶层渲染，不被会话标题栏的尺寸容器裁剪）：入口按钮显示运行与需处理状态；卡片显示任务、正在调用的工具与计时、审批等待、计划进度、最近汇报或输出、模型与实际推理强度（含“模型默认”）；展开可见最近 12 步时间线。打开期间运行中的成员每 3 秒刷新。
- 新增插件会话投影 `subagentHubActivity`（`lib/activity.js`），从持久化历史折叠活动摘要；只记录工具的描述性短字段，不存命令行或文件内容。
- “需处理”只包含等待审批，以及一小时内中断或失败的子智能体；更早的归入“已结束”。共享任务板标签页仅在 Team 任务板有任务时显示。
- 总览新增三项：关闭面板时，子智能体完成回合或发来汇报会在入口按钮显示蓝色计数，打开后这些卡片标“新”（“已看过”时间按会话记在 localStorage，首次打开从当前时间起算）；新增“用量”页，按每次请求实际使用的路线统计子智能体 Token、请求数与缓存命中率，并显示 Hub 路线标签；运行中超过 5 分钟无任何动作、或单个工具运行超过 15 分钟时提示可能卡住并计入“需处理”。面板关闭时运行中的成员每 15 秒刷新一次。
- `subagentHubActivity` 按路线累计用量（`usage`，最多 16 条路线），口径与官方 token-meter 一致：消息用量优先、否则取流中最后一次用量；同一 turn/step 的更新替换不重复计数；重试另计；请求数按有用量上报的回复结算计数，不按请求头。
- 用量页改版：总量与缓存命中率、按路线着色的矩形树图（最大 15 个单独成格，其余合并）、与排名列表悬停联动、默认列出前 10 个；大数显示为 B。
- 文档：README（中/英/包内）新增路线推理强度与总览监控说明，总览截图重拍并新增用量页截图；e2e 断言改为新的 `provider="…" model="…"` 写法。
- 验证：248 项单元测试、33 项真实运行时断言（含 Team）与已安装 Desktop 插槽回归（`bash test.sh`）。

## 0.11.4 — 官方预设镜像升级安全：不再冻结整份预设，旧快照自愈

- 修复：`manageOfficialSettings` 曾把整份官方预设（含写入当时的所有插件行）写进 profile patch，DSH 升级后冻结旧默认值；旧版 DSH 的 `tool-subagent-list-agents` 行（`@deepseek-ai/dsh-tool-subagent-control/list-agents`）在新包已无导出，导致 `agent-preset/invalid: … never started` 与会话不可用。现在托管范围收缩为 spawn 委派行的 `allowedAgentPresets`，写策略由新的 `lib/preset-migration.js` 纯函数决定，`lib/mirror.js` 只按步执行：
  - 新增 Hub 基线 sidecar `cordis.patch.yml.subagent-hub-baseline.json`（每个预设 `{baseHash, writtenHash, foreign}`）。只有 Hub 自己写过、且用户没改过的预设会在 DSH 升级后整份重接到新官方预设（新默认值生效、旧行消失）。
  - 用户改过的预设只增量修补、标记 foreign，此后不再自动重接；无基线、带 `hub-agent-*` 指纹的旧 Hub 快照走 adopt 修复；无指纹的用户 override 只补 `allowedAgentPresets`。
  - 自愈修复改用权威信号：`agentPresets.list()` 的 `broken` 激活诊断中，只有以 `: never started` 结尾的行（模块导入失败）会被删除；`waiting for <services>` 挂起行、仍被官方预设声明的行只报告不删除。`lib/preset-migration.js` 新增纯函数 `parseBrokenPresetRows()`。
  - 默认 `resolveSpec` 收紧为保守辅助信号：只有运行中安装自己的解析基准（`profileContext.installAnchor`）能判定「可加载 / 子路径不存在」；开发符号链接、profile 本地依赖、`import.meta.resolve` 等回退基准一律返回 `unknown`，不再把旧 CLI 的死行认证为可用。
  - 仍保留包解析启发式（包根可解析、子路径不可解析）作为第二信号；两个信号都不能决定时只在同步报告 `unverified` 与日志里点名，不删行。第二轮为空操作。
  - 每轮第一次写入前把 profile patch 复制为 `cordis.patch.yml.backup-<ISO>-subagent-hub`；写入仍走 config-editor 原子路径，每步独立、失败重试一次并记入 `failures`；`change` 内会按当前 `(current, inherited)` 重算，竞态重载不会用陈旧快照覆盖。
  - `modelSelectionSettings` 只在官方预设行本来就声明它时置为 `true`（旧版 DSH）；0.2.2 起的 `modelSelection`/`modelDiscovery` 完全来自官方预设，插件不再臆造。
- 报告与日志新增 `presets` / `rebased` / `pruned` / `foreign` / `unverified` / `presetActions`，保留原有 `modelSettings` / `failures` / `durationMs` / `models`。
- 文档：README（中/英）、`docs/design.md` 4.5/4.8、`docs/install.md` 说明托管范围、基线与备份文件、旧快照自愈与 foreign 语义。
- 验证：204 项单元测试（新增 49 项：35 项升级回归——真实事故行、二次幂等、重启、升级重接、用户编辑保护、备份一次、拒绝重试与报告、旧/新 `modelSelectionSettings` 兼容、纯函数策略矩阵；13 项 `broken` 权威诊断修复——解析容错、权威删除、基线保护、`waiting for` 不删、解析器不再认证死行、三态歧义只报告；1 项 official-settings 夹具扩展）。

## 0.11.3 — 同步失败可见，镜像写入不再被一步拖垮

- 「已保存，但暂未确认生效」不再兜住所有原因：核对截止时区分**角色目录没出现**（`syncRosterMissing`）与**官方模型白名单没出现**（`syncAllowlistMissing`），后者直接说明宿主没有接受这次镜像写入、原因在宿主日志的 `dsh-subagent-hub:` 警告里；两者都能只读重新核对，不重复保存。读取本身报错、不返回时保持原来的笼统文案，不臆断是哪一半。
- 镜像写入拆成无运行时依赖的 `lib/mirror.js`（深模块，可直接单测）：模型白名单写失败不再连带跳过后面的官方预设行（`allowedAgentPresets`），每步失败记入 `failures` 并输出 warn，日志现在能读到 `official settings mirror … failures=[model-settings: …]`，而不是只剩一句“没生效”。
- 每次写入带一次干净的 250ms 重试：区分「重载事务撞车造成的瞬时拒绝」与「永久拒绝」，重试成功不计为失败。
- `subagent-model-selection-settings` 按行 id 找不到时，用声明的包名 `@deepseek-ai/dsh-tool-subagent/model-selection-settings` 兜底；两种都缺才判定 `missing-entry` 并上报，不再静默跳过。
- 验证：155 项单测（新增 10 项：6 项镜像模块——各步独立、瞬时拒绝重试、按行 id 与包名解析、缺行上报、幂等不重写；4 项核对 gap——角色目录/模型白名单/不可读/空路由）。新增用例不再 import 宿主入口，因此在 CI 只有根依赖时也能跑，并在隔离 home 中用已安装的 DSH 0.2.1-rc.5 运行时跑通两条真实路径——启动期 reconcile 与页面保存（`SettingsForms.write` → volatile → reconcile）之后，`subagent-model-selection-settings` 与三条 `allowedAgentPresets` 都写进了 profile patch。

## 0.11.2 — 模型标识显示模型名称，补充贵模型统筹用法

- 修复子会话模型标识只显示裸 id 的问题：配置页的模型选择器原本显示模型目录里的名称，而标题栏摘要拼的是 `provider · model id 尾段`，于是同一条路由在配置里是 `Qwen3.8-Flash · Qoder CN`，使用时却是 `magpie-anthropic · qfmodel`。
- 标题栏摘要改为按配置页的同一份模型目录解析显示名（`modelCatalog` 的 `models[].name`），目录未列出该路由时回退到原来的 `provider · id 尾段`，因此不会出现臆造名称。
- 目录每个客户端运行时只读一次，读取失败、被拒或为空都降级为裸 id，不阻塞也不隐藏徽标；只在确有请求记录或总览打开时才触发读取。
- 读取改为可选调用：共用方传入没有 `load` 的普通 face 时不再抛错，显示名保持“可用即用、缺失即回退”，不会因为装配方式让整个徽标渲染失败。
- 子智能体总览的“最近一次请求”同步使用显示名，并支持用名称搜索；展开的“下次请求计划”与徽标详情始终保留精确的 provider 与 model id 作为证据。
- 新增 `modelBadge.summaryModel` 文案（中/英），并保持可访问名称与可见文本一致（label in name）。
- 演示 fixture 补上模型目录，模型标识截图按新外观重录：胶囊显示名称，展开浮层仍显示记录的 provider、完整 model id 与推理强度。
- 文档补充设计目的与推荐用法：主 agent 用最强（通常最贵）的模型负责拆解、审查与整合，把实现、测试、取证交给标注 `free`/`cheap` 的子 agent 路由；落地只需三件事——路由打标签、具名角色限定 cheap 路由、开启 `manageOfficialSettings`。同时写明前提与边界：Team 成员继承 Lead 模型、用 `spawn_teammate` 省不了贵模型用量；插件不校验价格、不做自动回退；子 agent 自身开销与拆分成本，以及深度判断应留在贵模型。中英文 README 与[设计说明](docs/design.md)同步。
- 验证：145 项单测（新增 6 项，覆盖名称解析与 provider/model 配对、目录只读一次、四种降级路径、总览命名与名称搜索）、33 项隔离运行时断言、已安装 Desktop 原生插槽回归（新增有目录时的命名路径），以及 CI 的 `docs:check` 与 `pack:check` 全部通过。

## 0.11.1 — 两层白名单同步与市场收录准备

- 会话模型白名单与配置不同步的问题被显式处理：插件读实时配置，原生层用 Session 创建时的快照。守卫先按该 Session 的快照判断，因此不会再把调用放进一个必然被原生层拒绝的路径。
- 每条拒绝都写明是哪一层拒绝（`layer 1/2` 实时配置 / `layer 2/2` 会话快照 / 具名 agent 限制），并列出该层实际允许的路由；两层不一致时说明差异与“需要新会话”。
- 运行时上下文在该 Session 使用旧快照时提示快照内容、当前配置以及只有新会话可用的路由，避免反复重试同一拒绝。两层一致时不增加任何 prompt 文本。
- 具名预设声明的路由不在新会话将会采用的白名单内时，改在**预设注册期**报出：写 warn 日志，并在设置页具名 agent 面板列出涉及的路由与白名单内容；不再等到调用时才拒绝。
- 保存涉及路由或预设的改动后，提示“路由变更从新会话起生效；已打开的会话沿用创建时的白名单”。
- 验证：139 项单测、33 项隔离运行时断言和已安装 Desktop 原生插槽回归；运行时断言新增一项，证明真实 Host 中确实能读到 Session 记录的白名单且与配置一致。

## 0.11.0 — 可选子智能体总览与官方风格界面

- 在 Desktop 原生会话标题栏增加子智能体总览，合并独立子任务和 Team 成员，提供搜索、筛选、排序、证据详情和原生会话导航。
- 展示最近请求模型、独立列出的下次计划、累计执行耗时与注明覆盖范围的 Token；Team 空闲不冒充完成，未知用量不记为零。
- 增加共享任务板、依赖和写入警告、投影异常与刷新失败诊断；刷新只读、最多四个并发，并在关闭后停止调度新读取。
- 新增原生持久投影，重建最近 64 条已识别 Hub 派发拒绝及计数，兼容当前 SDK 的工具结果文本格式。
- 总览改为可选：新增 `showAgentOverview`（默认关闭），在基础设置中切换并保存后实时显示/隐藏，关闭时卸载面板与订阅。入口采用与官方 Team 一致的无边框、语义色、图标和紧凑布局。
- 修复：Harness 未重启、仍运行旧 schema 时，保存会因未知字段 `showAgentOverview` 被整体拒绝，并误报“其他页面已更新”。现在仅在 Host 已识别该字段时写入，开关禁用并提示重启；拒绝时区分版本冲突与其他原因。
- 子会话模型标识改用官方标题栏控件样式：无边框、三级标签色、线性芯片图标与 SVG 展开箭头；详情浮层改用官方菜单底色、12px 圆角与 prominent 阴影。
- 总览面板改用官方 Team 面板的视觉语言：菜单毛玻璃底、prominent 阴影、无外框幽灵按钮、0.5px 描边卡片与胶囊状态标签；标题固定、内容独立滚动，按压反馈尊重减少动态效果设置。
- 新增插件图标 `icon.svg`（清单 `icon` 字段），沿用官方插件的 36×36 透明底渐变扁平风格。
- 验证：120 项单测、32 项隔离运行时断言和已安装 Desktop 原生插槽回归；浏览器组件交互覆盖中英文、导航/读取失败、键盘和窄窗口，以及设置实时切换和打开面板时的卸载清理。发布截图（模型标识、窄屏、总览、完整配置页）已从实际组件重新捕获。实际 Desktop 窗口尚未直接点击验收。

## 0.10.3 — Fix Desktop model badge registration

- 修复子会话模型标识未显示：`conversation.session.header.utilities` 是 list 插槽，需要 `id`；旧代码误用 keyed 插槽的 `key`，被 Desktop 原生注册器拒绝。
- 单测与浏览器 fixture 校验 list 身份字段；完整验证加入读取实际 Desktop/SDK 渲染器注册方法的回归，先复现真实异常，再确认注册与模型内容渲染。
- 原有 102 项单测、31 项隔离运行时断言保持通过；Desktop 当前窗口的模块重载与可视确认单独记录，不以组件演示冒充。

## 0.10.2 — Guard inherited child and Team routes

- 修复 `spawn_teammate` 未经模型路由检查便继承主模型的问题，fresh/fork 两种 context 均覆盖。
- 真实运行时进一步确认独立 `subagent_fork` 也能继承表外模型；统一在三个已知创建入口检查全局 `routes`，再叠加具名角色限制。
- 按实际工具 schema 决定模型参数是否有效，防止额外字段伪装继承路由；无法确认和无有效路由时拒绝创建，保留原生半参数配对错误。
- Team-only 会话也展示能力目录，明确 context 只控制历史；仅推荐确有模型输入的派发工具，不再建议传不存在的参数。
- 补齐全局路由、已有成员、请求期改写和原生 Team 容量的适用边界，更新 npm 分发说明。
- 验证：102 项单测、23 项独立委派运行时断言、8 项原生 Team/继承路由断言，全部模型流均被脚本拦截。

## 0.10.1 — Release packaging and project documentation

- 重写中文首页并新增完整英文 README，补齐归档安装、最小配置、使用边界、升级卸载、贡献与发布说明。
- 使用 dsh-image-gen 0.9.2 的 ChatGPT 订阅通道生成 Hero，发布优化后的横幅和可下载 PNG，保留提示词与来源记录。
- 从实际 Client 组件捕获配置页、角色编辑器、子会话模型标识及 320px 窄屏截图；演示数据与真实运行时验证范围明确分开。
- 补齐已声明的 MIT 许可证、包元数据与包内 README；增加文档资源检查、npm 归档白名单检查和 CI 单测/文档/打包门禁。
- 校正路由顺序和托管关闭的中英文提示：顺序保留在目录中，关闭托管后停止同步、保留已有配置。派发和模型行为不变。
- 验证：87 项单测、23 项真实运行时断言，以及文档与实际归档检查。

## 0.10.0 — 子会话标题栏显示最近请求的模型

- 通过官方 `conversation.session.header.utilities` 列表槽位加入紧凑的只读模型标识，仅在子会话出现。标题栏显示供应商与模型简名，展开可读取完整供应商 id、模型 id 和记录中的推理强度。
- 数据来自官方 `modelSelection.lastUsed`，由持久化 `request/header` 推进；不使用主模型、角色定义或配置标签猜测。`next` 与最近请求不同的时候单列“下一次选择（尚未请求）”；尚无请求显示“尚未请求”，投影缺失显示“未确认”。
- 直接订阅已有 Session 的公开 projection face，历史会话和后续请求共用数据来源；展示不会保留/创建 Session、切换模型或发起模型 RPC。切换会话时关闭详情并释放旧订阅。
- 使用原生 details/summary，支持键盘展开、Esc 关闭并归还焦点、点击外部关闭；更新使用稳定的状态播报。沿用主题变量，详情支持长 id 折行、320px 和祖先 200% CSS 缩放。
- Client 依赖补充官方 Session Controller 与 Conversation 模块，缺少可用会话能力时不影响原配置页。
- 验证：87 项单测、23 项临时 profile 的真实运行时 e2e 全通过。新增真实子请求的 projection 验证，包括子模型不同于父模型、只有创建选项而尚未请求、主会话不展示。浏览器使用实际贡献组件及安装版本的官方标题栏 CSS 验证交互、布局与订阅清理，详见 [模型标识验收](docs/model-badge-acceptance.md)。

## 0.9.1 — 修复保存后同步提示无法成功结束

- **根因**：客户端把 `preset-standard`（预设条目 id）当作可读取的 Settings 表单命名空间；真实 Host 没有服务这个表单，其状态一直是 `unavailable`，导致后台已经写入也无法进入成功分支。0.9.0 的浏览器 fixture 错误地返回了一个 ready 预设快照，漏掉了这个问题。
- 改用公开的 `agentPresets.list()` 核对角色注册，并读取确实存在的 `subagent-model-selection-settings` 核对模型白名单。提示明确描述核对范围，不再声称已读取标准预设内部工具行。
- 核对有独立的 15 秒截止计时；读取报错、请求不返回、快照尚未更新都会退出忙碌状态。未确认时提供“重新核对”，只重新读取状态，不重复写配置。取消、卸载、后续保存和超时后的旧请求均不会覆盖当前提示。
- 修正 fixture，使不存在的命名空间返回 unavailable；增加可控的延迟、报错和不返回模式。
- 回归：78 项单测、19 项真实运行时 e2e 全通过。其中新增初始配置与 live 保存后 Client observer 能结束的真实 Host 断言；修复前已实际观察到失败。Playwright 验证不返回请求的截止、报错恢复、延迟成功、无重复写入重试，以及 320px 的恢复按钮。

## 0.9.0 — 配置交互与视觉精修

- Provider 与 Model 合并为按供应商分组的模型选择器；不支持推理档位的模型不显示空下拉。已存但离线的模型仍可保留，并在选项上注明。
- 并发设置增加 1 / 2 / 4 / 8 / 不限快捷值。新增具名 agent 提供代码审查、测试、调研、空白四种模板，带用途和指令，新卡片自动展开。
- 重复名称、缺失用途、无效路由等问题显示在相应字段旁；可用键盘保存并跳到第一个错误，控件的标签、帮助和错误均有程序化关联。
- 删除路由或 agent 可撤销。路由改名同步更新引用；临时清空名称或输入重复名不会丢失原关联；删除与撤销通过稳定行身份恢复正确的 agent。
- 保存条支持 Ctrl/Cmd+S；未完成的新行也算修改；Host 返回 `false` 时保留草稿并报错，不再假报保存成功；只有模型白名单与标准预设均匹配才结束同步提示。
- 预览可复制，剪贴板不可用时展开文本并提供手动复制指引。修复中文输入法组合期间误提交标签，补上官方预设列表的 remote 注入。
- 统一分组、间距、选中与聚焦状态，适配 320px / 760px，支持减少动态效果与系统强制颜色。
- 验证：71 项单测、17 项临时 profile 的真实运行时 e2e 全通过；Playwright 实际验证模板、改名、删除撤销、失败保存恢复、快捷键、中文输入、复制和窄屏。详见 [配置页验收记录](docs/ui-acceptance.md)。

## 0.8.0 — 每会话并发上限；配置页视觉重做

- **并发上限 `maxConcurrent`（默认 4，0 = 不限，可在界面调整）**：0.4.0 删掉预算是因为当时它没有落点；现在落在 `tools/pre-execute` 守卫上。插件监听官方运行时的 `subagent/start` / `subagent/end`，按父会话统计正在运行的子 agent；达到上限时，对官方 `subagent` / `subagent_fork` 的再次派发在启动前拒绝，并提示主 agent 等待或自己完成。选择目录里也会写明上限。它与官方全局“并行容量”同时生效。
- **配置页视觉重做**：改为与官方设置页一致的分组面板；基础设置用“设置行 + 步进器 / 开关”；模型路由行带序号、下拉与图标操作，副行是路由名 / 标签框（内联输入 + 一键建议）/ 备注；具名 agent 改为可折叠卡片（头像、名称、`hub-agent-<名称>`、用途、允许模型摘要），展开后编辑，允许的模型改为可切换按钮；目录预览改为可折叠面板；底部保存栏吸底，显示“有未保存的修改”与同步进度；字段名全部本地化。
- 模型目录加载完成前不再把已存值误标为“不在当前目录”。
- 测试：53 项单元测试 + 17 项 e2e（新增并发上限的真实运行时断言：一个子 agent 运行中，第二次派发被拒绝）。

## 0.7.0 — 保存反馈：同步状态真的会结束

0.6.x 的页面在保存后一直停在“已保存，正在同步官方设置…”，既不结束也不报错——用户无法判断是在等还是卡住了。同步本身也确实慢：官方 allowlist 写在官方预设行里，每写一行就是一次 profile 重载（本机 profile 有多个预设，每次重载都要重建整棵预设树）。

- **状态会收敛**：保存后先显示“已保存”，随后显示“正在同步官方 allowlist（Host 需要重载官方预设，通常几秒到几十秒）…”，并轮询官方配置；一旦官方预设行里出现本插件的具名 agent，状态变成“官方 allowlist 已同步”；超过两分钟仍未完成则提示“仍在同步，稍后刷新确认”，而不是一直挂着。
- **Host 侧不再重复同步**：注册具名预设与写官方 allowlist 统一由后台 worker 承担（此前启动路径与 live 编辑路径各跑一次，会重复注册并多写几轮 profile）。
- **写入顺序调整**：先写模型允许列表（`provider`/`model` 参数立刻可用），再写各官方预设的 `allowedAgentPresets`。
- **写入仍然幂等**：内容一致就不重写，所以第二次启动不会再触发预设重载。
- 同步耗时会记入 Host 日志（`managed official settings in …ms`）与 e2e 报告。

## 0.6.0 — 配置页按官方设置页样式重做

0.5.0 把模型做成了“可勾选的模型列表”，可用但不好看，也和官方设置页的观感不一致。这一版改成官方设置页的行式布局。

- **模型路由行**：每条路由是一张卡片，第一行是三个下拉——Provider、Model、推理强度——都取自 Host 模型目录（`provider/model` 显示为 `名称 (id)`）；目录里没有的旧值仍然可选，并标注“不在当前目录”。选模型时路由 id 自动跟随模型名。
- **标签是胶囊**：已加的标签显示为可删除胶囊；下方只列出**尚未添加**的标签，点一下即加入。
- **具名 agent 行**：id + description + 删除按钮一行，instructions 文本域一行，允许使用的路由是胶囊（点击切换），能力标签胶囊，基础预设下拉（官方预设列表），并显示最终的 `hub-agent-<id>`。
- **保存栏**：底部一条分隔线，左侧是状态/错误文案，右侧“放弃修改”“保存”两个按钮，与官方插件页一致。
- **样式**：改用官方设置页的配色与尺寸（`--dsw-alias-*` 变量、10px 圆角、32px 控件高），并为变量提供回退色。
- 测试：48 项单元测试 + 16 项 e2e；新增 provider/model/推理强度选项的来源与旧值保留的断言。

## 0.5.0 — 配置界面重做：从手填表单到选择器

0.4.2 的页面能用，但每个字段都要手打：provider、model、id、标签、路由引用都得凭记忆输入，页面本身也没有官方设置页的观感。这一版把它换成原生观感的选择器。

- **模型不再手填**：读取 Host 的模型目录（`ctx.remote.session.modelCatalog()`），按 provider 分组列出可用模型，勾选即加入路由；路由 id 由模型名自动建议（可改），provider/model 只读展示。仍保留“手动添加路由”兜底。
- **标签用胶囊**：能力标签是可增删的胶囊，常用标签一键点击加入，不再是逗号分隔字符串。
- **具名 agent 的路由改成勾选**：直接勾“允许使用的路由”，不再手填路由 id；基础预设为下拉（取自官方预设列表），id 处实时显示 `hub-agent-<id>`。
- **目录预览**：页面底部折叠区实时显示主 agent 会看到的“模型 → 标签 / 具名 agent → 用途”目录。
- **官方 UI 组件**：使用官方 `@deepseek-ai/dsh-client-ui-primitives`（`SettingsForm`、`Switch`、`Checkbox`、`Button`）与官方主题变量，保存/只读/失败提示由官方表单外壳提供；旧 shell 缺组件时自动降级为原生元素。
- `dsh.client.inject` 补上 locale / ui-settings / ui-plugin-manager / api-remotes，使页面能拿到模型目录与官方预设列表。
- 测试：49 项单元测试 + 16 项 e2e；新增路由 id 建议、目录过滤、标签胶囊、目录预览与模型选择器的断言。

## 0.4.2 — 同一张配置表单也放进“设置”导航

0.4.1 的配置卡片只在 Plugins 页的 `subagent-hub` 行里，入口不够直观（用户会去“设置 → 内置插件”，而那里是官方只读清单）。

- 额外通过官方 `settings.section` 槽位注册一个设置页面“子代理中枢”，与 Plugins 页的行配置共用同一张表单和同一份 volatile 配置；入口在 **设置 → 子代理中枢**，与“Our Free Model / 插件市场”同级。
- 页面在 Host 配置命名空间可用时才出现（`configForms.whileServed`），表单首次加载时会 hydrate 到最新值。
- 两处入口保存的都是同一组字段（`routes` / `agents` / `manageOfficialSettings`），保存即时生效，行为完全一致。
- 测试：44 项单元测试 + 16 项 e2e；客户端测试覆盖 `settings.section` 注册、导航标签与设置页渲染。

## 0.4.1 — 官方 Plugins 页配置卡片，保存即时生效

0.4.0 删掉了 v1 的侧栏路由页和自建设置页，配置只能手改 profile patch。这一版把**配置卡片**加回来，但不恢复任何独立界面：它挂在官方 Plugins 页，通过官方 `plugins.row.config` 槽位与 `settings` 配置表单工作。

- `routes` / `agents` / `manageOfficialSettings` 声明为 volatile：在 Plugins → `dsh-subagent-hub` → `subagent-hub` 行的 **Configure** 页里编辑并保存，配置即时写入 profile patch、无需重启。
- 保存后 Host 侧自动重注册受影响的具名 Agent Preset、更新官方 `allowedAgentPresets` / `subagent-model-selection` allowlist；新会话立刻可用，已有会话 composition 不变。
- 表单提供：模型路由（id / provider / model / reasoningEffort / tags / note）、具名子 agent（id / description / instructions / routes / needs / basePreset）、以及“管理官方委派配置”开关；保存为一次带修订号的原子写入。
- 重新加入 Client 半侧（`lib/client.js`、`dsh.client`、locale）、`plugins.row.config` 注册与对应单元测试；`package.json` 版本 0.4.1。
- 修复 live 编辑路径与官方 HMR 事务嵌套冲突：配置变更由一个在 HMR 事务之外启动的长期 worker 串行应用，`configEditor` 不再在嵌套事务里报 “HMR transactions cannot be nested”。
- 测试：44 项单元测试 + 16 项真实运行时 e2e（新增：client bundle 上架、row config form 描述符、live 新增具名 agent 后预设/allowlist/schema/persona 全部生效）。

## 0.4.0 — 反转到官方机制

方向性重构：**不再替代官方派发，只给官方 subagent 补“怎么选”的信息。** 旧方案完整保留在 tag `v0.3.0`。

**为什么不再保留自己的 `delegate`**：它必然与官方工具、Agent Teams 以及其它子代理插件争抢同一个派发入口；为了让它可用，v1 还得派生 `<base>+hub` 预设（把“选对模式”的负担交给用户），再自己维护一套预算、投影、超时与结果传递。这些能力官方已经有，而且官方界面与设置页也在持续演进。v2 把同一份价值拆成四块，全部挂到官方机制上：具名 agent → 官方 Agent Preset；模型路由表 → 官方 `subagent-model-selection.allowedModels`；能力标签 → system prompt 目录；路由约束 → `tools/pre-execute` 守卫。派发工具、子 agent 生命周期、模型调用仍由官方运行时负责。

- 具名 agent 注册为官方 Agent Preset（稳定 id `hub-agent-<id>`，persona 追加 `instructions`），官方 `agent_preset` 参数直接可选；不再派生任何 `<base>+hub` 预设。
- 路由表映射为官方 `allowedModels`；插件不再选模型、不做回退。
- 新增 system prompt 目录段落：具名 agent → 用途 / 标签 / 限定路由；可用模型 → 标签；按官方工具实际暴露的参数调整指引。
- 新增 `tools/pre-execute` 路由约束守卫：`agent_preset` 指向声明了 `routes` 的具名 agent，而显式或继承的子路由不在其中时，派发前拒绝并列出允许的路由。
- 新增 `manageOfficialSettings`（默认 `false`）：开时通过 `configEditor` 幂等写入官方工具行的 `allowedAgentPresets` 与 `subagent-model-selection` 设置；默认不动其它插件的配置。
- 删除：右侧栏“子代理路由”页、设置页、`lib/client.js` 与 Client 半侧（`dsh.client`、locale、icon）、`delegate` / `define_subagent` 工具、`lib/budget.js`、`lib/projection.js`、`deriveHubPreset`、`basePresets`、`maxConcurrent`、`maxTokensPerSession`、workspace / external / session 定义层。
- 测试：36 项单元测试 + 12 项真实运行时 e2e（临时 `DSH_HOME`，脚本化 `llm/stream`）。

## 0.3.0 — M4: budgets and external definition sources

- 新增 `maxConcurrent`（默认 4）与可选的 `maxTokensPerSession`；超限时 `delegate` 拒绝并说明原因。
- 用量来源：运行中的子 agent 直接读投影；结束的子 agent 在 `agent/disposed` 时记入账本（每子会话取最新值，续聊不重复计）。账本为进程内。
- `ctx.subagentHub.registerSource({ id, priority, definitions })`：外部具名 agent 来源，优先级位于工作区层与会话层之间。
- `sumUsage` 同时兼容投影的 Host 状态（`{ totals, last }`）与 Client 视图（扁平 buckets）。

## 0.2.0 — M3: in-session definitions and a settings page

- `define_subagent` 工具：会话内创建具名 agent，定义写入会话日志（会话层）。
- 审批后晋升：`persist: workspace` 写 `.dsh/subagents/<id>.yaml`；`persist: profile` 写 profile patch 并即时生效；被拒则保留会话层。
- 设置页（`plugins.row.config`）：增删改路由与具名 agent，一次带修订号的原子保存。
- `routes` / `agents` 改为 volatile，保存不需要重载插件。

## 0.1.0 — M2: routing panel

- `subagentHub` 会话投影：从 `delegate` 的 `tool/result.meta` 折叠每次路由记录。
- 右侧栏「子代理路由」页：模型、实际模型（不一致时警告）、理由、回退、token 汇总，点击跳官方子会话。
- Bundle 清单、locale、图标；客户端以 `window.__ModuleLoader__` 手写格式加载，无构建步骤。
