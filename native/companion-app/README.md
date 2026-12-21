# Cyber Studio — Termux Companion

**Active target:** a separate Android wrapper around the user's existing Termux app. The wrapper does not embed or modify Termux. The earlier embedded-Termux build direction is superseded; its bootstrap/build work remains historical and out of scope.

## Implemented scope

- Standalone Android host with a bundled Russian/English React dashboard served through `WebViewAssetLoader` on a local-only origin. Network loads and external WebView navigation are blocked.
- Read-only discovery of the `com.termux` package, version, Termux-owned `RUN_COMMAND` permission declaration/current grant, and exported service. Permission requests and opening Termux require explicit user actions; Cyber Studio never changes Termux settings.
- **Nine fixed RUN_COMMAND scenarios:** one `printf` connection probe; read-only cached `apt-cache --no-generate search` and exact `show`; typed APT index refresh, upgrade-all, install, and remove; and selected Python/Node.js script execution. Commands use fixed executables and separate argv, not a shell string. APT state changes and each script run receive separate native confirmations. Output/history is bounded; there is no live stream, process stop control, or automatic retry.
- A private callback receiver and task repository (at most 12 records; stdout/stderr/error text capped at 4096 characters; the dashboard shows up to 6). Termux reports its successful internal result as Android `Activity.RESULT_OK` (`err = -1`); this is distinct from the shell `exitCode`. Missing/invalid callback fields remain unknown/invalid, not success. A user may inspect Termux and explicitly confirm a later, new attempt.
- Read-only Payload Inspector: the user selects one document with Android `ACTION_OPEN_DOCUMENT`; Cyber Studio reads no more than 32 MiB and shows sanitized metadata, a 64-byte header, simple signatures, and complete SHA-256/CRC-32 only when EOF is confirmed. The URI is not retained. Content is not uploaded by Cyber Studio, but a cloud-backed provider may download or sync it. This is not malware detection or a Termux file browser.
- Built-in Python/Node.js/C++ starter gallery. The user can preview/copy a fixed source template or create a new project containing that fixed source plus `README.md` through the selected Termux HOME SAF grant. Project creation is confirmed natively, never overwrites existing files, and does not compile, install dependencies, or execute code.

## Termux HOME files and projects (SAF)

- The user explicitly chooses a writable folder through `ACTION_OPEN_DOCUMENT_TREE`. Only the original Termux DocumentsProvider authority (`com.termux.documents`) is accepted. The URI is retained natively as a scoped persistable SAF grant when Android supplies one; WebView receives only a display name/capability, never the URI or a filesystem path. The grant can be forgotten in the UI.
- A text write accepts one safe ASCII filename (up to 96 characters) and plain UTF-8 text (up to 32 KiB). A fixed native Android confirmation displays the name, selected folder, byte count, SHA-256 and a short preview. It creates a new document; it never asks the provider to overwrite an existing item. Termux may add a suffix on a name collision. Text is data, not a command, and writing a script does not run it.
- A starter project uses one fixed dependency-free Python, Node.js, or C++ template and creates a new folder containing the source file plus `README.md`. It does not compile, install dependencies, or run code. If a later write fails, the task is marked partial; inspect the folder before manually trying again. No automatic cleanup or retry is attempted.
- Both writes use `DocumentsContract` through the selected Termux tree grant. The wrapper rechecks the provider/tree and validates document IDs before writing. No broad storage permission, direct Termux-private-file access, or caller-provided path is used.

## Selected Python/Node.js scripts

