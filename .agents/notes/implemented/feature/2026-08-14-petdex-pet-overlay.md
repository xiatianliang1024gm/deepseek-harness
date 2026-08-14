# Agent Note: Petdex pet overlay — a floating animated companion in the web GUI

Status: implemented

English | [中文](2026-08-14-petdex-pet-overlay.zh.md)

## Problem

The [petdex](https://github.com/crafter-station/petdex) desktop app floats an animated pet that reacts to the coding agent, and its public gallery exposes every pet as a spritesheet atlas. The dsh web GUI had no companion surface: the ui-layout `shell.overlay` list slot exists precisely for frame-wide additive entries (badges, toasts), but nothing shipped there, and the conversation surface had no playful, animated presence.

## Decision

A new client plugin package `@deepseek-ai/dsh-client-ui-pet` registers one additive entry (`ui-pet.floater`) into the ui-layout `shell.overlay` list slot. The entry renders the selected pet's spritesheet as a pure-CSS background-position keyframe animation over the petdex atlas geometry (192×208 frames, 8 columns, one animation row per state), so both classic 8×9 and v2 8×11 atlases work unchanged. The nine canonical petdex states (idle, running-left/right, waving, jumping, failed, waiting, running, review) are the shared state table.

The catalog is pre-downloaded by the plugin's host half: the node half declares the `webServer` inject, registers the same-origin route `/petdex/manifest.json` on the webserver, and fetches the public `petdex.dev/api/manifest` endpoint (external protocol constant; Node fetch, no browser CORS) at boot, serving the cached JSON to the GUI. The picker fetches the same-origin mirror first and only falls back to petdex's cross-origin URLs when the route is absent — the full ~4.5k-pet roster loads without crossing the CDN from the browser, whose CORS headers vary by origin and edge. Until the download lands, a curated roster of well-known pets with pinned spritesheet URLs is the catalog and the offline fallback. The fetched catalog rides a non-persisted catalog store (whole-value persistence would blow the localStorage quota) handed to the entry through the inject `hooks` compartment, so the picker subscribes through the framework's one binding machinery (`useCatalog`). The selected slug and the pet's placement persist in the entry's exclusive store under the `dsh.ui.pet` localStorage key.

Sprites use the same host seam: the CDN 403s browser requests via hotlink protection (it checks the Referer), so the browser never loads `assets.petdex.dev` directly. The node half registers a second route, `/petdex/sprites`, that serves the shipped local asset first (Boba's v2 atlas under `assets/`, bundled with the package) and otherwise proxies the CDN server-side with an in-memory cache. The client resolves every sprite URL through `spriteUrlOf`: local assets win, CDN URLs are rewritten to the proxy path.

Interactions: click waves, double-click jumps, drag moves the pet (with a velocity throw that bounces off viewport edges and plays the run states while airborne), and the paw button opens a switcher panel carrying the pet identity, one-shot animation buttons, and a searchable pet grid. The pet reacts to the current session through the global `useSessions` seat: while the agent works it waits, and a pending interaction makes it wave.

Registration goes through `ctx.slots.inject('shell.overlay', ...)`: the slot declaration belongs to ui-layout, whose activation order is unconstrained, so the contribution waits on the declaration and unloads with it.

## Alternatives considered

- **A dedicated sidebar section**: rejected — `shell.overlay` is the frame-wide additive seat by contract; a sidebar entry would compete with the workspace browser instead of floating above it.
- **Bundled local pet sprites**: rejected — the manifest is the documented stable surface of an external service; local copies would rot and defeat the gallery's purpose.
- **Catalog inside the persisted store**: rejected — whole-value persistence would blow the localStorage quota with the ~1.6 MB manifest; the catalog rides the inject hooks compartment as a deliberately non-persisted store.
- **Direct `slots.register` into `shell.overlay`**: rejected — registering into an undeclared slot fails at load, and ui-layout's apply order is unconstrained; `slots.inject` waits on the actual declaration and reruns after redeclaration.
- **Browser fetches petdex's CDN directly (lazy manifest)**: rejected — `petdex.dev` serves no reliable `Access-Control-Allow-Origin` to browser origins (the redirect target on `assets.petdex.dev` varies by origin and edge), so the lazy browser fetch is blocked by CORS; the host pre-downloads once and serves same-origin instead.
- **Inline the manifest snapshot into the client bundle**: rejected — a trimmed snapshot is ~850 KB, roughly doubling the GUI's initial JS load, and it rots until regenerated; the host pre-download keeps the bundle small and the roster current.
- **Let the browser load sprites from the CDN**: rejected — `assets.petdex.dev` enforces hotlink protection and 403s browser requests (Referer check), so every sprite needed a same-origin path too; the host serves the shipped local asset and proxies the rest server-side.

## Consequences

- The GUI gains a playful, frame-wide companion without touching any column surface: the entry is additive, click-through by the layer contract, and unloads with its fiber.
- Pet content is always current and CORS-free: the host pre-downloads the live public manifest at boot and serves it same-origin, with a curated offline fallback that keeps the feature working without network access.
- The pre-download requires the host webserver: the node half declares the `webServer` inject, so the same-origin route exists only in web compositions (the browser falls back to the cross-origin URLs and then the curated roster when it is absent).
- The sprite renderer is a pure presentation component over the petdex atlas format, so any petdex pet — current or future — renders without code changes.
- The implementation follows the slot system's data-boundary discipline (stores for shared/surviving state, inject hooks for the registrant-private catalog, local state for reactions and drag), and every geometry/physics/state helper is a pure exported function with direct unit coverage.
