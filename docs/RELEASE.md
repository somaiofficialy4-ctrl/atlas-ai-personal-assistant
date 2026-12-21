# Private release candidate 0.1.0-1

Based on d1af451. The application retains its existing package name and version. Debian revision 1 is the first installer candidate. This is a local candidate with outstanding [manual acceptance](MANUAL-ACCEPTANCE.md).

## Changes

- Schema 6, searchable cited reports, optional Wikipedia discovery, editable notes, document and chat handoff.
- Opt-in Google identity, project grant revocation, account-switch protection and Gmail result actions.
- Local screenshot region review, voice and helper cancellation, main-process deletion confirmations.
- Portable content backup and transactional restore. Existing device secrets and usage limits stay local.
- Scoped workspace reads, indexes, bounded history, idle timer improvements and regression coverage.

See [runbook](BATCH-03-RUNBOOK.md) for migration and recovery. Existing schema 5 apps cannot read schema 6. Do not downgrade the database in place.

## License and redistribution review

The build uses the lockfile and Electron 45.7.0. It enumerates the actual esbuild input graph. The 55 bundled JavaScript dependencies declare MIT or ISC. The generated /usr/share/doc/ai-personal-assistant/copyright contains their names, versions and complete installed license texts. Preserve their copyright and permission notices. The Electron MIT license and Chromium component license collection ship under /opt/ai-personal-assistant as LICENSE and LICENSES.chromium.html. The build fails on a missing JavaScript license or a new license family pending review.

The archive includes the pinned shared libffmpeg and Chromium components. Before distributing outside this private environment, review component-specific terms, codecs and patent restrictions, source availability and any applicable copyleft source, modification and relinking obligations. License texts alone are not clearance. System Python, GTK, Poppler, keyring libraries, speech engines and speech models are not bundled. Check separately installed model licenses and service terms. No project-wide open-source license is granted here.

The Debian build fixes timestamps, normalizes modes and root ownership, uses one zstd compression thread and allowlists runtime files. Two builds with the same local tools produced identical archives. This does not guarantee identical bytes with other toolchains or hosts. The checksum is unsigned. Obtain it from a trusted source.

## Private GitHub preparation

No remote operations or commits were performed. Keep the project private. After separate authorization, review git status and the full staged diff including new files, repeat secret checks and tests, select only source, tests, build scripts, lockfile and documentation, then request final commit approval. Exclude local profiles, credentials, client JSON, backups, recordings, dependency trees, build output, logs and packages. Create an empty private repository under the intended owner only with permission. Verify visibility, collaborator access and the remote URL before separately authorizing a push of the reviewed commit. Do not embed tokens in URLs. Keep installer distribution separate until approved.
