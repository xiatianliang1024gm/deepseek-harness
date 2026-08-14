# Agent Note: Web account balance chip

Status: implemented

English | [中文](2026-08-14-web-account-balance-chip.zh.md)

## Problem

The Web GUI gave the user no view of their DeepSeek account balance, so spending awareness required leaving the app for the platform console. The balance lives behind an API-key-authenticated endpoint, and the API key must never reach the browser.

## Decision

**One new `host.balance` RPC on the existing gateway** serves the DeepSeek balance endpoint server-side. The contract (`BalanceView`/`BalanceEntry`) mirrors the upstream payload 1:1 and rides the standard four-quadrant wire: map row, request/value schemas, unary route, `IApiClient` face, and the `AbstractApiClient` implementation — the compiler-locked tables force every position. The key resolves per call through the credentials seam under the default `DEEPSEEK_API_KEY` reference, falling back to the environment — the same source the `llm-deepseek` provider uses. Missing credentials and every upstream failure (non-ok status, malformed payload, unreachable endpoint) fold into `internal` with the diagnostic message; the method never throws.

**One new client plugin `@deepseek-ai/dsh-client-ui-balance` renders the read** as the `sidebar.footer.action` occupant (order 0, beside Settings at the sidebar foot). Wide renders a pill with the amount (`余额 ¥11.51`); the collapsed rail renders the currency symbol icon; a tooltip shows the full breakdown (total / top-up / grant). The snapshot lifecycle is component-local state; the inject face carries only `loadBalance`, which unwraps the RPC so the component never sees the transport.

## Alternatives considered

**Browser-side direct fetch.** Rejected because it would ship the API key to the browser; the key is a write-only secret in `.credentials.yaml`.

**A plain HTTP route outside the RPC gateway.** Rejected because the gateway is the typed client↔host contract with schema validation, the trust fence, and the compiler-locked method tables; a new surface would bypass all three.

**Serving the balance through an existing domain** (`credentials.describe` reports configured state, not the value). Rejected because no existing method carries the balance, and hiding a read inside a settings-like domain would misrepresent it.

## Consequences

The chip shows the account balance for the default DeepSeek reference and refreshes on mount and on click; it does not poll, so a balance that changes while the page stays open is stale until refreshed, and a deployment routing the LLM through another provider or credential reference shows the failure copy. The fixture API client answers a deterministic balance so keyless lanes render the same chip. No session event or projection is involved — the value is a host-side account read, so replay and the session log are unaffected.
