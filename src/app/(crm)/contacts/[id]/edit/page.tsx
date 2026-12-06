import { notFound } from "next/navigation";
import { Suspense } from "react";

import { updateContact } from "@/app/actions";
import { ContactForm } from "@/components/contact-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getContact, listContactGroups, listGroups } from "@/lib/data";
import { parseId } from "@/lib/validation";

export default function EditContactPage({
  params,
}: PageProps<"/contacts/[id]/edit">) {
  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <h1 className="text-34 leading-heading font-bold tracking-tight-40 md:text-42 md:tracking-tight-45">
        Изменить контакт
      </h1>
      <Suspense fallback={<Skeleton className="h-96 rounded-28" />}>
        <EditContactForm params={params} />
      </Suspense>
    </div>
  );
}

async function EditContactForm({
  params,
}: {
  params: PageProps<"/contacts/[id]/edit">["params"];
}) {
  const id = parseId((await params).id);
  if (id === null) notFound();

  const [contact, groups, selectedGroups] = await Promise.all([
    getContact(id),
    listGroups(),
    listContactGroups(id),
  ]);
  if (!contact) notFound();

  return (
    <ContactForm
      key={contact.updatedAt.toISOString()}
      action={updateContact.bind(null, contact.id)}
      contactId={contact.id}
      groups={groups}
      groupsSectionId={`contact-groups-${contact.id}`}
      defaultValues={{
        name: contact.name,
        about: contact.about ?? "",
        howWeMet: contact.howWeMet ?? "",
        phone: contact.phone ?? "",
        email: contact.email ?? "",
        workplace: contact.workplace ?? "",
        birthdayDay: String(contact.birthdayDay ?? ""),
        birthdayMonth: String(contact.birthdayMonth ?? ""),
        birthdayYear: String(contact.birthdayYear ?? ""),
        contactFrequency: contact.contactFrequency ?? "",
        groupIds: selectedGroups.map((group) => String(group.id)),
      }}
      submitLabel="Сохранить"
      cancelHref={`/contacts/${contact.id}`}
    />
  );
}
