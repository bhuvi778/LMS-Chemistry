export default function SubscriptionCategorySelect({ plans, onChange, disabled = false }) {
  if (!plans) return null;
  if (!plans.category) return <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Set your exam category in My Profile or enroll in a course to see matching subscription plans.</p>;
  if (plans.categories.length < 2) return <p className="text-sm font-semibold text-slate-600">Plans for {plans.category.name}</p>;
  return <label className="block text-sm font-semibold text-slate-700">Your category<select aria-label="Your subscription category" disabled={disabled} className="input mt-2 max-w-md" value={plans.category._id} onChange={event => onChange(event.target.value)}>{plans.categories.map(row => <option key={row._id} value={row._id}>{row.name}</option>)}</select></label>;
}
