ALTER TABLE "contacts" ADD COLUMN "birthday_day" integer;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "birthday_month" integer;--> statement-breakpoint
ALTER TABLE "contacts" ADD COLUMN "birthday_year" integer;--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_birthday_check" CHECK ((
        ("contacts"."birthday_day" is null and "contacts"."birthday_month" is null and "contacts"."birthday_year" is null)
        or (
          "contacts"."birthday_day" is not null and "contacts"."birthday_month" is not null
          and "contacts"."birthday_month" between 1 and 12
          and ("contacts"."birthday_year" is null or "contacts"."birthday_year" between 1 and 9999)
          and "contacts"."birthday_day" between 1 and case
            when "contacts"."birthday_month" = 2 then case
              when "contacts"."birthday_year" is null or (
                "contacts"."birthday_year" % 4 = 0 and
                ("contacts"."birthday_year" % 100 <> 0 or "contacts"."birthday_year" % 400 = 0)
              ) then 29 else 28 end
            when "contacts"."birthday_month" in (4, 6, 9, 11) then 30
            else 31
          end
        )
      ));