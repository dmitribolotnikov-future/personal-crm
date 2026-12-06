import { expect, it } from "vitest";

import { selectUpcomingBirthdays } from "./birthdays";

function contact(
  id: number,
  birthdayDay: number | null,
  birthdayMonth: number | null,
) {
  return { id, name: String(id), birthdayDay, birthdayMonth };
}

it("includes today through day six, sorted by occurrence", () => {
  const rows = [
    contact(1, 16, 5),
    contact(2, 9, 5),
    contact(3, 10, 5),
    contact(4, 17, 5),
    contact(5, 12, 5),
    contact(6, null, null),
  ];
  expect(
    selectUpcomingBirthdays(rows, new Date(2026, 4, 10)).map(({ id }) => id),
  ).toEqual([3, 5, 1]);
});

it("looks across the new year", () => {
  expect(
    selectUpcomingBirthdays([contact(1, 1, 1)], new Date(2026, 11, 29))[0]
      ?.date,
  ).toEqual({ year: 2027, month: 1, day: 1 });
});

it.each([
  [2027, { year: 2027, month: 3, day: 1 }, [2, 1]],
  [2028, { year: 2028, month: 2, day: 29 }, [1, 2]],
] as const)(
  "places February 29 on its occurrence in %s",
  (year, expected, order) => {
    const rows = [contact(2, 1, 3), contact(1, 29, 2)];
    const result = selectUpcomingBirthdays(rows, new Date(year, 1, 27));
    expect(result.map(({ id }) => id)).toEqual(order);
    expect(result.find(({ id }) => id === 1)?.date).toEqual(expected);
  },
);
