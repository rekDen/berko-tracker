export const MAX_STARS = 5;

/** Priorität per Sterne; erneuter Klick auf den aktuellen Wert setzt sie zurück. */
export default function StarRating({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex" role="group" aria-label={`Priorität: ${value} von ${MAX_STARS} Sternen`}>
      {Array.from({ length: MAX_STARS }, (_, i) => i + 1).map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star === value ? 0 : star)}
          aria-pressed={star <= value}
          aria-label={`${star} ${star === 1 ? "Stern" : "Sterne"}`}
          title={star === value ? "Priorität entfernen" : `Priorität ${star}`}
          className={`px-0.5 text-base leading-none ${
            star <= value ? "text-amber-500" : "text-black/25 dark:text-white/25 hover:text-amber-400"
          }`}
        >
          {star <= value ? "★" : "☆"}
        </button>
      ))}
    </div>
  );
}
