import type { AppRoute } from '../types/seeker';

export type PublicRoutePath =
  | '/'
  | '/login'
  | '/signup'
  | '/forgot-password'
  | '/reset-password'
  | '/verify-email'
  | '/privacy-policy'
  | '/terms';

export type ProtectedRoutePath =
  | '/dashboard'
  | '/builder'
  | '/builder/review'
  | '/editor'
  | '/resumes'
  | '/templates'
  | '/job-matching'
  | '/assistant'
  | '/profile'
  | '/settings'
  | '/privacy'
  | '/help';

export type AnyRoutePath = PublicRoutePath | ProtectedRoutePath;

export interface ParsedLocation {
  path: AnyRoutePath;
  oobCode: string | null;
  actionMode: string | null;
  isNotFound: boolean;
}

const PROTECTED_PATH_TO_APP_ROUTE: Record<ProtectedRoutePath, AppRoute> = {
  '/dashboard': 'dashboard',
  '/builder': 'builder',
  '/builder/review': 'builder',
  '/editor': 'editor',
  '/resumes': 'resumes',
  '/templates': 'templates',
  '/job-matching': 'job-matching',
  '/assistant': 'assistant',
  '/profile': 'profile',
  '/settings': 'settings',
  '/privacy': 'privacy',
  '/help': 'help',
};

const APP_ROUTE_TO_PATH: Record<AppRoute, ProtectedRoutePath> = {
  dashboard: '/dashboard',
  builder: '/builder',
  editor: '/editor',
  resumes: '/resumes',
  templates: '/templates',
  'job-matching': '/job-matching',
  assistant: '/assistant',
  profile: '/profile',
  settings: '/settings',
  privacy: '/privacy',
  help: '/help',
};

const PUBLIC_PATHS = new Set<string>([
  '/',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/privacy-policy',
  '/terms',
]);

export function isPublicRoutePath(path: string): path is PublicRoutePath {
  return PUBLIC_PATHS.has(path);
}

export function isProtectedRoutePath(path: string): path is ProtectedRoutePath {
  return path in PROTECTED_PATH_TO_APP_ROUTE;
}

export function pathToAppRoute(
  path: AnyRoutePath
): { route: AppRoute; builderStep: 'chat' | 'review' } {
  if (path === '/builder/review') {
    return { route: 'builder', builderStep: 'review' };
  }
  if (isProtectedRoutePath(path)) {
    return { route: PROTECTED_PATH_TO_APP_ROUTE[path], builderStep: 'chat' };
  }
  return { route: 'dashboard', builderStep: 'chat' };
}

export function appRouteToPath(
  route: AppRoute,
  builderStep: 'chat' | 'review' = 'chat'
): ProtectedRoutePath {
  if (route === 'builder' && builderStep === 'review') {
    return '/builder/review';
  }
  return APP_ROUTE_TO_PATH[route];
}

export function parseCurrentLocation(): ParsedLocation {
  if (typeof window === 'undefined') {
    return { path: '/', oobCode: null, actionMode: null, isNotFound: false };
  }

  const rawPathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const actionMode = params.get('mode');
  const oobCode = params.get('oobCode');

  if (actionMode === 'resetPassword' && oobCode) {
    return { path: '/reset-password', oobCode, actionMode, isNotFound: false };
  }
  if (actionMode === 'verifyEmail' && oobCode) {
    return { path: '/verify-email', oobCode, actionMode, isNotFound: false };
  }

  if (isPublicRoutePath(rawPathname) || isProtectedRoutePath(rawPathname)) {
    return { path: rawPathname, oobCode, actionMode, isNotFound: false };
  }

  return { path: '/', oobCode, actionMode, isNotFound: true };
}

export function pushRoutePath(
  path: AnyRoutePath,
  options: { replace?: boolean; preserveQuery?: boolean } = {}
): void {
  if (typeof window === 'undefined') return;
  const currentPathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const targetUrl = options.preserveQuery ? `${path}${window.location.search}` : path;

  if (currentPathname === path && !options.preserveQuery && !window.location.search) {
    return;
  }

  if (options.replace) {
    window.history.replaceState(null, '', targetUrl);
  } else {
    window.history.pushState(null, '', targetUrl);
  }
}
