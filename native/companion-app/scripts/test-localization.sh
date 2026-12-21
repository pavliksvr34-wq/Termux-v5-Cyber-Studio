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
  --outDir "$TEMP_DIR" "$MODULE_DIR/web/src/i18n.ts" "$MODULE_DIR/web/src/taskDiagnostics.ts" "$MODULE_DIR/web/src/packageInputValidation.ts"

node - "$TEMP_DIR/i18n.js" "$MODULE_DIR" <<'JS'
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { getTranslations, resolveAppLanguage, selectLanguage, translations } = require(process.argv[2]);
const { isExternalAppsPolicyError } = require(path.join(path.dirname(process.argv[2]), "taskDiagnostics.js"));
const { trimPackageSearchSpaces, isValidPackageSearchQuery, isValidPackageName, parsePackageNameList } = require(path.join(path.dirname(process.argv[2]), "packageInputValidation.js"));
const moduleDir = process.argv[3];
const ts = require(require.resolve("typescript", { paths: [path.join(moduleDir, "web")] }));

const englishKeys = Object.keys(translations.en).sort();
const russianKeys = Object.keys(translations.ru).sort();
assert.deepEqual(russianKeys, englishKeys, "Russian and English translation keys must match");
const russianTechnicalIdentifiers = new Set(["orbitCaptionBottom"]);
for (const language of ["ru", "en"]) {
  for (const [key, value] of Object.entries(getTranslations(language))) {
    assert.equal(typeof value, "string", `${language}.${key} must be text`);
    assert.ok(value.trim().length > 0, `${language}.${key} must not be empty`);
    if (language === "ru" && !russianTechnicalIdentifiers.has(key)) assert.match(value, /[А-Яа-яЁё]/, `${language}.${key} needs Russian text`);
    if (language === "en") assert.match(value, /[A-Za-z]/, `${language}.${key} needs English text`);
  }
}

assert.equal(selectLanguage(["ru-RU"]), "ru");
assert.equal(selectLanguage(["RU_ru"]), "ru");
assert.equal(selectLanguage(["en-US"]), "en");
assert.equal(selectLanguage(["en"]), "en");
assert.equal(selectLanguage(["de-DE"]), "ru", "unsupported locales must fall back to Russian");
assert.equal(selectLanguage(["fr-FR", "en-GB"]), "en", "ordered locale fallback should use the first supported locale");
assert.equal(selectLanguage([]), "ru");

assert.equal(isExternalAppsPolicyError(null), false);
assert.equal(isExternalAppsPolicyError(""), false);
assert.equal(isExternalAppsPolicyError("command exited with code 1"), false);
assert.equal(isExternalAppsPolicyError("RUN_COMMAND requires `allow-external-apps` property to be true"), true);
assert.equal(isExternalAppsPolicyError("ALLOW-EXTERNAL-APPS is not enabled"), true);

let packageInputChecks = 0;
function assertPackageInput(actual, expected, message) {
  assert.equal(actual, expected, message);
  packageInputChecks += 1;
}
assertPackageInput(trimPackageSearchSpaces("  python  requests  "), "python  requests", "only ASCII edge spaces are trimmed");
assertPackageInput(trimPackageSearchSpaces(" python \n"), "python \n", "spaces before a final newline are not treated as trailing spaces");
for (const value of ["a", "7", "python", "libc++", "foo.bar-baz", "a".repeat(64)]) {
  assertPackageInput(isValidPackageName(value), true, `valid package name rejected: ${JSON.stringify(value)}`);
}
for (const value of ["", "a".repeat(65), "Python", "-python", "+python", ".python", "python ", "python\n", "python\r", "python\t", "python\u2028", "pýthon", "python;rm", null, undefined]) {
  assertPackageInput(isValidPackageName(value), false, `invalid package name accepted: ${JSON.stringify(value)}`);
}
assertPackageInput(JSON.stringify(parsePackageNameList("python")), JSON.stringify(["python"]), "single package list should parse");
assertPackageInput(JSON.stringify(parsePackageNameList("  python   git  ")), JSON.stringify(["python", "git"]), "ASCII spaces should separate package IDs");
const maxPackageList = Array.from({ length: 12 }, (_, index) => `p${index}`);
assertPackageInput(JSON.stringify(parsePackageNameList(maxPackageList.join(" "))), JSON.stringify(maxPackageList), "maximum unique package count should be accepted");
for (const value of ["", "python python", "python\tgit", "python\ngit", "python;git", Array(13).fill("a").join(" "), Array(9).fill("a".repeat(57)).join(" "), null, undefined]) {
  assertPackageInput(parsePackageNameList(value), null, `invalid package list accepted: ${JSON.stringify(value)}`);
}
for (const value of ["ab", "python requests", "  python  requests  ", "__", "a".repeat(64), "python  "]) {
  assertPackageInput(isValidPackageSearchQuery(value), true, `valid package query rejected: ${JSON.stringify(value)}`);
}
for (const value of ["", "a", "a".repeat(65), "-abc", " python\n", "python\n", "python\r", "python\t", "python\u2028", "python+", "питон", "a".repeat(64) + " ", null, undefined]) {
  assertPackageInput(isValidPackageSearchQuery(value), false, `invalid package query accepted: ${JSON.stringify(value)}`);
}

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

  globalThis.window.CyberStudioHost.getPreferredLanguage = () => "en-US,de-DE";
  globalThis.navigator.languages = ["ru-RU"];
  assert.equal(resolveAppLanguage(), "en", "Android English locale must take precedence over a Russian browser locale");

  globalThis.window.CyberStudioHost.getPreferredLanguage = () => "de-DE,en-US";
  assert.equal(resolveAppLanguage(), "en", "native locale list must use the first supported Android language");

  globalThis.window.CyberStudioHost.getPreferredLanguage = () => "de-DE";
  assert.equal(resolveAppLanguage(), "ru", "unsupported Android locales must select Russian rather than the browser language");

  delete globalThis.window.CyberStudioHost;
  globalThis.navigator.languages = ["en-US"];
  assert.equal(resolveAppLanguage(), "en", "browser preview should use a supported browser locale");
  globalThis.navigator.languages = ["de-DE", "ru-RU"];
  assert.equal(resolveAppLanguage(), "ru", "browser preview should use the first supported browser locale");
  globalThis.navigator.languages = ["de-DE"];
  assert.equal(resolveAppLanguage(), "ru", "browser preview should default to Russian for unsupported locales");
} finally {
  restoreGlobal("window", previousWindow);
  restoreGlobal("navigator", previousNavigator);
}

