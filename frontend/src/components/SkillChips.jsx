export default function SkillChips({ skills = [], variant = "default", emptyText = "None" }) {
  const styles = {
    default: "bg-slate-100 text-slate-700",
    matched: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    missing: "bg-rose-50 text-rose-700 border border-rose-200",
    bonus: "bg-indigo-50 text-indigo-700 border border-indigo-200",
  };

  if (!skills || skills.length === 0) {
    return <span className="text-xs italic text-slate-400">{emptyText}</span>;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.map((skill) => (
        <span
          key={skill}
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${styles[variant] || styles.default}`}
        >
          {skill}
        </span>
      ))}
    </div>
  );
}
