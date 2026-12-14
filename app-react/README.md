# Nepsis React (μετατροπή, ίδιο design)

Απόφαση Αλέξανδρου 2026-12-14: το site όπως είναι τώρα, ολόκληρο σε React.
Ίδιο design/εικόνες/εικονίδια/παλέτα, όχι redesign. Live ανέγγιχτο μέχρι
η React να είναι ίση σε όλα και να εγκριθεί από preview.

## Κατάσταση (ορόσημο 1)
- Κοινό κέλυφος: header, κάτω pill (Lucide, sliding indicator), μενού sheet
  με όλες τις σελίδες, footer, profile modal.
- Αρχική ίδια με live: ίδια CSS αρχεία (αντίγραφα στο `src/css/`, ίδια σειρά
  imports με το live `index.html`), ίδιο markup/classes σε JSX components.
- Timer / Πρόοδος / Nepsis+ και υπόλοιπες σελίδες: placeholder routes με ίδιο
  κέλυφος, έρχονται σε επόμενα ορόσημα.
- Εκκρεμούν: auth/Supabase, i18n 7 γλωσσών, ήχοι/coach chat, πραγματικά
  δεδομένα προόδου στο island.

## Τρέξιμο
`npm install && npm run dev` · Build single-file: `npm run build`
