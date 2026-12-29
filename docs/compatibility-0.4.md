# DSH 0.4 兼容性说明

本页记录 Subagent Hub **0.16.0** 对 **DSH 0.4.0-rc.1**（及 0.3.0-rc.3 / rc.4 / rc.5）的兼容适配与验证边界。旧文档中的「rc.2」指 DSH 0.2.2-rc.2；0.3.0-rc.2 迁移基础见 [0.3.0-rc.2 兼容性说明](compatibility-0.3.0-rc.2.md)。

## 运行时变化与适配

- **版本声明。** `engines.dsh` 与 `@deepseek-ai/dsh` `peerDependencies` 放宽为 `>=0.2.2-rc.1 <0.5`。DSH 0.4.0-rc.1 启动前以 `engines.dsh`（含 prerelease）校验兼容性，旧声明 `<0.4` 会导致宿主直接跳过加载。
- **官方默认子代理模型（`defaultModel` / `defaultRoute()`）。** DSH 0.4 在 `@deepseek-ai/dsh-tool-subagent/model-selection-settings` 与 `ui-settings-subagent` 中开放了官方默认子代理模型设置；调用 `subagent` / `subagent_fork` 未显式传入 `provider` / `model` 时，宿主会优先使用 `subagentModelSelection.defaultRoute()` 而非继承父模型，且清空 `reasoningEffort`（不继承父会话的推理强度）。
  - Hub 的 `preExecute` 与 `guard.js`（`effectiveRoute`、`creationRouteVerdict`、`guardVerdict`、`routeEffortVerdict`）现读取 `subagentModelSelection.defaultRoute()`（仅对支持模型选择的非 `spawn_teammate` 工具生效）：防止父模型在允许范围内但 `defaultModel` 越界时绕过守卫，也避免父模型不在列表中但 `defaultModel` 合法时误拒，并在 `defaultModel` 命中含默认推理强度的路线时要求显式传参。
  - `manageOfficialSettings` 镜像写入 `subagent-model-selection-settings` 时保留已有的 `defaultModel` 字段，不会覆盖用户的默认子代理模型设置。
- **Team 路由与恢复。** 0.4.0-rc.1 沿用 0.3 的原生 Team 架构（根会话开启 Team 模式，无实验 Team bundle），Hub 继续通过 `hub_spawn_teammate`、公开 `startActivation`、`AgentToolRegistry` 与持久化 plugin record 提供跨模型 Team 成员创建、角色指令、模型钉住与跨进程恢复。
- **客户端插槽与模型目录。** 0.4.0-rc.1 保留 `remote.models.catalog()`、`plugins.row.config`、`settings.section`、`conversation.session.header.utilities` 与右侧栏原生 tab 注册接口。`test/e2e/native-slot.js` 现支持直接从 macOS Desktop `app.asar` 读取 `@deepseek-ai/dsh-client-ui-slots/lib/client.js` 与 `@deepseek-ai/dsh-client-ui-sidebar-right/lib/client.js`，不再要求额外设置 `DSH_SDK_DIR`。
- **测试脚本范围。** `test.sh` 与 `packages/subagent-hub/test/e2e/run.sh` 纳入 `0.3.0-rc.3`、`0.3.0-rc.4`、`0.3.0-rc.5` 与 `0.4.0-rc.1`，在 0.3+/0.4 宿主上运行默认集成测试、跨模型 Team 初始/恢复测试及原生插槽回归，并继续明确拒绝仅面向 0.2.2 的旧 `HUB_TEAM_E2E`。

## 验证与边界

在 macOS arm64 上从正式候选归档 `dsh-subagent-hub-0.16.0.tgz` 解包（`HUB_PACKAGE_DIR`），使用隔离 `@deepseek-ai/dsh@0.4.0-rc.1`、隔离 `0.4.0-rc.1` CLI 安装检查与本机已安装 DeepSeek Harness Desktop `0.4.0-rc.1` `app.asar` 完成定向验证，并复用本分支此前在 `0.2.2-rc.1` CLI 上完成的回归证据（均使用临时 `DSH_HOME`、拦截模型流，不访问真实付费模型或正式用户会话）：

- 单元测试：330 项通过，0 失败（含 DSH 0.4 `defaultRoute()` 守卫、推理强度与 `defaultModel` 镜像保留回归）。
- 默认 e2e（解包正式归档 + 隔离 `@deepseek-ai/dsh@0.4.0-rc.1`）：32 项通过，0 失败。
- Team 路由 e2e（解包正式归档 + `HUB_ROUTED_TEAM_E2E=true`，`@deepseek-ai/dsh@0.4.0-rc.1`）：初始进程 46 项、第二进程恢复 17 项通过。
- 隔离安装检查（临时 `DSH_HOME` + `0.4.0-rc.1` CLI `dsh plugin add`）：`dsh-subagent-hub@0.16.0` 安装并列出，无版本兼容拦截。
- 原生插槽回归：同时通过隔离 `@deepseek-ai/dsh@0.4.0-rc.1` SDK 与本机已安装 DeepSeek Harness Desktop `0.4.0-rc.1` `app.asar` 验证。
- 文档与归档检查：`npm run docs:check`、`npm run pack:check` 通过。

复现命令（仓库根目录）：

```bash
DSH_SDK_DIR="/absolute/path/to/@deepseek-ai/dsh" DSH_EXPECT_VERSION=0.4.0-rc.1 bash test.sh
DSH_DESKTOP_ASAR="/Applications/DeepSeek Harness.app/Contents/Resources/app.asar" node packages/subagent-hub/test/e2e/native-slot.js
npm run docs:check && npm run pack:check
```

边界说明：上述自动验证拦截模型流且不直接驱动运行中的 Electron 桌面窗口 GUI；桌面端替换插件包后需重启 DeepSeek Harness 以加载新代码。
