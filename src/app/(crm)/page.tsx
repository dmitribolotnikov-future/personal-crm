import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { ContactBrowser } from "@/components/contact-browser";
import { OverdueContacts } from "@/components/overdue-contacts";
import { UpcomingBirthdays } from "@/components/upcoming-birthdays";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { listContacts, listGroups } from "@/lib/data";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-34 leading-heading font-bold tracking-tight-40 md:text-42 md:tracking-tight-45">
          Контакты
        </h1>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/groups"
            className={buttonVariants({ variant: "secondary", size: "lg" })}
          >
            Группы
          </Link>
          <Link href="/contacts/new" className={buttonVariants({ size: "lg" })}>
            <Plus />
            Добавить контакт
          </Link>
        </div>
      </div>
      {/* Its own Suspense, so the list does not wait for it; empty while loading, since it may not show at all */}
      <Suspense fallback={null}>
        <OverdueContacts />
      </Suspense>
      <Suspense fallback={null}>
        <UpcomingBirthdays />
      </Suspense>
      <Suspense fallback={<ContactListSkeleton />}>
        <Contacts />
      </Suspense>
    </div>
  );
}

async function Contacts() {
  const [contacts, groups] = await Promise.all([listContacts(), listGroups()]);
  return <ContactBrowser contacts={contacts} groups={groups} />;
}

function ContactListSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-12 rounded-pill" />
      <Skeleton className="h-96 rounded-28 md:rounded-32" />
    </div>
  );
}
