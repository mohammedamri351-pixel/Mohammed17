import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Video,
  BellRing,
  Clock,
  ExternalLink,
  X,
  Trash2,
  AlertCircle,
  Plus,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { MeetSession, MessageSubject, SUBJECTS, UserRole } from '../types';
import { SaveMeetPayload } from '../api/platformApi';
import {
  createRealGoogleMeetAndCalendarEvent,
  GoogleWorkspaceAccount
} from '../services/googleWorkspace';
import { GoogleSignInButton } from './GoogleSignInButton';
import { formatTime24ToArabic } from './ScheduleSection';

interface CalendarSectionProps {
  meets: MeetSession[];
  role: UserRole;
  googleAccount: GoogleWorkspaceAccount | null;
  onConnectGoogle: () => Promise<void>;
  onSaveMeet: (payload: SaveMeetPayload) => Promise<void>;
  onDeleteMeet: (meet: MeetSession, removeFromGoogleCalendar: boolean) => Promise<void>;
}

const ARABIC_MONTH_NAMES = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر'
];

const WEEKDAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const SESSION_SUBJECTS: MessageSubject[] = [...SUBJECTS, 'عام'];

export function sanitizeMeetUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'https://meet.google.com';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export const CalendarSection: React.FC<CalendarSectionProps> = ({
  meets,
  role,
  googleAccount,
  onConnectGoogle,
  onSaveMeet,
  onDeleteMeet
}) => {
  const initialDate = useMemo(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }, []);

  const [selectedYear, setSelectedYear] = useState<number>(initialDate.year);
  const [selectedMonth, setSelectedMonth] = useState<number>(initialDate.month);

  const [activeDateKey, setActiveDateKey] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [meetTitle, setMeetTitle] = useState('');
  const [meetSubject, setMeetSubject] = useState<MessageSubject>('اللغة العربية');
  const [startTime, setStartTime] = useState('10:00');
  const [linkMode, setLinkMode] = useState<'auto_google' | 'manual_url'>('auto_google');
  const [meetUrl, setMeetUrl] = useState('');
  const [notifyStudents, setNotifyStudents] = useState(true);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MeetSession | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isGoogleConnected = Boolean(googleAccount?.hasAccessToken);

  const daysInMonth = useMemo(() => {
    return new Date(selectedYear, selectedMonth, 0).getDate();
  }, [selectedYear, selectedMonth]);

  const firstDayOffset = useMemo(() => {
    return new Date(selectedYear, selectedMonth - 1, 1).getDay();
  }, [selectedYear, selectedMonth]);

  const meetsByDate = useMemo(() => {
    const map: Record<string, MeetSession[]> = {};
    for (const m of meets) {
      if (!map[m.dateKey]) map[m.dateKey] = [];
      map[m.dateKey].push(m);
    }
    return map;
  }, [meets]);

  const formatDateKey = (day: number) => {
    const mm = String(selectedMonth).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${selectedYear}-${mm}-${dd}`;
  };

  const todayKey = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const resetDayForm = () => {
    setEditingId(null);
    setMeetTitle('');
    setMeetSubject('اللغة العربية');
    setStartTime('10:00');
    setMeetUrl('');
    setLinkMode(isGoogleConnected ? 'auto_google' : 'manual_url');
    setNotifyStudents(true);
    setFormError(null);
  };

  const handleDayClick = (day: number) => {
    const key = formatDateKey(day);
    setActiveDateKey(key);
    resetDayForm();
  };

  const handlePrevMonth = () => {
    setActiveDateKey(null);
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setActiveDateKey(null);
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsConnectingGoogle(true);
      setFormError(null);
      await onConnectGoogle();
      setLinkMode('auto_google');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'تعذر الاتصال بحساب Google.'
      );
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleTeacherSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDateKey) return;

    const trimmedTitle = meetTitle.trim();
    if (!trimmedTitle) {
      setFormError('يرجى إدخال اسم الحصة.');
      return;
    }

    const displayTime = formatTime24ToArabic(startTime);

    try {
      setIsSaving(true);
      setFormError(null);

      let finalMeetUrl = '';
      let googleEventId: string | undefined;

      if (linkMode === 'auto_google') {
        if (!isGoogleConnected) {
          setFormError(
            'يرجى تسجيل الدخول بحساب Google أولاً لإنشاء رابط Google Meet تلقائياً.'
          );
          return;
        }
        const created = await createRealGoogleMeetAndCalendarEvent({
          title: trimmedTitle,
          subject: meetSubject,
          dateKey: activeDateKey,
          startTime24: startTime
        });
        finalMeetUrl = created.meetUrl;
        googleEventId = created.googleEventId;
      } else {
        const cleaned = meetUrl.trim();
        if (!cleaned || !/^https?:\/\/.+/i.test(cleaned)) {
          setFormError('يرجى إدخال رابط Google Meet صحيح يبدأ بـ https://');
          return;
        }
        finalMeetUrl = cleaned;
      }

      const subjectLabel = meetSubject === 'عام' ? 'المنصة' : meetSubject;
      const datePhrase = activeDateKey === todayKey ? 'اليوم' : `يوم ${activeDateKey}`;
      const notificationBody = `تم إنشاء حصة جديدة في ${subjectLabel} (${trimmedTitle}). موعد الحصة ${datePhrase} الساعة ${displayTime}. اضغط على زر الدخول إلى الحصة للانضمام.`;

      await onSaveMeet({
        ...(editingId ? { id: editingId } : {}),
        dateKey: activeDateKey,
        title: trimmedTitle,
        subject: meetSubject,
        time: displayTime,
        startTime,
        meetUrl: finalMeetUrl,
        alertText: `موعد حصة ${subjectLabel} الساعة ${displayTime}`,
        ...(googleEventId ? { googleEventId } : {}),
        notifyStudents,
        notificationBody
      });

      resetDayForm();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'تعذر حفظ الحصة، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      setIsDeleting(true);
      await onDeleteMeet(
        pendingDelete,
        Boolean(pendingDelete.googleEventId && isGoogleConnected)
      );
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const activeDaySessions = activeDateKey ? meetsByDate[activeDateKey] ?? [] : [];

  const formatArabicDisplayDate = (dateKey: string) => {
    const [y, m, d] = dateKey.split('-');
    return `${Number(d)} / ${Number(m)} / ${y}`;
  };

  return (
    <section id="calendar" className="py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Header & Month Navigation */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white mb-2">
              التقويم والمواعيد الدراسية
            </h1>
            <p className="text-sm sm:text-base text-slate-400">
              {role === 'teacher'
                ? 'تقويم مرتبط مباشرة بجدول الحصص؛ اضغط على أي يوم لاستعراض الحصص المجدولة أو إضافة حصة Google Meet جديدة.'
                : 'الأيام المميزة باللون الأزرق السماوي تحتوي على حصص مباشرة مجدولة؛ اضغط على اليوم لعرض التفاصيل والدخول إلى الحصة.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="الشهر السابق"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#11192C] border border-slate-700 hover:border-sky-400 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <select
              aria-label="اختر الشهر"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(Number(e.target.value));
                setActiveDateKey(null);
              }}
              className="bg-[#11192C] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-2 text-sm text-white font-medium focus:outline-none"
            >
              {ARABIC_MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  شهر {idx + 1} ({name})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="الشهر التالي"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#11192C] border border-slate-700 hover:border-sky-400 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Calendar Card */}
        <div className="bg-[#11192C] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
            <div className="flex items-center gap-2 text-white font-bold font-display text-lg">
              <CalendarIcon className="w-5 h-5 text-sky-400 shrink-0" />
              <span>
                {ARABIC_MONTH_NAMES[selectedMonth - 1]}{' '}
                <span className="font-mono-num">{selectedYear}</span>
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-sky-400" />
                <span>يوم به حصة مباشرة</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 text-center text-xs font-semibold text-slate-400 pb-1">
            {WEEKDAYS.map((dayName) => (
              <div key={dayName} className="py-1.5 truncate">
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {Array.from({ length: firstDayOffset }).map((_, idx) => (
              <div key={`empty-${idx}`} className="min-h-[72px] sm:min-h-[90px] rounded-xl bg-[#0B1120]/40" />
            ))}

            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const key = formatDateKey(day);
              const sessions = meetsByDate[key] ?? [];
              const hasSessions = sessions.length > 0;
              const isToday = key === todayKey;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleDayClick(day)}
                  className={`min-h-[72px] sm:min-h-[90px] p-2 sm:p-2.5 rounded-xl border text-right flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                    hasSessions
                      ? 'bg-sky-500/15 border-sky-400/70 hover:bg-sky-500/25 text-white'
                      : isToday
                        ? 'bg-[#16213A] border-slate-600 hover:border-sky-400/60 text-white'
                        : 'bg-[#0B1120] border-slate-800/90 hover:border-slate-600 text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="font-mono-num text-xs sm:text-sm font-bold">
                      {day}
                    </span>
                    {hasSessions && (
                      <BellRing className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    )}
                  </div>

                  {hasSessions ? (
                    <div className="w-full space-y-0.5 text-right">
                      <p className="text-[11px] sm:text-xs font-semibold text-sky-300 truncate">
                        {sessions.length > 1
                          ? `${sessions.length} حصص`
                          : sessions[0].subject && sessions[0].subject !== 'عام'
                            ? sessions[0].subject
                            : 'حصة ميت'}
                      </p>
                      <p className="hidden sm:block text-[11px] text-slate-300 truncate">
                        {sessions[0].time}
                      </p>
                    </div>
                  ) : (
                    role === 'teacher' && (
                      <span className="hidden sm:inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                        <Plus className="w-3 h-3" />
                        <span>إضافة</span>
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Day Detail / Teacher Add-Edit Modal */}
      {activeDateKey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveDateKey(null)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] bg-[#0F172A] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold font-display text-white">
                  حصص ومواعيد اليوم
                </h2>
                <p className="text-xs text-sky-400 font-mono-num mt-0.5">
                  التاريخ: {formatArabicDisplayDate(activeDateKey)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDateKey(null)}
                aria-label="إغلاق"
                className="min-h-[38px] min-w-[38px] rounded-lg bg-[#16213A] hover:bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Existing Sessions on This Date */}
              {activeDaySessions.length > 0 ? (
                <div className="space-y-3">
                  {activeDaySessions.map((session) => (
                    <div
                      key={session.id}
                      className="bg-[#11192C] border border-slate-800 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-sky-400">
                            {session.subject || 'عام'}
                          </span>
                          <h3 className="text-base font-bold font-display text-white">
                            {session.title}
                          </h3>
                          <p className="text-xs text-slate-300 inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-sky-400" />
                            <span>{session.time}</span>
                          </p>
                        </div>

                        {role === 'teacher' && (
                          <button
                            type="button"
                            onClick={() => setPendingDelete(session)}
                            aria-label={`حذف ${session.title}`}
                            className="p-2 rounded-lg bg-[#0B1120] border border-slate-800 hover:border-red-500/50 text-slate-400 hover:text-red-300 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <a
                        href={sanitizeMeetUrl(session.meetUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full min-h-[42px] px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm rounded-xl transition-colors flex items-center justify-center gap-2"
                      >
                        <Video className="w-4 h-4 shrink-0" />
                        <span>الدخول إلى الحصة</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                role === 'student' && (
                  <div className="text-center py-6 space-y-2">
                    <CalendarIcon className="w-9 h-9 text-slate-500 mx-auto" />
                    <p className="text-slate-300 font-medium">
                      لا توجد حصص مجدولة في هذا اليوم.
                    </p>
                  </div>
                )
              )}

              {/* Teacher Add Form for This Date */}
              {role === 'teacher' && (
                <form
                  onSubmit={handleTeacherSave}
                  className="bg-[#11192C] border border-slate-800 rounded-xl p-4 space-y-3.5"
                >
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Plus className="w-4 h-4 text-sky-400" />
                    <span>إضافة حصة جديدة في هذا اليوم</span>
                  </h3>

                  {!isGoogleConnected && (
                    <div className="bg-[#0B1120] border border-slate-800 rounded-xl p-3 space-y-2">
                      <p className="text-xs text-slate-400">
                        لتوليد رابط Google Meet تلقائياً:
                      </p>
                      <GoogleSignInButton
                        onClick={handleGoogleSignIn}
                        disabled={isConnectingGoogle}
                        label={isConnectingGoogle ? 'جاري الاتصال...' : 'Sign in with Google'}
                      />
                    </div>
                  )}

                  {isGoogleConnected && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>متصل بحساب Google ({googleAccount?.email})</span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="cal-meet-title" className="block text-xs font-medium text-slate-300 mb-1">
                      اسم الحصة
                    </label>
                    <input
                      id="cal-meet-title"
                      type="text"
                      value={meetTitle}
                      onChange={(e) => {
                        setMeetTitle(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="مثال: حصة الرياضيات"
                      className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="cal-meet-subject" className="block text-xs font-medium text-slate-300 mb-1">
                        المادة
                      </label>
                      <select
                        id="cal-meet-subject"
                        value={meetSubject}
                        onChange={(e) => setMeetSubject(e.target.value as MessageSubject)}
                        className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3 py-2 text-sm text-white focus:outline-none"
                      >
                        {SESSION_SUBJECTS.map((subj) => (
                          <option key={subj} value={subj}>
                            {subj}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="cal-meet-time" className="block text-xs font-medium text-slate-300 mb-1">
                        توقيت الحصة
                      </label>
                      <input
                        id="cal-meet-time"
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3 py-2 text-sm text-white font-mono-num focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setLinkMode('auto_google')}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        linkMode === 'auto_google'
                          ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                          : 'bg-[#0B1120] border-slate-800 text-slate-300'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>توليد رابط تلقائي</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setLinkMode('manual_url')}
                      className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        linkMode === 'manual_url'
                          ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                          : 'bg-[#0B1120] border-slate-800 text-slate-300'
                      }`}
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>إدخال رابط جاهز</span>
                    </button>
                  </div>

                  {linkMode === 'manual_url' && (
                    <input
                      type="url"
                      dir="ltr"
                      value={meetUrl}
                      onChange={(e) => setMeetUrl(e.target.value)}
                      placeholder="https://meet.google.com/xxx-xxxx-xxx"
                      className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none text-left"
                    />
                  )}

                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notifyStudents}
                      onChange={(e) => setNotifyStudents(e.target.checked)}
                      className="w-4 h-4 accent-sky-400"
                    />
                    <span>إرسال إشعار للطلاب في صفحة الرسائل والتنبيهات</span>
                  </label>

                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 bg-red-950/70 border border-red-500/50 text-red-200 rounded-xl px-3.5 py-2.5 text-xs"
                    >
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSaving}
                    className="w-full min-h-[42px] px-4 py-2 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-bold text-sm rounded-xl cursor-pointer"
                  >
                    {isSaving ? 'جاري الحفظ...' : 'حفظ وإضافة الحصة للتقويم'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Deleting a Session */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => !isDeleting && setPendingDelete(null)}
        >
          <div
            className="w-full max-w-md bg-[#0F172A] border border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold font-display text-white">
              تأكيد حذف الحصة
            </h3>
            <p className="text-sm text-slate-300">
              هل أنت متأكد من حذف حصة «<strong className="text-white">{pendingDelete.title}</strong>»؟
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDelete(null)}
                className="min-h-[40px] px-4 py-2 text-sm text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-xl cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
                className="min-h-[40px] px-4 py-2 text-sm font-bold text-white bg-red-600 hover:bg-red-500 disabled:opacity-60 rounded-xl cursor-pointer"
              >
                {isDeleting ? 'جاري الحذف...' : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
