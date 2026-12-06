import Link from "next/link";

import { ContactAvatar } from "@/components/contact-avatar";
import { listUpcomingBirthdays } from "@/lib/data";
import { formatBirthday } from "@/lib/format";

export async function UpcomingBirthdays() {
  const birthdays = await listUpcomingBirthdays();
  if (birthdays.length === 0) return null;

  return (
    <section
      aria-labelledby="birthdays-title"
      className="flex flex-col gap-3 md:gap-4"
    >
      <h2
        id="birthdays-title"
        className="text-26 leading-heading font-bold tracking-tight-25 md:text-34 md:tracking-tight-40"
      >
        Скоро день рождения
      </h2>
      <ul className="flex flex-col gap-2 rounded-28 bg-powder p-2 md:rounded-32 md:p-3">
        {birthdays.map(({ id, name, date }) => (
          <li key={id}>
            <Link
              href={`/contacts/${id}`}
              className="flex min-w-0 items-center gap-3 rounded-20 bg-white p-3 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent md:rounded-24 md:p-3.5"
            >
              <ContactAvatar
                name={name}
                className="size-10 text-14 md:size-11 md:text-15"
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-16 font-semibold break-words md:text-17">
                  {name}
                </span>
                <span className="text-14 font-medium text-accent-ink">
                  {formatBirthday(date.day, date.month)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
