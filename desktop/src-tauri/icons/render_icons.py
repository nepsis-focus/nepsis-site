"""Draw the Nepsis tray and app icons. White ground, orange mark, orange dot when active."""

import struct
import zlib
from pathlib import Path

ORANGE = (217, 119, 6)
WHITE = (255, 255, 255)
HERE = Path(__file__).resolve().parent


def circle(size, active):
    rows = []
    center = (size - 1) / 2
    radius = size * 0.26
    dot_center = size * 0.80
    dot_radius = size * 0.11
    for y in range(size):
        row = bytearray()
        for x in range(size):
            red, green, blue = WHITE
            distance = ((x + 0.5 - center) ** 2 + (y + 0.5 - center) ** 2) ** 0.5
            cover = max(0.0, min(1.0, radius - distance + 0.5))
            if cover:
                red = round(WHITE[0] + (ORANGE[0] - WHITE[0]) * cover)
                green = round(WHITE[1] + (ORANGE[1] - WHITE[1]) * cover)
                blue = round(WHITE[2] + (ORANGE[2] - WHITE[2]) * cover)
            if active:
                dot = ((x + 0.5 - dot_center) ** 2 + (y + 0.5 - dot_center) ** 2) ** 0.5
                dot_cover = max(0.0, min(1.0, dot_radius - dot + 0.5))
                if dot_cover:
                    red = round(red + (ORANGE[0] - red) * dot_cover)
                    green = round(green + (ORANGE[1] - green) * dot_cover)
                    blue = round(blue + (ORANGE[2] - blue) * dot_cover)
            row += bytes((red, green, blue, 255))
        rows.append(bytes(row))
    return rows


def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def png_bytes(size, rows):
    raw = b"".join(b"\x00" + row for row in rows)
    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def dib_bytes(size, rows):
    header = struct.pack("<IiiHHIIiiII", 40, size, size * 2, 1, 32, 0, size * size * 4, 0, 0, 0, 0)
    pixels = bytearray()
    for y in range(size - 1, -1, -1):
        row = rows[y]
        for x in range(size):
            index = x * 4
            pixels += bytes((row[index + 2], row[index + 1], row[index], row[index + 3]))
    mask_stride = ((size + 31) // 32) * 4
    return header + bytes(pixels) + bytes(mask_stride * size)


def write_png(path, size, active):
    path.write_bytes(png_bytes(size, circle(size, active)))


def write_ico(path, sizes):
    images = [(size, dib_bytes(size, circle(size, False))) for size in sizes]
    header = struct.pack("<HHH", 0, 1, len(images))
    offset = 6 + 16 * len(images)
    entries = b""
    blobs = b""
    for size, blob in images:
        shown = 0 if size >= 256 else size
        entries += struct.pack("<BBBBHHII", shown, shown, 0, 0, 1, 32, len(blob), offset)
        offset += len(blob)
        blobs += blob
    path.write_bytes(header + entries + blobs)


def main():
    write_png(HERE / "32x32.png", 32, False)
    write_png(HERE / "128x128.png", 128, False)
    write_png(HERE / "128x128@2x.png", 256, False)
    write_png(HERE / "tray-idle.png", 64, False)
    write_png(HERE / "tray-active.png", 64, True)
    write_ico(HERE / "icon.ico", [16, 32, 48, 256])


if __name__ == "__main__":
    main()
