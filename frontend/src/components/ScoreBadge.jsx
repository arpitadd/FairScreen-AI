export default function ScoreBadge({ score = 0 }) {
  const num = Number(score);
  let colorClass = "bg-rose-50 text-rose-700 border-rose-200";
  if (num >= 75) {
    colorClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
  } else if (num >= 55) {
    colorClass = "bg-amber-50 text-amber-700 border-amber-200";
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${colorClass}`}
    >
      {num.toFixed(1)} / 100
    </span>
  );
}
