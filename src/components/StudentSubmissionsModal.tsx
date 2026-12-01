import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  FileCheck2,
  User,
  CheckCircle2,
  XCircle,
  Clock,
  Save,
  UserX,
  AlertCircle
} from 'lucide-react';
import {
  ActivityItem,
  ActivityQuestion,
  QuestionEvaluation,
  StudentRecord,
  StudentSubmission
} from '../types';

interface StudentSubmissionsModalProps {
  isOpen: boolean;
  activities: ActivityItem[];
  submissions: StudentSubmission[];
  students: StudentRecord[];
  initialActivityFilter?: string;
  initialStudentFilter?: string;
  onGradeSubmission: (
    submissionId: string,
    evaluations: Record<string, QuestionEvaluation>,
    teacherNote?: string
  ) => Promise<void> | void;
  onClose: () => void;
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function resolveDisplayAnswer(question: ActivityQuestion, rawAnswer?: string): string {
  if (!rawAnswer) return 'لم تتم الإجابة';
  if (question.type === 'mcq' && Array.isArray(question.options)) {
    const idx = Number(rawAnswer);
    if (Number.isInteger(idx) && idx >= 0 && idx < question.options.length) {
      return question.options[idx];
    }
  }
  return rawAnswer;
}

interface SubmissionGradingCardProps {
  submission: StudentSubmission;
  relatedActivity?: ActivityItem;
  onGradeSubmission: (
    submissionId: string,
    evaluations: Record<string, QuestionEvaluation>,
    teacherNote?: string
  ) => Promise<void> | void;
}

const SubmissionGradingCard: React.FC<SubmissionGradingCardProps> = ({
  submission,
  relatedActivity,
  onGradeSubmission
}) => {
  const [draftEvaluations, setDraftEvaluations] = useState<
    Record<string, QuestionEvaluation>
  >({});
  const [teacherNote, setTeacherNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const initialEvals: Record<string, QuestionEvaluation> = {};
    if (relatedActivity) {
      for (const q of relatedActivity.questions) {
        const existing = submission.evaluations?.[q.id];
        initialEvals[q.id] = existing
          ? { ...existing }
          : { isCorrect: null, awardedScore: 0 };
      }
    } else {
      for (const [qId, ev] of Object.entries(submission.evaluations ?? {})) {
        initialEvals[qId] = { ...ev };
      }
    }
    setDraftEvaluations(initialEvals);
    setTeacherNote(submission.teacherNote ?? '');
    setSavedNotice(false);
    setErrorMsg(null);
  }, [submission.id, submission.gradedAt, submission.totalScore, relatedActivity]);

  const draftTotal = useMemo(() => {
    const sum = Object.values(draftEvaluations).reduce(
      (acc, ev) => acc + (Number.isFinite(ev.awardedScore) ? ev.awardedScore : 0),
      0
    );
    return Math.round(sum * 10) / 10;
  }, [draftEvaluations]);

  const handleMarkQuestion = (
    questionId: string,
    maxPoints: number,
    isCorrect: boolean
  ) => {
    setDraftEvaluations((prev) => ({
      ...prev,
      [questionId]: {
        isCorrect,
        awardedScore: isCorrect ? maxPoints : 0
      }
    }));
    setSavedNotice(false);
    setErrorMsg(null);
  };

  const handleScoreChange = (
    questionId: string,
    maxPoints: number,
    rawValue: string
  ) => {
    const parsed = Number(rawValue);
    const clamped = Number.isFinite(parsed)
      ? Math.max(0, Math.min(Math.round(parsed * 10) / 10, maxPoints))
      : 0;
    setDraftEvaluations((prev) => {
      const current = prev[questionId];
      return {
        ...prev,
        [questionId]: {
          isCorrect:
            current?.isCorrect === null || current?.isCorrect === undefined
              ? clamped > 0
              : current.isCorrect,
          awardedScore: clamped
        }
      };
    });
    setSavedNotice(false);
    setErrorMsg(null);
  };

