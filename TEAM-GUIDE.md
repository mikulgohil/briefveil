# BriefVeil 3.0 · Company pilot

Private Mac and Windows pilot · 28 December 2026

**Use the fictional examples only.** Client authorization, an independent security review and testing on managed devices are still needed. A masked paragraph can identify a company through its business, timing, geography or an unusual event. Keep unpublished results and client materials out of external AI services under the current restriction.

## New in 3.0

Start with **Project tokens → Try two employees** to compare protected values without an account. To transfer a PM-approved draft and receive the response without using the clipboard, see [Claude Desktop and shared projects](docs/CLAUDE.md). The extension is a separate install. Never attach original documents or encrypted projects to a Claude conversation.

## Try a Claude or Codex example

Open **Use with AI** and choose **Try a sample** for Claude Enterprise, Claude Code or Codex. Compare the fictional original, the proposed masked prompt and the sample response. The three examples run offline. Application access defaults to blocked. For a signed handoff, the PM must first review the exact prompt and destination. Read the [company setup and privacy limits](docs/COMPANY.md).

## Try the review in three minutes

1. Extract the package in a local folder outside iCloud Drive, OneDrive and shared folders. Check the browser download location too. On the Mac, open **BriefVeil.app** and choose **Team workspace ↗**. This opens a new local session in Safari. Alternatively open the included **BriefVeil-Team.html** with Safari. The individual Mac editor uses different controls. It does not transfer a document to Team.
2. On a Windows test computer, choose **BriefVeil-x64.exe** for Intel or AMD and **BriefVeil-arm64.exe** for Windows on ARM. The launcher uses Microsoft Edge in a temporary profile. A separate **BriefVeil-Individual.html** carries the earlier single-document editor. The Windows apps are unsigned. Stop if IT policy or the operating system blocks a file.
3. In **Team**, start with the fictional memo. Hover over a highlighted amount, look up the client in **Replacements**, then select **Show**. Change *up* to *down* under **Edit draft**. The review should block. Use **Reset draft** and check the original, masked wording and omissions.
4. Tick **I checked this file** and choose **Next file**. The second document uses the same bank token. Select **Check figures**, then compare 1,200 with 1,800. The expected change is a 50% increase. Confirm the wording and check this file.
5. Open **PM review**. Inspect the exact copy. The default is **Local files only** and **Masked documents**. In this fictional pilot enter two different names and tick the review box. The local attestation is a demonstration. It cannot authenticate people. Managed reviews use a signing key.
6. Save the verified ZIP under a fresh name. If your browser uses downloads, select **Verify saved ZIP** in the same session and choose the saved file. Open the documents in a separate reader. Check that values are masked, dates, signs and meaning still make sense, and every page is readable.
7. Choose **Clear workspace** when done. To try the format samples, add the documents in **Examples** to an empty review. Use only one fictional client per project. The scanned PDF and other files can illustrate different clients. An input with square-bracket placeholders belongs in **Import AI reply** for its originating project.

## What the team can do

| Task | Action and limits |
|---|---|
| Set client rules | Start with **Client rules** or **Policy desk**. Add internal names, abbreviated names, transliterations, domains and codenames on separate lines. A forbidden phrase rejects the batch. A managed policy locks the rules and authorized destinations. Staff can add extra private phrases. |
| Check a batch | Up to 20 files, 64 MB per import, 32 MB and 100,000 UTF-16 units per document, 320,000 units total. Equal strings with the same detected category share a token in this session. Variants can receive different tokens. Adding, editing or removing source files resets drafts and coverage decisions. An import failure leaves the old batch intact. |
| Correct a miss | Select a short phrase in the source or use **Mask a phrase**. A keyboard selection also supports Alt/Option + M. Confirm the new scan. Use **Omit content** to discard selected working lines or a whole visible Excel column on one sheet. These omissions also apply to restored output. Originals and older saved projects are unchanged. |
| Check financial language | Compare sources and drafts. Marker order, new digits, some known values, currency, direction, metric, scale, time words, negation and sentence counts are checked. A change that passes can still be wrong. Verify all claims, units, reporting periods and which client each figure belongs to. |
| Check arithmetic | Choose **Check figures** for percentage change or **Check a reported total** to sum individual occurrences. Decimal arithmetic is exact for supported inputs. Use ordinary digits, a decimal point, optional three-digit comma grouping, an explicit sign and matching scales. Accounting parentheses, exchange rates and formulas need separate checks. |
| Work locally | A small name model trained on synthetic examples combines context with rules in English, Arabic, Hindi and Gujarati. The supplied examples are smoke tests. Misses, extra matches and mixed-script errors are possible. No production accuracy estimate is available. **Polish locally** only requests a browser model that reports itself already available. Many browsers have none. The individual Mac editor separately uses Apple frameworks when available. |
| Resume or hand off | **Save encrypted project** creates a .bvault file. It contains extracted originals, layout hints, rules, edits and checks. It excludes the source file binaries, approvals and signing keys. Use a strong, unique passphrase of 14 or more characters. **Open project** reconstructs the mapping. A managed project requires the trusted administrator fingerprint again. Review checks can be carried over. The PM must inspect the exact batch and sign anew. |
| Choose output | **Masked** maintains reusable labels. **Remove values** replaces every matched token with the same generic label. **Restored** reinserts real values and is available only if the client rule permits it. Removing values from the output does not erase a source, a saved project or identifying context. Clear the session separately. |
| Check a release | Before saving, the workspace reopens generated Office files and text, compares the reviewed text, checks certain package parts and formula or link risks, and verifies the rendered PDF page images. The receipt lists counts, coverage indicators and file hashes. Managed release signatures bind the file inventory. Keep receipts, ZIPs and requests private. They are unencrypted. |
| Use an approved response | **Import AI reply** accepts the masked result in the original session with all placeholders and document separators in order. Validation and document reviews run again. The calculator, originals and lookup table are excluded from API requests. |

