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

The repository now includes a Supabase Edge Function at `supabase/functions/firebase-custom-token/index.ts`. It accepts a Supabase access token, verifies it with Supabase Auth, and signs a Firebase custom token whose Firebase UID is the verified Supabase user UUID.

Before deploying the function:

1. In Firebase Console, open **Project settings → Service accounts → Firebase Admin SDK**.
2. Generate a new private key and download the JSON file for project `nepsis-d6371`.
3. Do not open the file in a public place, upload it to GitHub, or send it in chat.
4. In the Supabase Dashboard for project `nepsisProject`, open **Edge Functions → Secrets**.
5. Add a secret named `FIREBASE_SERVICE_ACCOUNT_JSON`. Paste the entire contents of the downloaded JSON file as its value, then save.
6. Deploy `firebase-custom-token` as an Edge Function with JWT verification enabled. The function independently verifies the supplied Supabase access token as well.

The function uses Web Crypto to sign the custom token. The private key remains on the server and is never included in the website bundle. It only accepts service-account JSON for the expected Firebase project.

## 4. Client adapter and data isolation

The homepage loads `assets/js/consistency-firebase.js`. It uses the existing Supabase browser session and Firebase App/Auth/Firestore SDKs. Firebase Analytics is not initialized; PostHog remains the only analytics service.

- Guests use `nepsis-consistency:v1` in localStorage.
- Signed-in users use a separate key ending in their Supabase user UUID.
- The server verifies the Supabase session before issuing a Firebase custom token.
- The Firebase UID is the verified Supabase UUID, so Firestore rules can restrict each user to their own record.
- On first sign-in, guest and account-local records are merged with the cloud record. Check-in dates and grace days are unioned, duplicate dates are removed, and check-ins take precedence over grace days. The guest key is removed only after the merged record has been written successfully to Firestore.
- When a user signs out, the tracker returns to the guest key. Account-specific records remain isolated under that user's local key.
- A cloud failure never blocks the local check-in. The adapter retries on a later sign-in or check-in.

The merge policy preserves the greatest recorded `longestStreak` value from the merged records. This is a continuity-oriented merge, not a way to recompute historical streaks from partial device data.

## 5. Firestore rules

The root-level `firestore.rules` file permits a signed-in Firebase user to read and write only their own `/users/{uid}/consistency/current` document. All other documents remain denied.

Deploy the rules in Firebase Console under **Firestore Database → Rules**, using the exact contents of the repository's `firestore.rules` file. Keep the current default-deny rules until the custom-token bridge and client adapter are ready to test. Do not loosen rules to public access.


## 6. Record format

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
