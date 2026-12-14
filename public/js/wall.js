import {
  collection,
  doc,
  getDoc,
  getDocs,
  getCountFromServer,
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
  myUid: null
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

async function openLightbox(item) {
  lightboxTitle.textContent = item.name || "Anonymous Decorator";
  lightboxWish.textContent = item.message ? `“${item.message}”` : "";
  lightboxDate.textContent = item.createdAt
    ? `Posted ${formatTimestamp(item.createdAt)}`
    : "";
  lightboxImg.src = "";
  lightboxModal.hidden = false;
  closeLightboxBtn.focus();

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
});
lightboxModal.addEventListener("click", (ev) => {
  if (ev.target === lightboxModal) {
    lightboxModal.hidden = true;
  }
});
window.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !lightboxModal.hidden) {
    lightboxModal.hidden = true;
  }
});

const local = getLocalSubmission();
state.myUid = auth.currentUser?.uid || local?.uid || null;

drawChristmasTree(communityCtx, TREE_LOGICAL_WIDTH, TREE_LOGICAL_HEIGHT);
loadTotalCount();
loadCommunityLayers(false);
