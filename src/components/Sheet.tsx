import type { ReactNode } from "react";
import { X } from "lucide-react";
import { FONT, P } from "../theme";

export const Sheet = ({
  title,
  subtitle,
  children,
  onClose,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
}) => (
  <div
    className="fixed inset-0 z-50 flex items-end justify-center"
    style={{ background: "rgba(0,0,0,0.6)" }}
    onClick={onClose}
  >
    <div
      className="w-full max-w-md rounded-t-3xl p-5 overflow-y-auto"
      style={{
        background: P.surface,
        maxHeight: "88dvh",
        borderTop: `1px solid ${P.border}`,
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 32px)",
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between mb-4">
        <div>
          <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 17, color: P.text }}>{title}</div>
          {subtitle && <div style={{ fontSize: 12, color: P.faint }}>{subtitle}</div>}
        </div>
        <button onClick={onClose} className="p-1.5 rounded-full" style={{ background: P.raised }} aria-label="Close">
          <X size={16} color={P.dim} />
        </button>
      </div>
      {children}
    </div>
  </div>
);
