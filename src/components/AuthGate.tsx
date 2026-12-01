import React, { useEffect, useState } from 'react';
import {
  GraduationCap,
  ShieldCheck,
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  BookOpen
} from 'lucide-react';
import { UserRole, UserSession } from '../types';
import {
  getAuthStatus,
  loginStudent,
  loginTeacher,
  setupTeacherPasscode
} from '../api/platformApi';

interface AuthGateProps {
  onAuthenticated: (session: UserSession, token: string) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onAuthenticated }) => {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [teacherConfigured, setTeacherConfigured] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    getAuthStatus()
      .then((res) => {
        if (active) setTeacherConfigured(res.teacherConfigured);
      })
      .catch(() => {
        // default to login form
      });
    return () => {
      active = false;
    };
  }, []);

  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role);
    setErrorMsg(null);
  };

  const handleTeacherSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setErrorMsg('يرجى إدخال كلمة مرور المعلم.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const result = teacherConfigured
        ? await loginTeacher(password)
        : await setupTeacherPasscode(password);
      onAuthenticated(result.user, result.token);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'كلمة المرور غير صحيحة. يرجى التأكد والمحاولة مرة أخرى.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = studentName.trim();
    if (!cleaned) {
      setErrorMsg('يرجى كتابة اسمك للدخول إلى المنصة.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await loginStudent(cleaned);
      onAuthenticated(result.user, result.token);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذر تسجيل الدخول حالياً، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Subtle architectural blueprint grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 20%, rgba(56, 189, 248, 0.14), transparent 55%), linear-gradient(to right, rgba(148, 163, 184, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.06) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 48px 48px, 48px 48px'
        }}
      />

      <main className="relative z-10 w-full max-w-lg bg-[#11192C] border border-slate-800 rounded-2xl p-6 sm:p-10 shadow-2xl shadow-black/40">
        {/* Header / Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/25 text-sky-400 mb-4">
            <BookOpen className="w-6 h-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display text-white mb-2">
            منصة محمد
          </h1>
          <p className="text-sm sm:text-base text-slate-400">
            المنهج العماني · الصف السابع (الفصل الدراسي الأول)
          </p>
        </div>

        {/* Role Question */}
        <div className="mb-6">
          <h2 className="text-lg font-semibold font-display text-slate-100 text-center mb-4">
            هل أنت معلم أم طالب؟
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => handleRoleSelect('teacher')}
              aria-pressed={selectedRole === 'teacher'}
              className={`min-h-[56px] px-4 py-3.5 rounded-xl border text-base font-semibold transition-all duration-150 flex items-center justify-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                selectedRole === 'teacher'
                  ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                  : 'bg-[#0D1424] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <span className="whitespace-nowrap">معلم</span>
            </button>

            <button
              type="button"
              onClick={() => handleRoleSelect('student')}
              aria-pressed={selectedRole === 'student'}
              className={`min-h-[56px] px-4 py-3.5 rounded-xl border text-base font-semibold transition-all duration-150 flex items-center justify-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                selectedRole === 'student'
                  ? 'bg-sky-500/15 border-sky-400 text-sky-300'
                  : 'bg-[#0D1424] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              <GraduationCap className="w-5 h-5 shrink-0" />
              <span className="whitespace-nowrap">طالب</span>
            </button>
          </div>
        </div>

        {/* Dynamic Auth Form */}
        {selectedRole === 'teacher' && (
          <form onSubmit={handleTeacherSubmit} className="space-y-4 pt-4 border-t border-slate-800/80">
            {!teacherConfigured && (
              <p className="text-xs sm:text-sm text-sky-300 bg-sky-950/50 border border-sky-500/30 rounded-xl px-4 py-3">
                التشغيل الأول: أدخل كلمة مرور المعلم المعتمدة لحفظها وتفعيل الدخول المتزامن من جميع أجهزتك.
              </p>
            )}

            <div>
              <label
                htmlFor="teacher-password"
                className="block text-sm font-medium text-slate-300 mb-2"
              >
                {teacherConfigured ? 'كلمة مرور المعلم' : 'تعيين كلمة مرور المعلم'}
              </label>
              <div className="relative">
                <input
                  id="teacher-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder={
                    teacherConfigured
                      ? 'أدخل كلمة المرور'
                      : 'أدخل كلمة مرور المعلم (4 أحرف على الأقل)'
                  }
                  autoFocus
                  className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-3 pl-11 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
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
              disabled={isSubmitting}
              className="w-full min-h-[48px] bg-sky-500 hover:bg-sky-400 disabled:bg-sky-700 text-slate-950 font-bold rounded-xl px-5 py-3 transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <span>
                {isSubmitting
                  ? 'جاري التحقق...'
                  : teacherConfigured
                    ? 'دخول بصلاحيات المعلم'
                    : 'حفظ والدخول بصلاحيات المعلم'}
              </span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </form>
        )}

        {selectedRole === 'student' && (
          <form onSubmit={handleStudentSubmit} className="space-y-4 pt-4 border-t border-slate-800/80">
            <div>
              <label
                htmlFor="student-name"
                className="block text-sm font-medium text-slate-300 mb-2"
              >
                اكتب اسمك
              </label>
              <input
                id="student-name"
                type="text"
                value={studentName}
                onChange={(e) => {
                  setStudentName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="مثال: أحمد محمد"
                autoFocus
                className="w-full bg-[#0B1120] border border-slate-700 focus:border-sky-400 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 transition-colors"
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
              disabled={isSubmitting}
              className="w-full min-h-[48px] bg-sky-500 hover:bg-sky-400 disabled:bg-sky-700 text-slate-950 font-bold rounded-xl px-5 py-3 transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              <span>{isSubmitting ? 'جاري الدخول...' : 'دخول'}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </form>
        )}
      </main>
    </div>
  );
};
