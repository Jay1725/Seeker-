import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  MessageSquareText,
  FileText,
  LayoutTemplate,
  BriefcaseBusiness,
  Compass,
  User,
  Settings,
  ShieldCheck,
  HelpCircle,
  LogOut,
  Menu,
  X,
  ArrowRight,
  ChevronRight,
  FilePenLine,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { AccountRoute, AppRoute, PrimaryRoute } from '../../types/seeker';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { SeekerLogo } from '../ui/SeekerLogo';

const SIDEBAR_STORAGE_KEY = 'seeker_sidebar_collapsed';

interface NavItem<T extends AppRoute> {
  id: T;
  label: string;
  icon: React.ReactNode;
}

const PRIMARY_NAV_ITEMS: NavItem<PrimaryRoute>[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4 shrink-0" /> },
  {
    id: 'builder',
    label: 'AI Resume Builder',
    icon: <MessageSquareText className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'editor',
    label: 'Resume Editor',
    icon: <FilePenLine className="h-4 w-4 shrink-0" />,
  },
  { id: 'resumes', label: 'My Resumes', icon: <FileText className="h-4 w-4 shrink-0" /> },
  { id: 'templates', label: 'Templates', icon: <LayoutTemplate className="h-4 w-4 shrink-0" /> },
  {
    id: 'job-matching',
    label: 'Job Matching',
    icon: <BriefcaseBusiness className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'assistant',
    label: 'AI Career Assistant',
    icon: <Compass className="h-4 w-4 shrink-0" />,
  },
];

const ACCOUNT_NAV_ITEMS: NavItem<AccountRoute>[] = [
  { id: 'profile', label: 'Profile', icon: <User className="h-4 w-4 shrink-0" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4 shrink-0" /> },
  {
    id: 'privacy',
    label: 'Privacy & Security',
    icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
  },
  { id: 'help', label: 'Help Centre', icon: <HelpCircle className="h-4 w-4 shrink-0" /> },
];

const ROUTE_LABELS: Record<AppRoute, string> = {
  dashboard: 'Dashboard',
  builder: 'AI Resume Builder',
  editor: 'Resume Editor',
  resumes: 'My Resumes',
  templates: 'Templates',
  'job-matching': 'Job Matching',
  assistant: 'AI Career Assistant',
  profile: 'Profile',
  settings: 'Settings',
  privacy: 'Privacy & Security',
  help: 'Help Centre',
};

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSignOut: () => Promise<void>;
  userName: string;
  userEmail: string;
  children: React.ReactNode;
}

