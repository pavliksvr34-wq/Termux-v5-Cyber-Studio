# Stage 6 / 6.1 implementation review

> **Historical snapshot (2026-12-14):** this reviewed the earlier Stage 6 Companion identity/localization slice before the later Stage 9 SAF, package-operation, and selected-script work. The active direction is again the separate Companion; current source/build status is in [`../../docs/HANDOVER.md`](../../docs/HANDOVER.md) and [`README.md`](README.md). This report's no-build/device statements apply only to its snapshot.

**Date:** 2026-12-14

**Status:** Companion source scaffold is present; Stage 6.1 sandbox identity is configured and statically verified. No Android compile, APK assembly, or device install was performed.

## Localization follow-up (2026-12-14)

- The bundled dashboard defaults to Russian, retains a complete English dictionary, reads Android's ordered system locale list in the native host, and uses browser locales in preview. If no supported locale is present, it selects Russian. There is no in-app language switch; language is resolved at startup.
- The sandbox launcher label is Russian by default/for unsupported locales and English under an English locale. The production app name remains the unchanged product brand.
- The web bundle, URL-policy smoke test (28 assertions), localization tests (71 paired UI strings, locale/fallback and hard-coded JSX checks), source/security verification, and XML parsing passed.
- No Android compile or device visual test was performed; no APK was created. Small-screen behavior has source-level wrapping checks but still needs on-device/browser visual confirmation.

## Stage 6.1 identity configuration

The Gradle project now has a single `identity` product-flavor dimension:

- `productionDebug` / `productionRelease`: `com.pavliksvr34.cyberstudio` (unchanged production/default ID; still collides with the legacy Termux Fork and is not safe to install).
- `sandboxDebug`: `com.pavliksvr34.cyberstudio.test`, with launcher label `Cyber Studio — тестовая версия` in Russian/default locales and `Cyber Studio Test` in English; version-name suffix `-test`.

The sandbox ID is derived from the unchanged default application ID plus `applicationIdSuffix ".test"`. No `sharedUserId` was added. The common manifest still contains only narrow `com.termux` package visibility and `com.termux.permission.RUN_COMMAND`; it has no `package` or `sharedUserId` attribute. The test package ID differs from the known legacy package ID, so this flavor is designed for side-by-side testing without targeting the old package.

The actual resolved AGP variant ID and merged manifest were not produced because Android Gradle configuration could not complete; the ID result is a static derivation validated by the source-check script.

## Verification performed

- Static Gradle identity check: **passed** — default/production ID remains `com.pavliksvr34.cyberstudio`; sandbox suffix `.test` derives exactly `com.pavliksvr34.cyberstudio.test`. The English sandbox label is `Cyber Studio Test`; the Russian/default label is `Cyber Studio — тестовая версия`.
- Manifest/source checks: **passed** — no `sharedUserId`, no broad permissions, correct package query and RUN_COMMAND declaration, private callback receiver, and restricted WebView bridge/policy.
- Termux runtime scan: **passed** — no Termux Activity/Service, TerminalView, bootstrap, PREFIX runtime, APT integration, shell process, or Termux Fork dependency in the new app source.
- Stage 6 web deliverable remains: TypeScript and Vite production build previously passed; URL policy smoke test previously passed with 28 assertions. Stage 6.1 changed no web UI or bundle source.
- Gradle task-model check: **not completed** — cached Gradle 9.2.1 was invoked in offline mode to list Android tasks, but configuration stopped before evaluating the module because the `com.android.application:8.13.2` plugin marker could not be resolved from offline caches. This was not a compile or build.
- Android compile/APK: **not run/not produced**. The Android SDK Platform 36 / `android.jar` is absent and SDK environment variables are unset. No ADB is available. No keystore/signing key was opened, generated, changed, or used.

## Missing build tools / exact limitation

- No `gradle` executable is on `PATH`; no Gradle wrapper is included in `native/companion-app/`.
- A Gradle 9.2.1 distribution is cached, but offline plugin-marker resolution failed. The Android plugin configured by this project is 8.13.2 (minimum Gradle 8.13 per Android's compatibility table); there is no validated end-to-end build toolchain here.
- Android SDK Platform 36 and `android.jar` were not found; `ANDROID_HOME` and `ANDROID_SDK_ROOT` are unset; `sdkmanager` is absent.
- `adb` is absent. Installation is out of scope regardless.
- Java 21 is present.

The requested assemble task is `:app:assembleSandboxDebug`, but no APK path or size exists because it was not created. A debug assembly may use or create a default debug keystore; it was not attempted under the standing no-keystore constraint.

## Changed files and preservation

Stage 6.1 changes are limited to the Companion module:

- `app/build.gradle` — production/sandbox product flavors and suffix.
- `app/src/sandbox/res/values/strings.xml` — distinguishing test launcher label.
- `scripts/verify-source.sh` — validates both IDs, the sandbox suffix/label, manifest, and runtime boundary.
- `README.md`, `IDENTITY_AND_MIGRATION.md`, and this report — Stage 6.1 configuration, build limitation, and identity warning.

No existing Termux Fork file, submodule pin, data, signature, keystore, or setting was changed. No RUN_COMMAND was executed. No commit, push, APK installation, or uninstall occurred.

The pre-change full Git status and copies of the Stage 6.1 files that would be edited were saved at `/home/user/stage6.1-test-identity-baseline-20261214/`. Root and submodule status were compared after changes; prior work remains intact. The requested unified diff is saved at `/home/user/stage6.1-test-identity.diff`.

## Next step

Obtain a compatible Gradle/Android SDK Platform 36 toolchain and the appropriate plugin artifact access; then run `compileSandboxDebugJavaWithJavac`, inspect the merged `sandboxDebug` manifest for `com.pavliksvr34.cyberstudio.test` and absence of `sharedUserId`, and assemble only with approved debug-signing behavior. Do not install the APK until separately authorized.
