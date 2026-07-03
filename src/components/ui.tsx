import type { ReactNode } from "react";
import { P } from "../theme";

export const Chip = ({
  children,
  active,
  onClick,
  color,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
  color?: string;
}) => (
  <button
    onClick={onClick}
    className="px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors"
    style={{
      background: active ? (color || P.ice) : P.raised,
      color: active ? "#0B0D11" : P.dim,
      border: `1px solid ${active ? "transparent" : P.border}`,
      fontWeight: active ? 600 : 400,
    }}
  >
    {children}
  </button>
);

export const CatDot = ({ color }: { color: string }) => (
  <span className="inline-block w-1.5 h-1.5 rounded-full mr-1.5" style={{ background: color }} />
);

export const Seg = <V extends string>({
  options,
  value,
  onChange,
  colors,
}: {
  options: { v: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
  colors?: Partial<Record<V, string>>;
}) => (
  <div className="flex rounded-xl p-1 gap-1" style={{ background: P.raised }}>
    {options.map((o) => (
      <button
        key={o.v}
        onClick={() => onChange(o.v)}
        className="flex-1 py-2 rounded-lg text-xs transition-colors"
        style={{
          background: value === o.v ? P.surface : "transparent",
          color: value === o.v ? (colors?.[o.v] ?? P.text) : P.faint,
          border: `1px solid ${value === o.v ? P.border : "transparent"}`,
          fontWeight: value === o.v ? 600 : 400,
        }}
      >
        {o.label}
      </button>
    ))}
  </div>
);

export const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="mb-4">
    <div className="uppercase tracking-widest mb-2" style={{ fontSize: 10, color: P.faint }}>
      {label}
    </div>
    {children}
  </div>
);
