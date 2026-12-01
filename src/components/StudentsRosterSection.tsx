import React, { useMemo, useState } from 'react';
import {
  Users,
  FileCheck2,
  Search,
  ShieldCheck,
  Trash2,
  ChevronDown,
  ChevronUp,
  Clock
} from 'lucide-react';
import { ActivityItem, StudentRecord, StudentSubmission } from '../types';

interface StudentsRosterSectionProps {
  students: StudentRecord[];
  activities: ActivityItem[];
  submissions: StudentSubmission[];
  onViewStudentSubmissions: (studentName: string) => void;
  onRemoveStudent: (studentName: string) => void;
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export const StudentsRosterSection: React.FC<StudentsRosterSectionProps> = ({
  students,
  activities,
  submissions,
  onViewStudentSubmissions,
  onRemoveStudent
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  const studentStats = useMemo(() => {
    return students
      .map((student) => {
        const studentKey = normalizeName(student.name);
        const studentSubs = submissions.filter(
          (s) => s.studentId === student.id || normalizeName(s.studentName) === studentKey
        );
        const solvedActivityIds = new Set(studentSubs.map((s) => s.activityId));
        const solvedCount = activities.filter((a) => solvedActivityIds.has(a.id)).length;
        const unsolvedActivities = activities.filter(
          (a) => !solvedActivityIds.has(a.id)
        );
        const gradedSubs = studentSubs.filter((s) => s.status === 'graded');
        const pendingReviewCount = studentSubs.filter(
          (s) => s.status === 'pending_review'
        ).length;
        const earnedScore = Math.round(
          gradedSubs.reduce((sum, s) => sum + s.totalScore, 0) * 10
        ) / 10;
        const maxGradedScore = Math.round(
          gradedSubs.reduce((sum, s) => sum + s.maxScore, 0) * 10
        ) / 10;

        return {
          ...student,
          solvedCount,
          unsolvedActivities,
          totalSubmissions: studentSubs.length,
          earnedScore,
          maxGradedScore,
          gradedCount: gradedSubs.length,
          pendingReviewCount
        };
      })
      .filter((s) =>
        searchQuery.trim()
          ? s.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
          : true
      );
  }, [students, activities, submissions, searchQuery]);

  return (
    <section id="students" className="py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-sky-400 font-medium">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>خاص بالمعلم فقط · لا يظهر للطلاب</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white">
              قائمة الطلاب ومتابعة الإنجاز
            </h1>
            <p className="text-sm sm:text-base text-slate-400">
              أسماء الطلاب المسجلين، الأنشطة المحلولة والمتبقية لكل طالب، ومجموع الدرجات المعتمدة.
            </p>
          </div>

          {students.length > 0 && (
            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الطالب..."
                aria-label="ابحث باسم الطالب"
                className="w-full bg-[#11192C] border border-slate-700 focus:border-sky-400 rounded-xl pr-10 pl-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Roster List / Table */}
        {students.length === 0 ? (
          <div className="bg-[#11192C] border border-slate-800 rounded-2xl p-10 text-center space-y-2">
            <Users className="w-10 h-10 text-slate-500 mx-auto" />
            <p className="text-slate-300 font-medium">
              لم يقم أي طالب بتسجيل الدخول إلى المنصة حتى الآن.
            </p>
            <p className="text-xs text-slate-400">
              عند دخول أي طالب وكتابة اسمه، سيظهر اسمه هنا مع متابعة فورية لعدد الأنشطة التي حلها والدرجات.
            </p>
          </div>
        ) : studentStats.length === 0 ? (
          <div className="bg-[#11192C] border border-slate-800 rounded-2xl p-8 text-center">
            <p className="text-slate-300 text-sm">
              لا توجد نتائج مطابقة للبحث "{searchQuery}".
            </p>
          </div>
        ) : (
          <div className="bg-[#11192C] border border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 bg-[#0F172A]">
                    <th className="py-3.5 px-5">#</th>
                    <th className="py-3.5 px-5">اسم الطالب</th>
                    <th className="py-3.5 px-5">الأنشطة المحلولة</th>
                    <th className="py-3.5 px-5">لم يحلها بعد</th>
                    <th className="py-3.5 px-5">الدرجات</th>
                    <th className="py-3.5 px-5">تاريخ آخر دخول</th>
                    <th className="py-3.5 px-5 text-left">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-sm">
                  {studentStats.map((student, idx) => {
                    const isExpanded = expandedStudentId === student.id;
                    return (
                      <React.Fragment key={student.id}>
                        <tr className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-4 px-5 font-mono-num text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-4 px-5 font-bold font-display text-white">
                            {student.name}
                          </td>
                          <td className="py-4 px-5 font-mono-num text-sky-300 font-semibold">
                            {student.solvedCount} من {activities.length}
                          </td>
                          <td className="py-4 px-5 text-xs">
                            {student.unsolvedActivities.length === 0 ? (
                              <span className="text-emerald-400 font-medium">
                                أنهى جميع الأنشطة
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedStudentId(isExpanded ? null : student.id)
                                }
                                className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-medium cursor-pointer"
                              >
                                <span className="font-mono-num">
                                  {student.unsolvedActivities.length} أنشطة متبقية
                                </span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </td>
                          <td className="py-4 px-5 text-xs">
                            {student.gradedCount > 0 ? (
                              <span className="font-mono-num text-emerald-300 font-semibold">
                                {student.earnedScore} من {student.maxGradedScore}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                            {student.pendingReviewCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-amber-300 mr-2">
                                <Clock className="w-3 h-3" />
                                <span>{student.pendingReviewCount} بانتظار التصحيح</span>
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-5 font-mono-num text-slate-400 text-xs">
                            {student.lastLoginAt}
                          </td>
                          <td className="py-4 px-5">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => onViewStudentSubmissions(student.name)}
                                disabled={student.totalSubmissions === 0}
                                className="min-h-[36px] px-3.5 py-1.5 bg-[#16213A] hover:bg-sky-500 disabled:bg-slate-800/60 text-sky-300 hover:text-slate-950 disabled:text-slate-500 border border-sky-500/30 disabled:border-slate-800 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
                              >
                                <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                                <span>عرض وتصحيح الإجابات</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => onRemoveStudent(student.name)}
                                aria-label={`إزالة ${student.name} من القائمة`}
                                title="إزالة من القائمة"
                                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#0B1120] hover:bg-red-950/70 border border-slate-800 hover:border-red-500/50 text-slate-400 hover:text-red-300 flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isExpanded && student.unsolvedActivities.length > 0 && (
                          <tr className="bg-[#0B1120]/80">
                            <td colSpan={7} className="px-5 py-3.5 text-xs text-slate-300">
                              <p className="font-semibold text-amber-300 mb-2">
                                الأنشطة التي لم يحلها الطالب ({student.name}) بعد:
                              </p>
                              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {student.unsolvedActivities.map((act) => (
                                  <li
                                    key={act.id}
                                    className="bg-[#11192C] border border-slate-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                                  >
                                    <span className="truncate font-medium text-white">
                                      {act.title}
                                    </span>
                                    <span className="text-slate-400 shrink-0">
                                      {act.subject}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
