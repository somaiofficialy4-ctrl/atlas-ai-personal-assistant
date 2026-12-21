# Batch 03 · d1af451

M1. Reviewed master, roadmap, agent rules, all batch specs, progress and guides, and the main, renderer, SQLite, provider and tool paths. Baseline 50/50. Gaps include portable recovery, persistent provenance, verified Google identity, voice cancellation, packaging and live acceptance. See COVERAGE.md for final mapping.

M2. Reports, multi-source retrieval, optional Wikipedia discovery, Google identity and revocation, paused mail jobs on account change, voice cancellation and screenshot region selection. Typecheck and original 50 tests passed before final region changes. Local probe found Tk and English eSpeak only. Vosk, Whisper CLI, Piper, Tesseract and Somali voice absent.

M3. Reviewed isolation, IPC, provider limits, scopes, pinned HTTPS, parsers, MCP and execution flow. Added native removal checks, chat prompt preview, stricter secret matching, trusted_schema off and screenshot Escape cancellation.

M4. Logical snapshot with a capped versioned manifest, SHA-256, exclusive publication and isolated relational validation followed by transactional replacement. 57/57 tests passed including corruption, interruptions, credential omission, path controls and forced mid-restore failure.

M5. Added scoped queries, indexes, search debounce, idle polling removal and voice timer cleanup. Combined task and chat query median fell from 20.72 ms to 2.89 ms over 30 local samples with 500 threads, 10,000 messages and 2,000 tasks. First build caught a Reports/reports path collision. Renamed the UI module to ReportPanel and rebuilt successfully.

M6. Typecheck, lint, 57 tests, build, Xvfb smoke and diff checks passed. Smoke now navigates 17 screens, denies restore in smoke and exercises voice stop. Chromium sandbox remains enabled.

M7. Built release/ai-personal-assistant_0.1.0-1_amd64.deb using the pinned runtime and two helpers. Corrected a desktop category hint. Final two builds matched SHA-256 149eceabff8bc2d19d96db7ca6888aa7f57022f18933e76a6d71fc09d2ffdb6b, 114,616,914 bytes. Desktop validation, tar ownership, modes, allowlist, payload hashes and checksum verification passed. APT simulation proposed only this package. Clean extraction passed its own Xvfb smoke. No OS installation performed.

M8. Added README, architecture review, [coverage](COVERAGE.md), [manual checklist](MANUAL-ACCEPTANCE.md), [runbook](BATCH-03-RUNBOOK.md) and [release notes](RELEASE.md). Reviewed 55 bundled JavaScript dependency manifests and license files plus runtime notice inclusion. Preliminary filename and common credential signature scan of 64 tracked and untracked source paths found no matches. Added portable files and OAuth JSON exclusions. Review is heuristic.

## Final checks · 2026-12-15

- npm run typecheck and npm run lint passed.
- npm test passed 58/58 including all original 50. Added eight tests for upgrades, recovery, reports, Google identity, cancellation, permissions, voice/crop boundaries and discovery.
- npm run build, npm run smoke and git diff --check passed. Smoke used isolated temporary data, mock generation and Xvfb with Electron sandbox enabled.
- npm run deb twice, checksum verification, apt-get simulation and clean extracted desktop smoke passed.
- Final npm run measure on Node 24.22.2 seeded 500 threads, 10,000 messages and 2,000 tasks in 61.36 ms. Thirty combined search and task reads measured median 3.30 ms and p95 9.44 ms. Snapshot took 349.05 ms and staged restore 430.54 ms. SQLite 2,936,832 bytes, backup 3,350,653 bytes, peak Node RSS 171,068 KiB, process CPU delta 1,110.86 ms. This excludes Electron and physical target acceptance.

All changes remain uncommitted from d1af451. No push, installation, real generation, Google actions or model downloads. External acceptance, live microphone and capture, native keyring, signed distribution, legal clearance, OS upgrade and private publication remain open. Optional mouse/keyboard control stays disabled.
