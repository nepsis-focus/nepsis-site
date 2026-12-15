# Security Policy

Nepsis is a focus and study site. We take reports about the security of
the site, its Supabase backend and its student API proxy seriously.

## Reporting a vulnerability

Email **nepsis.corp@gmail.com** with the subject `Security report`.

Please include:

- What you found and where (page or endpoint, without real user data).
- Steps to reproduce, using only your own test account and test data.
- What impact you believe it has.

Please do not access, modify or delete other people's data, do not run
denial-of-service or spam tests, and do not publish details before we have
had a reasonable chance to fix the issue.

## What to expect

- We aim to acknowledge reports within 3 working days.
- We will tell you when a fix is live, or explain if we consider the
  report out of scope.
- Nepsis is run by one person, so fixes are prioritised by real impact:
  account/data exposure first, then abuse of paid/AI features, then
  everything else.

## Scope

In scope: the Nepsis website, its Supabase project (auth, database,
storage, Edge Functions) and the student API proxy.

Out of scope: third-party services themselves (Whop, Discord, Google,
Cloudflare, Supabase platform), social-engineering, and reports that need
physical access to a user's device.

## Supported versions

Only the currently deployed version of the site is supported. There are
no maintained older releases.
