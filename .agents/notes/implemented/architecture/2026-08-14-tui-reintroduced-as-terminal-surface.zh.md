# Agent Note: The interactive TUI returns as the terminal surface profile

Status: implemented

[English](2026-08-14-tui-reintroduced-as-terminal-surface.md) | 中文

## 问题

交互式终端 TUI——带流式转录、工具卡片、ask-user 对话框与 `/resume` 的全屏编码 Agent——已从仓库移除（commit `10bb9cbf4a`，PR #1369）。产品现在的交互式前门是 profile 启动器：`dsh --profile <name>` 启动一叠有序的 bundle patch 层，`web` 与 `headless` 是随附模板。缺少终端界面，面向用户的入口集合就不完整；而且旧 TUI 早于当前启动器的全部基础——profile/bundle 系统、agent preset、`dsh-*` 命名契约、payload 对象形式的 agent 事件——因此不能简单加回。

## 决策

TUI 以三部分重新引入，全部为私有包（`private: true`），待稳定发布后再公开：

- **`packages/tui/tui`**（`@deepseek-ai/dsh-tui`）——界面包，从被移除的树恢复并移植到当前 API：agent 事件是 scope 过滤的 payload 对象（`agent/status`、`agent/inbox/inserted|claimed|discarded`），session 事件使用当前 `SessionEventMap`（`turn/start` 只携带回合号，`turn/end` 原因包括带取消原因的 `aborted` 与 `blocked`），`dsh-user-questions` 取代 `dsh-user-interaction`，`SessionQueryEngine` 取代 `SessionQueryService`。外围功能刻意不移植：输入自动补全、`/model`、`/details`、`/skill` 命令、模型选择器、首次引导与 Windows 支持。
- **`packages/bundle/tui`**（`@deepseek-ai/dsh-tui-app`）——终端界面组合包。其 patch 禁用 base 中进程级 agent-plane 行（TUI 会话与 Web 会话一样从 agent preset 组合模型可见工具集）、挂载 preset 名册（`default: standard`）、`/resume` 投影栈、终端复用器上下文、键盘 ask-user 提供方与 `@deepseek-ai/dsh-tui` 界面。其胶水插件（`tui-app`）通过 agent factory 的发布前 `setup` 钩子创建或恢复启动器绑定的 `main` 会话，并挂载会话历史记录的 preset（镜像 api-proxy 的 `composeAgent`）。胶水与其 entry fiber 分离运行，失败通过 TUI 界面等待的 `agent-loop/config-start-failed` 信号上报。
- **`apps/cli`**——`dsh tui` 子命令（`--profile tui` 的别名）。`--resume <session>` 由启动器持有，因为它在树启动前固定 `main` 会话身份；启动器提供 `MAIN_SESSION_ID_KEY`、退出提示行与 `TuiResumeHost`，后者为就地 `/resume` 交接重新执行 `dsh tui --resume <id>`（进入被恢复会话自己的工作目录）。`tui` profile 模板（`dsh-base` + `dsh-tui-app`）注册在 `PROFILE_TEMPLATES`，tsconfig paths facade 新增 `tui` 包组，使源码模式启动能解析 TUI 包。

Web profile 仍是默认前门（`dsh web`）；`dsh tui` 是终端入口。本次重新引入反转了 [TUI 移除决策](../simplification/2026-08-04-remove-tui-package.md)中的包删除，该决策的其余范围——SDK 项目工具链移除与共享通用能力——保持不变。

## 备选方案

- **用 base 的进程级 agent-plane 行组合 TUI agent**（web bundle 原注释描述的设计，即 base 为 TUI 保留这些行）：不予采纳——已确认的范围让 TUI 对齐 rc.5 的 agent-preset 模型，因此单一会话与 Web 会话一样从 `standard` preset 组合，用户可以编写并切换 preset，会话 header 也会记录其 preset 供恢复使用。base 行保留为无名册的自定义单会话组合回退，web bundle 的注释已相应更新。
- **不经子命令、直接走通用的 `dsh --profile tui` 路径启动 TUI**：不予采纳——`--resume` 固定会话身份，必须早于任何 Loader entry 挂载；只有启动器命令能持有它，且恢复交接需要启动器的 entry 来重新执行。
- **复活旧的默认命令 TUI（不带参数的 `dsh`）**：不予采纳——profile 系统是 rc.5 的前门；TUI 是与 `web`、`headless` 并列的一个 profile，而非特殊默认。
- **声明式 agent-loop `agents: [main]` 配合 preset 名册**：不予采纳——agent-loop 配置无法表达 preset 所需的 factory `setup` 钩子；胶水插件是唯一受支持的组合调用点。

## 后果

- TUI 与 tui-app 包以私有发布；待稳定发布后再公开。
- 终端界面只渲染启动器绑定的 `main` 会话；多会话选择与延后的外围功能不在范围内。
- 移除 `agent-presets` 行的组合会启动一个没有工具的 agent（随附组合始终携带名册）；不经 `tui` 子命令直接 `dsh --profile tui` 仍可用，但缺少启动器持有的身份、恢复交接与退出提示行。
- 源码模式启动需要已构建的 host 产物（`pnpm run build:lib:host`），与 web 和 headless profile 一致，因为 typert contributor 的 `./typert` host face 是 tsdown 产物。
- 恢复包的 keyless 快照测试通过 `vitest.snapshot.config.ts` 回放（`packages/tui/tui/tests/**/*.snapshot.ts` glob 随包一并恢复）。
