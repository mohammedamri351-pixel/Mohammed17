import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

type UserRole = 'teacher' | 'student';

type SubjectName =
  | 'اللغة العربية'
  | 'اللغة الإنجليزية'
  | 'الدراسات الاجتماعية'
  | 'الرياضيات'
  | 'التربية الإسلامية'
  | 'العلوم';

type MessageSubject = 'عام' | SubjectName;
type QuestionType = 'text' | 'mcq';
type GradingMode = 'auto' | 'manual';

interface UserSession {
  role: UserRole;
  name: string;
  teacherId: string;
  studentId?: string;
}

interface ActivityQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  points: number;
  options?: string[];
  correctAnswer?: string;
  correctOptionIndex?: number;
}

interface ActivityItem {
  id: string;
  teacherId: string;
  title: string;
  subject: SubjectName;
  lessonTitle: string;
  pageNumber: string;
  description: string;
  gradingMode: GradingMode;
  totalScore: number;
  questions: ActivityQuestion[];
  isCustom?: boolean;
  createdAt: string;
}

interface QuestionEvaluation {
  isCorrect: boolean | null;
  awardedScore: number;
}

interface StudentSubmission {
  id: string;
  activityId: string;
  activityTitle: string;
  subject: SubjectName;
  lessonTitle: string;
  pageNumber: string;
  studentId: string;
  studentName: string;
  teacherId: string;
  gradingMode: GradingMode;
  answers: Record<string, string>;
  evaluations: Record<string, QuestionEvaluation>;
  totalScore: number;
  maxScore: number;
  status: 'graded' | 'pending_review';
  submittedAt: string;
  gradedAt?: string;
  teacherNote?: string;
}

interface GradeMistake {
  questionNumber: number;
  questionId: string;
  prompt: string;
  studentAnswer: string;
  earnedScore: number;
  maxPoints: number;
}

interface GradeQuestionResult extends GradeMistake {
  isCorrect: boolean;
}

interface GradeNotificationSummary {
  activityId: string;
  activityTitle: string;
  submissionId: string;
  gradingMode: GradingMode;
  totalScore: number;
  maxScore: number;
  mistakes: GradeMistake[];
  questionResults?: GradeQuestionResult[];
  teacherNote?: string;
}

interface TeacherMessage {
  id: string;
  title: string;
  body: string;
  subject: MessageSubject;
  date: string;
  createdAt: string;
  meetUrl?: string;
  meetTitle?: string;
  targetStudentId?: string;
  targetStudentName?: string;
  gradeSummary?: GradeNotificationSummary;
}

interface MeetSession {
  id: string;
  dateKey: string;
  title: string;
  subject?: MessageSubject;
  time: string;
  startTime?: string;
  meetUrl: string;
  alertText: string;
  teacherId?: string;
  googleEventId?: string;
  createdAt?: string;
}

interface StudentRecord {
  id: string;
  name: string;
  teacherId: string;
  firstLoginAt: string;
  lastLoginAt: string;
}

interface PlatformDatabase {
  teacherId: string;
  teacherPasscodeHash: string | null;
  activities: ActivityItem[];
  students: StudentRecord[];
  submissions: StudentSubmission[];
  messages: TeacherMessage[];
  readMessagesByStudent: Record<string, string[]>;
  meets: MeetSession[];
}

interface AuthenticatedRequest extends Request {
  authSession?: UserSession;
  authViaCookie?: boolean;
}

const VALID_SUBJECTS: ReadonlySet<string> = new Set([
  'اللغة العربية',
  'اللغة الإنجليزية',
  'الدراسات الاجتماعية',
  'الرياضيات',
  'التربية الإسلامية',
  'العلوم'
]);

const VALID_MESSAGE_SUBJECTS: ReadonlySet<string> = new Set([
  'عام',
  ...VALID_SUBJECTS
]);

const DEFAULT_TEACHER_ID = 'teacher-mohammed';
const COOKIE_NAME = 'monasat_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'platform-db.json');

const SEED_ACTIVITIES: ActivityItem[] = [];

const SEED_MESSAGES: TeacherMessage[] = [];

const SEED_MEETS: MeetSession[] = [];

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function normalizeStoredActivity(raw: Partial<ActivityItem>, teacherId: string): ActivityItem {
  const questions: ActivityQuestion[] = Array.isArray(raw.questions)
    ? raw.questions.map((q, idx) => ({
        id: typeof q?.id === 'string' && q.id ? q.id : `q-${Date.now()}-${idx}`,
        type: q?.type === 'mcq' ? 'mcq' : 'text',
        prompt: typeof q?.prompt === 'string' ? q.prompt : '',
        points: typeof q?.points === 'number' && q.points > 0 ? q.points : 2,
        ...(Array.isArray(q?.options) ? { options: q.options } : {}),
        ...(typeof q?.correctAnswer === 'string'
          ? { correctAnswer: q.correctAnswer }
          : {}),
        ...(typeof q?.correctOptionIndex === 'number'
          ? { correctOptionIndex: q.correctOptionIndex }
          : {})
      }))
    : [];

  const totalScore = questions.reduce((sum, q) => sum + q.points, 0);

  return {
    id: typeof raw.id === 'string' ? raw.id : `activity-${Date.now()}`,
    teacherId: typeof raw.teacherId === 'string' ? raw.teacherId : teacherId,
    title: typeof raw.title === 'string' ? raw.title : 'نشاط دراسي',
    subject:
      typeof raw.subject === 'string' && VALID_SUBJECTS.has(raw.subject)
        ? (raw.subject as SubjectName)
        : 'اللغة العربية',
    lessonTitle:
      typeof raw.lessonTitle === 'string' && raw.lessonTitle.trim()
        ? raw.lessonTitle
        : typeof raw.title === 'string'
          ? raw.title
          : 'درس تعليمي',
    pageNumber:
      typeof raw.pageNumber === 'string' && raw.pageNumber.trim()
        ? raw.pageNumber
        : 'صفحة 1',
    description: typeof raw.description === 'string' ? raw.description : '',
    gradingMode: raw.gradingMode === 'auto' ? 'auto' : 'manual',
    totalScore:
      typeof raw.totalScore === 'number' && raw.totalScore > 0
        ? raw.totalScore
        : totalScore,
    questions,
    ...(raw.isCustom !== undefined ? { isCustom: Boolean(raw.isCustom) } : {}),
    createdAt:
      typeof raw.createdAt === 'string'
        ? raw.createdAt
        : new Date().toISOString().slice(0, 10)
  };
}

