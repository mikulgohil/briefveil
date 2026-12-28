**Historical 1.1 reference.** For the Team 2.0 release, installation steps, current limitations and verification results, see the [Team guide](TEAM-GUIDE.md).

# BriefVeil · Product review and feature plan

28 December 2026 · Private working name · Mac and Windows pilot

**Recommendation** — Give staff a local place to prepare a brief, check numbers and inspect the exact copy they intend to use. Keep unreleased financial results local. A person decides whether a particular client permits any external use. The current app has no external AI connection.

**The first question for management** is whether people can prepare a useful brief without exposing the client or changing the financial meaning. A redaction count cannot answer that question. Test the released copy and compare the resulting work with the approved source.

## What matters in an actual client review

Imagine a draft saying a bank’s profit fell by 28% before a planned launch. Hiding the bank’s name and the 28% still leaves a possible clue in the launch description. A rewrite could preserve every placeholder yet change *fell* to *rose*. If someone sends the original workbook instead, a hidden tab could expose the entire result.

| Moment | What BriefVeil does now | Most important remaining risk |
| --- | --- | --- |
| Select a local document | Extracts reviewable text and values and warns about omitted items | A missing page, visually hidden text, chart or stale formula result can mislead the reader |
| Review the two versions | Masks common names and numeric forms, allows custom terms, checks for some recurring plain originals | Names written differently, words describing numbers and distinctive context can survive |
| Work with the figures | Compares two selected original numbers locally, outside the writing model | A person must confirm both numbers represent the same measure, units and period |
| Draft or rewrite | Validates placeholder order and checks some English direction changes and visible original phrases | Direction checks are a simple heuristic. Negation, changing attribution and omitted statements can still pass |
| Export the selected copy | Opens with masked content selected. Restored output needs separate selection. Builds a new file | Exported files are unencrypted. Staff can still copy or upload a source file in another app |

## What the research changes

I compared documentation and source descriptions with the existing pilot. I did not independently benchmark the other vendors' detection rates.

