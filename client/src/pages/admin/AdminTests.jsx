import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client.js';
import toast from 'react-hot-toast';
import {
  Plus,
  Trash2,
  Edit,
  ClipboardList,
  Search,
  Clock,
  Star,
  Eye,
  EyeOff,
  BookOpen,
  ChevronRight,
  BarChart2,
  Copy,
  Layers3,
  RotateCcw,
  Calculator,
  ShieldCheck,
} from 'lucide-react';

const DIFFICULTY_COLORS = {
  Easy: 'bg-emerald-100 text-emerald-700',
  Medium: 'bg-amber-100 text-amber-700',
  Hard: 'bg-red-100 text-red-700',
  basic: 'bg-emerald-100 text-emerald-700',
  intermediate: 'bg-amber-100 text-amber-700',
  advanced: 'bg-red-100 text-red-700',
};

const DIFFICULTY_LABELS = {
  Easy: 'Easy (Level 1)',
  basic: 'Easy (Level 1)',
  Medium: 'Medium (Level 2)',
  intermediate: 'Medium (Level 2)',
  Hard: 'Hard (Level 3)',
  advanced: 'Hard (Level 3)',
};

const TEST_TYPE_OPTIONS = [
  { value: 'all', label: 'All Types' },
  { value: 'test_series', label: 'Test Series' },
  { value: 'previous_paper', label: 'Previous Paper' },
  { value: 'quiz', label: 'Quiz' },
  { value: 'live_test', label: 'Live Test' },
  { value: 'infinite_practice', label: 'Practice Papers' },
  { value: 'chem_labs', label: 'Chem Labs' },
  { value: 'vedic_maths', label: 'Vedic Maths' },
];

const UNCATEGORIZED_FILTER = '__uncategorized__';

const getTestCategories = (test) => (
  Array.isArray(test.categories)
    ? test.categories.map((category) => String(category || '').trim()).filter(Boolean)
    : []
);

