import { TIMESTAMP_PATTERN } from './config.ts';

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
