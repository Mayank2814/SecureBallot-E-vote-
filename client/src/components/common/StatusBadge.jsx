const TONE_MAP = {
  success: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  info: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
  warning: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  danger: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  neutral: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
};

export default function StatusBadge({ label, tone = 'neutral', icon: Icon }) {
  const toneClass = TONE_MAP[tone] || TONE_MAP.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${toneClass}`}
    >
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {label}
    </span>
  );
}

