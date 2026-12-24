import { TIMESTAMP_FRACTION_PATTERN, TIMESTAMP_PATTERN } from './config.ts';

/** Check for a full ISO timestamp with a valid calendar date and explicit timezone. */
export function isTimestamp(value: string): boolean {
  const timestamp = TIMESTAMP_PATTERN.exec(value);
  if (!timestamp || timestamp[0] !== value) return false;

  // Compare the calendar date in UTC because Date can roll invalid days into the next month.
  const calendarDate = value.slice(0, 10);
  const parsedDate = new Date(calendarDate);
  if (Number.isNaN(parsedDate.getTime())) return false;

  return parsedDate.toISOString().slice(0, 10) === calendarDate;
}

/** Compare two validated ISO timestamps chronologically, including sub-millisecond digits. */
export function compareTimestamps(first: string, second: string): number {
  const milliseconds = Date.parse(first) - Date.parse(second);
  if (milliseconds !== 0) return milliseconds;

  // Timezone offsets have minute precision, so equal milliseconds leave only fractional digits to compare.
  const firstFraction = TIMESTAMP_FRACTION_PATTERN.exec(first)?.[1] ?? '';
  const secondFraction = TIMESTAMP_FRACTION_PATTERN.exec(second)?.[1] ?? '';
  if (firstFraction === secondFraction) return 0;

  return firstFraction < secondFraction ? -1 : 1;
}
