"use client";

import { useOptimistic, useState, useTransition } from "react";
import EntryActions from "@/components/EntryActions";
import StarRating from "./StarRating";
import type { ProductivityLogRow } from "./types";
import { deleteProductivityEntry, updateProductivityEntry } from "./actions";

export default function ProductivityEntryRow({
  entry,
  dragging,
  dragHandle,
}: {
  entry: ProductivityLogRow;
  dragging: boolean;
  dragHandle: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Sofort anzeigen, was angeklickt wurde – gespeichert wird im Hintergrund.
  const [completed, setCompleted] = useOptimistic(entry.completed);
  const [priority, setPriority] = useOptimistic(entry.priority ?? 0);

  const [form, setForm] = useState({
    task: entry.task,
    category: entry.category ?? "",
    durationMin: entry.duration_min?.toString() ?? "",
    note: entry.note ?? "",
  });

  function save() {
    setError(null);
    startTransition(async () => {
      try {
        await updateProductivityEntry({
          id: entry.id,
          task: form.task.trim(),
          category: form.category.trim() || null,
          durationMin: toNumberOrNull(form.durationMin),
          note: form.note.trim() || null,
        });
        setEditing(false);
      } catch (err) {
        setError((err as Error).message);
      }
    });
  }

  function toggleCompleted() {
    setError(null);
    startTransition(async () => {
      setCompleted(!completed);
      try {
        await updateProductivityEntry({ id: entry.id, completed: !completed });
      } catch (err) {
        setError((err as Error).message);
      }
    });
  }

  function changePriority(value: number) {
    setError(null);
    startTransition(async () => {
      setPriority(value);
      try {
        await updateProductivityEntry({ id: entry.id, priority: value });
      } catch (err) {
        setError((err as Error).message);
      }
    });
  }

  function remove() {
    startTransition(async () => {
      try {
        await deleteProductivityEntry(entry.id);
      } catch (err) {
        setError((err as Error).message);
      }
    });
  }

  if (editing) {
    return (
      <li data-todo-id={entry.id} className="py-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            value={form.task}
            onChange={(e) => setForm((f) => ({ ...f, task: e.target.value }))}
            className="flex-1 text-sm font-medium rounded-md border border-black/15 dark:border-white/15 bg-transparent px-2 py-1"
          />
          <div className="flex gap-3 text-xs shrink-0">
            <button onClick={save} disabled={pending} className="underline underline-offset-2">
              Speichern
            </button>
            <button onClick={() => setEditing(false)} className="underline underline-offset-2 text-black/50 dark:text-white/50">
              Abbrechen
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            placeholder="Kategorie"
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            className="text-sm rounded-md border border-black/15 dark:border-white/15 bg-transparent px-2 py-1"
          />
          <input
            type="number"
            placeholder="Dauer (min)"
            value={form.durationMin}
            onChange={(e) => setForm((f) => ({ ...f, durationMin: e.target.value }))}
            className="text-sm rounded-md border border-black/15 dark:border-white/15 bg-transparent px-2 py-1"
          />
        </div>
        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </li>
    );
  }

  return (
    <li
      data-todo-id={entry.id}
      className={`py-3 flex flex-col gap-1 ${dragging ? "bg-black/5 dark:bg-white/10" : ""}`}
    >
      <div className="flex items-center gap-2">
        {dragHandle}
        <label className="flex flex-1 items-center gap-2 min-w-0 cursor-pointer">
          <input type="checkbox" checked={completed} onChange={toggleCompleted} />
          <div className="min-w-0">
            <p className={`text-sm font-medium truncate ${completed ? "line-through text-black/40 dark:text-white/40" : ""}`}>
              {entry.task}
            </p>
            <p className="text-xs text-black/50 dark:text-white/50">
              {[entry.category, entry.duration_min != null && `${entry.duration_min} min`]
                .filter(Boolean)
                .join(" · ") || "Keine Details"}
            </p>
          </div>
        </label>
        <EntryActions onEdit={() => setEditing(true)} onDelete={remove} disabled={pending} />
      </div>
      <div className="pl-8">
        <StarRating value={priority} onChange={changePriority} />
      </div>
      {error && <p className="pl-8 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </li>
  );
}

function toNumberOrNull(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