| Reference | Documented capability | Decision for BriefVeil |
| --- | --- | --- |
| [Anoni](https://anoni.dev/en) | Local review, reversible pseudonyms, permanent redaction and reply restoration | These features already have competitors. Distinguish a private working draft from an eventual release copy. Differentiate through finance checks and company-specific review. |
| [TheMoMatthias Anonymizer](https://github.com/TheMoMatthias/Anonymizer) | Office and PDF batch intake, category review, uncertain matches and a report | Put uncertain items first and build a document coverage report before adding batch export. Keep any report free of originals. |
| [Presidio](https://presidio.dataprivacystack.org/) | Combines patterns, context and custom recognizers with named-entity models and warns about missed detections | Benchmark a local model against the same labelled examples as the existing rules. Add the model only where it improves detection without an unmanageable number of false alarms. |
| [Microsoft Excel Document Inspector](https://support.microsoft.com/en-us/excel/hidden-names-found) and [Adobe Acrobat](https://helpx.adobe.com/acrobat/desktop/protect-documents/redact-pdfs/redacting-sanitizing.html) | Hidden workbook names can store sensitive information. PDF redaction and removal of hidden information are separate operations. | Keep fresh text-based exports as the default. Treat original-layout redaction as a separate engineering and verification project. |
| [NIST SP 800-188](https://csrc.nist.gov/pubs/sp/800/188/final) and [OWASP](https://genai.owasp.org/llm2026/llm022026-sensitive-information-disclosure/) | Re-identification risk and sensitive disclosure depend on what another party can infer | Test a second reviewer’s ability to infer the client and event from the remaining facts. Reversible substitutions do not establish anonymity. |
| [Microsoft Purview Endpoint DLP](https://learn.microsoft.com/en-gb/purview/endpoint-dlp-create-policy-restrict-paste-in-browsers) | Policies can audit, warn or block paste actions for configured websites and supported environments | Let company IT evaluate controls for direct pasting and uploads. A local editor alone cannot enforce policy across browsers, native apps and developer tools. |

## Priority order

### 1. Before a real-client trial

| Feature | Why it matters | Acceptance test |
| --- | --- | --- |
| **Coverage report for every document** | Reviewers need to know what the app skipped | Report blank or failed pages, text mixed with images, Word headers, footers, comments and revisions, and hidden sheets, rows, names, charts, external references and uncached formulas. Require a decision for unresolved gaps. |
| **Verify the exact exported file** | A correct preview cannot prove the saved copy is clean | Reopen the saved file in an independent reader, inspect its internal parts, OCR rendered pages where needed and check known test values. Block release after a mismatch. |
| **Financial consistency review** | A rewritten result may preserve all numbers and still misstate performance | Show source and draft claims together. Check sign, currency, scale, period, percentage versus percentage points, and which client each result belongs to. Require explicit acceptance for omissions and new claims. |
| **Client rules and aliases** | A project codename or internal abbreviation can identify the client | Scope aliases, recipients, product names, domains and blocked phrases to one client. Disallow external use by default. Do not reuse a mapping across clients. |
| **English, Arabic, Hindi and Gujarati testing** | Teams mix scripts, transliterations, Indian numbering and currencies | Report misses and false alarms per language and format, including mixed right-to-left text, Arabic decimals, lakh and crore. Use manual review when confidence is inadequate. |
| **Release approval and environment checks** | A self-check box is insufficient for sensitive results | Add independent PM approval for any future release workflow. Test network isolation, endpoint controls, file sync, browser services, clipboard history, crash recovery and cleanup on real target machines. |

### 2. Make everyday use easier

1. **Click to mask everywhere** with a per-occurrence exception list, keyboard review, and navigation from a finding back to the page, table or cell.
2. **One review for related files** with consistent aliases inside the session. Preview all files together and prevent silent partial exports.
3. **A private review receipt** containing app version, policy version, counts, omissions and approval status. Exclude original values, snippets, filenames, client names and the lookup table. Even counts can be sensitive.
4. **Permanent removal mode** that generates a new copy, discards mappings, verifies the saved content and explains what still remains. Keep the reversible drafting path visibly separate.
5. **Document-specific controls** for redacting whole Excel columns, preserving table structure, checking for inconsistent totals, and excluding selected paragraphs. Add PowerPoint, screenshots and meeting transcripts once the same tests can be applied to them.

### 3. Company deployment, after the pilot

- Sign and package installers with approved developer certificates. Test clean installation, updates, uninstall and rollback under existing IT controls.
- Evaluate an encrypted local project store only if people need to resume work. Use the operating system’s credential store, short retention, separate client keys and tested deletion. Keep session-only operation available.
- Evaluate centrally managed rules and role-based approvals. Keep client content and mappings off the management service.
- Consider a connector for a specifically approved model only if written policy allows it. Show the exact outbound text, destination and policy result. Never fall back to an online model when a local task fails.

## Mac and Windows architecture

| Capability | Mac pilot | Windows pilot |
| --- | --- | --- |
| Desktop surface | Native SwiftUI app in the macOS App Sandbox | Portable x64 and ARM64 executables open an embedded local interface in Microsoft Edge using a temporary profile |
| Detection | Shared rules plus Apple Natural Language | Shared rules and private terms. No equivalent general name model yet |
| English scans | Apple Vision | Bundled Tesseract OCR and English language data |
| Key sentences | Local sentence embeddings | Local word-frequency ranking |
| Writing | Apple's on-device Foundation Models where available | Optional Edge Prompt API only if already available. A fresh profile may have no model. Manual editing works independently |
| Restore and export | Local session. Newly generated PDF, Word, Excel and TXT | Same shared validation. PDF is a rendered image of reviewed text. Windows file selection, saving and cleanup need device testing |
| Privacy boundary | No app network entitlement | Local app content blocks network connections. Edge is a separate process with its own services and policies. No equivalence to an OS-level network block has been demonstrated |

**Windows recommendation.** Retain the portable build for fictional usability testing. For a managed deployment, evaluate a signed native shell with a bundled, version-pinned ONNX model that works on a standard CPU. Measure memory and latency on office laptops. Test [GLiNER’s ONNX export](https://github.com/urchade/GLiNER/blob/main/docs/convert_to_onnx.md) for recognizing names, custom projects and organizations. Check the license and supported languages of the exact model weights separately. [Windows ML](https://learn.microsoft.com/en-us/windows/ai/cards/windows-ml-platform-card) also supports hardware acceleration and can acquire components on demand, which requires an explicit offline provisioning plan. [Microsoft’s Edge Prompt API](https://learn.microsoft.com/en-us/microsoft-edge/web-ai/prompt-api) is a developer preview. Its availability should never determine whether users can mask a file.

**Trade-off.** A shared engine reduces duplicated rules and makes failures reproducible. Native document readers and language models still produce different results. A single approved set of fictional inputs with per-platform expected checks matters more than an identical-looking interface.

## Suggested go or no-go trial

Start with **60 fictional documents** across the four team languages, three primary formats and five examples per combination. Add image-only and mixed PDFs, unusual Excel formats, ambiguous dates and adversarial edits. Keep a separate expected-answer list. Test both operating systems with network access monitored by IT.

- Seed at least one hidden detail and one public-looking clue in every relevant case. Require zero known critical values in masked exports and zero silent skipped pages in the test set. Any critical miss stops the trial pending a fix and retest.
- Check restored values for exact equality, count and order. Alter the direction, sign, entity and period independently. A wrong draft should be stopped or clearly flagged before release.
- Ask a PM to prepare a draft without help. Record elapsed time, manual corrections and any accidental selection of a private copy. Have another reviewer try to identify the client from context alone.
- Test standard Windows x64, Windows ARM64 if deployed, and the Mac with the model available and unavailable. Check file contents, browser traffic, temporary storage and cleanup after both normal exit and a crash.
- Treat this as a proposed pilot criterion. Passing a finite test set cannot prove a document is anonymous. Use real material only after the company and client restrictions have been reviewed and the workflow has been approved.

## Naming recommendation

**BriefVeil** — *Mask client details before AI.* The name describes preparing a brief and concealing sensitive details, while leaving room for projects beyond finance. Keep Project Brain as a possible umbrella for wider delivery tools.

**BriefMask** is a more literal alternative. **VeilDraft** is less attractive because the similar reversed name [DraftVeil](https://draftveil.com/) is already an AI product. QuietLedger also has an [existing finance app](https://apps.apple.com/ae/app/quietledger-expense-tracker/id6776480678). The initial web screen did not surface an obvious matching BriefVeil privacy app. Before spending on branding, check relevant national registers, [WIPO](https://www.wipo.int/en/web/global-brand-database), pronunciation with the team and domain availability. No name has been registered or legally cleared.
