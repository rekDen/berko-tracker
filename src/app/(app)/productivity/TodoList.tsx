"use client";

import { useLayoutEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { reorderProductivityEntries } from "./actions";
import ProductivityEntryRow from "./ProductivityEntryRow";
import type { ProductivityLogRow } from "./types";

export default function TodoList({ entries }: { entries: ProductivityLogRow[] }) {
  // Gespeicherte bzw. gerade im Speichern befindliche Reihenfolge
  const [ordered, setOrdered] = useOptimistic(entries);
  // Vorläufige Reihenfolge während des Ziehens
  const [drag, setDrag] = useState<{ id: string; ids: string[] } | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // Zeigerposition und Greifpunkt, damit die gezogene Karte dem Zeiger folgt
  const pointer = useRef({ y: 0, grabOffset: 0 });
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

  function findItem(id: string) {
    return listRef.current?.querySelector<HTMLElement>(`[data-todo-id="${id}"]`) ?? null;
  }

  function followPointer(id: string) {
    const el = findItem(id);
    const list = listRef.current;
    if (!el || !list) return;
    // offsetTop = Platz in der Liste ohne Verschiebung (ändert sich beim Umsortieren)
    const slotTop = list.getBoundingClientRect().top + el.offsetTop;
    el.style.transform = `translateY(${pointer.current.y - pointer.current.grabOffset - slotTop}px)`;
  }

  // Nach jedem Umsortieren neu ausrichten, bevor der Browser zeichnet
  useLayoutEffect(() => {
    if (drag) followPointer(drag.id);
  });

  // Pointer-Events statt HTML5-Drag-&-Drop: funktioniert mit Maus und Touch.
  // Maus: Ziehen startet nach wenigen Pixeln. Touch: kurz gedrückt halten,
  // damit normales Wischen weiterhin scrollt.
  function startDrag(id: string, event: React.PointerEvent<HTMLElement>) {
    if (event.button !== 0 || currentIds.length < 2) return;
    // Checkbox, Sterne und Icons bleiben normal klickbar
    if ((event.target as Element).closest("button, input, textarea, select")) return;

    const card = event.currentTarget;
    const pointerId = event.pointerId;
    const isTouch = event.pointerType === "touch";
    const startX = event.clientX;
    const startY = event.clientY;
    pointer.current = { y: startY, grabOffset: startY - card.getBoundingClientRect().top };
    let ids = currentIds;
    let active = false;
    const holdTimer = isTouch ? window.setTimeout(activate, 250) : undefined;

    function activate() {
      active = true;
      setDrag({ id, ids });
    }

    function move(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      pointer.current.y = e.clientY;
      if (!active) {
        const distance = Math.hypot(e.clientX - startX, e.clientY - startY);
        if (isTouch) {
          if (distance > 8) cleanup(); // Wischen = Scrollen
          return;
        }
        if (distance < 5) return; // noch ein normaler Klick
        activate();
      }
      followPointer(id);
      const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-todo-id]") ?? []);
      // Neuer Index = Anzahl der anderen Karten, deren Mitte über dem Zeiger liegt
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

    // Während des Ziehens darf die Seite auf Touch-Geräten nicht scrollen
    function blockScroll(e: TouchEvent) {
      if (active) e.preventDefault();
    }

    function stop(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const wasActive = active;
      cleanup();
      if (!wasActive) return;
      const el = findItem(id);
      if (el) el.style.transform = "";
      setDrag(null);
      suppressNextClick(); // Loslassen soll die Checkbox nicht umschalten
      if (e.type === "pointerup") persist(ids);
    }

    function cleanup() {
      window.clearTimeout(holdTimer);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("touchmove", blockScroll);
    }

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("touchmove", blockScroll, { passive: false });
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
      <ul ref={listRef} className="relative flex flex-col gap-2 pt-2">
        {visible.map((entry) => (
          <ProductivityEntryRow
            key={entry.id}
            entry={entry}
            dragging={drag?.id === entry.id}
            onDragStart={(e) => startDrag(entry.id, e)}
            onMoveKey={(e) => handleKey(entry.id, e)}
          />
        ))}
      </ul>
    </>
  );
}

function suppressNextClick() {
  const swallow = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener("click", swallow, { capture: true, once: true });
  window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
}

function moveTo(ids: string[], id: string, index: number): string[] {
  const rest = ids.filter((x) => x !== id);
  rest.splice(Math.max(0, Math.min(index, rest.length)), 0, id);
  return rest;
}

function sortByIds(rows: ProductivityLogRow[], ids: string[]): ProductivityLogRow[] {
  return [...rows].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}
