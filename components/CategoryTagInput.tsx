"use client";

import { useState } from "react";

export default function CategoryTagInput({
  categories,
  value,
  onChange,
}: {
  categories: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  const active = value.trim().toLowerCase();
  const isNew = active !== "" && !categories.some((c) => c.toLowerCase() === active);

  return (
    <div>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Category</span>
      {categories.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {categories.map((c) => {
            const selected = c.toLowerCase() === active;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange(selected ? "" : c)}
                className={`min-h-[38px] rounded-full px-3.5 py-1.5 text-sm font-medium transition active:scale-[0.97] ${
                  selected
                    ? "bg-accent-600 text-white shadow-sm shadow-accent-600/25"
                    : "bg-slate-100 text-slate-700 ring-1 ring-slate-200/70 hover:bg-slate-200/70 active:bg-slate-200"
                }`}
              >
                {c}
              </button>
            );
          })}
        </div>
      )}
      <input
        name="category"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoComplete="off"
        placeholder={categories.length ? "...or type a new tag" : "Type a tag, e.g. Food"}
        className="mt-2.5 w-full rounded-2xl bg-slate-50 px-4 py-3 text-base ring-1 ring-slate-200/90 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-500"
      />
      {isNew && !focused && (
        <p className="mt-1.5 text-xs text-slate-500">New tag &ldquo;{value.trim()}&rdquo; will be created.</p>
      )}
    </div>
  );
}
