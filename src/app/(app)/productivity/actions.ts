"use server";

import { revalidatePath } from "next/cache";
import { isValidISODate } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

export interface AddProductivityEntryInput {
  loggedDate: string;
  task: string;
  category: string | null;
  durationMin: number | null;
  completed: boolean;
  note: string | null;
}

export interface UpdateProductivityEntryInput {
  id: string;
  task?: string;
  category?: string | null;
  durationMin?: number | null;
  completed?: boolean;
  note?: string | null;
  priority?: number;
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Nicht angemeldet");
  return { supabase, user };
}

function describeError(message: string): string {
  return /\b(priority|position)\b.*(column|schema cache)|column.*\b(priority|position)\b/i.test(message)
    ? "Datenbank-Spalten fehlen: Bitte supabase/todos_priority.sql im Supabase SQL Editor ausführen."
    : message;
}

export async function addProductivityEntry(input: AddProductivityEntryInput) {
  const { supabase, user } = await requireUser();

  const { error } = await supabase.from("productivity_logs").insert({
    user_id: user.id,
    logged_date: input.loggedDate,
    task: input.task,
    category: input.category,
    duration_min: input.durationMin,
    completed: input.completed,
    note: input.note,
  });

  if (error) throw new Error(error.message);

  revalidatePath("/productivity");
}

export async function updateProductivityEntry(input: UpdateProductivityEntryInput) {
  const { supabase, user } = await requireUser();

  const updates: Record<string, unknown> = {};
  if (input.task !== undefined) updates.task = input.task;
  if (input.category !== undefined) updates.category = input.category;
  if (input.durationMin !== undefined) updates.duration_min = input.durationMin;
  if (input.completed !== undefined) updates.completed = input.completed;
  if (input.note !== undefined) updates.note = input.note;
  if (input.priority !== undefined) updates.priority = input.priority;

  const { error } = await supabase
    .from("productivity_logs")
    .update(updates)
    .eq("id", input.id)
    .eq("user_id", user.id);

  if (error) throw new Error(describeError(error.message));

  revalidatePath("/productivity");
}

export async function deleteProductivityEntry(id: string) {
  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("productivity_logs")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  revalidatePath("/productivity");
}

/** Speichert die Reihenfolge der Einträge eines Tages (Index = Position). */
export async function reorderProductivityEntries(orderedIds: string[]) {
  const { supabase, user } = await requireUser();

  const results = await Promise.all(
    orderedIds.map((id, position) =>
      supabase
        .from("productivity_logs")
        .update({ position })
        .eq("id", id)
        .eq("user_id", user.id)
    )
  );
  const failed = results.find((r) => r.error);

  revalidatePath("/productivity");
  if (failed?.error) throw new Error(describeError(failed.error.message));
}

/** Verschiebt eine Aufgabe auf einen anderen Tag (ans Ende der dortigen Liste). */
export async function moveProductivityEntry(id: string, newDate: string) {
  if (!isValidISODate(newDate)) throw new Error("Ungültiges Datum");
  const { supabase, user } = await requireUser();

  const { error } = await supabase
    .from("productivity_logs")
    .update({ logged_date: newDate, position: null })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw new Error(describeError(error.message));

  revalidatePath("/productivity");
}
