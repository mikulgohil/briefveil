# BriefVeil 3.0 · Claude Desktop pilot

**Use fictional data only.** This release adds consistent project tokens and a Claude Desktop tool that transfers a signed masked request and returns a draft for review. An employee still chooses the project and confirms the release. The PM retains final approval. The integration never signs in on the employee’s behalf.

## Start here

| Goal | First action |
| --- | --- |
| See project tokens in one minute | In the standalone Team workspace, select **Project tokens → Try two employees**. No network or account is needed. |
| Try a Claude exchange | After IT review, add **BriefVeil-3.mcpb** to Claude Desktop. Leave both configuration fields empty for the fixed fictional example. |
| Test a shared project | Have IT issue one policy, enroll each device and provide each employee with an encrypted policy copy. Follow the three-person exercise below. |

**Never attach a client file, key, policy, pass or encrypted project to a Claude conversation.** Never type confidential material directly into Claude. Select files only in the separate BriefVeil review window. A model can invoke this tool, but the tool cannot intercept the entire Claude composer, other connectors or the standard attachment button.

## Try Claude without a client project

1. Use a dedicated test account in Claude Desktop for macOS or Windows. Obtain organizational approval for the unsigned pilot. IT can review it and distribute a custom extension through Claude’s managed extension settings. Do not disable security policies. Neither a new Anthropic API credential nor a separate BriefVeil account is required.
2. In Claude Desktop settings, open **Desktop app → Manage** beside Extensions, then **Advanced settings → Install Extension**. Older layouts may show Extensions directly. Select the local **BriefVeil-3.mcpb**. An organization owner may need to approve the package. Keep both project settings blank for this exercise.
3. Open a new conversation. Enable just the BriefVeil tools for this test. Ask Claude the following.

> Start a BriefVeil review. Show me the last six characters of the review code. Collect the approved masked text, complete its task and return the draft to BriefVeil. Use no other tools. Never ask for the original file.

4. Expect a local review window in Safari on Mac or Microsoft Edge on Windows. Check the six-character code against the conversation. The URL must start with **http://127.0.0.1:** and a temporary port. Do not share the URL. Choose **Send fictional example** only if this is your session.
5. Keep the window open. Approve Claude’s tool permissions if appropriate. If the assistant pauses during review, ask it to continue the same BriefVeil task. No clipboard transfer is required. The fictional client and amounts should appear in the local result only.
6. End the exercise by closing the window and clearing the workspace. Starting another request requires a new ticket. If the session is abandoned before the window opens, restart the extension or let it expire.

A simulated response proves only the local flow. A real exchange uses your existing Claude account and is subject to your provider terms and organizational controls.

## Three-person exercise

### IT and project owner

1. Use the standalone workspace on a managed test device. On Mac open **BriefVeil.app → Team workspace** or **BriefVeil-Team.html**. On Windows use the x64 or ARM64 launcher with Edge. The older individual editor has no project-sharing controls.
2. Create separate administrator and PM signing identities on their respective devices. Under **Policy desk**, choose **Issue or update a client policy**. Select an opaque project code, department, revision and expiry. Set Claude Enterprise to **Signed masked requests**. Keep direct API fields blank.
3. In **Organization names and aliases**, enter one organization per line. Use the preferred spelling first. For example, enter `Cedar Bay Bank | Cedar Bay`. Only link spellings of the same legal entity. Include other spellings or languages explicitly. The detector alone may miss single-word names. For the restoration exercise, permit a separately approved export with original values.
4. Select the PM public key and administrator private key. Sign. Keep the signed **Release.bvcert** for enrollment. Save the encrypted policy for the first employee. Use **Create a separate employee copy** for each additional recipient. Use a different passphrase per copy. Deliver files, passphrases and the independently verified administrator fingerprint through approved separate channels.
5. Enroll each device with the same certificate and fingerprint using the Tools package and Node 24. Use absolute local paths for STATE. Choose a new private folder outside synced storage, the Claude installation, repositories and agent workspaces. Replace PIN with the 64-character lowercase administrator fingerprint.

~~~sh
node company/compat.cjs
node company/cli.cjs enroll STATE PIN Release.bvcert
node company/cli.cjs status STATE PIN
~~~

6. In the extension’s settings select **Enrolled device state** pointing to STATE, then enter the verified **Administrator fingerprint**. Reopen the extension. Using both values is required for signed work. A missing or incorrect value should stop the handoff. The directory needs access to the enrolled certificate and append access to its decision log. IT should protect configuration, enrollment and installed code against modification. Restrict Windows ACLs explicitly.
7. Confirm the full **project token identifier** by opening **Shared tokens** on both devices. It is different from the administrator fingerprint. A project code alone cannot recreate the labels. A new independent policy creates a new key, even if it has the same name. Keep one enrolled project and department per extension environment.

### Employee A prepares the document

1. Choose **Policy desk → Open signed policy**. Select your encrypted policy, enter its passphrase and verify the administrator fingerprint.
2. Enter the fictional sentence “Cedar Bay Bank reported AED 340 million, up 12%.” In a second employee’s separate workspace, use “CEDAR BAY reported AED 340 million, up 12%.” Compare the protected organization, amount and rate. They should match. Each document must restore its own spelling.
3. For document tests, add a fictional PDF, Word file or Excel workbook. Confirm that the coverage notices, omitted content, extraction, dates, units and every number are acceptable. Keep each batch to one project. Add missed phrases manually.
4. Mark each document reviewed and use **Save encrypted project**. Send the resulting workspace to the assigned PM through an approved private channel. The workspace contains extracted originals and the project key. Restrict access accordingly.

