export default function AmountInput({
  value,
  onChange,
  disabled,
  label = "Amount",
  symbol = "$",
  autoFocus = false,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  label?: string;
  symbol?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="block">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      <div className="mt-1.5 flex items-baseline gap-2 rounded-2xl bg-slate-50 px-4 py-3.5 ring-1 ring-slate-200/90 transition focus-within:bg-white focus-within:ring-2 focus-within:ring-accent-500">
        <span className="font-display text-3xl font-medium text-accent-600">{symbol}</span>
        <input
          name="amount"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder="0.00"
          required
          disabled={disabled}
          className="w-full bg-transparent font-display text-4xl font-semibold tabular-nums tracking-tight text-slate-900 placeholder:text-slate-300 focus:outline-none"
        />
      </div>
    </label>
  );
}