function normalizeStoredSubmission(
  raw: Partial<StudentSubmission>,
  activities: ActivityItem[],
  teacherId: string
): StudentSubmission {
  const activity = activities.find((a) => a.id === raw.activityId);
  const maxScore =
    typeof raw.maxScore === 'number' && raw.maxScore > 0
      ? raw.maxScore
      : activity
        ? activity.totalScore
        : Object.keys(raw.answers ?? {}).length * 2;

  const evaluations: Record<string, QuestionEvaluation> = {};
  if (raw.evaluations && typeof raw.evaluations === 'object') {
    for (const [k, v] of Object.entries(raw.evaluations)) {
      if (v && typeof v === 'object') {
        evaluations[k] = {
          isCorrect:
            typeof v.isCorrect === 'boolean' || v.isCorrect === null
              ? v.isCorrect
              : null,
          awardedScore: typeof v.awardedScore === 'number' ? v.awardedScore : 0
        };
      }
    }
  } else if (activity) {
    for (const q of activity.questions) {
      evaluations[q.id] = { isCorrect: null, awardedScore: 0 };
    }
  }

  return {
    id: typeof raw.id === 'string' ? raw.id : `sub-${Date.now()}`,
    activityId: typeof raw.activityId === 'string' ? raw.activityId : '',
    activityTitle:
      typeof raw.activityTitle === 'string'
        ? raw.activityTitle
        : activity?.title ?? 'نشاط دراسي',
    subject:
      typeof raw.subject === 'string' && VALID_SUBJECTS.has(raw.subject)
        ? (raw.subject as SubjectName)
        : activity?.subject ?? 'اللغة العربية',
    lessonTitle:
      typeof raw.lessonTitle === 'string'
        ? raw.lessonTitle
        : activity?.lessonTitle ?? '',
    pageNumber:
      typeof raw.pageNumber === 'string'
        ? raw.pageNumber
        : activity?.pageNumber ?? 'صفحة 1',
    studentId:
      typeof raw.studentId === 'string'
        ? raw.studentId
        : `student-${normalizeName(raw.studentName ?? 'طالب')}`,
    studentName: typeof raw.studentName === 'string' ? raw.studentName : 'طالب',
    teacherId: typeof raw.teacherId === 'string' ? raw.teacherId : teacherId,
    gradingMode:
      raw.gradingMode === 'auto'
        ? 'auto'
        : activity?.gradingMode ?? 'manual',
    answers:
      raw.answers && typeof raw.answers === 'object' ? raw.answers : {},
    evaluations,
    totalScore: typeof raw.totalScore === 'number' ? raw.totalScore : 0,
    maxScore,
    status: raw.status === 'graded' ? 'graded' : 'pending_review',
    submittedAt:
      typeof raw.submittedAt === 'string'
        ? raw.submittedAt
        : new Date().toISOString().slice(0, 10),
    ...(typeof raw.gradedAt === 'string' ? { gradedAt: raw.gradedAt } : {}),
    ...(typeof raw.teacherNote === 'string'
      ? { teacherNote: raw.teacherNote }
      : {})
  };
}

function loadDatabase(): PlatformDatabase {
  ensureDataDir();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PlatformDatabase>;
      const teacherId = parsed.teacherId || DEFAULT_TEACHER_ID;
      const activities = Array.isArray(parsed.activities)
        ? parsed.activities.map((a) => normalizeStoredActivity(a, teacherId))
        : SEED_ACTIVITIES;

      return {
        teacherId,
        teacherPasscodeHash:
          typeof parsed.teacherPasscodeHash === 'string'
            ? parsed.teacherPasscodeHash
            : null,
        activities,
        students: Array.isArray(parsed.students)
          ? parsed.students.map((s) => ({
              ...s,
              teacherId: s.teacherId || teacherId
            }))
          : [],
        submissions: Array.isArray(parsed.submissions)
          ? parsed.submissions.map((sub) =>
              normalizeStoredSubmission(sub, activities, teacherId)
            )
          : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : SEED_MESSAGES,
        readMessagesByStudent:
          parsed.readMessagesByStudent &&
          typeof parsed.readMessagesByStudent === 'object'
            ? parsed.readMessagesByStudent
            : {},
        meets: Array.isArray(parsed.meets)
          ? parsed.meets.map((m) => ({
              ...m,
              subject:
                typeof m.subject === 'string' && VALID_MESSAGE_SUBJECTS.has(m.subject)
                  ? (m.subject as MessageSubject)
                  : 'عام',
              teacherId: m.teacherId || teacherId
            }))
          : SEED_MEETS
      };
    } catch {
      // Fallback if unreadable
    }
  }

  const initial: PlatformDatabase = {
    teacherId: DEFAULT_TEACHER_ID,
    teacherPasscodeHash: null,
    activities: SEED_ACTIVITIES,
    students: [],
    submissions: [],
    messages: SEED_MESSAGES,
    readMessagesByStudent: {},
    meets: SEED_MEETS
  };
  persistDatabaseSync(initial);
  return initial;
}

function persistDatabaseSync(nextDb: PlatformDatabase): void {
  ensureDataDir();
  const tmpPath = path.resolve(DATA_DIR, `platform-db.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(nextDb, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

let db: PlatformDatabase = loadDatabase();
let writeChain: Promise<void> = Promise.resolve();

function saveDatabase(): Promise<void> {
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain.then(async () => {
    ensureDataDir();
    const tmpPath = path.resolve(
      DATA_DIR,
      `platform-db.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
    );
    await fs.promises.writeFile(tmpPath, snapshot, 'utf8');
    await fs.promises.rename(tmpPath, DB_PATH);
  });
  return writeChain;
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeAnswerText(val: string): string {
  return val.trim().replace(/\s+/g, ' ').toLowerCase();
}

