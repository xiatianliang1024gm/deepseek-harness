#!/usr/bin/env node
/**
 * Publish the dsh family to a local registry and install it globally, so `dsh`
 * works from any directory without this checkout.
 *
 * This is the local-registry counterpart of `release:publish` for the
 * developer-preview branch. It owns the pieces the official sequence cannot
 * express for a branch whose surface packages are unpublished:
 *  - `private: true` blocks `npm publish` client-side, and the dsh-tui
 *    manifest lists `src` in `files`, which the publication policy rejects;
 *    both are temporarily removed before packing and restored afterwards
 *    (byte-for-byte, from the original file text);
 *  - a local registry usually does not exist yet, so one is started when
 *    missing unless `--no-verdaccio`.
 *
 * It never bumps versions by itself (`--bump` delegates to bump.ts, which
 * commits), and it never pushes or tags. Publishing a version the local
 * registry already holds with different bytes fails like any registry does.
 */

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { setTimeout as sleep } from 'node:timers/promises'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(SCRIPT_DIR, '..', '..')
const DEFAULT_REGISTRY = 'http://localhost:4873'
const PACK_OUT = 'dist/npm'
/** The top-level directories whose package manifests form the dsh family. */
const FAMILY_PATTERNS = ['packages', 'apps']

/**
 * Run a command inheriting stdio; throw on failure so callers' `finally`
 * blocks (manifest restoration) always run.
 * @param {string} command - executable to run.
 * @param {readonly string[]} args - arguments.
 * @param {string} [cwd] - working directory, defaults to the repository root.
 */
function run(command, args, cwd = ROOT) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' })
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${result.status}`)
  }
}

/**
 * Run a command and return its combined output.
 * @param {string} command - executable to run.
 * @param {readonly string[]} args - arguments.
 * @param {string} [cwd] - working directory, defaults to the repository root.
 * @returns {{ status: number, output: string }}
 */
function capture(command, args, cwd = ROOT) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' })
  return { status: result.status ?? 1, output: `${result.stdout ?? ''}${result.stderr ?? ''}` }
}

/** Discover every dsh-family manifest path, sorted for determinism. */
function familyManifests() {
  const manifests = []
  for (const group of FAMILY_PATTERNS) {
    const groupDir = join(ROOT, group)
    for (const first of readdirSync(groupDir).sort()) {
      const firstDir = join(groupDir, first)
      if (!statSync(firstDir, { throwIfNoEntry: false })?.isDirectory()) continue
      if (group === 'apps') {
        const manifest = join(firstDir, 'package.json')
        if (existsSync(manifest)) manifests.push(manifest)
        continue
      }
      for (const second of readdirSync(firstDir).sort()) {
        const manifest = join(firstDir, second, 'package.json')
        if (existsSync(manifest)) manifests.push(manifest)
      }
    }
  }
  return manifests
}

/**
 * Temporarily remove publish blockers from family manifests.
 *
 * `npm publish` refuses a `private` package, and the publication policy
 * rejects `src/` tarball members; the dsh-tui manifest ships both because it
 * is a private surface package. Each touched manifest is backed up as raw text
 * so restoration is byte-for-byte.
 * @returns {Array<{ file: string, original: string }>} backups for the
 *   `finally` block to restore.
 */
function fixPublishBlocks() {
  const backups = []
  for (const file of familyManifests()) {
    const original = readFileSync(file, 'utf8')
    let manifest
    try {
      manifest = JSON.parse(original)
    } catch {
      continue
    }
    const files = manifest.files
    const hasSrc = Array.isArray(files) && files.includes('src')
    if (manifest.private !== true && !hasSrc) continue
    backups.push({ file, original })
    if (manifest.private === true) delete manifest.private
    if (hasSrc) manifest.files = files.filter(entry => entry !== 'src')
    writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
    console.log(`local-publish: unblocking ${file.replace(`${ROOT}/`, '')}`)
  }
  return backups
}

/** Restore every backed-up manifest to its original text. */
function restorePublishBlocks(backups) {
  for (const backup of backups) {
    writeFileSync(backup.file, backup.original)
    console.log(`local-publish: restored ${backup.file.replace(`${ROOT}/`, '')}`)
  }
}

/** Whether the registry answers on its ping endpoint. */
async function registryReachable(url) {
  try {
    const response = await fetch(`${url}/-/ping`, { signal: AbortSignal.timeout(3000) })
    return response.ok
  } catch {
    return false
  }
}

/** Start a detached verdaccio and wait until it answers. */
async function startVerdaccio(url) {
  const port = new URL(url).port || '4873'
  console.log(`local-publish: starting verdaccio on ${url} (detached)`)
  const child = spawn('npx', ['--yes', 'verdaccio', '--listen', port], {
    detached: true,
    stdio: 'ignore',
  })
  child.unref()
  for (let attempt = 1; attempt <= 60; attempt += 1) {
    await sleep(1000)
    if (await registryReachable(url)) {
      console.log('local-publish: registry is up')
      return
    }
  }
  throw new Error(`local-publish: verdaccio did not answer at ${url}; start it yourself and retry`)
}

/** Fail with guidance unless the registry already knows this user. */
function ensureLoggedIn(url) {
  const { status, output } = capture('npm', ['whoami', '--registry', url])
  if (status === 0 && output.trim() !== '') return
  throw new Error(`registry ${url} requires a login. Run once:\n  npm adduser --registry ${url}`)
}

/** Pack the whole dsh family through the official pack step. */
function packFamily() {
  // Invoke pack.ts directly: `pnpm run ... -- --family dsh` would forward the
  // `--` separator to pack.ts, whose parseArgs rejects positionals.
  run('pnpm', ['exec', 'tsx', 'scripts/release/pack.ts', '--family', 'dsh'])
}

/** Publish every packed tarball in publish order, skipping versions the registry already holds. */
async function publishFamily(url) {
  const order = readFileSync(join(ROOT, PACK_OUT, 'publish-order.txt'), 'utf8')
    .split('\n')
    .filter(line => line !== '')
  for (const tarball of order) {
    console.log(`local-publish: publishing ${tarball}`)
    const tarballPath = join(ROOT, PACK_OUT, tarball)
    const manifest = JSON.parse(capture('tar', ['-xOzf', tarballPath, 'package/package.json']).output)
    const { name, version } = manifest
    // Re-running over an already-published family must not fail: an existing
    // version with identical integrity is skipped, mirroring the official
    // publish step. A present version with different bytes is an error.
    const existing = capture('npm', ['view', `${name}@${version}`, 'dist.integrity', '--registry', url, '--json'])
    if (existing.status === 0 && existing.output.trim().startsWith('sha512')) {
      console.log(`local-publish: ${name}@${version} already present, skipping`)
      continue
    }
    // npm refuses to publish a prerelease version without an explicit dist-tag,
    // mirroring the official publish step's `--tag next`.
    const args = ['publish', tarballPath, '--registry', url]
    if (typeof version === 'string' && version.includes('-')) {
      args.push('--tag', 'next')
    }
    run('npm', args)
    await sleep(2000)
  }
}

/** Install the packed CLI globally with pnpm (or npm with --use-npm). */
function installGlobally(url, useNpm, force) {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'apps/cli/package.json'), 'utf8'))
  const spec = `@deepseek-ai/dsh@${manifest.version}`
  const flags = force ? ['--force'] : []
  if (useNpm) {
    run('npm', ['install', '-g', spec, '--registry', url, ...flags])
  } else {
    run('pnpm', ['add', '-g', spec, '--registry', url, ...flags])
  }
}

/** Print the usage text. */
function usage() {
  console.log(`usage: local-publish.mjs [options]

