"""Pick out Beaconsfield's trees from a map of how tall they are, into ../js/treedata.js, and
work out what kind each is likely to be: what is still green in January is an evergreen.

The heights are Meta and WRI's 1 m Global Canopy Height map, made from satellite photographs
(CC BY 4.0). The colours are from Copernicus Sentinel-2, clear days in winter and summer, 10 m
to a dot: enough to tell a pine wood from a beech wood, but not one garden tree. Run after build_map.py:  pip install rasterio pyproj scipy; python3 tools/build_trees.py
"""
import base64, json, math, os, re
import numpy as np, rasterio
from pyproj import Transformer
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from scipy import ndimage
from shapely.geometry import LineString, Polygon

H = os.path.dirname(os.path.abspath(__file__))
TILE = 'https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/031313131.tif'
WEST, NORTH, STEP = -2900, -1750, 0.75           # metres, the game's own (y south)
SCENES = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/30/U/XC/'
WINTER = ['2023/2/S2B_30UXC_20230215_0_L2A', '2024/1/S2A_30UXC_20240126_0_L2A', '2025/1/S2B_30UXC_20250125_0_L2A',
          '2023/1/S2A_30UXC_20230121_0_L2A', '2022/12/S2B_30UXC_20221207_0_L2A', '2025/1/S2C_30UXC_20250130_1_L2A']
SUMMER = ['2022/6/S2A_30UXC_20220615_0_L2A', '2025/7/S2B_30UXC_20250704_0_L2A', '2025/6/S2B_30UXC_20250604_0_L2A']
# the same order as js/treekinds.js
BEECH, OAK, BIRCH, PINE, CONIFER, GARDEN = range(6)
SMALLEST = 2.5                                    # metres tall: anything less is a shrub

M = json.loads(re.search(r'window\.MAP=(.*);\n', open(H + '/../map.js').read(), re.S).group(1))
xs, ys = M['bound'][::2], M['bound'][1::2]
wide, deep = int((max(xs) - WEST) / STEP), int((max(ys) - NORTH) / STEP)

# the heights, on a grid in the game's metres
to = Transformer.from_crs(4326, 3857, always_xy=True)
lonlat = lambda x, y: (M['lon'] + x / M['kx'], M['lat'] - y / M['ky'])
X, Y = np.meshgrid(WEST + (np.arange(wide) + 0.5) * STEP, NORTH + (np.arange(deep) + 0.5) * STEP)
mx, my = to.transform(*lonlat(X, Y))
with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(TILE) as d:
    w = rasterio.windows.from_bounds(mx.min() - 20, my.min() - 20, mx.max() + 20, my.max() + 20, d.transform)
    raw, t = d.read(1, window=w).astype('float32'), d.window_transform(w)
col, row = (mx - t.c) / t.a - 0.5, (my - t.f) / t.e - 0.5
tall = ndimage.map_coordinates(raw, [row, col], order=1)

# the photographs can be a few metres out: slide them to where the roads have the fewest trees
flip = from_origin(0, 0, 1, 1)
px = lambda p: [((p[i] - WEST) / STEP, -(p[i + 1] - NORTH) / STEP) for i in range(0, len(p), 2)]
roads = rasterize([LineString(px(e['p'])).buffer(e['w'] / 2 / STEP) for e in M['edges'] if e['w'] >= 5], (deep, wide), transform=flip).astype(bool)
roofs = rasterize([Polygon(px(b['p'])) for b in M['buildings']], (deep, wide), transform=flip).astype(bool)
clear = np.argwhere(roads | roofs)
best = min(((np.mean(tall[np.clip(clear[:, 0] + dy, 0, deep - 1), np.clip(clear[:, 1] + dx, 0, wide - 1)]), dx, dy) for dx in range(-10, 11) for dy in range(-10, 11)))
still = np.mean(tall[clear[:, 0], clear[:, 1]])
tall = ndimage.shift(tall, (-best[2], -best[1]), order=0)
print(f'moved by {best[1] * STEP:.1f}, {best[2] * STEP:.1f} m; mean height over roads and roofs {still:.2f} to {best[0]:.2f}')

inside = rasterize([Polygon(px(M['bound']))], (deep, wide), transform=flip).astype(bool)
leaves = (tall > SMALLEST) & inside
print(f'{leaves.sum() / inside.sum():.1%} of the map is under trees')

