const UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3_600,
  d: 86_400,
};

export function parseDurationSeconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) {
    throw new Error(`Invalid duration "${value}". Expected formats like "30s", "15m", "12h", "7d".`);
  }
  return Number(match[1]) * UNIT_SECONDS[match[2]];
}
