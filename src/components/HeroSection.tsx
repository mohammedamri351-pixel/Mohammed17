import React, { useState } from 'react';
import {
  BookOpen,
  Plus,
  CheckCircle2,
  Bell,
  Video,
  FileCheck2,
  Users,
  Calendar,
  Clock,
  ExternalLink
} from 'lucide-react';
import { MeetSession, PageId, UserSession } from '../types';
import { sanitizeMeetUrl } from './CalendarSection';

interface HeroSectionProps {
  user: UserSession;
  totalActivities: number;
  completedCount: number;
  submissionsCount: number;
  studentsCount: number;
  messagesCount: number;
  meetsCount: number;
  nextMeet: MeetSession | null;
  onNavigate: (page: PageId) => void;
  onOpenAddActivity: () => void;
  onOpenSubmissions: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  user,
  totalActivities,
  completedCount,
  submissionsCount,
  studentsCount,
  messagesCount,
  meetsCount,
  nextMeet,
  onNavigate,
  onOpenAddActivity,
  onOpenSubmissions
}) => {
  const [imgError, setImgError] = useState(false);

  const isTeacher = user.role === 'teacher';

  return (
    <section id="home" className="pt-8 pb-12 sm:pt-12 sm:pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Two-column balanced split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Primary Text Content */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-sky-400 font-medium">
              <span>الصف السابع · الفصل الدراسي الأول</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-300">المنهج العماني الشامل</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold font-display text-white leading-tight text-balance">
              {isTeacher
                ? 'أهلاً بك أيها المعلم في منصة محمد'
                : `أهلاً بك يا ${user.name}`}
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              {isTeacher
                ? 'لوحة متكاملة لإدارة الأنشطة والاختبارات، متابعة قائمة الطلاب وإجاباتهم، وإرسال التنبيهات، وجدولة الحصص المباشرة عبر Google Meet.'
                : 'منصتك التعليمية التفاعلية للصف السابع - الفصل الدراسي الأول وفق المنهج العماني. انتقل عبر القائمة العلوية لحل الأنشطة، قراءة التنبيهات، وحضور الحصص المباشرة.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('activities')}
                className="min-h-[44px] px-6 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm sm:text-base rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>صفحة الأنشطة</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="min-h-[44px] px-5 py-2.5 bg-[#131D33] hover:bg-[#192642] border border-sky-500/40 text-sky-300 hover:text-sky-200 font-semibold text-sm sm:text-base rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Video className="w-4 h-4 shrink-0" />
                <span>{isTeacher ? 'إدارة الحصص المباشرة' : 'جدول الحصص المباشرة'}</span>
              </button>

              {isTeacher && (
                <>
                  <button
                    type="button"
                    onClick={onOpenAddActivity}
                    className="min-h-[44px] px-5 py-2.5 bg-[#11192C] hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm sm:text-base rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <Plus className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>إضافة نشاط جديد</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenSubmissions}
                    className="min-h-[44px] px-5 py-2.5 bg-[#11192C] hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm sm:text-base rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <FileCheck2 className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>إجابات الطلاب ({submissionsCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('students')}
                    className="min-h-[44px] px-5 py-2.5 bg-[#11192C] hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm sm:text-base rounded-xl transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <Users className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>الطلاب ({studentsCount})</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Visual Frame */}
          <div className="lg:col-span-5">
            <div className="h-64 sm:h-72 lg:h-full min-h-[260px] rounded-2xl overflow-hidden border border-slate-800 bg-[#0F172A] relative">
              {!imgError ? (
                <img
                  src="/src/assets/images/hero_educational_platform_1796049168324.jpg"
                  alt="رسم هندسي تعليمي يرمز إلى منصة محمد التعليمية"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0F172A] via-[#13203A] to-[#0B1120]">
                  <BookOpen className="w-12 h-12 text-sky-400 mb-3" />
                  <p className="font-display font-bold text-lg text-white">منصة محمد التعليمية</p>
                  <p className="text-xs text-slate-400 mt-1">الصف السابع · المنهج العماني</p>
                </div>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1120]/60 via-transparent to-transparent"
              />
            </div>
          </div>
        </div>

        {/* Next Upcoming Live Class Spotlight */}
        {nextMeet && (
          <div className="bg-[#11192C] border border-sky-500/40 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-sky-400">
                <Video className="w-4 h-4 shrink-0" />
                <span>الحصة المباشرة القادمة</span>
                {nextMeet.subject && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-sky-200">{nextMeet.subject}</span>
                  </>
                )}
              </div>
              <h2 className="text-xl font-bold font-display text-white">
                {nextMeet.title}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-mono-num">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  {nextMeet.dateKey}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-400" />
                  {nextMeet.time}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href={sanitizeMeetUrl(nextMeet.meetUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm rounded-xl transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Video className="w-4 h-4 shrink-0" />
                <span>الدخول إلى الحصة</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>

              <button
                type="button"
                onClick={() => onNavigate('schedule')}
                className="min-h-[44px] px-4 py-2.5 bg-[#16213A] hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
              >
                عرض جميع الحصص
              </button>
            </div>
          </div>
        )}

        {/* Full-Width 4-Column Quick Access Statistics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('activities')}
            className="bg-[#11192C] hover:border-sky-500/50 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-2 text-right transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between w-full text-slate-400 text-xs sm:text-sm">
              <span>الأنشطة المتاحة</span>
              <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold font-display text-white font-mono-num">
              {totalActivities}
            </p>
          </button>

          <button
            type="button"
            onClick={() => (isTeacher ? onNavigate('students') : onNavigate('activities'))}
            className="bg-[#11192C] hover:border-sky-500/50 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-2 text-right transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between w-full text-slate-400 text-xs sm:text-sm">
              <span>{isTeacher ? 'الطلاب المسجلون' : 'الأنشطة المرسلة'}</span>
              {isTeacher ? (
                <Users className="w-4 h-4 text-sky-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
              )}
            </div>
            <p className="text-2xl sm:text-3xl font-bold font-display text-white font-mono-num">
              {isTeacher ? studentsCount : completedCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('messages')}
            className="bg-[#11192C] hover:border-sky-500/50 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-2 text-right transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between w-full text-slate-400 text-xs sm:text-sm">
              <span>الرسائل والتنبيهات</span>
              <Bell className="w-4 h-4 text-sky-400 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold font-display text-white font-mono-num">
              {messagesCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('schedule')}
            className="bg-[#11192C] hover:border-sky-500/50 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-2 text-right transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between w-full text-slate-400 text-xs sm:text-sm">
              <span>جدول الحصص المباشرة</span>
              <Video className="w-4 h-4 text-sky-400 shrink-0" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold font-display text-white font-mono-num">
              {meetsCount}
            </p>
          </button>
        </div>
      </div>
    </section>
  );
};
