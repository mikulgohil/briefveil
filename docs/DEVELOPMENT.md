# Building and verifying BriefVeil

Use the repository root for all commands. The shared Team workspace is a self-contained HTML application. It does not need a local server or a running language model. The Mac individual editor and Windows launchers are additional build targets.

## 1. Get the code and run the core tests

Use Git and Node.js 24 with npm. The test suite uses only Node built-ins, local code and fictional fixtures. API transports are simulated.

~~~sh
git clone https://github.com/mikulgohil/briefveil.git
cd briefveil
npm test
~~~

The suite reads the tracked early browser example for regression tests. If changing the early template or the shared masking engine, run `node build.cjs` to refresh `Project-Brain-Masking.html` before testing.

## 2. Build the Team workspace

**From GitHub**, install the pinned top-level packages on a development machine with npm access. This step is separate from using the app. It does not require a client document or a provider key.

~~~sh
npm install --ignore-scripts --no-audit --no-fund
npm run build
~~~

**Offline alternative.** An existing local pilot source kit may include a `runtime-inputs/` directory. Place that directory at the checkout root and run `npm run build` without the install step. The builder checks `BV_MODULES` first, then `runtime-inputs/`, then `node_modules/`. Set `BV_ENG` only if the English data package is stored separately. The GitHub source download excludes the dependency bundles.

The build checks 19 input files against [the reviewed SHA-256 list](../scripts/runtime-sha256.json). It also checks versions for the main libraries. These checks cover the bundled inputs. They do not certify all transitive dependencies or replace dependency review. Investigate any mismatch before changing the expected hashes.

| Output | Purpose |
| --- | --- |
| `.build/portable/BriefVeil-Team.html` | Open locally in Safari or Edge. This is the Team pilot. |
| `.build/portable/BriefVeil.html` | Earlier individual review interface |
| `.build/portable/Notices.txt` | Bundled third-party license notices |

Start disconnected with the fictional sample batch. See [the pilot exercise](PILOT.md). Do not enable external sending to test the workspace.

## 3. Optional build targets

| Command | Prerequisites | Output |
| --- | --- | --- |
| `npm run build:mac` | macOS with Swift, the macOS 26 SDK, signing tools and the workspace inputs | `.build/BriefVeil.app` with a local ad hoc signature |
| `npm run build:windows` | Bash, Go, the file utility and the workspace inputs. Tested as a cross-build with Go 1.26 on Mac. | `.build/portable/BriefVeil-x64.exe` and `BriefVeil-arm64.exe` |
| `npm run build:company` | Node 24 only | `.build/company-kit/` with deployment tools, browser guard, signed policy support and setup instructions. No active settings. |
| `npm run build:extension` | Node 24 only | `.build/extension/` containing the manifest, guard, name model and shared masker. It is not installed. |

To inspect a Mac build, use `codesign --verify --strict --verbose=2 .build/BriefVeil.app`. The Mac target requires macOS 26 or later. The Windows launchers use Edge. Neither platform package has distribution signing for general deployment.

The administrator CLI runs directly with Node 24. Use `node admin/gateway.cjs status` only after a test registry has been initialized. See [policy administration](../TEAM-GUIDE.md#optional-tools-kit). No registry or secret is included.

### Claude Desktop build

The extension uses pinned MCP server and core packages, Zod and esbuild. Install development dependencies with npm as above. Use a clean test checkout and review dependencies before running. The offline document runtime inputs do not supply the SDK or esbuild.

~~~sh
npm run build:claude
node company/compat.cjs
~~~

The build writes `.build/claude/BriefVeil-3.mcpb` with the MCP server, local review page and third-party notices. The SDK is bundled into the JavaScript entry point. Keep generated packages and signed test artifacts out of Git. Run `npm run test:claude` after installing the optional harness dependencies below. It exercises the packaged extension in a child process with synthetic records. On a test computer that allows loopback, `npm run test:claude -- --loopback` uses an actual temporary local HTTP listener while continuing to simulate the browser and Claude. Complete the managed acceptance checks in [CLAUDE.md](CLAUDE.md).

## 4. Document checks

For the optional harness, use an isolated development checkout. Besides the build packages, the tested setup used happy-dom 18.0.1, @napi-rs/canvas 0.1.100 and xml-js 1.6.11. The harness runs the generated interface in a simulated environment with fictional fixtures. Only run it against these generated test files.

~~~sh
npm install --no-save --ignore-scripts --no-audit --no-fund happy-dom@18.0.1 @napi-rs/canvas@0.1.100 xml-js@1.6.11
python3 -m venv .build/venv
source .build/venv/bin/activate
python3 -m pip install python-docx openpyxl reportlab Pillow python-pptx pypdf
python3 test/fixtures.py .build/fixtures
python3 test/team-fixtures.py .build/fixtures
npm run test:documents
python3 test/verify-team.py .build/portable/team-test.zip
~~~

The fixture scripts use a macOS Arial font. Native Mac tests additionally use `bash mac/test.sh .build/fixtures` and `python3 test/verify.py .build/fixtures`. See [known limitations](PILOT.md). The test harness does not launch Chrome. The separate legacy browser test is unnecessary for these checks.

## Source map

| Path | Responsibility |
| --- | --- |
| [src/mask.js](../src/mask.js) | Shared detection, placeholders, restoration and percentage changes |
| [team](../team) | Team interface, language model, format reconstruction, financial checks, encryption and signatures |
| [windows/files.js](../windows/files.js) | Shared Office parsing, PDF, OCR and document writers |
| [windows](../windows) | Portable bundler, individual editor and Windows launcher |
| [mac](../mac) | SwiftUI individual editor, Apple frameworks and Team launch button |
| [admin](../admin) | Optional local certificate registry and controlled API adapters |
| [claude](../claude) | Local desktop extension, approved text only, no model file paths |
| [company](../company) | [Company setup](COMPANY.md), staging, local hook CLI, Claude Enterprise verifier and reporting |
| [extension](../extension) | Manifest V3 paste, drop, file and common send checks |
| [test](../test) | Unit tests, synthetic inputs and independent verification |

The ignore file permits specific source paths. When adding a source file, explicitly include its path, inspect the staged diff and run the applicable tests. Keep local datasets, exported files, environment settings and credentials outside Git.