- The user selects one `.py` or `.js` document using Android `ACTION_OPEN_DOCUMENT`. The picker result must come from the original `com.termux.documents` provider. Native code queries the provider, checks that the document is a regular non-root item below Termux HOME, matches its display name to the final path component, and reads at most 256 KiB.
- Source must be strict UTF-8 and must not contain hidden control or bidirectional-formatting characters. Cyber Studio displays the selected filename, fixed interpreter, byte count, SHA-256 and a 4 KiB preview. The document URI and Termux path are not exposed to JavaScript or task history.
- Each run gets a fresh native confirmation showing the script identity, interpreter, size, hash and fixed working directory. Before dispatch, Cyber Studio rereads the SAF document and compares its identity, size and SHA-256. It then invokes only `/data/data/com.termux/files/usr/bin/python` or `/data/data/com.termux/files/usr/bin/node`, passes the validated HOME path as one argv item, sets the fixed Termux HOME working directory, and supplies no caller arguments or shell text.
- This is **not a sandbox or security scan**. The complete selected program runs with Termux user's privileges and can read/write accessible Termux files or use the network. A content recheck cannot prevent a change immediately after dispatch; run only code you trust. JavaScript source is a `.js` file to select in Cyber Studio, not a command to paste at the Termux shell prompt. There is no live output or remote stop/cancel feature.
- SAF `DocumentId` is an Android provider value, not a general public filesystem-path contract. At pinned Termux submodule HEAD `29e2f153cbc2434c7a448b16125cd800889ccf15`, `TermuxDocumentsProvider` exposes HOME, returns `File.getAbsolutePath()` as the ID, and declares `${TERMUX_PACKAGE_NAME}.documents` (expected `com.termux.documents`). The companion accepts only `/data/data/com.termux/files/home` and validated descendants. The already-dirty Termux worktree from earlier Stage 8 work adds `SandboxFilePathPolicy` canonical HOME containment for provider queries/creation; this continuation only inspected that worktree and did not modify it. This adapter is source-specific, not a guarantee for every installed Termux fork/version. A changed authority/ID format fails closed; verify the installed provider on a real device before release.

## Manual opt-in and operational limits

For RUN_COMMAND features, the user must install/open the separately distributed original Termux app and grant Cyber Studio `com.termux.permission.RUN_COMMAND`. Only if an actual RUN_COMMAND request returns Termux's external-app policy error should the user manually add `allow-external-apps=true` as a line in Termux's `~/.termux/termux.properties`; it is a configuration property, not a shell command. Cyber Studio never reads or edits that file. The setup card continues to label this step “manual” because it cannot inspect Termux settings; that label alone does not mean the property is missing. If a connection check returns the fixed marker and exit code 0, do not change this setting. SAF file/project operations do not require RUN_COMMAND; selected script execution does.

The Termux integration is intentionally narrow. There is no arbitrary command textbox, JavaScript-to-shell method, shell-string concatenation, embedded PTY/bootstrap, `$PREFIX` browser, general compiler, or sandbox for user code. Interactive sessions remain inside the real Termux app. Source changes have not been device-tested unless explicitly recorded below.

## Identity and install safety

| Variant | Application ID | Notes |
|---|---|---|
| `productionDebug` / `productionRelease` | `com.pavliksvr34.cyberstudio` | Collides with the known legacy Termux fork. Do not install without a separately approved migration plan. |
| `sandboxDebug` | `com.pavliksvr34.cyberstudio.test` | Isolated test identity; use this variant for any later approved test. |

The Java namespace is `com.pavliksvr34.cyberstudio.companion`. The manifest does not declare `sharedUserId`; it queries only `com.termux` and declares only the RUN_COMMAND permission. No Termux source/configuration was changed for this wrapper work.

## Checks

Run from the repository root:

```sh
bash native/companion-app/scripts/build-web.sh
bash native/companion-app/scripts/test-webview-url-policy.sh
bash native/companion-app/scripts/test-localization.sh
bash native/companion-app/scripts/test-task-result-parser.sh
bash native/companion-app/scripts/test-package-search-query.sh
bash native/companion-app/scripts/test-package-name.sh
bash native/companion-app/scripts/test-fixed-termux-command.sh
bash native/companion-app/scripts/test-state-change-requests.sh
bash native/companion-app/scripts/test-task-repository.sh
bash native/companion-app/scripts/test-payload-file-analyzer.sh
bash native/companion-app/scripts/test-starter-template-catalog.sh
bash native/companion-app/scripts/verify-source.sh
```

`build-web.sh` compiles the TypeScript/Vite UI and writes the single-file bundle to `app/src/main/assets/cyberstudio/index.html`; rebuild it after web-source edits. `test-localization.sh` verifies matching Russian/English keys, referenced UI strings, and no unlocalized JSX text. The JDK-only `test-state-change-requests.sh` covers bounded text writes, fixed projects, HOME DocumentId validation, selected-script request constraints, fixed Python/Node argv, and defensive copies. `test-fixed-termux-command.sh` covers the connection/package executable+argv tuples; `test-task-result-parser.sh` covers callbacks/statuses/output truncation; the remaining smoke scripts exercise their named validators/analyzers/repository. These source checks do not replace Gradle compilation, device SAF testing, or RUN_COMMAND device testing.

