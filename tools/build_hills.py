# Makes js/hilldata.js: how high the ground is, from open terrain tiles (AWS Terrain Tiles; for
# Beaconsfield they come from the Environment Agency's laser survey of England).
#   pip install numpy scipy pillow requests; python3 tools/build_hills.py
import base64, io, math, os, concurrent.futures as cf
import numpy as np, requests
from PIL import Image
from scipy.ndimage import gaussian_filter
LAT, LON = 51.60142, -0.637
KX, KY, ZOOM = 111320 * math.cos(math.radians(LAT)), 111250, 14
WEST, EAST, NORTH, SOUTH, STEP = -3500, 1400, -2400, 1500, 25      # metres from the middle of the map
SMOOTH = 25      # metres: cuttings and banks go, because bridges and railways are built as if on the level

def tile(lon, lat):
    n = 2 ** ZOOM
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
a, b = tile(LON + WEST / KX, LAT - NORTH / KY), tile(LON + EAST / KX, LAT - SOUTH / KY)
xs, ys, web = range(int(a[0]), int(b[0]) + 1), range(int(a[1]), int(b[1]) + 1), requests.Session()
def get(t):
    r = web.get(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{ZOOM}/{t[0]}/{t[1]}.png', timeout=30)
    r.raise_for_status()
    d = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(float)
    return t, d[..., 0] * 256 + d[..., 1] + d[..., 2] / 256 - 32768
land = np.zeros((len(ys) * 256, len(xs) * 256))
with cf.ThreadPoolExecutor(8) as pool:
    for t, d in pool.map(get, [(i, j) for i in xs for j in ys]):
        land[(t[1] - ys[0]) * 256:(t[1] - ys[0] + 1) * 256, (t[0] - xs[0]) * 256:(t[0] - xs[0] + 1) * 256] = d
dot = (EAST - WEST) / ((b[0] - a[0]) * 256)
land = gaussian_filter(land, SMOOTH / dot)
gx, gy = np.arange(WEST, EAST + 1, STEP), np.arange(NORTH, SOUTH + 1, STEP)
out = np.zeros((len(gy), len(gx)))
for j, y in enumerate(gy):
    for i, x in enumerate(gx):
        u, v = tile(LON + x / KX, LAT - y / KY)
        u, v = min(max((u - xs[0]) * 256 - .5, 0), land.shape[1] - 2), min(max((v - ys[0]) * 256 - .5, 0), land.shape[0] - 2)
        iu, iv = int(u), int(v); p, q = u - iu, v - iv
        out[j, i] = (land[iv, iu] * (1 - p) + land[iv, iu + 1] * p) * (1 - q) + (land[iv + 1, iu] * (1 - p) + land[iv + 1, iu + 1] * p) * q
data = base64.b64encode(np.round(out * 100).astype('<u2').tobytes()).decode()
js = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'hilldata.js')
open(js, 'w').write(f'// Made by tools/build_hills.py: centimetres above the sea, a row at a time from the north-west. Never open this file.\n'
                    f'export const WEST = {WEST}, NORTH = {NORTH}, STEP = {STEP}, COLS = {len(gx)}, ROWS = {len(gy)};\nexport const HILLS = \'{data}\';\n')
s = np.hypot(*np.gradient(out, STEP))
print(out.shape, out.min().round(), out.max().round(), 'slope % middle, 95th, most:', [round(float(v) * 100, 1) for v in (np.median(s), np.percentile(s, 95), s.max())], len(data) // 1024, 'KB')
