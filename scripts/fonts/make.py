"""Makes the site's three pairs of font files in assets/fonts/ from the originals in Google Fonts (OFL 1.1).

    python3 make.py <folder with the .ttf files> <repo>/assets/fonts      needs: pip install fonttools brotli

ZenMaruGothic-Black         headings and the timer
MPLUSRounded1c-Medium/-Bold everything else

What changes from the originals:
- only the Greek and Latin letters the site uses are kept (the originals are 3.5 MB each, mostly Japanese),
- they are scaled and their line metrics set, so a line of text stands as high and as wide as the site's layout expects,
- "…" stands on the line, as in Greek and English (Japanese fonts put it at mid-height),
- Zen Maru Gothic gets digits of equal width (`tnum`), so a running timer does not shake.
"""
import sys
from fontTools import subset
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

src, out = sys.argv[1], sys.argv[2]
GREEK = [*range(0x370, 0x400), *range(0x1F00, 0x2000)]
LATIN = [*range(0x20, 0x7F), *range(0xA0, 0x100), 0x131, 0x152, 0x153, 0x2BB, 0x2BC, 0x2C6, 0x2DA, 0x2DC, *range(0x2000, 0x2070),
         0x2074, 0x20AC, 0x2122, 0x2191, 0x2193, 0x2212, 0x2215]
FILES = [  # original, name on the site, scale, ascent, descent (parts of an em)
    ("ZenMaruGothic-Black", "zen-maru-black", .9, .9, .3),
    ("MPLUSRounded1c-Medium", "mplus-rounded-medium", .96, 1.066, .3),
    ("MPLUSRounded1c-Bold", "mplus-rounded-bold", .96, 1.066, .3),
]


def equal_digits(font):
    cmap, hmtx, glyf, order = font.getBestCmap(), font["hmtx"], font["glyf"], font.getGlyphOrder()
    names = [cmap[ord(d)] for d in "0123456789"]
    width = max(hmtx[n][0] for n in names)
    font.setGlyphOrder(order + [n + ".tnum" for n in names])
    for n in names:
        advance, left = hmtx[n]
        glyph = glyf[n]
        assert not glyph.isComposite()
        shift = (width - advance) // 2
        new = type(glyph)()
        new.__dict__.update(glyph.__dict__)
        new.expand(glyf)
        new.coordinates = glyph.coordinates.copy()
        new.coordinates.translate((shift, 0))
        glyf[n + ".tnum"] = new
        new.recalcBounds(glyf)
        hmtx[n + ".tnum"] = (width, left + shift)
        if "vmtx" in font:
            font["vmtx"][n + ".tnum"] = font["vmtx"][n]
    addOpenTypeFeaturesFromString(font, "feature tnum {" + "".join(f"sub {n} by {n}.tnum;" for n in names) + "} tnum;", tables=["GSUB"])


def low_ellipsis(font):
    cmap, glyf = font.getBestCmap(), font["glyf"]
    dot, dots = cmap[ord(".")], cmap[0x2026]
    step = font["hmtx"][dot][0]
    pen = TTGlyphPen(font.getGlyphSet())
    for i in range(3):
        pen.addComponent(dot, (1, 0, 0, 1, i * step, 0))
    glyf[dots] = pen.glyph()
    glyf[dots].recalcBounds(glyf)
    font["hmtx"][dots] = (3 * step, glyf[dots].xMin)


for original, name, scale, ascent, descent in FILES:
    for script, codes in (("greek", GREEK), ("latin", LATIN)):
        font = TTFont(f"{src}/{original}.ttf")
        options = subset.Options(layout_features=["kern", "mark", "mkmk", "ccmp"], hinting=False, notdef_outline=True, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14])
        options.drop_tables += ["vhea", "vmtx", "VORG", "BASE", "DSIG"]
        cut = subset.Subsetter(options)
        # In Zen Maru Gothic these stand in a full Japanese square; without them the text font draws them.
        cut.populate(unicodes=[c for c in codes if not (original.startswith("Zen") and c in (0x2032, 0x2033, 0x2191, 0x2193))])
        cut.subset(font)
        if script == "latin":
            low_ellipsis(font)
        if original.startswith("Zen") and script == "latin":
            equal_digits(font)
        em = round(font["head"].unitsPerEm / scale)
        font["head"].unitsPerEm = em
        hhea, os2 = font["hhea"], font["OS/2"]
        hhea.ascent = os2.sTypoAscender = os2.usWinAscent = round(ascent * em)
        hhea.descent = os2.sTypoDescender = -round(descent * em)
        os2.usWinDescent = round(descent * em)
        hhea.lineGap = os2.sTypoLineGap = 0
        font.flavor = "woff2"
        font.save(f"{out}/{name}-{script}.woff2")
        print(name, script, len(font.getBestCmap()))
