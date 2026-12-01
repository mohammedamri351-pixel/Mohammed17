import React, { useMemo, useState } from 'react';
import {
  Video,
  Calendar,
  Clock,
  ExternalLink,
  Plus,
  Trash2,
  Pencil,
  CheckCircle2,
  AlertCircle,
  BellRing,
  Sparkles,
  LogOut
} from 'lucide-react';
import { MeetSession, MessageSubject, SUBJECTS, UserRole } from '../types';
import { SaveMeetPayload } from '../api/platformApi';
import {
  createRealGoogleMeetAndCalendarEvent,
  GoogleWorkspaceAccount
} from '../services/googleWorkspace';
import { GoogleSignInButton } from './GoogleSignInButton';
import { sanitizeMeetUrl } from './CalendarSection';

interface ScheduleSectionProps {
  meets: MeetSession[];
  role: UserRole;
  googleAccount: GoogleWorkspaceAccount | null;
  onConnectGoogle: () => Promise<void>;
  onDisconnectGoogle: () => Promise<void>;
  onSaveMeet: (payload: SaveMeetPayload) => Promise<void>;
  onDeleteMeet: (meet: MeetSession, removeFromGoogleCalendar: boolean) => Promise<void>;
}

const SESSION_SUBJECTS: MessageSubject[] = [...SUBJECTS, 'عام'];

