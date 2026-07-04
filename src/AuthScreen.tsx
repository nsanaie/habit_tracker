import { useState } from "react";
import * as actions from "./store/store";
import { useApp } from "./store/useApp";
import { AMBER, FONT, P } from "./theme";

/**
 * Magic-link sign-in. Shown only when Supabase is configured and there is
 * no session (and no cached snapshot to fall back on).
 */
export function AuthScreen() {
  const { status, authNotice } = useApp();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!email.trim() || busy) return;
    setBusy(true);
    setError(null);
    const res = await actions.signIn(email.trim());
    if (res.error) setError(res.error);
    setBusy(false);
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-8" style={{ background: P.bg }}>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 34, color: P.text }}>Form</div>
      <div className="mt-1 mb-8" style={{ fontSize: 13, color: P.dim }}>
        Sign in to sync your habits.
      </div>
      {authNotice && (
        <div
          className="mb-5 px-4 py-3 rounded-xl text-center"
          style={{ background: AMBER.bg, color: AMBER.text, border: `1px solid ${AMBER.border}`, fontSize: 12, maxWidth: 320 }}
        >
          {authNotice}
        </div>
      )}
      {status === "sent" ? (
        <div className="text-center" style={{ color: P.dim, fontSize: 14, maxWidth: 300 }}>
          Check your email — tap the magic link on this device to finish signing in.
        </div>
      ) : (
        <div className="w-full max-w-xs flex flex-col gap-3">
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void send()}
            placeholder="you@example.com"
            className="w-full rounded-xl px-4 py-3 outline-none"
            style={{ background: P.surface, color: P.text, border: `1px solid ${P.border}`, fontSize: 16 }}
          />
          <button
            onClick={() => void send()}
            disabled={busy}
            className="w-full py-3 rounded-xl"
            style={{ background: P.ice, color: "#0B0D11", fontWeight: 600, fontSize: 14, opacity: busy ? 0.6 : 1 }}
          >
            {busy ? "Sending…" : "Send magic link"}
          </button>
          {error && (
            <div className="text-center" style={{ color: "#E0938F", fontSize: 12 }}>
              {error}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