  const handleSaveGrade = async () => {
    const payload: Record<string, QuestionEvaluation> = {};
    if (relatedActivity) {
      for (const q of relatedActivity.questions) {
        const ev = draftEvaluations[q.id];
        if (!ev || ev.isCorrect === null) {
          setErrorMsg(
            `يرجى تحديد تقييم (صحيح أو خطأ) لجميع الأسئلة قبل اعتماد النتيجة.`
          );
          return;
        }
        payload[q.id] = ev;
      }
    } else {
      for (const [qId, ev] of Object.entries(draftEvaluations)) {
        payload[qId] = {
          isCorrect: Boolean(ev.isCorrect),
          awardedScore: ev.awardedScore
        };
      }
    }

    try {
      setIsSaving(true);
      setErrorMsg(null);
      await onGradeSubmission(submission.id, payload, teacherNote.trim());
      setSavedNotice(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر حفظ التصحيح، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const isEnglish = submission.subject === 'اللغة الإنجليزية';

  return (
    <article className="bg-[#11192C] border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2.5">
          <User className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="font-bold font-display text-white text-base">
            {submission.studentName}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          {submission.status === 'graded' ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono-num">
                تم التصحيح: {submission.totalScore} من {submission.maxScore}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>بانتظار التصحيح اليدوي</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="text-sky-400 font-medium">{submission.subject}</span>
          <span aria-hidden="true">·</span>
          <span>{submission.pageNumber}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">{submission.submittedAt}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-200">
          {submission.activityTitle}
          {submission.lessonTitle && (
            <span className="text-xs text-slate-400 font-normal mr-2">
              ({submission.lessonTitle})
            </span>
          )}
        </p>
        <span className="text-xs text-slate-400">
          {submission.gradingMode === 'auto' ? 'تصحيح تلقائي' : 'تصحيح يدوي'}
        </span>
      </div>

      <div className="space-y-3">
        {relatedActivity ? (
          relatedActivity.questions.map((q, idx) => {
            const ev = draftEvaluations[q.id] ?? {
              isCorrect: null,
              awardedScore: 0
            };
            const expectedText =
              q.type === 'mcq' &&
              Array.isArray(q.options) &&
              typeof q.correctOptionIndex === 'number'
                ? q.options[q.correctOptionIndex]
                : q.correctAnswer;

            return (
              <div
                key={q.id}
                className="bg-[#0B1120] border border-slate-800/90 rounded-lg p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p
                    className="text-xs sm:text-sm font-semibold text-slate-200"
                    dir={isEnglish ? 'auto' : 'rtl'}
                  >
                    <span className="text-sky-400 font-mono-num ml-1.5">
                      س{idx + 1}:
                    </span>
                    {q.prompt}
                  </p>
                  <span className="text-xs font-mono-num text-slate-400 shrink-0">
                    ({q.points} درجة)
                  </span>
                </div>

                <div className="bg-[#11192C] border border-slate-800 rounded-lg px-3.5 py-2.5 space-y-1">
                  <p className="text-xs text-slate-400">إجابة الطالب:</p>
                  <p
                    className="text-sm text-white leading-relaxed whitespace-pre-wrap"
                    dir={isEnglish ? 'auto' : 'rtl'}
                  >
                    {resolveDisplayAnswer(q, submission.answers[q.id])}
                  </p>
                </div>

                {expectedText && (
                  <p className="text-xs text-slate-400" dir={isEnglish ? 'auto' : 'rtl'}>
                    الإجابة الصحيحة المحددة:{' '}
                    <span className="text-emerald-300 font-medium">{expectedText}</span>
                  </p>
                )}

                {/* Grading Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/70">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleMarkQuestion(q.id, q.points, true)}
                      aria-pressed={ev.isCorrect === true}
                      className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        ev.isCorrect === true
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-[#11192C] border-slate-700 text-slate-300 hover:border-emerald-500/50'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>صحيح</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMarkQuestion(q.id, q.points, false)}
                      aria-pressed={ev.isCorrect === false}
                      className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        ev.isCorrect === false
                          ? 'bg-red-500/20 border-red-400 text-red-300'
                          : 'bg-[#11192C] border-slate-700 text-slate-300 hover:border-red-500/50'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>خطأ</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`grade-score-${submission.id}-${q.id}`}
                      className="text-xs text-slate-300"
                    >
                      الدرجة الممنوحة:
                    </label>
                    <input
                      id={`grade-score-${submission.id}-${q.id}`}
                      type="number"
                      min="0"
                      max={q.points}
                      step="0.5"
                      value={ev.awardedScore}
                      onChange={(e) =>
                        handleScoreChange(q.id, q.points, e.target.value)
                      }
                      className="w-20 bg-[#11192C] border border-slate-700 focus:border-sky-400 rounded-lg px-2 py-1 text-xs font-mono-num text-white text-center focus:outline-none"
                    />
                    <span className="text-xs font-mono-num text-slate-400">
                      / {q.points}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          Object.entries(submission.answers).map(([qId, ans], idx) => (
            <div
              key={qId}
              className="bg-[#0B1120] border border-slate-800/90 rounded-lg p-3.5 space-y-1"
            >
              <p className="text-xs text-slate-400">السؤال {idx + 1}</p>
              <p className="text-sm text-slate-100 whitespace-pre-wrap">{ans}</p>
            </div>
          ))
        )}
      </div>

      {/* Note + Save Grade Bar */}
      <div className="pt-3 border-t border-slate-800/80 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="text"
            value={teacherNote}
            onChange={(e) => {
              setTeacherNote(e.target.value);
              setSavedNotice(false);
            }}
            placeholder="ملاحظة المعلم للطالب (اختياري)..."
            className="flex-1 bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <span className="text-xs sm:text-sm font-mono-num text-slate-200">
              المجموع:{' '}
              <strong className="text-sky-400">
                {draftTotal} / {submission.maxScore}
              </strong>
            </span>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveGrade}
              className="min-h-[38px] px-4 py-1.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-bold text-xs sm:text-sm rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{isSaving ? 'جاري الحفظ...' : 'اعتماد وحفظ الدرجة'}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center gap-2 bg-red-950/70 border border-red-500/50 text-red-200 rounded-lg px-3 py-2 text-xs"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {savedNotice && (
          <div className="flex items-center gap-2 bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 rounded-lg px-3 py-2 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>تم حفظ واعتماد النتيجة للطالب بنجاح.</span>
          </div>
        )}
      </div>
    </article>
  );
};

export const StudentSubmissionsModal: React.FC<StudentSubmissionsModalProps> = ({
  isOpen,
  activities,
  submissions,
  students,
  initialActivityFilter,
  initialStudentFilter,
  onGradeSubmission,
  onClose
}) => {
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'submissions' | 'unsolved'>('submissions');

  useEffect(() => {
    if (!isOpen) return;
    setActivityFilter(initialActivityFilter || 'all');
    setStudentFilter(initialStudentFilter || 'all');
    setActiveTab('submissions');
  }, [isOpen, initialActivityFilter, initialStudentFilter]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const studentNames = useMemo(() => {
    const names = new Set<string>();
    for (const s of students) names.add(s.name);
    for (const sub of submissions) names.add(sub.studentName);
    return Array.from(names);
  }, [students, submissions]);

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      const matchActivity =
        activityFilter === 'all' || s.activityId === activityFilter;
      const matchStudent =
        studentFilter === 'all' ||
        normalizeName(s.studentName) === normalizeName(studentFilter);
      return matchActivity && matchStudent;
    });
  }, [submissions, activityFilter, studentFilter]);

  // Compute unsolved students per filtered activity
  const unsolvedByActivity = useMemo(() => {
    const targetActivities =
      activityFilter === 'all'
        ? activities
        : activities.filter((a) => a.id === activityFilter);

    const targetStudents =
      studentFilter === 'all'
        ? students
        : students.filter(
            (st) => normalizeName(st.name) === normalizeName(studentFilter)
          );

    return targetActivities
      .map((act) => {
        const solvedKeys = new Set(
          submissions
            .filter((s) => s.activityId === act.id)
            .map((s) => normalizeName(s.studentName))
        );
        const missingStudents = targetStudents.filter(
          (st) => !solvedKeys.has(normalizeName(st.name))
        );
        return {
          activity: act,
          missingStudents
        };
      })
      .filter((entry) => entry.missingStudents.length > 0);
  }, [activities, students, submissions, activityFilter, studentFilter]);

  const unsolvedTotalRows = useMemo(() => {
    return unsolvedByActivity.reduce(
      (acc, entry) => acc + entry.missingStudents.length,
      0
    );
  }, [unsolvedByActivity]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submissions-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-[#0F172A] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <FileCheck2 className="w-5 h-5 text-sky-400 shrink-0" />
            <div>
              <h2 id="submissions-modal-title" className="text-xl font-bold font-display text-white">
                متابعة وتصحيح إجابات الطلاب
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                عرض وتصحيح الإجابات المرسلة، ومعرفة الطلاب الذين لم يحلوا الأنشطة بعد
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-h-[40px] min-w-[40px] rounded-lg bg-[#16213A] hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter & Tabs Bar */}
        <div className="px-6 py-3.5 border-b border-slate-800 bg-[#11192C] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="submission-activity-filter" className="text-xs font-medium text-slate-300 whitespace-nowrap">
                النشاط:
              </label>
              <select
                id="submission-activity-filter"
                value={activityFilter}
                onChange={(e) => setActivityFilter(e.target.value)}
                className="flex-1 bg-[#0B1120] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
              >
                <option value="all">جميع الأنشطة ({submissions.length})</option>
                {activities.map((act) => (
                  <option key={act.id} value={act.id}>
                    {act.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="submission-student-filter" className="text-xs font-medium text-slate-300 whitespace-nowrap">
                الطالب:
              </label>
              <select
                id="submission-student-filter"
                value={studentFilter}
                onChange={(e) => setStudentFilter(e.target.value)}
                className="flex-1 bg-[#0B1120] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
              >
                <option value="all">جميع الطلاب ({studentNames.length})</option>
                {studentNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('submissions')}
              className={`min-h-[36px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'submissions'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-[#0B1120] text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>الإجابات المرسلة ({filteredSubmissions.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('unsolved')}
              className={`min-h-[36px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                activeTab === 'unsolved'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-[#0B1120] text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              <UserX className="w-4 h-4 shrink-0" />
              <span>لم يحلوا النشاط بعد ({unsolvedTotalRows})</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {activeTab === 'submissions' ? (
            filteredSubmissions.length === 0 ? (
              <div className="bg-[#11192C] border border-slate-800 rounded-xl p-10 text-center space-y-2">
                <FileCheck2 className="w-10 h-10 text-slate-500 mx-auto" />
                <p className="text-slate-300 font-medium">لا توجد إجابات مطابقة للعرض حالياً.</p>
                <p className="text-xs text-slate-400">
                  عند قيام أي طالب بفتح النشاط وحله وإنهائه ستظهر إجاباته هنا للتصحيح والمتابعة.
                </p>
              </div>
            ) : (
              filteredSubmissions.map((sub) => (
                <SubmissionGradingCard
                  key={sub.id}
                  submission={sub}
                  relatedActivity={activities.find((a) => a.id === sub.activityId)}
                  onGradeSubmission={onGradeSubmission}
                />
              ))
            )
          ) : students.length === 0 ? (
            <div className="bg-[#11192C] border border-slate-800 rounded-xl p-10 text-center space-y-2">
              <UserX className="w-10 h-10 text-slate-500 mx-auto" />
              <p className="text-slate-300 font-medium">لا يوجد طلاب مسجلون بعد.</p>
            </div>
          ) : unsolvedByActivity.length === 0 ? (
            <div className="bg-[#11192C] border border-emerald-500/30 rounded-xl p-10 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <p className="text-emerald-200 font-semibold">
                أنهى جميع الطلاب المسجلين الأنشطة المحددة بنجاح.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {unsolvedByActivity.map(({ activity, missingStudents }) => (
                <div
                  key={activity.id}
                  className="bg-[#11192C] border border-slate-800 rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold font-display text-white">
                        {activity.title}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {activity.subject} · {activity.lessonTitle}
                      </p>
                    </div>
                    <span className="text-xs font-mono-num font-semibold text-amber-300">
                      {missingStudents.length} طالب لم يحل هذا النشاط
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {missingStudents.map((st) => (
                      <div
                        key={st.id}
                        className="bg-[#0B1120] border border-slate-800 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2 text-sm"
                      >
                        <div className="flex items-center gap-2 text-slate-200 font-medium">
                          <User className="w-4 h-4 text-slate-400 shrink-0" />
                          <span>{st.name}</span>
                        </div>
                        <span className="text-xs text-slate-400 font-mono-num">
                          آخر دخول: {st.lastLoginAt}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
