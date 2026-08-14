# @deepseek-ai/dsh-client-ui-pet

English | [中文](README.zh.md)

Pet overlay plugin: an animated petdex companion that floats over the workspace, switches pets, and reacts to the agent. The pet is an entry of the layout-owned shell.overlay list slot — additive, frame-wide, above every column — so it never blocks the app underneath and unloads with the entry.

The pet sprite follows the [petdex pet package format](https://github.com/crafter-station/petdex) (external spec): every pet is a pet.json plus a spritesheet atlas of 192×208 frames, 8 columns wide, one animation per row. The nine canonical states (idle, running-left/right, waving, jumping, failed, waiting, running, review) are rendered with pure CSS background-position keyframes over the atlas, same technique as the petdex gallery. Both classic 8×9 and v2 8×11 atlases work because sizing is width-only.

The catalog is pre-downloaded by the plugin's host half: at boot, the node half fetches the public petdex.dev/api/manifest endpoint (external protocol constant; Node fetch, no browser CORS) and serves it to the GUI same-origin at /petdex/manifest.json through the webserver route it registers. The picker fetches that same-origin mirror first and only falls back to petdex's cross-origin URLs when the route is absent, so the full ~4.5k-pet roster loads without ever crossing the CDN from the browser (its CORS headers vary by origin and edge). Until the download lands, a curated roster of well-known pets with pinned spritesheet URLs serves as the catalog and the offline fallback. The fetched catalog is cached in a non-persisted store (whole-value persistence would blow the localStorage quota); the selected slug and the pet placement persist under the dsh.ui.pet localStorage key.

Sprites go through the same host seam: the browser never hits assets.petdex.dev directly, because the CDN 403s browser requests via hotlink protection (it checks the Referer). A second webserver route, /petdex/sprites, serves the shipped local asset first (assets/sprite-v2.webp — Boba's v2 atlas, bundled with the package) and otherwise proxies the CDN server-side with an in-memory cache, so every pet's animation loads same-origin. The client resolves sprite URLs through spriteUrlOf: local assets win, CDN URLs are rewritten to the proxy path.

Interactions: click the pet to wave, double-click to jump, drag to move it (with a velocity throw that bounces off the viewport edges and plays the run states while airborne), and open the switcher panel with the paw button. The panel carries the current pet identity, one-shot animation buttons, and a searchable pet grid over the catalog. While the current session agent is working the pet waits (waiting); a pending interaction makes it wave.

Composition: the node half declares the webServer inject, registers the same-origin manifest route, and starts the boot-time download; the browser apply registers the dictionaries (pet locale namespace), creates one catalog store instance, and registers the overlay entry through ctx.slots.inject — the declaration belongs to ui-layout, so the contribution waits on it and unloads with it. The catalog store rides the inject hooks compartment (a bare observable the renderer binds into useCatalog); the persisted selection/placement store is the register exclusive store seat.

## Model Experience

None: the pet renders the local overlay; nothing here reaches a model request or changes what the model sees.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **The catalog download happens at host boot, not per user** — a GUI opened before the download lands shows the curated roster until the route warms (the handler fetches lazily as a backstop).
- **Reactions are one-shot with fixed durations** — there is no sustained manual state beyond the idle/running ambient.
- **No per-pet pet.json description shown** — the manifest row carries name/kind/submitter only; descriptions would need a second fetch per pet.