function hashPasscode(passcode: string): string {
  const normalized = passcode.trim().toLowerCase();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(normalized, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasscodeHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const normalized = passcode.trim().toLowerCase();
  const derived = crypto.scryptSync(normalized, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPasscode(passcode: string, envPasscode: string): boolean {
  const a = crypto
    .createHash('sha256')
    .update(passcode.trim().toLowerCase(), 'utf8')
    .digest();
  const b = crypto
    .createHash('sha256')
    .update(envPasscode.trim().toLowerCase(), 'utf8')
    .digest();
  return crypto.timingSafeEqual(a, b);
}

function signSessionToken(session: UserSession): string {
  const payload = Buffer.from(
    JSON.stringify({
      ...session,
      exp: Date.now() + SESSION_TTL_MS
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): UserSession | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as UserSession & { exp?: number };
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (parsed.role !== 'teacher' && parsed.role !== 'student') return null;
    if (!parsed.name || !parsed.teacherId) return null;
    return {
      role: parsed.role,
      name: parsed.name,
      teacherId: parsed.teacherId,
      studentId: parsed.studentId
    };
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim() === 'https';
  }
  return req.secure;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isHttpsRequest(req);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  ];
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttpsRequest(req);
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractSessionFromRequest(req: Request): {
  session: UserSession | null;
  viaCookie: boolean;
} {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const session = verifySessionToken(token);
    if (session) return { session, viaCookie: false };
  }

  const cookies = parseCookies(req.headers.cookie);
  if (cookies[COOKIE_NAME]) {
    const session = verifySessionToken(cookies[COOKIE_NAME]);
    if (session) return { session, viaCookie: true };
  }

  return { session: null, viaCookie: false };
}

function isMutationSafeFromCsrf(req: AuthenticatedRequest): boolean {
  if (!req.authViaCookie) return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as
    | string
    | undefined;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) return true;
    } catch {
      return false;
    }
  }
  return false;
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const { session, viaCookie } = extractSessionFromRequest(req);
  if (!session) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة.' });
    return;
  }
  req.authSession = session;
  req.authViaCookie = viaCookie;
  if (
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
    !isMutationSafeFromCsrf(req)
  ) {
    res.status(403).json({ error: 'طلب غير مصرح به.' });
    return;
  }
  next();
}

function requireTeacher(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (req.authSession?.role !== 'teacher') {
    res.status(403).json({ error: 'هذا الإجراء مخصص للمعلم فقط.' });
    return;
  }
  next();
}

function requireStudent(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (req.authSession?.role !== 'student') {
    res.status(403).json({ error: 'هذا الإجراء مخصص للطالب فقط.' });
    return;
  }
  next();
}

function sanitizeSafeHttpUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeActivityForStudent(activity: ActivityItem): ActivityItem {
  return {
    ...activity,
    questions: activity.questions.map((q) => ({
      id: q.id,
      type: q.type,
      prompt: q.prompt,
      points: q.points,
      ...(q.options ? { options: q.options } : {})
    }))
  };
}

function resolveQuestionDisplayAnswer(
  q: ActivityQuestion,
  rawAnswer?: string
): string {
  if (!rawAnswer) return 'لم تتم الإجابة';
  if (q.type === 'mcq' && Array.isArray(q.options)) {
    const idx = Number(rawAnswer);
    if (Number.isInteger(idx) && idx >= 0 && idx < q.options.length) {
      return q.options[idx];
    }
  }
  return rawAnswer;
}

function isMessageVisibleToStudent(
  msg: TeacherMessage,
  session: UserSession
): boolean {
  if (!msg.targetStudentId && !msg.targetStudentName) return true;
  if (session.studentId && msg.targetStudentId === session.studentId) {
    return true;
  }
  if (
    typeof msg.targetStudentName === 'string' &&
    normalizeName(msg.targetStudentName) === normalizeName(session.name)
  ) {
    return true;
  }
  return false;
}

