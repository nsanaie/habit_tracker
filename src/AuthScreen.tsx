import { useState } from "react";
import * as actions from "./store/store";
import { FONT, P } from "./theme";

/**
 * Email + password sign-in, entirely in-app — no email round-trip, so
 * nothing ever leaves the installed PWA into a browser tab. The session
 * persists, so this is a once-per-device step.
 */
export function AuthScreen() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const em = email.trim();
    if (!em || !password) return;
    if (mode === "signup" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    const res = mode === "signin" ? await actions.signIn(em, password) : await actions.signUp(em, password);
    // on success the auth listener flips the app to the signed-in view;
    // this component just unmounts
    if (res.error) setError(res.error);
    setBusy(false);
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-8" style={{ background: P.bg }}>
      <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 34, color: P.text }}>Form</div>
      <div className="mt-1 mb-8" style={{ fontSize: 13, color: P.dim }}>
        {mode === "signin" ? "Sign in to sync your habits." : "Create your account."}
      </div>

      <div className="w-full max-w-xs flex flex-col gap-3">
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full rounded-xl px-4 py-3 outline-none"
          style={{ background: P.surface, color: P.text, border: `1px solid ${P.border}`, fontSize: 16 }}
        />
        <input
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void submit()}
          placeholder="Password"
          className="w-full rounded-xl px-4 py-3 outline-none"
          style={{ background: P.surface, color: P.text, border: `1px solid ${P.border}`, fontSize: 16 }}
        />
        <button
          onClick={() => void submit()}
          disabled={busy}
          className="w-full py-3 rounded-xl"
          style={{ background: P.ice, color: "#0B0D11", fontWeight: 600, fontSize: 14, opacity: busy ? 0.6 : 1 }}
        >
          {busy ? "…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
        {error && (
          <div className="text-center" style={{ color: "#E0938F", fontSize: 12 }}>
            {error}
          </div>
        )}
        <button
          onClick={() => {
            setMode((m) => (m === "signin" ? "signup" : "signin"));
            setError(null);
          }}
          className="mt-1 text-center"
          style={{ fontSize: 12, color: P.dim }}
        >
          {mode === "signin" ? "First time? Create an account" : "Have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
