import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  Send,
  Trash2,
  CheckCheck,
  AlertCircle,
  Calendar,
  Video,
  ExternalLink,
  Award,
  XCircle,
  CheckCircle2,
  BookOpen
} from 'lucide-react';
import { MessageSubject, SUBJECTS, TeacherMessage, UserRole } from '../types';
import { sanitizeMeetUrl } from './CalendarSection';

interface MessagesSectionProps {
  messages: TeacherMessage[];
  role: UserRole;
  readMessageIds: string[];
  onAddMessage: (msg: TeacherMessage) => Promise<void> | void;
  onDeleteMessage: (id: string) => Promise<void> | void;
  onMarkAllRead: () => Promise<void> | void;
  onMarkOneRead: (id: string) => Promise<void> | void;
  onOpenActivityById?: (activityId: string) => void;
}

const MESSAGE_SUBJECTS: MessageSubject[] = ['عام', ...SUBJECTS];

export const MessagesSection: React.FC<MessagesSectionProps> = ({
  messages,
  role,
  readMessageIds,
  onAddMessage,
  onDeleteMessage,
  onMarkAllRead,
  onMarkOneRead,
  onOpenActivityById
}) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [subject, setSubject] = useState<MessageSubject>('عام');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const unreadCount =
    role === 'student'
      ? messages.filter((m) => !readMessageIds.includes(m.id)).length
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setErrorMsg('يرجى كتابة عنوان الرسالة ومحتوى التنبيه قبل الإرسال.');
      return;
    }

    const newMsg: TeacherMessage = {
      id: `msg-${Date.now()}`,
      title: title.trim(),
      body: body.trim(),
      subject,
      date: date || new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString()
    };

    try {
      await onAddMessage(newMsg);
      setTitle('');
      setBody('');
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر نشر الرسالة، يرجى المحاولة مرة أخرى.'
      );
    }
  };

  return (
    <section id="messages" className="py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white mb-2">
              الرسائل والتنبيهات
            </h1>
            <p className="text-sm sm:text-base text-slate-400">
              {role === 'teacher'
                ? 'أرسل رسائل وتنبيهات للطلبة حول الحصص المباشرة والواجبات والمواعيد المهمة.'
                : 'لوحة الإعلانات والتنبيهات وإشعارات الحصص المباشرة المرسلة من المعلم.'}
            </p>
          </div>

          {role === 'student' && unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="min-h-[42px] px-4 py-2 bg-[#11192C] hover:bg-slate-800 border border-sky-500/40 text-sky-300 text-xs sm:text-sm font-semibold rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 shrink-0" />
              <span>تحديد الكل كمقروء ({unreadCount})</span>
            </button>
          )}
        </div>

        {/* Student New Messages Alert Banner */}
        {role === 'student' && unreadCount > 0 && (
          <div className="bg-sky-950/50 border border-sky-500/40 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <BellRing className="w-5 h-5 text-sky-400 shrink-0" />
              <p className="text-sm sm:text-base font-semibold text-sky-100">
                لديك <span className="font-mono-num text-sky-300">{unreadCount}</span> رسالة أو تنبيه جديد من المعلم لم تقرأه بعد.
              </p>
            </div>
          </div>
        )}

        <div className={`grid grid-cols-1 ${role === 'teacher' ? 'lg:grid-cols-12' : ''} gap-8 items-start`}>
          {/* Teacher Composer */}
          {role === 'teacher' && (
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-5 bg-[#11192C] border border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2 text-white font-bold font-display text-lg">
                <Bell className="w-5 h-5 text-sky-400 shrink-0" />
                <h2>إرسال رسالة أو تنبيه جديد</h2>
              </div>

              <div>
                <label htmlFor="msg-title" className="block text-sm font-medium text-slate-300 mb-1.5">
                  عنوان التنبيه
                </label>
                <input
                  id="msg-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="مثال: تذكير بموعد تسليم النشاط"
                  className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="msg-subject" className="block text-sm font-medium text-slate-300 mb-1.5">
                    المادة
                  </label>
                  <select
                    id="msg-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value as MessageSubject)}
                    className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
                  >
                    {MESSAGE_SUBJECTS.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="msg-date" className="block text-sm font-medium text-slate-300 mb-1.5">
                    التاريخ
                  </label>
                  <input
                    id="msg-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono-num focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="msg-body" className="block text-sm font-medium text-slate-300 mb-1.5">
                  نص الرسالة
                </label>
                <textarea
                  id="msg-body"
                  rows={4}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="اكتب تفاصيل الرسالة أو التنبيه للطلاب..."
                  className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 resize-y"
                />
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

              <button
                type="submit"
                className="w-full min-h-[44px] px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4 shrink-0" />
                <span>نشر الرسالة للطلاب</span>
              </button>
            </form>
          )}

          {/* Messages Board */}
          <div className={`${role === 'teacher' ? 'lg:col-span-7' : ''} space-y-4`}>
            {messages.length === 0 ? (
              <div className="bg-[#11192C] border border-slate-800 rounded-2xl p-10 text-center space-y-2">
                <Bell className="w-10 h-10 text-slate-500 mx-auto" />
                <p className="text-slate-300 font-medium">لا توجد رسائل أو تنبيهات حالياً.</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isUnread = role === 'student' && !readMessageIds.includes(msg.id);

                return (
                  <article
                    key={msg.id}
                    className={`bg-[#11192C] border rounded-2xl p-5 sm:p-6 space-y-3 transition-colors ${
                      isUnread ? 'border-sky-500/60' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="text-sky-400 font-semibold">{msg.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono-num">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          {msg.date}
                        </span>
                        {isUnread && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-sky-300 font-semibold">
                              <BellRing className="w-3.5 h-3.5" />
                              <span>رسالة جديدة</span>
                            </span>
                          </>
                        )}
                      </div>

                      {role === 'teacher' && (
                        <button
                          type="button"
                          onClick={() => onDeleteMessage(msg.id)}
                          aria-label={`حذف رسالة ${msg.title}`}
                          className="text-slate-400 hover:text-red-300 p-1.5 rounded-lg hover:bg-red-950/60 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}

                      {isUnread && (
                        <button
                          type="button"
                          onClick={() => onMarkOneRead(msg.id)}
                          className="text-xs font-medium text-sky-400 hover:text-sky-300 underline underline-offset-4 cursor-pointer"
                        >
                          تحديد كمقروءة
                        </button>
                      )}
                    </div>

                    <h3 className="text-lg font-bold font-display text-white">
                      {msg.title}
                    </h3>

                    {msg.gradeSummary ? (
                      (() => {
                        const results =
                          msg.gradeSummary.questionResults &&
                          msg.gradeSummary.questionResults.length > 0
                            ? msg.gradeSummary.questionResults
                            : msg.gradeSummary.mistakes.map((m) => ({
                                ...m,
                                isCorrect: false
                              }));

                        return (
                          <div className="space-y-3">
                            <div className="bg-[#0B1120] border border-sky-500/35 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2 text-sm font-semibold text-sky-300">
                                <Award className="w-4 h-4 text-sky-400 shrink-0" />
                                <span>
                                  {msg.gradeSummary.gradingMode === 'auto'
                                    ? 'تصحيح تلقائي'
                                    : 'تصحيح يدوي بواسطة المعلم'}
                                </span>
                              </div>

                              <div className="text-base sm:text-lg font-bold font-mono-num text-white">
                                الدرجة:{' '}
                                <span className="text-sky-400">
                                  {msg.gradeSummary.totalScore}
                                </span>{' '}
                                من {msg.gradeSummary.maxScore}
                              </div>
                            </div>

                            {results.length === 0 ? (
                              <div className="bg-emerald-950/35 border border-emerald-500/40 rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm font-semibold text-emerald-200">
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                                <span>ممتاز! جميع إجاباتك صحيحة.</span>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <p className="text-xs sm:text-sm font-bold text-slate-200">
                                  نتائج الأسئلة ({results.length}):
                                </p>

                                <div className="space-y-2">
                                  {results.map((item) => (
                                    <div
                                      key={`${msg.id}-${item.questionId}`}
                                      className={`bg-[#0B1120] border rounded-xl p-3.5 space-y-1.5 ${
                                        item.isCorrect
                                          ? 'border-emerald-500/35'
                                          : 'border-red-500/35'
                                      }`}
                                    >
                                      <div className="flex flex-wrap items-start justify-between gap-2">
                                        <p
                                          dir={
                                            msg.subject === 'اللغة الإنجليزية'
                                              ? 'auto'
                                              : 'rtl'
                                          }
                                          className="text-sm font-semibold text-white"
                                        >
                                          <span className="text-sky-400 font-mono-num ml-1.5">
                                            س{item.questionNumber}:
                                          </span>
                                          {item.prompt}
                                        </p>

                                        <span
                                          className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                                            item.isCorrect
                                              ? 'text-emerald-400'
                                              : 'text-red-400'
                                          }`}
                                        >
                                          {item.isCorrect ? (
                                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                                          ) : (
                                            <XCircle className="w-4 h-4 shrink-0" />
                                          )}
                                          <span>{item.isCorrect ? 'صح' : 'خطأ'}</span>
                                          {item.maxPoints > 0 && (
                                            <span className="font-mono-num">
                                              ({item.earnedScore} / {item.maxPoints})
                                            </span>
                                          )}
                                        </span>
                                      </div>

                                      <p
                                        className={`text-xs sm:text-sm ${
                                          item.isCorrect ? 'text-slate-300' : 'text-red-200'
                                        }`}
                                      >
                                        <span
                                          className={`ml-1 ${
                                            item.isCorrect ? 'text-slate-400' : 'text-red-300'
                                          }`}
                                        >
                                          إجابتك:
                                        </span>
                                        <span
                                          dir={
                                            msg.subject === 'اللغة الإنجليزية'
                                              ? 'auto'
                                              : 'rtl'
                                          }
                                        >
                                          {item.studentAnswer}
                                        </span>
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {msg.gradeSummary.teacherNote && (
                              <p className="text-xs sm:text-sm text-slate-200 bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-2.5">
                                <span className="font-semibold text-sky-300">ملاحظة المعلم: </span>
                                {msg.gradeSummary.teacherNote}
                              </p>
                            )}

                            {onOpenActivityById && (
                              <div className="pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenActivityById(msg.gradeSummary!.activityId)
                                  }
                                  className="min-h-[38px] px-4 py-1.5 bg-[#16213A] hover:bg-sky-500 text-sky-300 hover:text-slate-950 font-semibold text-xs sm:text-sm rounded-xl border border-sky-500/35 transition-colors inline-flex items-center gap-2 cursor-pointer"
                                >
                                  <BookOpen className="w-4 h-4 shrink-0" />
                                  <span>عرض النتيجة</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <p className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-wrap">
                        {msg.body}
                      </p>
                    )}

                    {msg.meetUrl && (
                      <div className="pt-2">
                        <a
                          href={sanitizeMeetUrl(msg.meetUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[42px] px-5 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                        >
                          <Video className="w-4 h-4 shrink-0" />
                          <span>الدخول إلى الحصة</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