# the tallest spot not yet under a tree becomes one, as wide as its height and the gap allow
smooth, room = ndimage.gaussian_filter(tall, 1), ndimage.distance_transform_edt(leaves) * STEP
order = np.argwhere(leaves & ~roads)
order = order[np.argsort(-smooth[order[:, 0], order[:, 1]])]
free, out = leaves.copy(), []
for r, c in order:
    if not free[r, c]: continue
    crown = min(2 + smooth[r, c] * 0.2, max(2.3, room[r, c] + 2), 6)
    n = int(crown * (1.3 if room[r, c] < 9 else 1.5) / STEP)          # deep in a wood, nobody can see the gaps
    y, x = np.ogrid[-n:n + 1, -n:n + 1]
    r0, r1, c0, c1 = max(0, r - n), min(deep, r + n + 1), max(0, c - n), min(wide, c + n + 1)
    free[r0:r1, c0:c1] &= ~((x * x + y * y <= n * n)[r0 - r + n:r1 - r + n, c0 - c + n:c1 - c + n])
    out.append((r, c, crown))
# a speck on its own is as likely a shed as a tree
out = [t for t in out if room[t[0], t[1]] > 0.8 or smooth[t[0], t[1]] > 4]

# how much of its summer green each tree keeps in winter. Leafless woods here keep about 0.72
rows, cols = np.array([t[0] for t in out]), np.array([t[1] for t in out])
east, north = Transformer.from_crs(4326, 32630, always_xy=True).transform(*lonlat(X[rows, cols], Y[rows, cols]))
def band(scene, name):
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(f'{SCENES}{scene}/{name}.tif') as d:
        w = rasterio.windows.from_bounds(east.min() - 50, north.min() - 50, east.max() + 50, north.max() + 50, d.transform).round_offsets().round_lengths()
        a, t = d.read(1, window=w).astype('float32'), d.window_transform(w)
    return ndimage.map_coordinates(a, [(north - t.f) / t.e - 0.5, (east - t.c) / t.a - 0.5], order=1)
def green(scenes):
    pairs = [(band(s, 'B08'), band(s, 'B04')) for s in scenes]
    return np.median([(n - r) / (n + r + 1) for n, r in pairs], 0)
kept = green(WINTER) / np.maximum(green(SUMMER), 0.2)
wooded = ndimage.uniform_filter(leaves.astype('float32'), int(30 / STEP))[rows, cols] > 0.62
heights = smooth[rows, cols]
chance = np.random.default_rng(1690)
def kind(k, wood, h):
    if wood: odds = [0, 0, 0, 0.62, 0.38, 0] if k > 0.87 else [0.55, 0.25, 0.14, 0.03, 0.03, 0]      # the Chilterns: beech first
    elif h < 6: odds = [0, 0, 0.1, 0, 0.4 if k > 0.95 else 0.2, 0.5 if k > 0.95 else 0.7]
    elif k > 0.95: odds = [0.08, 0.12, 0.1, 0.2, 0.4, 0.1]                                            # lawns stay green too, so only likelier
    else: odds = [0.2, 0.27, 0.2, 0.08, 0.13, 0.12]
    return chance.choice(6, p=odds)
kinds = [int(kind(*t)) for t in zip(kept, wooded, heights)]
out = [(*t, n, h) for t, n, h in zip(out, kinds, heights)]
print('kept', np.percentile(kept, [10, 50, 90]).round(2), 'kinds', np.bincount(kinds), 'heights', np.percentile(heights, [5, 25, 50, 75, 95, 100]).round(1))
# neighbours together, and four bytes each: a quarter of a metre across and down, and one of 16 widths
out.sort(key=lambda t: (t[0] // 40, t[1]))
packed = np.array([(int((c + 0.5) * STEP * 4) << 18) | (int((r + 0.5) * STEP * 4) << 4) | min(15, round((k - 2) * 3.7)) for r, c, k, *_ in out], dtype='<u4')
# and one more: the kind, then the height in metres
sorts = np.array([(min(31, round(h)) << 3) | n for *_, n, h in out], dtype='u1')
text, more = base64.b64encode(packed.tobytes()).decode(), base64.b64encode(sorts.tobytes()).decode()
open(H + '/../js/treedata.js', 'w').write('// Generated by tools/build_trees.py: too long to read. Tree heights (c) Meta and World Resources Institute, CC BY 4.0; their kinds from Copernicus Sentinel-2.\n'
    f'export const WEST = {WEST}, NORTH = {NORTH};\nexport const TREES = \'{text}\';\nexport const SORTS = \'{more}\';\n')
print(f'{len(out)} trees, {(len(text) + len(more)) // 1024} KB, widths', np.percentile([t[2] for t in out], [10, 50, 90]).round(1))
