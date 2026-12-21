# Atlas AI Personal Assistant

Private Linux amd64 desktop release candidate for local chat history, memory, voice, tasks, Google integrations, cited research, documents and bounded agents. Strict Free Mode is always on. No account or model is needed for local tasks, notes, reports, document extracts or history.

Use Node 24, npm 12 and system Python 3.14 on Kali Linux. From a trusted checkout, run `npm ci`, `npm run build`, then `npm start`. Installing pinned dependencies may retrieve Electron. No speech or language model is bundled or downloaded. Keep the Chromium sandbox enabled. Local databases and exported files contain private plaintext.

- [Release runbook and Debian instructions](docs/BATCH-03-RUNBOOK.md)
- [Architecture and security review](docs/ARCHITECTURE.md)
- [Master requirements matrix](docs/COVERAGE.md)
- [Manual acceptance](docs/MANUAL-ACCEPTANCE.md)
- [Release notes and dependency review](docs/RELEASE.md)
- [Verification log](docs/BATCH-03-PROGRESS.md)
- [Provider and voice configuration](docs/BATCH-01-RUNBOOK.md) and [Google, tools and schedules](docs/BATCH-02-RUNBOOK.md)

For offline regression run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run smoke` and `git diff --check`. Smoke requires Xvfb and xauth with functioning Chromium sandbox support. Use `npm run measure` for a disposable workload and `npm run deb` for the installer. Live account, device, installation and publishing approval remain separate.
