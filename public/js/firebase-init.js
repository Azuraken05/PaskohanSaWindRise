import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import {
  getAuth,
  connectAuthEmulator
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  getFirestore,
  connectFirestoreEmulator
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app-check.js";

import {
  firebaseConfig,
  RECAPTCHA_ENTERPRISE_SITE_KEY,
  APP_CHECK_DEBUG_TOKEN,
  USE_EMULATORS
} from "./firebase-config.js";

const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

export const isConfigured =
  Boolean(firebaseConfig?.apiKey) &&
  !firebaseConfig.apiKey.startsWith("REPLACE_WITH_") &&
  Boolean(firebaseConfig?.projectId) &&
  !firebaseConfig.projectId.startsWith("REPLACE_WITH_");

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let appCheck = null;

if (isLocalhost && APP_CHECK_DEBUG_TOKEN) {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = APP_CHECK_DEBUG_TOKEN;
}

if (
  isConfigured &&
  RECAPTCHA_ENTERPRISE_SITE_KEY &&
  !RECAPTCHA_ENTERPRISE_SITE_KEY.startsWith("REPLACE_WITH_")
) {
  try {
    appCheck = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE_SITE_KEY),
      isTokenAutoRefreshEnabled: true
    });
  } catch (err) {
    console.warn("App Check initialization skipped:", err);
  }
}

if (USE_EMULATORS && isLocalhost) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

export { app, auth, db, appCheck };
