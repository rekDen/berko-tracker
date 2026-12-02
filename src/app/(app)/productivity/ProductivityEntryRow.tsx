"use client";

import { useOptimistic, useState, useTransition } from "react";
import EntryActions from "@/components/EntryActions";
import StarRating from "./StarRating";
import type { ProductivityLogRow } from "./types";
import { addDaysISO } from "@/lib/date";
import { deleteProductivityEntry, moveProductivityEntry, updateProductivityEntry } from "./actions";

export default function ProductivityEntryRow({
  entry,
  dragging,
  onDragStart,
  onMoveKey,
}: {
  entry: ProductivityLogRow;
  dragging: boolean;
  onDragStart: (event: React.PointerEvent<HTMLLIElement>) => void;
  onMoveKey: (event: React.KeyboardEvent) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Sofort anzeigen, was angeklickt wurde – gespeichert wird im Hintergrund.
  const [completed, setCompleted] = useOptimistic(entry.completed);
  const [priority, setPriority] = useOptimistic(entry.priority ?? 0);
  const [moved, setMoved] = useOptimistic(false);
  const [moving, setMoving] = useState(false);
  const [targetDate, setTargetDate] = useState(addDaysISO(entry.logged_date, 1));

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

  function moveTo(date: string) {
    if (!date || date === entry.logged_date) return;
    setError(null);
    startTransition(async () => {
      setMoved(true); // Karte sofort ausblenden
      try {
        await moveProductivityEntry(entry.id, date);
        setMoving(false);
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

  if (moved) return null;

  if (editing) {
    return (
      <li data-todo-id={entry.id} className="flex flex-col gap-2 rounded-lg border border-black/10 dark:border-white/10 p-3">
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
      tabIndex={0}
      onPointerDown={onDragStart}
      onKeyDown={(e) => {
        // nur wenn die Karte selbst fokussiert ist, nicht Checkbox oder Buttons darin
        if (e.target === e.currentTarget) onMoveKey(e);
      }}
      // verhindert das native Ziehen von Text in Firefox
      onDragStart={(e) => e.preventDefault()}
      title="Ziehen zum Verschieben (oder Pfeiltasten)"
      className={`flex flex-col gap-1 rounded-lg border p-3 select-none cursor-grab bg-background ${
        dragging
          ? "relative z-10 cursor-grabbing border-black/30 dark:border-white/30 shadow-lg"
          : "border-black/10 dark:border-white/10 hover:border-black/25 dark:hover:border-white/25"
      }`}
    >
      <div className="flex items-center gap-2">
        <label className="flex flex-1 items-center gap-2 min-w-0">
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
        <EntryActions
          onEdit={() => setEditing(true)}
          onMove={() => setMoving((m) => !m)}
          onDelete={remove}
          disabled={pending}
        />
        <div className="shrink-0">
          <StarRating value={priority} onChange={changePriority} />
        </div>
      </div>
      {moving && (
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-black/60 dark:text-white/60">Verschieben auf:</span>
          <button
            type="button"
            onClick={() => moveTo(addDaysISO(entry.logged_date, 1))}
            className="rounded-md border border-black/15 dark:border-white/15 px-2 py-1"
          >
            Nächster Tag
          </button>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="rounded-md border border-black/15 dark:border-white/15 bg-transparent px-2 py-1"
          />
          <button
            type="button"
            onClick={() => moveTo(targetDate)}
            disabled={!targetDate || targetDate === entry.logged_date}
            className="rounded-md bg-foreground text-background px-2 py-1 font-medium disabled:opacity-50"
          >
            Verschieben
          </button>
          <button type="button" onClick={() => setMoving(false)} className="underline underline-offset-2 text-black/50 dark:text-white/50">
            Abbrechen
          </button>
        </div>
      )}
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </li>
  );
}

function toNumberOrNull(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