export default function AdminTests() {
  const [tests, setTests] = useState([]);
  const [configuredCategories, setConfiguredCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    try {
      const [testsResponse, categoriesResponse] = await Promise.all([
        api.get('/tests/admin/tests'),
        api.get('/categories/admin').catch(() => ({ data: [] })),
      ]);
      setTests(Array.isArray(testsResponse.data) ? testsResponse.data : []);
      setConfiguredCategories(Array.isArray(categoriesResponse.data) ? categoriesResponse.data : []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const del = async (id) => {
    if (!confirm('Delete this test? This cannot be undone.')) return;
    try {
      await api.delete(`/tests/admin/tests/${id}`);
      toast.success('Test deleted');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggle = async (test) => {
    try {
      await api.put(`/tests/admin/tests/${test._id}`, { isPublished: !test.isPublished });
      toast.success(test.isPublished ? 'Test unpublished' : 'Test published');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const categoryOptions = useMemo(() => {
    const names = new Set(
      configuredCategories
        .map((category) => String(category?.name || '').trim())
        .filter(Boolean)
    );
    tests.forEach((test) => getTestCategories(test).forEach((category) => names.add(category)));
    return [...names].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  }, [configuredCategories, tests]);

  const filtered = useMemo(() => tests.filter((t) => {
    const needle = q.trim().toLocaleLowerCase();
    const categories = getTestCategories(t);
    const searchable = [
      t.title,
      t.description,
      t.subject,
      ...(t.topics || []),
      ...categories,
      ...(t.subCategories || []),
      ...(t.examTags || []),
    ].filter(Boolean).join(' ').toLocaleLowerCase();
    const matchQ = !needle || searchable.includes(needle);
    const matchType = typeFilter === 'all' || t.testType === typeFilter;
    const matchCategory = categoryFilter === 'all'
      || (categoryFilter === UNCATEGORIZED_FILTER ? categories.length === 0 : categories.includes(categoryFilter));
    return matchQ && matchType && matchCategory;
  }), [tests, q, typeFilter, categoryFilter]);

  const categoryGroups = useMemo(() => {
    if (categoryFilter !== 'all') {
      const label = categoryFilter === UNCATEGORIZED_FILTER ? 'Uncategorized' : categoryFilter;
      return filtered.length ? [{ category: label, tests: filtered }] : [];
    }

    const groups = new Map();
    filtered.forEach((test) => {
      const primaryCategory = getTestCategories(test)[0] || 'Uncategorized';
      if (!groups.has(primaryCategory)) groups.set(primaryCategory, []);
      groups.get(primaryCategory).push(test);
    });

    return [...groups.entries()]
      .sort(([left], [right]) => {
        if (left === 'Uncategorized') return 1;
        if (right === 'Uncategorized') return -1;
        return left.localeCompare(right, undefined, { sensitivity: 'base' });
      })
      .map(([category, groupedTests]) => ({ category, tests: groupedTests }));
  }, [filtered, categoryFilter]);

  const hasActiveFilters = Boolean(q.trim()) || typeFilter !== 'all' || categoryFilter !== 'all';

  const resetFilters = () => {
    setQ('');
    setTypeFilter('all');
    setCategoryFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Test Bank</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Create reusable tests — assign them to courses or test series
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/tests/reports" className="btn-outline flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold"><BarChart2 size={16} /> Reports</Link>
          <Link
            to="/admin/tests/new"
            className="btn-primary flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold"
          >
            <Plus size={16} /> New Test
          </Link>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Tests', value: tests.length, color: 'text-brand-600' },
          { label: 'Published', value: tests.filter((t) => t.isPublished).length, color: 'text-blue-600' },
          { label: 'Active', value: tests.filter((t) => t.isActive !== false).length, color: 'text-emerald-600' },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl border border-slate-100 p-4 shadow-sm">
            <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-slate-500 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-brand-400"
            placeholder="Search tests…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          className="min-w-[190px] border border-slate-200 bg-white rounded-xl px-3 py-2 text-sm font-semibold text-slate-650 focus:outline-none focus:border-brand-400"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          {TEST_TYPE_OPTIONS.map((type) => (
            <option key={type.value} value={type.value}>{type.label}</option>
          ))}
        </select>
        <div className="relative">
          <Layers3 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <select
            className="min-w-[210px] appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-9 text-sm font-semibold text-slate-650 focus:border-brand-400 focus:outline-none"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter tests by category"
          >
            <option value="all">All Categories</option>
            {categoryOptions.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
            {tests.some((test) => getTestCategories(test).length === 0) && (
              <option value={UNCATEGORIZED_FILTER}>Uncategorized</option>
            )}
          </select>
          <ChevronRight size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rotate-90 text-slate-400" />
        </div>
        <div className="ml-auto flex items-center gap-3 text-xs font-semibold text-slate-400">
          <span>{filtered.length} of {tests.length} tests</span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-slate-500 transition hover:bg-slate-100 hover:text-brand-700"
            >
              <RotateCcw size={13} /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-slate-400">
          <ClipboardList size={40} className="mx-auto mb-3 opacity-30" />
          <p>No tests found</p>
          <Link to="/admin/tests/new" className="mt-3 inline-block text-brand-600 hover:underline text-sm">
            Create your first test →
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-x-auto">
          <table className="w-full text-sm min-w-[1120px]">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Title</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Category</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Type</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Difficulty</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Questions</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Duration</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Priority</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {categoryGroups.map((group) => (
                <Fragment key={group.category}>
                  <tr className="border-y border-slate-100 bg-gradient-to-r from-brand-50/80 via-slate-50 to-white">
                    <td colSpan={9} className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="grid h-7 w-7 place-items-center rounded-lg bg-white text-brand-600 shadow-sm ring-1 ring-slate-100">
                          <Layers3 size={14} />
                        </span>
                        <span className="text-xs font-black uppercase tracking-[0.08em] text-slate-700">{group.category}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-slate-400 ring-1 ring-slate-100">
                          {group.tests.length} {group.tests.length === 1 ? 'test' : 'tests'}
                        </span>
                      </div>
                    </td>
                  </tr>
                  {group.tests.map((t) => (
                <tr key={t._id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{t.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5 line-clamp-1">{t.description}</div>
                    {(t.enableCalculator || t.enableWatermark) && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {t.enableCalculator && <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[9px] font-black text-indigo-700"><Calculator size={10} /> Calculator</span>}
                        {t.enableWatermark && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-black text-emerald-700"><ShieldCheck size={10} /> Watermark</span>}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {getTestCategories(t).length ? (
                      <div className="flex max-w-[210px] flex-wrap gap-1.5">
                        {getTestCategories(t).map((category) => (
                          <button
                            key={category}
                            type="button"
                            onClick={() => setCategoryFilter(category)}
                            className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700 ring-1 ring-inset ring-sky-100 transition hover:bg-sky-100"
                            title={`Show only ${category} tests`}
                          >
                            {category}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCategoryFilter(UNCATEGORIZED_FILTER)}
                        className="text-[10px] font-semibold text-slate-400 hover:text-slate-600"
                      >
                        Uncategorized
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {{
                      test_series: <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-brand-100 text-brand-700">Test Series</span>,
                      previous_paper: <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">Prev. Paper</span>,
                      quiz: <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-violet-100 text-violet-700">Quiz</span>,
                      live_test: <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-orange-100 text-orange-700">Live Test</span>,
                      infinite_practice: <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">Practice Papers</span>,
                      chem_labs: <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-cyan-100 text-cyan-800">Chem Labs</span>,
                      vedic_maths: <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">Vedic Maths</span>,
                    }[t.testType] || <span className="text-xs text-slate-400">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    {t.difficulty ? (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${DIFFICULTY_COLORS[t.difficulty] || 'bg-slate-100 text-slate-600'}`}>
                        {DIFFICULTY_LABELS[t.difficulty] || t.difficulty}
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-slate-400">Not set</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{t.questions?.length || 0} Qs</td>
                  <td className="px-4 py-3 text-slate-600 flex items-center gap-1">
                    <Clock size={12} /> {t.durationMins} min
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex min-w-8 justify-center rounded-md bg-brand-50 px-2 py-1 text-xs font-bold text-brand-700">
                      {t.order ?? 0}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold w-fit ${t.isPublished ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                        {t.isPublished ? 'Published' : 'Draft'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold w-fit ${t.isActive !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
                        {t.isActive !== false ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <Link
                        to={`/admin/tests/${t._id}/edit`}
                        className="p-2 rounded-lg hover:bg-brand-50 text-slate-500 hover:text-brand-600"
                        title="Edit"
                      >
                        <Edit size={15} />
                      </Link>
                      <Link
                        to={`/admin/tests/new?duplicateFrom=${t._id}`}
                        className="p-2 rounded-lg hover:bg-violet-50 text-slate-500 hover:text-violet-600"
                        title="Duplicate"
                      >
                        <Copy size={15} />
                      </Link>
                      <button
                        onClick={() => toggle(t)}
                        className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
                        title={t.isPublished ? 'Unpublish' : 'Publish'}
                      >
                        {t.isPublished ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                      <button
                        onClick={() => del(t._id)}
                        className="p-2 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500"
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
