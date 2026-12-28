# Pilot acceptance checklist

The exercise uses fictional data. A successful run demonstrates a workflow. Authorizing real client work is a separate decision for the client, data owner and security team.

## Five-minute demonstration

| Step | Try this | Expected result |
| --- | --- | --- |
| 1 | Start the sample batch. Compare the name of the bank in the memo and worksheet. | The same bank gets the same organization placeholder throughout this batch. |
| 2 | In the memo, change *up* to *down* without touching the rate. | The draft check blocks review. Reset the draft and check the source again. |
| 3 | On the spreadsheet, compare 1,200 with 1,800. | A 50% increase appears outside the draft. Confirm that both numbers are in the same units. |
| 4 | Save a fictional encrypted project, clear the session and reopen it. | A wrong passphrase fails. The correct one reconstructs the working project. |
| 5 | Check both documents. Select local masked output in the PM dialog. | The ZIP contains two reviewed files and a receipt. Reopen the files and verify the ZIP in the same session. |
| 6 | Consider a known client launch that readers could identify without any names. | The PM should withhold a release with identifying context even if every automated check passes. |

For a signed pilot use a separately generated PM identity and administrator identity. Verify fingerprints independently. Leave the provider model list empty. See [Team operations](../TEAM-GUIDE.md) and the [company rollout guide](COMPANY.md).

## Evidence from the local pilot

| Area | Evidence | Remaining work |
| --- | --- | --- |
| Rules, edits and approvals | 63 automated tests including altered, expired, replayed and revoked requests and three simulated provider responses | Independent security review, workflow testing with different people |
| Document handling | Seven fictional input files in a simulated browser environment. Separate readers checked a DOCX, XLSX, PPTX, two image-based PDFs and two text files. | Mixed-language layouts, Office and PDF reader compatibility, damaged files and visual checks |
| Native Mac editor | 24 command-line checks passed. Apple Vision failed on a scanned PDF. The bundled Team reader extracted the sample correctly. | Test the packaged app on the target Mac with OCR and model availability recorded |
| Windows | x64 and ARM64 executable types and embedded workspace inspected | Run both architectures on clean managed PCs, check downloads, save dialogs, cleanup and rollback |
| Browser guard | Simulated paste, drop, send and file events | Test real Chrome and Edge profiles, unsupported paths and false positives |
| Shared project | Independent employee copies, signed aliases, key rotation, encrypted restoration and reference tokens | Run the portable comparison on every target architecture |
| Claude Desktop | Packaged MCP server over stdio, simulated browser and loopback, one-file PM handoff and return | Test physical browsers, loopback binding, real tool sequences and enterprise controls with fictional material |
| Desktop handoff | Three sample walkthroughs and a signed Codex pass verified by the device checker | Review in an actual managed desktop profile |
| Agent checks | Local Claude Code and Codex subprocesses, isolated workspace tests, allowed and denied actions | Confirm hook loading, coverage and failure behavior on managed devices |
| Claude Enterprise | Signed simulated prompt, tool and file requests, replay checks and denial cases | Test vendor connection, TLS, group routing and outages with fictional data |
| External APIs | Simulated transports only | Keep disabled. Any future evaluation needs written approval, provider review and synthetic test data |

## Before considering client use

- [ ] **Security** reviews code, dependencies, key custody, policy replacement, approval reuse, local storage and data retention.
- [ ] **IT** tests managed devices, browser sync, clipboard, crash recovery, downloads and network behavior during each workflow. Confirm the app can operate disconnected.
- [ ] **Document reviewers** evaluate a labeled set of unseen fictional documents. Record missed sensitive spans, unnecessary masking and changes in financial meaning separately by format, language and writing direction.
- [ ] **Finance reviewers** compare restored changes to original monetary values, units, direction, period, attribution and totals. Test missing cached results, negative values and mixed scales.
- [ ] **PMs** test identity handoff, blocked files, expired approvals and rejection of identifying context. Record which signed outputs a receiving team will accept.
- [ ] **Release owner** signs distribution builds, defines update and rollback procedures and records findings before a rollout decision.

No checklist item grants an exception to a client or company restriction. Keep evidence that contains real information out of this repository.