Compile the isolated test identity using a JDK 17+ and Android SDK Platform 36:

```sh
JAVA_HOME=/path/to/jdk17+ ANDROID_HOME=/path/to/android-sdk \
  ./native/termux-app/gradlew -p native/companion-app :app:compileSandboxDebugJavaWithJavac
```

The wrapper script is used only as a Gradle launcher; the `-p` target is `native/companion-app`, not the Termux app. This source archive excludes the Termux submodule and does not bundle a Gradle wrapper, so an extracted copy needs Gradle 9.2.1 installed or a separately supplied wrapper. `:app:assembleSandboxDebug` succeeded with the cached JDK 17/Android SDK. The current callback-parser artifact is `/home/user/TermuxV5_CyberStudio_Companion_sandboxDebug_callback_footer_fix.apk` (1,495,759 bytes; SHA-256 `ce68b1897d11ff12840555ba3854f31f83f389c60bf0328aec61791ea6f72d0c`). It honors Termux `err=-1` as `Activity.RESULT_OK` and accepts only the exact fixed marker, optionally followed by the specific `[Process completed - press Enter]` footer observed in the user's callback (with line-ending variants). `apksigner` verified v1/v2 signatures; the signer is the standard Android debug certificate (SHA-256 `ac42d878bf7c6443b854a7a48d59dc627211de413a422d5ffb9ebb0e77c12641`). `aapt` reports package ID `com.pavliksvr34.cyberstudio.test`, minSdk 23, targetSdk 36, and only declared permission `com.termux.permission.RUN_COMMAND`; APK ZIP integrity passed. This is a debug artifact, not production/release signing validation. A user screenshot after installing the footer-compatible APK shows the connection check as **successful**, with the fixed marker, `[Process completed - press Enter]`, and exit code 0. Further user screenshots also confirm read-only `apt-cache --no-generate show python` and `search python` against the local cache, both with exit code 0; search output was bounded at 4096 characters as designed. A further user screenshot confirms a read-only inspection of a 28.32 KiB Markdown document: full read, MIME type, SHA-256, CRC-32 and first-64-byte sample were displayed. Its “unknown signature” is not a malware verdict. Together, these screenshots verify only the fixed probe, two cache reads, and this generic document inspection—not Termux HOME provider/tree grants or broader Android/Termux acceptance. ADB is not forwarded to the Agent workspace. SAF write/project and selected-script device tests remain unverified. Do not install the production application ID or edit the separate Termux project to make this wrapper compile.

## Remaining release gates

- Current workspace source checks are recorded as passing in `docs/HANDOVER.md` and `docs/CHANGELOG.md`; rerun them after source changes.
- Sandbox Java compile, `assembleSandboxDebug`, APK ZIP integrity, package/permission metadata and debug-signature verification passed. User screenshots confirm the fixed connection probe, read-only package details/search, and generic selected-document inspection on-device. This is limited device evidence, not full acceptance.
- The old `INVALID_RESULT` task can remain in history; the fresh task showed success. Do not refresh the package index again—the screenshots already show that state-changing operation returned exit code zero.
- The setup card's “manual” external-apps row is informational, not a live check. Do not change `termux.properties` unless Termux actually reports its external-app policy error; never paste the property into the shell.
- Remaining device gates: original Termux provider authority, tree/read grants, HOME DocumentId behavior, create-only writes, collision suffixes, project partial failures, and selected-script preview/hash/run. Record Android and Termux versions; current screenshots additionally confirm generic `ACTION_OPEN_DOCUMENT` read-only inspection, but not the Termux DocumentsProvider HOME tree/write flows.
- The old root-project demos (Build Hub cookbook, Payload Inspector demo, Duel Arena, Canvas animation, and JavaScript playground) are not automatically native Termux capabilities. This Companion's SAF and fixed RUN_COMMAND workflows are separate implementations and do not convert those demos into live builds, package lists, file analysis, benchmarks, or sandboxed execution.