### The PM approves the exact task

1. Open the encrypted project on the PM device. Compare every original, omission and draft. Check whether context can identify the client. Withhold approval when the client prohibits external processing.
2. Choose **Use with AI → Prepare for Claude Enterprise**. Start with **Polish wording**. Check the exact prompt and sign with the assigned PM key. Keep the PM private key on the reviewer’s own device.
3. Choose **Save encrypted Claude handoff**. Give **Claude-Review.bvault** and its separate passphrase to an authorized employee who may see the originals. Never deliver it through Claude. This one file contains the signed request, encrypted project and reversible mapping. A separate unencrypted pass is unnecessary.

### Employee B uses Claude Desktop

1. Use the neutral instruction from the first exercise in a fresh chat. Confirm the code. In the **local BriefVeil window**, choose **Open project** and unlock the PM’s encrypted handoff.
2. Check the exact masked text. Click **Send to Claude Desktop**. The extension verifies the enrolled certificate, project, signature, task, approval lifetime and masked content. The local page also compares the signed release against the reopened batch. Keep the review window open.
3. Claude calls the collection tool and returns its masked draft through the return tool. The extension checks the response and displays it locally. No text needs to be copied between apps. The cloud provider receives the masked task and generates the masked response. A user may still need to approve tool calls or ask Claude to continue.
4. For wording and email, the draft must preserve token occurrences, order, financial direction and separators. Restored preview appears only when policy permits it. Acceptance resets review checks. Check the result and obtain new PM approval before exporting. Other tasks produce a separate masked draft without automatic restoration. Never execute generated code without review.

## Security and limitations

- Each project uses a random 256-bit secret, carried only in encrypted policy and workspace files and their unlocked local sessions. HMAC-SHA-256 derives a 96-bit label from project, department, field type and normalized input. Shortened labels can theoretically collide. A detected collision within a batch stops the review.
- A consistent label reveals repetition. The same value in two authorized documents can be linked. Context can still identify a client. Amounts with different formatting, units or scales may yield different labels. The original occurrence sequence is needed to restore aliases. Never use token equality as evidence that two transactions or measures are the same.
- The project secret is shared by authorized copies. Per-copy passwords protect files at rest. They do not provide individual revocation, user authentication or automatic distribution. Keep a recipient register. With access changes, revoke old enrollments, update the policy and rotate the key. Reissue copies and reprocess active work. Copies that already left the device cannot be recalled.
- For a revision that keeps labels, open the existing policy and choose **Shared tokens → Administrator · update or rotate project**. Increase the revision and use the original administrator identity. Check aliases and permissions. Keep rotation off only if the audience is unchanged. Expired policies cannot be unlocked for renewal. Renew before expiry or create a new project. Old 2.1 workspaces retain temporary labels and require fresh 3.0 review for this extension.
- The standalone HTML page blocks network connections. Only the dedicated extension review page can contact its own local origin. The extension starts a random loopback port on demand and uses a per-review browser capability separate from the model ticket. It accepts no model-selected path, never exposes a lookup or restore tool and transfers one signed task per live ticket. The approval itself is reusable until expiry, up to eight hours, unless revoked. A local session lasts at most 20 minutes. Local malware, other tools with filesystem or screen access, extensions and compromised user accounts require separate controls.
- The local decision log omits document text and paths. Claude, browsers and endpoint monitoring products can have their own logs and retention. Disable unneeded connectors, screen access and browser synchronization. Keep the local browser profile isolated.
- This extension uses local Claude Desktop tools. It does not mediate web chat, mobile, ordinary uploads, Claude Code or Codex. The separate developer workflow remains in [COMPANY.md](COMPANY.md). If a hosted inference policy blocks these tools or the starting instruction, keep the policy active and have IT test compatibility with synthetic material. The supplied strict 2.1-style hosted verifier denies unrestricted tool traffic and does not authorize the new MCP conversation. Never relax controls solely to complete a demo.

## IT acceptance checks

| Check | Expected result |
| --- | --- |
| Run `node company/compat.cjs` on Mac and Windows | Both return `tokenVector: passed` for the independent reference values. The command needs no real project or credentials. |
| Try another project or rotated key | Different labels appear. A pass issued to the original project is withheld. |
| Change the rate, reorder labels or remove a document | The returned draft is held for a new review. Check with synthetic fixtures only. |
| Revoke the test enrollment before collection | The old approval cannot be collected through that enrollment. Re-enroll with a higher signed revision. |
| Inspect the real Claude history and logs | No original name, figure, document, path or key should have been submitted. Check all enabled integrations separately. |
| Verify behavior on managed devices | Test macOS, Windows x64 and Windows ARM64 with the actual desktop app, browser, endpoint security and organizational policy. Retain a rollback plan. |

**Build evidence.** The automated harness runs the packaged MCP server over standard input and output and simulates Claude, browser launch and loopback transport. The build environment restricted opening a listening port. Live enterprise and physical Windows validation remain outstanding. The Mac app is locally signed. The Windows executables and extension are unsigned. Do not deploy to staff until IT approves the software, verifies signatures and completes the device checks.

### Vendor guidance

[Installing and distributing custom Claude Desktop extensions](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop) · [Enterprise deployment](https://support.claude.com/en/articles/12702546-deploying-enterprise-grade-mcp-servers-with-desktop-extensions) · [MCP bundle format](https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md)
