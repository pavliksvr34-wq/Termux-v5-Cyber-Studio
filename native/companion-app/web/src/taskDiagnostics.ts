/** Only classify the external-app policy when Termux explicitly names that setting. */
export function isExternalAppsPolicyError(message: unknown): boolean {
  return typeof message === "string" && message.toLowerCase().includes("allow-external-apps");
}
