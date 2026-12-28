**Historical 1.1 reference.** For the Team 2.0 release, installation steps, current limitations and verification results, see the [Team guide](TEAM-GUIDE.md).

# BriefVeil for Windows · Private pilot

**Use the fictional examples only.** The Windows executables were cross-compiled on a Mac. Their machine types and embedded contents were verified. The document engine was tested locally with a simulated browser environment. The launchers, actual Edge interface, Windows save dialog, operating system behavior and optional writer have not been run on a Windows device.

## Try the workflow

1. Extract the package to an unsynced local folder on a test PC. Use **BriefVeil-x64.exe** for Intel or AMD systems. Use **BriefVeil-arm64.exe** for Windows on ARM. Microsoft Edge is required. These executables are unsigned. If organizational controls or Windows block a file, stop and ask your IT reviewer to assess the build. Do not disable protections.
2. Choose **Financial update**. Compare the two panes. The ordinary word *monsoon* is a fictional code word. Use **Mask a phrase**, enter **monsoon**, then **Run review**. The sample should show nine matches, with the repeated name sharing one placeholder.
3. Use **Replacements** to search original values. Check remaining context and spelling variants, then tick **I checked the masked text**. To see why direct editing needs checks, choose **Edit manually**, open the editor and add *monsoon* in plain text. The draft should be blocked. Remove it and change *up* to *down*. A simple English trend check should stop that change too.
4. Keep all placeholders in order, verify wording and select **Restore locally**. Open **Export**. The masked copy must still be selected. A deliberately selected restored copy contains the real values. New files are unencrypted. Use a fresh filename in an unsynced location. Do not save inside the temporary app profile.
5. Try **Quarterly figures** and **Check change**. Select 3,210 and 4,180 for a 30.22% increase. The calculation uses the original values on this device and stays out of drafts and exports. Use a positive prior amount, period decimals and comma thousands separators. Verify units, period, accounting signs and currency before using a comparison.
6. Choose **Clear session** or close the window. The app provides no saved lookup. Keep any needed output before closing. Exports, clipboard history, caches and operating system traces are separate.

## What works without a writing model

The engine uses rules and user phrases for masking. English scan recognition uses a bundled Tesseract model. Key sentences are ranked by local word frequency. Shortened summaries stay masked. The Windows build does not yet include the Mac name-detection model.

The optional **Polish text** and **Write email** actions require the browser to report an already available local language model. The app does not request a model download or use a cloud fallback. Expect these actions to be unavailable on many devices, particularly with a fresh Edge profile. Do not change experimental browser settings for this pilot.

## Document examples and limitations

| Input | Expected test observation |
| --- | --- |
| finance.docx | A fictional person, a bank, revenue, a percentage, email and a table amount are masked. The header is skipped. |
| finance.xlsx | Two visible sheets, distinct column headings, one missing cached formula result and a 50% change from 1,200 to 1,800. Hidden test markers stay out of the preview. |
| finance.pdf | Two pages of searchable text. Check the order and digits. |
| scan.pdf | The English OCR model should find the bank and AED 850 million. Verify every digit. |
| Masked-Example.docx | Sample output from the built-in financial update. View in a local document reader. Raw imports reserve square brackets for placeholders. |

Files must be local, macro-free PDF, DOCX, XLSX, TXT or CSV. Limits include 32 MB input, 100 PDF pages, 100,000 UTF-16 units, 5,000 matches and 512 worksheet columns. An import can time out. Choose **Scan PDF in English** for mixed scans. Large images, some fonts and protected documents can fail. Word extraction focuses on paragraphs and tables. Sheet names, comments, most embedded objects, formatting and hidden worksheet content are excluded. Visible formula caches can be stale or contain sensitive results. Dates may be serial numbers.

Exports are new documents made from reviewed content. TXT and DOCX carry text. XLSX writes literal text cells, with tabs delimiting columns. Windows PDF exports contain page images of reviewed text and are not searchable. No feature modifies the source in place. A clean preview cannot prove that all identifying clues were removed.

## Privacy boundary and device acceptance

The executable opens an embedded local HTML application with a new temporary Edge profile. It has no web server. The page restricts connections with a content security policy and carries its document libraries and English OCR data. The launcher asks Edge to disable sync and background networking for its process. It attempts to delete its own temporary directory when Edge exits. Actual behavior can depend on browser policies. A crash or locked file could leave a temporary directory under LOCALAPPDATA with a BriefVeil-session- prefix.

The page policy cannot guarantee offline behavior for Edge itself, operating system services, extensions, cloud storage, screen capture tools, backups, keyboard assistants or the clipboard. The app cannot enforce company policy elsewhere. Before a company trial, IT should validate both builds on representative devices, including offline startup, traffic monitoring, export inspection, policy compatibility, cleanup on exit and behavior after crashes. Review missed names and context with a second person. Do not use this build with real client material.

## Rebuild and test

The source ZIP includes a runtime-inputs directory with pinned build assets and licenses. Use current Node and Go toolchains. These builds used Node 24 and Go 1.26. Run from the source folder in a Bash shell.

~~~sh
export BV_MODULES="$PWD/runtime-inputs"
export GOPROXY=off
bash windows/build.sh
node --test test/*.test.cjs
~~~

The output folder is .build/portable. The build reads PDF.js 5.6.205, JSZip 3.10.1, pdf-lib 1.17.1, Tesseract.js and its core 7.0.0 and English data 1.0.0. Third-party terms are in Notices.txt. The wrapper passes the English code to the local OCR initializer after loading the embedded bytes.

For additional tests use the synthetic fixtures described in the Mac guide. The optional Node desktop harness needs happy-dom 18.0.1, xml-js 1.6.11, @napi-rs/canvas 0.1.100, JSZip and pdf-lib as development packages. It exercises DOM actions, reads XML through a test adapter, renders through a local canvas library and uses the bundled OCR worker. Use the separate Playwright 1.62.1 test on a host that permits browser automation. Playwright could not start Chromium in the restricted Mac command environment.

~~~sh
node test/desktop.cjs .build/fixtures
node test/portable.cjs .build/fixtures
~~~

The Mac engine checks cannot substitute for running the real Windows application. A Windows device test is the next release gate.
