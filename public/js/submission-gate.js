import { signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

import { auth, db, isConfigured } from "./firebase-init.js";

const LOCAL_SUBMISSION_KEY = "cct_submitted_v1";

/**
 * Single module responsible for enforcing one submission per visitor.
 * Invite-code gating can be added here later without touching editor UI code.
 */

export function getLocalSubmission() {
  try {
    const raw = localStorage.getItem(LOCAL_SUBMISSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setLocalSubmission(record) {
  try {
    localStorage.setItem(LOCAL_SUBMISSION_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalSubmission() {
  localStorage.removeItem(LOCAL_SUBMISSION_KEY);
}

/**
 * Check whether the event is currently open for submissions (settings/event).
 * Defaults to open if settings/event does not exist yet.
 */
export async function checkEventOpen() {
  if (!isConfigured) return true;
  try {
    const snap = await getDoc(doc(db, "settings", "event"));
    if (!snap.exists()) return true;
    const data = snap.data();
    return data.open !== false;
  } catch {
    return true;
  }
}

/**
 * Check whether this visitor already has an active submission.
 * If an admin deleted their Firestore document, clears the local flag so they can draw again.
 */
export async function checkExistingSubmission() {
  const local = getLocalSubmission();
  const currentUser = auth.currentUser;

  if (isConfigured && currentUser) {
    try {
      const snap = await getDoc(doc(db, "submissions", currentUser.uid));
      if (snap.exists()) {
        const data = snap.data();
        const record = {
          uid: currentUser.uid,
          name: data.name,
          message: data.message || "",
          layer: data.layer
        };
        setLocalSubmission(record);
        return record;
      }
      // If local flag belongs to this UID and doc was deleted by admin, allow drawing again
      if (local && local.uid === currentUser.uid) {
        clearLocalSubmission();
        return null;
      }
    } catch {
      // Fall back to local flag if offline or hidden
    }
  }

  return local;
}

/**
 * Ensure an anonymous session exists (only created on Confirm; reuses existing session)
 * and write the visitor's single submission to submissions/{uid}.
 */
export async function submitDrawing({ name, message, layer }) {
  if (!isConfigured) {
    throw new Error("Firebase is not configured yet. Please follow README.md.");
  }

  let user = auth.currentUser;
  if (!user) {
    const cred = await signInAnonymously(auth);
    user = cred.user;
  }

  const uid = user.uid;
  const cleanName = String(name || "").trim().slice(0, 30);
  const cleanMessage = String(message || "").trim().slice(0, 140);

  if (!cleanName) {
    throw new Error("Please enter your name or nickname.");
  }

  const payload = {
    name: cleanName,
    message: cleanMessage,
    layer,
    createdAt: serverTimestamp(),
    hidden: false
  };

  await setDoc(doc(db, "submissions", uid), payload);

  const saved = {
    uid,
    name: cleanName,
    message: cleanMessage,
    layer
  };
  setLocalSubmission(saved);
  return saved;
}
