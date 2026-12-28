# BriefVeil 3.0 · Company pilot

**Review a document on your own computer before deciding whether any part of it can go to an AI service.** BriefVeil replaces names, project terms and financial figures with consistent placeholders. A reviewer can check the wording against the original, approve a copy and verify the exported files.

[Claude Desktop setup](docs/CLAUDE.md) · [Company deployment](docs/COMPANY.md) · [Try the fictional example](#try-the-fictional-example) · [Team guide](TEAM-GUIDE.md) · [Build from source](docs/DEVELOPMENT.md) · [Security and privacy](SECURITY.md) · [Pilot checklist](docs/PILOT.md)

![A fictional statement about Cedar Bay Bank becomes a masked draft with the organization, amount and rate replaced.](docs/review.svg)

> [!IMPORTANT]
> **Private pilot · fictional data only.** A name can disappear while the event still identifies the client. A masked financial result can remain confidential. Follow the client agreement and company policy, including any ban on AI use. No external service is required for local review.

## What changed in 3.0

**Try the same project on two devices.** Open **Project tokens → Try two employees** to compare fictional aliases and amounts locally. Issuing a signed project creates a shared token key. Separate encrypted employee copies reproduce its labels independently. A new project or rotated key changes them.

**Use Claude Desktop without the clipboard.** The private desktop extension opens a local review window. The employee unlocks a single encrypted PM handoff and authorizes the masked prompt. Claude can return a draft directly to that window. Restoration happens locally for compatible tasks when policy permits. Ordinary chat and file uploads are outside this workflow.

[Set up the extension and run a three-person pilot](docs/CLAUDE.md). The packaged server was tested through its standard input and output with simulated browser and Claude interactions. Real account, network policy, browser, Windows and distribution checks remain open.

## Try the fictional example

**On Mac**, open the pilot app and choose **Team workspace ↗** to open the local interface in Safari. **On Windows**, use the pilot executable for x64 or ARM64 with Edge. If you have a Git checkout, [build the local interface](#run-from-a-checkout) first. Installers and client documents are excluded from the source tree.

1. Open the fictional sample batch. The memo and spreadsheet use the same client. Choose **Replacements → Show** to locate a match in the source.
2. Under **Edit draft**, change *up* to *down*. The amount and percentage still have their original labels, but the meaning has reversed. The review should stop. Choose **Reset draft**.
3. Review the memo and any omissions. Check the file and choose **Next file**. On the worksheet, open **Check figures** and compare 1,200 with 1,800. The result should be a **50% increase**.
4. Check the second file and open **PM review**. Leave **Local files only** and **Masked documents** selected. Inspect the exact text and complete the fictional review.
5. Save the ZIP, verify the saved copy and inspect the files in separate readers. Clear the workspace afterwards.

The demonstration accepts two different typed names. For a managed review, the administrator signs a client policy and the designated project manager signs the release with a separate key. See [how to set up signed projects](TEAM-GUIDE.md#signed-projects-for-an-administrator-and-pm).

## Use with Claude and Codex

Open **Use with AI → Try a sample** to see the proposed prompt and an illustrated result without an AI account. The [company guide](docs/COMPANY.md) walks through the optional managed setup.

| Team | How the pilot works |
| --- | --- |
| Project managers | Review an exact masked prompt and sign a time-limited pass for one application. |
| Staff | Prepare approved wording, email, requirements or QA tasks. Check compatible responses locally. |
| Developers | Stage a Claude Code or Codex folder with a fictional CMS fixture. Hook checks cover supported prompt and tool events. |
| IT | Issue a project and department policy. Stage managed settings, optionally verify Claude Enterprise callbacks and summarize local decision logs. |

Every application starts blocked. This checkout activates no services or policies. A hosted Claude check operates after the provider receives a request. Keep sensitive originals out of the AI application.

## What the team can do

| Need | BriefVeil feature | Human check |
| --- | --- | --- |
| Prepare a brief from related files | Up to 20 documents per batch. Matching values of the same type reuse labels. | Keep one client per workspace. Check abbreviations and spelling variants. |
| Protect names and figures | Local rules, client aliases and a small model for English, Arabic, Hindi and Gujarati | Review missed words and mixed scripts. OCR reads English. |
| Remove a section | Omit selected lines or an Excel column in the working copy | Confirm the missing material does not change the meaning. |
| Check a draft | Validate placeholder order, new numbers and selected financial expressions. Compare growth and totals locally. | Verify attribution, units, timing, signs and omitted statements. |
| Hand off work | Save an encrypted project and reopen it for review | Protect the passphrase separately. The project contains extracted originals. |
| Prepare a release | Export masked, removed-value or policy-permitted restored copies with a verification receipt | Inspect the saved files. Restored copies contain actual values. All output ZIPs are unencrypted. |

## Files and coverage

| Input | What is reviewed | Important gaps |
| --- | --- | --- |
| PDF and scans | Extracted text or English OCR | Charts, mixed pages, reading order and OCR digits. PDF exports are page images. |
| Word DOCX | Body text and simple tables | Headers, comments, revisions, graphics and exact styling |
| Excel XLSX | Visible populated rows and available cached formula results | Hidden content, stale caches and dates stored as numbers. Generated cells are text. |
| PowerPoint PPTX | Visible slide text and approximate text-box placement | Notes, hidden slides, masters, charts and animations |
| PNG, JPEG, TXT, CSV | English image recognition or UTF-8 text | Handwriting, non-English images and spreadsheet expressions |

The app creates new files. **Keep layout** rebuilds selected structure. Always compare the coverage notice with the original. See [format limits and fallback options](TEAM-GUIDE.md#check-the-import-and-layout).

## Where the data goes

```mermaid
flowchart TD
    A[Local documents] --> B[Extract text and flag omissions]
    B --> C[Mask names and figures]
    C --> D[Check the draft and figures]
    D -->|Needs correction| C
    D -->|Ready| E[PM review]
    E -->|Default| F[Local ZIP and receipt]
    E -->|Signed policy only| G[Masked request file]
    G -.->|Separate tool and explicit authorization| H[Approved API]
    E -->|Signed handoff| I[Application pass]
    I --> J[Local Claude Desktop review]
    J --> L[Approved masked task]
    L --> M[Local response checks]
    I --> K[Isolated Claude Code or Codex folder]
```

- **Local workspace.** The browser interface bundles its document readers and OCR model. It has a content security policy blocking network connections from the page. A local writing model is optional and must already be available.
- **Optional gateway.** The workspace can prepare a signed request under a managed policy. Only a separate administrator command can send it. OpenAI, Anthropic and Gemini adapters were tested with simulated responses. Leave sending disabled for this pilot.
- **Optional browser extension.** The paste guard checks paste, drop, common send and file-selection events on supported chat pages. It cannot enforce policy across every application, upload path or browser.
- **Outside the app.** Downloads, browser extensions, clipboard history, system backups and synchronized folders need independent controls. Read [SECURITY.md](SECURITY.md) before testing.

## Run from a checkout

With Git and Node.js 24, run these commands in a local development directory. The installation step retrieves build dependencies from npm. Review works locally after the build.

```sh
git clone https://github.com/mikulgohil/briefveil.git
cd briefveil
npm test
npm run build:company
npm install --ignore-scripts --no-audit --no-fund
npm run build
npm run build:claude
```

Open **`.build/portable/BriefVeil-Team.html`** in Safari or Edge. Start with the built-in fictional batch. No API key, login to an AI service or local server is needed. The older `Project-Brain-Masking.html` is a separate prototype.

For desktop builds, offline inputs, dependency checks and the optional extension, follow [Development and verification](docs/DEVELOPMENT.md).

## Pilot status

The pilot passed **63 automated tests** and a simulated browser workflow with **seven fictional files**. Separate readers checked the resulting documents and file hashes. The macOS app is locally signed. The Windows x64 and ARM64 executables were cross-compiled and inspected.

Apple Vision failed one native command-line OCR case. Team's bundled OCR read the same scan. Real Windows use, full browser testing, extension behavior, model accuracy on representative data and an independent security assessment remain open. Track these in the [pilot checklist](docs/PILOT.md).

## Documentation

| Audience | Start here |
| --- | --- |
| Staff and project managers | [Team workflow, examples and signing](TEAM-GUIDE.md) |
| IT and security | [Data handling and escalation](SECURITY.md) · [Pilot acceptance](docs/PILOT.md) |
| Developers | [Repository map, builds and tests](docs/DEVELOPMENT.md) |
| Product owners | [Original research and feature decisions](BriefVeil-Research.md) |
| Earlier individual editions | [Mac](MAC-GUIDE.md) · [Windows](WINDOWS-GUIDE.md) · [Initial browser prototype](docs/PROTOTYPE.md) |

Keep all examples fictional, including screenshots, tickets and test fixtures. The repository contains source and documentation only. No open-source license has been selected.
