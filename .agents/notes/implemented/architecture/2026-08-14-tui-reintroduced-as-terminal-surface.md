# Agent Note: The interactive TUI returns as the terminal surface profile

Status: implemented

English | [中文](2026-08-14-tui-reintroduced-as-terminal-surface.zh.md)

## Problem

The interactive terminal TUI — the full-screen coding agent with a streaming transcript, tool cards, ask-user dialogs, and `/resume` — was removed from the repository (commit `10bb9cbf4a`, PR #1369). The product's interactive front door is now the profile launcher: `dsh --profile <name>` boots an ordered stack of bundle patch layers, with `web` and `headless` as shipped templates. The user-facing entry set is incomplete without a terminal surface, and the old TUI predates everything the current launcher is built on — the profile/bundle system, agent presets, the `dsh-*` naming contract, and the payload-object agent events — so it cannot simply be re-added.

## Decision

The TUI is reintroduced as three pieces, all private (`private: true`) until the stable release:

- **`packages/tui/tui`** (`@deepseek-ai/dsh-tui`) — the surface package, restored from the removed tree and ported to the current API surface: agent events are scope-filtered payload objects (`agent/status`, `agent/inbox/inserted|claimed|discarded`), session events use the current `SessionEventMap` (`turn/start` carries only the turn, `turn/end` reasons include `aborted` with a cancel cause and `blocked`), `dsh-user-questions` replaces `dsh-user-interaction`, and `SessionQueryEngine` replaces `SessionQueryService`. Peripheral features are deliberately not ported: input autocomplete, the `/model`, `/details`, and `/skill` commands, the model picker, first-run onboarding, and Windows support.
- **`packages/bundle/tui`** (`@deepseek-ai/dsh-tui-app`) — the terminal-surface bundle. Its patch disables the base's process-wide agent-plane rows (the TUI session composes its model-facing set from an agent preset, exactly as Web sessions do), mounts the preset roster (`default: standard`), the `/resume` projection stack, terminal-multiplexer context, the keyboard ask-user provider, and the `@deepseek-ai/dsh-tui` surface. Its glue plugin (`tui-app`) creates or resumes the launcher-bound `main` session through the agent factory's pre-publication `setup` hook, mounting the preset the session's history recorded (mirroring the api-proxy's `composeAgent`). The glue runs detached from its entry fiber and reports failures on the `agent-loop/config-start-failed` signal the TUI surface waits on.
- **`apps/cli`** — the `dsh tui` subcommand (an alias of `--profile tui`). `--resume <session>` is launcher-owned because it fixes the `main` session identity before the tree boots; the launcher provides `MAIN_SESSION_ID_KEY`, the goodbye line, and the `TuiResumeHost`, which re-execs `dsh tui --resume <id>` (entering the resumed session's own directory) for in-place `/resume` handoff. The `tui` profile template (`dsh-base` + `dsh-tui-app`) is registered in `PROFILE_TEMPLATES`, and the tsconfig paths facade gains the `tui` package group so source-mode boot resolves the TUI packages.

The web profile remains the default front door (`dsh web`); `dsh tui` is the terminal entry. This reintroduction reverses the package deletion in [the TUI removal decision](../simplification/2026-08-04-remove-tui-package.md), whose remaining scope — the SDK project toolchain removal and the shared generic capabilities — is unchanged.

## Alternatives considered

- **Compose the TUI agent from the base's process-wide agent-plane rows** (the design the web bundle's original comment described, where the base kept the rows "for the TUI"): rejected — the confirmed scope aligns the TUI with the rc.5 agent-preset model, so the single session composes from the `standard` preset exactly like a Web session, users can author and switch presets, and the session header records its preset for resume. The base rows remain the no-roster fallback for custom single-session compositions, and the web bundle's comment was updated to say so.
- **Boot the TUI through the generic `dsh --profile tui` path without a subcommand**: rejected — `--resume` fixes session identity, which must exist before any Loader entry mounts; only a launcher command can own it, and the resume handoff needs the launcher's entry to re-exec.
- **Revive the old default-command TUI (`dsh` without arguments)**: rejected — the profile system is the rc.5 front door; the TUI is one profile among `web` and `headless`, not a special default.
- **Declarative agent-loop `agents: [main]` with the preset roster**: rejected — agent-loop config cannot express the factory `setup` hook that presets require; the glue plugin is the one supported composition call site.

## Consequences

- The TUI and tui-app packages ship private; publication waits for the stable release.
- The terminal surface renders exactly the launcher-bound `main` session; multi-session selection and the deferred peripheral features stay out of scope.
- A composition that removes the `agent-presets` row boots a tool-less agent (the shipped bundle always carries the roster); booting `dsh --profile tui` without the `tui` subcommand works but lacks the launcher-owned identity, resume handoff, and goodbye line.
- Source-mode boots require the built host artifacts (`pnpm run build:lib:host`) exactly like the web and headless profiles, because the typert contributors' `./typert` host faces are tsdown artifacts.
- The restored package's keyless snapshot tests replay through `vitest.snapshot.config.ts` (the `packages/tui/tui/tests/**/*.snapshot.ts` glob was restored alongside the package).
