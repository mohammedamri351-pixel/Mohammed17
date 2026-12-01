export type UserRole = 'teacher' | 'student';

export type PageId =
  | 'home'
  | 'activities'
  | 'students'
  | 'messages'
  | 'schedule'
  | 'calendar';

export const SUBJECTS = [
  'اللغة العربية',
  'اللغة الإنجليزية',
  'الدراسات الاجتماعية',
  'الرياضيات',
  'التربية الإسلامية',
  'العلوم'
] as const;

export type SubjectName = (typeof SUBJECTS)[number];

export type QuestionType = 'text' | 'mcq';

export type GradingMode = 'auto' | 'manual';

export interface UserSession {
  role: UserRole;
  name: string;
  teacherId: string;
  studentId?: string;
}

export interface ActivityQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  points: number;
  options?: string[];
  correctAnswer?: string;
  correctOptionIndex?: number;
}

export interface ActivityItem {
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

export interface QuestionEvaluation {
  isCorrect: boolean | null;
  awardedScore: number;
}

export interface StudentSubmission {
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

export type MessageSubject = 'عام' | SubjectName;

export interface GradeMistake {
  questionNumber: number;
  questionId: string;
  prompt: string;
  studentAnswer: string;
  earnedScore: number;
  maxPoints: number;
}

export interface GradeQuestionResult extends GradeMistake {
  isCorrect: boolean;
}

export interface GradeNotificationSummary {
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

export interface TeacherMessage {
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

export interface MeetSession {
  id: string;
  dateKey: string; // Format: YYYY-MM-DD
  title: string;
  subject?: MessageSubject;
  time: string;
  startTime?: string; // 24-hour HH:MM for sorting
  meetUrl: string;
  alertText: string;
  teacherId?: string;
  googleEventId?: string;
  createdAt?: string;
}

export interface StudentRecord {
  id: string;
  name: string;
  teacherId: string;
  firstLoginAt: string;
  lastLoginAt: string;
}
