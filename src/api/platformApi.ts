import {
  ActivityItem,
  ActivityQuestion,
  GradingMode,
  MeetSession,
  MessageSubject,
  QuestionEvaluation,
  StudentRecord,
  StudentSubmission,
  SubjectName,
  TeacherMessage,
  UserSession
} from '../types';

export interface PlatformStateResponse {
  activities: ActivityItem[];
  students: StudentRecord[];
  submissions: StudentSubmission[];
  messages: TeacherMessage[];
  meets: MeetSession[];
  readMessageIds: string[];
}

export interface AuthResult {
  user: UserSession;
  token: string;
}

export interface ActivityPayload {
  title: string;
  subject: SubjectName;
  lessonTitle: string;
  pageNumber: string;
  description: string;
  gradingMode: GradingMode;
  questions: ActivityQuestion[];
}

export interface SaveMeetPayload {
  id?: string;
  dateKey: string;
  title: string;
  subject?: MessageSubject;
  time: string;
  startTime?: string;
  meetUrl: string;
  alertText: string;
  googleEventId?: string;
  notifyStudents?: boolean;
  notificationBody?: string;
}

async function apiRequest<T>(
  url: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest'
  };

  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method: options.method ?? 'GET',
    headers,
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'حدث خطأ أثناء الاتصال بالخادم.');
  }
  return data;
}

export function getAuthStatus(): Promise<{ teacherConfigured: boolean }> {
  return apiRequest('/api/auth/status');
}

export function getCurrentSession(): Promise<{
  user: UserSession | null;
  token?: string;
}> {
  return apiRequest('/api/auth/me');
}

export function setupTeacherPasscode(password: string): Promise<AuthResult> {
  return apiRequest('/api/auth/teacher/setup', {
    method: 'POST',
    body: { password }
  });
}

export function loginTeacher(password: string): Promise<AuthResult> {
  return apiRequest('/api/auth/teacher/login', {
    method: 'POST',
    body: { password }
  });
}

export function loginStudent(name: string): Promise<AuthResult> {
  return apiRequest('/api/auth/student/login', {
    method: 'POST',
    body: { name }
  });
}

export function logoutSession(token: string | null): Promise<{ ok: boolean }> {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
    token
  });
}

export function fetchPlatformState(
  token: string | null
): Promise<PlatformStateResponse> {
  return apiRequest('/api/state', { token });
}

export function migrateLegacyLocalData(
  token: string | null,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; changed: boolean }> {
  return apiRequest('/api/migrate-local', {
    method: 'POST',
    token,
    body: payload
  });
}

export function createActivityApi(
  token: string | null,
  payload: ActivityPayload
): Promise<{ activity: ActivityItem }> {
  return apiRequest('/api/activities', {
    method: 'POST',
    token,
    body: payload
  });
}

export function updateActivityApi(
  token: string | null,
  id: string,
  payload: ActivityPayload
): Promise<{ activity: ActivityItem }> {
  return apiRequest(`/api/activities/${encodeURIComponent(id)}`, {
    method: 'PUT',
    token,
    body: payload
  });
}

export function deleteActivityApi(
  token: string | null,
  id: string
): Promise<{ ok: boolean }> {
  return apiRequest(`/api/activities/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token
  });
}

export function removeStudentApi(
  token: string | null,
  name: string
): Promise<{ ok: boolean }> {
  return apiRequest(`/api/students/${encodeURIComponent(name)}`, {
    method: 'DELETE',
    token
  });
}

export function submitAnswersApi(
  token: string | null,
  payload: { activityId: string; answers: Record<string, string> }
): Promise<{ submission: StudentSubmission; notification?: TeacherMessage }> {
  return apiRequest('/api/submissions', {
    method: 'POST',
    token,
    body: payload
  });
}

export function gradeSubmissionApi(
  token: string | null,
  submissionId: string,
  payload: {
    evaluations: Record<string, QuestionEvaluation>;
    teacherNote?: string;
  }
): Promise<{ submission: StudentSubmission; notification?: TeacherMessage }> {
  return apiRequest(`/api/submissions/${encodeURIComponent(submissionId)}/grade`, {
    method: 'PUT',
    token,
    body: payload
  });
}

export function createMessageApi(
  token: string | null,
  payload: {
    title: string;
    body: string;
    subject: MessageSubject;
    date: string;
    meetUrl?: string;
    meetTitle?: string;
  }
): Promise<{ message: TeacherMessage }> {
  return apiRequest('/api/messages', {
    method: 'POST',
    token,
    body: payload
  });
}

export function deleteMessageApi(
  token: string | null,
  id: string
): Promise<{ ok: boolean }> {
  return apiRequest(`/api/messages/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token
  });
}

export function markMessagesReadApi(
  token: string | null,
  payload: { messageId?: string; markAll?: boolean }
): Promise<{ readMessageIds: string[] }> {
  return apiRequest('/api/messages/read', {
    method: 'POST',
    token,
    body: payload
  });
}

export function saveMeetApi(
  token: string | null,
  payload: SaveMeetPayload
): Promise<{ meet: MeetSession; message?: TeacherMessage }> {
  return apiRequest('/api/meets', {
    method: 'POST',
    token,
    body: payload
  });
}

export function deleteMeetApi(
  token: string | null,
  idOrDateKey: string
): Promise<{ ok: boolean }> {
  return apiRequest(`/api/meets/${encodeURIComponent(idOrDateKey)}`, {
    method: 'DELETE',
    token
  });
}
