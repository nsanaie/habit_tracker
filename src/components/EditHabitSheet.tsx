import { useState } from "react";
import { catColor } from "../lib/cats";
import type { FreqPer, Habit, HabitDraft, Priority } from "../lib/types";
import { P, PRIORITY } from "../theme";
import { Sheet } from "./Sheet";
import { Chip, Field, Seg } from "./ui";

export function EditHabitSheet({
  habit,
  categories,
  onSave,
  onClose,
}: {
  habit: Habit | null;
  categories: string[];
  onSave: (draft: HabitDraft, editingId: string | null) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(habit ? habit.name : "");
  const [cat, setCat] = useState(habit ? habit.category : (categories[0] ?? ""));
  const [newCat, setNewCat] = useState("");
  const [addingCat, setAddingCat] = useState(categories.length === 0);
  const [per, setPer] = useState<FreqPer>(habit ? habit.freq.per : "day");
  const [target, setTarget] = useState(habit ? habit.freq.target : 1);
  const [prio, setPrio] = useState<Priority>(habit ? habit.priority : "medium");
  const maxT = per === "day" ? 6 : 7;
  const finalCat = addingCat && newCat.trim() ? newCat.trim() : cat;
  const valid = name.trim().length > 0 && Boolean(finalCat);

  return (
    <Sheet onClose={onClose} title={habit ? "Edit habit" : "New habit"}>
      <Field label="Name">
        <input
          autoFocus={!habit}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Mobility work"
          className="w-full rounded-xl px-3 py-3 outline-none"
          style={{ background: P.raised, color: P.text, border: `1px solid ${P.border}`, fontSize: 16 }}
        />
      </Field>
      <Field label="Category">
        <div className="flex gap-2 flex-wrap">
          {categories.map((c) => (
            <Chip
              key={c}
              active={!addingCat && cat === c}
              onClick={() => {
                setCat(c);
                setAddingCat(false);
              }}
              color={catColor(categories, c)}
            >
              {c}
            </Chip>
          ))}
          <Chip active={addingCat} onClick={() => setAddingCat(true)}>
            + New
          </Chip>
        </div>
        {addingCat && (
          <input
            autoFocus
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="Category name"
            className="w-full mt-2 rounded-xl px-3 py-2.5 outline-none"
            style={{ background: P.raised, color: P.text, border: `1px solid ${P.border}`, fontSize: 16 }}
          />
        )}
      </Field>
      <Field label="Frequency">
        <Seg
          options={[
            { v: "day", label: "Daily" },
            { v: "week", label: "Weekly" },
          ]}
          value={per}
          onChange={(v) => {
            setPer(v);
            setTarget(1);
          }}
        />
        <div
          className="flex items-center justify-between mt-2 rounded-xl px-4 py-2.5"
          style={{ background: P.raised, border: `1px solid ${P.border}` }}
        >
          <span style={{ fontSize: 13, color: P.dim }}>
            {target}× per {per}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setTarget(Math.max(1, target - 1))}
              aria-label="Decrease target"
              className="w-8 h-8 rounded-lg"
              style={{ background: P.surface, color: P.text, border: `1px solid ${P.border}` }}
            >
              −
            </button>
            <button
              onClick={() => setTarget(Math.min(maxT, target + 1))}
              aria-label="Increase target"
              className="w-8 h-8 rounded-lg"
              style={{ background: P.surface, color: P.text, border: `1px solid ${P.border}` }}
            >
              +
            </button>
          </div>
        </div>
      </Field>
      <Field label="Priority">
        <Seg
          options={[
            { v: "high", label: "High" },
            { v: "medium", label: "Medium" },
            { v: "low", label: "Low" },
          ]}
          value={prio}
          onChange={setPrio}
          colors={{ high: PRIORITY.high.color, medium: PRIORITY.medium.color, low: P.text }}
        />
      </Field>
      <button
        disabled={!valid}
        onClick={() => onSave({ name: name.trim(), category: finalCat, priority: prio, freq: { per, target } }, habit ? habit.id : null)}
        className="w-full py-3.5 rounded-xl"
        style={{ background: valid ? P.ice : P.raised, color: valid ? "#0B0D11" : P.faint, fontWeight: 600, fontSize: 14 }}
      >
        {habit ? "Save changes" : "Create habit"}
      </button>
    </Sheet>
  );
}
