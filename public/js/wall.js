import { signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  getCountFromServer,
  serverTimestamp,
  query,
  where,
  orderBy,
  limit,
  startAfter
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

import { auth, db, isConfigured } from "./firebase-init.js";
import { initSnow } from "./snow.js";
import {
  TREE_LOGICAL_WIDTH,
  TREE_LOGICAL_HEIGHT,
  drawChristmasTree,
  composeTreeWithLayers,
  loadImage
} from "./tree-renderer.js";
import { getLocalSubmission } from "./submission-gate.js";
import { formatFirebaseError, formatTimestamp } from "./utils.js";

const COMMUNITY_INITIAL_LIMIT = 100;
const PAGE_SIZE = 24;
const COMMENT_NAME_KEY = "cct_comment_name_v1";
const REACTION_OPTIONS = [
  { key: "heart", glyph: "❤️", label: "Love" },
  { key: "tree", glyph: "🎄", label: "Festive" },
  { key: "sparkle", glyph: "✨", label: "Sparkle" },
  { key: "santa", glyph: "🎅", label: "Jolly" },
  { key: "star", glyph: "⭐", label: "Star" }
];

const snowCanvas = document.getElementById("snowCanvas");
const snowToggleBtn = document.getElementById("snowToggleBtn");
const wallBanner = document.getElementById("wallBanner");

const decoratorCountPill = document.getElementById("decoratorCountPill");
const findMyTreeBtn = document.getElementById("findMyTreeBtn");
const communityTabBtn = document.getElementById("communityTabBtn");
const galleryTabBtn = document.getElementById("galleryTabBtn");

const communityPanel = document.getElementById("communityPanel");
const communityTreeCanvas = document.getElementById("communityTreeCanvas");
const communityStatusText = document.getElementById("communityStatusText");
const communityLoadMoreBtn = document.getElementById("communityLoadMoreBtn");

const galleryPanel = document.getElementById("galleryPanel");
const galleryStatus = document.getElementById("galleryStatus");
const galleryGrid = document.getElementById("galleryGrid");
const galleryLoadMoreBtn = document.getElementById("galleryLoadMoreBtn");

const lightboxModal = document.getElementById("lightboxModal");
const lightboxTitle = document.getElementById("lightboxTitle");
const lightboxImg = document.getElementById("lightboxImg");
const lightboxWish = document.getElementById("lightboxWish");
const lightboxDate = document.getElementById("lightboxDate");
const closeLightboxBtn = document.getElementById("closeLightboxBtn");

const reactionBar = document.getElementById("reactionBar");
const reactionStatus = document.getElementById("reactionStatus");
const commentCountVal = document.getElementById("commentCountVal");
const commentsList = document.getElementById("commentsList");
const commentForm = document.getElementById("commentForm");
const commentNameInput = document.getElementById("commentNameInput");
const commentTextInput = document.getElementById("commentTextInput");
const commentError = document.getElementById("commentError");
const postCommentBtn = document.getElementById("postCommentBtn");

const communityCtx = communityTreeCanvas.getContext("2d");

const state = {
  communityDocs: [],
  communityCursor: null,
  communityHasMore: false,
  communityLoading: false,
  galleryDocs: [],
  galleryCursor: null,
  galleryHasMore: false,
  galleryLoading: false,
  galleryInitialized: false,
  myUid: null,
  activeSubmissionId: null,
  myReaction: null
};

function showBanner(msg, type = "info") {
  wallBanner.textContent = msg;
  wallBanner.className = `banner banner-${type}`;
}

function hideBanner() {
  wallBanner.className = "banner hidden";
  wallBanner.textContent = "";
}

function setActiveTab(tab) {
  const isCommunity = tab === "community";
  communityTabBtn.setAttribute("aria-selected", String(isCommunity));
  galleryTabBtn.setAttribute("aria-selected", String(!isCommunity));
  communityPanel.classList.toggle("hidden", !isCommunity);
  galleryPanel.classList.toggle("hidden", isCommunity);

  if (!isCommunity && !state.galleryInitialized) {
    state.galleryInitialized = true;
    loadGalleryPage();
  }
}

async function ensureSignedIn() {
  if (!isConfigured) {
    throw new Error("Connect Firebase in firebase-config.js to react or comment.");
  }
  if (auth.currentUser) return auth.currentUser;
  const cred = await signInAnonymously(auth);
  state.myUid = cred.user.uid;
  return cred.user;
}

function renderReactionBar(counts, myEmoji) {
  reactionBar.replaceChildren();
  for (const opt of REACTION_OPTIONS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "reaction-btn";
    btn.setAttribute("aria-pressed", String(myEmoji === opt.key));
    btn.setAttribute("aria-label", `${opt.label} (${counts[opt.key] || 0})`);

    const glyphSpan = document.createElement("span");
    glyphSpan.textContent = opt.glyph;
    glyphSpan.setAttribute("aria-hidden", "true");

    const countSpan = document.createElement("span");
    countSpan.textContent = String(counts[opt.key] || 0);

    btn.append(glyphSpan, countSpan);
    btn.addEventListener("click", () => handleReactionClick(opt.key));
    reactionBar.appendChild(btn);
  }
}

function renderComments(comments) {
  commentCountVal.textContent = String(comments.length);
  commentsList.replaceChildren();

  if (comments.length === 0) {
    const empty = document.createElement("p");
    empty.className = "comment-empty";
    empty.textContent = "No comments yet — be the first to leave a holiday note!";
    commentsList.appendChild(empty);
    return;
  }

  const currentUid = auth.currentUser?.uid || null;
  for (const c of comments) {
    const item = document.createElement("div");
    item.className = "comment-item";

    const header = document.createElement("div");
    header.className = "comment-header";

    const author = document.createElement("span");
    author.className = "comment-author";
    author.textContent = c.name || "Visitor";

    const meta = document.createElement("div");
    meta.className = "comment-meta";

    const dateSpan = document.createElement("span");
    dateSpan.textContent = formatTimestamp(c.createdAt);
    meta.appendChild(dateSpan);

    if (currentUid && c.uid === currentUid) {
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "comment-delete-btn";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        delBtn.disabled = true;
        try {
          await deleteDoc(
            doc(db, "submissions", state.activeSubmissionId, "comments", c.id)
          );
          await loadSocialForSubmission(state.activeSubmissionId);
        } catch (err) {
          commentError.textContent = formatFirebaseError(err);
          commentError.classList.remove("hidden");
          delBtn.disabled = false;
        }
      });
      meta.appendChild(delBtn);
    }

    header.append(author, meta);

    const textEl = document.createElement("p");
    textEl.className = "comment-text";
    textEl.textContent = c.text || "";

    item.append(header, textEl);
    commentsList.appendChild(item);
  }
}

