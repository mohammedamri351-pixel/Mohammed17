import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  FileCheck2,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  Pencil,
  Award,
  Lock
} from 'lucide-react';
import { ActivityItem, ActivityQuestion, StudentSubmission, UserRole } from '../types';

interface ActivityModalProps {
  activity: ActivityItem | null;
  role: UserRole;
  studentName: string;
  existingSubmission?: StudentSubmission;
  onClose: () => void;
  onSubmitAnswers: (
    activity: ActivityItem,
    answers: Record<string, string>
  ) => Promise<void> | void;
  onOpenSubmissions: (activityId: string) => void;
  onEditActivity?: (activity: ActivityItem) => void;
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

export const ActivityModal: React.FC<ActivityModalProps> = ({
  activity,
  role,
  existingSubmission,
  onClose,
  onSubmitAnswers,
  onOpenSubmissions,
  onEditActivity
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activity) return;
    setAnswers(existingSubmission?.answers ?? {});
    setCurrentIndex(0);
    setErrorMsg(null);
    setIsSubmitting(false);
  }, [activity?.id, role]);

  // When a student submits and existingSubmission updates from undefined or gets re-graded, switch to result view
  useEffect(() => {
    if (role === 'student' && existingSubmission && !isSubmitting && Object.keys(answers).length === 0) {
      setAnswers(existingSubmission.answers ?? {});
    }
  }, [existingSubmission, role, isSubmitting, answers]);

  useEffect(() => {
    if (!activity) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activity, isSubmitting, onClose]);

  if (!activity) return null;

  const isEnglish = activity.subject === 'اللغة الإنجليزية';
  const totalQuestions = activity.questions.length;
  const activeQuestion = activity.questions[Math.min(currentIndex, totalQuestions - 1)];

  const answeredCount = activity.questions.filter((q) =>
    Boolean((answers[q.id] ?? '').trim())
  ).length;

  const handleAnswerChange = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleFinishActivity = async () => {
    if (existingSubmission) {
      setErrorMsg('تم حل هذا النشاط مسبقاً؛ لا يُسمح بإعادة المحاولة.');
      return;
    }

    const firstMissingIndex = activity.questions.findIndex(
      (q) => !(answers[q.id] ?? '').trim()
    );
    if (firstMissingIndex >= 0) {
      setCurrentIndex(firstMissingIndex);
      setErrorMsg(
        `يرجى الإجابة عن السؤال رقم ${firstMissingIndex + 1} قبل إنهاء النشاط.`
      );
      return;
    }

    const cleaned: Record<string, string> = {};
    for (const q of activity.questions) {
      cleaned[q.id] = (answers[q.id] ?? '').trim();
    }

    try {
      setIsSubmitting(true);
      setErrorMsg(null);
      await onSubmitAnswers(activity, cleaned);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر إرسال الإجابات، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const showStudentResult = role === 'student' && Boolean(existingSubmission);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] bg-[#0F172A] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-800 flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-400">
              <span className="text-sky-400 font-semibold">{activity.subject}</span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-medium">{activity.lessonTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{activity.pageNumber}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-sky-300">
                {activity.totalScore} درجة
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {activity.gradingMode === 'auto' ? 'تصحيح تلقائي' : 'تصحيح يدوي'}
              </span>
            </div>
            <h2
              id="activity-modal-title"
              className="text-xl sm:text-2xl font-bold font-display text-white"
            >
              {activity.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="إغلاق"
            className="min-h-[40px] min-w-[40px] rounded-lg bg-[#16213A] hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Activity Info Box */}
          <div className="bg-[#11192C] border border-slate-800 rounded-xl p-4 flex items-start gap-3">
            <BookOpen className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm text-slate-200 leading-relaxed">
              <p className="font-semibold text-white">
                الدرس: {activity.lessonTitle} ({activity.subject} · {activity.pageNumber})
              </p>
              {activity.description && (
                <p className="text-slate-300 text-sm">{activity.description}</p>
              )}
            </div>
          </div>

          {/* STUDENT: RESULT VIEW */}
          {showStudentResult && existingSubmission && (
            <div className="space-y-5">
              {existingSubmission.status === 'graded' ? (
                <div className="bg-[#11192C] border border-sky-500/40 rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-sky-300 font-bold text-base">
                      <Award className="w-5 h-5 text-sky-400 shrink-0" />
                      <span>
                        {existingSubmission.gradingMode === 'auto'
                          ? 'تم التصحيح التلقائي بنجاح'
                          : 'تم تصحيح النشاط واعتماد الدرجة من المعلم'}
                      </span>
                    </div>

                    <div className="text-lg sm:text-xl font-bold font-mono-num text-white">
                      النتيجة النهائية:{' '}
                      <span className="text-sky-400">{existingSubmission.totalScore}</span>{' '}
                      من {existingSubmission.maxScore}
                    </div>
                  </div>

                  {existingSubmission.teacherNote && (
                    <p className="text-sm text-slate-200 bg-[#0B1120] border border-slate-800 rounded-lg px-4 py-2.5">
                      <span className="font-semibold text-sky-300">ملاحظة المعلم: </span>
                      {existingSubmission.teacherNote}
                    </p>
                  )}
                </div>
              ) : (
                <div className="bg-[#11192C] border border-amber-500/40 rounded-xl p-5 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-amber-200 text-sm sm:text-base">
                      تم إرسال إجاباتك بنجاح — بانتظار تصحيح المعلم
                    </p>
                    <p className="text-xs sm:text-sm text-slate-300">
                      هذا النشاط يستخدم نظام التصحيح اليدوي؛ ستظهر نتيجتك ودرجتك النهائية فور قيام المعلم بمراجعة إجاباتك.
                    </p>
                  </div>
                </div>
              )}

              {/* Per-Question Review */}
              {existingSubmission.status === 'graded' ? (
                <div className="space-y-3">
                  <h3 className="text-base font-bold font-display text-white">
                    تفاصيل تصحيح الأسئلة ({activity.questions.length} أسئلة)
                  </h3>

                  {activity.questions.map((q, idx) => {
                    const ev = existingSubmission.evaluations?.[q.id];
                    const isCorrect = ev?.isCorrect === true;

                    return (
                      <div
                        key={q.id}
                        className={`bg-[#11192C] border rounded-xl p-4 space-y-2.5 ${
                          isCorrect ? 'border-emerald-500/35' : 'border-red-500/35'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <p
                            dir={isEnglish ? 'auto' : 'rtl'}
                            className="font-semibold text-white text-sm sm:text-base leading-relaxed"
                          >
                            <span className="text-sky-400 font-mono-num ml-2">
                              س{idx + 1}:
                            </span>
                            {q.prompt}
                          </p>

                          {isCorrect ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 shrink-0">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>صح</span>
                              <span className="font-mono-num">
                                ({ev?.awardedScore ?? q.points} / {q.points})
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-red-400 shrink-0">
                              <XCircle className="w-4 h-4 shrink-0" />
                              <span>خطأ</span>
                              <span className="font-mono-num">
                                ({ev?.awardedScore ?? 0} / {q.points})
                              </span>
                            </span>
                          )}
                        </div>

                        <div
                          className={`bg-[#0B1120] border rounded-lg px-3.5 py-2.5 text-sm ${
                            isCorrect
                              ? 'border-emerald-500/20 text-slate-200'
                              : 'border-red-500/25 text-red-100'
                          }`}
                        >
                          <span
                            className={`text-xs ml-1.5 ${
                              isCorrect ? 'text-slate-400' : 'text-red-300'
                            }`}
                          >
                            إجابتك:
                          </span>
                          <span dir={isEnglish ? 'auto' : 'rtl'}>
                            {resolveDisplayAnswer(q, existingSubmission.answers[q.id])}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  <h3 className="text-base font-bold font-display text-white">
                    إجاباتك المرسلة ({activity.questions.length} أسئلة)
                  </h3>

                  {activity.questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="bg-[#11192C] border border-slate-800 rounded-xl p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p
                          dir={isEnglish ? 'auto' : 'rtl'}
                          className="font-semibold text-white text-sm sm:text-base leading-relaxed"
                        >
                          <span className="text-sky-400 font-mono-num ml-2">
                            س{idx + 1}:
                          </span>
                          {q.prompt}
                        </p>

                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 shrink-0">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span className="font-mono-num">
                            {q.points} درجة · قيد المراجعة
                          </span>
                        </span>
                      </div>

                      <div className="bg-[#0B1120] border border-slate-800/90 rounded-lg px-3.5 py-2.5 text-sm text-slate-200">
                        <span className="text-xs text-slate-400 ml-1.5">إجابتك:</span>
                        <span dir={isEnglish ? 'auto' : 'rtl'}>
                          {resolveDisplayAnswer(q, existingSubmission.answers[q.id])}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div className="inline-flex items-center gap-2 text-xs text-slate-400">
                  <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>تم تسليم النشاط بنجاح · المحاولة متاحة لمرة واحدة فقط</span>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-5 py-2 text-sm font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          )}

          {/* STUDENT: STEP-BY-STEP SOLVING VIEW */}
          {role === 'student' && !showStudentResult && activeQuestion && (
            <div className="space-y-5">
              {/* Stepper Bar */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    السؤال{' '}
                    <strong className="font-mono-num text-white">{currentIndex + 1}</strong>{' '}
                    من{' '}
                    <strong className="font-mono-num text-white">{totalQuestions}</strong>
                  </span>
                  <span className="font-mono-num">
                    تمت الإجابة على {answeredCount} من {totalQuestions}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activity.questions.map((q, idx) => {
                    const isAnswered = Boolean((answers[q.id] ?? '').trim());
                    const isCurrent = idx === currentIndex;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          setCurrentIndex(idx);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={`min-h-[36px] min-w-[38px] px-2.5 rounded-lg border text-xs font-mono-num font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-sky-500 border-sky-400 text-slate-950'
                            : isAnswered
                              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 hover:border-emerald-400'
                              : 'bg-[#11192C] border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {isAnswered && !isCurrent && (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{idx + 1}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Question Card */}
              <div className="bg-[#11192C] border border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p
                    dir={isEnglish ? 'auto' : 'rtl'}
                    className="font-bold text-white text-base sm:text-lg leading-relaxed"
                  >
                    <span className="text-sky-400 font-mono-num ml-2">
                      س{currentIndex + 1}:
                    </span>
                    {activeQuestion.prompt}
                  </p>

                  <span className="text-xs font-mono-num font-semibold text-sky-300 shrink-0">
                    ({activeQuestion.points} درجة)
                  </span>
                </div>

                {activeQuestion.type === 'mcq' && Array.isArray(activeQuestion.options) ? (
                  <div className="space-y-2.5" role="radiogroup" aria-label={activeQuestion.prompt}>
                    {activeQuestion.options.map((optionText, optIdx) => {
                      const val = String(optIdx);
                      const isSelected = answers[activeQuestion.id] === val;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => handleAnswerChange(activeQuestion.id, val)}
                          dir={isEnglish ? 'auto' : 'rtl'}
                          className={`w-full min-h-[48px] px-4 py-3 rounded-xl border text-right text-sm sm:text-base transition-colors flex items-center gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-sky-500/15 border-sky-400 text-white font-semibold'
                              : 'bg-[#0B1120] border-slate-800 text-slate-200 hover:border-slate-600'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-md border text-xs font-mono-num font-bold flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-sky-500 border-sky-400 text-slate-950'
                                : 'border-slate-600 text-slate-400'
                            }`}
                          >
                            {optIdx + 1}
                          </span>
                          <span className="flex-1">{optionText}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    dir={isEnglish ? 'auto' : 'rtl'}
                    value={answers[activeQuestion.id] ?? ''}
                    onChange={(e) =>
                      handleAnswerChange(activeQuestion.id, e.target.value)
                    }
                    placeholder={
                      isEnglish
                        ? 'اكتب إجابتك هنا (Write your answer here)...'
                        : 'اكتب إجابتك هنا...'
                    }
                    className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-3 text-sm sm:text-base text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 resize-y"
                  />
                )}
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 bg-red-950/70 border border-red-500/50 text-red-200 rounded-xl px-4 py-3 text-sm"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Stepper Footer Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentIndex === 0 || isSubmitting}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="min-h-[42px] px-4 py-2 bg-[#16213A] hover:bg-slate-800 disabled:opacity-45 border border-slate-700 text-slate-200 text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>السابق</span>
                  </button>

                  {currentIndex < totalQuestions - 1 && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() =>
                        setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1))
                      }
                      className="min-h-[42px] px-4 py-2 bg-[#16213A] hover:bg-slate-800 border border-sky-500/40 text-sky-300 text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>التالي</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleFinishActivity}
                    className="min-h-[42px] px-5 py-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-bold text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{isSubmitting ? 'جاري التسليم...' : 'إنهاء النشاط'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TEACHER PREVIEW MODE */}
          {role === 'teacher' && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold font-display text-white">
                أسئلة النشاط ({activity.questions.length}) · المجموع{' '}
                <span className="font-mono-num text-sky-400">{activity.totalScore} درجة</span>
              </h3>

              {activity.questions.map((question, idx) => (
                <div
                  key={question.id}
                  className="bg-[#11192C] border border-slate-800 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      dir={isEnglish ? 'auto' : 'rtl'}
                      className="font-semibold text-white text-sm sm:text-base leading-relaxed"
                    >
                      <span className="text-sky-400 font-mono-num ml-2">س{idx + 1}:</span>
                      {question.prompt}
                    </p>
                    <span className="text-xs font-mono-num text-sky-300 shrink-0">
                      {question.points} درجة ·{' '}
                      {question.type === 'mcq' ? 'اختيار من متعدد' : 'كتابة إجابة'}
                    </span>
                  </div>

                  {question.type === 'mcq' && Array.isArray(question.options) ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {question.options.map((opt, optIdx) => {
                        const isCorrect = question.correctOptionIndex === optIdx;
                        return (
                          <div
                            key={optIdx}
                            dir={isEnglish ? 'auto' : 'rtl'}
                            className={`px-3 py-2 rounded-lg border text-xs sm:text-sm flex items-center gap-2 ${
                              isCorrect
                                ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-300 font-semibold'
                                : 'bg-[#0B1120] border-slate-800 text-slate-300'
                            }`}
                          >
                            {isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                            <span>{opt}</span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-300 bg-[#0B1120] border border-slate-800/80 rounded-lg px-3 py-2">
                      <span className="text-slate-400">الإجابة النموذجية: </span>
                      <span dir={isEnglish ? 'auto' : 'rtl'}>
                        {question.correctAnswer || 'تصحيح يدوي حسب تقدير المعلم'}
                      </span>
                    </p>
                  )}
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSubmissions(activity.id);
                    }}
                    className="min-h-[42px] px-5 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    <FileCheck2 className="w-4 h-4 shrink-0" />
                    <span>إجابات وتصحيح الطلاب</span>
                  </button>

                  {onEditActivity && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditActivity(activity);
                      }}
                      className="min-h-[42px] px-4 py-2 bg-[#16213A] hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm rounded-xl transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4 shrink-0" />
                      <span>تعديل النشاط</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
