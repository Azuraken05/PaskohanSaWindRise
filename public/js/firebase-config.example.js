/**
 * Example Firebase configuration for Community Christmas Tree.
 * Copy this file to `public/js/firebase-config.js` and fill in your project values.
 * Never commit `public/js/firebase-config.js` with real credentials or UIDs.
 */
export const firebaseConfig = {
  apiKey: "REPLACE_WITH_API_KEY",
  authDomain: "REPLACE_WITH_PROJECT_ID.firebaseapp.com",
  projectId: "REPLACE_WITH_PROJECT_ID",
  storageBucket: "REPLACE_WITH_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "REPLACE_WITH_MESSAGING_SENDER_ID",
  appId: "REPLACE_WITH_APP_ID"
};

/**
 * Your personal Google Sign-In UID (must also be updated in firestore.rules).
 */
export const ADMIN_UID = "REPLACE_WITH_ADMIN_UID";

/**
 * reCAPTCHA Enterprise site key from Google Cloud / Firebase App Check.
 */
export const RECAPTCHA_ENTERPRISE_SITE_KEY = "REPLACE_WITH_RECAPTCHA_ENTERPRISE_SITE_KEY";

/**
 * Localhost App Check debug token option:
 * - false: disabled (default)
 * - true: auto-generate a debug token in the browser console on localhost
 * - "your-debug-token-uuid": use a registered debug token string on localhost
 */
export const APP_CHECK_DEBUG_TOKEN = false;

/**
 * Set to true to connect Auth & Firestore to local Firebase Emulators on localhost.
 */
export const USE_EMULATORS = false;
