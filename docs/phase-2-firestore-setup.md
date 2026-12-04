# Nepsis Phase 2 — Firestore setup for the Consistency Tracker

## Current implementation status

The homepage tracker is guest-first and currently stores its record in browser `localStorage` under `nepsis-consistency:v1`. It supports a daily check-in, streak display, one grace day in a rolling seven-day period, and 3 / 7 / 14 / 30-day milestones.

Firestore sync is **not active yet**. The existing Nepsis sign-in uses Supabase Google OAuth. A Supabase access token is not automatically a Firebase Authentication token, so the browser must not write to Firestore using the Supabase user ID as if it were authenticated by Firebase.

## 1. Create and enable Firestore

1. Open the Firebase console and create or select the Nepsis Firebase project.
2. Add a Web App in Project settings.
3. Create a Cloud Firestore database in production mode.
4. Open **Build → Authentication → Get started**. Do not enable Email/Password, Google, phone, anonymous, OpenID Connect, SAML, or another sign-in provider. Nepsis keeps its existing Supabase Google OAuth flow and will use Firebase `signInWithCustomToken()` after a trusted server creates a custom token. The listed providers are not part of this integration.
5. Choose the database region carefully; it cannot be changed after creation.
6. Keep the Firebase Web App configuration available for the client integration. The web config is public configuration, not a service-account credential.
7. Use only the Firebase App, Auth, and Firestore SDK modules in the browser. Do not initialize Firebase Analytics; PostHog remains the site's analytics system.

## 2. Deploy the rules

Deploy the root-level `firestore.rules` file from this repository:

```bash
firebase deploy --only firestore:rules
```

The rules permit a signed-in Firebase user to read and write only their own
`/users/{uid}/consistency/current` document. All other documents remain denied.

These rules rely on Firebase Authentication. They do not authenticate Supabase sessions by themselves.

## 3. Bridge the existing Supabase login securely

To preserve the current Google sign-in and avoid creating a second user account:

1. The browser sends the current Supabase access token to a trusted server endpoint over HTTPS.
2. The server verifies that token with Supabase.
3. The server maps the verified Supabase user to a stable Firebase UID.
4. Using Firebase Admin SDK on the server only, it creates a Firebase custom token for that UID.
5. The browser signs in to Firebase using that custom token.
6. Firestore rules then enforce `request.auth.uid == uid`.

The Firebase Admin service-account key must remain in server-side secret storage. Never commit it, put it in HTML/JavaScript, or send it in chat. Do not loosen Firestore rules to public access as a workaround.

## 4. Client adapter contract

After the bridge and Firebase client are configured, expose this adapter:

```js
window.NepsisConsistencySync = {
  async sync(record) {
    // Ensure Firebase Authentication has a valid user session.
    // Write record to users/{firebaseUser.uid}/consistency/current.
  }
};
```

The tracker calls `sync(record)` after a successful local check-in when this adapter exists. A cloud-sync failure does not erase or block the local check-in. The adapter should also handle initial download and conflict resolution before enabling two-way sync; that merge behavior is not implemented yet.

## 5. Record format

```json
{
  "version": 1,
  "checkIns": ["2026-12-04"],
  "graceDays": [],
  "longestStreak": 1,
  "unlocked": []
}
```

Dates use local calendar dates in `YYYY-MM-DD` format. A grace day is automatically applied to one missed day between two check-ins, provided no grace day was used in the previous seven calendar days. Grace days preserve continuity but do not create a check-in record.

## Before enabling sync

- Add the Firebase Web App config through the site's existing configuration strategy.
- Implement and deploy the Supabase-to-Firebase custom-token bridge.
- Implement Firebase client sign-in and the adapter above.
- Test guest mode, signed-in mode, account switching, offline behavior, and deletion.
- Decide how guest records are merged when a visitor signs in.
