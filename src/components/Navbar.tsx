import React, { useState } from 'react';
import {
  LogOut,
  Menu,
  X,
  Home,
  BookOpen,
  Users,
  Bell,
  Video,
  Calendar
} from 'lucide-react';
import { PageId, UserRole } from '../types';

interface NavbarProps {
  role: UserRole;
  activePage: PageId;
  unreadMessagesCount?: number;
  onNavigate: (page: PageId) => void;
  onLogout: () => void;
}

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  role,
  activePage,
  unreadMessagesCount = 0,
  onNavigate,
  onLogout
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'activities', label: 'الأنشطة', icon: BookOpen },
    ...(role === 'teacher'
      ? [{ id: 'students' as PageId, label: 'الطلاب', icon: Users }]
      : []),
    {
      id: 'messages',
      label: 'الرسائل والتنبيهات',
      icon: Bell,
      badge: role === 'student' && unreadMessagesCount > 0 ? unreadMessagesCount : undefined
    },
    { id: 'schedule', label: 'جدول الحصص', icon: Video },
    { id: 'calendar', label: 'التقويم', icon: Calendar }
  ];

  const handleSelectPage = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#0B1120]/95 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelectPage('home')}
          className="text-lg sm:text-xl font-bold font-display text-white hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          منصة محمد
        </button>

        {/* Desktop Single-Line Navigation */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden lg:flex items-center gap-1.5 text-sm font-medium"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-3 py-2 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-sky-500/15 text-sky-300 font-bold border border-sky-500/40'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="font-mono-num text-xs bg-sky-500 text-slate-950 font-bold px-1.5 py-0.5 rounded-md leading-none">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Primary Action + Mobile/Tablet Menu Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-slate-200 bg-[#11192C] border border-slate-700 hover:border-sky-500/60 hover:text-white rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <LogOut className="w-4 h-4 text-sky-400 shrink-0" />
            <span>تسجيل الخروج</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden min-h-[40px] min-w-[40px] rounded-lg bg-[#11192C] border border-slate-700 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Tablet / Mobile Dropdown Navigation */}
      {mobileMenuOpen && (
        <nav
          aria-label="قائمة الجوال والتابلت"
          className="lg:hidden bg-[#0F172A] border-b border-slate-800 px-4 py-3 flex flex-col gap-1.5 shadow-xl"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-sky-500/15 text-sky-300 font-bold border border-sky-500/40'
                    : 'text-slate-200 hover:bg-slate-800/70 hover:text-sky-300 border border-transparent'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono-num text-xs bg-sky-500 text-slate-950 font-bold px-2 py-0.5 rounded-md">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