const html = fs.readFileSync(path.join(moduleDir, "web/index.html"), "utf8");
const entry = fs.readFileSync(path.join(moduleDir, "web/src/main.tsx"), "utf8");
const appPath = path.join(moduleDir, "web/src/App.tsx");
const app = fs.readFileSync(appPath, "utf8");
const css = fs.readFileSync(path.join(moduleDir, "web/src/styles.css"), "utf8");
assert.match(html, /<html lang="ru">/, "Russian must be the bundled default language");
assert.match(entry, /document\.documentElement\.lang = language/);
assert.match(entry, /document\.title = translations\.documentTitle/);
assert.match(entry, /resolveAppLanguage\(\)/);
assert.match(app, /t\.externalAppsLead[\s\S]*allow-external-apps=true[\s\S]*termux\.properties/);
assert.match(css, /:lang\(ru\) \.hero h1[\s\S]*clamp\(34px, 10vw, 42px\)/);
assert.match(css, /\.card-bottom > span:first-child \{ min-width: 0; overflow-wrap: anywhere; \}/);
assert.match(css, /\.step-heading h3 \{ min-width: 0; overflow-wrap: anywhere; \}/);
assert.match(css, /\.connection-secondary-actions \{ display: grid; grid-template-columns: 1fr 1fr; gap: 8px; \}/);
assert.match(app, /copyExternalAppsSetting/);
assert.match(app, /shareTaskResult/);
assert.match(app, /requestClearSavedHistory/);
assert.match(app, /STARTER_TEMPLATES/);
assert.match(app, /copyStarterTemplate\(selectedStarterTemplate\.id\)/);
assert.match(app, /starterCopyNote/);
assert.doesNotMatch(app, /\bnew Function\s*\(/, "starter source must be displayed/copied, not dynamically executed");
assert.match(app, /searchTermuxPackages\(query\)/);
assert.match(app, /inspectTermuxPackage\(packageDetailsName\)/);
assert.match(app, /maxLength=\{64\}/);
assert.match(app, /packageSearchDescription/);
assert.match(app, /packageDetailsDescription/);
assert.match(app, /isValidPackageName/);
assert.match(app, /PACKAGE_SEARCH_SCENARIO_ID/);
assert.match(app, /PACKAGE_DETAILS_SCENARIO_ID/);
assert.match(css, /\.starter-template-option/);
assert.match(css, /\.package-details-panel/);
assert.match(css, /\.package-search-form/);
assert.match(app, /isExternalAppsPolicyError\(task\.termuxErrorMessage\)/);
assert.match(app, /disabled=\{!recentTasks\.length \|\| recentTasks\.some/);

const uiSource = `${app}\n${entry}`;
for (const key of englishKeys) {
  assert.match(uiSource, new RegExp(`\\b${key}\\b`), `UI translation key is not referenced: ${key}`);
}

const approvedRawJsxText = new Set([
  "CYBER STUDIO", "CS", "01", "02", "allow-external-apps=true",
  "~/.termux/termux.properties", "·", "/",
]);
const appAst = ts.createSourceFile(appPath, app, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const rawJsxText = [];
function inspectJsx(node) {
  if (ts.isJsxText(node)) {
    const text = node.text.replace(/\s+/g, " ").trim();
    if (text) rawJsxText.push(text);
  }
  if (ts.isJsxAttribute(node) && ["aria-label", "title", "alt", "placeholder"].includes(node.name.getText(appAst))) {
    assert.ok(!node.initializer || !ts.isStringLiteral(node.initializer), `Untranslated literal in ${node.name.getText(appAst)}`);
  }
  ts.forEachChild(node, inspectJsx);
}
inspectJsx(appAst);
assert.deepEqual(rawJsxText.filter((text) => !approvedRawJsxText.has(text)), [], "Unexpected hard-coded JSX text; add it to translations or document it as a technical identifier");
console.log(`PASS: ${englishKeys.length} referenced English/Russian UI strings; ${packageInputChecks} strict package-input checks; exact Termux policy-error classification; no unlocalized JSX copy; locale fallback and small-screen checks`);
JS
