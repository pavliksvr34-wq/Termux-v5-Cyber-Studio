/** Restricted input helpers for fixed Termux package scenarios. */

const MAX_PACKAGE_INPUT_LENGTH = 64;
const MAX_PACKAGE_COUNT = 12;
const MAX_PACKAGE_LIST_INPUT_LENGTH = 576;

function isAsciiLetterOrDigit(code: number): boolean {
  return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
}

function isAsciiLowercaseLetterOrDigit(code: number): boolean {
  return (code >= 48 && code <= 57) || (code >= 97 && code <= 122);
}

/** Match the native query normalization: trim ASCII spaces only, preserving all other input. */
export function trimPackageSearchSpaces(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value.charCodeAt(start) === 32) start += 1;
  while (end > start && value.charCodeAt(end - 1) === 32) end -= 1;
  return value.slice(start, end);
}

/** Client-side mirror of PackageSearchQuery; native validation remains authoritative. */
export function isValidPackageSearchQuery(value: string): boolean {
  if (typeof value !== "string" || value.length > MAX_PACKAGE_INPUT_LENGTH) return false;
  const query = trimPackageSearchSpaces(value);
  if (query.length < 2 || query.length > MAX_PACKAGE_INPUT_LENGTH || query.charAt(0) === "-") return false;
  for (let i = 0; i < query.length; i++) {
    const code = query.charCodeAt(i);
    if (!isAsciiLetterOrDigit(code) && code !== 32 && code !== 45 && code !== 95) return false;
  }
  return true;
}

/** Client-side mirror of PackageName; accepts exactly one lowercase ASCII identifier. */
export function isValidPackageName(value: string): boolean {
  if (typeof value !== "string" || value.length < 1 || value.length > MAX_PACKAGE_INPUT_LENGTH) return false;
  if (!isAsciiLowercaseLetterOrDigit(value.charCodeAt(0))) return false;
  for (let i = 1; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (!isAsciiLowercaseLetterOrDigit(code) && code !== 43 && code !== 45 && code !== 46) return false;
  }
  return true;
}

/** Parses a space-separated list of exact package IDs; native validation remains authoritative. */
export function parsePackageNameList(value: string): string[] | null {
  if (typeof value !== "string" || value.length > MAX_PACKAGE_LIST_INPUT_LENGTH) return null;
  const trimmed = trimPackageSearchSpaces(value);
  if (!trimmed) return null;
  const names = trimmed.split(/ +/);
  if (names.length < 1 || names.length > MAX_PACKAGE_COUNT) return null;
  let totalNameChars = 0;
  const unique = new Set<string>();
  for (const name of names) {
    if (!isValidPackageName(name) || unique.has(name)) return null;
    totalNameChars += name.length;
    if (totalNameChars > 512) return null;
    unique.add(name);
  }
  return names;
}
