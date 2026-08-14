/**
 * `dsh tui` — the interactive terminal surface. Boots the shipped `tui`
 * profile (dsh-base + dsh-tui-app) with launcher-owned values provided on the
 * boot context before any entry mounts: the `main` session identity, the exit
 * line naming how to resume, and the in-place `/resume` handoff host. The
 * workspace is the invoking directory; session storage lives under the Harness
 * home so `/resume` reaches every workspace, and an in-place resume enters the
 * selected session's own directory.
 * @module @deepseek-ai/dsh/tui
 */

import { randomUUID } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import { loadLayeredEnv } from '@deepseek-ai/dsh-app-boot'
import { SessionId } from '@deepseek-ai/dsh-session'
import {
  MAIN_SESSION_ID_KEY,
  TUI_GOODBYE_MESSAGE_KEY,
  type MainSessionIdentity,
  type TuiResumeHost,
} from '@deepseek-ai/dsh-tui'
import { runProfile } from './profile-boot.ts'

const NAME = 'dsh'

/* v8 ignore start -- composition over the unit-tested profile-boot helpers;
   the CLI PTY smoke drives this path end to end */
/**
 * Run the interactive TUI from the invoking directory.
 * @param resumeSessionId - a persisted session id to resume, or `undefined` to
 * mint a fresh one; already parsed and non-empty-validated from `--resume`.
 * @param patchFiles - `--patch` overlay paths, in argv order, carried into a
 * resume handoff so the replacement boots the same composition.
 * @param args - inner arguments for the booted app, handed through `ctx.cmdlineArgs`.
 */
export async function runTui(
  resumeSessionId: string | undefined,
  patchFiles: readonly string[],
  args: readonly string[],
): Promise<void> {
  // Refuse pipes BEFORE booting: a compose-time throw inside the Loader tree
  // is logged per-entry rather than rethrown, so a piped launch would
  // otherwise settle into an idle UI-less process instead of exiting nonzero.
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    process.stderr.write(
      `${NAME}: the TUI requires stdin and stdout to be interactive TTYs; use \`${NAME} --profile headless "task"\` for pipes and automation\n`,
    )
    process.exit(1)
  }
  // Mint the fresh id here rather than in the app bundle: the exit line names
  // the session to resume, so the launcher must know it before the tree boots.
  const identity: MainSessionIdentity = resumeSessionId === undefined
    ? { id: SessionId(`main-session-${randomUUID()}`), resume: false }
    : { id: SessionId(resumeSessionId), resume: true }
  const goodbye = `To resume this session: ${NAME} tui --resume ${identity.id}`
  // The in-place `/resume` handoff re-execs `dsh` with a normalized `--resume`
  // flag, so the resumed process rehydrates through this same intake. The
  // selected session may belong to another workspace, so the handoff also
  // enters that directory. The host is offered only when Node exposes
  // `process.execve` and knows its own entry.
  const entry = process.argv[1]
  const execve = process.execve?.bind(process)
  const app: { current?: Context } = {}
  const resumeArgs = (sessionId: string): string[] => [
    'tui',
    `--resume=${sessionId}`,
    // The patch overlays must survive the handoff: resuming into a different
    // composition than the session was created in would silently change the agent.
    ...patchFiles.flatMap(path => ['--patch', path]),
  ]
  const resumeHost: TuiResumeHost | undefined = entry === undefined || execve === undefined ? undefined : {
    async handoff(sessionId, cwd): Promise<never> {
      const current = app.current
      if (current === undefined) throw new Error(`${NAME}: app boot has not completed`)
      const nextArgv = [
        process.execPath,
        ...process.execArgv,
        entry,
        ...resumeArgs(sessionId),
      ]
      // `execve` inherits the cwd, and the target session may belong to another
      // workspace. Enter it BEFORE teardown commits: an unreachable directory
      // (deleted, unreadable) must reject while the caller can still restore the
      // terminal, and a chdir after disposal would have no owner to report to.
      try {
        process.chdir(cwd)
      } catch (error) {
        throw new Error(`${NAME}: cannot resume in "${cwd}": ${String(error)}`)
      }
      try {
        await current.fiber.dispose()
        execve(process.execPath, nextArgv, process.env)
        throw new Error('process replacement returned unexpectedly')
      } catch (error) {
        process.stderr.write(`${NAME}: resume handoff failed after terminal release: ${String(error)}\n`)
        process.exit(1)
      }
    },
  }
  await runProfile({
    environment: loadLayeredEnv(NAME),
    profile: 'tui',
    patchFiles,
    args,
    prepare: (hostCtx) => {
      // The launcher owns session identity and the exit line: the app bundle
      // reads both from these slots, so no cordis.yml key can drop resume.
      app.current = hostCtx
      hostCtx.provide(MAIN_SESSION_ID_KEY, identity)
      hostCtx.provide(TUI_GOODBYE_MESSAGE_KEY, goodbye)
      if (resumeHost !== undefined) hostCtx.provide('tuiResumeHost', resumeHost)
    },
  })
}
/* v8 ignore stop */
