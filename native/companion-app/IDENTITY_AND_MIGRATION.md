# Companion identity and migration boundary

> **Current target (2026-12-14):** the active task is the separate Cyber Studio wrapper around an existing Termux installation; later Stage 9 work adds SAF and selected-script workflows. Do not modify Termux. The production ID remains reserved because it collides with the known legacy app; sandbox-only testing uses `sandboxDebug`.

**Status:** this identity/migration note preserves an earlier build-preflight snapshot. Since it was written, source checks, `:app:compileSandboxDebugJavaWithJavac`, and `:app:assembleSandboxDebug` passed with the cached JDK 17/Android SDK 36 toolchain; the APK signature/package metadata were verified. The debug APK has not been installed; permission grant, RUN_COMMAND callback, and device verification remain unperformed. See the current `README.md` and `../../docs/HANDOVER.md` for the artifact/hash and ADB limitation.

## Existing production/legacy identity

The existing Termux Fork declares `applicationId` `com.pavliksvr34.cyberstudio`, Java namespace `com.termux`, and version code 118. Its manifest's `android:sharedUserId="${TERMUX_PACKAGE_NAME}"` resolves to `com.pavliksvr34.cyberstudio`.

The Companion keeps `com.pavliksvr34.cyberstudio` as the production/default ID and keeps the separate namespace `com.pavliksvr34.cyberstudio.companion`. Neither the common manifest nor the sandbox flavor declares `sharedUserId`.

## Flavor design

`app/build.gradle` uses one `identity` flavor dimension:

| Variant | Resolved application ID in source configuration | Label | Purpose |
|---|---|---|---|
| `productionDebug` / `productionRelease` | `com.pavliksvr34.cyberstudio` | Cyber Studio | Preserves the requested future production identity; still conflicts with the legacy package and must not be installed as an update without a migration decision. |
| `sandboxDebug` | `com.pavliksvr34.cyberstudio.test` | Cyber Studio — тестовая версия (русский/по умолчанию); Cyber Studio Test (английский) | Separate test identity; no package-ID collision with the known legacy app. |

Android `values/` and `values-ru/` use the Russian sandbox label as the default; `values-en/` supplies the English label. The production label remains the unchanged product name in both languages.

The sandbox flavor appends `.test` to the unchanged `defaultConfig.applicationId`; the `debug` build type adds no further suffix. Its version name gets `-test`. The distinct `sandbox` flavor name avoids using Gradle's common `test` source-set name. Android's build-variant documentation describes product-flavor `applicationIdSuffix` and the composition order for flavor/build-type suffixes: [Configure build variants](https://developer.android.com/build/build-variants).

The source-level IDs were checked as:

```text
defaultConfig.applicationId = com.pavliksvr34.cyberstudio
sandbox.applicationIdSuffix = .test
sandboxDebug applicationId = com.pavliksvr34.cyberstudio.test
```

This is a static derivation from Gradle configuration, not a resolved AGP variant report or merged-manifest inspection because Gradle/SDK build tooling was not available on `PATH`.

## Co-installation and data boundary

The known legacy package ID is `com.pavliksvr34.cyberstudio`; the sandbox package ID is `com.pavliksvr34.cyberstudio.test`. These are different package identities, so the sandbox variant does not target or replace the known legacy package. The Companion manifest has no `sharedUserId`, so the sandbox app is not configured to share the legacy UID. The sandbox label distinguishes it in the launcher.

This only verifies non-collision with the known package in source. No device package inventory was queried; an unrelated prior install using the `.test` ID, if any, was not checked. No APK was installed.

The `production` flavor still uses the legacy package ID. The earlier migration blockers remain: legacy `sharedUserId`, signing compatibility, version code 118 versus Companion version code 1, and private app data. Android documents that an existing app cannot use a supported migration to remove `sharedUserId`; updates also require compatible signing certificates. See [`<manifest>`](https://developer.android.com/guide/topics/manifest/manifest-element) and [Sign your app](https://developer.android.com/studio/publish/app-signing). Do not install the production variant over the existing fork.

## Build status and missing tools

The requested Android build variant is `sandboxDebug`; the intended Gradle tasks are:

```sh
gradle -p native/companion-app :app:compileSandboxDebugJavaWithJavac
gradle -p native/companion-app :app:assembleSandboxDebug
```

No APK was produced. At preflight:

- `gradle` was absent from `PATH` and the Companion project has no Gradle wrapper. A Gradle 9.2.1 distribution is present only in the shared wrapper cache. It was invoked in offline mode for `:app:tasks --all`; task discovery stopped before evaluating the Android project because the plugin marker `com.android.application:com.android.application.gradle.plugin:8.13.2` could not be resolved from the offline cache. No online plugin resolution was attempted.
- AGP 8.13 requires at least Gradle 8.13; its documentation lists SDK Build Tools 35.0.0 and JDK 17 defaults and supports API 36. The cached 9.2.1 binary was not treated as a validated project toolchain after the plugin-resolution failure. [AGP 8.13 release notes](https://developer.android.com/build/releases/agp-8-13-0-release-notes)
- Android SDK environment variables are unset; Android SDK Platform 36 / `android.jar` was not found in the checked locations; `sdkmanager` is absent.
- `adb` is absent (and device installation was explicitly out of scope).
- Java 21 is present.

`assembleSandboxDebug` was not attempted. No keystore or signing key was opened, generated, copied, changed, or used. The Android debug APK path and size therefore do not exist for this stage. Obtain a compatible Gradle 8.13+ toolchain and Android SDK Platform 36, then run the compile task, inspect the merged sandbox manifest/package ID, and assemble only with explicit approval for the debug signing-key behavior.
