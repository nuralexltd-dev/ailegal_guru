import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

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

const googleProvider = new GoogleAuthProvider();

export async function signInWithGoogle(): Promise<string> {
  const result = await signInWithPopup(auth, googleProvider);
  const idToken = await result.user.getIdToken();
  return idToken;
}
