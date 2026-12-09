/**
 * Historical date utilities per BT04 & BR35:
 * - Never use JS Date for ancient historical years.
 * - Astronomical year 0 corresponds to 1 TCN; historical calendars have no year 0.
 */
export interface HistoricalPeriodInput {
  periodLabel: string;
  startYear: number | null;
  endYear: number | null;
  calendarConvention?: string | null;
  uncertainty?: string | null;
}

export function validateHistoricalSpan(startYear: number | null, endYear: number | null): boolean {
  if (startYear !== null && !Number.isInteger(startYear)) return false;
  if (endYear !== null && !Number.isInteger(endYear)) return false;
  if (startYear !== null && endYear !== null && startYear > endYear) return false;
  return true;
}

export function formatAstronomicalYear(year: number): string {
  if (!Number.isInteger(year)) {
    throw new Error("Historical year must be an integer");
  }
  if (year <= 0) {
    // Astronomical year 0 = 1 TCN, -1 = 2 TCN, -499 = 500 TCN
    return `${Math.abs(year) + 1} TCN`;
  }
  return `${year} SCN`;
}

export function formatHistoricalPeriod(input: HistoricalPeriodInput): string {
  const parts: string[] = [input.periodLabel];
  if (input.startYear !== null && input.endYear !== null) {
    parts.push(
      input.startYear === input.endYear
        ? `(${formatAstronomicalYear(input.startYear)})`
        : `(${formatAstronomicalYear(input.startYear)} – ${formatAstronomicalYear(input.endYear)})`,
    );
  }
  if (input.uncertainty) {
    parts.push(`[${input.uncertainty}]`);
  }
  return parts.join(" ");
}
