import { useEffect, useRef, useState } from "react";
import { Activity, CheckCircle2, ListTodo } from "lucide-react";
import { AuthScreen } from "./AuthScreen";
import { EditHabitSheet } from "./components/EditHabitSheet";
import { NoteSheet } from "./components/NoteSheet";
import { OfflineBadge } from "./components/OfflineBadge";
import { deriveCategories } from "./lib/cats";
import { getNote } from "./lib/stats";
import type { Habit } from "./lib/types";
import * as actions from "./store/store";
import { useApp } from "./store/useApp";
import { FONT, P } from "./theme";
import { FormView } from "./views/FormView";
import { HabitsView } from "./views/HabitsView";
import { TodayView } from "./views/TodayView";

export type SheetState =
  | { type: "create" }
  | { type: "edit"; habit: Habit }
  | { type: "note"; habit: Habit; k: string }
  | null;

type View = "today" | "form" | "habits";

const tabs: { id: View; label: string; icon: typeof CheckCircle2 }[] = [
  { id: "today", label: "Today", icon: CheckCircle2 },
  { id: "form", label: "Form", icon: Activity },
  { id: "habits", label: "Habits", icon: ListTodo },
];

export default function App() {
  const state = useApp();
  const [view, setView] = useState<View>("today");
  const [selKey, setSelKey] = useState(state.today);
  const [sheet, setSheet] = useState<SheetState>(null);

  // day rollover (app resumed from background past midnight): if the user
  // was looking at the old "today", follow along to the new one
  const prevToday = useRef(state.today);
  useEffect(() => {
    if (state.today !== prevToday.current) {
      if (selKey === prevToday.current) setSelKey(state.today);
      prevToday.current = state.today;
    }
  }, [state.today, selKey]);

  if (state.status === "loading") {
    return (
      <div className="min-h-dvh flex items-center justify-center" style={{ background: P.bg }}>
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 24, color: P.faint }}>Form</div>
      </div>
    );
  }

  if (state.status === "signedout" || state.status === "sent") return <AuthScreen />;

  const categories = deriveCategories(state.habits);

  return (
    <div className="h-dvh flex justify-center" style={{ background: P.bg, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div className="w-full max-w-md flex flex-col h-full">
        <main
          className="flex-1 overflow-y-auto"
          style={{
            paddingTop: "env(safe-area-inset-top, 0px)",
            paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)",
            WebkitOverflowScrolling: "touch",
          }}
        >
          <OfflineBadge />
          {view === "today" && <TodayView selKey={selKey} setSelKey={setSelKey} setSheet={setSheet} />}
          {view === "form" && <FormView />}
          {view === "habits" && <HabitsView setSheet={setSheet} />}
        </main>

        <nav
          className="fixed bottom-0 left-0 right-0 flex justify-center"
          style={{ background: "linear-gradient(transparent, rgba(11,13,17,0.9) 30%)" }}
        >
          <div
            className="w-full max-w-md flex px-6 pt-3"
            style={{
              borderTop: `1px solid ${P.border}`,
              background: "rgba(11,13,17,0.92)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)",
            }}
          >
            {tabs.map((t) => {
              const Icon = t.icon;
              const on = view === t.id;
              return (
                <button key={t.id} onClick={() => setView(t.id)} className="flex-1 flex flex-col items-center gap-1 py-1" aria-label={t.label}>
                  <Icon size={20} color={on ? P.ice : P.faint} strokeWidth={on ? 2.2 : 1.8} />
                  <span style={{ fontSize: 10, color: on ? P.ice : P.faint, fontWeight: on ? 600 : 400 }}>{t.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {sheet?.type === "note" && (
        <NoteSheet
          habit={sheet.habit}
          k={sheet.k}
          initial={getNote(state.comps, sheet.habit.id, sheet.k)}
          onSave={(text) => {
            actions.saveNote(sheet.habit.id, sheet.k, text);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {(sheet?.type === "create" || sheet?.type === "edit") && (
        <EditHabitSheet
          habit={sheet.type === "edit" ? sheet.habit : null}
          categories={categories}
          onSave={(draft, editingId) => {
            actions.saveHabit(draft, editingId);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </div>
  );
}