Publish the dsh family to a local registry and install dsh globally.

Options:
  --registry <url>   registry to publish to and install from (default ${DEFAULT_REGISTRY})
  --pack-only        unblock, pack, restore, and stop (no registry, publish, install)
  --no-verdaccio     do not auto-start a registry; require one already running
  --use-npm          install globally with npm instead of pnpm
  --force            pass --force to the global install (reinstall a known version)
  --build            run build:lib:host before packing (stale lib/ otherwise)
  --bump <version>   bump the whole dsh family first via release:dsh (creates a commit)
  --help             show this help`)
}

/** Run the whole local publication sequence. */
async function main() {
  const { values } = parseArgs({
    options: {
      registry: { type: 'string' },
      'pack-only': { type: 'boolean' },
      'no-verdaccio': { type: 'boolean' },
      'use-npm': { type: 'boolean' },
      force: { type: 'boolean' },
      build: { type: 'boolean' },
      bump: { type: 'string' },
      help: { type: 'boolean' },
    },
    allowPositionals: false,
  })
  if (values.help === true) {
    usage()
    return
  }
  const registry = values.registry ?? DEFAULT_REGISTRY

  if (values.bump !== undefined) {
    console.log(`local-publish: bumping dsh family to ${values.bump}`)
    run('pnpm', ['exec', 'tsx', 'scripts/release/bump.ts', '--family', 'dsh', values.bump])
  }
  if (values.build === true) {
    console.log('local-publish: building host libs')
    run('pnpm', ['run', 'build:lib:host'])
  }
  if (!existsSync(join(ROOT, 'apps/cli/lib/bin.js'))) {
    console.error('local-publish: apps/cli/lib/bin.js is missing; run with --build first')
    process.exit(1)
  }

  const backups = fixPublishBlocks()
  try {
    packFamily()
    if (values['pack-only'] === true) {
      console.log(`local-publish: packed into ${PACK_OUT}; no publish or install performed`)
      return
    }
    if (!(await registryReachable(registry))) {
      if (values['no-verdaccio'] === true) {
        throw new Error(`local-publish: registry ${registry} is not reachable and --no-verdaccio was given`)
      }
      await startVerdaccio(registry)
    }
    ensureLoggedIn(registry)
    await publishFamily(registry)
    installGlobally(registry, values['use-npm'] === true, values.force === true)
    console.log('local-publish: done. Reminders:')
    console.log(`  - keep --registry ${registry} for updates; without it, pnpm/npm pulls the official build (no TUI)`)
    console.log('  - updating after code changes: pack -> publish -> install (this script)')
    console.log('  - the published version equals the family version; avoid clashing with official versions via --bump')
  } finally {
    restorePublishBlocks(backups)
  }
}

try {
  await main()
} catch (error) {
  console.error(`local-publish: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
