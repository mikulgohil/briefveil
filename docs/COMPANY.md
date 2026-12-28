# BriefVeil 3.0 · Company pilot

**For shared project tokens and the automatic Claude Desktop workflow, use [CLAUDE.md](CLAUDE.md).** The instructions below describe standalone review, the older manual handoff, developer tools and the optional enterprise verifier.

**Start with fictional data on a test device.** The standalone desktop workspace runs locally. It never submits a prompt, signs in to Claude or Codex, or installs company controls. The optional checks run only where IT has configured them. This release has no single sign-on or central dashboard.

## A five-minute staff exercise

1. On a Mac, open BriefVeil and choose **Team workspace ↗**, or open **BriefVeil-Team.html** locally. On a Windows test machine use the approved x64 or ARM64 build with Edge. Follow IT instructions for unsigned pilot software. Keep system security protections on.
2. Choose **Use with AI → Try a sample**. Each application has a separate example. Compare the original with the proposed prompt. The reply is an illustration stored in the app.
3. Try **Claude Enterprise** to check an email and view the original figures restored on this device. Try **Claude Code** for a service card, then **Codex** for a branch-finder test plan. No login or AI account is required.
4. Return to the sample batch. Locate the same company in the memo and spreadsheet, compare the figures, and check what an export would omit. When finished, choose **Clear workspace**. Saved files, downloaded text and clipboard history are separate.
5. If a real brief contains unreleased financial results or the client bans external AI, stop at local review. Masking can leave enough context for identification. Never paste a real example to see whether a control works.

## Choose a project policy

Use one signed policy per project and department. An example rollout could look like this.

| Group | Claude Enterprise | Claude Code | Codex | Intended work |
| --- | --- | --- | --- | --- |
| Restricted finance | Blocked | Blocked | Blocked | Review and compare figures offline |
| Delivery team | Signed masked requests | Blocked | Blocked | Draft a client email or extract requirements |
| Engineering pilot | Blocked | Signed masked requests | Signed masked requests | Isolated component and QA exercises |

All three choices default to **Blocked**. **Signed masked requests** accepts a registered prompt for its named app. Editing the text or adding a follow-up needs a fresh approval. **Screened public prompts** also permits screened generic questions. It can miss private wording. Reserve it for non-client work. Coding sessions still require an approved workspace. Older policies do not authorize company channels.

### Set up the signers

1. The PM and administrator each use **Policy desk → Create a PM or administrator identity** on their own devices. Keep each encrypted private key and its passphrase private. Exchange public keys and independently confirm their fingerprints.
2. The administrator chooses **Issue or update a client policy**. Enter opaque project and department codes, a revision, expiry, aliases and phrases that must stop a review. Choose each application separately. Keep local writing off unless the device and model are approved. Leave all separate API models blank.
3. Attach the PM public key and sign with the administrator key. Save **Rules.bvpolicy** for staff and **Release.bvcert** for IT. Supply the policy passphrase and trusted administrator fingerprint through separate approved channels. Avoid real client names in codes, paths or group names.
4. Staff use **Policy desk → Open signed policy**. Add documents for just that client. Compare extracted text with every original. Review omissions, tables, image-only pages, dates, signs and percentages. Mask missed phrases. Use **Save encrypted project** for an authorized PM handoff. The project holds original content. Deliver its passphrase separately.
5. The assigned PM reopens the project, verifies the fingerprint and reviews every document. Choose **Use with AI**, the permitted app, and a task. Check the exact wording, confirm the review and sign. Save the **.bvpass**. It expires after at most eight hours or when the policy expires, whichever comes first.
6. Transfer the pass to the designated operator through a protected channel. It contains unencrypted masked content and signed metadata. Keep it away from the AI service. The PM can reopen a pass from the current signed policy using **Open an approved pass**. Possession of a signing key establishes approval. The typed preparer name is self-declared.

**For email and wording tasks**, use only the exact approved text in a fresh authorized conversation after IT registers it. To check a response, open the original workspace and choose **Import AI reply**. Keep every placeholder and separator unchanged. Compare the wording and financial meaning before any separately authorized private export. Review specifications, tests and generated code separately. Never run returned code against client systems without a developer review.

## IT exercise without a network

Use Node.js 24 or later from the extracted Tools folder or the repository root. Use fresh, unsynchronized test directories outside any repository and agent configuration. The macOS example keeps test files in an isolated temporary directory.

