# Cyber Studio Companion Host — Stage 6 / 6.1

An independent Android application scaffold at `native/companion-app/`. It opens directly from the Android launcher and contains one bundled React/Vite dashboard. It does not depend on the Termux Fork Gradle project or submodule internals.

## Android identities

The `identity` flavor dimension keeps the original production/default ID while making an isolated sandbox variant:

| Variant | Application ID | Launcher label |
|---|---|---|
| `productionDebug` / `productionRelease` | `com.pavliksvr34.cyberstudio` | Cyber Studio |
| `sandboxDebug` | `com.pavliksvr34.cyberstudio.test` | Cyber Studio Test |

The sandbox ID is produced by `applicationIdSuffix ".test"`; `defaultConfig.applicationId` remains unchanged. The debug build type adds no extra suffix. The production ID still matches the legacy Termux Fork and is **not safe to install** without a separately approved migration path. Neither manifest declares `sharedUserId`.

## Implemented

- New namespace: `com.pavliksvr34.cyberstudio.companion`.
- Minimal manifest: one launcher Activity, one private inert callback receiver, narrow package visibility for `com.termux`, and only the `com.termux.permission.RUN_COMMAND` permission.
- Locally bundled React/Vite single-file UI loaded by `WebViewAssetLoader` at the app-assets HTTPS origin.
- WebView policy: only canonical assets under `/assets/cyberstudio/` are served; all other URLs receive a local 403. Network loads, file/content access, mixed content, DOM storage, multiple windows, and cleartext are disabled. CSP also blocks network connections and frames. The app does not request `INTERNET`.
- Russian-first dashboard with complete English translations; the bundled UI uses Android's ordered system locale list when hosted, browser locale in preview, and Russian for unsupported locales. Android launcher labels and the native placeholder message follow Russian/English resources too.
- Read-only Termux package/version and RUN_COMMAND permission status, a user-triggered permission prompt, onboarding guidance, and an explicit connection-check placeholder.
- Native scaffolds for `TermuxPackageChecker`, `TermuxRunCommandClient`, `ScenarioRegistry`, `TaskRepository`, and `RunCommandCallbackReceiver`.

## Explicitly not implemented

No Termux runtime, bootstrap, `$PREFIX`, APT, `TerminalView`, Termux Fork dependency, command execution, RUN_COMMAND Intent, callback processing, or universal shell method is included. The browser bridge has only status, permission-prompt, and fixed placeholder-result methods. The callback receiver is private and inert. The scenario registry is empty and the client always returns `NOT_IMPLEMENTED`.

The connection-check button returns the literal placeholder state and sends no Intent. A granted RUN_COMMAND permission is displayed as permission state only; it is not evidence that a command works.

## Build and checks

From the repository root, the local web bundle and source checks are:

```sh
bash native/companion-app/scripts/build-web.sh
bash native/companion-app/scripts/test-webview-url-policy.sh
bash native/companion-app/scripts/test-localization.sh
bash native/companion-app/scripts/verify-source.sh
```

With a compatible Gradle/Android SDK toolchain, the sandbox tasks are:

```sh
gradle -p native/companion-app :app:compileSandboxDebugJavaWithJavac
gradle -p native/companion-app :app:assembleSandboxDebug
```

No Gradle build or APK assembly was run for this localization pass, and no APK was produced. The earlier Stage 6.1 toolchain check and signing caveat are recorded in [`IDENTITY_AND_MIGRATION.md`](IDENTITY_AND_MIGRATION.md). No Gradle wrapper is copied into this module.
