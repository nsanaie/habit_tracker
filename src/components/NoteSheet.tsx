import { useState } from "react";
import { fmt } from "../lib/dates";
import type { Habit } from "../lib/types";
import { P } from "../theme";
import { Sheet } from "./Sheet";

export function NoteSheet({
  habit,
  k,
  initial,
  onSave,
  onClose,
}: {
  habit: Habit;
  k: string;
  initial: string;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  return (
    <Sheet onClose={onClose} title={habit.name} subtitle={fmt(k)}>
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="How did it go?"
        rows={4}
        className="w-full rounded-xl p-3 outline-none resize-none"
        style={{ background: P.raised, color: P.text, border: `1px solid ${P.border}`, fontSize: 16 }}
      />
      <button
        onClick={() => onSave(text.trim())}
        className="w-full mt-3 py-3 rounded-xl"
        style={{ background: P.ice, color: "#0B0D11", fontWeight: 600, fontSize: 14 }}
      >
        Save note
      </button>
    </Sheet>
  );
}
