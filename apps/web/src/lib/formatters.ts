/**
 * Runtime date/time formatter synchronized with Settings -> General timezone & format.
 */

let activeTimezone = 'UTC';
let activeDateFormat = 'YYYY-MM-DD HH:mm:ss';

export function setRuntimeDateConfig(timezone?: string, format?: string): void {
  if (timezone && timezone.trim()) {
    activeTimezone = timezone.trim();
  }
  if (format && format.trim()) {
    activeDateFormat = format.trim();
  }
}

export function getRuntimeDateConfig(): { timezone: string; format: string } {
  return { timezone: activeTimezone, format: activeDateFormat };
}

export function formatConfiguredTimestamp(
  value: string | number | Date | null | undefined,
  overrideTz?: string,
  overrideFmt?: string,
): string {
  if (value === null || value === undefined || value === '') return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const tz = overrideTz || activeTimezone || 'UTC';
  const fmt = overrideFmt || activeDateFormat || 'YYYY-MM-DD HH:mm:ss';

  try {
    const use12h = fmt.includes('hh:mm:ss A');
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: use12h,
    });
    const parts = formatter.formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';

    const year = get('year');
    const month = get('month');
    const day = get('day');
    const hour = get('hour');
    const minute = get('minute');
    const second = get('second');
    const dayPeriod = get('dayPeriod').toUpperCase();

    if (fmt === 'DD/MM/YYYY HH:mm:ss') {
      return `${day}/${month}/${year} ${hour}:${minute}:${second}`;
    }
    if (fmt === 'MM/DD/YYYY hh:mm:ss A') {
      return `${month}/${day}/${year} ${hour}:${minute}:${second} ${dayPeriod || 'AM'}`;
    }
    return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
  } catch {
    return date.toISOString().replace('T', ' ').slice(0, 19);
  }
}
