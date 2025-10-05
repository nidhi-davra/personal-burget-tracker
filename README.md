# Personal Budget Tracker

## Demo

- Watch the demo video: [Demo link](/public/budget-tracker.mp4)

## reCAPTCHA + Firebase Login

A Next.js app demonstrating server-side verification of Google reCAPTCHA v3 and a simple Firebase email/password login.

### Setup

1. Create reCAPTCHA v3 keys
   - Site key (public) → `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
   - Secret key (private) → `RECAPTCHA_SECRET_KEY`

2. Create a Firebase project and enable Email/Password provider
   - Get web app config values for the envs below

3. Create `.env.local` with:

```
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=your_site_key
NEXT_PUBLIC_RECAPTCHA_SECRET_KEY=your_secret_key

NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_APP_ID=1:xxxxxxxxxxxx:web:yyyyyyyyyyyyyy
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=xxxxxxxxxxxx
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=G-xxxxxxx
```

### Development

```
npm i
npm run dev
```

Visit `/login` to test. The page runs reCAPTCHA v3 on submit, validates the token via the server route `/api/verify-recaptcha`, and only then attempts Firebase sign-in.


## Firestore Setup

1) Enable Firestore
- Firebase Console → Firestore Database → Create database → Start in production mode → choose a region → Create.

2) Add security rules (per-user read/write)

```rules
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }
    function creatingOwn() { return signedIn() && request.resource.data.userId == request.auth.uid; }
    function ownsDoc() { return signedIn() && resource.data.userId == request.auth.uid; }

    match /categories/{id} {
      allow create: if creatingOwn();
      allow read, update, delete: if ownsDoc();
    }

    match /transactions/{id} {
      allow create: if creatingOwn();
      allow read, update, delete: if ownsDoc();
    }

    // Deny everything else by default
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

3) Authorized domains
- Firebase Console → Authentication → Settings → Authorized domains → ensure `localhost` (and your dev host) is listed.


## Budget Tracker Setup

The budget tracker lives at `/` (home) and `/budget` and requires a signed-in user.

- Collections created by the app:
  - `categories`
    - `userId` (string, required)
    - `name` (string, required)
    - `createdAt` (timestamp)
  - `transactions`
    - `userId` (string, required)
    - `userMonth` (string, required) → `${uid}_YYYY-MM` (e.g., `abc123_2025-10`)
    - `type` (string: `income` | `expense`)
    - `amount` (number)
    - `categoryId` (string | null)
    - `dateISO` (string, `YYYY-MM-DD`)
    - `note` (string)
    - `createdAt` (timestamp)

- Month selector
  - The list and totals are filtered by the Month selector (type=month). The app queries `transactions` by `userMonth` equality, so no composite indexes are needed.

- Usage
  - Sign in at `/login` → go to `/` (or `/budget`).
  - Add categories and transactions. Totals update in real time.
