#!/usr/bin/env python3
"""Builds the 3D moon's maps (public/moon/) for the Sun & Moon page.

    pip install numpy opencv-python pillow
    python3 scripts/build-moon-maps.py <colour map> <elevation map>

Source data: NASA's CGI Moon Kit (https://svs.gsfc.nasa.gov/4720, public domain):
  colour     lroc_color_16bit_srgb_4k.tif  Lunar Reconnaissance Orbiter Camera (LROC, ASU)
  elevation  ldem_16_uint.tif              Lunar Orbiter Laser Altimeter (LOLA)
Both are equirectangular with 0° longitude (the middle of the near side) in the centre. The
elevation may also be an 8-bit RGB PNG that packs it as (red * 256 + green) * 8 - 10000 metres.

Written, all cropped to 100° either side of the near side's centre (libration never shows more):
  color.webp / color-sm.webp    albedo, sRGB
  relief.webp / relief-sm.webp  three grey tiles, top to bottom: slope towards the east, slope
                                towards the north (both 0.5 ± 0.5·√|slope|), height (0–1)
  disc.webp                     the full near side as a flat disc, for small moons and no WebGL
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'public' / 'moon'
HALF_LON = 100
RADIUS_M = 1737400
SATURATION = 0.5  # the source stretches the colour; the eye sees far less of it

cv2.setNumThreads(2)


def crop(img):
    h, w = img.shape[:2]
    half = round(w * HALF_LON / 360)
    return img[:, w // 2 - half : w // 2 + half]


def read_elevation(path):
    img = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if img.ndim == 3:
        return (img[..., 2].astype(np.float32) * 256 + img[..., 1]) * 8 - 10000
    # ldem_*_uint: half-metres above -10 km
    return img.astype(np.float32) / 2 - 10000


def save(img, name, quality):
    Image.fromarray(img).save(OUT / name, quality=quality, method=6)
    print(f'{name}: {img.shape[1]}x{img.shape[0]}, {(OUT / name).stat().st_size / 1024:.0f} KB')


def main(colour_path, elevation_path):
    OUT.mkdir(parents=True, exist_ok=True)
    colour = cv2.cvtColor(cv2.imread(colour_path, cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)
    grey = cv2.cvtColor(cv2.cvtColor(colour, cv2.COLOR_RGB2GRAY), cv2.COLOR_GRAY2RGB)
    colour = cv2.addWeighted(colour, SATURATION, grey, 1 - SATURATION, 0)
    near = crop(colour)
    save(cv2.resize(near, (2048, 1844), interpolation=cv2.INTER_AREA), 'color.webp', 80)
    save(cv2.resize(near, (1024, 922), interpolation=cv2.INTER_AREA), 'color-sm.webp', 78)

    z = read_elevation(elevation_path)
    h, w = z.shape
    lat = (0.5 - (np.arange(h) + 0.5) / h) * np.pi
    step = np.pi / h * RADIUS_M
    east = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * step * np.maximum(np.cos(lat), 0.06)[:, None])
    north = -np.gradient(z, axis=0) / step
    code = lambda s: 0.5 + 0.5 * np.sign(s) * np.sqrt(np.minimum(np.abs(s), 1))
    height = (z - z.min()) / (z.max() - z.min())
    print(f'height tile: 0 = {z.min():.0f} m, 1 = {z.max():.0f} m')
    for name, size, q in (('relief.webp', (1500, 1350), 72), ('relief-sm.webp', (750, 675), 72)):
        tiles = [
            cv2.resize(crop(t).astype(np.float32), size, interpolation=cv2.INTER_AREA)
            for t in (code(east), code(north), height)
        ]
        save(np.clip(np.vstack(tiles) * 255 + 0.5, 0, 255).astype(np.uint8), name, q)

    n = 512
    y, x = np.mgrid[0:n, 0:n].astype(np.float32)
    x, y = (x + 0.5) / n * 2 - 1, 1 - (y + 0.5) / n * 2
    depth = np.sqrt(np.maximum(0, 1 - x * x - y * y))
    H, W = colour.shape[:2]
    u = (np.arctan2(x, depth) / (2 * np.pi) + 0.5) * W
    v = (0.5 - np.arcsin(np.clip(y, -1, 1)) / np.pi) * H
    small = cv2.GaussianBlur(colour, (0, 0), W / 2 / (n * np.pi / 2) * 0.5)
    disc = cv2.remap(small, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR)
    save(cv2.convertScaleAbs(disc, alpha=1.1), 'disc.webp', 80)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
