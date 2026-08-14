# @deepseek-ai/dsh-client-ui-balance

English | [中文](README.zh.md)

Balance chip plugin, browser half: the `sidebar.footer.action` occupant (order 0, beside Settings at the sidebar foot) showing the DeepSeek account balance behind the configured API key. The chip fetches `host.balance` on mount and refreshes on click; wide renders a pill with the amount (e.g. `余额 ¥11.51`), the collapsed rail renders the currency symbol icon, and a tooltip shows the full breakdown (total / top-up / grant). A failed read renders the failure copy and keeps the refresh affordance; the gateway message rides the tooltip.

The snapshot lifecycle is component-local state; the inject face carries only the one wire read (`loadBalance`), which unwraps the RPC so the component never sees the transport. The key resolves host-side through the credentials seam under the default `DEEPSEEK_API_KEY` reference (fallback: the environment) — the same source the DeepSeek LLM provider uses.

The `/client` exports are the plugin body (`apply`/`inject`), the `BalanceChip` component, and the injected read face types.

## Model Experience

None, as the plugin renders a host-side account read; nothing here reaches a model request.

#### KV Cache effect

None; this package neither assembles nor sends a provider request.

## Known Limitations and Deferred Work

- **DeepSeek-account specific** — the read targets the DeepSeek balance endpoint with the default `DEEPSEEK_API_KEY` reference; a deployment routing the LLM through another provider or credential reference shows the failure copy.
- **Manual refresh only** — the chip fetches on mount and on click; it does not poll, so a balance that changes while the page stays open is stale until refreshed.
