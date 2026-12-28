# Security and privacy

BriefVeil 3.0 is a private, pre-production pilot. Use only fictional data. The app has not undergone independent security assessment. Keep external API sending disabled.

## Project sharing in 3.0

The [Claude Desktop pilot](docs/CLAUDE.md) adds encrypted per-recipient policy copies with shared project material. An unlocked workspace carries a reversible mapping and key. Never post these files or their contents to a provider. Use independent passphrases, protect recipients and rotate project keys after membership changes. Reusing labels enables correlation within a project.

A local browser window handles files and PM approval. The extension checks the registered certificate before releasing the approved masked task, and accepts a masked response for local review. Only the standalone page has all connections disabled. The extension page connects to a temporary local HTTP origin. Protect the browser, extension settings, enrollment state, Node runtime, loopback session and device separately. Do not rely on this workflow to intercept arbitrary messages, uploads or tool calls.

## What people must check

A reviewer can approve the wrong thing. Read the full source and the proposed output, including file omissions and the exact destination. Ask whether the remaining sector, location, dates, launch plans or performance trend could identify a client. If in doubt, stop the release and consult the data owner. Permission to process a document locally does not imply permission to send a masked version elsewhere.

| Item | Contents and treatment |
| --- | --- |
| Original file and extracted text | Keep in a restricted local folder. Change the browser download location if it is synced. |
| Active workspace | Source text, draft, rules and reversible mapping live in the session. Clear the workspace when finished. Browser inactivity timers may be suspended. |
| Encrypted project `.bvault` | Contains extracted originals, draft and policy details. Use a distinct strong passphrase, delivered separately through an authorized channel. |
| Keys and policies | Keep encrypted private keys with their owners. Confirm public fingerprints independently. Restrict certificates and encrypted policy files. |
| Export, verification receipt and API handoff | ZIPs, receipts, restored copies, request files and gateway replies are unencrypted. Receipts can reveal counts and hashes. A restored copy contains the original values again. |
| Repository and issue tracker | Use source, documentation and fictional fixtures only. Never attach actual client files, raw screenshots, keys, passwords, API requests, private workspaces or sensitive logs. |

## Boundaries

- The Team page bundles its readers, local detection and English OCR. Its connection policy applies to the page, while browser services, extensions, system backups, OS swap and clipboard managers have their own behavior. The Mac app opens Team in a separate Safari session.
- The default review uses typed names. Managed approval requires a policy signed by an administrator and a release signature from the designated PM key. The preparer name is self-declared. A signature proves key possession, with no guarantee that two distinct people reviewed the content.
- The local registry checks the active policy version and revocations for requests that pass through it. A disconnected workstation has no live revocation channel. Other applications, ordinary file copies and local demonstration mode remain outside its enforcement.
- The optional extension can stop selected paste, drop, send and file selection events. It cannot control manual typing, all file uploads, unsupported websites or other apps. Test it in a separate browser profile.
- The gateway is a separate command-line program. It has no background service. Its send path requires an approved API model, signed request, valid policy, matching digest, explicit enablement and a provider credential. Sending exposes the masked content and editing instruction to the selected provider. No live provider has been approved through this repository.
- File readback and signatures protect against certain discrepancies. They cannot detect every disclosure, OCR error, wrong calculation, malicious document or misleading edit. Keep untrusted documents away from this pilot.

## Claude and Codex pilot

- The unencrypted application pass contains masked text and approval metadata. A pass can be reused while current. Grants are bound to the registered prompt, policy and application. A pass does not identify an individual recipient. Treat hashes of names and private phrases as sensitive.
- Enforce client restrictions before opening a cloud product. The optional Claude inference endpoint sees requests after provider receipt. It checks supported events and cannot remove data already submitted.
- Agent hooks cover a subset of events. A post-tool check cannot reverse side effects. Restrict the account, agent context, files, network and installed integrations separately. No agent should have access to originals, keys or writable policy state.
- Log contents are minimized, local and unauthenticated. Other programs and infrastructure can retain prompts and metadata. Protect permissions, log retention and backups. The [setup guide](docs/COMPANY.md) describes failure handling and revocation.

## Reporting a problem

Stop the affected workflow. Tell the repository owner and relevant security contact through an approved private channel. Include the version, operating system, file type, expected and observed behavior, and a minimal reproduction with invented details. If a genuine disclosure is possible, use your organization's incident reporting process. Keep evidence in the approved incident system. Do not paste it into GitHub or an AI chat.

For a suspected key exposure, stop accepting releases under the affected policy and follow the administrator’s key replacement process. Previously exported files and offline copies require separate handling. See the [Team guide](TEAM-GUIDE.md#signed-projects-for-an-administrator-and-pm) for key roles and [pilot checklist](docs/PILOT.md) for remaining checks.
