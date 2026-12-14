# Upstream baseline audit

Audit date: 2026-12-14

## Repository state

- Product repository: `pavliksvr34-wq/Termux-v5-Cyber-Studio`
- Working branch: `cyber-studio-native`
- Audited branch head: `dc28e6fa8b2ece0107845e2dba4de996669db152`
- The working branch contains the React/Vite Cyber Studio frontend and the architecture plan. It does not yet contain an Android Gradle project or a native Termux runtime.
- The frontend root package is React 19.2.6, Vite 7.3.7, TypeScript 5.9.3 and Tailwind 4.1.17.
- The current frontend terminal and build panels are UI simulations. They must not be presented as a real shell or real build system.

## Pinned upstream source

The native foundation is pinned to the official Termux Android application repository:

- Repository: https://github.com/termux/termux-app
- Branch inspected: `master`
- Exact inspected commit: `29e2f153cbc2434c7a448b16125cd800889ccf15`
- Commit date: 2026-12-11
- Commit signature: GitHub reports the upstream commit signature as verified.
- Package ecosystem/bootstrap source: https://github.com/termux/termux-packages

Do not build against a moving branch head. Any later upstream update must be an explicit, reviewed pin change.

## Build configuration observed at the pinned commit

| Setting | Upstream value |
|---|---|
| Android Gradle Plugin | 8.13.2 |
| Gradle wrapper | 9.2.1 |
| compileSdk | 36 |
| minSdk | 21 |
| targetSdk | 28 |
| NDK | 29.0.14206865 |
| Java source/target compatibility | 8 |
| Default bootstrap variant | apt-android-7 |
| Android namespace in upstream | com.termux |

The app includes the Gradle modules `:app`, `:termux-shared`, `:terminal-emulator` and `:terminal-view`. The app module also builds native code through ndkBuild and downloads/checks bootstrap archives using upstream checksums.

## Compatibility implications for the target device

The target development device is ARM64, Android 16. The currently recorded local Android SDK setup has platform 34 and Build Tools 34.0.0. It does not yet match the upstream compileSdk 36 baseline. Before attempting an on-device build, install or otherwise make available Android platform 36 and the pinned NDK 29.0.14206865, then verify the exact Termux/Android SDK toolchain behavior. Do not change the global Gradle installation; use the upstream project wrapper.

The upstream targetSdk value is 28. Do not silently raise it during initial import: changing target SDK can alter storage, foreground-service and background-process behavior. Treat any target SDK change as a separate compatibility task with device tests.

## Licensing

- The upstream `termux-app` repository is GPLv3-only.
- `terminal-view` and `terminal-emulator` contain Apache-2.0 code.
- `termux-shared` is primarily MIT with explicitly documented GPLv3-only, GPLv2-with-Classpath-exception and Apache-2.0 exceptions.
- Preserve upstream license files and notices. Review every imported module and asset before redistribution.

## Next implementation decision

Import the pinned upstream app as a Git submodule under `native/termux-app`, preserving the existing React frontend at repository root. The submodule must point to the exact commit above, not `master`. Keep the native Gradle project self-contained and use its own wrapper. The first native APK build must use a distinct application ID and app label before any Cyber Studio UI integration.

## Verification boundary

This audit is based on GitHub source and metadata. No Android build has been run as part of this audit. No APK has been produced or device-tested.
