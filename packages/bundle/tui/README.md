# `@deepseek-ai/dsh-tui-app`

English | [中文](README.zh.md)

The dsh terminal-surface bundle. [`cordis.patch.yml`](cordis.patch.yml) rides directly over [`dsh-base`](../base/README.md): it supplies the coding persona and tool mode, disables HMR, disables the base's process-wide agent-plane rows, mounts the [`dsh-agent-presets`](../../preset/agent-presets/README.md) roster (shipped default `standard`) plus the terminal-only rows (the `/resume` projection stack, terminal-multiplexer context, and the keyboard ask-user provider), and inserts this package's `tui-app` glue plugin together with the [`dsh-tui`](../../tui/tui/README.md) surface. It mounts no Host, HTTP server, Web runtime, or browser plugin.

After the Loader settles, the glue creates the single `main` session through `ctx.agents` (or resumes it), composed from the roster's default agent preset: the preset's standing scope supplies the tools, prompt sections, and delegation backends the model sees, exactly as a Web session is composed. The launcher-provided identity ([`MAIN_SESSION_ID_KEY`](../../tui/tui/src/index.ts)) fixes the session id; a resume re-composes the preset the session's history recorded. `dsh-tui` then picks the published agent up and opens the terminal channel.

## Model Experience

The persona and tool catalog come from the agent preset the main session composes (`standard` by default); this bundle contributes no prompt sections of its own.

#### KV Cache effect

None; the glue adds nothing to the request prefix.

## Known Limitations and Deferred Work

- **One main session only** — the terminal surface renders exactly the launcher-bound `main` agent; multi-session selection is out of scope.
- **Preset roster required** — the bundle disables the base agent-plane rows, so a profile that removes the `agent-presets` row boots a tool-less agent; the shipped composition always carries the roster.
- **`dsh tui` is the full front door** — booting the tui profile through `dsh --profile tui` (without the launcher's TUI command) still works, but the launcher-provided identity, resume handoff, and goodbye line are absent, so `/resume`'s in-place handoff and the resume command are unavailable.