function buildGradeNotification(
  submission: StudentSubmission,
  activity?: ActivityItem
): TeacherMessage {
  const mistakes: GradeMistake[] = [];
  const questionResults: GradeQuestionResult[] = [];

  if (activity) {
    activity.questions.forEach((q, idx) => {
      const ev = submission.evaluations?.[q.id];
      const earned = ev?.awardedScore ?? 0;
      const isCorrect = ev ? ev.isCorrect === true : false;
      const studentAnswer = resolveQuestionDisplayAnswer(
        q,
        submission.answers[q.id]
      );

      questionResults.push({
        questionNumber: idx + 1,
        questionId: q.id,
        prompt: q.prompt,
        studentAnswer,
        isCorrect,
        earnedScore: earned,
        maxPoints: q.points
      });

      if (!isCorrect || earned < q.points) {
        mistakes.push({
          questionNumber: idx + 1,
          questionId: q.id,
          prompt: q.prompt,
          studentAnswer,
          earnedScore: earned,
          maxPoints: q.points
        });
      }
    });
  } else {
    Object.entries(submission.evaluations ?? {}).forEach(([qId, ev], idx) => {
      const earned = ev?.awardedScore ?? 0;
      const isCorrect = ev?.isCorrect === true;
      const studentAnswer = submission.answers[qId] || 'لم تتم الإجابة';

      questionResults.push({
        questionNumber: idx + 1,
        questionId: qId,
        prompt: `السؤال رقم ${idx + 1}`,
        studentAnswer,
        isCorrect,
        earnedScore: earned,
        maxPoints: 0
      });

      if (!isCorrect) {
        mistakes.push({
          questionNumber: idx + 1,
          questionId: qId,
          prompt: `السؤال رقم ${idx + 1}`,
          studentAnswer,
          earnedScore: earned,
          maxPoints: 0
        });
      }
    });
  }

  const modeLabel =
    submission.gradingMode === 'auto' ? 'التصحيح التلقائي' : 'تصحيح المعلم';
  const detailsText = questionResults
    .map((r) => {
      const statusText = r.isCorrect ? 'صح' : 'خطأ';
      const scoreText =
        r.maxPoints > 0 ? ` (${r.earnedScore} من ${r.maxPoints})` : '';
      return `- س${r.questionNumber} (${r.prompt}): ${statusText} — إجابتك «${r.studentAnswer}»${scoreText}`;
    })
    .join('\n');

  const bodyParts = [
    `تم الانتهاء من ${modeLabel} لنشاط «${submission.activityTitle}».`,
    `الدرجة التي حصلت عليها: ${submission.totalScore} من ${submission.maxScore}.`,
    detailsText
  ];
  if (submission.teacherNote) {
    bodyParts.push(`ملاحظة المعلم: ${submission.teacherNote}`);
  }

  const nowIso = new Date().toISOString();
  return {
    id: `msg-grade-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    title: `نتيجة نشاط: ${submission.activityTitle} (${submission.totalScore}/${submission.maxScore})`,
    body: bodyParts.join('\n'),
    subject: submission.subject,
    date: submission.gradedAt || nowIso.slice(0, 10),
    createdAt: nowIso,
    targetStudentId: submission.studentId,
    targetStudentName: submission.studentName,
    gradeSummary: {
      activityId: submission.activityId,
      activityTitle: submission.activityTitle,
      submissionId: submission.id,
      gradingMode: submission.gradingMode,
      totalScore: submission.totalScore,
      maxScore: submission.maxScore,
      mistakes,
      questionResults,
      ...(submission.teacherNote ? { teacherNote: submission.teacherNote } : {})
    }
  };
}

function parseAndValidateQuestions(
  rawQuestions: unknown,
  gradingMode: GradingMode
): { questions?: ActivityQuestion[]; error?: string } {
  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { error: 'يرجى إضافة سؤال واحد على الأقل للنشاط.' };
  }

  const result: ActivityQuestion[] = [];
  for (let i = 0; i < Math.min(rawQuestions.length, 100); i++) {
    const raw = rawQuestions[i] as Partial<ActivityQuestion> | null;
    if (!raw || typeof raw !== 'object') continue;

    const type: QuestionType = raw.type === 'mcq' ? 'mcq' : 'text';
    const prompt = typeof raw.prompt === 'string' ? raw.prompt.trim() : '';
    const points =
      typeof raw.points === 'number' && Number.isFinite(raw.points) && raw.points > 0
        ? Math.min(Math.round(raw.points * 10) / 10, 100)
        : 1;

    if (!prompt) {
      return { error: `يرجى كتابة نص السؤال رقم ${i + 1}.` };
    }

    const qId =
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim()
        : `q-${Date.now()}-${i}`;

    if (type === 'mcq') {
      const options = Array.isArray(raw.options)
        ? raw.options
            .filter((o): o is string => typeof o === 'string')
            .map((o) => o.trim())
            .filter(Boolean)
            .slice(0, 8)
        : [];
      if (options.length < 2) {
        return {
          error: `يجب إضافة خيارين على الأقل للسؤال رقم ${i + 1}.`
        };
      }

      const correctIdx =
        typeof raw.correctOptionIndex === 'number' &&
        raw.correctOptionIndex >= 0 &&
        raw.correctOptionIndex < options.length
          ? raw.correctOptionIndex
          : 0;

      result.push({
        id: qId,
        type: 'mcq',
        prompt: prompt.slice(0, 600),
        points,
        options,
        correctOptionIndex: correctIdx
      });
    } else {
      const correctAnswer =
        typeof raw.correctAnswer === 'string' ? raw.correctAnswer.trim() : '';
      if (gradingMode === 'auto' && !correctAnswer) {
        return {
          error: `في وضع التصحيح التلقائي يجب تحديد الإجابة الصحيحة للسؤال رقم ${i + 1}.`
        };
      }
      result.push({
        id: qId,
        type: 'text',
        prompt: prompt.slice(0, 600),
        points,
        ...(correctAnswer ? { correctAnswer: correctAnswer.slice(0, 600) } : {})
      });
    }
  }

  if (result.length === 0) {
    return { error: 'يرجى إضافة سؤال واحد على الأقل للنشاط.' };
  }

  return { questions: result };
}

function upsertStudentRecord(studentName: string): StudentRecord {
  const cleaned = studentName.trim().replace(/\s+/g, ' ').slice(0, 80);
  const key = normalizeName(cleaned);
  const nowDate = new Date().toISOString().slice(0, 10);

  const existingIndex = db.students.findIndex(
    (s) => normalizeName(s.name) === key
  );

  if (existingIndex >= 0) {
    const updated: StudentRecord = {
      ...db.students[existingIndex],
      name: cleaned,
      teacherId: db.teacherId,
      lastLoginAt: nowDate
    };
    db.students[existingIndex] = updated;
    return updated;
  }

  const created: StudentRecord = {
    id: `student-${crypto.randomBytes(6).toString('hex')}`,
    name: cleaned,
    teacherId: db.teacherId,
    firstLoginAt: nowDate,
    lastLoginAt: nowDate
  };
  db.students.unshift(created);
  return created;
}

const sseClients = new Set<Response>();

function broadcastSyncEvent(): void {
  const payload = `event: sync\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/status', (_req, res) => {
    const envPasscode = process.env.TEACHER_PASSCODE?.trim();
    const teacherConfigured = Boolean(envPasscode || db.teacherPasscodeHash);
    res.json({ teacherConfigured });
  });

  app.get('/api/auth/me', (req, res) => {
    const { session } = extractSessionFromRequest(req);
    if (!session) {
      res.json({ user: null });
      return;
    }
    const token = signSessionToken(session);
    res.json({ user: session, token });
  });

  app.post('/api/auth/teacher/setup', async (req, res) => {
    const envPasscode = process.env.TEACHER_PASSCODE?.trim();
    if (envPasscode || db.teacherPasscodeHash) {
      res.status(409).json({
        error: 'تم تعيين كلمة مرور المعلم مسبقاً.'
      });
      return;
    }

    const rawPassword =
      typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (rawPassword.length < 4 || rawPassword.length > 128) {
      res.status(400).json({
        error: 'يرجى إدخال كلمة مرور لا تقل عن 4 أحرف.'
      });
      return;
    }

    db.teacherPasscodeHash = hashPasscode(rawPassword);
    await saveDatabase();

    const session: UserSession = {
      role: 'teacher',
      name: 'المعلم',
      teacherId: db.teacherId
    };
    const token = signSessionToken(session);
    setSessionCookie(req, res, token);
    res.status(201).json({ user: session, token });
  });

  app.post('/api/auth/teacher/login', (req, res) => {
    const rawPassword =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (!rawPassword.trim()) {
      res.status(400).json({ error: 'يرجى إدخال كلمة مرور المعلم.' });
      return;
    }

    const envPasscode = process.env.TEACHER_PASSCODE?.trim();
    let isValid = false;

    if (envPasscode) {
      isValid = verifyEnvPasscode(rawPassword, envPasscode);
    } else if (db.teacherPasscodeHash) {
      isValid = verifyPasscodeHash(rawPassword, db.teacherPasscodeHash);
    } else {
      res.status(409).json({
        error: 'يرجى إعداد كلمة مرور المعلم أولاً.'
      });
      return;
    }

    if (!isValid) {
      res.status(401).json({
        error: 'كلمة المرور غير صحيحة. يرجى التأكد والمحاولة مرة أخرى.'
      });
      return;
    }

    const session: UserSession = {
      role: 'teacher',
      name: 'المعلم',
      teacherId: db.teacherId
    };
    const token = signSessionToken(session);
    setSessionCookie(req, res, token);
    res.json({ user: session, token });
  });

  app.post('/api/auth/student/login', async (req, res) => {
    const rawName =
      typeof req.body?.name === 'string'
        ? req.body.name.trim().replace(/\s+/g, ' ')
        : '';
    if (!rawName || rawName.length > 80) {
      res.status(400).json({
        error: 'يرجى كتابة اسمك بشكل صحيح للدخول إلى المنصة.'
      });
      return;
    }

    const student = upsertStudentRecord(rawName);
    await saveDatabase();
    broadcastSyncEvent();

    const session: UserSession = {
      role: 'student',
      name: student.name,
      teacherId: student.teacherId,
      studentId: student.id
    };
    const token = signSessionToken(session);
    setSessionCookie(req, res, token);
    res.json({ user: session, token });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/events', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.get('/api/state', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const session = req.authSession!;

    if (session.role === 'teacher') {
      res.json({
        activities: db.activities,
        students: db.students,
        submissions: db.submissions,
        messages: db.messages.filter(
          (m) => !m.targetStudentId && !m.targetStudentName
        ),
        meets: db.meets,
        readMessageIds: []
      });
      return;
    }

    const studentKey = normalizeName(session.name);
    const mySubmissions = db.submissions.filter(
      (s) =>
        s.studentId === session.studentId ||
        normalizeName(s.studentName) === studentKey
    );
    const visibleMessages = db.messages.filter((m) =>
      isMessageVisibleToStudent(m, session)
    );
    const readIds =
      db.readMessagesByStudent[session.name] ??
      db.readMessagesByStudent[studentKey] ??
      [];

    res.json({
      activities: db.activities.map(sanitizeActivityForStudent),
      students: [],
      submissions: mySubmissions,
      messages: visibleMessages,
      meets: db.meets,
      readMessageIds: readIds
    });
  });

  app.post(
    '/api/migrate-local',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const session = req.authSession!;
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'بيانات غير صالحة.' });
        return;
      }

      let changed = false;

      if (session.role === 'teacher') {
        if (Array.isArray(body.students)) {
          for (const raw of body.students) {
            if (
              raw &&
              typeof raw === 'object' &&
              typeof (raw as { name?: unknown }).name === 'string'
            ) {
              const candidate = (raw as { name: string }).name.trim();
              if (candidate && candidate.length <= 80) {
                const exists = db.students.some(
                  (s) => normalizeName(s.name) === normalizeName(candidate)
                );
                if (!exists) {
                  upsertStudentRecord(candidate);
                  changed = true;
                }
              }
            }
          }
        }

        if (Array.isArray(body.activities)) {
          for (const raw of body.activities) {
            if (!raw || typeof raw !== 'object') continue;
            const act = raw as Partial<ActivityItem>;
            if (
              typeof act.id === 'string' &&
              typeof act.title === 'string' &&
              typeof act.subject === 'string' &&
              VALID_SUBJECTS.has(act.subject) &&
              Array.isArray(act.questions)
            ) {
              const exists = db.activities.some((a) => a.id === act.id);
              if (!exists) {
                db.activities.unshift(normalizeStoredActivity(act, db.teacherId));
                changed = true;
              }
            }
          }
        }

        if (Array.isArray(body.messages)) {
          for (const raw of body.messages) {
            if (!raw || typeof raw !== 'object') continue;
            const msg = raw as Partial<TeacherMessage>;
            if (
              typeof msg.id === 'string' &&
              typeof msg.title === 'string' &&
              typeof msg.body === 'string' &&
              typeof msg.subject === 'string' &&
              VALID_MESSAGE_SUBJECTS.has(msg.subject)
            ) {
              const exists = db.messages.some((m) => m.id === msg.id);
              if (!exists) {
                db.messages.unshift({
                  id: msg.id,
                  title: msg.title.slice(0, 160),
                  body: msg.body.slice(0, 2000),
                  subject: msg.subject as MessageSubject,
                  date:
                    typeof msg.date === 'string'
                      ? msg.date
                      : new Date().toISOString().slice(0, 10),
                  createdAt:
                    typeof msg.createdAt === 'string'
                      ? msg.createdAt
                      : new Date().toISOString()
                });
                changed = true;
              }
            }
          }
        }

        if (Array.isArray(body.meets)) {
          for (const raw of body.meets) {
            if (!raw || typeof raw !== 'object') continue;
            const meet = raw as Partial<MeetSession>;
            if (
              typeof meet.dateKey === 'string' &&
              /^\d{4}-\d{2}-\d{2}$/.test(meet.dateKey) &&
              typeof meet.title === 'string' &&
              typeof meet.time === 'string' &&
              typeof meet.meetUrl === 'string'
            ) {
              const safeUrl = sanitizeSafeHttpUrl(meet.meetUrl);
              const exists = db.meets.some((m) => m.dateKey === meet.dateKey);
              if (safeUrl && !exists) {
                db.meets.push({
                  id:
                    typeof meet.id === 'string' ? meet.id : `meet-${Date.now()}`,
                  dateKey: meet.dateKey,
                  title: meet.title.slice(0, 160),
                  time: meet.time.slice(0, 60),
                  meetUrl: safeUrl,
                  alertText:
                    typeof meet.alertText === 'string'
                      ? meet.alertText.slice(0, 160)
                      : 'اليوم عليكم حصة ميت'
                });
                changed = true;
              }
            }
          }
        }
      }

      if (Array.isArray(body.submissions)) {
        for (const raw of body.submissions) {
          if (!raw || typeof raw !== 'object') continue;
          const sub = raw as Partial<StudentSubmission>;
          if (
            typeof sub.activityId !== 'string' ||
            typeof sub.studentName !== 'string' ||
            !sub.answers ||
            typeof sub.answers !== 'object'
          ) {
            continue;
          }
          if (
            session.role === 'student' &&
            normalizeName(sub.studentName) !== normalizeName(session.name)
          ) {
            continue;
          }
          const studentRecord = upsertStudentRecord(sub.studentName);
          const alreadyExists = db.submissions.some(
            (existing) =>
              existing.activityId === sub.activityId &&
              normalizeName(existing.studentName) ===
                normalizeName(studentRecord.name)
          );
          if (!alreadyExists) {
            db.submissions.unshift(
              normalizeStoredSubmission(
                { ...sub, studentId: studentRecord.id, studentName: studentRecord.name },
                db.activities,
                db.teacherId
              )
            );
            changed = true;
          }
        }
      }

      if (changed) {
        db.meets.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
        await saveDatabase();
        broadcastSyncEvent();
      }

      res.json({ ok: true, changed });
    }
  );

  // Teacher: Create activity
  app.post(
    '/api/activities',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      const {
        title,
        subject,
        lessonTitle,
        pageNumber,
        description,
        gradingMode,
        questions
      } = req.body ?? {};

      if (
        typeof title !== 'string' ||
        !title.trim() ||
        typeof subject !== 'string' ||
        !VALID_SUBJECTS.has(subject)
      ) {
        res.status(400).json({ error: 'يرجى إدخال اسم النشاط والمادة الدراسية.' });
        return;
      }

      const mode: GradingMode = gradingMode === 'auto' ? 'auto' : 'manual';
      const parsed = parseAndValidateQuestions(questions, mode);
      if (!parsed.questions) {
        res.status(400).json({ error: parsed.error || 'بيانات الأسئلة غير صالحة.' });
        return;
      }

      const totalScore = parsed.questions.reduce((sum, q) => sum + q.points, 0);
      const rawPage =
        typeof pageNumber === 'string' && pageNumber.trim()
          ? pageNumber.trim().slice(0, 40)
          : 'صفحة 1';
      const formattedPage = rawPage.includes('صفحة')
        ? rawPage
        : `صفحة ${rawPage}`;

      const newActivity: ActivityItem = {
        id: `activity-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        teacherId: req.authSession!.teacherId,
        title: title.trim().slice(0, 160),
        subject: subject as SubjectName,
        lessonTitle:
          typeof lessonTitle === 'string' && lessonTitle.trim()
            ? lessonTitle.trim().slice(0, 160)
            : title.trim().slice(0, 160),
        pageNumber: formattedPage,
        description:
          typeof description === 'string' && description.trim()
            ? description.trim().slice(0, 1000)
            : `نشاط تطبيقي في مادة ${subject} وفق المنهج العماني للصف السابع.`,
        gradingMode: mode,
        totalScore,
        questions: parsed.questions,
        isCustom: true,
        createdAt: new Date().toISOString().slice(0, 10)
      };

      db.activities.unshift(newActivity);
      await saveDatabase();
      broadcastSyncEvent();
      res.status(201).json({ activity: newActivity });
    }
  );

  // Teacher: Edit activity
  app.put(
    '/api/activities/:id',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const idx = db.activities.findIndex((a) => a.id === id);
      if (idx < 0) {
        res.status(404).json({ error: 'النشاط غير موجود.' });
        return;
      }

      const {
        title,
        subject,
        lessonTitle,
        pageNumber,
        description,
        gradingMode,
        questions
      } = req.body ?? {};

      if (
        typeof title !== 'string' ||
        !title.trim() ||
        typeof subject !== 'string' ||
        !VALID_SUBJECTS.has(subject)
      ) {
        res.status(400).json({ error: 'يرجى إدخال اسم النشاط والمادة الدراسية.' });
        return;
      }

      const mode: GradingMode = gradingMode === 'auto' ? 'auto' : 'manual';
      const parsed = parseAndValidateQuestions(questions, mode);
      if (!parsed.questions) {
        res.status(400).json({ error: parsed.error || 'بيانات الأسئلة غير صالحة.' });
        return;
      }

      const totalScore = parsed.questions.reduce((sum, q) => sum + q.points, 0);
      const rawPage =
        typeof pageNumber === 'string' && pageNumber.trim()
          ? pageNumber.trim().slice(0, 40)
          : db.activities[idx].pageNumber;
      const formattedPage = rawPage.includes('صفحة')
        ? rawPage
        : `صفحة ${rawPage}`;

      const updated: ActivityItem = {
        ...db.activities[idx],
        title: title.trim().slice(0, 160),
        subject: subject as SubjectName,
        lessonTitle:
          typeof lessonTitle === 'string' && lessonTitle.trim()
            ? lessonTitle.trim().slice(0, 160)
            : title.trim().slice(0, 160),
        pageNumber: formattedPage,
        description:
          typeof description === 'string' && description.trim()
            ? description.trim().slice(0, 1000)
            : db.activities[idx].description,
        gradingMode: mode,
        totalScore,
        questions: parsed.questions
      };

      db.activities[idx] = updated;
      await saveDatabase();
      broadcastSyncEvent();
      res.json({ activity: updated });
    }
  );

  // Teacher: Delete activity
  app.delete(
    '/api/activities/:id',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      db.activities = db.activities.filter((a) => a.id !== id);
      await saveDatabase();
      broadcastSyncEvent();
      res.json({ ok: true });
    }
  );

  // Teacher: Remove student from roster
  app.delete(
    '/api/students/:name',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      const targetName = normalizeName(
        decodeURIComponent(String(req.params.name ?? ''))
      );
      db.students = db.students.filter(
        (s) => normalizeName(s.name) !== targetName
      );
      await saveDatabase();
      broadcastSyncEvent();
      res.json({ ok: true });
    }
  );

  // Student: Finish and submit activity (with automatic grading or manual review queue)
  app.post(
    '/api/submissions',
    requireAuth,
    requireStudent,
    async (req: AuthenticatedRequest, res: Response) => {
      const session = req.authSession!;
      const { activityId, answers } = req.body ?? {};
      if (
        typeof activityId !== 'string' ||
        !answers ||
        typeof answers !== 'object' ||
        Array.isArray(answers)
      ) {
        res.status(400).json({ error: 'بيانات الإجابة غير مكتملة.' });
        return;
      }

      const activity = db.activities.find((a) => a.id === activityId);
      if (!activity) {
        res.status(404).json({ error: 'النشاط المطلوب غير موجود.' });
        return;
      }

      const sanitizedAnswers: Record<string, string> = {};
      const evaluations: Record<string, QuestionEvaluation> = {};
      let earnedTotal = 0;

      for (const q of activity.questions) {
        const rawVal = (answers as Record<string, unknown>)[q.id];
        const answerStr =
          typeof rawVal === 'number'
            ? String(rawVal)
            : typeof rawVal === 'string'
              ? rawVal.trim()
              : '';

        if (!answerStr) {
          res.status(400).json({
            error: 'يرجى الإجابة عن جميع الأسئلة قبل إنهاء النشاط.'
          });
          return;
        }

        sanitizedAnswers[q.id] = answerStr.slice(0, 3000);

        if (activity.gradingMode === 'auto') {
          let isCorrect = false;
          if (q.type === 'mcq') {
            const selectedIdx = Number(answerStr);
            if (
              Number.isInteger(selectedIdx) &&
              typeof q.correctOptionIndex === 'number'
            ) {
              isCorrect = selectedIdx === q.correctOptionIndex;
            } else if (
              Array.isArray(q.options) &&
              typeof q.correctOptionIndex === 'number'
            ) {
              const expectedOption = q.options[q.correctOptionIndex] ?? '';
              isCorrect =
                normalizeAnswerText(answerStr) ===
                normalizeAnswerText(expectedOption);
            }
          } else {
            const expectedText = q.correctAnswer ?? '';
            isCorrect =
              normalizeAnswerText(answerStr) ===
              normalizeAnswerText(expectedText);
          }

          const scoreForQ = isCorrect ? q.points : 0;
          earnedTotal += scoreForQ;
          evaluations[q.id] = {
            isCorrect,
            awardedScore: scoreForQ
          };
        } else {
          evaluations[q.id] = {
            isCorrect: null,
            awardedScore: 0
          };
        }
      }

      const studentRecord = upsertStudentRecord(session.name);
      const alreadySubmitted = db.submissions.some(
        (s) =>
          s.activityId === activity.id &&
          (s.studentId === studentRecord.id ||
            normalizeName(s.studentName) === normalizeName(studentRecord.name))
      );

      if (alreadySubmitted) {
        res.status(409).json({
          error:
            'لقد قمت بحل هذا النشاط مسبقاً؛ لا يُسمح بإعادة المحاولة (محاولة واحدة فقط).'
        });
        return;
      }

      const nowDate = new Date().toISOString().slice(0, 10);
      const maxScore = activity.questions.reduce((sum, q) => sum + q.points, 0);
      const isAuto = activity.gradingMode === 'auto';

      const submission: StudentSubmission = {
        id: `sub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        activityId: activity.id,
        activityTitle: activity.title,
        subject: activity.subject,
        lessonTitle: activity.lessonTitle,
        pageNumber: activity.pageNumber,
        studentId: studentRecord.id,
        studentName: studentRecord.name,
        teacherId: activity.teacherId || db.teacherId,
        gradingMode: activity.gradingMode,
        answers: sanitizedAnswers,
        evaluations,
        totalScore: isAuto ? earnedTotal : 0,
        maxScore,
        status: isAuto ? 'graded' : 'pending_review',
        submittedAt: nowDate,
        ...(isAuto ? { gradedAt: nowDate } : {})
      };

      db.submissions.unshift(submission);

      let gradeNotification: TeacherMessage | undefined;
      if (isAuto) {
        gradeNotification = buildGradeNotification(submission, activity);
        db.messages.unshift(gradeNotification);
      }

      await saveDatabase();
      broadcastSyncEvent();
      res.status(201).json({
        submission,
        ...(gradeNotification ? { notification: gradeNotification } : {})
      });
    }
  );

  // Teacher: Manually grade student submission
  app.put(
    '/api/submissions/:id/grade',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const subIdx = db.submissions.findIndex((s) => s.id === id);
      if (subIdx < 0) {
        res.status(404).json({ error: 'إجابة الطالب غير موجودة.' });
        return;
      }

      const existing = db.submissions[subIdx];
      const activity = db.activities.find((a) => a.id === existing.activityId);
      const { evaluations: rawEvaluations, teacherNote } = req.body ?? {};

      if (!rawEvaluations || typeof rawEvaluations !== 'object') {
        res.status(400).json({ error: 'بيانات التصحيح غير مكتملة.' });
        return;
      }

      const nextEvaluations: Record<string, QuestionEvaluation> = {};
      let totalScore = 0;

      if (activity) {
        for (const q of activity.questions) {
          const item = (rawEvaluations as Record<string, Partial<QuestionEvaluation>>)[
            q.id
          ];
          const isCorrect =
            item && typeof item.isCorrect === 'boolean' ? item.isCorrect : false;
          const rawScore =
            item && typeof item.awardedScore === 'number' && Number.isFinite(item.awardedScore)
              ? item.awardedScore
              : isCorrect
                ? q.points
                : 0;
          const clamped = Math.max(0, Math.min(rawScore, q.points));
          nextEvaluations[q.id] = {
            isCorrect,
            awardedScore: Math.round(clamped * 10) / 10
          };
          totalScore += nextEvaluations[q.id].awardedScore;
        }
      } else {
        for (const [qId, item] of Object.entries(
          rawEvaluations as Record<string, Partial<QuestionEvaluation>>
        )) {
          const isCorrect =
            item && typeof item.isCorrect === 'boolean' ? item.isCorrect : false;
          const awardedScore =
            item && typeof item.awardedScore === 'number' && Number.isFinite(item.awardedScore)
              ? Math.max(0, item.awardedScore)
              : 0;
          nextEvaluations[qId] = { isCorrect, awardedScore };
          totalScore += awardedScore;
        }
      }

      const updated: StudentSubmission = {
        ...existing,
        evaluations: nextEvaluations,
        totalScore: Math.round(totalScore * 10) / 10,
        status: 'graded',
        gradedAt: new Date().toISOString().slice(0, 10),
        ...(typeof teacherNote === 'string' && teacherNote.trim()
          ? { teacherNote: teacherNote.trim().slice(0, 600) }
          : {})
      };

      db.submissions[subIdx] = updated;

      const removedIds = new Set(
        db.messages
          .filter((m) => m.gradeSummary?.submissionId === updated.id)
          .map((m) => m.id)
      );
      if (removedIds.size > 0) {
        db.messages = db.messages.filter((m) => !removedIds.has(m.id));
        for (const [k, ids] of Object.entries(db.readMessagesByStudent)) {
          db.readMessagesByStudent[k] = ids.filter((mid) => !removedIds.has(mid));
        }
      }

      const gradeNotification = buildGradeNotification(updated, activity);
      db.messages.unshift(gradeNotification);

      await saveDatabase();
      broadcastSyncEvent();
      res.json({ submission: updated, notification: gradeNotification });
    }
  );

  // Teacher: Add announcement message
  app.post(
    '/api/messages',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      const { title, body, subject, date, meetUrl, meetTitle } = req.body ?? {};
      if (
        typeof title !== 'string' ||
        !title.trim() ||
        typeof body !== 'string' ||
        !body.trim()
      ) {
        res.status(400).json({
          error: 'يرجى كتابة عنوان الرسالة ومحتوى التنبيه.'
        });
        return;
      }

      const validSubject: MessageSubject =
        typeof subject === 'string' && VALID_MESSAGE_SUBJECTS.has(subject)
          ? (subject as MessageSubject)
          : 'عام';

      const safeMeetUrl =
        typeof meetUrl === 'string' && meetUrl.trim()
          ? sanitizeSafeHttpUrl(meetUrl)
          : null;

      const newMessage: TeacherMessage = {
        id: `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        title: title.trim().slice(0, 160),
        body: body.trim().slice(0, 3000),
        subject: validSubject,
        date:
          typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
            ? date
            : new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
        ...(safeMeetUrl ? { meetUrl: safeMeetUrl } : {}),
        ...(typeof meetTitle === 'string' && meetTitle.trim()
          ? { meetTitle: meetTitle.trim().slice(0, 160) }
          : {})
      };

      db.messages.unshift(newMessage);
      await saveDatabase();
      broadcastSyncEvent();
      res.status(201).json({ message: newMessage });
    }
  );

  // Teacher: Delete message
  app.delete(
    '/api/messages/:id',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      db.messages = db.messages.filter((m) => m.id !== id);
      await saveDatabase();
      broadcastSyncEvent();
      res.json({ ok: true });
    }
  );

  // Student: Mark message(s) as read
  app.post(
    '/api/messages/read',
    requireAuth,
    requireStudent,
    async (req: AuthenticatedRequest, res: Response) => {
      const session = req.authSession!;
      const { messageId, markAll } = req.body ?? {};
      const current = db.readMessagesByStudent[session.name] ?? [];

      if (markAll === true) {
        const visibleIds = db.messages
          .filter((m) => isMessageVisibleToStudent(m, session))
          .map((m) => m.id);
        db.readMessagesByStudent[session.name] = Array.from(
          new Set([...current, ...visibleIds])
        );
      } else if (typeof messageId === 'string' && messageId) {
        if (!current.includes(messageId)) {
          db.readMessagesByStudent[session.name] = [...current, messageId];
        }
      }

      await saveDatabase();
      res.json({ readMessageIds: db.readMessagesByStudent[session.name] ?? [] });
    }
  );

  // Teacher: Create or update Google Meet live class session
  app.post(
    '/api/meets',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      const {
        id,
        dateKey,
        title,
        subject,
        time,
        startTime,
        meetUrl,
        alertText,
        googleEventId,
        notifyStudents,
        notificationBody
      } = req.body ?? {};

      if (
        typeof dateKey !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dateKey) ||
        typeof title !== 'string' ||
        !title.trim() ||
        typeof time !== 'string' ||
        !time.trim() ||
        typeof meetUrl !== 'string'
      ) {
        res.status(400).json({
          error: 'يرجى إدخال اسم الحصة والتاريخ والوقت ورابط Google Meet.'
        });
        return;
      }

      const safeUrl = sanitizeSafeHttpUrl(meetUrl);
      if (!safeUrl) {
        res.status(400).json({
          error: 'رابط الحصة غير صالح. يجب أن يبدأ بـ https:// أو http://.'
        });
        return;
      }

      const validSubject: MessageSubject =
        typeof subject === 'string' && VALID_MESSAGE_SUBJECTS.has(subject)
          ? (subject as MessageSubject)
          : 'عام';

      const existing =
        typeof id === 'string' && id.trim()
          ? db.meets.find((m) => m.id === id.trim())
          : undefined;

      const cleanStartTime =
        typeof startTime === 'string' && /^\d{2}:\d{2}$/.test(startTime.trim())
          ? startTime.trim()
          : existing?.startTime;

      const meet: MeetSession = {
        id: existing
          ? existing.id
          : `meet-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        dateKey,
        title: title.trim().slice(0, 160),
        subject: validSubject,
        time: time.trim().slice(0, 60),
        ...(cleanStartTime ? { startTime: cleanStartTime } : {}),
        meetUrl: safeUrl,
        alertText:
          typeof alertText === 'string' && alertText.trim()
            ? alertText.trim().slice(0, 160)
            : 'اليوم عليكم حصة ميت',
        teacherId: req.authSession!.teacherId,
        ...(typeof googleEventId === 'string' && googleEventId.trim()
          ? { googleEventId: googleEventId.trim().slice(0, 200) }
          : existing?.googleEventId
            ? { googleEventId: existing.googleEventId }
            : {}),
        createdAt: existing?.createdAt ?? new Date().toISOString()
      };

      if (existing) {
        db.meets = db.meets.map((m) => (m.id === existing.id ? meet : m));
      } else {
        db.meets = [...db.meets, meet];
      }

      db.meets.sort((a, b) => {
        const d = a.dateKey.localeCompare(b.dateKey);
        if (d !== 0) return d;
        return (a.startTime || a.time).localeCompare(b.startTime || b.time);
      });

      let createdMessage: TeacherMessage | undefined;
      if (notifyStudents === true) {
        const subjText = validSubject === 'عام' ? 'المنصة' : validSubject;
        const defaultBody = `تم إنشاء حصة جديدة في ${subjText} بعنوان «${meet.title}». موعد الحصة يوم ${meet.dateKey} الساعة ${meet.time}. اضغط على زر الدخول إلى الحصة للانضمام.`;
        createdMessage = {
          id: `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          title: `حصة مباشرة جديدة: ${meet.title}`,
          body:
            typeof notificationBody === 'string' && notificationBody.trim()
              ? notificationBody.trim().slice(0, 3000)
              : defaultBody,
          subject: validSubject,
          date: dateKey,
          createdAt: new Date().toISOString(),
          meetUrl: safeUrl,
          meetTitle: meet.title
        };
        db.messages.unshift(createdMessage);
      }

      await saveDatabase();
      broadcastSyncEvent();
      res.status(201).json({
        meet,
        ...(createdMessage ? { message: createdMessage } : {})
      });
    }
  );

  // Teacher: Delete Google Meet session (by session id or legacy dateKey)
  app.delete(
    '/api/meets/:idOrDateKey',
    requireAuth,
    requireTeacher,
    async (req: AuthenticatedRequest, res: Response) => {
      const param = String(req.params.idOrDateKey ?? '');
      const hasById = db.meets.some((m) => m.id === param);
      if (hasById) {
        db.meets = db.meets.filter((m) => m.id !== param);
      } else {
        db.meets = db.meets.filter((m) => m.dateKey !== param);
      }
      await saveDatabase();
      broadcastSyncEvent();
      res.json({ ok: true });
    }
  );

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
