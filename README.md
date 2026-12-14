# 🎄 WindRise — Community Christmas Tree

A festive, interactive shared Christmas tree web app built for the **WindRise** community. Every visitor gets **one** chance to paint ornaments, add glowing lights, sprinkle snow, place procedural stickers, and leave a Christmas wish—then see everyone's creations combined on one shared **Community Tree** and browseable **Gallery**.

Built with **plain HTML, CSS, and ES modules** (no framework, no build step) to run completely on Firebase's **free Spark plan** (no Cloud Storage or Cloud Functions required).

---

## ✨ Features

### Drawing Board (`index.html`)
- **900×1200 Logical Canvas** with a procedurally rendered Christmas tree background and separate transparent drawing & sticker layers.
- **Mobile-first Pointer Events** (`touch-action: none`) supporting mouse, touch, and stylus.
- **Brushes & Tools:** Paint brush, Eraser, Glitter, Snow, Glowing Lights, Brush Size, Opacity, Undo/Redo, Clear confirmation modal, and Zoom controls.
- **Colors:** Preset Christmas swatches, native color picker, validated `#RGB`/`#RRGGBB` HEX input with live preview, and recent colors row.
- **Procedural Stickers:** Bauble, Star, Candy Cane, Gift, Bell, and Ribbon—each movable, resizable, rotatable, and deletable before submitting.
- **Draft Autosave:** Automatically saves unfinished artwork and wishes in `localStorage`.
- **One Submission Per Visitor:** Transparent layer exported at 600×800 as WebP (PNG fallback) under 700 KB, saved to `submissions/{uid}` via Anonymous Auth created only on **Confirm**.

### Public Wall (`wall.html`)
- **Community Tree View:** Layers visible submissions together onto one shared tree (loads the latest 100 with a **Load more** option).
- **Gallery View:** Paginated cards (24 per page, newest first) with click-to-enlarge lightbox.
- **Total Decorator Count** (`getCountFromServer`) & **"Find my tree"** button.
- **Cozy Winter Theme:** Night-blue & gold palette, twinkling string lights, and toggleable falling snow respecting `prefers-reduced-motion`.

---

## 🛡️ Security Architecture

- **Strict Firestore Rules** (`firestore.rules.example` → `firestore.rules`):
  - Enforces one document per anonymous user (`submissions/{uid}`), open event state (`settings/event`), field allowlists, string lengths (`name` 1–30 non-whitespace, `message` 0–140), valid PNG/WebP base64 prefixes, $\le 700,000$ char limit, `hidden == false`, and `createdAt == request.time`.
  - Updates/deletes and `settings/event` writes require a verified Google-authenticated admin UID (`email_verified == true` + `sign_in_provider == 'google.com'`).
- **Hardened HTTP Headers** (`firebase.json`): Content Security Policy (`CSP`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- **XSS Prevention:** All user-supplied text (`name`, `message`, UIDs) is rendered strictly via `textContent`, never `innerHTML`.
- **App Check:** Supports **reCAPTCHA Enterprise** + localhost debug tokens.
- **Git Safety:** `.gitignore` excludes `public/js/firebase-config.js`, `firestore.rules`, `.firebaserc`, debug logs, and private moderation files from version control.

---

## 🚀 Setup & Deployment

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [Firebase CLI](https://firebase.google.com/docs/cli): `npm install -g firebase-tools`
- Java (required only if running local Firestore emulators / rules tests)

### 2. Create & Configure Firebase (Spark Free Plan)
1. Create a project in the [Firebase Console](https://console.firebase.google.com/) on the **Spark** plan and register a **Web app**.
2. Enable **Authentication** → **Sign-in method**:
   - **Anonymous**
   - **Google** (for admin access)
3. Enable **Firestore Database** in **Production mode**.
4. Optionally enable **App Check** with **reCAPTCHA Enterprise**.

### 3. Add Your Local Config & Rules
Copy the example templates (these local copies are ignored by `.gitignore`):

```bash
cp public/js/firebase-config.example.js public/js/firebase-config.js
cp firestore.rules.example firestore.rules
```

Fill in your project values inside `public/js/firebase-config.js` and set your Google Admin UID in both `public/js/firebase-config.js` and `firestore.rules`.

### 4. Test Locally
Install dev dependencies for rules unit testing:

```bash
npm install
```

Run the Firestore security rules test suite:

```bash
npm run test:rules
```

Or run the local Firebase Hosting emulator:

```bash
firebase emulators:start --only hosting --project demo-community-christmas-tree
```

### 5. Deploy
```bash
firebase login
firebase use --add
firebase deploy
```

---

## 📁 Project Structure

```text
├── firebase.json                     # Hosting, cleanUrls, CSP & security headers, emulators
├── firestore.indexes.json            # Composite index for visible submissions
├── firestore.rules.example           # Public template for Firestore security rules
├── package.json                      # Rules unit-testing dev dependencies
├── tests/
│   └── firestore.rules.test.mjs      # Emulator security tests
└── public/
    ├── index.html                    # Drawing board
    ├── wall.html                     # Public wall (Community Tree + Gallery)
    ├── robots.txt
    ├── css/
    │   ├── theme.css
    │   ├── editor.css
    │   └── wall.css
    └── js/
        ├── firebase-config.example.js # Public template for Firebase config
        ├── firebase-init.js
        ├── tree-renderer.js
        ├── brushes.js
        ├── stickers.js
        ├── export-layer.js
        ├── submission-gate.js
        ├── snow.js
        ├── utils.js
        ├── editor.js
        └── wall.js
```

---

## 📄 License

MIT
