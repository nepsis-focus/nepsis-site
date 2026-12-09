# Manual account deletion checklist (internal)

Internal procedure for handling an account/data deletion request received by email.
Do not record personal data in this file or in tickets beyond what is needed to
verify and complete the request.

1. Verify the request comes from the account email (reply to that address and
   ask for explicit confirmation before deleting anything).
2. Identify the Supabase auth user by that email. Note which data exists:
   progress, user_spaces, private_diary_entries, community profile/messages,
   focus rooms/teams, coach usage limits, storage files.
3. Check for data outside Supabase that may need manual cleanup:
   Firebase/Firestore consistency data, Supabase Storage uploads, newsletter
   subscription (Brevo), and any Whop membership (the user cancels Whop
   themselves; do not cancel payments on their behalf without instruction).
4. Delete storage files and external records first, then delete the Supabase
   auth user so cascading rows are removed.
5. Verify afterwards: the auth user is gone and spot-check the tables above
   for leftover rows tied to that user id.
6. Reply to the user confirming deletion, and note the date the request was
   completed (without keeping the deleted content).
7. Remind the user that data stored only on their device (local notes,
   encrypted diary, browser storage) must be cleared by them, and that
   exported backups remain wherever they saved them.
