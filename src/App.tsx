/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Video,
  BellRing,
  ExternalLink,
  Award,
  CheckCircle2,
  XCircle,
  BookOpen
} from 'lucide-react';
import {
  ActivityItem,
  MeetSession,
  PageId,
  QuestionEvaluation,
  StudentRecord,
  StudentSubmission,
  TeacherMessage,
  UserRole,
  UserSession
} from './types';
import {
  ActivityPayload,
  SaveMeetPayload,
  createActivityApi,
  createMessageApi,
  deleteActivityApi,
  deleteMeetApi,
  deleteMessageApi,
  fetchPlatformState,
  getCurrentSession,
  gradeSubmissionApi,
  logoutSession,
  markMessagesReadApi,
  migrateLegacyLocalData,
  removeStudentApi,
  saveMeetApi,
  submitAnswersApi,
  updateActivityApi
} from './api/platformApi';
import {
  deleteGoogleCalendarEvent,
  GoogleWorkspaceAccount,
  initGoogleWorkspaceAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace
} from './services/googleWorkspace';
import { AuthGate } from './components/AuthGate';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ActivitiesSection } from './components/ActivitiesSection';
import { StudentsRosterSection } from './components/StudentsRosterSection';
import { MessagesSection } from './components/MessagesSection';
import { ScheduleSection } from './components/ScheduleSection';
import { CalendarSection, sanitizeMeetUrl } from './components/CalendarSection';
import { ActivityModal } from './components/ActivityModal';
import { AddActivityModal } from './components/AddActivityModal';
import { StudentSubmissionsModal } from './components/StudentSubmissionsModal';

const LEGACY_KEYS = {
  activitiesV3: 'monasat_mohammed_activities_v3',
  activitiesV2: 'monasat_mohammed_activities_v2',
  submissions: 'monasat_mohammed_submissions_v1',
  messages: 'monasat_mohammed_messages_v1',
  meets: 'monasat_mohammed_meets_v1',
  students: 'monasat_mohammed_students_v1',
  migratedFlag: 'monasat_mohammed_server_migrated_v1'
};

const VALID_PAGES: ReadonlySet<PageId> = new Set([
  'home',
  'activities',
  'students',
  'messages',
  'schedule',
  'calendar'
]);

function resolvePageFromHash(role?: UserRole): PageId {
  const raw = window.location.hash.replace('#', '').trim() as PageId;
  if (!VALID_PAGES.has(raw)) return 'home';
  if (raw === 'students' && role !== 'teacher') return 'home';
  return raw;
}

function readLegacyJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [activePage, setActivePage] = useState<PageId>('home');

  const [googleAccount, setGoogleAccount] =
    useState<GoogleWorkspaceAccount | null>(null);

  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [messages, setMessages] = useState<TeacherMessage[]>([]);
  const [readMessageIds, setReadMessageIds] = useState<string[]>([]);
  const [meets, setMeets] = useState<MeetSession[]>([]);

  const [activeActivity, setActiveActivity] = useState<ActivityItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityItem | null>(null);
  const [submissionsModalState, setSubmissionsModalState] = useState<{
    isOpen: boolean;
    activityId?: string;
    studentName?: string;
  }>({ isOpen: false });

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = authToken;

  const navigateToPage = useCallback(
    (page: PageId) => {
      const safePage: PageId =
        page === 'students' && user?.role !== 'teacher' ? 'home' : page;
      setActivePage(safePage);
      if (window.location.hash !== `#${safePage}`) {
        window.history.pushState(null, '', `#${safePage}`);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [user?.role]
  );

  // Ensure initial load always starts at #home
  useEffect(() => {
    if (window.location.hash !== '#home') {
      window.history.replaceState(null, '', '#home');
    }
  }, []);

  // Sync browser back/forward navigation with activePage
  useEffect(() => {
    const onHashChange = () => {
      setActivePage(resolvePageFromHash(user?.role));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [user?.role]);

  // Enforce role restriction if student attempts to access teacher-only page
  useEffect(() => {
    if (user && user.role !== 'teacher' && activePage === 'students') {
      setActivePage('home');
      window.history.replaceState(null, '', '#home');
    }
  }, [user, activePage]);

  // Initialize Firebase Google Workspace Auth state listener
  useEffect(() => {
    const unsubscribe = initGoogleWorkspaceAuth((acc) => {
      setGoogleAccount(acc);
    });
    return () => unsubscribe();
  }, []);

  const syncFromServer = useCallback(async (tokenOverride?: string | null) => {
    const activeToken =
      tokenOverride !== undefined ? tokenOverride : tokenRef.current;
    try {
      const state = await fetchPlatformState(activeToken);
      setActivities(state.activities);
      setStudents(state.students);
      setSubmissions(state.submissions);
      setMessages(state.messages);
      setMeets(state.meets);
      setReadMessageIds(state.readMessageIds);
    } catch {
      // Keep current UI state on transient network errors
    }
  }, []);

  const runLegacyMigrationIfPresent = useCallback(
    async (token: string | null) => {
      try {
        if (localStorage.getItem(LEGACY_KEYS.migratedFlag) === '1') return;

        const legacyStudents = readLegacyJson<unknown[]>(LEGACY_KEYS.students);
        const legacySubmissions = readLegacyJson<unknown[]>(
          LEGACY_KEYS.submissions
        );
        const legacyActivities =
          readLegacyJson<unknown[]>(LEGACY_KEYS.activitiesV3) ??
          readLegacyJson<unknown[]>(LEGACY_KEYS.activitiesV2);
        const legacyMessages = readLegacyJson<unknown[]>(LEGACY_KEYS.messages);
        const legacyMeets = readLegacyJson<unknown[]>(LEGACY_KEYS.meets);

        const hasAny =
          (legacyStudents && legacyStudents.length > 0) ||
          (legacySubmissions && legacySubmissions.length > 0) ||
          (legacyActivities && legacyActivities.length > 0) ||
          (legacyMessages && legacyMessages.length > 0) ||
          (legacyMeets && legacyMeets.length > 0);

        if (hasAny) {
          await migrateLegacyLocalData(token, {
            students: legacyStudents ?? [],
            submissions: legacySubmissions ?? [],
            activities: legacyActivities ?? [],
            messages: legacyMessages ?? [],
            meets: legacyMeets ?? []
          });
        }

        localStorage.setItem(LEGACY_KEYS.migratedFlag, '1');
      } catch {
        // Retry silently on next session if migration fails
      }
    },
    []
  );

  // Restore session on startup via HttpOnly cookie
  useEffect(() => {
    let active = true;
    getCurrentSession()
      .then(async (res) => {
        if (!active) return;
        if (res.user && res.token) {
          setUser(res.user);
          setAuthToken(res.token);
          setActivePage('home');
          window.history.replaceState(null, '', '#home');
          await runLegacyMigrationIfPresent(res.token);
          await syncFromServer(res.token);
        }
      })
      .catch(() => {
        // No active session
      })
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, [runLegacyMigrationIfPresent, syncFromServer]);

  // Real-Time Server-Sent Events subscription + polling fallback for cross-device sync
  useEffect(() => {
    if (!user) return;

    const controller = new AbortController();
    let active = true;

    async function listenEvents() {
      try {
        const res = await fetch('/api/events', {
          headers: {
            ...(tokenRef.current
              ? { Authorization: `Bearer ${tokenRef.current}` }
              : {})
          },
          credentials: 'include',
          signal: controller.signal
        });

        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (active) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            if (frame.includes('event: sync')) {
              void syncFromServer();
            }
          }
        }
      } catch {
        // Fallback polling continues cleanly if SSE stream disconnects
      }
    }

    void listenEvents();
    const intervalId = window.setInterval(() => {
      void syncFromServer();
    }, 8000);

    return () => {
      active = false;
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, [user, syncFromServer]);

  const handleAuthenticated = async (session: UserSession, token: string) => {
    setUser(session);
    setAuthToken(token);
    setActivePage('home');
    window.history.replaceState(null, '', '#home');
    await runLegacyMigrationIfPresent(token);
    await syncFromServer(token);
  };

  const handleLogout = async () => {
    const currentToken = authToken;
    setActiveActivity(null);
    setIsAddModalOpen(false);
    setEditingActivity(null);
    setSubmissionsModalState({ isOpen: false });
    setUser(null);
    setAuthToken(null);
    setStudents([]);
    setSubmissions([]);
    setReadMessageIds([]);
    setActivePage('home');
    window.history.replaceState(null, '', '#home');
    try {
      await logoutSession(currentToken);
    } catch {
      // Ignore logout network failure
    }
  };

  const handleConnectGoogle = async () => {
    const { account } = await signInWithGoogleWorkspace();
    setGoogleAccount(account);
  };

  const handleDisconnectGoogle = async () => {
    await signOutGoogleWorkspace();
    setGoogleAccount(null);
  };

  const handleSaveActivity = async (
    payload: ActivityPayload,
    editingId?: string
  ) => {
    if (editingId) {
      const { activity } = await updateActivityApi(authToken, editingId, payload);
      setActivities((prev) =>
        prev.map((item) => (item.id === editingId ? activity : item))
      );
      if (activeActivity?.id === editingId) {
        setActiveActivity(activity);
      }
      return;
    }

    const { activity } = await createActivityApi(authToken, payload);
    setActivities((prev) => [activity, ...prev]);
  };

  const handleDeleteActivity = async (activityId: string) => {
    await deleteActivityApi(authToken, activityId);
    setActivities((prev) => prev.filter((item) => item.id !== activityId));
    if (activeActivity?.id === activityId) {
      setActiveActivity(null);
    }
  };

  const handleRemoveStudent = async (studentName: string) => {
    await removeStudentApi(authToken, studentName);
    setStudents((prev) => prev.filter((s) => s.name !== studentName));
  };

  const handleStudentSubmitAnswers = async (
    activity: ActivityItem,
    answers: Record<string, string>
  ) => {
    if (!user || user.role !== 'student') return;
    const { submission, notification } = await submitAnswersApi(authToken, {
      activityId: activity.id,
      answers
    });
    setSubmissions((prev) => {
      const existingIndex = prev.findIndex((s) => s.id === submission.id);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = submission;
        return updated;
      }
      return [submission, ...prev];
    });
    if (notification) {
      setMessages((prev) => [
        notification,
        ...prev.filter((m) => m.id !== notification.id)
      ]);
    }
  };

  const handleGradeSubmission = async (
    submissionId: string,
    evaluations: Record<string, QuestionEvaluation>,
    teacherNote?: string
  ) => {
    if (!user || user.role !== 'teacher') return;
    const { submission } = await gradeSubmissionApi(authToken, submissionId, {
      evaluations,
      teacherNote
    });
    setSubmissions((prev) =>
      prev.map((s) => (s.id === submissionId ? submission : s))
    );
  };

  const studentCompletedIds = useMemo(() => {
    if (!user || user.role !== 'student') return [];
    return submissions.map((s) => s.activityId);
  }, [user, submissions]);

  const unreadMessagesCount = useMemo(() => {
    if (!user || user.role !== 'student') return 0;
    return messages.filter((m) => !readMessageIds.includes(m.id)).length;
  }, [user, messages, readMessageIds]);

  const unreadGradeNotifications = useMemo(() => {
    if (!user || user.role !== 'student') return [];
    return messages.filter(
      (m) => Boolean(m.gradeSummary) && !readMessageIds.includes(m.id)
    );
  }, [user, messages, readMessageIds]);

  const handleOpenActivityById = useCallback(
    (activityId: string) => {
      const found = activities.find((a) => a.id === activityId);
      if (found) setActiveActivity(found);
    },
    [activities]
  );

  const handleAddMessage = async (msg: TeacherMessage) => {
    const { message } = await createMessageApi(authToken, {
      title: msg.title,
      body: msg.body,
      subject: msg.subject,
      date: msg.date,
      meetUrl: msg.meetUrl,
      meetTitle: msg.meetTitle
    });
    setMessages((prev) => [message, ...prev]);
  };

  const handleDeleteMessage = async (id: string) => {
    await deleteMessageApi(authToken, id);
    setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  const handleMarkAllMessagesRead = async () => {
    if (!user || user.role !== 'student') return;
    const res = await markMessagesReadApi(authToken, { markAll: true });
    setReadMessageIds(res.readMessageIds);
  };

  const handleMarkOneMessageRead = async (msgId: string) => {
    if (!user || user.role !== 'student') return;
    const res = await markMessagesReadApi(authToken, { messageId: msgId });
    setReadMessageIds(res.readMessageIds);
  };

  const handleSaveMeet = async (payload: SaveMeetPayload) => {
    const { meet: savedMeet, message: createdMessage } = await saveMeetApi(
      authToken,
      payload
    );
    setMeets((prev) => {
      const filtered = prev.filter((m) => m.id !== savedMeet.id);
      return [...filtered, savedMeet].sort((a, b) => {
        const d = a.dateKey.localeCompare(b.dateKey);
        return d !== 0 ? d : (a.startTime || a.time).localeCompare(b.startTime || b.time);
      });
    });
    if (createdMessage) {
      setMessages((prev) => [createdMessage, ...prev]);
    }
  };

  const handleDeleteMeet = async (
    meet: MeetSession,
    removeFromGoogleCalendar: boolean
  ) => {
    if (removeFromGoogleCalendar && meet.googleEventId) {
      await deleteGoogleCalendarEvent(meet.googleEventId).catch(() => false);
    }
    await deleteMeetApi(authToken, meet.id);
    setMeets((prev) => prev.filter((m) => m.id !== meet.id));
  };

  const highlightedMeetBanner = useMemo(() => {
    if (meets.length === 0) return null;
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;

    const todayMeet = meets.find((m) => m.dateKey === todayKey);
    if (todayMeet) {
      return { isToday: true, session: todayMeet };
    }

    const upcoming = meets
      .filter((m) => m.dateKey >= todayKey)
      .sort((a, b) => {
        const d = a.dateKey.localeCompare(b.dateKey);
        return d !== 0 ? d : (a.startTime || a.time).localeCompare(b.startTime || b.time);
      })[0];

    if (upcoming) {
      return { isToday: false, session: upcoming };
    }

    return null;
  }, [meets]);

  const formatShortDate = (dateKey: string) => {
    const [, m, d] = dateKey.split('-');
    return `${Number(d)}/${Number(m)}`;
  };

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-300 flex items-center justify-center p-6">
        <p className="text-sm font-medium">جاري تحميل منصة محمد...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      <Navbar
        role={user.role}
        activePage={activePage}
        unreadMessagesCount={unreadMessagesCount}
        onNavigate={navigateToPage}
        onLogout={handleLogout}
      />

      {/* Top Student Google Meet Alert Strip */}
      {user.role === 'student' && highlightedMeetBanner && (
        <div className="bg-[#0F1B33] border-b border-sky-500/35">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-sky-100">
              <BellRing className="w-4 h-4 text-sky-400 shrink-0" />
              <p>
                <span className="font-bold text-sky-300">
                  {highlightedMeetBanner.isToday
                    ? 'حصة مباشرة اليوم:'
                    : `الحصة القادمة (${formatShortDate(
                        highlightedMeetBanner.session.dateKey
                      )}):`}
                </span>{' '}
                <span>{highlightedMeetBanner.session.title}</span>
                {highlightedMeetBanner.session.subject &&
                  highlightedMeetBanner.session.subject !== 'عام' && (
                    <>
                      <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span>
                      <span className="text-sky-200">
                        {highlightedMeetBanner.session.subject}
                      </span>
                    </>
                  )}
                <span aria-hidden="true" className="mx-2 text-slate-500">·</span>
                <span className="text-slate-300">{highlightedMeetBanner.session.time}</span>
              </p>
            </div>

            <a
              href={sanitizeMeetUrl(highlightedMeetBanner.session.meetUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-4 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Video className="w-4 h-4 shrink-0" />
              <span>الدخول إلى الحصة</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>
      )}

      {/* Top Student Grade Notification Strip (Shows score + every question صح / خطأ) */}
      {user.role === 'student' &&
        unreadGradeNotifications.length > 0 &&
        (() => {
          const latestMsg = unreadGradeNotifications[0];
          const summary = latestMsg.gradeSummary!;
          const hasActivity = activities.some((a) => a.id === summary.activityId);
          const results =
            summary.questionResults && summary.questionResults.length > 0
              ? summary.questionResults
              : summary.mistakes.map((m) => ({ ...m, isCorrect: false }));

          return (
            <div
              role="status"
              aria-live="polite"
              className="bg-[#111D36] border-b border-sky-500/45"
            >
              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5 text-sm">
                    <Award className="w-5 h-5 text-sky-400 shrink-0" />
                    <span className="font-bold text-white">
                      إشعار تصحيح: {summary.activityTitle}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span className="text-sky-300 font-semibold">
                      {latestMsg.subject}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span className="text-xs text-slate-300">
                      {summary.gradingMode === 'auto'
                        ? 'تصحيح تلقائي'
                        : 'تصحيح يدوي'}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">·</span>
                    <span className="font-bold font-mono-num text-sky-300 bg-sky-500/15 border border-sky-500/35 px-2.5 py-0.5 rounded-lg">
                      الدرجة: {summary.totalScore} من {summary.maxScore}
                    </span>
                    {unreadGradeNotifications.length > 1 && (
                      <span className="text-xs text-slate-400 font-mono-num">
                        (+{unreadGradeNotifications.length - 1} إشعار نتيجة آخر)
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {hasActivity && (
                      <button
                        type="button"
                        onClick={() => handleOpenActivityById(summary.activityId)}
                        className="min-h-[36px] px-3.5 py-1.5 bg-[#16213A] hover:bg-slate-800 border border-sky-500/40 text-sky-300 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span>عرض النتيجة</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => navigateToPage('messages')}
                      className="min-h-[36px] px-3.5 py-1.5 bg-[#16213A] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      كل الإشعارات
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMarkOneMessageRead(latestMsg.id)}
                      className="min-h-[36px] px-3.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      تم الاطلاع
                    </button>
                  </div>
                </div>

                {results.length === 0 ? (
                  <div className="bg-emerald-950/35 border border-emerald-500/35 rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>ممتاز! جميع إجاباتك في هذا النشاط صحيحة.</span>
                  </div>
                ) : (
                  <div className="bg-[#0B1120]/90 border border-slate-800 rounded-xl p-3.5 space-y-2">
                    <p className="text-xs font-bold text-slate-200">
                      نتائج الأسئلة ({results.length}):
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {results.map((item) => (
                        <div
                          key={`${latestMsg.id}-${item.questionId}`}
                          className={`bg-[#11192C] border rounded-lg px-3 py-2 text-xs space-y-1 ${
                            item.isCorrect
                              ? 'border-emerald-500/35'
                              : 'border-red-500/35'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p
                              dir={
                                latestMsg.subject === 'اللغة الإنجليزية'
                                  ? 'auto'
                                  : 'rtl'
                              }
                              className="font-semibold text-white"
                            >
                              <span className="text-sky-400 font-mono-num ml-1">
                                س{item.questionNumber}:
                              </span>
                              {item.prompt}
                            </p>
                            <span
                              className={`inline-flex items-center gap-1 font-bold shrink-0 ${
                                item.isCorrect ? 'text-emerald-400' : 'text-red-400'
                              }`}
                            >
                              {item.isCorrect ? (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{item.isCorrect ? 'صح' : 'خطأ'}</span>
                              {item.maxPoints > 0 && (
                                <span className="font-mono-num">
                                  ({item.earnedScore}/{item.maxPoints})
                                </span>
                              )}
                            </span>
                          </div>
                          <p
                            className={
                              item.isCorrect ? 'text-slate-300' : 'text-red-200'
                            }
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
                                latestMsg.subject === 'اللغة الإنجليزية'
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

                {summary.teacherNote && (
                  <p className="text-xs text-slate-200">
                    <span className="font-semibold text-sky-300">ملاحظة المعلم: </span>
                    {summary.teacherNote}
                  </p>
                )}
              </div>
            </div>
          );
        })()}

      {/* Standalone Active Page */}
      <main className="flex-1">
        {activePage === 'home' && (
          <HeroSection
            user={user}
            totalActivities={activities.length}
            completedCount={studentCompletedIds.length}
            submissionsCount={submissions.length}
            studentsCount={students.length}
            messagesCount={messages.length}
            meetsCount={meets.length}
            nextMeet={highlightedMeetBanner?.session ?? null}
            onNavigate={navigateToPage}
            onOpenAddActivity={() => {
              setEditingActivity(null);
              setIsAddModalOpen(true);
            }}
            onOpenSubmissions={() => setSubmissionsModalState({ isOpen: true })}
          />
        )}

        {activePage === 'activities' && (
          <ActivitiesSection
            activities={activities}
            submissions={submissions}
            studentsCount={students.length}
            role={user.role}
            completedIds={studentCompletedIds}
            onOpenActivity={(activity) => setActiveActivity(activity)}
            onOpenAddModal={() => {
              setEditingActivity(null);
              setIsAddModalOpen(true);
            }}
            onEditActivity={(activity) => {
              setEditingActivity(activity);
              setIsAddModalOpen(true);
            }}
            onOpenSubmissions={(activityId) =>
              setSubmissionsModalState({ isOpen: true, activityId })
            }
            onDeleteActivity={handleDeleteActivity}
          />
        )}

        {activePage === 'students' && user.role === 'teacher' && (
          <StudentsRosterSection
            students={students}
            activities={activities}
            submissions={submissions}
            onViewStudentSubmissions={(studentName) =>
              setSubmissionsModalState({ isOpen: true, studentName })
            }
            onRemoveStudent={handleRemoveStudent}
          />
        )}

        {activePage === 'messages' && (
          <MessagesSection
            messages={messages}
            role={user.role}
            readMessageIds={readMessageIds}
            onAddMessage={handleAddMessage}
            onDeleteMessage={handleDeleteMessage}
            onMarkAllRead={handleMarkAllMessagesRead}
            onMarkOneRead={handleMarkOneMessageRead}
            onOpenActivityById={
              user.role === 'student' ? handleOpenActivityById : undefined
            }
          />
        )}

        {activePage === 'schedule' && (
          <ScheduleSection
            meets={meets}
            role={user.role}
            googleAccount={googleAccount}
            onConnectGoogle={handleConnectGoogle}
            onDisconnectGoogle={handleDisconnectGoogle}
            onSaveMeet={handleSaveMeet}
            onDeleteMeet={handleDeleteMeet}
          />
        )}

        {activePage === 'calendar' && (
          <CalendarSection
            meets={meets}
            role={user.role}
            googleAccount={googleAccount}
            onConnectGoogle={handleConnectGoogle}
            onSaveMeet={handleSaveMeet}
            onDeleteMeet={handleDeleteMeet}
          />
        )}
      </main>

      <footer className="border-t border-slate-800/80 py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>منصة محمد · الصف السابع - الفصل الدراسي الأول</p>
          <p>المنهج العماني · جميع المواد الدراسية</p>
        </div>
      </footer>

      <ActivityModal
        activity={activeActivity}
        role={user.role}
        studentName={user.name}
        existingSubmission={
          activeActivity && user.role === 'student'
            ? submissions.find((s) => s.activityId === activeActivity.id)
            : undefined
        }
        onClose={() => setActiveActivity(null)}
        onSubmitAnswers={handleStudentSubmitAnswers}
        onOpenSubmissions={(activityId) =>
          setSubmissionsModalState({ isOpen: true, activityId })
        }
        onEditActivity={(activity) => {
          setEditingActivity(activity);
          setIsAddModalOpen(true);
        }}
      />

      {/* Strictly Teacher-Only Modals */}
      {user.role === 'teacher' && (
        <>
          <AddActivityModal
            isOpen={isAddModalOpen}
            nextActivityNumber={activities.length + 1}
            editingActivity={editingActivity}
            onClose={() => {
              setIsAddModalOpen(false);
              setEditingActivity(null);
            }}
            onSaveActivity={handleSaveActivity}
          />

          <StudentSubmissionsModal
            isOpen={submissionsModalState.isOpen}
            activities={activities}
            submissions={submissions}
            students={students}
            initialActivityFilter={submissionsModalState.activityId}
            initialStudentFilter={submissionsModalState.studentName}
            onGradeSubmission={handleGradeSubmission}
            onClose={() => setSubmissionsModalState({ isOpen: false })}
          />
        </>
      )}
    </div>
  );
}
