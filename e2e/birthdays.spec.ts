import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { signIn } from "./helpers/auth";
import { legacyContactName, test } from "./helpers/database";

const birthdayLabels = ["День", "Месяц", "Год"] as const;
const birthdayInput = (page: Page, label: string) =>
  page
    .getByRole("group", { name: "Дата рождения" })
    .getByLabel(label, { exact: true });
const upcoming = (page: Page) =>
  page.getByRole("region", { name: "Скоро день рождения", exact: true });
const birthdayTerm = (page: Page) =>
  page.getByRole("term").filter({ hasText: /^Дата рождения$/ });

function dateIn(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return [date.getUTCDate(), date.getUTCMonth() + 1] as const;
}

async function setBirthday(page: Page, day: string, month: string, year = "") {
  for (const [index, label] of birthdayLabels.entries()) {
    await birthdayInput(page, label).fill([day, month, year][index]);
  }
}

for (const { name, parts, date } of [
  { name: "Полная дата", parts: ["5", "12", "1985"], date: "5 декабря 1985" },
  { name: "Без года", parts: ["5", "12", ""], date: "5 декабря" },
  { name: "Без даты", parts: ["", "", ""], date: "" },
  {
    name: "Високосный день без года",
    parts: ["29", "2", ""],
    date: "29 февраля",
  },
]) {
  test(name, async ({ page }) => {
    await page.goto("/contacts/new");
    await page.getByLabel("Имя", { exact: true }).fill(name);
    await setBirthday(page, parts[0], parts[1], parts[2]);
    await page.getByRole("button", { name: "Добавить", exact: true }).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    if (date) await expect(page.getByText(date, { exact: true })).toBeVisible();
    else await expect(birthdayTerm(page)).toHaveCount(0);
    await page.getByRole("link", { name: "Изменить", exact: true }).click();
    for (const [index, label] of birthdayLabels.entries()) {
      await expect(birthdayInput(page, label)).toHaveValue(parts[index]);
    }
  });
}

test("a contact created before migration has an empty birthday", async ({
  page,
}) => {
  await signIn(page, process.env.LEGACY_OWNER_EMAIL!);
  await page.getByRole("link").filter({ hasText: legacyContactName }).click();
  await expect(
    page.getByText("Старая компания", { exact: true }),
  ).toBeVisible();
  await expect(birthdayTerm(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Изменить", exact: true }).click();
  for (const label of birthdayLabels)
    await expect(birthdayInput(page, label)).toHaveValue("");
});

test("keeps an impossible date in the form for correction", async ({
  page,
}) => {
  await page.goto("/contacts/new");
  await page.getByLabel("Имя", { exact: true }).fill("Проверка даты");
  await setBirthday(page, "31", "4", "1985");
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  await expect(
    page.getByText(
      "Укажите существующую дату рождения или очистите все поля даты",
    ),
  ).toBeVisible();
  await expect(birthdayInput(page, "День")).toHaveValue("31");
  await expect(birthdayInput(page, "Месяц")).toHaveValue("4");
  await expect(birthdayInput(page, "Год")).toHaveValue("1985");
});

test("keeps the birthday block hidden and updates it after changing or clearing the date", async ({
  page,
  database,
}) => {
  const name = "Контакт для изменения даты";
  const id = await database.contact(name, null, new Date());
  const [outsideDay, outsideMonth] = dateIn(10);
  await database.pool.query(
    "update contacts set birthday_day=$1, birthday_month=$2 where id=$3",
    [outsideDay, outsideMonth, id],
  );
  await page.goto("/");
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(upcoming(page)).toHaveCount(0);
  await page.getByRole("link", { name, exact: true }).click();
  await page.getByRole("link", { name: "Изменить", exact: true }).click();
  const [day, month] = dateIn(0);
  await setBirthday(page, String(day), String(month));
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(birthdayTerm(page)).toBeVisible();
  const label = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date());
  await expect(page.getByText(label, { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Все контакты" }).click();
  await upcoming(page)
    .getByRole("link", { name: new RegExp(name) })
    .click();
  await expect(page).toHaveURL(new RegExp(`/contacts/${id}$`));
  await page.getByRole("link", { name: "Изменить", exact: true }).click();
  await setBirthday(page, "", "");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(birthdayTerm(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Все контакты" }).click();
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(upcoming(page)).toHaveCount(0);
});

test("birthday results stay independent of filters and private in two sessions", async ({
  page,
  browser,
  database,
}) => {
  const ownName = `Свой день рождения ${randomUUID()}`;
  const foreignName = `Чужой день рождения ${randomUUID()}`;
  const foreignId = randomUUID();
  const email = `${foreignId}@example.test`;
  await database.pool.query("insert into auth_user (id,email) values ($1,$2)", [
    foreignId,
    email,
  ]);
  const otherContext = await browser.newContext();
  try {
    const [day, month] = dateIn(1);
    await database.pool.query(
      "insert into contacts (owner_id,name,birthday_day,birthday_month) values ($1,$2,$5,$6),($3,$4,$5,$6)",
      [database.ownerId, ownName, foreignId, foreignName, day, month],
    );
    await database.pool.query(
      "insert into contact_groups (owner_id,name,normalized_name) values ($1,'Теннис','теннис')",
      [database.ownerId],
    );
    const other = await otherContext.newPage();
    await signIn(other, email);
    for (const [session, own, foreign] of [
      [page, ownName, foreignName],
      [other, foreignName, ownName],
    ] as const) {
      const response = await session.goto("/");
      await expect(
        upcoming(session).getByRole("link", { name: new RegExp(own) }),
      ).toBeVisible();
      expect(await response?.text()).not.toContain(foreign);
      await expect(upcoming(session).getByRole("link")).toHaveCount(1);
    }
    await page
      .getByRole("searchbox", { name: "Найти по имени" })
      .fill("Нет такого контакта");
    await page.getByRole("button", { name: /Фильтр по группам/ }).click();
    await page.getByRole("checkbox", { name: "Теннис", exact: true }).check();
    await expect(
      upcoming(page).getByRole("link", { name: new RegExp(ownName) }),
    ).toBeVisible();
  } finally {
    await otherContext.close();
    await database.pool.query("delete from contacts where owner_id=$1", [
      foreignId,
    ]);
    await database.pool.query("delete from auth_user where id=$1", [foreignId]);
  }
});
