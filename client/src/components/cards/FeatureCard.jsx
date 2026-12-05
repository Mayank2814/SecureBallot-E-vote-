export default function FeatureCard({ title, description, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition-colors hover:border-blue-200">
      {Icon && (
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
    </div>
  );
}