The workspace clears after 20 minutes without interaction, subject to browser timer suspension. Use **Clear workspace** before leaving the device. The app does not provide secure erasure. Browser history, downloads, OS indexing, clipboard sync, backups, crash records, previously saved files and memory are outside its control.

## Check the import and layout

| Format | Preserved or read | Review separately |
|---|---|---|
| Word DOCX | Body paragraphs, simple tables, selected alignment, size and emphasis | Headers, comments, notes, graphics, tracked changes, hidden styles and complex tables |
| Excel XLSX | Visible nonempty rows, sheet boundaries, tabs, some column widths and cached values | Hidden items, defined names, dates stored as serials, external references, uncached formulas and charts. Exports use literal text cells and generic sheet names. |
| PowerPoint PPTX | Visible text boxes, slide order and approximate positions and sizes where available | Hidden slides, speaker notes, charts, masters, images, animations, inherited styling and text overflow |
| PDF | Text or bundled English OCR, page boundaries when feasible | Reading order, mixed images, blank pages, unsupported fonts and signatures. Export renders fresh page images. It has no searchable text layer. The image check verifies saved image bytes, not the meaning or visual completeness of those pages. |
| PNG, JPEG | English OCR to editable text | Handwriting, handwriting-like fonts, non-English OCR, poorly contrasted or cropped figures. Source pixels are excluded. |
| TXT, CSV | UTF-8 text. CSV scanning accounts for quoted separators. | CSV is treated as text. Do not import untrusted expressions into a spreadsheet. |

**Keep layout** reconstructs selected structure. It cannot reproduce complete source styling. Uncheck it or choose TXT if an edit changes the structure. The source document is never patched. Check the coverage notice before approving each file, including pages with images, stale values and any omitted sections. Never guess a missing figure. Try **Scan PDF in English** in Team for image-heavy PDFs or if the native Apple reader fails. OCR digits always need human comparison.

## Signed projects for an administrator and PM

Use separate people and devices. Do this with fictional data for the pilot.

1. Each signer chooses **Policy desk → Create a PM or administrator identity**, selects the correct role and saves both files. The owner keeps the encrypted **.bvkey** private. Only the **.bvpub** public key and fingerprint go to other participants. Verify fingerprints on a separate trusted channel. There is no password recovery.
2. The administrator opens **Issue or update a client policy**. Choose an opaque project code, increasing revision and expiry, client rules and the PM public key. Set the department and select the applications allowed for this group. Keep every provider model field empty for the private pilot. Use the administrator's private key and a separate passphrase for distributing the policy. Check the displayed PM fingerprint before distribution.
3. The administrator keeps the signed **.bvcert** for the registry. Staff receive the encrypted **.bvpolicy** and obtain its passphrase and the administrator fingerprint separately. The fingerprint must come from someone already trusted.
4. Staff choose **Open signed policy**, load the files and review the batch. For handoff, deliver only the encrypted workspace through an authorized channel. Send its passphrase separately. The designated reviewer opens the project, checks every original, omission and output, then provides their own key at **PM review**.
5. Signing verifies possession of the configured key. It cannot prove who physically used a device or prevent someone using another app. The preparer name is self-declared. Pilot mode can be used independently. IT must separately enforce which signed releases are accepted.

Workspace and private-key files use Web Crypto AES-256-GCM with a per-file salt and nonce and PBKDF2-SHA-256 at 600,000 iterations. Signatures use ECDSA P-256. The passphrase and decrypted document are available to the running browser during use. Use a managed, extension-free browser profile for Team. Protect the administrator workstation and keep an approved offline recovery process. This is prototype security code pending independent review.

## Optional tools kit

No extension, administrator service, provider account or key is installed. Nothing needs the tools kit for local review.

