# Batch 02 desktop guide

Use the [Batch 01 setup and free-route checks](BATCH-01-RUNBOOK.md). From the project root on Linux with Node 24, npm 12 and the pinned dependencies, run `npm run build` then `npm start`. Keep the source tree including both Python helpers. No new npm packages, services, model downloads or installer are required. Do not enable billing or use an account or gateway that can incur charges.

## Upgrade and local privacy

Close all instances before upgrading. Preserve a private copy of the closed application data before opening an existing database. This is a forward-only schema change. Reopening schema 5 with the baseline application is unsupported.

| SQLite user_version | Change |
| --- | --- |
| 1 | Existing conversations, messages, memories, settings, encrypted keys and usage |
| 2 | Tasks, reminder state, completion history and due reminder index |
| 3 | Agent and schedule execution log |
| 4 | Schedules and next-run index |
| 5 | Distinct existing project names promoted to projects and task grouping index |

Store runs all outstanding steps and version updates in a single immediate transaction. A failure rolls back the upgrade. A newer schema is rejected. Restart marks running executions and streaming usage interrupted. Retries keep the old answer until successful replacement. No automatic replay occurs.

SQLite data including task names, search goals, schedule URLs and reports is local **plaintext**. Protect the OS account and disk. Client secrets and OAuth tokens use the existing encrypted keys table with a supported libsecret or KWallet backend. Imported client JSON stays wherever the user placed it. Keep it outside this project. Secret detection is heuristic. Never put credentials, signed URLs or private data in task titles, goals, research links or tool arguments.

## Tasks and schedules

- Create projects and tasks under Tasks. Typing a new project also creates it. Rename applies to its tasks. Project deletion ungroups tasks. Task deletion removes its completion history. Both require native confirmation. Search titles and projects, page through tasks, edit deadlines, and complete or reopen items. The dashboard shows open and overdue counts.
- Set a separate reminder time to receive a generic task-number notification. Atlas checks every 30 seconds while open, up to ten reminders per check. A reminder is marked after requesting a supported desktop notification. Unsupported notifications leave it pending. Actual desktop delivery is not guaranteed. Changing its time rearms it. Check Tasks for due reminders.
- Under Schedules choose a daily or weekly interval and first local date/time. Report counts completions, open and overdue items. Deadlines lists up to 15 pending deadlines through the next interval. Jobs and Scholarships use a public page and keywords. Mail uses a Gmail query. External checks ask each time before reading and storing excerpts or message IDs. No automatic sends, calendar edits or model calls.
- Keep Atlas and required services running. There is no cloud worker. At most 50 schedules are stored. One due check starts per idle tick. Intervals are fixed 24 or 168 hours and may move across daylight saving changes. Missed occurrences coalesce. The next time and running log entry commit together before work starts. Declines and failures consume that occurrence. Stop all cancels active work. Edit, pause, resume or cancel future occurrences separately.
- Agents and Schedules show the latest 20 runs. The database retains up to 200. Clear all run history removes saved results too. Cancelling a schedule leaves previous reports available.

## Google setup and permissions

