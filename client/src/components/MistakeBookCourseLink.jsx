import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked } from 'lucide-react';

export default function MistakeBookCourseLink({ course, planType = 'batch' }) {
  const mistakeBook = course?.mistakeBook?.enabled && (course.mistakeBook.plans || ['batch', 'pro', 'infinity']).includes(planType);
  const premium = course?.acePremium?.enabled && course.acePremium.plans?.includes(planType);
  if (!mistakeBook && !premium) return null;
  if (!mistakeBook && premium) return <Link to="/student/lms-subscription" className="my-4 flex items-center gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-indigo-900"><BookMarked size={23} /><div className="flex-1"><p className="text-sm font-bold">Ace Premium included</p><p className="mt-1 text-xs">Open your included practice tools.</p></div><ArrowRight size={18} /></Link>;
  return <Link to={`/student/mistake-book?course=${course._id}`} className="my-4 flex items-center gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-100"><BookMarked size={23} className="shrink-0" /><div className="min-w-0 flex-1"><p className="text-sm font-bold">Ace2Rewise Mistake Book included</p><p className="mt-1 text-xs opacity-75">Capture photo and voice mistakes. Revise with a personal schedule.</p></div><ArrowRight size={18} className="shrink-0" /></Link>;
}
