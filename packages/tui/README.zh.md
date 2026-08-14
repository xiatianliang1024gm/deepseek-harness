# tui/ — 交互式终端界面

[English](README.md) | 中文

本组包含交互式终端前门与其 profile 组合包。

| 包 | 角色 | ctx 键 |
|---|---|---|
| [`tui`](tui/README.md)（`@deepseek-ai/dsh-tui`） | 交互式终端呈现：流式转录、工具卡片、ask-user 对话框、`/resume` | `ctx.tui`（仅终端内）、注册命令、`userQuestions` 提供方与 `tuiPrompt` 服务 |
| [`@deepseek-ai/dsh-tui-app`](../bundle/tui/README.md) | `tui` profile 组合包：preset 组合的 main 会话胶水与仅终端行 | 提供 `main` agent |

重新引入决策与当前范围见 [TUI 重新引入 Agent Note](../../.agents/notes/implemented/architecture/2026-08-14-tui-reintroduced-as-terminal-surface.md)。