Only use a trusted, free, unbilled project. Configure a Desktop application client with Gmail and/or Google Calendar enabled and the intended account eligible for consent. Refer to [Google desktop authorization](https://developers.google.com/identity/protocols/oauth2/native-app). No client is bundled.

1. In Google, select the minimum permissions needed. Read mail uses gmail.readonly, send uses gmail.send, read calendar uses calendar.events.readonly and event management uses calendar.events. Management includes read. Connect replaces the single local account on success.
2. Approve, choose the desktop client JSON with an installed section, and complete consent in the system browser. The main process uses random state, PKCE S256 and a temporary IPv4 loopback listener. Missing scopes or refresh token fail closed. Saved locally indicates stored access only. Expiry triggers refresh before the next operation. Temporary refresh failures and cancellation preserve saved credentials. An invalid grant or an API response with HTTP 401 clears local access and requires reconnecting. Disconnect removes local access. Revoke the grant separately in Google account settings.
3. Approve a Gmail search and copy one of up to five IDs into Read and summarize. The summary is the Gmail snippet. Inline plain text is bounded. HTML-only messages may have only a snippet. Compose and edit a single-recipient plain text draft locally before approving send. Drafts are transient and leave no Gmail draft. Attachments and multipart composition are unsupported.
4. List up to 15 upcoming primary-calendar events. Use a blank ID to create or an existing ID to update title and times or delete. Input uses local time and approval shows UTC. Verify IDs and the intended account before accepting. Atlas does not yet display the verified Google account identity. A lost response or stop cannot undo an accepted change. Check remote state before retrying.

## Research, files and agents

Library retrieves a user-supplied public HTTPS URL on port 443. Use public pages you may read, including university, job and scholarship listings. The client validates IPv4 DNS answers and pins an approved address. It rejects literal, private and reserved destinations, redirects, non-text responses and compressed encodings. A 15-second network timeout and 512,000-byte ceiling apply. No search index, JavaScript browsing, authentication, paywall bypass or IPv6-only retrieval. Results cite the URL, UTC time and extracted passages. They are unverified source material.

Import a regular file up to 5 MiB via the native picker. TXT and Markdown use UTF-8. The fixed isolated system Python 3 helper reads DOCX paragraphs, PPTX slide text, XLSX values and PDF text through installed libpoppler-glib.so.8. Limits include 100 PDF pages, 8 MB selected Office XML, 200,000 extracted characters, 256 MiB helper address space and 8 seconds wall time. Keep system parsers patched. Isolation and resource limits do not sandbox a compromised native parser. Avoid hostile files. Scanned pages, OCR, legacy binary Office, password protection, layout and formula calculation are unsupported.

Local summary and Q&A select passages by keyword. Append results to the editor and export to a new TXT or MD file before navigating away. No existing file is overwritten. Optional AI analysis sends the question and up to 3,000 characters only after preview and approval, using the configured Batch 01 free route, limits and usage accounting. No chat history, profile or memory is added. Check generated analysis against the original.

Agents shows the plan for Research, Job Search, Scholarship, Email, Document, Productivity and Computer Assistance. Email searches and reads the first match with separate approvals. Productivity ranks up to 40 tasks. Each plan has at most three steps and a two-minute cancellation signal. Native file pickers may need manual dismissal. Results are plain text. Manual runs retain execution metadata, while scheduled results retain up to 4,000 characters locally. External text cannot dispatch commands, change a plan, approve a request or call another agent.

## Tools and screen privacy

Register a trusted free server at http://127.0.0.1:PORT/mcp using a port from 1024 to 65535. Only one registration is active. Atlas supports a subset of [MCP Streamable HTTP](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports) with version 2025-06-18 and JSON responses. It initializes a session and checks the first tool list on each connection. Supported names are add, multiply, get_time, get_weather and lookup_definition. Choose one declared read-only tool. Enter a flat JSON object following the displayed types. Up to eight primitive arguments and bounded text results are supported. Extra fields, unsupported schema features, SSE, stdio, arbitrary commands, authentication and write tools are unsupported. Session termination uses a best-effort DELETE request when a session ID is available. Forget server removes registration. Server declarations cannot prove actual behavior or cost. Only use independently verified local servers.

Computer Assistance requires one X11 display. Hide private content before approving. Review the single reduced screenshot locally and close the preview to continue. Only brightness and contrast statistics enter the result. Optional AI receives those statistics and the goal after separate approval. No image upload, vision recognition, background capture, mouse or keyboard injection. Use Cancel in a modal or Stop all in the main window. No approval is transferable to a later run.

## Manual acceptance outstanding

- Test native dialog previews, cancellation, screen layout, project changes, notifications after sleep, weekly timing and low-memory performance on the target laptop.
- With a disposable keyring and explicitly verified unbilled test account, check browser return, partial consent, locked storage, revoke, reconnect, Gmail and calendar read paths. Only test real sends or calendar mutations with explicit authorization and disposable recipients/events.
- Check an authorized public source, representative non-sensitive documents and exports, and a trusted free MCP server. Verify decline, timeout, interruption, malformed responses and no replay.
- On a single X11 display verify screenshot preview and rejection. Recheck voice press/release, rapid reactivation, device loss, speech language availability and shutdown. Batch 01 live model and microphone checks remain outstanding.
