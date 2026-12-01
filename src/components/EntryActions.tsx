/** Icon-Buttons zum Korrigieren und Löschen eines Eintrags. */
export default function EntryActions({
  onEdit,
  onDelete,
  disabled,
}: {
  onEdit: () => void;
  onDelete: () => void;
  disabled?: boolean;
}) {
  const base = "rounded-md p-2 transition-colors disabled:opacity-40";

  return (
    <div className="flex gap-1 shrink-0">
      <button
        type="button"
        onClick={onEdit}
        title="Korrigieren"
        aria-label="Korrigieren"
        className={`${base} text-black/50 dark:text-white/50 hover:bg-black/5 dark:hover:bg-white/10 hover:text-foreground`}
      >
        <Icon>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </Icon>
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={disabled}
        title="Löschen"
        aria-label="Löschen"
        className={`${base} text-black/50 dark:text-white/50 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400`}
      >
        <Icon>
          <path d="M3 6h18" />
          <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
          <path d="M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6" />
          <path d="M10 11v6M14 11v6" />
        </Icon>
      </button>
    </div>
  );
}

function Icon({ children }: { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}
