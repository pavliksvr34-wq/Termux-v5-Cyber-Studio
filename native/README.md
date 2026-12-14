# Native Termux source

The official Termux Android application is tracked as a Git submodule at `native/termux-app`.

Pinned upstream commit:
`29e2f153cbc2434c7a448b16125cd800889ccf15`

Clone this repository with submodules:

```sh
git clone --recurse-submodules --branch cyber-studio-native https://github.com/pavliksvr34-wq/Termux-v5-Cyber-Studio.git
```

If the repository is already cloned:

```sh
git submodule update --init --recursive
```

The submodule is intentionally pinned. Do not update it to upstream `master` implicitly. Review upstream changes and licensing before changing the pinned commit.

The native Gradle project is inside `native/termux-app`. The React/Vite Cyber Studio frontend remains at the repository root. No app identity or runtime code has been modified yet; those changes belong to the fork-integration phase.
