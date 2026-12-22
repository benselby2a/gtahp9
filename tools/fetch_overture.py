"""Fetch the game area's map data from Overture Maps (OpenStreetMap-derived, public S3 bucket).

Reads only the parquet row groups whose bounding boxes touch the game area.
Usage: pip install pyarrow s3fs shapely && python3 fetch_overture.py [release]
Writes osm/<type>.json next to this script.
"""
import json, math, os, sys
from concurrent.futures import ThreadPoolExecutor
import pyarrow.parquet as pq, s3fs, shapely

LAT, LON, R = 51.59945, -0.65386, 1750      # map centre, one mile plus a margin
dy = R / 111250; dx = R / (111320 * math.cos(math.radians(LAT)))
BOX = (LON - dx, LAT - dy, LON + dx, LAT + dy)
BUCKET = 'overturemaps-us-west-2/release/'
HERE = os.path.dirname(os.path.abspath(__file__))
TYPES = {
    'segment': 'theme=transportation/type=segment', 'building': 'theme=buildings/type=building',
    'land_use': 'theme=base/type=land_use', 'land': 'theme=base/type=land',
    'water': 'theme=base/type=water', 'infrastructure': 'theme=base/type=infrastructure',
    'place': 'theme=places/type=place',
}
SKIP = {'geometry', 'bbox', 'sources', 'websites', 'socials', 'emails', 'phones', 'addresses'}
fs = s3fs.S3FileSystem(anon=True, client_kwargs={'region_name': 'us-west-2'}, config_kwargs={'max_pool_connections': 12})


def groups(f):
    m = f.metadata
    ix = {m.schema.column(i).path: i for i in range(m.num_columns)}
    for g in range(m.num_row_groups):
        s = {k: m.row_group(g).column(ix['bbox.' + k]).statistics for k in ('xmin', 'xmax', 'ymin', 'ymax')}
        if s['xmin'].min <= BOX[2] and s['xmax'].max >= BOX[0] and s['ymin'].min <= BOX[3] and s['ymax'].max >= BOX[1]:
            yield g


def scan(path):
    out = []
    with fs.open(path, block_size=2 ** 20) as h:
        f = pq.ParquetFile(h)
        for g in groups(f):
            t = f.read_row_group(g)
            for r in t.to_pylist():
                b = r['bbox']
                if b['xmin'] <= BOX[2] and b['xmax'] >= BOX[0] and b['ymin'] <= BOX[3] and b['ymax'] >= BOX[1]:
                    d = {k: v for k, v in r.items() if k not in SKIP and v not in (None, [], {})}
                    d['g'] = json.loads(shapely.to_geojson(shapely.set_precision(shapely.from_wkb(r['geometry']), 1e-7)))
                    out.append(d)
    return out


if __name__ == '__main__':
    rel = sys.argv[1] if len(sys.argv) > 1 else sorted(p.split('/')[-1] for p in fs.ls(BUCKET))[-1]
    os.makedirs(HERE + '/osm', exist_ok=True)
    for name, sub in TYPES.items():
        files = fs.ls(f'{BUCKET}{rel}/{sub}')
        with ThreadPoolExecutor(6) as ex:
            rows = [r for part in ex.map(scan, files) for r in part]
        json.dump(rows, open(f'{HERE}/osm/{name}.json', 'w'), default=str, separators=(',', ':'))
        print(rel, name, len(files), 'files', len(rows), 'rows', flush=True)
