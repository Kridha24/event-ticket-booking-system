/** Small presentational building blocks used across pages. */

export function Toast({ notice }) {
  if (!notice.text) return null;
  const tone = notice.type === "error" ? "bg-red-600" : "bg-emerald-600";
  return (
    <div
      role="status"
      className={`dark-surface fixed right-5 bottom-5 z-80 max-w-sm animate-fade-up rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-2xl ${tone}`}
    >
      {notice.text}
    </div>
  );
}

export function SectionHeader({ title, subtitle, className = "" }) {
  return (
    <div className={`mb-5 ${className}`}>
      <h2 className="mb-1 text-2xl font-bold text-white">{title}</h2>
      {subtitle && <p className="text-[13px] text-slate-400">{subtitle}</p>}
    </div>
  );
}

export function EmptyState({ title, message, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 bg-ink-850/60 px-6 py-14 text-center">
      <h3 className="mb-2 text-lg font-bold text-white">{title}</h3>
      <p className="mb-4 text-sm text-slate-400">{message}</p>
      {children}
    </div>
  );
}

export function Panel({ as: Tag = "div", className = "", ...props }) {
  return (
    <Tag
      className={`rounded-2xl border border-white/10 bg-ink-850/80 p-5 sm:p-6 ${className}`}
      {...props}
    />
  );
}
