/**
 * Checks the official reference number a citizen saves after filing. The number is kept as
 * typed, with spacing tidied. Kranti never invents or alters the digits.
 */
export type ReferenceNumberResult = { ok: true; value: string } | { ok: false; error: string };

const allowed = /^[A-Za-z0-9][A-Za-z0-9 /\\\-_.:#()]*$/;

export function normalizeReferenceNumber(input: unknown): ReferenceNumberResult {
  if (typeof input !== "string") return { ok: false, error: "Enter the reference number from the official receipt." };

  const value = input.replace(/\s+/g, " ").trim();
  if (value.length < 4) return { ok: false, error: "The reference number looks too short. Copy it exactly from the receipt." };
  if (value.length > 64) return { ok: false, error: "The reference number is too long. Copy only the number." };
  if (!allowed.test(value)) {
    return { ok: false, error: "Use only letters, digits and the symbols / - _ . : # ( ). Copy it exactly from the receipt." };
  }
  if (!/[0-9]/.test(value)) return { ok: false, error: "An official reference number contains digits. Copy it exactly from the receipt." };
  return { ok: true, value };
}

/** Two numbers match if they differ only by letter case or spacing. */
export function sameReferenceNumber(a: string, b: string): boolean {
  const key = (value: string) => value.replace(/\s+/g, "").toUpperCase();
  return key(a) === key(b);
}
