# @deepseek-ai/dsh-tui

[English](README.md) | 中文

面向 DeepSeek Harness Agent 的交互式终端前门，基于 [`@earendil-works/pi-tui`](https://www.npmjs.com/package/@earendil-works/pi-tui)。它要求 stdin 与 stdout 是 TTY；脚本与自动化请改用 headless profile（`dsh --profile headless "task"`）。

随附组合是 `tui` profile（`@deepseek-ai/dsh-base` 之上的 `@deepseek-ai/dsh-tui-app` bundle）；参见 [tui-app bundle](../../bundle/tui/README.md)。当前范围由 [TUI 重新引入 Agent Note](../../../.agents/notes/implemented/architecture/2026-08-14-tui-reintroduced-as-terminal-surface.md) 记录。

本包只负责交互式终端呈现与输入。它注入 `agents`、`sessions`、`commands`、`userQuestions`、`tools`、`llm`、`systemPrompt`、`tokenMeter` 与 `tuiPrompt`，然后驱动由其他组合条目创建的 agent——tui-app 胶水插件会创建由 agent preset 组合的、启动器绑定的 `main` 会话。Agent 生命周期、持久化与面向模型的 `ask_user_question` 工具仍是独立的组合条目。

## 启动器持有的上下文

启动器在任何 entry 挂载前把值固定到启动上下文上，因此没有 `cordis.yml` 键能丢弃它们：

- `MAIN_SESSION_ID_KEY`——`main` 会话身份（`{ id, resume }`）；缺失时应用默认使用 `main`。
- `TUI_GOODBYE_MESSAGE_KEY`——终端释放退出时原样打印的行；对随附 CLI 而言是 `dsh tui --resume <id>` 命令。TUI 会转义终端控制符，绝不执行该文本。
- `tuiResumeHost`——可选的 `handoff(sessionId, cwd)`，`/resume` 选择器调用它把当前进程替换为被恢复的会话（CLI 会在目标会话的工作目录中重新执行自身并带上 `--resume`）。

## 配置

| 键 | 默认 | 含义 |
|---|---|---|
| `welcome` | — | 会话有记录标题前的横幅副标题；未设置时横幅无副标题直接扫入 |
| `sessionId` | `main` | 终端驱动的精确共享 agent/session 身份 |
| `showReasoning` | `true` | 渲染推理块 |
| `maxToolOutputLines` | `6` | 折叠工具卡片首尾预览保留的输出行数 |
| `maxDiffEditLength` | `1000` | 精确 diff 前探索的最大增删行数；超出则整侧回退 |
| `maxQuestionOptions` | `8` | 同时可见的选项块上限；行数约束可能进一步减少 |
| `maxResumeOptions` | `8` | 恢复选择器中可见的会话数 |
| `resumeScanConcurrency` | `4` | 一次恢复扫描中最大并发冷投影读取数 |
| `questionDialogWidth` | `200` | 提问面板宽度（列），受终端宽度钳制 |
| `questionDialogMaxHeight` | `20` | 提问面板最大行数，进一步受限以保留编辑器 |
| `showHardwareCursor` | `false` | 在 pi-tui 的 IME 标记处显示硬件光标 |
| `color` | `true` | 应用内置 ANSI 调色板（见[颜色](#color)） |
| `truecolor` | 自动 | 用 24 位 DeepSeek 品牌渐变绘制启动横幅；未设置时根据 `COLORTERM` 自动检测 |
| `title` | `DeepSeek Harness` | 终端窗口标题的产品后缀。 |

```yaml
- id: tui
  name: '@deepseek-ai/dsh-tui'
  config:
    sessionId: main-session-123
    showReasoning: true
    maxToolOutputLines: 6
```

当任一流不是 TTY 时，启动会在挂载前失败。TUI 会等待其配置的会话发布：它监听 `agent-loop/config-start-failed`，并在全屏模式开始前把匹配的精确会话失败写入终端，然后以状态 1 退出，而不是留下空白终端。销毁会停止扩展准入、卸载 `ctx.tui` 提供方及其依赖插件、中止运行中的命令、移除 TUI 定义、停止 loader、拒绝待处理提问、排空终端输入、恢复终端状态，并注销事件监听器与 user-questions 提供方。用户退出会销毁应用根以便兄弟资源关闭，然后退出；五秒回退防止单个卡住的 disposer 困住进程。

## 命令与按键

`/help` 列出全部命令；TUI 注册 `/help`、`/clear`、`/palette`、`/reload`（EXPERIMENTAL，仅开发，仅空闲时）、`/resume`、`/status`、`/exit` 与 `/quit` 为 agent 作用域定义，插件命令生产者会动态加入自动补全与 `/help`。提交行开头的斜杠进入 `ctx.commands`；未知命令产生警告。Ctrl+C 或 Escape 取消运行中的回合，Ctrl+R 切换推理，Ctrl+L 重绘，Ctrl+D 在空闲时退出。Ctrl+O 在折叠预览、完整输出与隐藏之间循环工具卡片。编辑器上方的状态行报告从 session 事件推导的回合阶段——等待首个 token、思考、回复或执行工具——附带耗时与运行步数；steering 消息等待到达模型时会插入 `N queued` 徽标。

## 颜色 <a id="color"></a>

TUI 发出的每个通用 SGR 码都位于一张表 `components/theme.ts` 的 `paletteSpec` 中；没有任何组件自行写转义序列。每种视觉含义只有一个角色：`dim` 是唯一的凹陷色调，`accent` 是唯一的交互强调，`brand` 是 DeepSeek 标记的标准 ANSI 回退，`success` 与 `error` 兼任 diff 的新增与删除行。颜色与属性分开类型化，因此 `bold(accent(x))` 可编译而 `accent(error(x))` 不能。运行 `/palette` 查看你的终端如何渲染每个角色。这些处理只使用前景色，因此不会与终端背景冲突。设置 `color: false` 可去除全部样式。

## 模型体验

### 交互式提示输入

每条非空普通编辑器提交都会变成一个文本块：目标 agent 空闲时经 `agent.followup()` 发送，运行中则经 `agent.steer()` 发送。会话提及变成可读的 `@label` 文本，外加 [`dsh-session-reference`](../../context/session-reference/README.md) 定义的持久化不可信上下文，隐藏在紧凑引用卡片之后。斜杠命令与按键只属于 TUI；命令结果仍是终端通知。

#### Token 影响

提交的文本按 agent loop 的常规会话历史与压缩规则保留。标题、已记录标题、卡片、Markdown 渲染、状态行、计划与帮助文本不增加 token。

#### KV Cache 影响

追加式；新可见内容跟随可复用请求前缀，不使既有 KV-cache 条目失效。

### 交互式 user-question 回答

当消费方调用 `ctx.userQuestions.ask()` 时，本提供方按顺序呈现每个问题，并返回所选选项标签、`custom` 文本，或多选问题的两者。中止、取消或 UI 销毁会经 `dsh-tool-ask-user` 变成 `Error: ask_user_question was interrupted before the user answered`。

#### Token 影响

提问面板本身不增加 token；回答按常规规则成为工具结果。

#### KV Cache 影响

追加式；回答跟随可复用请求前缀。

## 已知限制与暂缓事项

- **外围功能暂缓**——输入/文件自动补全、`/model`、`/details`、`/skill` 命令、模型选择器、首次引导与 Windows 支持未随本次重新引入移植；见[重新引入 Agent Note](../../../.agents/notes/implemented/architecture/2026-08-14-tui-reintroduced-as-terminal-surface.md)。
- **单一 main 会话**——终端只渲染启动器绑定的 `main` agent；多会话选择不在范围内。
- **私有包**——`@deepseek-ai/dsh-tui` 以 `private: true` 发布，待稳定发布。
