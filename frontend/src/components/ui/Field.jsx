/** Labelled form controls sharing one dark-glass input style. */

export const INPUT_CLASS =
  "w-full rounded-[10px] border border-white/15 bg-white/8 px-3 py-2.5 text-sm " +
  "text-white outline-none transition placeholder:text-slate-400 focus:border-purple-400";

function Label({ label, children, className = "" }) {
  return (
    <label className={`flex flex-col gap-1.5 text-[13px] font-semibold text-slate-200 ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function TextField({ label, className, inputClassName = "", ...inputProps }) {
  return (
    <Label label={label} className={className}>
      <input className={`${INPUT_CLASS} ${inputClassName}`} {...inputProps} />
    </Label>
  );
}

export function SelectField({ label, options, className, ...selectProps }) {
  return (
    <Label label={label} className={className}>
      <select className={`${INPUT_CLASS} [&>option]:bg-ink-850`} {...selectProps}>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </Label>
  );
}
