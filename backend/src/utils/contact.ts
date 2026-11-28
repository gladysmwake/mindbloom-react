// src/utils/contact.ts
// Canonical normalization for email addresses and East Africa / international phone numbers
// so duplicate formats (e.g. 0712345678 vs +254712345678) resolve to the same unique contact.

export function normalizeContact(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Email address: lowercase and trim
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }

  // Phone number: strip spaces, dashes, parentheses
  const cleaned = trimmed.replace(/[\s\-().]/g, '');

  // Kenyan/East African local format 07XXXXXXXX or 01XXXXXXXX -> +254...
  if (/^0[17]\d{8}$/.test(cleaned)) {
    return `+254${cleaned.slice(1)}`;
  }

  // Missing '+' with country code e.g. 2547XXXXXXXX / 256... / 255... / 250...
  if (/^(254|255|256|250)\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  // 9-digit local mobile without leading 0 -> +254...
  if (/^[17]\d{8}$/.test(cleaned)) {
    return `+254${cleaned}`;
  }

  return cleaned.startsWith('+') ? cleaned : cleaned.toLowerCase();
}
