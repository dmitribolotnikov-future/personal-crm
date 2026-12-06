import { z } from "zod";

import { isContactFrequency } from "@/lib/keep-in-touch";
import { normalizeGroupName } from "@/lib/groups";

// Error messages are shown to the user, so they are in Russian

const MAX_DB_INT = 2147483647;

export const groupSchema = z
  .object({ name: z.string().trim().min(1, "Укажите название") })
  .transform(({ name }) => ({
    name,
    normalizedName: normalizeGroupName(name),
  }));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Не длиннее ${max} символов`)
    .transform((value) => value || null);

const birthdayPart = z.string().default("");

export const contactSchema = z
  .object({
    birthdayDay: birthdayPart,
    birthdayMonth: birthdayPart,
    birthdayYear: birthdayPart,
    groupIds: z
      .array(
        z
          .string()
          .refine(
            (value) => parseId(value) !== null,
            "Выберите группы из списка",
          ),
      )
      .transform((values) => [...new Set(values.map(Number))]),
    name: z
      .string()
      .trim()
      .min(1, "Укажите имя")
      .max(200, "Не длиннее 200 символов"),
    about: optionalText(500),
    howWeMet: optionalText(1000),
    phone: optionalText(50),
    email: z
      .string()
      .trim()
      .max(254, "Не длиннее 254 символов")
      .refine(
        (value) => value === "" || z.email().safeParse(value).success,
        "Похоже, в адресе почты ошибка",
      )
      .transform((value) => value || null),
    workplace: optionalText(200),
    // The form sends "" for "not set"; anything else must be one of the four choices
    contactFrequency: z
      .string()
      .refine(
        (value) => value === "" || isContactFrequency(value),
        "Выберите частоту из списка",
      )
      .transform((value) => (isContactFrequency(value) ? value : null)),
  })
  .transform(({ birthdayDay, birthdayMonth, birthdayYear, ...fields }, ctx) => {
    const day = Number(birthdayDay);
    const month = Number(birthdayMonth);
    const year = Number(birthdayYear);
    if (birthdayDay === "" && birthdayMonth === "" && birthdayYear === "") {
      return {
        ...fields,
        birthdayDay: null,
        birthdayMonth: null,
        birthdayYear: null,
      };
    }
    const validYear =
      birthdayYear === "" || (/^[0-9]{1,4}$/.test(birthdayYear) && year >= 1);
    const calendarYear = year || 2000;
    const leap =
      calendarYear % 4 === 0 &&
      (calendarYear % 100 !== 0 || calendarYear % 400 === 0);
    const monthDays = [
      31,
      leap ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31,
    ];
    if (
      !validYear ||
      !/^[0-9]{1,2}$/.test(birthdayMonth) ||
      !/^[0-9]{1,2}$/.test(birthdayDay) ||
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > monthDays[month - 1]
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["birthdayDay"],
        message:
          "Укажите существующую дату рождения или очистите все поля даты",
      });
      return z.NEVER;
    }
    return {
      ...fields,
      birthdayDay: day,
      birthdayMonth: month,
      birthdayYear: year || null,
    };
  });

export const noteSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Заметка пустая")
    .max(10000, "Не длиннее 10 000 символов"),
});

// Ids bound to server actions arrive from the browser, so they are re-checked
export const idSchema = z.number().int().min(1).max(MAX_DB_INT);

// Parses an id from the URL; returns null for anything that is not a valid id
export function parseId(value: string): number | null {
  if (!/^\d{1,10}$/.test(value)) return null;
  const id = Number(value);
  return id >= 1 && id <= MAX_DB_INT ? id : null;
}
