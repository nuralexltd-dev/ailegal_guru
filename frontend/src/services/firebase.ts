/**
 * firebase.ts — Firebase SDK initialization and Google Analytics helper functions.
 *
 * Initializes Firebase app, Auth, and Analytics. Exports thin wrappers around
 * the Firebase Analytics SDK so callers don't need to import the analytics
 * instance directly.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getAnalytics, logEvent as firebaseLogEvent, setUserId, setUserProperties } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyC_m3Nm_auq-08T9N1IVshARdniz4rjbnU",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "d23ai-d3862.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "d23ai-d3862",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "d23ai-d3862.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "40871333220",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:40871333220:web:6d9824ca4efc516595fe71",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-KW5WTP2ZPJ",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const analytics = getAnalytics(app);

const googleProvider = new GoogleAuthProvider();

export async function signInWithGoogle(): Promise<string> {
  const result = await signInWithPopup(auth, googleProvider);
  const idToken = await result.user.getIdToken();
  return idToken;
}

// ── Google Analytics (GA4) Helper Functions ──
// All events flow to Firebase Analytics → GA4 dashboard under the
// measurement ID configured above (G-KW5WTP2ZPJ).

/** Log a page_view event with path and title (used by usePageViewTracking hook). */
export function logPageView(pagePath: string, pageTitle: string) {
  firebaseLogEvent(analytics, 'page_view', {
    page_path: pagePath,
    page_title: pageTitle,
  });
}

/** Log a screen_view event (mirrors mobile SDK screen tracking). */
export function logScreenView(screenName: string) {
  firebaseLogEvent(analytics, 'screen_view', {
    firebase_screen: screenName,
    firebase_screen_class: screenName,
  });
}

/** Log any custom event (e.g. chat_message_sent, search, bookmark_toggled). */
export function logCustomEvent(eventName: string, params?: Record<string, string | number | boolean>) {
  firebaseLogEvent(analytics, eventName, params);
}

/** Associate analytics events with a user ID (set null on logout). */
export function setAnalyticsUserId(userId: string | null) {
  setUserId(analytics, userId);
}

/** Set user properties for audience segmentation (e.g. app_language). */
export function setAnalyticsUserProperties(properties: Record<string, string>) {
  setUserProperties(analytics, properties);
}