~~~sh
ROOT="$(mktemp -d /tmp/briefveil.XXXXXXXX)"
node company/cli.cjs demo "$ROOT/demo"
node company/cli.cjs report "$ROOT/demo/state/decisions.jsonl"
~~~

Windows PowerShell on a clean test account can use the following equivalent.

~~~powershell
$Root = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
node company/cli.cjs demo "$Root"
node company/cli.cjs report "$Root\state\decisions.jsonl"
~~~

Expect three approved checks, rejected changed or sensitive prompts, and `liveAI: false`. The demo creates disposable signing identities in memory. It saves synthetic passes, policy state, sample routes, two isolated folders, staged settings and a result file. It never edits installed agents. A parent containing repository metadata or inherited agent instructions can prevent staging. Use an isolated test account and location. Never delete existing settings to make the check pass. Dispose of the test directory according to company policy.

## Prepare managed devices

Use the organization's existing device management system to deliver separately approved, signed packages. This kit prepares settings without enabling them. Install a pinned, IT-controlled Node runtime first. In the following commands replace the uppercase operands with real, quoted paths or the independently verified 64-character administrator fingerprint. Use the final installation location for DEVICE_DIR. It must be new.

~~~sh
node company/deploy.cjs DEVICE_DIR Release.bvcert PIN
node company/cli.cjs status DEVICE_DIR/state PIN
~~~

The staging command verifies the certificate and writes local checker files, an unpacked browser guard, a digest manifest and host-specific settings. Run it separately on each platform. Review the absolute executable paths, artifact digests, filesystem permissions and existing policies before activation. The generated commands depend on that runtime and directory staying in place.

| Target | Device management action |
| --- | --- |
| Claude Code | Review and merge `settings/managed-settings.json` into managed settings. It sets `allowManagedHooksOnly` and adds deny rules. Test conflicts with existing managed hooks. |
| Local Codex | Review and merge `settings/hooks.json` at the system scope. Documented paths include `/etc/codex/hooks.json` on macOS and `%ProgramData%\OpenAI\Codex\hooks.json` on Windows. Verify the actual host loads each event. |
| Browser pilot | Review and sign the extension, distribute only to an isolated test group and reload the supported chat pages. Keep the local review profile extension-free. The guard has no client policy store. |

Protect Node, scripts, settings, enrollment, grants and registration paths from employee and agent modification. Hooks need read access plus permission to append decisions. Precreate the log under restricted ownership if appropriate. Apply Windows ACLs explicitly. Use separate OS isolation and network controls. A process running as the same unrestricted user can circumvent local checks. Do not overwrite existing organization policy or install several conflicting project profiles on one agent. Assign one project per isolated device or user environment.

To test a policy without preparing a deployment, enroll it in a private directory and generate settings into a new folder.

~~~sh
node company/cli.cjs enroll STATE PIN Release.bvcert
node company/cli.cjs settings STATE PIN NEW_SETTINGS_DIR
~~~

### Claude Code and local Codex

Use STATE for the enrolled device directory, for example DEVICE_DIR/state. Issue separate passes per tool. Each working directory must be new with an existing, isolated parent. Keep original repositories, documents and signing keys off the agent account.

~~~sh
node company/cli.cjs stage STATE PIN Approved-codex.bvpass NEW_CODEX_DIR
node company/cli.cjs doctor STATE PIN codex NEW_CODEX_DIR
node company/cli.cjs stage STATE PIN Approved-claudeCode.bvpass NEW_CLAUDE_DIR
node company/cli.cjs doctor STATE PIN claudeCode NEW_CLAUDE_DIR
~~~

The checker runs the hook program with a valid prompt and a fictional sensitive prompt. This exercise does not establish that a real agent loaded the configuration. Confirm that separately on a managed test device. Only then start the approved local agent at its staged root and use the contents of **PROMPT.txt** as the prompt. A stage contains this file, fictional **fixtures/cms.json**, **src** and **tests**. Never add client data or initialize a repository in it.

The pilot checks supported prompt, pre-tool and post-tool events. It permits a narrow set of file operations, limited patches and simple listing and reading commands. General shells, package installs, network tools, arbitrary project files and unscreened integrations are outside this pilot. Some useful workflows will stop. A post-tool decision cannot undo a command, guarantee that output was withheld or inspect every source of context. Disable other integrations, automatic attachments and broad filesystem or network access. Keep unrestricted and remote agent sessions out of the pilot.

### Claude Enterprise

