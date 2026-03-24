/**
 * useAnalytics.ts — React hook for automatic Google Analytics page view tracking.
 *
 * Listens to React Router location changes and logs both a `page_view` and
 * `screen_view` event to Firebase Analytics on every navigation.
 *
 * Usage: render <AnalyticsTracker /> inside each <BrowserRouter> in App.tsx.
 */

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { logPageView, logScreenView } from '../services/firebase';

/** Maps static routes to human-readable screen names for GA4. */
const routeToScreenName: Record<string, string> = {
  '/': 'Home',
  '/legal': 'LegalKnowledge',
  '/chat': 'AIChat',
  '/login': 'Login',
  '/register': 'Register',
  '/lawyers': 'LawyerDirectory',
  '/documents': 'Documents',
  '/admin/login': 'AdminLogin',
};

/** Resolves a pathname to its analytics screen name, handling dynamic routes. */
function getScreenName(pathname: string): string {
  if (routeToScreenName[pathname]) return routeToScreenName[pathname];
  if (pathname.startsWith('/legal/')) return 'SectionDetail';
  if (pathname.startsWith('/lawyers/')) return 'LawyerProfile';
  if (pathname.startsWith('/documents/')) return 'DocumentFill';
  if (pathname.startsWith('/admin')) return 'Admin';
  return 'Unknown';
}

/**
 * Hook that automatically logs page_view and screen_view events
 * whenever the React Router pathname changes.
 */
export function usePageViewTracking() {
  const location = useLocation();

  useEffect(() => {
    const screenName = getScreenName(location.pathname);
    logPageView(location.pathname, screenName);
    logScreenView(screenName);
  }, [location.pathname]);
}
