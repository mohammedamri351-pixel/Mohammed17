import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  type User
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { MessageSubject } from '../types';

export const GOOGLE_WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/meetings.space.created'
] as const;

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of GOOGLE_WORKSPACE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'consent'
});

let isSigningIn = false;
// Access token is kept strictly in memory (never persisted in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export interface GoogleWorkspaceAccount {
  email: string | null;
  displayName: string | null;
  hasAccessToken: boolean;
}

export function initGoogleWorkspaceAuth(
  onUpdate: (account: GoogleWorkspaceAccount | null) => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onUpdate({
        email: user.email,
        displayName: user.displayName,
        hasAccessToken: true
      });
    } else if (user && !isSigningIn) {
      cachedAccessToken = null;
      onUpdate({
        email: user.email,
        displayName: user.displayName,
        hasAccessToken: false
      });
    } else if (!user) {
      cachedAccessToken = null;
      onUpdate(null);
    }
  });
}

export async function signInWithGoogleWorkspace(): Promise<{
  account: GoogleWorkspaceAccount;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('لم يتم الحصول على صلاحية الوصول من حساب Google.');
    }
    cachedAccessToken = credential.accessToken;
    return {
      account: {
        email: result.user.email,
        displayName: result.user.displayName,
        hasAccessToken: true
      },
      accessToken: cachedAccessToken
    };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleWorkspace(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function getGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

function buildIsoDateTime(dateKey: string, time24: string): {
  startIso: string;
  endIso: string;
  timeZone: string;
} {
  const cleanTime = /^\d{2}:\d{2}$/.test(time24) ? time24 : '10:00';
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hour, minute] = cleanTime.split(':').map(Number);

  const start = new Date(year, month - 1, day, hour, minute, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const timeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Muscat';

  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    timeZone
  };
}

export async function createRealGoogleMeetAndCalendarEvent(params: {
  title: string;
  subject: MessageSubject;
  dateKey: string;
  startTime24: string;
}): Promise<{ meetUrl: string; googleEventId?: string }> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('يرجى تسجيل الدخول بحساب Google أولاً لإنشاء رابط Meet حقيقي.');
  }

  const { startIso, endIso, timeZone } = buildIsoDateTime(
    params.dateKey,
    params.startTime24
  );

  const subjectLabel =
    params.subject === 'عام' ? 'منصة محمد' : `منصة محمد · ${params.subject}`;
  const requestId = `monasat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  // 1) Create Calendar event with Google Meet conference data
  const calendarRes = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        summary: `${params.title} (${params.subject})`,
        description: `حصة مباشرة عبر ${subjectLabel}`,
        start: {
          dateTime: startIso,
          timeZone
        },
        end: {
          dateTime: endIso,
          timeZone
        },
        conferenceData: {
          createRequest: {
            requestId,
            conferenceSolutionKey: {
              type: 'hangoutsMeet'
            }
          }
        }
      })
    }
  );

  if (calendarRes.status === 401) {
    cachedAccessToken = null;
    throw new Error('انتهت جلسة Google، يرجى إعادة الضغط على تسجيل الدخول عبر Google.');
  }

  let googleEventId: string | undefined;
  let meetUrl: string | undefined;

  if (calendarRes.ok) {
    const eventData = (await calendarRes.json()) as {
      id?: string;
      hangoutLink?: string;
      conferenceData?: {
        entryPoints?: { entryPointType?: string; uri?: string }[];
      };
    };
    googleEventId = eventData.id;
    meetUrl =
      eventData.hangoutLink ||
      eventData.conferenceData?.entryPoints?.find(
        (ep) => ep.entryPointType === 'video' && ep.uri
      )?.uri;
  }

  // 2) Fallback / direct creation via Google Meet REST API v2 if Calendar didn't attach a link
  if (!meetUrl) {
    const meetRes = await fetch('https://meet.googleapis.com/v2/spaces', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({})
    });

    if (meetRes.status === 401) {
      cachedAccessToken = null;
      throw new Error('انتهت جلسة Google، يرجى إعادة الضغط على تسجيل الدخول عبر Google.');
    }

    if (!meetRes.ok) {
      const errBody = await meetRes.text().catch(() => '');
      throw new Error(
        `تعذر إنشاء رابط Google Meet من خادم Google. تأكد من تفعيل صلاحيات التقويم والاجتماعات لحسابك. ${errBody ? '' : ''}`
      );
    }

    const meetData = (await meetRes.json()) as { meetingUri?: string };
    meetUrl = meetData.meetingUri;

    if (meetUrl && googleEventId) {
      await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
          googleEventId
        )}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            location: meetUrl,
            description: `حصة مباشرة عبر ${subjectLabel}\nرابط Google Meet: ${meetUrl}`
          })
        }
      ).catch(() => {
        // Non-fatal if calendar patch fails
      });
    }
  }

  if (!meetUrl) {
    throw new Error('لم يتمكن Google Meet من إرجاع رابط اجتماع صالح.');
  }

  return { meetUrl, googleEventId };
}

export async function deleteGoogleCalendarEvent(
  googleEventId: string
): Promise<boolean> {
  const token = cachedAccessToken;
  if (!token || !googleEventId) return false;

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
      googleEventId
    )}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  );
  return res.ok || res.status === 404 || res.status === 410;
}
