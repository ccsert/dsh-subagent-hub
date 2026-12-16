# DSH 0.3.0-rc.2 兼容性说明

本页记录 Hub **0.15.0** 对 **DSH 0.3.0-rc.2** 的兼容适配。旧文档中的「rc.2」指 DSH 0.2.2-rc.2。旧 alpha、其他预发行版及整个 manifest 允许范围未逐一验证；0.3 用户建议升级到 0.3.0-rc.2。

## 运行时变化与适配

- **版本声明。** `engines.dsh` 和 `@deepseek-ai/dsh` peerDependencies 放宽为 `>=0.2.2-rc.1 <0.4`。DSH 0.3.0-rc.2 的预检按 `@deepseek-ai/dsh-*` peerDependencies 判断兼容性，旧声明 `<0.3` 会让预检直接禁用插件。
- **配置解析。** 0.3.0-rc.2 移除 `entryListSchema`。Hub 在 1.2.x 上用 `@deepseek-ai/cordis-plugin-include` 的 `parseEntryYaml` 读取 profile patch 与 agent preset 文档，在旧运行时的 1.1.x 上回退到 `entryListSchema`；并把该包声明为 `^1.2.0` 依赖。
- **工具注册表。** 0.3.0-rc.2 用 `ctx.tools` 的 `getAll(scope)` / `execute(batch)` 取代旧 `schemas()` / `resolve()` / `setExecutor()`，并移除了 `@deepseek-ai/dsh-tool-executor-native`。Hub 的配置助手 preset 不再挂载旧的 `native-tools` 行；只有检测到旧运行时（`ctx.tools.schemas` 为函数）才保留该行。团队路由安装守卫改为检测 `resolve` 或 `getAll` 任一存在。
- **模型白名单。** 0.3.0-rc.2 删除了会话创建时捕获的 allowlist 投影（`subagentModelSelectionPolicy`）；`ctx.subagentModelSelection` 提供 `allowedRoutes()` / `defaultRoute()`，不再有 `current()`。Hub 的 policy 读取本来就把会话捕获层当作可选；本次只调整 e2e 断言：0.3.0-rc.2 断言 captured 为空且提示为空。
- **子代理返回。** 原生 `subagent` 返回 `{ kind: 'activation', name }`，不再带 `subagentId`；e2e driver 通过 `ctx.subagents.resolveName(parent, name, signal)` 得到会话 id，`agentPreset` 改从 `agentPreset` 会话投影读取。
- **Team 运行时。** 0.3.0-rc.2 移除了原生 `spawn_teammate` 工具、`@deepseek-ai/dsh-agent-team` 的 `spawnTeammate`/成员名单接口，以及 `@deepseek-ai/dsh-experimental-agent-team-profile`；Team 改为标准 `subagent` / `subagent_fork`、`send_message` / `list_agents` 和任务板工具。原生 Team 由根会话开启 Team 模式（`agentTeams.setEnabled(root, true)`）后提供，无需再追加实验 bundle。
- **Team 路由。** Hub 在 0.3.0-rc.2 上改为基于公开子代理接口实现 `hub_spawn_teammate`：仅根会话处于 Team 模式时通过 `AgentToolRegistry` 让工具可见，创建走 `ctx.subagents.startActivation` 的 `spawn` / `fork` provider 与 `agentOptions` 指定路由模型和推理强度。成员绑定、模型钉住（`agent/created` 时选择并持久化，`agent/pre-step` 校验）、角色指令、重名与 fork 上下文预检、冷恢复沿用 Hub 原有机制；普通原生 Team 成员不产生 Hub 绑定。0.3 的 Team 角色仍只应用指令和路由范围，不支持自定义 `basePreset`。旧 `HUB_TEAM_E2E` 覆盖的 `spawn_teammate` 场景不适用于 0.3.0-rc.2，`HUB_ROUTED_TEAM_E2E` 已适配。

## 验证

发布候选在 Mac arm64 上从 npm 归档解包测试；另用隔离 Desktop 0.3.0-rc.2 profile 确认打包插件可安装和加载、设置已注册、前端资源可访问。没有调用真实模型、测试正式用户 profile 或操作实际 GUI。

- 单元测试：323 通过，0 失败。
- 默认 e2e（隔离 `@deepseek-ai/dsh` 0.3.0-rc.2，模型流被 fixture 拦截）：32 项通过，0 失败。
- Team 路由 e2e（`HUB_ROUTED_TEAM_E2E=true`）：初始进程 46 项、恢复进程 17 项通过，覆盖 Team 模式前后及热更新路由时的工具可见性、fresh/fork 创建、显式路由与推理强度、角色指令、普通原生成员无绑定、负例拒绝、唤醒保持模型、非 GPT Lead 与跨进程恢复。
- 原生插槽回归：通过。0.3.0-rc.2 把 slot 注册实现移到了 `@deepseek-ai/dsh-client-ui-slots/client`，测试改为优先读取该实现，找不到时回退旧 renderer bundle。
- 旧运行时回归：`@deepseek-ai/dsh` 0.2.2-rc.1 完整套件通过（323 项单测，e2e 98 项：默认 32、Team 8、routed initial 41、recovery 17，原生插槽回归通过）；`@deepseek-ai/dsh` 0.2.2-rc.2 完整套件通过（323 项单测，e2e 50 项：native initial 43、recovery 7，原生插槽回归通过）。

复现命令（仓库根目录）：

```bash
DSH_SDK_DIR="/absolute/path/to/@deepseek-ai/dsh" DSH_EXPECT_VERSION=0.3.0-rc.2 bash test.sh
npm run docs:check
```

0.3.0-rc.2 的 `test.sh` 跑默认 e2e、`HUB_ROUTED_TEAM_E2E=true` 的 Team 路由 e2e 与 native-slot；`HUB_TEAM_E2E=true` 覆盖的旧 `spawn_teammate` Team 场景会直接报错退出，因为该 API 已从 0.3.0-rc.2 移除。
