# Earlier browser prototype

The sections below refer only to the optional HTML demo. It has a smaller set of features and simulates a reply.

A private, offline exercise for website and finance teams. All names, organizations, amounts and projects in the examples are invented. Use fictional text only.

## Run the browser demo

Open **Project-Brain-Masking.html** in a current desktop browser with JavaScript enabled. There is no server, setup, extension, account or model download. You can disconnect from the internet. Use a profile without browser extensions or cloud-based text assistants.

1. Start with **Financial update**. Inspect the original next to the masked preview. Hover over either occurrence of the same name to find its counterpart.
2. Open **View replacements** to check the seven distinct values across eight matches. The matching fields share a placeholder when the type and exact original text agree.
3. Turn on **Hide context**. Only the placeholders remain. The field types, order and counts still convey information.
4. Turn it off and choose **Try a local reply**. The app wraps your masked text in a short template. Edit the greeting and choose **Restore locally**. Compare the result against the original before trusting it.
5. Delete a placeholder from the simulated reply and try again. The app withholds the draft. Use **Reset draft** to start again.
6. Go back and choose **Hindi & Gujarati**. The word *monsoon* is intentionally left visible. Choose **Mask a phrase**, enter *monsoon*, then select **Apply masks**. Review again.
7. Try **Blocked example** and **Clear session**. Clearing removes the source text, draft, phrase list and lookup from the working view. It cannot erase memory at the operating system level or remove browser history, clipboard contents, backups or source files.

## What the prototype does

- Detects labelled entities, likely names, company suffixes, selected project labels, email addresses, common money and percentage forms, dates and numeric characters using local rules.
- Accepts typed or pasted examples and UTF-8 TXT or CSV files up to 12,000 characters, 48,000 bytes and 350 matches. The CSV import treats unquoted commas as separators. It does not evaluate formulas. Use a CSV file instead of pasted text to separate adjacent numbers divided by commas. Line endings normalize to LF.
- Supports 50 additional literal phrases up to 240 characters each. Matching ignores case and can include a substring within another word. Overlapping phrases may expand the mask. Changes to the source rebuild the review. New examples clear the extra phrases.
- Rejects certain secret-like strings, long account-like numbers, control characters and reserved square brackets. It rejects new digits or malformed, missing, extra or reordered placeholders in a draft.
- The app has no provider connection, telemetry, clipboard access or deliberate persistent storage. Its page policy restricts scripts to the embedded build and disables network connections. Opening the file does not change your ChatGPT, Claude or Gemini configuration.

## Limits

This is reversible masking. It does not anonymize a document or establish that a prompt can be sent outside a company. Unusual names, aliases, multilingual text, number words and contextual clues can be missed. Common phrases can be masked by mistake. The mixed-language samples illustrate selected rules, not comprehensive language support.

The draft is a local simulation. Do not paste it into another service or import a response from elsewhere. Similar tokens can recur in different sessions. Preserving token order cannot prove that a sentence still has its original meaning. Some English direction changes are flagged. Other changes can pass. The app does not calculate, verify amounts or inspect Excel, Word, images or PDF files.

This source folder is independent of the public Project Brain repository. It makes no changes to the existing application, model routing or data policy.

## Developer checks

Use Node.js 24. No package install is required.

```sh
node build.cjs
npm test
```

- `src/mask.js` implements detection, token assignment and restoration.
- `src/page.html`, `src/studio.css` and `src/studio.js` define the review workflow.
- `build.cjs` embeds these files and computes the script hash. Rebuild after any edit.
- `test/engine.test.cjs` checks examples, restoration, generated cases and static page controls.
- `test/workflow.test.cjs` runs the generated script in a small in-memory UI harness. Real browser, accessibility, independent security and privacy reviews remain outstanding.

## Before considering a real pilot

Use synthetic evaluations with a human-reviewed answer key. Measure missed entities, over-masking, full-document exposure and restoration errors separately for each language and format. Require an approved local environment and company and client authorization before considering any real data. A production provider path would need authenticated access, isolated per-request mappings, reviewed outbound content, logging controls and independent testing. Keep raw drafts, dictionaries, mappings and client documents out of version control.
