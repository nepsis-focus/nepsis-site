# Nepsis design tokens («Ζεστό Φως», light only)

Source of truth: `assets/css/theme.css`. This file documents the tokens
that are already live. It changes no visual output.

## Color

Warm paper and ink. The site is light only; there is no dark theme.

| Token | Value | Role |
|---|---|---|
| `--np-canvas` | `#FFFDF8` | Page background |
| `--np-surface` | `#FFFFFF` | Cards, panels, header |
| `--np-surface-muted` | `#F7F0E6` | Quiet fills (drawers, chips) |
| `--np-text` | `#25211E` | Body and heading text |
| `--np-muted` | `#6E655C` | Secondary text |
| `--np-border` | `#EDE4D8` | Borders and dividers |
| `--np-accent` | `#B8501A` | Primary buttons, focus, active states |
| `--np-on-accent` | `#FFFFFF` | Text on primary buttons (AA contrast) |
| `--np-accent-soft` | `rgba(184,80,26,.10)` | Tinted backgrounds |
| `--np-accent-border` | `rgba(184,80,26,.40)` | Accent borders, button shadow |
| `--np-focus` | `#B8501A` | Keyboard focus outline |
| `--nx-whop` | `#D97706` | Whop / Nepsis+ purchase buttons only, with dark text |

Section accents (`--nx-*`): `--nx-stages #FFE6CF`, `--nx-coach #ECE5F8`,
`--nx-library #E1EEDA`, `--nx-diary #F4EADB`, `--nx-community #FBE1DC`,
`--nx-exams #FFF0B8`, `--nx-pause #D9F0E6`. Each one tints one area.

Rules: the Whop orange is reserved for purchase buttons. The copper
`#B8501A` is the brand fill for everything else. Do not add navy or dark
backgrounds.

## Typography

- Family: `Nunito, ui-rounded, system-ui, sans-serif`.
- Antialiasing on; `text-rendering: optimizeLegibility`.
- The type scale (sizes, line heights) is not yet tokenized. Pages set
  it individually. Phone header controls use 16px.

## Spacing and shape

Not yet tokenized. Values are set per component. Radius and shadow
tokens: one shadow exists, `--np-shadow: 0 18px 40px -28px rgba(126,45,10,.28)`,
used on cards and panels. `--np-modal-shadow` is used on dialogs.

## Components

- **Primary button** (`.btn-primary`, `.primary`, `.tool-button`,
  `.coach-btn`): copper fill, white text, hover `brightness(.94)`.
- **Cards and panels** (`.card`, `.panel`, `.stat`, `.entry`): white
  surface, `--np-border`, `--np-shadow`.
- **Header**: solid white, translucent with blur where supported.
- **Focus**: 2px copper outline on all interactive elements.
- **Touch targets**: at most 480px wide, header controls are at least 44px.
- **Button polish** (`assets/css/polish.css`, loaded last on every page):
  one pill radius, hover lift, press scale, disabled and focus states for
  every button family, plus the header sign-in pill, segmented language
  toggle, coach send button and input focus ring. Page CSS keeps layout;
  polish only unifies control look and reaction.

## Motion

`prefers-reduced-motion` disables animations and transitions.
