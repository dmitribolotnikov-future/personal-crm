import { expect, it } from "vitest";

import { saveContact } from "./contact-mutations";
import { readContactValues } from "./form-state";
import { contactSchema } from "./validation";

function birthday(day: string, month: string, year: string) {
  const form = new FormData();
  form.set("name", "Contact");
  form.set("birthdayDay", day);
  form.set("birthdayMonth", month);
  form.set("birthdayYear", year);
  return readContactValues(form);
}

it.each([
  ["1", "", ""],
  ["", "4", ""],
  ["", "", "1985"],
  ["31", "4", ""],
  ["29", "2", "1900"],
])("rejects %s/%s/%s before touching stored data", async (day, month, year) => {
  const result = await saveContact(
    undefined as never,
    "owner",
    birthday(day, month, year),
    1,
  );
  expect(result).toMatchObject({
    values: { birthdayDay: day, birthdayMonth: month, birthdayYear: year },
    errors: { birthdayDay: [expect.any(String)] },
  });
});

it("accepts February 29 without a year", () => {
  expect(contactSchema.parse(birthday("29", "2", ""))).toMatchObject({
    birthdayDay: 29,
    birthdayMonth: 2,
    birthdayYear: null,
  });
});
