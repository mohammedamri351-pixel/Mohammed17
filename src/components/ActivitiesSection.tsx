import React, { useMemo, useState } from 'react';
import {
  Plus,
  BookOpen,
  CheckCircle2,
  Clock,
  Trash2,
  ArrowLeft,
  FileCheck2,
  Pencil
} from 'lucide-react';
import {
  ActivityItem,
  SUBJECTS,
  StudentSubmission,
  SubjectName,
  UserRole
} from '../types';

interface ActivitiesSectionProps {
  activities: ActivityItem[];
  submissions: StudentSubmission[];
  studentsCount: number;
  role: UserRole;
  completedIds: string[];
  onOpenActivity: (activity: ActivityItem) => void;
  onOpenAddModal: () => void;
  onEditActivity: (activity: ActivityItem) => void;
  onOpenSubmissions: (activityId?: string) => void;
  onDeleteActivity: (id: string) => void;
}

type SubjectFilter = 'الكل' | SubjectName;

const FILTER_OPTIONS: SubjectFilter[] = ['الكل', ...SUBJECTS];

export const ActivitiesSection: React.FC<ActivitiesSectionProps> = ({
  activities,
  submissions,
  studentsCount,
  role,
  completedIds,
  onOpenActivity,
  onOpenAddModal,
  onEditActivity,
  onOpenSubmissions,
  onDeleteActivity
}) => {
  const [selectedSubject, setSelectedSubject] = useState<SubjectFilter>('الكل');

  const filteredActivities = useMemo(() => {
    if (selectedSubject === 'الكل') return activities;
    return activities.filter((a) => a.subject === selectedSubject);
  }, [activities, selectedSubject]);

  const pendingReviewTotal = useMemo(() => {
    return submissions.filter((s) => s.status === 'pending_review').length;
  }, [submissions]);

  return (
    <section id="activities" className="py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white mb-2">
              الأنشطة والاختبارات الدراسية
            </h1>
            <p className="text-sm sm:text-base text-slate-400">
              {role === 'teacher'
                ? 'أضف وعدّل أنشطة واختبارات الصف السابع مع تحديد الدرجات ونظام التصحيح، وتابع وتولَّ تصحيح إجابات الطلبة.'
                : 'اختر المادة ثم افتح النشاط لقراءة الأسئلة، التنقل بينها بسهولة، ومعرفة نتيجتك بعد الإنهاء.'}
            </p>
          </div>

          {role === 'teacher' && (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenSubmissions()}
                className="min-h-[44px] px-4 py-2.5 bg-[#11192C] hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm rounded-xl transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <FileCheck2 className="w-4 h-4 text-sky-400 shrink-0" />
                <span>
                  إجابات وتصحيح الطلاب ({submissions.length})
                  {pendingReviewTotal > 0 ? ` · ${pendingReviewTotal} بانتظار التصحيح` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenAddModal}
                className="min-h-[44px] px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm rounded-xl transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>إضافة نشاط جديد</span>
              </button>
            </div>
          )}
        </div>

        {/* Interactive Subject Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#11192C] border border-slate-800 rounded-xl w-fit mb-8">
          {FILTER_OPTIONS.map((subject) => {
            const isActive = selectedSubject === subject;
            return (
              <button
                key={subject}
                type="button"
                onClick={() => setSelectedSubject(subject)}
                className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-sky-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {subject}
              </button>
            );
          })}
        </div>

        {/* Activities Grid */}
        {filteredActivities.length === 0 ? (
          <div className="bg-[#11192C] border border-slate-800 rounded-2xl p-10 text-center">
            <BookOpen className="w-10 h-10 text-slate-500 mx-auto mb-3" />
            <p className="text-slate-300 font-medium">لا توجد أنشطة في هذا التصنيف حالياً.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredActivities.map((activity) => {
              const studentSub =
                role === 'student'
                  ? submissions.find((s) => s.activityId === activity.id)
                  : undefined;
              const isCompleted = completedIds.includes(activity.id);
              const questionsCount = activity.questions.length;
              const activitySubs = submissions.filter(
                (s) => s.activityId === activity.id
              );
              const activitySubmissionsCount = activitySubs.length;
              const pendingForActivity = activitySubs.filter(
                (s) => s.status === 'pending_review'
              ).length;

              return (
                <article
                  key={activity.id}
                  className="bg-[#11192C] border border-slate-800 hover:border-sky-500/50 rounded-2xl p-6 transition-colors flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    {/* Unboxed clean metadata line */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sky-400 font-semibold">{activity.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activity.pageNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{questionsCount} أسئلة</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num text-slate-200">
                          {activity.totalScore} درجة
                        </span>
                      </div>

                      {role === 'student' && isCompleted && studentSub && (
                        studentSub.status === 'graded' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span className="font-mono-num">
                              {studentSub.totalScore}/{studentSub.maxScore}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-300 font-medium shrink-0">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>بانتظار التصحيح</span>
                          </span>
                        )
                      )}
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-lg font-bold font-display text-white leading-snug">
                        {activity.title}
                      </h3>
                      <p className="text-xs text-slate-400">
                        الدرس: <span className="text-slate-300">{activity.lessonTitle}</span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>
                          {activity.gradingMode === 'auto' ? 'تصحيح تلقائي' : 'تصحيح يدوي'}
                        </span>
                      </p>
                    </div>

                    <p className="text-sm text-slate-300 leading-relaxed line-clamp-3">
                      {activity.description}
                    </p>

                    {role === 'teacher' && (
                      <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => onOpenSubmissions(activity.id)}
                          className="text-sky-300 hover:text-sky-200 font-medium cursor-pointer underline underline-offset-4"
                        >
                          {studentsCount > 0
                            ? `أنهى النشاط: ${activitySubmissionsCount} من ${studentsCount} طالب`
                            : `${activitySubmissionsCount} إجابة مرسلة`}
                        </button>

                        {pendingForActivity > 0 && (
                          <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>{pendingForActivity} بانتظار التصحيح</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenActivity(activity)}
                      className="flex-1 min-h-[42px] px-4 py-2 bg-[#16213A] hover:bg-sky-500 text-sky-300 hover:text-slate-950 font-semibold text-sm rounded-xl border border-sky-500/30 hover:border-sky-400 transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                    >
                      <span>
                        {role === 'student'
                          ? isCompleted
                            ? 'عرض النتيجة'
                            : 'بدء وحل النشاط'
                          : 'معاينة الأسئلة'}
                      </span>
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                    </button>

                    {role === 'teacher' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditActivity(activity)}
                          aria-label={`تعديل ${activity.title}`}
                          title="تعديل النشاط"
                          className="min-h-[42px] min-w-[42px] px-3 py-2 bg-[#0D1424] hover:bg-slate-800 border border-slate-800 hover:border-sky-500/50 text-slate-300 hover:text-sky-300 rounded-xl transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteActivity(activity.id)}
                          aria-label={`حذف ${activity.title}`}
                          title="حذف النشاط"
                          className="min-h-[42px] min-w-[42px] px-3 py-2 bg-[#0D1424] hover:bg-red-950/70 border border-slate-800 hover:border-red-500/50 text-slate-400 hover:text-red-300 rounded-xl transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
