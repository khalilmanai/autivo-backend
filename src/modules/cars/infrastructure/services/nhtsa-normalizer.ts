const NHTSA_EMPTY_VALUES = new Set([
  '',
  'Not Applicable',
  'Not Available',
  'Unknown',
  'Not Applicable (Push Button)',
  '0',
  'Not Supported',
  'Not Required',
]);

export function normalizeNhtsaField(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return NHTSA_EMPTY_VALUES.has(trimmed) ? null : trimmed;
}

export function normalizeNhtsaNumber(value: string | null | undefined): number | null {
  const n = normalizeNhtsaField(value);
  if (!n) return null;
  const num = parseFloat(n);
  return isNaN(num) ? null : num;
}

export function normalizeMakeName(name: string): string {
  return name.trim().toUpperCase();
}

export function normalizeModelName(name: string): string {
  return name.trim();
}
