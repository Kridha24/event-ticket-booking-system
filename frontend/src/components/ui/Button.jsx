/** Shared button with StagePass visual variants (Tailwind utilities only). */

const BASE =
  "inline-flex items-center justify-center gap-1.5 font-semibold transition " +
  "disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-fuchsia-400";

const VARIANTS = {
  primary:
    "rounded-[10px] bg-linear-to-br from-indigo-600 to-pink-500 font-bold text-white " +
    "shadow-[0_4px_16px_rgb(236_72_153/0.3)] hover:enabled:-translate-y-px " +
    "hover:enabled:shadow-[0_8px_22px_rgb(236_72_153/0.45)]",
  ghost:
    "btn-ghost-surface rounded-[10px] border border-white/15 bg-white/5 text-slate-50 " +
    "hover:enabled:border-white/25 hover:enabled:bg-white/10",
  danger:
    "btn-danger-surface rounded-[9px] border border-red-500/35 bg-red-500/15 text-red-300 " +
    "hover:enabled:bg-red-500/25",
};

const SIZES = {
  sm: "px-2.5 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
  lg: "w-full px-4 py-3 text-[15px]",
};

export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  );
}
