import { FONT, P } from "../theme";

export function FormDial({ streak, rate, rangeLabel }: { streak: number; rate: number; rangeLabel: string }) {
  const R = 62;
  const C = 2 * Math.PI * R;
  return (
    <div className="relative flex items-center justify-center" style={{ width: 168, height: 168 }}>
      <svg width="168" height="168" className="absolute" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="84" cy="84" r={R} fill="none" stroke={P.raised} strokeWidth="5" />
        <circle
          cx="84"
          cy="84"
          r={R}
          fill="none"
          stroke="url(#iceGrad)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${C * rate} ${C}`}
          style={{ transition: "stroke-dasharray 600ms ease" }}
        />
        <defs>
          <linearGradient id="iceGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={P.iceDeep} />
            <stop offset="100%" stopColor={P.iceBright} />
          </linearGradient>
        </defs>
      </svg>
      <div className="text-center">
        <div style={{ fontFamily: FONT, fontSize: 44, fontWeight: 600, color: P.text, lineHeight: 1 }}>{streak}</div>
        <div className="mt-1 uppercase tracking-widest" style={{ fontSize: 9, color: P.dim }}>
          day form streak
        </div>
        <div className="mt-0.5" style={{ fontSize: 10, color: P.faint }}>
          {Math.round(rate * 100)}% · {rangeLabel}
        </div>
      </div>
    </div>
  );
}
