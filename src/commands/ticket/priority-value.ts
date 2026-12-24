/** Parse a decimal CLI priority within JavaScript's safe integer range. */
export function parseBasePriority(value: string): number | undefined {
  if (!/^[0-9]+$/u.test(value)) return undefined;

  const priority = Number(value);
  return Number.isSafeInteger(priority) ? priority : undefined;
}
