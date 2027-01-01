/** Staff type and read local church time; the API stores UTC. */
export const CHURCH_TIMEZONE = process.env.CHURCH_TIMEZONE ?? 'America/Phoenix';

function offsetMs(at: Date): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: CHURCH_TIMEZONE,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
      .formatToParts(at)
      .map((part) => [part.type, Number(part.value)]),
  ) as Record<string, number>;
  const local = Date.UTC(
    parts.year!,
    parts.month! - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return local - Math.floor(at.getTime() / 1000) * 1000;
}

/** Converts a datetime-local value ("2026-12-24T18:00") to a UTC ISO string. */
export function localToIso(value: string): string {
  const asUtc = new Date(`${value}Z`);
  const guess = new Date(asUtc.getTime() - offsetMs(asUtc));
  return new Date(asUtc.getTime() - offsetMs(guess)).toISOString();
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    timeZone: CHURCH_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
