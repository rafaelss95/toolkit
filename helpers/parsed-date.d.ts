export function calendarDateAt(instant: Date, timeZone: string): CalendarDate;

export function calendarDateFrom(text: string | null | undefined): CalendarDate;

export function calendarDateOrNull(text: string | null | undefined): CalendarDate | null;

export function instantFrom(text: string | null | undefined): Date;

export function instantOrNull(text: string | null | undefined): Date | null;

export type CalendarDate = { day: number; month: number; year: number };