async function loadSocialForSubmission(submissionId) {
  const zeroCounts = { heart: 0, tree: 0, sparkle: 0, santa: 0, star: 0 };
  state.myReaction = null;
  commentError.classList.add("hidden");

  if (!submissionId || !isConfigured) {
    renderReactionBar(zeroCounts, null);
    reactionStatus.textContent = isConfigured ? "" : "Demo mode";
    renderComments([]);
    return;
  }

  reactionStatus.textContent = "Loading reactions...";
  try {
    const [reactSnap, commentSnap] = await Promise.all([
      getDocs(collection(db, "submissions", submissionId, "reactions")),
      getDocs(
        query(
          collection(db, "submissions", submissionId, "comments"),
          orderBy("createdAt", "asc"),
          limit(50)
        )
      )
    ]);

    if (state.activeSubmissionId !== submissionId) return;

    const counts = { ...zeroCounts };
    const currentUid = auth.currentUser?.uid || null;
    let myEmoji = null;

    for (const d of reactSnap.docs) {
      const emoji = d.data().emoji;
      if (Object.hasOwn(counts, emoji)) {
        counts[emoji] += 1;
      }
      if (currentUid && d.id === currentUid) {
        myEmoji = emoji;
      }
    }

    state.myReaction = myEmoji;
    renderReactionBar(counts, myEmoji);
    reactionStatus.textContent = myEmoji
      ? "Click your reaction again to remove it."
      : "Tap an emoji to react!";

    const comments = commentSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderComments(comments);
  } catch (err) {
    renderReactionBar(zeroCounts, null);
    reactionStatus.textContent = formatFirebaseError(err);
  }
}

