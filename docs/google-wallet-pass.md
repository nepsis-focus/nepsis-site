# Nepsis Google Wallet Generic pass (v155)

Issuer εγκρίθηκε από Google 2026-12-17 (Generic: προσωπική κάρτα
εστίασης με όνομα, πρόοδο, QR). Η υπογραφή γίνεται server-side στην
Supabase Edge Function `google-wallet-pass`. Το κλειδί μπαίνει μόνο ως
server secret — ποτέ chat, ποτέ git, ποτέ static site.

## Ενεργοποίηση (μία φορά)
1. Google Cloud project με ενεργό Google Wallet API (χωρίς billing αν
   γίνεται· καμία πληρωμή χωρίς έγκριση Αλέξανδρου).
2. Service account + JSON key στο Google Cloud.
3. Το email του service account ως **Developer** στο Google Pay &
   Wallet Console (Users → Invite a user).
4. Deploy Edge Function `google-wallet-pass` και secrets:
   - `GOOGLE_WALLET_ISSUER_ID` (αριθμός issuer από Wallet Console)
   - `GOOGLE_WALLET_SERVICE_ACCOUNT_JSON` (ολόκληρο το JSON)
5. Δοκιμή save σε Android με Google Wallet πριν ειπωθεί «δουλεύει».
   Στο iPhone ελέγχεται μόνο εμφάνιση/ροή.

Χωρίς secrets η function απαντά 503 `not_configured` και η σελίδα
κάρτας το λέει καθαρά (EL/EN)· κάρτα+QR δουλεύουν κανονικά.
