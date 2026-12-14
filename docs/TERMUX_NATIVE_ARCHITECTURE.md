# Termux V5 Cyber Studio: native Termux integration

## Goal

Deliver an installable Android application that retains the Cyber Studio visual design while providing a real Termux Linux environment. The terminal must execute commands in a real PTY-backed shell; it must not simulate command output.

## Verified starting point (2026-12-14)

- This repository's only published branch at inspection time was `main`, at `e203db718933e3ac43a681f0a382d9d9f010bf79`.
- The previously reported branch `stability-task-01-04` and commit `4f7d2b1` were not present in the remote branch list.
- The current React `TerminalView.tsx` implements a command switch and fabricated outputs for commands such as `pkg`, `python`, `node`, `htop` and `neofetch`. It is a UI simulation, not a shell.
- The current `BuildHub.tsx` simulates build stages and success messages. It does not invoke a compiler or build system.
- The current root project is React 19 + Vite 7. It is not an Android application.

## Upstream foundation

Use the official Termux Android application as the native foundation:
- Upstream app: https://github.com/termux/termux-app
- Upstream package ecosystem/bootstrap: https://github.com/termux/termux-packages
- The official app repository separates the Android app from the installable package repository. Its Gradle project includes `app`, `termux-shared`, `terminal-emulator` and `terminal-view` modules.
- The native app uses the Termux terminal session/service and terminal emulator/view components. These are the foundation for real PTY sessions, interactive programs, terminal escape sequences and shell lifecycle.

Do not replace the real terminal with a WebView text box or a JavaScript command interpreter.

## Target architecture

1. **Native Android host:** fork/adapt the official Termux app. Give the fork its own application ID, app label, signing identity and private data directory. Never share Termux's private data directory or package identity with the user's installed Termux.
2. **Real terminal runtime:** retain upstream Termux session/service, PTY, terminal-emulator and terminal-view behavior, plus the compatible Termux bootstrap and package repositories. Preserve interactive TTY behavior, signals, resize, sessions, extra keys, process lifecycle and package management.
3. **Cyber Studio presentation:** port the existing React UI into local bundled assets inside the APK for dashboard and non-terminal modules. The WebView must load local assets only; no Vite server or network is required to open the UI.
4. **Terminal integration:** the terminal tab must render a real upstream terminal view. Prefer embedding the native terminal view in the native activity layout, styled to match Cyber Studio. If a WebView bridge is used for navigation/session controls, it must not proxy terminal output as a fake shell and must preserve PTY/TTY semantics.
5. **Existing modules:** preserve Payload Inspector, Duel Arena, Matrix animation, themes and sound where compatible. Replace simulated terminal and simulated build actions with real implementations; label any still-simulated feature honestly until implemented.
6. **Storage and permissions:** implement Android scoped-storage/SAF flows and explicit access to shared storage. Do not promise unrestricted access to Android private/system files.
7. **Build and release:** use a project-local Gradle wrapper and pinned Android Gradle Plugin/Gradle versions. Do not change the user's global Gradle or existing Termux installation.

## Non-negotiable acceptance tests

- A real interactive Bash prompt starts from the app's private Termux home.
- `pkg update` and `pkg install python git nodejs-lts` execute against the configured Termux repositories.
- Python REPL, Git clone, SSH, Node.js and Clang execute as real programs.
- Interactive TUI apps (at minimum `top`/ `htop` and an editor such as `nano` or `vim`) receive keyboard input, terminal resize and ANSI escape sequences correctly.
- Ctrl-C, Ctrl-D, signals, process exit, multiple sessions and app pause/resume work.
- The app starts without a local dev server and opens its bundled dashboard offline.
- The installed app coexists with the user's existing Termux and does not modify its files.
- Debug APK is built, signed, installed and tested on the target ARM64 Android device before claiming completion.

## Implementation phases

### Phase 0: baseline and legal/build audit
- Pin the exact upstream Termux commit and inspect licenses for every upstream module and asset.
- Record upstream Gradle, Android Gradle Plugin, compile/target SDK, NDK and bootstrap versions.
- Confirm what can actually be built in Termux on the user's Android device. Do not assume a desktop Android Studio build recipe works unchanged on-device.
- Preserve the existing React project and create a reproducible baseline.

### Phase 1: native Termux fork
- Import/fork the official native app and required modules without removing upstream runtime behavior.
- Set a distinct application ID and app name; verify private paths and bootstrap variant are consistent.
- Build and install a baseline APK before adding the Cyber Studio UI.

### Phase 2: Cyber Studio shell
- Bundle the React production assets into the APK.
- Create the native dashboard host and theme bridge.
- Integrate the genuine native terminal view into the Cyber Studio navigation and visual system.
- Keep terminal runtime native; use the WebView only for dashboard/features that benefit from the existing React code.

### Phase 3: feature integration
- Port and test existing non-terminal modules.
- Replace mock command execution and mock build progress with actual native actions or clearly marked UI-only demonstrations.
- Add file access, session controls, settings, extra keys and lifecycle handling.

### Phase 4: on-device validation
- Run the acceptance tests on ARM64 Android 16.
- Record exact commands, outputs, APK path, package ID, signing certificate fingerprint and known platform limitations.
- Do not claim a test passed unless it was actually run.

## Safety and data separation

- Do not uninstall, overwrite, re-sign or modify the user's installed Termux.
- Do not reuse `com.termux` as the application ID or share its private data.
- Do not copy private keys, tokens, shell history or Termux home contents into the new app.
- Back up repository files before invasive changes.
- Keep the work on the `cyber-studio-native` branch; do not merge to `main` without explicit approval.

## Current status

This document records the verified architecture and acceptance criteria only. It is not a claim that a native APK or Termux runtime has already been implemented or built.
