# Nepsis design tokens («Ζεστό Φως», light only)

Source of truth: `assets/css/theme.css`. This file documents the live shared
palette and design primitives. Page-specific CSS may control layout, but must
use the shared `--np-*` tokens for colors, type, space, and common elevation.

## Colour

| Token | Value | Role |
|---|---|---|
| `--np-canvas` | `#FFFDF8` | Warm-paper page background |
| `--np-surface` | `#FFFFFF` | Cards, header, and modal surfaces |
| `--np-surface-muted` | `#F7F0E6` | Quiet zones, inputs, and hover rows |
| `--np-text` | `#25211E` | Primary ink |
| `--np-muted` | `#6E655C` | Secondary ink |
| `--np-soft` | `#5A5148` | Long-form secondary text |
| `--np-border` | `#EDE4D8` | Rules and dividers |
| `--np-accent` | `#F0702A` | Primary button fills |
| `--np-accent-hover` | `#DB5F1D` | Hover fill |
| `--np-on-accent` | `#2A1408` | Dark text on bright accent fills |
| `--np-accent-ink` | `#B8501A` | Copper text and link accent |
| `--np-focus` | `#B8501A` | Keyboard focus indicator |
| `--np-whop` | `#D97706` | Purchase controls only |

Section tint tokens are `--np-stages`, `--np-coach`, `--np-library`,
`--np-diary`, `--np-community`, `--np-exams`, `--np-pause`, `--np-plus`,
and `--np-mine`. Their `*-deep` companions are decorative strokes and fills,
not text colors on paper.

Rules: bright orange is for filled controls with dark ink; copper is for text,
links, and focus. Whop amber is reserved for purchase buttons. The site remains
light-only.

## Typography

- Sans: `Nunito, ui-rounded, system-ui, -apple-system, "Segoe UI", sans-serif`.
- Serif accent: `Literata, Georgia, "Times New Roman", serif`.
- Sizes: `--np-fs-xs` through `--np-fs-2xl`; display uses `--np-fs-display`.
- Body line height: `--np-lh-body`; tight display line height: `--np-lh-tight`.

## Space and shape

Spacing tokens run from `--np-sp-1` (4px) through `--np-sp-9` (96px).
Radius tokens range from `--np-r-sm` to `--np-r-xl`, with `--np-r-pill` for
pills. Elevation tokens are `--np-shadow-sm`, `--np-shadow-md`, `--np-shadow-lg`,
and `--np-modal-shadow`.

The shared content width is `--np-page-width` (1180px), with `--np-gutter` (20px).
Stacking levels use the `--np-z-*` tokens.

## Components and accessibility

- Primary controls use the bright accent and dark `--np-on-accent` text.
- Text accents and links use copper `--np-accent-ink`.
- Cards use white surfaces and warm borders.
- Keyboard focus uses a visible 2px copper outline.
- Phone header controls retain thumb-sized hit areas; reduced-motion settings
  disable long animations and transitions.
