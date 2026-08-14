# @deepseek-ai/dsh-tui

English | [中文](README.zh.md)

The interactive terminal front door for DeepSeek Harness agents, built on [`@earendil-works/pi-tui`](https://www.npmjs.com/package/@earendil-works/pi-tui). It requires stdin and stdout TTYs; scripts and automation should use the headless profile (`dsh --profile headless "task"`).

The shipped composition is the `tui` profile (`@deepseek-ai/dsh-tui-app` bundle over `@deepseek-ai/dsh-base`); see the [tui-app bundle](../../bundle/tui/README.md). The [TUI reintroduction Agent Note](../../../.agents/notes/implemented/architecture/2026-08-14-tui-reintroduced-as-terminal-surface.md) owns the current scope.

This package owns interactive terminal presentation and input only. It injects `agents`, `sessions`, `commands`, `userQuestions`, `tools`, `llm`, `systemPrompt`, `tokenMeter`, and `tuiPrompt`, then drives the agent another composition entry created — the tui-app glue creates the launcher-bound `main` session composed from an agent preset. Agent lifecycle, persistence, and the model-facing `ask_user_question` tool remain separate composition entries.

## Launcher-owned context

The launcher fixes values on the boot context before any entry mounts, so no `cordis.yml` key can drop them:

- `MAIN_SESSION_ID_KEY` — the `main` session identity (`{ id, resume }`); absent lets the app default to `main`.
- `TUI_GOODBYE_MESSAGE_KEY` — the line printed verbatim after the terminal is released on exit; for the shipped CLI, the `dsh tui --resume <id>` command. The TUI escapes terminal controls and never executes the text.
- `tuiResumeHost` — an optional `handoff(sessionId, cwd)` the `/resume` selector calls to replace this process with a resumed session (the CLI re-execs itself with `--resume` in the target session's directory).

## Config

| Key | Default | Meaning |
|---|---|---|
| `welcome` | — | Banner subtitle line until the session has a logged title; unset, the banner sweeps in with no subtitle |
| `sessionId` | `main` | Exact shared agent/session identity driven by the terminal |
| `showReasoning` | `true` | Render reasoning blocks |
| `maxToolOutputLines` | `6` | Output lines retained across a collapsed tool card's head/tail preview |
| `maxDiffEditLength` | `1000` | Maximum added and removed lines explored for an exact diff before whole-side fallback |
| `maxQuestionOptions` | `8` | Maximum option blocks visible at once; the row bound may reduce this further |
| `maxResumeOptions` | `8` | Visible sessions in the resume selector |
| `resumeScanConcurrency` | `4` | Maximum concurrent cold projection reads in one resume scan |
| `questionDialogWidth` | `200` | Question-panel width in columns, clamped to the terminal |
| `questionDialogMaxHeight` | `20` | Maximum question-panel rows, further bounded to retain the editor |
| `showHardwareCursor` | `false` | Show the hardware cursor at pi-tui's IME marker |
| `color` | `true` | Apply the built-in ANSI palette (see [Color](#color)) |
| `truecolor` | auto | Paint the startup banner with the 24-bit DeepSeek brand gradient; unset auto-detects from `COLORTERM` |
| `title` | `DeepSeek Harness` | Product suffix for the terminal window title. |

```yaml
- id: tui
  name: '@deepseek-ai/dsh-tui'
  config:
    sessionId: main-session-123
    showReasoning: true
    maxToolOutputLines: 6
```

Startup fails before mounting when either process stream is not a TTY. The TUI waits for its configured session to publish: it observes `agent-loop/config-start-failed` and writes a matching exact-session failure before fullscreen mode starts, then exits with status 1 instead of leaving a blank terminal. Disposal stops extension admission, unloads the `ctx.tui` provider and its dependent plugins, aborts running commands, removes the TUI definitions, stops loaders, rejects pending questions, drains terminal input, restores terminal state, and unregisters event listeners and the user-questions provider. A user exit disposes the application root so sibling resources close, then exits; a five-second fallback prevents one stuck disposer from trapping the process.

## Commands and keybindings

`/help` lists every command; the TUI registers `/help`, `/clear`, `/palette`, `/reload` (EXPERIMENTAL, dev-only, idle only), `/resume`, `/status`, `/exit`, and `/quit` as agent-scoped definitions, and plugin command producers join autocomplete and `/help` dynamically. A slash at the start of the submitted line enters `ctx.commands`; unknown commands produce a warning. Ctrl+C or Escape cancels a running turn, Ctrl+R toggles reasoning, Ctrl+L redraws, and Ctrl+D exits while idle. Ctrl+O cycles tool cards through collapsed preview, full output, and hidden. The status line above the editor reports the turn phase derived from session events — waiting for the first token, thinking, responding, or executing tools — with elapsed time and running step total; while steering messages wait to reach the model it inserts an `N queued` badge.

## Color

Every general-purpose SGR code the TUI emits lives in one table, `paletteSpec` in `components/theme.ts`; no component writes an escape of its own. There is one role per visual meaning: `dim` is the single recessed tone, `accent` the single interaction emphasis, and `brand` the DeepSeek mark's standard-ANSI fallback, while `success` and `error` double as a diff's added and removed lines. Colors and attributes are separately typed, so `bold(accent(x))` compiles and `accent(error(x))` does not. Run `/palette` to see every role as your terminal renders it. These treatments are foreground-only, so they never collide with the terminal background. Set `color: false` to strip all styling.

## Model Experience

### Interactive prompt input

Each non-empty ordinary editor submission becomes one text block, sent with `agent.followup()` while the target agent is idle and `agent.steer()` while it is running. A session mention becomes readable `@label` text plus the durable untrusted context defined by [`dsh-session-reference`](../../context/session-reference/README.md), hidden behind a compact reference card. Slash commands and keybindings are TUI-only; command results remain terminal notices.

#### Token effect

Submitted text is retained under the agent loop's normal session-history and compaction rules. Headers, the logged title, cards, Markdown rendering, status lines, plans, and help text add no tokens.

#### KV Cache effect

Append-only; newly visible content follows the reusable request prefix and does not invalidate existing KV-cache entries.

### Interactive user-question answers

When a consumer calls `ctx.userQuestions.ask()`, this provider presents each question in order and returns selected option labels, `custom` text, or both for a multi-select question. Abort, cancellation, or UI disposal becomes `Error: ask_user_question was interrupted before the user answered` through `dsh-tool-ask-user`.

#### Token effect

The question panel itself adds no tokens; the answers become the tool result under the loop's normal rules.

#### KV Cache effect

Append-only; answers follow the reusable request prefix.

## Known Limitations and Deferred Work

- **Peripheral features deferred** — input/file autocomplete, the `/model`, `/details`, and `/skill` commands, the model picker, first-run onboarding, and Windows support are not ported with this reintroduction; see the [reintroduction Agent Note](../../../.agents/notes/implemented/architecture/2026-08-14-tui-reintroduced-as-terminal-surface.md).
- **One main session** — the terminal renders exactly the launcher-bound `main` agent; multi-session selection is out of scope.
- **Private package** — `@deepseek-ai/dsh-tui` ships `private: true` until the stable release.
