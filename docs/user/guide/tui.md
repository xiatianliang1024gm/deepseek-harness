# Use the Terminal UI

English | [中文](tui.zh.md)

The Terminal UI (`dsh tui`) is the interactive coding agent in your terminal: a streaming transcript, tool call cards, ask-user dialogs, and slash commands — no browser needed.

## Start

From your project directory:

```sh
dsh tui
```

The TUI opens a fresh session whose working directory is the directory you launched it from. If you have not configured a model yet, open the Web UI's **Settings → Models** or set `DEEPSEEK_API_KEY` in your environment; the session picks up the default model route.

`dsh tui` requires interactive stdin and stdout. For pipes and automation use the headless profile instead:

```sh
dsh --profile headless "run the tests"
```

## Interact

- Type a prompt and press **Enter** to send it. The agent's streaming answer, tool calls, and results render as cards; press **Ctrl+O** to collapse, expand, or hide tool cards.
- Press **Esc** while a turn is running to cancel it.
- When the agent asks you a question (`ask_user_question`) or requests approval, the TUI opens a keyboard dialog: arrow keys to select, **Tab** for multi-select, **Enter** to confirm, **Esc** to abort.
- `/help` lists every slash command; `/exit` leaves the TUI.

## Resume

Every session is persisted under the Harness home, so it survives across workspaces. To resume the session the TUI just left, run the command it printed on exit:

```sh
dsh tui --resume <session-id>
```

Inside the TUI, `/resume` opens a searchable picker of persisted sessions; picking one hands the terminal over to that session in its own directory.

## Agent presets

The TUI composes its model-facing toolset from an [agent preset](../../../packages/preset/agent-presets/README.md) — the shipped default is `standard`, the full coding agent. You can author your own preset under `$DSH_HOME/.agent-presets` and switch the profile's default in the `tui` profile's `cordis.patch.yml`.

## Continue

- [Configure models](./providers.md)
- [Use the Web UI](./index.md)
- [Use other CLI modes](../../../apps/cli/README.md)
- [Develop a plugin](../develop/basic/)