export function AppShell({
  activeRoute,
  onNavigate,
  onSignOut,
  userName,
  userEmail,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return (
        typeof window !== 'undefined' &&
        window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
      );
    } catch {
      return false;
    }
  });
  const [tooltip, setTooltip] = useState<{ label: string; top: number } | null>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const toggleDesktopSidebar = () => {
    setTooltip(null);
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const handleSelectRoute = (route: AppRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
    setSessionNotice(null);
  };

  const showCollapsedTooltip = (label: string, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
    });
  };

  const initials =
    userName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'S';

  const renderSidebar = (isCollapsed: boolean, isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col bg-white">
      {isCollapsed && !isMobileDrawer ? (
        <div className="flex flex-col items-center gap-2 py-3 px-2 border-b border-[#E3E8EF]">
          <button
            type="button"
            onClick={() => handleSelectRoute('dashboard')}
            onMouseEnter={(e) => showCollapsedTooltip('Seeker Dashboard', e.currentTarget)}
            onMouseLeave={() => setTooltip(null)}
            onFocus={(e) => showCollapsedTooltip('Seeker Dashboard', e.currentTarget)}
            onBlur={() => setTooltip(null)}
            aria-label="Seeker Dashboard"
            className="flex h-9 w-9 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] cursor-pointer"
          >
            <SeekerLogo compact />
          </button>

          <button
            type="button"
            onClick={toggleDesktopSidebar}
            onMouseEnter={(e) => showCollapsedTooltip('Expand sidebar', e.currentTarget)}
            onMouseLeave={() => setTooltip(null)}
            onFocus={(e) => showCollapsedTooltip('Expand sidebar', e.currentTarget)}
            onBlur={() => setTooltip(null)}
            aria-label="Expand sidebar"
            aria-expanded={false}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F5F8] hover:text-[#142B4A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="flex h-16 items-center justify-between px-4 border-b border-[#E3E8EF]">
          <button
            type="button"
            onClick={() => handleSelectRoute('dashboard')}
            className="flex items-center text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] rounded-lg cursor-pointer px-1"
          >
            <SeekerLogo />
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F5F8] hover:text-[#172536] cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleDesktopSidebar}
              aria-label="Collapse sidebar"
              aria-expanded={true}
              title="Collapse sidebar"
              className="hidden lg:flex h-9 w-9 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F3F5F8] hover:text-[#142B4A] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      <nav
        className={`flex-1 overflow-y-auto py-5 space-y-6 ${isCollapsed ? 'px-2' : 'px-3'}`}
        aria-label="Main navigation"
      >
        <div>
          {!isCollapsed && (
            <p className="px-3 mb-2 text-xs font-medium text-[#6B7280]">Workspace</p>
          )}
          <ul className="space-y-1">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectRoute(item.id)}
                    onMouseEnter={(e) => {
                      if (isCollapsed) showCollapsedTooltip(item.label, e.currentTarget);
                    }}
                    onMouseLeave={() => {
                      if (isCollapsed) setTooltip(null);
                    }}
                    onFocus={(e) => {
                      if (isCollapsed) showCollapsedTooltip(item.label, e.currentTarget);
                    }}
                    onBlur={() => {
                      if (isCollapsed) setTooltip(null);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center rounded-lg min-h-[42px] text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] ${
                      isCollapsed ? 'justify-center px-0' : 'gap-3 px-3'
                    } ${
                      isActive
                        ? 'bg-[#142B4A] text-white'
                        : 'text-[#4B5869] hover:bg-[#F3F5F8] hover:text-[#172536]'
                    }`}
                  >
                    <span className={isActive ? 'text-white' : 'text-[#6B7280]'}>
                      {item.icon}
                    </span>
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="pt-4 border-t border-[#E3E8EF]">
          {!isCollapsed && (
            <p className="px-3 mb-2 text-xs font-medium text-[#6B7280]">Account</p>
          )}
          <ul className="space-y-1">
            {ACCOUNT_NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectRoute(item.id)}
                    onMouseEnter={(e) => {
                      if (isCollapsed) showCollapsedTooltip(item.label, e.currentTarget);
                    }}
                    onMouseLeave={() => {
                      if (isCollapsed) setTooltip(null);
                    }}
                    onFocus={(e) => {
                      if (isCollapsed) showCollapsedTooltip(item.label, e.currentTarget);
                    }}
                    onBlur={() => {
                      if (isCollapsed) setTooltip(null);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center rounded-lg min-h-[42px] text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] ${
                      isCollapsed ? 'justify-center px-0' : 'gap-3 px-3'
                    } ${
                      isActive
                        ? 'bg-[#142B4A] text-white'
                        : 'text-[#4B5869] hover:bg-[#F3F5F8] hover:text-[#172536]'
                    }`}
                  >
                    <span className={isActive ? 'text-white' : 'text-[#6B7280]'}>
                      {item.icon}
                    </span>
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </button>
                </li>
              );
            })}
            <li>
              <button
                type="button"
                onClick={() => setLogoutModalOpen(true)}
                onMouseEnter={(e) => {
                  if (isCollapsed) showCollapsedTooltip('Log out', e.currentTarget);
                }}
                onMouseLeave={() => {
                  if (isCollapsed) setTooltip(null);
                }}
                onFocus={(e) => {
                  if (isCollapsed) showCollapsedTooltip('Log out', e.currentTarget);
                }}
                onBlur={() => {
                  if (isCollapsed) setTooltip(null);
                }}
                aria-label={isCollapsed ? 'Log out' : undefined}
                className={`w-full flex items-center rounded-lg min-h-[42px] text-sm font-medium text-[#6B7280] hover:bg-[#FEF2F2] hover:text-[#B91C1C] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] ${
                  isCollapsed ? 'justify-center px-0' : 'gap-3 px-3'
                }`}
              >
                <LogOut className="h-4 w-4 shrink-0" />
                {!isCollapsed && <span className="truncate">Log out</span>}
              </button>
            </li>
          </ul>
        </div>
      </nav>

      <div className={`border-t border-[#E3E8EF] ${isCollapsed ? 'p-2.5' : 'p-4'}`}>
        <button
          type="button"
          onClick={() => handleSelectRoute('profile')}
          onMouseEnter={(e) => {
            if (isCollapsed) {
              showCollapsedTooltip(userName || userEmail || 'Profile', e.currentTarget);
            }
          }}
          onMouseLeave={() => {
            if (isCollapsed) setTooltip(null);
          }}
          onFocus={(e) => {
            if (isCollapsed) {
              showCollapsedTooltip(userName || userEmail || 'Profile', e.currentTarget);
            }
          }}
          onBlur={() => {
            if (isCollapsed) setTooltip(null);
          }}
          aria-label={isCollapsed ? `Profile (${userName || 'Workspace User'})` : undefined}
          className={`w-full flex items-center rounded-lg hover:bg-[#F3F5F8] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A] ${
            isCollapsed ? 'justify-center p-1.5' : 'gap-3 p-2 text-left'
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#142B4A] text-xs font-semibold text-white">
            {initials}
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#172536] truncate">
                {userName || 'Workspace User'}
              </p>
              <p className="text-xs text-[#6B7280] truncate">
                {userEmail || 'Local workspace'}
              </p>
            </div>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F3F5F8] text-[#172536]">
      {/* Desktop Collapsible Persistent Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-[#E3E8EF] bg-white sticky top-0 h-screen transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebar(sidebarCollapsed, false)}
      </aside>

      {/* Unclipped Fixed Tooltip for Collapsed Desktop Sidebar */}
      {sidebarCollapsed && tooltip && (
        <div
          role="tooltip"
          style={{ top: `${tooltip.top}px` }}
          className="hidden lg:block fixed left-[78px] -translate-y-1/2 z-50 pointer-events-none rounded-md bg-[#142B4A] px-2.5 py-1.5 text-xs font-medium text-white shadow-md whitespace-nowrap"
        >
          {tooltip.label}
        </div>
      )}

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#172536]/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full border-r border-[#E3E8EF] bg-white shadow-xl">
            {renderSidebar(false, true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E3E8EF] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden flex h-11 w-11 -ml-2 items-center justify-center rounded-lg text-[#172536] hover:bg-[#F3F5F8] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B4A]"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <button
                type="button"
                onClick={() => handleSelectRoute('dashboard')}
                className="font-medium text-[#6B7280] hover:text-[#172536] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Seeker
              </button>
              <ChevronRight className="h-4 w-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
              <span className="font-semibold text-[#172536] truncate">
                {ROUTE_LABELS[activeRoute]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeRoute !== 'builder' && activeRoute !== 'editor' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleSelectRoute('builder')}
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                <span className="hidden sm:inline">Build My Resume with AI</span>
                <span className="sm:hidden">Build CV</span>
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-[1400px] space-y-6">
            {sessionNotice && (
              <div className="rounded-xl border border-[#CBD8E6] bg-[#F0F4F8] px-4 py-3 text-sm text-[#142B4A] flex items-center justify-between gap-3">
                <span>{sessionNotice}</span>
                <button
                  type="button"
                  onClick={() => setSessionNotice(null)}
                  className="text-xs font-medium underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>

      <Modal
        isOpen={logoutModalOpen}
        onClose={() => !signingOut && setLogoutModalOpen(false)}
        title="Sign out of Seeker"
        description="Your saved resumes and conversations remain safely stored in your account."
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setLogoutModalOpen(false)}
              disabled={signingOut}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  await onSignOut();
                  setLogoutModalOpen(false);
                } catch {
                  setLogoutModalOpen(false);
                  setSessionNotice('Unable to sign out right now. Please try again.');
                } finally {
                  setSigningOut(false);
                }
              }}
            >
              Sign out
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#6B7280] leading-relaxed">
          Are you sure you want to end your current Seeker session?
        </p>
      </Modal>
    </div>
  );
}