**Browser paste guard.** The kit contains an unpacked Manifest V3 extension in **extension**. If IT authorizes testing, load that folder in a dedicated Chrome or Edge test profile using the browser's extension management page. Reload supported AI tabs. Try a fictional paste containing “Juniper Sample Bank reported AED 850 million.” The guard should stop it. Remove the extension after testing. It watches paste, drop, file selection and common send events on ChatGPT, Claude and Gemini web origins, including supported frames. Live typing, native apps, developer tools and some upload or rich-text paths remain outside its coverage. It has no client-specific policy store. Browser extensions cannot establish organization-wide protection.

**Policy registry.** Run the following from the tools folder on a restricted administrator workstation with Node 24. The default registry is the local user's .briefveil-admin folder. BRIEFVEIL_HOME can point to a private unsynced directory under IT control. Set operating system permissions before use. Initialize once with the verified administrator public key. Use the exact fingerprint in place of FINGERPRINT.

~~~sh
node admin/gateway.cjs init admin.bvpub FINGERPRINT
node admin/gateway.cjs activate Release.bvcert
node admin/gateway.cjs status
node admin/gateway.cjs verify Review-receipt.json Release.bvcert
~~~

For **verify**, extract the reviewed ZIP in a new empty folder and supply the path to its receipt. The verifier checks the listed files alongside the receipt while the approval is current. Examine the folder for unrelated extra files. A PM signature expires after eight hours at most. To retire a policy, run **node admin/gateway.cjs revoke PILOT** with the real opaque code substituted. Reactivation requires a higher signed revision. Revocation applies at this registry. Offline workstations learn about replacements by importing a new policy, and previously exported copies remain outside the registry. There is no network server, fleet synchronization, SSO or remote wipe.

**External model requests stay disabled for this pilot.** If a future written policy allows it, an administrator can authorize one API model ID for each provider in the signed policy. The PM then sees the exact instruction, masked text, provider and model. The workspace can only save a signed, unencrypted **.bvrequest**. Treat it as potentially sensitive.

The separate gateway's **check** command verifies the active certificate, PM signature, expiry, exact release digest and basic residual checks offline. OpenAI Responses, Anthropic Messages and Gemini generateContent are implemented as API adapters. These are separate API integrations from consumer chat subscriptions. Only simulated provider responses were tested.

~~~sh
node admin/gateway.cjs check Approved.bvrequest
~~~

Only the explicit **send** command can transmit text. It requires BRIEFVEIL_ENABLE_SEND set to YES, the relevant provider secret in OPENAI_API_KEY, ANTHROPIC_API_KEY or GEMINI_API_KEY, the signed request file and the exact confirmation digest returned by check. Its command form is **node admin/gateway.cjs send Approved.bvrequest DIGEST**. Leave it disabled for the current pilot. Never place secrets in scripts, shared workspaces or the command line. A send attempt consumes the approval even if the provider fails. The returned masked draft is saved unencrypted in the registry directory for re-import. Provider retention, approval and contract settings require independent review.

## Verification and rollout

Local checks covered 63 automated tests, seven fictional input files, signed and unsigned approvals, output readback, separate Office and PDF readers, simulated paste/drop and three simulated provider transports. Both Windows executable architectures and their embedded Team files were inspected. The Mac app uses a local ad hoc signature. The individual native test reported 24 passed checks and one Apple Vision OCR failure in the command-line environment. Team's bundled OCR read the same scan and the two screenshots.

Still required before real client use are Windows device testing, full Safari and Edge interaction and save-dialog tests, a live extension review in a managed test profile, multilingual evaluation with independently labeled examples, network monitoring, key handling review, code signing, signed update delivery and an independent privacy and security assessment. No live API testing or deployment was performed. Use a separate approval process before any external transport.

## Rebuild from the source archive

If you cloned the GitHub repository, follow [Development and verification](docs/DEVELOPMENT.md) to obtain the build inputs. The separate offline source package includes a runtime-inputs folder with bundled dependencies and OCR data. The following commands use Node 24, Go for the Windows build and the macOS 26 SDK for the Mac build. Run from the source folder on the Mac.

~~~sh
node build.cjs
node --test test/*.test.cjs
bash windows/build.sh
bash mac/build.sh
~~~

For the extra development harness install happy-dom, @napi-rs/canvas, xml-js, jszip and pdf-lib locally. The synthetic fixtures and independent reader also require python-docx, openpyxl, reportlab, Pillow, python-pptx and pypdf. The fixture generator uses a macOS Arial font. Never point fixture scripts at client files.

~~~sh
python3 test/fixtures.py .build/fixtures
python3 test/team-fixtures.py .build/fixtures
node test/desktop.cjs .build/fixtures --team
python3 test/verify-team.py .build/portable/team-test.zip
~~~
