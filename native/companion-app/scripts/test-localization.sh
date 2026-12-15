#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODULE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd -- "$MODULE_DIR/../.." && pwd)"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

if [[ -x "$MODULE_DIR/web/node_modules/.bin/tsc" ]]; then
  TSC_BIN="$MODULE_DIR/web/node_modules/.bin/tsc"
elif [[ -x "$REPO_ROOT/node_modules/.bin/tsc" ]]; then
  TSC_BIN="$REPO_ROOT/node_modules/.bin/tsc"
else
  echo "TypeScript is not installed. Install the web package dependencies first." >&2
  exit 1
fi

"$TSC_BIN" --target ES2020 --module commonjs --lib ES2020,DOM --skipLibCheck \
  --outDir "$TEMP_DIR" "$MODULE_DIR/web/src/i18n.ts"

node - "$TEMP_DIR/i18n.js" "$MODULE_DIR" <<'JS'
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { getTranslations, resolveAppLanguage, selectLanguage, translations } = require(process.argv[2]);
const moduleDir = process.argv[3];

const englishKeys = Object.keys(translations.en).sort();
const russianKeys = Object.keys(translations.ru).sort();
assert.deepEqual(russianKeys, englishKeys, "Russian and English translation keys must match");
for (const language of ["ru", "en"]) {
  for (const [key, value] of Object.entries(getTranslations(language))) {
    assert.equal(typeof value, "string", `${language}.${key} must be text`);
    assert.ok(value.trim().length > 0, `${language}.${key} must not be empty`);
    if (language === "ru") assert.match(value, /[А-Яа-яЁё]/, `${language}.${key} needs Russian text`);
  }
}

assert.equal(selectLanguage(["ru-RU"]), "ru");
assert.equal(selectLanguage(["RU_ru"]), "ru");
assert.equal(selectLanguage(["en-US"]), "en");
assert.equal(selectLanguage(["en"]), "en");
assert.equal(selectLanguage(["de-DE"]), "ru", "unsupported locales must fall back to Russian");
assert.equal(selectLanguage(["fr-FR", "en-GB"]), "en", "ordered locale fallback should use the first supported locale");
assert.equal(selectLanguage([]), "ru");

const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
function setGlobal(name, value) {
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}
function restoreGlobal(name, descriptor) {
  if (descriptor) Object.defineProperty(globalThis, name, descriptor);
  else delete globalThis[name];
}
try {
  setGlobal("window", {
    CyberStudioHost: { getPreferredLanguage: () => "ru-RU,en-US" },
  });
  setGlobal("navigator", { languages: ["en-US"], language: "en-US" });
  assert.equal(resolveAppLanguage(), "ru", "Android system locale must take precedence over the browser locale");

  globalThis.window.CyberStudioHost.getPreferredLanguage = () => "de-DE";
  assert.equal(resolveAppLanguage(), "ru", "unsupported Android locales must select Russian");

  delete globalThis.window.CyberStudioHost;
  assert.equal(resolveAppLanguage(), "en", "browser preview should use a supported browser locale");
  globalThis.navigator.languages = ["de-DE"];
  assert.equal(resolveAppLanguage(), "ru", "browser preview should default to Russian for unsupported locales");
} finally {
  restoreGlobal("window", previousWindow);
  restoreGlobal("navigator", previousNavigator);
}

const html = fs.readFileSync(path.join(moduleDir, "web/index.html"), "utf8");
const entry = fs.readFileSync(path.join(moduleDir, "web/src/main.tsx"), "utf8");
const app = fs.readFileSync(path.join(moduleDir, "web/src/App.tsx"), "utf8");
const css = fs.readFileSync(path.join(moduleDir, "web/src/styles.css"), "utf8");
assert.match(html, /<html lang="ru">/, "Russian must be the bundled default language");
assert.match(entry, /document\.documentElement\.lang = language/);
assert.match(entry, /resolveAppLanguage\(\)/);
assert.match(app, /t\.externalAppsLead[\s\S]*allow-external-apps=true[\s\S]*termux\.properties/);
assert.match(css, /:lang\(ru\) \.hero h1[\s\S]*clamp\(34px, 10vw, 42px\)/);
assert.match(css, /\.card-bottom > span:first-child \{ min-width: 0; overflow-wrap: anywhere; \}/);
assert.match(css, /\.step-heading h3 \{ min-width: 0; overflow-wrap: anywhere; \}/);
console.log(`PASS: ${englishKeys.length} complete English/Russian UI strings; Android/browser locale selection and Russian fallback; small-screen Russian text wrapping checks`);
JS
