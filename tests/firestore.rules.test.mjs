import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "firebase/firestore";

const rulesPath = path.resolve(process.cwd(), "firestore.rules");
const rulesSource = fs.readFileSync(rulesPath, "utf8");

// Read whichever Admin UID is currently configured in firestore.rules
const uidMatch = rulesSource.match(/request\.auth\.uid\s*==\s*'([^']+)'/);
const ADMIN_UID = uidMatch ? uidMatch[1] : "REPLACE_WITH_ADMIN_UID";

const VALID_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const VALID_WEBP_DATA_URL =
  "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=";

let testEnv;

async function run() {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-community-christmas-tree",
    firestore: {
      rules: rulesSource,
      host: "127.0.0.1",
      port: 8080
    }
  });

  try {
    await testEnv.clearFirestore();

    const aliceDb = testEnv
      .authenticatedContext("alice-anon", {
        firebase: { sign_in_provider: "anonymous" }
      })
      .firestore();

    const bobDb = testEnv
      .authenticatedContext("bob-anon", {
        firebase: { sign_in_provider: "anonymous" }
      })
      .firestore();

    const adminDb = testEnv
      .authenticatedContext(ADMIN_UID, {
        email_verified: true,
        firebase: { sign_in_provider: "google.com" }
      })
      .firestore();

    const fakeAdminWrongProviderDb = testEnv
      .authenticatedContext(ADMIN_UID, {
        firebase: { sign_in_provider: "anonymous" }
      })
      .firestore();

    const anonPublicDb = testEnv.unauthenticatedContext().firestore();

    // 1. Valid first submission succeeds
    await assertSucceeds(
      setDoc(doc(aliceDb, "submissions", "alice-anon"), {
        name: "Alice",
        message: "Merry Christmas!",
        layer: VALID_WEBP_DATA_URL,
        createdAt: serverTimestamp(),
        hidden: false
      })
    );
    console.log("PASS 1: Valid first submission allowed");

    // 2. Second submission (overwrite) by same user is BLOCKED
    await assertFails(
      setDoc(doc(aliceDb, "submissions", "alice-anon"), {
        name: "Alice",
        message: "Second try!",
        layer: VALID_PNG_DATA_URL,
        createdAt: serverTimestamp(),
        hidden: false
      })
    );
    console.log("PASS 2: Second submission by same user blocked");

    // 3. Normal user editing or deleting submissions is BLOCKED
    await assertFails(
      updateDoc(doc(aliceDb, "submissions", "alice-anon"), {
        message: "Edited wish"
      })
    );
    await assertFails(deleteDoc(doc(aliceDb, "submissions", "alice-anon")));
    await assertFails(deleteDoc(doc(bobDb, "submissions", "alice-anon")));
    await assertFails(
      setDoc(doc(bobDb, "submissions", "alice-anon"), {
        name: "Bob",
        message: "Hijack",
        layer: VALID_PNG_DATA_URL,
        createdAt: serverTimestamp(),
        hidden: false
      })
    );
    console.log("PASS 3: Normal user edits/deletes/impersonation blocked");

    // 4. Oversized layer (> 700,000 chars) is BLOCKED
    const oversizedLayer =
      "data:image/png;base64," + "A".repeat(700001);
    await assertFails(
      setDoc(doc(bobDb, "submissions", "bob-anon"), {
        name: "Bob",
        message: "Big image",
        layer: oversizedLayer,
        createdAt: serverTimestamp(),
        hidden: false
      })
    );
    console.log("PASS 4: Oversized layer (> 700,000 chars) blocked");

    // 5. Invalid layer format / extra field / invalid length is BLOCKED
    await assertFails(
      setDoc(doc(bobDb, "submissions", "bob-anon"), {
        name: "Bob",
        message: "Bad format",
        layer: "https://example.com/evil.png",
        createdAt: serverTimestamp(),
        hidden: false
      })
    );
    await assertFails(
      setDoc(doc(bobDb, "submissions", "bob-anon"), {
        name: "Bob",
        message: "Extra field",
        layer: VALID_PNG_DATA_URL,
        createdAt: serverTimestamp(),
        hidden: false,
        extra: "nope"
      })
    );
    console.log("PASS 5: Invalid layer prefix and extra fields blocked");

    // 6. Admin can close submissions, blocking new creates
    await assertFails(
      setDoc(doc(bobDb, "settings", "event"), { open: false })
    );
    await assertFails(
      setDoc(doc(fakeAdminWrongProviderDb, "settings", "event"), { open: false })
    );
    await assertSucceeds(
      setDoc(doc(adminDb, "settings", "event"), { open: false })
    );
    await assertFails(
      setDoc(doc(bobDb, "submissions", "bob-anon"), {
        name: "Bob",
        message: "Late entry",
        layer: VALID_PNG_DATA_URL,
        createdAt: serverTimestamp(),
        hidden: false
      })
    );
    console.log("PASS 6: Closed event blocks new submissions; only Google admin can toggle");

    // 7. Reactions: create/update/delete by owner succeeds; invalid emoji or spoofing blocked
    await assertSucceeds(
      setDoc(doc(bobDb, "submissions", "alice-anon", "reactions", "bob-anon"), {
        emoji: "heart",
        updatedAt: serverTimestamp()
      })
    );
    await assertSucceeds(
      setDoc(doc(bobDb, "submissions", "alice-anon", "reactions", "bob-anon"), {
        emoji: "star",
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(
      setDoc(doc(bobDb, "submissions", "alice-anon", "reactions", "bob-anon"), {
        emoji: "invalid-emoji",
        updatedAt: serverTimestamp()
      })
    );
    await assertFails(
      setDoc(doc(bobDb, "submissions", "alice-anon", "reactions", "alice-anon"), {
        emoji: "tree",
        updatedAt: serverTimestamp()
      })
    );
    await assertSucceeds(
      deleteDoc(doc(bobDb, "submissions", "alice-anon", "reactions", "bob-anon"))
    );
    console.log("PASS 7: Reactions rules enforced");

    // 8. Comments: create & own delete allowed; blank/oversized/foreign delete blocked; admin delete allowed
    await assertSucceeds(
      setDoc(doc(bobDb, "submissions", "alice-anon", "comments", "c1"), {
        uid: "bob-anon",
        name: "Bob",
        text: "Love the ornaments!",
        createdAt: serverTimestamp()
      })
    );
    await assertFails(
      setDoc(doc(bobDb, "submissions", "alice-anon", "comments", "c2"), {
        uid: "bob-anon",
        name: "Bob",
        text: "   ",
        createdAt: serverTimestamp()
      })
    );
    await assertFails(
      setDoc(doc(bobDb, "submissions", "alice-anon", "comments", "c3"), {
        uid: "alice-anon",
        name: "Bob",
        text: "Spoofed UID",
        createdAt: serverTimestamp()
      })
    );
    await assertFails(
      deleteDoc(doc(aliceDb, "submissions", "alice-anon", "comments", "c1"))
    );
    await assertSucceeds(
      deleteDoc(doc(bobDb, "submissions", "alice-anon", "comments", "c1"))
    );
    await assertSucceeds(
      setDoc(doc(bobDb, "submissions", "alice-anon", "comments", "c4"), {
        uid: "bob-anon",
        name: "Bob",
        text: "Another note",
        createdAt: serverTimestamp()
      })
    );
    await assertSucceeds(
      deleteDoc(doc(adminDb, "submissions", "alice-anon", "comments", "c4"))
    );
    console.log("PASS 8: Comments rules enforced");

    // 9. Admin hide/unhide and delete, public cannot read hidden
    await assertSucceeds(
      updateDoc(doc(adminDb, "submissions", "alice-anon"), { hidden: true })
    );
    await assertFails(getDoc(doc(anonPublicDb, "submissions", "alice-anon")));
    const adminSnap = await assertSucceeds(
      getDoc(doc(adminDb, "submissions", "alice-anon"))
    );
    assert.equal(adminSnap.data().hidden, true);
    await assertSucceeds(deleteDoc(doc(adminDb, "submissions", "alice-anon")));
    console.log("PASS 9: Admin hide/read/delete works and hidden docs are private");

    console.log("\nAll Firestore security rules tests passed!");
  } finally {
    await testEnv.cleanup();
  }
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