async function handleReactionClick(emojiKey) {
  const submissionId = state.activeSubmissionId;
  if (!submissionId) return;

  reactionStatus.textContent = "Saving reaction...";
  for (const btn of reactionBar.querySelectorAll("button")) {
    btn.disabled = true;
  }

  try {
    const user = await ensureSignedIn();
    const reactionRef = doc(db, "submissions", submissionId, "reactions", user.uid);
    if (state.myReaction === emojiKey) {
      await deleteDoc(reactionRef);
    } else {
      await setDoc(reactionRef, {
        emoji: emojiKey,
        updatedAt: serverTimestamp()
      });
    }
    await loadSocialForSubmission(submissionId);
  } catch (err) {
    reactionStatus.textContent = err?.code
      ? formatFirebaseError(err)
      : err?.message || "Could not save reaction.";
  } finally {
    for (const btn of reactionBar.querySelectorAll("button")) {
      btn.disabled = false;
    }
  }
}

async function openLightbox(item) {
  const submissionId = item.id || item.uid || null;
  state.activeSubmissionId = submissionId;

  lightboxTitle.textContent = item.name || "Anonymous Decorator";
  lightboxWish.textContent = item.message ? `“${item.message}”` : "";
  lightboxDate.textContent = item.createdAt
    ? `Posted ${formatTimestamp(item.createdAt)}`
    : "";
  lightboxImg.src = "";

  const savedName =
    localStorage.getItem(COMMENT_NAME_KEY) || getLocalSubmission()?.name || "";
  if (savedName && !commentNameInput.value) {
    commentNameInput.value = savedName.slice(0, 30);
  }

  lightboxModal.hidden = false;
  closeLightboxBtn.focus();

  loadSocialForSubmission(submissionId);

  try {
    const canvas = await composeTreeWithLayers([item.layer]);
    lightboxImg.src = canvas.toDataURL("image/png");
  } catch {
    lightboxImg.alt = "Unable to render tree image.";
  }
}

async function loadTotalCount() {
  if (!isConfigured) {
    decoratorCountPill.textContent = "0 decorators (demo mode)";
    return;
  }
  try {
    const q = query(
      collection(db, "submissions"),
      where("hidden", "==", false)
    );
    const snapshot = await getCountFromServer(q);
    const total = snapshot.data().count;
    decoratorCountPill.textContent =
      total === 1 ? "1 decorator" : `${total} decorators`;
  } catch (err) {
    decoratorCountPill.textContent = "Decorators";
    showBanner(formatFirebaseError(err), "error");
  }
}

async function renderCommunityTree() {
  drawChristmasTree(communityCtx, TREE_LOGICAL_WIDTH, TREE_LOGICAL_HEIGHT);

  if (state.communityDocs.length === 0) {
    communityStatusText.textContent =
      "No decorations posted yet — be the first to decorate the tree!";
    return;
  }

  // Draw oldest-to-newest among loaded items so newest sit gently on top
  const ordered = [...state.communityDocs].reverse();
  const settled = await Promise.allSettled(
    ordered.map((item) => loadImage(item.layer))
  );

  for (const res of settled) {
    if (res.status === "fulfilled") {
      communityCtx.drawImage(
        res.value,
        0,
        0,
        TREE_LOGICAL_WIDTH,
        TREE_LOGICAL_HEIGHT
      );
    }
  }

  communityStatusText.textContent = `Showing ${state.communityDocs.length} ${
    state.communityDocs.length === 1 ? "decoration" : "decorations"
  } layered on the Community Tree.`;
}

