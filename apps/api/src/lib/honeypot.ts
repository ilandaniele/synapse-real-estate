/** Bots fill the hidden «website» field; checked before validation so they get no signal and nothing is stored. */
export function isHoneypotFilled(body: unknown): boolean {
  const website = body && typeof body === "object" ? (body as { website?: unknown }).website : undefined;
  return typeof website === "string" && website.length > 0;
}
