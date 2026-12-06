import {
  dayNumber,
  toCalendarDate,
  type CalendarDate,
} from "@/lib/keep-in-touch";

type BirthdayContact = {
  id: number;
  name: string;
  birthdayDay: number | null;
  birthdayMonth: number | null;
};

function occurrence(year: number, month: number, day: number): CalendarDate {
  // UTC normalizes February 29 to March 1 in non-leap years.
  const date = new Date(Date.UTC(year, month - 1, day));
  return { year, month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

export function selectUpcomingBirthdays(
  rows: readonly BirthdayContact[],
  now: Date,
) {
  const today = toCalendarDate(now);
  const start = dayNumber(today);
  return rows
    .flatMap(({ id, name, birthdayDay, birthdayMonth }) => {
      if (birthdayDay === null || birthdayMonth === null) return [];
      let date = occurrence(today.year, birthdayMonth, birthdayDay);
      if (dayNumber(date) < start) {
        date = occurrence(today.year + 1, birthdayMonth, birthdayDay);
      }
      return dayNumber(date) < start + 7 ? [{ id, name, date }] : [];
    })
    .sort((a, b) => dayNumber(a.date) - dayNumber(b.date));
}
