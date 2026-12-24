/**
 * Lightweight, zero-dependency SVG Radar Chart for Candidate Battle comparison.
 */
export default function RadarChart({ candidateA, candidateB }) {
  const axes = [
    { key: "skill", label: "Skills" },
    { key: "semantic", label: "Semantic" },
    { key: "experience", label: "Experience" },
    { key: "projects", label: "Projects" },
    { key: "integrity", label: "Integrity" },
  ];

  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 95;
  const angleStep = (Math.PI * 2) / axes.length;

  const getPoint = (value, idx) => {
    const r = (Math.max(0, Math.min(100, Number(value) || 0)) / 100) * radius;
    const angle = idx * angleStep - Math.PI / 2;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const toPolygon = (values) =>
    axes.map((a, i) => getPoint(values[a.key], i).join(",")).join(" ");

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[300px]">
        {/* Grid rings */}
        {[25, 50, 75, 100].map((level) => (
          <polygon
            key={level}
            points={axes.map((_, i) => getPoint(level, i).join(",")).join(" ")}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="1"
          />
        ))}

        {/* Axis lines & labels */}
        {axes.map((axis, i) => {
          const [x, y] = getPoint(100, i);
          const [lx, ly] = getPoint(122, i);
          return (
            <g key={axis.key}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="#cbd5e1" strokeWidth="1" />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-slate-600 text-[10px] font-semibold"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        {/* Candidate A polygon (Indigo) */}
        <polygon
          points={toPolygon(candidateA.stats)}
          fill="rgba(79, 70, 229, 0.25)"
          stroke="#4f46e5"
          strokeWidth="2"
        />

        {/* Candidate B polygon (Emerald) */}
        <polygon
          points={toPolygon(candidateB.stats)}
          fill="rgba(16, 185, 129, 0.25)"
          stroke="#10b981"
          strokeWidth="2"
        />
      </svg>

      <div className="mt-2 flex gap-5 text-xs font-semibold">
        <span className="flex items-center gap-1.5 text-indigo-700">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" /> {candidateA.name}
        </span>
        <span className="flex items-center gap-1.5 text-emerald-700">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> {candidateB.name}
        </span>
      </div>
    </div>
  );
}
