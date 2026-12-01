"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { reorderProductivityEntries } from "./actions";
import ProductivityEntryRow from "./ProductivityEntryRow";
import type { ProductivityLogRow } from "./types";

export default function TodoList({ entries }: { entries: ProductivityLogRow[] }) {
  // Gespeicherte bzw. gerade im Speichern befindliche Reihenfolge
  const [ordered, setOrdered] = useOptimistic(entries);
  // Vorläufige Reihenfolge während des Ziehens
  const [drag, setDrag] = useState<{ id: string; ids: string[] } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const currentIds = ordered.map((e) => e.id);
  const visible = drag ? sortByIds(ordered, drag.ids) : ordered;

  function persist(ids: string[]) {
    if (ids.join() === currentIds.join()) return;
    setError(null);
    startTransition(async () => {
      setOrdered(sortByIds(ordered, ids));
      try {
        await reorderProductivityEntries(ids);
      } catch (err) {
        setError(`Reihenfolge nicht gespeichert: ${(err as Error).message}`);
      }
    });
  }

  // Pointer-Events statt HTML5-Drag-&-Drop: funktioniert mit Maus und Touch.
  function startDrag(id: string, event: React.PointerEvent) {
    if (event.button !== 0) return;
    event.preventDefault();
    let ids = currentIds;
    setDrag({ id, ids });

    function move(e: PointerEvent) {
      const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-todo-id]") ?? []);
      // Neuer Index = Anzahl der anderen Zeilen, deren Mitte über dem Zeiger liegt
      const index = items.filter((el) => {
        if (el.dataset.todoId === id) return false;
        const rect = el.getBoundingClientRect();
        return rect.top + rect.height / 2 < e.clientY;
      }).length;
      const next = moveTo(ids, id, index);
      if (next.join() !== ids.join()) {
        ids = next;
        setDrag({ id, ids });
      }
    }

    function stop(e: PointerEvent) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      setDrag(null);
      if (e.type === "pointerup") persist(ids);
    }

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }

  function handleKey(id: string, event: React.KeyboardEvent) {
    const delta = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    persist(moveTo(currentIds, id, currentIds.indexOf(id) + delta));
  }

  function sortByStars() {
    // sort() ist stabil: bei gleicher Sternzahl bleibt die Reihenfolge erhalten
    persist([...ordered].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)).map((e) => e.id));
  }

  return (
    <>
      {ordered.length > 1 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={sortByStars}
            className="text-xs underline underline-offset-2 text-black/60 dark:text-white/60"
          >
            Nach Sternen sortieren
          </button>
        </div>
      )}
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      <ul
        ref={listRef}
        className={`divide-y divide-black/10 dark:divide-white/10 ${drag ? "select-none cursor-grabbing" : ""}`}
      >
        {visible.map((entry) => (
          <ProductivityEntryRow
            key={entry.id}
            entry={entry}
            dragging={drag?.id === entry.id}
            dragHandle={
              <button
                type="button"
                onPointerDown={(e) => startDrag(entry.id, e)}
                onKeyDown={(e) => handleKey(entry.id, e)}
                title="Ziehen zum Verschieben (oder Pfeiltasten)"
                aria-label={`„${entry.task}“ verschieben`}
                className="w-6 shrink-0 touch-none cursor-grab text-black/30 dark:text-white/30 hover:text-foreground"
              >
                ⠿
              </button>
            }
          />
        ))}
      </ul>
    </>
  );
}

function moveTo(ids: string[], id: string, index: number): string[] {
  const rest = ids.filter((x) => x !== id);
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, id);
  return rest;
}

function sortByIds(rows: ProductivityLogRow[], ids: string[]): ProductivityLogRow[] {
  return [...rows].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}
