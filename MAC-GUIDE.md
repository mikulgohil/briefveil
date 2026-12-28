**Historical 1.1 reference.** For the Team 2.0 release, installation steps, current limitations and verification results, see the [Team guide](TEAM-GUIDE.md).

# BriefVeil for Mac

**Private pilot · Use fictional data until your company approves the workflow.** You can try the whole process without opening a real client file.

Double-click **BriefVeil.app**. No terminal, account, separate Codex session, API key or server is needed. This locally signed build targets Apple silicon and macOS 26 or later. Keep the application and its files in an unsynced local folder. The app is intended for use on this Mac and has not been notarized for distribution.

## Try a two-minute review

1. Select **Financial update**. Compare the original on the left with the masked preview on the right. Open **Replacements**. A repeated name should have the same placeholder in both places.
2. Find the word *monsoon*. The app has no way to know that this ordinary word is an internal code. Choose **Mask a phrase**, type **monsoon**, and click **Run review**. Verify that it now reads **[PRIVATE_01]**. On the test Mac, this brought the total to nine matches.
3. Read every remaining word. Look for aliases, locations, project clues, unusual transactions and numbers written as words. Add one phrase per line if needed. **Hide context** leaves only placeholders, which still reveal their types, order and frequency.
4. Tick **I checked the masked text**. For an exact round trip choose **Edit manually** and **Open editor**, then **Restore locally**. Compare the result with the original. To see the safeguard, delete one placeholder in the draft and try restoring again.
5. For an AI rewrite, choose **Back to masking**, **Polish text** and **Run locally**. Use **View source** to compare. Keep every placeholder in its original order, including repeated ones. Fix omissions in the editable draft and restore again. A successful restoration only verifies the placeholders.
6. Select **Export** and check the selected content. **Restored draft contains the private originals.** The default is a masked copy, even after restoration. A restored draft must be selected explicitly. Choose **Masked text** or **Masked draft** for a masked copy. Check the preview, select a format, confirm and choose a new local filename. Exports are unencrypted.
7. Select **Clear session** when finished. Loading a new document or closing the app also discards the working session. Save any required output first. There is no saved lookup for restoring an exported file later.

## Check a change without a writing model

Choose **Quarterly figures**, then **Check change**. For prior revenue choose 3,210. For current revenue choose 4,180. The displayed increase should be 30.22%. The result stays in the calculator. For plain numbers the app cannot infer units, currency, negative parentheses or whether the selected measures belong together. Use a positive prior value, dot decimals and commas for thousands. Check signs in the source before comparing.

BriefVeil checks for reintroduced known phrases, new digits, added contact patterns and some reversed English trends during drafting and before draft export. Test this by changing “up” to “down” in the original masked example. The check is a heuristic. It can miss altered facts and sometimes block an acceptable rephrasing.

## What the local models do

| Operation | What runs on the Mac | What to check |
| --- | --- | --- |
| Read and mask | PDFKit, Vision for English scans, a local Office reader, Apple Natural Language name detection and bundled rules | These need access to the original content. They can miss names, aliases, text in images or indirect clues. Language coverage varies. |
| Key sentences | Apple sentence embeddings rank the masked text and select up to three original sentences | Requires a supported language and up to 500 sentences. Shortened results stay masked. |
| Polish text or Write email | Apple's on-device Foundation Models writer receives the reviewed, masked passage | Requires Apple Intelligence to be available on this Mac. Limit of 4,500 UTF-16 units. Use a short section. There is no online fallback. |
| Edit manually and restore | A local session checks placeholder order and count and rejects unexpected digits or malformed tokens | A changed sentence can still reverse financial meaning. Verify facts, dates, currency, direction and attribution. |

In the fictional test, the writer removed the sentence about the code word while preserving all eight original placeholder occurrences. The app warned that the draft had fewer sentences. It cannot catch every omission or change of meaning. Do calculations on the approved original figures separately. A writer working with placeholders cannot calculate the hidden values.

## Test the files in Examples

| File | Try this | Limits |
| --- | --- | --- |
| finance.pdf | **Open document** to read a two-page PDF | Compare extracted text with each page. Visual layout, images and embedded objects are excluded. |
| scan.pdf | **Scan PDF · English** to recognize the bank and AED 850 million | Automatic OCR runs on pages without text. Use full-page OCR for mixed pages. Check decimals, signs and reading order. |
| finance.docx | **Open document** to review body paragraphs and a table | Main text only. Headers, footers, images, comments and notes are outside the review. Some invisible or revised body text may still be extracted. |
| finance.xlsx | Review two visible worksheets, an omitted formula result and the percentage | Reads cell values, skips explicitly hidden sheets, rows and columns, and ignores sheet names and comments. Formula results may be stale or unavailable. Dates can appear as serial numbers. Visible results can reflect hidden inputs. |
| Masked-Example.docx | Open this output in a local Word viewer to see the final nine masks | Generated from **Financial update** after adding *monsoon*. Reserved brackets prevent reimport as a raw document. |

**Exports** are new TXT, PDF, DOCX or XLSX files built from the selected text. The original stays unchanged. Word exports use paragraphs and tabs. Excel exports use text cells, tabs for columns and generic worksheet names. Formatting, comments, original file properties, macros, live formulas, charts and embedded media are not carried over as objects. This workflow does not redact the source document itself.

**Input limits** include 32 MB per file, 100 PDF pages, 100,000 UTF-16 units of extracted text, 5,000 matches, 512 worksheet columns and 50 additional phrases of up to 240 characters each. UTF-8 TXT and CSV are accepted. Use current macro-free DOCX and XLSX files. Older DOC and XLS files, locked PDFs, some unusual layouts, reserved brackets and some restricted content are unsupported. Split large files locally if an import times out. Respect document restrictions and company policy.

## Privacy boundaries

- The app has the macOS App Sandbox and user-selected file access. It has no client or server network entitlement, cloud connector, analytics service, automatic file upload or automatic export. It does not intercept other apps. Nothing typed directly into a separate AI product passes through BriefVeil.
- Names, figures and their mapping are held in the working session. Clearing releases app state. It cannot securely erase system memory, clipboard history, backups, original files or exported documents. Keep screens, keyboard tools, clipboard syncing, folder syncing and backups in mind. Some common synced destinations are blocked, but the app cannot identify every sync service.
- A masked document can still identify a client through context. Do not send content to an external model or use unreleased financial data without the required security, client and management approvals. This build has not undergone an independent security assessment.

## For the developer

The source archive includes the Mac app, its shared local rules and an earlier standalone browser demo. Use a recent Xcode toolchain with the macOS 26 SDK or later. Run these commands from the extracted source folder.

~~~sh
bash mac/build.sh
codesign --verify --strict --verbose=2 .build/BriefVeil.app
codesign -d --entitlements - .build/BriefVeil.app
node --test test/*.test.cjs
~~~

The build uses the system frameworks and zlib. The Team build also requires Node and the bundled runtime inputs. To reproduce the file checks with Python 3, use an environment with python-docx, openpyxl, reportlab, Pillow and pypdf. Keep the fixture directory separate from real documents.

~~~sh
python3 test/fixtures.py .build/fixtures
bash mac/test.sh .build/fixtures
python3 test/verify.py .build/fixtures
~~~

On this Mac, 26 JavaScript checks and 24 native checks passed. The command-line Vision test failed, while the packaged app correctly recognized the fictional scanned PDF and masked its bank and amount. Verify OCR and on-device writing in the actual app. Independent readers also opened the generated PDF, DOCX and XLSX files and checked them for the test secrets. These examples establish basic functionality only.
