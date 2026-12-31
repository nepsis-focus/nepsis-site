# Nepsis design system: a shelf of real tools

One stylesheet, `assets/css/nepsis.css`, holds every token, control and shared layer. A page adds at most
one or two small files from `assets/css/pages/` for what only it has.

## The idea

Nepsis is about putting the phone down and using your hands and your head. So the site looks like a shelf
of real tools: a clay timer, an hourglass, a notebook, wooden blocks. Every section stands on a wall made of
a material (paper, plaster, felt) in a brand colour. Whatever you press is a slab with an edge that goes
down under the finger.

The boldness is spent on the objects and the timer. Everything around them stays quiet.

## Colour (brand palette, unchanged)

| Token | Value | Role |
|---|---|---|
| `--night` | `#2B0D03` | page |
| `--cocoa` | `#3D1407` | surfaces, quiet slabs |
| `--umber` | `#4A1A08` | raised surfaces |
| `--apricot` | `#FBBA72` | main button, focus ring, running timer |
| `--ember` | `#BB4D00` | wall of the learning and Nepsis+ pages |
| `--brandy` | `#8F250C` | wall of the personal and about pages |
| `--cream` | `#FFF3E2` | text |
| `--sand` | `#F0C49A` | secondary text |

Walls are chosen with `data-wall` on `<body>`: `focus` apricot, `learn` and `plus` ember, `me` and `about`
brandy, `together` clay. The wall says where you are before you read a word.

Text contrast is at least 4.5:1 (3:1 for large text); `scripts/guardrails-browser.test.mjs` measures it.

## Type

- **Zen Maru Gothic Black** for headings and the timer.
- **M PLUS Rounded 1c** for everything else: Medium for text, Bold from 600 up.

Round letters are the owner's choice (v231): no font with sharp corners comes back. Both are served from `assets/fonts/`,
with separate Greek and Latin files made by `scripts/fonts/make.py`. Never smaller than 12px. Fields are at
least 16px, so an iPhone does not zoom. No all-caps: in Greek it loses the accents.

## Layout

- `--page` 1160px, `--gutter` 20 to 40px, `--measure` 66 characters.
- The same content on a phone and on a computer. Width changes how many things stand next to each other, and since
  v226 the order around the timer: on a phone the timer comes first with the start button under it, and on a computer
  the running timer fills the screen with its buttons beside it. One button differs too: a phone is put face
  down, a computer goes to full screen.
- Since v227 also: the end of a session is a lit paper wall with what was earned on a full-width shelf, words under it
  on a phone and beside it on a computer. The footer is five drawers on a phone (`shell.js`) and columns on a computer.
  The three practice drawers stand side by side from 1160px.
- Heights in `svh`, never `vh`.

## What changes with the visitor

- **Light.** `data-light` on `<html>` (morning, day, evening, night) comes from the device's clock before paint.
  Dark walls are lit by shading what is far from the light; paper walls use `--light-paper`. Text contrast is the
  limit: check it on real pixels in all four lights before changing a stop.
- **My shelf.** `assets/js/journey.js` holds nine goals and their objects. What was earned stays (`nepsis-shelf:*`).
  Since v229 home says what this is on the first screen, then how it works and what you win: three goals for a first
  visit, the person's own shelf after that. Practice and the end of a session name the next goal
  (`NepsisJourney.shelf`). On a phone the consent question stands under Start on home, never over it.
- **What it is for.** Every page carries the name it has in the menu, and the sentence under it starts with when it
  helps ("Για όταν…"). Every menu item has the same in a few words (`what` in `build-shell.mjs`). A new page needs both.
- **While the time runs** `html.is-focusing` leaves only the timer. `#focusRest` or pause brings the page back.
- **One timer** (`phone-down.js`, v229): "With the phone face down" on a phone, "In full screen" on a computer. A choice
  beside Start and beside Pause, never a second timer. Leaving gives ten seconds to come back, then the timer pauses and
  keeps the minutes. `focus-zone` explains it, holds the credits card and is the phone's side when paired.
- **Mini timer** (`assets/css/mini-timer.css`): the same clay clock on a small shelf, in a window that stays on top.
  It loads `nepsis.css`, so never give it colours of its own.
- **Picture of the week** and **three first steps** are native dialogs. Neither sends anything.

## Controls

| Class | Use |
|---|---|
| `.btn` | the one main action of a view |
| `.btn-quiet` (also `.btn-ghost`, `.secondary`) | everything else |
| `.tap` | a link that stands alone, so it still has 44px |
| `.links` | list of destinations with one line each |
| `details.practice-more`, `details.fold` | things that wait behind a name that says what is inside |

Every control is at least 44×44px, has a visible focus ring, and its label never breaks in two lines.

## Objects

`assets/things/name.webp` is one still picture. `name-turn.webp` has 15 views of the same object, and
`assets/js/things.js` shows the one that matches the scroll or the mouse. They are our own renders
(`scripts/things/`, Blender from Python). The one exception is the page of the national exams: its cubes are real 3D
(`scripts/cubes3d/`, three.js in our own bundle of about 137 KB), fetched after the page is ready. The picture stays on
weak phones. With reduced motion or data saver only the
still picture is shown.

```html
<span class="thing" data-thing="timer"><img src="assets/things/timer.webp" width="440" height="440" alt=""></span>
```

## Motion

Motion answers a person: a slab goes down, an object turns, the knob follows the finger. Nothing moves on its own
while someone is reading or while a timer runs. `prefers-reduced-motion` stops it all.

The timer never jumps: inside Practice `moveClock` carries it from where it was to where it stands now. `@view-transition`
between pages was tried in v226 and left out, because Chromium raised script errors on some page changes.

`assets/js/motion.js` fetches GSAP (`assets/js/vendor/`, version 3.15.1, GreenSock's standard no-charge licence) after the
page is ready, only where something needs weight: the knob keeps turning when it is flicked, what was earned flies to its
shelf at the end of a session, a ball rolls once along "one thing leads to the next". Only `transform` and `opacity` move.
Everything works without it, and it is never fetched with reduced motion or data saver.

## How a page opens

Not every page opens the same way. `.head-stage` puts one large object in the middle (national exams), `.head-row` one
object for each word (how it works), `.head-flip` the object first (community), `.on-paper.w-apricot` changes the wall
(what Nepsis is), and the library has its search on the wall. The rest have words on the left and the object on the right.

## Shell

Head, header, menu, footer and scripts come from `scripts/build-shell.mjs`. Change them there, then:

```
node scripts/build-shell.mjs          # writes them into every page
node scripts/build-shell.mjs --check  # fails if a page is out of step
```

Raise `VERSION` in that file and in `sw.js` whenever CSS or JS changes, so no phone keeps an old copy.

## Language

Greek is the default. Every text has `data-el` and `data-en`; labels have `data-aria-el` and `data-aria-en`.
`<html lang>` is the one place that says which language is shown, and `assets/js/i18n.js` is the only file that changes
it. Spanish, Italian, French, German and Portuguese come from `assets/i18n/`; a missing text appears in English.
