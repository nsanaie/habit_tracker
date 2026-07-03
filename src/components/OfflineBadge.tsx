import { useApp } from "../store/useApp";
import { AMBER, P } from "../theme";

/** subtle sync status: offline and/or queued writes; renders nothing when all synced */
export function OfflineBadge() {
  const { online, pending, demo } = useApp();
  if (demo || (online && pending === 0)) return null;
  return (
    <div className="flex justify-center pt-2" aria-live="polite">
      <span
        className="px-2.5 py-1 rounded-full"
        style={{
          fontSize: 10,
          color: online ? P.dim : AMBER.text,
          background: online ? P.raised : AMBER.bg,
          border: `1px solid ${online ? P.border : AMBER.border}`,
        }}
      >
        {online ? `Syncing ${pending} change${pending === 1 ? "" : "s"}…` : "Offline — changes will sync"}
      </span>
    </div>
  );
}