**A hosted inference hook runs after Claude has received the request.** The local review is the step that keeps originals on the device. If sending any client-derived data to a provider is prohibited, leave the destination blocked. This optional server is separate from the desktop and has no sign-in or dashboard.

For an authorized synthetic test, enroll the relevant certificate in a separate protected STATE directory on the verifier host. Register the Claude pass there. If Claude Code is also subject to that hosted policy, register its separate pass there as well as staging it on the developer device.

~~~sh
node company/cli.cjs enroll STATE PIN Release.bvcert
node company/cli.cjs register STATE PIN Approved-claude.bvpass
~~~

Create a private routes file outside the repository, using the actual tenant ID, a unique existing Claude group name, absolute STATE path and verified fingerprint. The demo generates a structural example. Each user must match exactly one configured group. Check for duplicate names and rename conflicts. Group names are routing hints and do not prove project membership. Approval is reusable within the eligible group until expiry or revocation.

~~~json
{
  "tenant": "TENANT_ID",
  "profiles": [
    { "group": "Pilot", "home": "/absolute/path/to/state", "pin": "VERIFIED_FINGERPRINT" }
  ]
}
~~~

Supply the endpoint signing secret through an approved secret manager as `BV_WEBHOOK_SECRET`. During rotation, `BV_PREVIOUS_SECRET` can temporarily contain the prior secret. Never put secrets in the routes file, command history or source repository. Only IT should start the optional listener.

~~~sh
node company/inference.cjs ROUTES.json
~~~

The listener binds to **127.0.0.1:8791**. Configure an IT-operated public HTTPS endpoint on port 443 with IPv4 support and route POST **/v1/claude** to it. Preserve the original request bytes and signature headers. Disable body logging, set rate limits, enforce TLS, monitor availability and synchronize clocks. Use the vendor connection test and select **Block the request** for failures. Test timeouts, outages, replay, expired approvals and unmapped users before enabling any group.

The checker verifies signed requests and timestamps. It screens covered transcript, tool and file events. Missing or ambiguous group assignments and invalid inputs are held. Unknown top-level event types are denied. Unknown content blocks may be skipped. The pilot uses a 2 MiB request limit and conservative scan budgets. Repeated delivery IDs are tracked in one running process. A resilient multi-instance deployment needs shared replay protection, monitoring and independent security review.

Prefer exact text in a new conversation. Where file hooks are supported and enabled, only a verified **approved.txt** plain-text handoff with full matching content and acceptable label status can pass this check. Raw documents and screenshots are denied. Uploads that produce unavailable content, changed text or unsupported metadata may fail. The browser guard separately stops common file selections, including approved files. Do not disable the guard to make an upload work.

## Report, update and stop

~~~sh
node company/cli.cjs report STATE/decisions.jsonl
node company/cli.cjs report FIRST_LOG SECOND_LOG
node company/cli.cjs revoke STATE
node company/cli.cjs enroll STATE PIN NewerRelease.bvcert
~~~

The local decision log records UTC time, application, event, decision, category and revision. It excludes prompt text, names, filenames and full paths. The summary counts events by category, application and day, including setup operations. Logs are local, editable by anyone with write access, and never uploaded automatically. Protect them and set retention and rotation limits. Browser and desktop checks do not feed this log. Other products can keep their own logs or histories.

Revocation disables future checks on that enrollment. Update or stop each copy, including the separate enterprise verifier. To resume, enroll a higher signed revision for the same project and department. Old passes will no longer validate against the new policy. Existing exports, clipboard history, conversations and offline workspaces need separate handling. For rollback, suspend access first, restore previously reviewed managed settings, remove the pilot extension through IT and verify the result on each device.

## Release criteria

Use only fictional examples until Security and the client owner have approved the workflow. Verify the Mac and Windows deployment signatures, OS permissions, browser and agent versions, false positives, missed names and financial context, independent OCR checks, restricted groups, post-tool behavior, provider retention, incident response and rollback. The signed pass records approval. Masked content may still identify a client. No company-wide service or employee policy was activated by this build.

### Vendor references

- [Claude Enterprise inference hooks](https://platform.claude.com/docs/en/manage-claude/inference-hooks) and [endpoint protocol](https://platform.claude.com/docs/en/manage-claude/inference-hooks-endpoint)
- [Claude Code hook events](https://code.claude.com/docs/en/hooks) and [managed settings](https://code.claude.com/docs/en/managed-settings)
- [Codex hook events, managed locations and coverage](https://learn.chatgpt.com/docs/hooks)
