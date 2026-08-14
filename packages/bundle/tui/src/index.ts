/**
 * @deepseek-ai/dsh-tui-app — the terminal-surface bundle's runtime glue
 * plugin plus the bundle patch (`cordis.patch.yml`, declared by the
 * `dsh.bundle.patch` manifest field). The patch disables the base's
 * process-wide agent-plane rows (the single TUI session composes its
 * model-facing set from an agent preset, exactly as the Web surface does) and
 * mounts the terminal-only rows: the preset roster, the `/resume` projection
 * stack, terminal-multiplexer context, the keyboard ask-user provider, and
 * the `@deepseek-ai/dsh-tui` surface itself.
 *
 * This plugin owns the one thing config cannot: creating the launcher-bound
 * `main` session with its preset mounted in the agent factory's pre-publication
 * `setup` hook (the one supported composition call site), mirroring the
 * api-proxy's `composeAgent`. It reads the launcher-provided identity
 * ({@link MAIN_SESSION_ID_KEY}) and resumes the session under the preset its
 * history recorded, or creates it fresh under the roster default.
 * @module @deepseek-ai/dsh-tui-app
 */

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { AgentOptions } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-agent-default-model'
import type {} from '@deepseek-ai/dsh-agent-loop'
import { resolveSessionPreset } from '@deepseek-ai/dsh-agent-presets'
import type { AgentPresets } from '@deepseek-ai/dsh-agent-presets'
import { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-session-query'
import { MAIN_SESSION_ID_KEY } from '@deepseek-ai/dsh-tui'
import type { MainSessionIdentity } from '@deepseek-ai/dsh-tui'
// Empty type import carries the loader Context merge for the settlement await.
import type {} from '@deepseek-ai/cordis-plugin-loader'

/** Stable Cordis plugin name. */
export const name = 'tui-app'

/** Core services required before the main session can be composed. */
export const inject = ['agentDefaultModel', 'agents', 'sessions']

/** Plugin config: how the single `main` session is composed. */
export interface Config {
  /**
   * Agent-preset id the main session is composed from when no history records
   * one; absent resolves the roster's default (the shipped `standard`).
   */
  preset?: string
}

export const Config: z<Config> = z.object({
  preset: z.string(),
})

/** The composed `main` session's creation fact and pre-publication setup. */
interface MainSessionComposition {
  /** The resolved preset id, recorded on a fresh session's header when a roster exists. */
  agentPreset: string | undefined
  /** Factory setup that mounts the preset under the agent's scope before publication. */
  setup: (agentCtx: Context) => Promise<void>
}

/**
 * Resolve the preset the main session composes from and the setup that mounts
 * it. The id is resolved BEFORE the session exists (the creation header
 * snapshots `meta` before asynchronous setup begins), and mounting happens in
 * setup, where a failure rolls the whole creation back. A composition with no
 * preset roster mounts nothing — the agent then reads the host composition,
 * which for the shipped bundle is the deliberately empty agent plane.
 * @param ctx - the booted root context.
 * @param config - this plugin's preset selection.
 * @param presetId - the preset to compose, or `undefined` for the roster default.
 * @returns the recorded preset id (absent without a roster) and the setup callback.
 */
async function composeMainSession(
  ctx: Context,
  config: Config,
  presetId: string | undefined,
): Promise<MainSessionComposition> {
  const presets: AgentPresets | undefined = ctx.get('agentPresets')
  if (presets === undefined) {
    return { agentPreset: undefined, setup: () => Promise.resolve() }
  }
  const resolved = await presets.resolve(presetId ?? config.preset)
  return {
    agentPreset: resolved.id,
    setup: async (agentCtx: Context) => {
      await presets.mount(agentCtx, resolved.id)
    },
  }
}

/**
 * The preset a persisted session's history was produced under, or `undefined`
 * when the session records none (a session created before a roster existed).
 * Read cold so a resume rebuilds the same composition its turns ran on.
 * @param ctx - the booted root context.
 * @param sessionId - the persisted session identity.
 * @returns the recorded preset id, or `undefined` when none is recorded.
 */
async function storedPresetOf(ctx: Context, sessionId: SessionId): Promise<string | undefined> {
  const query = ctx.get('sessionQuery')
  if (query === undefined) return undefined
  try {
    const snapshot = await query.readSession(sessionId)
    return resolveSessionPreset({ header: snapshot.session, events: snapshot.events })
  } catch {
    // An unreadable log fails loud in the resume below; here the recorded
    // preset is merely unknown, so the roster default stands in.
    return undefined
  }
}

/**
 * Create or resume the launcher-bound `main` session once the whole tree has
 * settled, so the preset roster, session-query corpus, and persistence are all
 * mounted before the agent's setup resolves them. Runs detached from the
 * entry fiber (the loader's settlement await must not deadlock on itself);
 * a failure is reported on the identity-bound signal the TUI surface waits
 * for, which writes the terminal error and exits.
 * @param ctx - plugin context carrying the core services.
 * @param config - validated {@link Config}.
 * @param sessionId - the launcher-fixed session identity.
 */
async function composeMainAgent(ctx: Context, config: Config, sessionId: SessionId): Promise<void> {
  // Loader siblings mount concurrently. Await the complete application before
  // composing an Agent so its preset, adapters, and registries are not
  // half-mounted.
  await ctx.get('loader')?.await()
  const agents = ctx.get('agents')
  const defaultModel = ctx.get('agentDefaultModel')
  // Early process shutdown can dispose the tree while settlement is pending.
  if (agents === undefined || defaultModel === undefined) return

  const identity: MainSessionIdentity | undefined = ctx.get(MAIN_SESSION_ID_KEY)
  const selection = defaultModel.currentSelection()
  const agentOptions: AgentOptions = { provider: selection.provider, model: selection.model }

  if (identity !== undefined && identity.resume) {
    const storedPreset = await storedPresetOf(ctx, sessionId)
    const composition = await composeMainSession(ctx, config, storedPreset)
    await agents.resume({
      resumeSessionId: sessionId,
      agentOptions,
      setup: composition.setup,
    })
    return
  }
  const composition = await composeMainSession(ctx, config, undefined)
  await agents.create({
    sessionId,
    agentOptions,
    meta: {
      cwd: process.cwd(),
      ...composition.agentPreset === undefined ? {} : { agentPreset: composition.agentPreset },
    },
    setup: composition.setup,
  })
}

/**
 * Mount the runtime glue.
 * @param ctx - plugin context carrying the core services.
 * @param config - validated {@link Config}.
 */
export function apply(ctx: Context, config: Config): void {
  const sessionId = ctx.get(MAIN_SESSION_ID_KEY)?.id ?? SessionId('main')
  void composeMainAgent(ctx, config, sessionId).catch((error: unknown) => {
    // The TUI's mountTui waits on this identity-bound signal: reporting the
    // failure there writes it to the terminal and exits instead of leaving an
    // idle terminal waiting for an agent that never appears.
    ctx.emit('agent-loop/config-start-failed', { sessionId, error })
  })
}
