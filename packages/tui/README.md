# tui/ — interactive terminal surface

English | [中文](README.zh.md)

This group holds the interactive terminal front door and its profile bundle.

| Package | Role | ctx key |
|---|---|---|
| [`tui`](tui/README.md) (`@deepseek-ai/dsh-tui`) | Interactive terminal presentation: streaming transcript, tool cards, ask-user dialogs, `/resume` | `ctx.tui` (terminal-local), registers commands, a `userQuestions` provider, and the `tuiPrompt` service |
| [`@deepseek-ai/dsh-tui-app`](../bundle/tui/README.md) | The `tui` profile bundle: preset-composed main session glue plus the terminal-only rows | provides the `main` agent |

The reintroduction decision and current scope live in the [TUI reintroduction Agent Note](../../.agents/notes/implemented/architecture/2026-08-14-tui-reintroduced-as-terminal-surface.md).
