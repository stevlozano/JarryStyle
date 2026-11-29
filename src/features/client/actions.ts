"use server";

import { and, eq, isNull, lte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/server/db";
import { getCurrentUser } from "@/server/auth/dal";

export async function markRemindersRead() {
  const me = await getCurrentUser();
  if (!me) return;
  await db
    .update(schema.reminders)
    .set({ readAt: new Date() })
    .where(and(eq(schema.reminders.userId, me.id), isNull(schema.reminders.readAt), lte(schema.reminders.sendAt, new Date())));
  revalidatePath("/cliente", "layout");
}