async function loadCommunityLayers(isMore = false) {
  if (state.communityLoading) return;
  if (!isConfigured) {
    await renderCommunityTree();
    return;
  }

  state.communityLoading = true;
  communityLoadMoreBtn.disabled = true;
  if (!isMore) {
    communityStatusText.textContent = "Loading community decorations...";
  }

  try {
    const pageLimit = isMore ? PAGE_SIZE : COMMUNITY_INITIAL_LIMIT;
    const constraints = [
      where("hidden", "==", false),
      orderBy("createdAt", "desc"),
      limit(pageLimit)
    ];
    if (isMore && state.communityCursor) {
      constraints.push(startAfter(state.communityCursor));
    }

    const q = query(collection(db, "submissions"), ...constraints);
    const snap = await getDocs(q);

    const newItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    state.communityDocs.push(...newItems);
    state.communityCursor = snap.docs[snap.docs.length - 1] || state.communityCursor;
    state.communityHasMore = snap.docs.length === pageLimit;

    communityLoadMoreBtn.classList.toggle("hidden", !state.communityHasMore);
    await renderCommunityTree();
  } catch (err) {
    communityStatusText.textContent = formatFirebaseError(err);
  } finally {
    state.communityLoading = false;
    communityLoadMoreBtn.disabled = false;
  }
}

async function createGalleryCard(item) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "tree-card";
  card.dataset.uid = item.id;
  if (state.myUid && item.id === state.myUid) {
    card.classList.add("is-mine");
  }

  const img = document.createElement("img");
  img.className = "tree-card-thumb";
  img.alt = `${item.name}'s decorated Christmas tree`;
  img.loading = "lazy";

  const body = document.createElement("div");
  body.className = "tree-card-body";

  const nameEl = document.createElement("h3");
  nameEl.className = "tree-card-name";
  nameEl.textContent = item.name || "Decorator";

  body.appendChild(nameEl);

  if (item.message) {
    const wishEl = document.createElement("p");
    wishEl.className = "tree-card-wish";
    wishEl.textContent = item.message;
    body.appendChild(wishEl);
  }

  const dateEl = document.createElement("span");
  dateEl.className = "tree-card-date";
  dateEl.textContent = formatTimestamp(item.createdAt);
  body.appendChild(dateEl);

  card.append(img, body);
  card.addEventListener("click", () => openLightbox(item));

  try {
    const thumbCanvas = await composeTreeWithLayers([item.layer], 300, 400);
    img.src = thumbCanvas.toDataURL("image/webp", 0.85);
  } catch {
    // leave blank background if image fails
  }

  return card;
}

async function loadGalleryPage() {
  if (state.galleryLoading) return;
  if (!isConfigured) {
    galleryStatus.textContent =
      "Connect Firebase in firebase-config.js to see posted trees.";
    return;
  }

  state.galleryLoading = true;
  galleryLoadMoreBtn.disabled = true;

  if (state.galleryDocs.length === 0) {
    galleryStatus.textContent = "Loading trees...";
    galleryStatus.classList.remove("hidden");
  }

  try {
    const constraints = [
      where("hidden", "==", false),
      orderBy("createdAt", "desc"),
      limit(PAGE_SIZE)
    ];
    if (state.galleryCursor) {
      constraints.push(startAfter(state.galleryCursor));
    }

    const snap = await getDocs(query(collection(db, "submissions"), ...constraints));
    const newItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    state.galleryDocs.push(...newItems);
    state.galleryCursor = snap.docs[snap.docs.length - 1] || state.galleryCursor;
    state.galleryHasMore = snap.docs.length === PAGE_SIZE;

    if (state.galleryDocs.length === 0) {
      galleryStatus.textContent =
        "No trees posted yet! Head over to the drawing board to add yours.";
      galleryStatus.classList.remove("hidden");
    } else {
      galleryStatus.classList.add("hidden");
      const cards = await Promise.all(newItems.map((item) => createGalleryCard(item)));
      for (const card of cards) {
        galleryGrid.appendChild(card);
      }
    }

    galleryLoadMoreBtn.classList.toggle("hidden", !state.galleryHasMore);
  } catch (err) {
    galleryStatus.textContent = formatFirebaseError(err);
    galleryStatus.classList.remove("hidden");
  } finally {
    state.galleryLoading = false;
    galleryLoadMoreBtn.disabled = false;
  }
}

