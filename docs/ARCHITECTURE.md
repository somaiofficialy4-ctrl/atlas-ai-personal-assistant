# Architecture and security review

## Processes and permissions

The Electron main process owns single-instance startup, SQLite, native dialogs, network clients, a temporary Google callback listener, helper processes and the schedule timer. The renderer receives a command bridge and streamed chat text. It has no Node integration. Preload is isolated. Main requires the expected webContents, main frame and file URL and validates strict discriminated Zod objects. See main.ts, contracts.ts, actions.ts, bridge.ts and preload.ts.

The renderer CSP denies network connections, scripts from outside the app, remote images, frames, objects, forms and base changes. Microphone access requires one short-lived grant for main-frame audio. The screen preview has a separate restrictive data document, no bridge and no navigation. External data appears as plain text or restricted chat Markdown. Only fixed Google authorization URLs go to the system browser.

The main process holds approval parameters for the lifetime of one operation. The caller cannot submit an approval token or trigger an internal scheduler tick. Work serializes operations, permits list and halt during work, and checks abort after confirmation. Chat, key and microphone prompts have separate invalidation on lifecycle changes. Stop all aborts provider, pending approval, helper and work operations and releases the local recorder. Escape cancels screenshot review. Native pickers can require dismissal. Aborting a dispatched remote mutation cannot guarantee rollback.

## Storage and execution

Store owns the schema and transactional upgrade chain. Schema 6 adds findings and query indexes. Existing rows stay in place. Provider secrets and Google credentials are separately encrypted in keys. API usage and cooldowns are independent of conversation deletion. App data has restrictive creation permissions. No application telemetry is configured.

Service enforces a single provider operation, verified routes, bounded context, output, quota and cooldowns. Cloud adapters use fixed hosts and allowlisted models. Billing and local gateway routing are operator attestations. No provider discovery automatically activates a route. Isolated analysis omits chat history, profile and memory. Untrusted text can still mislead a model or user. No model response drives a tool dispatcher. Sending pasted material or using a chat draft requires user review.

Work dispatches typed operations to Google, research, MCP and the seven fixed agent plans. Scheduled work claims its occurrence and creates its log in one transaction. Schedules run only while open. Changing Google credentials pauses mail schedules. Existing results and user-authored queries stay on the device. This is a single-user application, not a multi-account security boundary. Switch only between accounts authorized for the same local OS user.

## Audit findings and residual exposure

| Area | Control and remaining boundary |
|---|---|
| Deletion and consent | Added main-process confirmation for conversation, memory and provider key removal, prompt preview and restore approval. OS dialogs must be checked on the target display. |
| Google | Optional verified account email stays in encrypted account state. PKCE, state, loopback host checks, selected scopes and app-side permission gating remain. Switching does not revoke the previous grant. Provider responses and real keyrings need acceptance. |
| Public retrieval | All resolved IPv4 answers are checked, one is pinned with original TLS hostname, and redirects, alternate ports and compressed bodies are rejected. This cannot police what a public server does upstream. DNS resolution itself can outlive cancellation. |
| MCP | Only dedicated loopback JSON tools with supported primitive schemas, read-only hints and explicit approval. A malicious local server could lie about its behavior. No server is started by Atlas. |
| Document parser | Fixed isolated Python entry point, no shell, native selection, regular files, size, CPU, time and memory caps. No Office macros. Poppler and Python need system patches. Python isolated mode is not a kernel sandbox. |
| Privacy | Secret detection is heuristic. Do not enter arbitrary credentials in free text. Database, reports, exports, backups and clipboard are outside vault encryption. Secure delete cannot erase prior copies or filesystem snapshots. |
| Restore | Only application-defined tables and columns enter a fresh in-memory database. No imported SQL or SQLite file is executed. Version, digest, row and relationship checks precede confirmation. SHA-256 detects corruption but gives no proof of authorship. Review imported instructions before use. |
| Resource limits | History pages, bounded run retention and scoped queries limit active memory. No automatic deletion of personal chats or findings. Check free disk in System Health. Synchronous SQLite work can briefly block UI events. |
| Packaging | Runtime files, build graph outputs and two fixed Python helpers are allowlisted. No privileged helper, system service or installation hook. Chromium needs working Linux namespace sandbox support. Verify against [Electron sandbox guidance](https://www.electronjs.org/docs/latest/tutorial/sandbox). |

The review covered the source and local tests. It does not certify absence of vulnerabilities, current upstream CVEs, free billing eligibility or legal clearance.
