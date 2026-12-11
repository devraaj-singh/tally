"use client";

import { Download } from "lucide-react";

type ExportTx = {
  date: string;
  category: string;
  amount: string;
  note: string | null;
};

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeCsv(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export default function ExportButtons({
  month,
  items,
}: {
  month: string;
  items: ExportTx[];
}) {
  if (items.length === 0) return null;

  function exportCsv() {
    const header = "Date,Category,Amount,Note";
    const rows = items.map((t) =>
      [t.date, t.category, t.amount, t.note ?? ""].map(escapeCsv).join(","),
    );
    downloadFile(`tally-${month}.csv`, [header, ...rows].join("\n"), "text/csv;charset=utf-8");
  }

  function exportJson() {
    downloadFile(
      `tally-${month}.json`,
      JSON.stringify({ month, transactions: items }, null, 2),
      "application/json;charset=utf-8",
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={exportCsv}
        className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
      >
        <Download size={13} /> CSV
      </button>
      <button
        type="button"
        onClick={exportJson}
        className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
      >
        <Download size={13} /> JSON
      </button>
    </div>
  );
}