async function handleFindMyTree() {
  hideBanner();
  const local = getLocalSubmission();
  const uid = auth.currentUser?.uid || local?.uid || null;
  state.myUid = uid;

  if (!uid) {
    showBanner(
      "You haven't posted a tree from this browser yet. Decorate one first!",
      "info"
    );
    return;
  }

  // Try switching to gallery and highlighting if already loaded, or fetch directly
  let found =
    state.galleryDocs.find((d) => d.id === uid) ||
    state.communityDocs.find((d) => d.id === uid);

  if (!found && isConfigured) {
    try {
      const snap = await getDoc(doc(db, "submissions", uid));
      if (snap.exists() && snap.data().hidden === false) {
        found = { id: snap.id, ...snap.data() };
      }
    } catch (err) {
      showBanner(formatFirebaseError(err), "error");
      return;
    }
  }

  if (found) {
    await openLightbox(found);
    const card = galleryGrid.querySelector(`[data-uid="${CSS.escape(uid)}"]`);
    if (card) {
      card.classList.add("is-mine");
      card.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  } else if (local) {
    await openLightbox(local);
  } else {
    showBanner("We couldn't find a public tree for your session.", "info");
  }
}

// Event listeners
initSnow(snowCanvas, snowToggleBtn);

communityTabBtn.addEventListener("click", () => setActiveTab("community"));
galleryTabBtn.addEventListener("click", () => setActiveTab("gallery"));
communityLoadMoreBtn.addEventListener("click", () => loadCommunityLayers(true));
galleryLoadMoreBtn.addEventListener("click", () => loadGalleryPage());
findMyTreeBtn.addEventListener("click", handleFindMyTree);

closeLightboxBtn.addEventListener("click", () => {
  lightboxModal.hidden = true;
  state.activeSubmissionId = null;
});
lightboxModal.addEventListener("click", (ev) => {
  if (ev.target === lightboxModal) {
    lightboxModal.hidden = true;
    state.activeSubmissionId = null;
  }
});
window.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !lightboxModal.hidden) {
    lightboxModal.hidden = true;
    state.activeSubmissionId = null;
  }
});

commentForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  commentError.classList.add("hidden");

  const submissionId = state.activeSubmissionId;
  if (!submissionId) return;

  const cleanName = commentNameInput.value.trim().slice(0, 30);
  const cleanText = commentTextInput.value.trim().slice(0, 200);

  if (!cleanName) {
    commentError.textContent = "Please enter your name.";
    commentError.classList.remove("hidden");
    commentNameInput.focus();
    return;
  }
  if (!cleanText) {
    commentError.textContent = "Please write a comment first.";
    commentError.classList.remove("hidden");
    commentTextInput.focus();
    return;
  }

  postCommentBtn.disabled = true;
  postCommentBtn.textContent = "Posting...";
  try {
    const user = await ensureSignedIn();
    await addDoc(collection(db, "submissions", submissionId, "comments"), {
      uid: user.uid,
      name: cleanName,
      text: cleanText,
      createdAt: serverTimestamp()
    });
    try {
      localStorage.setItem(COMMENT_NAME_KEY, cleanName);
    } catch {
      // ignore storage errors
    }
    commentTextInput.value = "";
    await loadSocialForSubmission(submissionId);
  } catch (err) {
    commentError.textContent = err?.code
      ? formatFirebaseError(err)
      : err?.message || "Could not post comment.";
    commentError.classList.remove("hidden");
  } finally {
    postCommentBtn.disabled = false;
    postCommentBtn.textContent = "Post Comment";
  }
});

const local = getLocalSubmission();
state.myUid = auth.currentUser?.uid || local?.uid || null;

drawChristmasTree(communityCtx, TREE_LOGICAL_WIDTH, TREE_LOGICAL_HEIGHT);
loadTotalCount();
loadCommunityLayers(false);
