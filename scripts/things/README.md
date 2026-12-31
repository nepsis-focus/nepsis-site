# The objects of the site

Sources of `assets/things/`. Needs `pip install bpy pillow numpy`; nothing here runs on the site or in CI.

- `kit.py` materials, light and camera; `things.py` the objects, 15 views each, into `o/`
- `dial.py` the clay timer and its knob, into `d/`; `plank.py` the shelf; `tex.py` paper, plaster and felt
- `mk.py` cuts everything to size and writes the `.webp` files
- `mkcount.py` + `cutcount.py` the three-cube calendar of the national exams page: the empty one and a sheet with every number (needs `font.ttf`: `assets/fonts/zen-maru-black-latin.woff2` saved as TTF, so the numbers match the headings)