export function formatTime24ToArabic(time24: string): string {
  if (!/^\d{2}:\d{2}$/.test(time24)) return time24;
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const period = h < 12 ? 'صباحاً' : 'مساءً';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${period}`;
}

export const ScheduleSection: React.FC<ScheduleSectionProps> = ({
  meets,
  role,
  googleAccount,
  onConnectGoogle,
  onDisconnectGoogle,
  onSaveMeet,
  onDeleteMeet
}) => {
  const todayKey = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<MessageSubject>('اللغة العربية');
  const [dateKey, setDateKey] = useState(todayKey);
  const [startTime, setStartTime] = useState('10:00');
  const [linkMode, setLinkMode] = useState<'auto_google' | 'manual_url'>('auto_google');
  const [manualMeetUrl, setManualMeetUrl] = useState('');
  const [notifyStudents, setNotifyStudents] = useState(true);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [pendingDelete, setPendingDelete] = useState<MeetSession | null>(null);
  const [alsoDeleteCalendarEvent, setAlsoDeleteCalendarEvent] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);

  const isGoogleConnected = Boolean(googleAccount?.hasAccessToken);

  const upcomingMeets = useMemo(() => {
    return meets
      .filter((m) => m.dateKey >= todayKey)
      .sort((a, b) => {
        const d = a.dateKey.localeCompare(b.dateKey);
        return d !== 0 ? d : (a.startTime || a.time).localeCompare(b.startTime || b.time);
      });
  }, [meets, todayKey]);

  const pastMeets = useMemo(() => {
    return meets
      .filter((m) => m.dateKey < todayKey)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [meets, todayKey]);

  const nextMeet = upcomingMeets[0] ?? null;

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSubject('اللغة العربية');
    setDateKey(todayKey);
    setStartTime('10:00');
    setManualMeetUrl('');
    setNotifyStudents(true);
    setFormError(null);
  };

  const handleStartEdit = (meet: MeetSession) => {
    setEditingId(meet.id);
    setTitle(meet.title);
    setSubject(meet.subject || 'عام');
    setDateKey(meet.dateKey);
    setStartTime(meet.startTime && /^\d{2}:\d{2}$/.test(meet.startTime) ? meet.startTime : '10:00');
    setManualMeetUrl(meet.meetUrl);
    setLinkMode('manual_url');
    setNotifyStudents(false);
    setFormError(null);
    setSuccessMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsConnectingGoogle(true);
      setFormError(null);
      await onConnectGoogle();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'تعذر الاتصال بحساب Google. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('يرجى كتابة اسم الحصة، مثل: حصة اللغة العربية.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      setFormError('يرجى تحديد تاريخ الحصة.');
      return;
    }

    const displayTime = formatTime24ToArabic(startTime);

    try {
      setIsSubmitting(true);
      setFormError(null);
      setSuccessMsg(null);

      let finalMeetUrl = '';
      let googleEventId: string | undefined;

      if (linkMode === 'auto_google') {
        if (!isGoogleConnected) {
          setFormError(
            'يرجى تسجيل الدخول بحساب Google أولاً لإنشاء رابط Google Meet حقيقي تلقائياً، أو اختر إدخال رابط موجود مسبقاً.'
          );
          return;
        }
        const created = await createRealGoogleMeetAndCalendarEvent({
          title: trimmedTitle,
          subject,
          dateKey,
          startTime24: startTime
        });
        finalMeetUrl = created.meetUrl;
        googleEventId = created.googleEventId;
      } else {
        const cleaned = manualMeetUrl.trim();
        if (!cleaned || !/^https?:\/\/.+/i.test(cleaned)) {
          setFormError('يرجى إدخال رابط Google Meet صحيح يبدأ بـ https://');
          return;
        }
        finalMeetUrl = cleaned;
      }

      const subjectLabel = subject === 'عام' ? 'المنصة' : subject;
      const datePhrase = dateKey === todayKey ? 'اليوم' : `يوم ${dateKey}`;
      const notificationBody = `تم إنشاء حصة جديدة في ${subjectLabel} (${trimmedTitle}). موعد الحصة ${datePhrase} الساعة ${displayTime}. اضغط على زر الدخول إلى الحصة للانضمام.`;

      await onSaveMeet({
        ...(editingId ? { id: editingId } : {}),
        dateKey,
        title: trimmedTitle,
        subject,
        time: displayTime,
        startTime,
        meetUrl: finalMeetUrl,
        alertText: `موعد حصة ${subjectLabel} الساعة ${displayTime}`,
        ...(googleEventId ? { googleEventId } : {}),
        notifyStudents,
        notificationBody
      });

      setSuccessMsg(
        editingId
          ? 'تم تحديث بيانات الحصة بنجاح.'
          : notifyStudents
            ? 'تم إنشاء الحصة وحفظ رابط Google Meet وإرسال الإشعار للطلاب بنجاح.'
            : 'تم إنشاء الحصة وحفظ رابط Google Meet بنجاح.'
      );
      resetForm();
      setLinkMode('auto_google');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'تعذر حفظ الحصة، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    try {
      setIsDeleting(true);
      await onDeleteMeet(
        pendingDelete,
        Boolean(pendingDelete.googleEventId && alsoDeleteCalendarEvent && isGoogleConnected)
      );
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section id="schedule" className="py-10 sm:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold font-display text-white mb-2">
              جدول الحصص المباشرة (Google Meet)
            </h1>
            <p className="text-sm sm:text-base text-slate-400">
              {role === 'teacher'
                ? 'أنشئ حصصاً مباشرة مع توليد رابط Google Meet حقيقي تلقائياً، وإرسال إشعار فوري لجميع الطلاب وربطه بالتقويم.'
                : 'تابع مواعيد حصصك المباشرة القادمة واضغط على زر «الدخول إلى الحصة» للانضمام مباشرة عبر Google Meet.'}
            </p>
          </div>
        </div>

        {/* Student Next Upcoming Class Highlight */}
        {role === 'student' && nextMeet && (
          <div className="bg-[#11192C] border border-sky-500/45 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-sky-400">
                <BellRing className="w-4 h-4 shrink-0" />
                <span>الحصة القادمة</span>
                {nextMeet.subject && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-sky-200">{nextMeet.subject}</span>
                  </>
                )}
              </div>
              <h2 className="text-2xl font-bold font-display text-white">
                {nextMeet.title}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-mono-num">
                  <Calendar className="w-4 h-4 text-sky-400" />
                  {nextMeet.dateKey === todayKey ? `اليوم (${nextMeet.dateKey})` : nextMeet.dateKey}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-sky-400" />
                  {nextMeet.time}
                </span>
              </div>
            </div>

            <a
              href={sanitizeMeetUrl(nextMeet.meetUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] px-6 py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm sm:text-base rounded-xl transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Video className="w-5 h-5 shrink-0" />
              <span>الدخول إلى الحصة</span>
              <ExternalLink className="w-4 h-4 shrink-0" />
            </a>
          </div>
        )}

        <div className={`grid grid-cols-1 ${role === 'teacher' ? 'lg:grid-cols-12' : ''} gap-8 items-start`}>
          {/* Teacher Create / Edit Live Class Form */}
          {role === 'teacher' && (
            <form
              onSubmit={handleCreateOrUpdate}
              className="lg:col-span-5 bg-[#11192C] border border-slate-800 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
                <div className="flex items-center gap-2 text-white font-bold font-display text-lg">
                  <Video className="w-5 h-5 text-sky-400 shrink-0" />
                  <h2>{editingId ? 'تعديل بيانات الحصة' : 'إنشاء حصة جديدة'}</h2>
                </div>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
                  >
                    إلغاء التعديل
                  </button>
                )}
              </div>

              {/* Google Account Connection Box */}
              <div className="bg-[#0B1120] border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    ربط حساب Google لإنشاء روابط Meet تلقائياً
                  </span>
                  {isGoogleConnected && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>متصل</span>
                    </span>
                  )}
                </div>

                {isGoogleConnected ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                    <span className="truncate">
                      {googleAccount?.email || googleAccount?.displayName || 'حساب Google متصل'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDisconnectGoogle()}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-red-300 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>تسجيل خروج Google</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-400 leading-relaxed">
                      سجّل الدخول بحسابك في Google لإنشاء رابط Google Meet حقيقي وإضافته إلى تقويمك تلقائياً عند إنشاء الحصة.
                    </p>
                    <GoogleSignInButton
                      onClick={handleGoogleSignIn}
                      disabled={isConnectingGoogle}
                      label={isConnectingGoogle ? 'جاري الاتصال...' : 'Sign in with Google'}
                    />
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="sched-title" className="block text-sm font-medium text-slate-200 mb-1.5">
                  اسم الحصة
                </label>
                <input
                  id="sched-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="مثال: حصة اللغة العربية - مراجعة الجملة الاسمية"
                  className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="sched-subject" className="block text-sm font-medium text-slate-200 mb-1.5">
                    المادة الدراسية
                  </label>
                  <select
                    id="sched-subject"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value as MessageSubject)}
                    className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none"
                  >
                    {SESSION_SUBJECTS.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="sched-date" className="block text-sm font-medium text-slate-200 mb-1.5">
                    التاريخ
                  </label>
                  <input
                    id="sched-date"
                    type="date"
                    value={dateKey}
                    onChange={(e) => setDateKey(e.target.value)}
                    className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3 py-2.5 text-sm text-white font-mono-num focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="sched-time" className="block text-sm font-medium text-slate-200 mb-1.5">
                    التوقيت
                  </label>
                  <input
                    id="sched-time"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-3 py-2.5 text-sm text-white font-mono-num focus:outline-none"
                  />
                </div>
              </div>

              {/* Meet Link Mode */}
              <div className="space-y-2.5">
                <span className="block text-sm font-medium text-slate-200">
                  رابط Google Meet
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLinkMode('auto_google');
                      if (formError) setFormError(null);
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      linkMode === 'auto_google'
                        ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                        : 'bg-[#0B1120] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>توليد تلقائي عبر Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLinkMode('manual_url');
                      if (formError) setFormError(null);
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      linkMode === 'manual_url'
                        ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                        : 'bg-[#0B1120] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5 shrink-0" />
                    <span>إدخال رابط جاهز</span>
                  </button>
                </div>

                {linkMode === 'manual_url' && (
                  <input
                    type="url"
                    dir="ltr"
                    value={manualMeetUrl}
                    onChange={(e) => {
                      setManualMeetUrl(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="https://meet.google.com/xxx-xxxx-xxx"
                    className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none text-left"
                  />
                )}
              </div>

              {/* Notify Students Toggle */}
              <label className="flex items-start gap-2.5 bg-[#0B1120] border border-slate-800 rounded-xl p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyStudents}
                  onChange={(e) => setNotifyStudents(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-sky-400 rounded cursor-pointer"
                />
                <div className="space-y-1 text-xs">
                  <span className="font-semibold text-slate-200 block">
                    إرسال إشعار تلقائي للطلاب في صفحة الرسائل والتنبيهات
                  </span>
                  <span className="text-slate-400 block leading-relaxed">
                    مثال: تم إنشاء حصة جديدة في {subject}. موعد الحصة {dateKey === todayKey ? 'اليوم' : dateKey} الساعة {formatTime24ToArabic(startTime)}. اضغط على زر الدخول إلى الحصة للانضمام.
                  </span>
                </div>
              </label>

              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 bg-red-950/70 border border-red-500/50 text-red-200 rounded-xl px-4 py-3 text-sm"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {successMsg && (
                <div className="flex items-start gap-2.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 rounded-xl px-4 py-3 text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[44px] px-5 py-2.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-bold text-sm rounded-xl transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>
                  {isSubmitting
                    ? 'جاري إنشاء الحصة والرابط...'
                    : editingId
                      ? 'حفظ تعديلات الحصة'
                      : linkMode === 'auto_google'
                        ? 'إنشاء الحصة ورابط Meet تلقائياً'
                        : 'حفظ ونشر الحصة'}
                </span>
              </button>
            </form>
          )}

          {/* Live Classes Schedule List */}
          <div className={`${role === 'teacher' ? 'lg:col-span-7' : ''} space-y-6`}>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold font-display text-white">
                  الحصص القادمة وحصص اليوم ({upcomingMeets.length})
                </h2>
              </div>

              {upcomingMeets.length === 0 ? (
                <div className="bg-[#11192C] border border-slate-800 rounded-2xl p-10 text-center space-y-2">
                  <Video className="w-10 h-10 text-slate-500 mx-auto" />
                  <p className="text-slate-300 font-medium">
                    لا توجد حصص مباشرة مجدولة حالياً.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {upcomingMeets.map((meet) => (
                    <article
                      key={meet.id}
                      className={`bg-[#11192C] border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        meet.dateKey === todayKey
                          ? 'border-sky-500/55'
                          : 'border-slate-800'
                      }`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="text-sky-400 font-semibold">
                            {meet.subject || 'عام'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono-num text-slate-200">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {meet.dateKey === todayKey
                              ? `اليوم (${meet.dateKey})`
                              : meet.dateKey}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-200">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {meet.time}
                          </span>
                        </div>

                        <h3 className="text-lg font-bold font-display text-white">
                          {meet.title}
                        </h3>

                        <p
                          dir="ltr"
                          className="text-xs text-slate-400 truncate text-right"
                        >
                          {meet.meetUrl}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <a
                          href={sanitizeMeetUrl(meet.meetUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[42px] px-4 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                        >
                          <Video className="w-4 h-4 shrink-0" />
                          <span>الدخول إلى الحصة</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        </a>

                        {role === 'teacher' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStartEdit(meet)}
                              aria-label={`تعديل ${meet.title}`}
                              title="تعديل الحصة"
                              className="min-h-[42px] min-w-[42px] bg-[#0B1120] hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-sky-300 rounded-xl flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setPendingDelete(meet);
                                setAlsoDeleteCalendarEvent(true);
                              }}
                              aria-label={`حذف ${meet.title}`}
                              title="حذف الحصة"
                              className="min-h-[42px] min-w-[42px] bg-[#0B1120] hover:bg-red-950/70 border border-slate-700 hover:border-red-500/50 text-slate-400 hover:text-red-300 rounded-xl flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* Past Classes */}
            {pastMeets.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-slate-800/80">
                <h2 className="text-base font-bold font-display text-slate-300">
                  الحصص السابقة ({pastMeets.length})
                </h2>

                <div className="space-y-2.5">
                  {pastMeets.map((meet) => (
                    <div
                      key={meet.id}
                      className="bg-[#11192C]/70 border border-slate-800/80 rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-slate-200">{meet.title}</p>
                        <p className="text-xs text-slate-400 font-mono-num">
                          {meet.subject || 'عام'} · {meet.dateKey} · {meet.time}
                        </p>
                      </div>

                      {role === 'teacher' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPendingDelete(meet);
                            setAlsoDeleteCalendarEvent(true);
                          }}
                          className="text-xs text-slate-400 hover:text-red-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Explicit Confirmation Modal Before Deleting a Meet Session */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => !isDeleting && setPendingDelete(null)}
        >
          <div
            className="w-full max-w-md bg-[#0F172A] border border-slate-700 rounded-2xl p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold font-display text-white">
              تأكيد حذف الحصة المباشرة
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              هل أنت متأكد من رغبتك في حذف حصة «<strong className="text-white">{pendingDelete.title}</strong>» المجدولة بتاريخ{' '}
              <span className="font-mono-num">{pendingDelete.dateKey}</span>؟ لا يمكن التراجع عن هذا الإجراء.
            </p>

            {pendingDelete.googleEventId && isGoogleConnected && (
              <label className="flex items-center gap-2 text-xs text-slate-300 bg-[#0B1120] border border-slate-800 rounded-xl p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoDeleteCalendarEvent}
                  onChange={(e) => setAlsoDeleteCalendarEvent(e.target.checked)}
                  className="w-4 h-4 accent-sky-400"
                />
                <span>حذف الحدث المرتبط من تقويم Google Calendar أيضاً</span>
              </label>
            )}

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
