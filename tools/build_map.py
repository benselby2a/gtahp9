"""Compile osm/*.json (from fetch_overture.py) into ../map.js for the game.

Metres, x east, y south, origin at Vinny & Ted. The map outline is the download box with the M40 as its southern edge. Two road levels: 0 = ground (or underpass), 1 = on a bridge deck.
"""
import json, math, os, re, collections
from shapely.geometry import shape, LineString, Point, Polygon, MultiPolygon
from shapely.ops import transform, substring, unary_union, linemerge
from shapely.strtree import STRtree

H = os.path.dirname(os.path.abspath(__file__))
LAT, LON = 51.60142, -0.63700
WEST, EAST, NORTH = -2900, 750, -1750
KX, KY = 111320 * math.cos(math.radians(LAT)), 111250
load = lambda n: json.load(open(f'{H}/osm/{n}.json'))
proj = lambda g: transform(lambda x, y, z=None: ((x - LON) * KX, (LAT - y) * KY), g)
geo = lambda r: proj(shape(r['g']))
name = lambda r: (r.get('names') or {}).get('primary') or ''


def outline():
    """The playable polygon, and the wider one that is drawn (it takes in the motorway)."""
    ways = [geo(s) for s in load('segment') if s.get('class') == 'motorway']
    pts = [g.interpolate(d) for g in ways for d in range(0, int(g.length) + 1, 4)]
    south = []
    for x in [WEST] + list(range(WEST + 50, EAST, 50)) + [EAST]:
        ys = [p.y for p in pts if abs(p.x - x) <= 40]
        south.append((x, min(ys) - 14))
    bound = Polygon([(WEST, NORTH), (EAST, NORTH)] + south[::-1]).buffer(0)
    scenery = unary_union([g.buffer(45) for g in ways]).intersection(Polygon([(WEST, NORTH), (EAST, NORTH), (EAST, 1300), (WEST, 1300)]))
    return bound, unary_union([bound, scenery]).buffer(0)


BOUND, AREA = outline()
r1 = lambda v: round(v, 1)
flat = lambda cs: [r1(v) for c in cs for v in c[:2]]

WIDTH = dict(motorway=11.5, trunk=9.5, primary=8.4, secondary=8, tertiary=7.4, unclassified=6, residential=6.8,
             service=5, track=3.2, footway=1.8, path=1.5, bridleway=2, cycleway=2.2, steps=2, living_street=6)
DRIVE = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'track', 'living_street'}
MPH = dict(motorway=70, trunk=40, primary=30, secondary=30, tertiary=30, unclassified=30, residential=30, service=12, track=10)


def ruled(rules, a, b):
    """values of a linear-referenced rule list that cover the middle of [a, b]"""
    m = (a + b) / 2
    return [x for x in rules or [] if not x.get('between') or x['between'][0] <= m <= x['between'][1]]


# ---------------------------------------------------------------- roads and rail
nodes, nid, edges, rails, closures = [], {}, [], [], []


def node(key, p):
    if key not in nid:
        nid[key] = len(nodes); nodes.append([r1(p[0]), r1(p[1])])
    return nid[key]


raw = []                                        # (start key, end key, line, props)
for s in load('segment'):
    if s['subtype'] not in ('road', 'rail'): continue
    line = geo(s)
    if not line.intersects(AREA) or line.length < .5: continue
    cls = s['class']
    if s['subtype'] == 'rail':
        if cls not in ('standard_gauge', 'unknown') : continue
    elif cls not in WIDTH: continue
    cuts = {0.0: None, 1.0: None}
    for rl in ('level_rules', 'road_flags', 'rail_flags'):
        for x in s.get(rl) or []:
            for t in x.get('between') or []: cuts.setdefault(t, None)
    for c in s['connectors']: cuts[c['at']] = c['connector_id']
    ts = sorted(cuts)
    for a, b in zip(ts, ts[1:]):
        if (b - a) * line.length < .05: continue
        g = substring(line, a, b, normalized=True)
        lv = [x['value'] for x in ruled(s.get('level_rules'), a, b)]
        flags = [f for x in ruled(s.get('road_flags'), a, b) for f in x['values']]
        lv = lv[0] if lv else (1 if 'is_bridge' in flags else -1 if 'is_tunnel' in flags else 0)
        back = fwd = True; private = False
        for x in ruled(s.get('access_restrictions'), a, b):
            w = x.get('when') or {}
            if x['access_type'] == 'denied' and not w.get('mode') and not w.get('using'):
                if w.get('heading') == 'backward': back = False
                elif w.get('heading') == 'forward': fwd = False
        sub = ([x['value'] for x in ruled(s.get('subclass_rules'), a, b)] + [s.get('subclass')])[0]
        sp = ruled(s.get('speed_limits'), a, b)
        sp = next((x['max_speed']['value'] for x in sp if x.get('max_speed')), None)
        ka, kb = (cuts[t] or f"{s['id']}@{t}" for t in (a, b))
        raw.append([ka, kb, g, dict(k=s['subtype'], t=cls, sub=sub, l=lv, n=name(s), o=0 if back and fwd else 1 if fwd else -1, s=sp)])

# Whatever crosses over an underpass becomes a bridge deck, and the underpass becomes ground level.
under = [(g, p) for _, _, g, p in raw if p['l'] < 0]
out = []
for ka, kb, g, p in raw:
    if p['l'] != 0: out.append([ka, kb, g, p]); continue
    hits = [g.project(g.intersection(u).centroid) for u, q in under
            if (p['k'] == 'rail' or p['t'] in ('motorway', 'trunk', 'primary')) and g.crosses(u)]
    if not hits: out.append([ka, kb, g, p]); continue
    lo, hi = max(0, min(hits) - 13), min(g.length, max(hits) + 13)
    for i, (a, b, l) in enumerate([(0, lo, 0), (lo, hi, 1), (hi, g.length, 0)]):
        if b - a > .3:
            out.append([ka if a == 0 else f'{ka}|{kb}|{a:.2f}', kb if b == g.length else f'{ka}|{kb}|{b:.2f}', substring(g, a, b), dict(p, l=l)])
for ka, kb, g, p in out:
    if not g.intersects(AREA): continue
    p['l'] = 1 if p['l'] > 0 else 0
    clip = AREA if p['t'] == 'motorway' or p['k'] == 'rail' else BOUND
    if p['k'] == 'road' and p['t'] in DRIVE and p['t'] != 'motorway' and g.crosses(BOUND.exterior):
        x = g.intersection(BOUND.exterior)
        for q in getattr(x, 'geoms', [x]):
            d = g.project(q.centroid)
            u, v = g.interpolate(max(0, d - 2)), g.interpolate(min(g.length, d + 2))
            if not BOUND.contains(u): u, v = v, u
            closures.append([r1(q.centroid.x), r1(q.centroid.y), round(math.atan2(v.y - u.y, v.x - u.x), 2), WIDTH[p['t']]])
    c = g.intersection(clip)
    parts = [c] if c.geom_type == 'LineString' else [x for x in getattr(c, 'geoms', []) if x.geom_type == 'LineString']
    for i, q in enumerate(parts):
        if q.length < .3: continue
        q = q.simplify(.12); cs = list(q.coords); g0, g1 = g.coords[0], g.coords[-1]
        near = lambda u, v: math.dist(u[:2], v[:2]) < .2
        if p['k'] == 'rail': rails.append(dict(p=flat(cs), l=p['l'], u=int(p['t'] == 'unknown'))); continue
        a = node(ka if near(cs[0], g0) else (ka, kb, i, 'a'), cs[0]); b = node(kb if near(cs[-1], g1) else (ka, kb, i, 'b'), cs[-1])
        cs[0], cs[-1] = nodes[a], nodes[b]
        if p['o'] < 0: a, b = b, a; cs = cs[::-1]
        e = dict(a=a, b=b, t=p['t'], w=WIDTH[p['t']], p=flat(cs))
        if p['t'] == 'service' and p['sub'] == 'driveway': e['w'] = 3.4; e['d'] = 1
        if p['t'] == 'service' and p['sub'] == 'parking_aisle': e['d'] = 1
        if p['o']:
            e['o'] = 1
            if p['t'] in ('trunk', 'primary', 'secondary', 'tertiary'): e['w'] = 7
            elif p['t'] == 'residential': e['w'] = 5
        if p['n']: e['n'] = p['n']
        # bridges over the M40 are closed: the stub inside the map is just road
        if p['l'] and not e.get('d') and q.distance(BOUND.exterior) > 4: e['l'] = 1
        if p['t'] in DRIVE: e['s'] = p['s'] or MPH.get(p['t'], 30)
        edges.append(e)
deg = collections.Counter(n for e in edges for n in (e['a'], e['b']))

# one long polyline for the train
main = linemerge([LineString(list(zip(r['p'][::2], r['p'][1::2]))) for r in rails if not r['u']])
main = sorted(getattr(main, 'geoms', [main]), key=lambda g: -g.length)
track = flat(main[0].coords) if main else []

# ---------------------------------------------------------------- buildings
road_core = unary_union([LineString(list(zip(e['p'][::2], e['p'][1::2]))).buffer(e['w'] / 2 - .6) for e in edges
                         if e['t'] in DRIVE and not e.get('d') and e['t'] not in ('track',) and not e.get('l')])
buildings = []; shapes = []; cut = 0
DULL = re.compile(r'school(?! of)|nursery|childcare|solicit|hospice|funeral|st thomas', re.I)
SCHOOLS = [geo(r).buffer(8) for r in load('land_use') if r.get('class') in ('school', 'kindergarten', 'schoolyard') and 'Polygon' in r['g']['type']]
CHILD = {'preschool', 'elementary_school', 'high_school', 'middle_school', 'school', 'family_service', 'education'}
SCHOOL_PTS = [geo(r) for r in load('place') if r.get('basic_category') in CHILD - {'family_service', 'education'} or re.search(r'nursery|pre-?school|montessori|day care', name(r), re.I) and 'garden' not in name(r).lower()]
in_school = lambda g: any(s.intersects(g.centroid) for s in SCHOOLS) or any(g.distance(q) < 6 for q in SCHOOL_PTS)
for b in load('building'):
    if b.get('is_underground') or (b.get('level') or 0) > 0: continue
    g = geo(b)
    if not BOUND.contains(g.centroid) or g.area < 9: continue
    k = b.get('class') or ''
    open_ = k in ('roof', 'shelter')
    if not open_ and g.intersects(road_core):
        g = g.difference(road_core); cut += 1
        if g.geom_type != 'Polygon': g = max(getattr(g, 'geoms', []), key=lambda x: x.area, default=None)
        if g is None or g.area < 9: continue
    g = Polygon(g.exterior).simplify(.35)
    if not g.is_valid or g.is_empty: continue
    cs = list(g.exterior.coords)[:-1]
    if Polygon(cs).exterior.is_ccw: cs = cs[::-1]
    h = b.get('height') or (b.get('num_floors') or 0) * 3 or (2.6 if g.area < 45 else 6.5)
    if k in ('garage', 'garages', 'shed'): h = 2.6
    if k == 'church': h = max(h, 11)
    o = dict(p=flat(cs), h=r1(min(max(h, 2.4), 15)))
    kind = {'retail': 'r', 'church': 'c', 'house': 'h', 'terrace': 'h', 'semidetached_house': 'h', 'detached': 'h',
            'garage': 'g', 'garages': 'g', 'shed': 'g', 'apartments': 'a', 'roof': 'o', 'shelter': 'o'}.get(k)
    if not kind and k: kind = 'a'
    if kind: o['k'] = kind
    if in_school(g) or DULL.search(name(b)) or b.get('class') in ('school', 'kindergarten'): o['q'] = 1     # quiet: no name, sign or people
    elif name(b): o['n'] = name(b)
    buildings.append(o); shapes.append(g)

# ---------------------------------------------------------------- shop signs
SHOP = {}
for t, cs in {'hair': 'personal_or_beauty_service personal_care_and_beauty_store', 'gift': 'flowers_and_gifts_store arts_crafts_and_hobby_store toys_and_games_store books_music_and_video_store art_gallery',
              'clothes': 'fashion_and_apparel_store second_hand_store sporting_goods_store department_store',
              'food': 'restaurant bar casual_eatery cafe coffee_shop fast_food_restaurant food_and_beverage_store convenience_store smoothie_juice_bar',
              'home': 'hardware_home_and_garden_store electronics_store', 'property': 'real_estate_service',
              'other': 'shopping specialty_store animal_and_pet_store pharmacy_and_drug_store laundry_service lodging inn hotel'}.items():
    for k in cs.split(): SHOP[k] = t
CHAINS = re.compile(r"^(Vinny & Ted|Royal Saracens Head|The Greyhound( Beaconsfield)?|(The )?Old Town Friar|Tesco Express|Crazy Bear Beaconsfield|Giggling Squid|The White Horse|PizzaExpress|Zizzi|Brasserie Blanc Beaconsfield|Travelodge Beaconsfield Central|Waitrose|Sainsbury's|Boots( Opticians)?|Majestic( Wine Beaconsfield)?|M&S Simply Food|GAIL's Bakery Beaconsfield|Costa Coffee|White Stuff( Beaconsfield)?|Sweaty Betty|Toni (&|and) Guy|Clarks|The Entertainer|Greggs|Dobbies|Dobbie's Garden Centre|Subway|Londis( MAYFLOWER NEWS)?|Asda Express|Miller (&|and) Carter)$")
# Shopfronts carry their real names. A business run from somebody's house does not: a small one
# is only named where there are shops about it (a shop building, commercial land, or neighbours).
FRONTS = dict(SHOP, **{k: 'other' for k in ('bank_or_credit_union financial_service travel_service legal_service attorney_or_law_firm printing_service gym fitness_studio '
                                  'professional_service home_service automotive_service auto_dealer animal_or_pet_service wellness_service dental_clinic '
                                  'event_or_party_service design_service shipping_or_delivery_service media_service').split()})
NOT_A_SHOP = re.compile(r'school|academy|nursery|childcare|hospice|funeral|clinic|therap|counsel|psych|tutor|church|\b(Mr|Mrs|Dr)\b', re.I)
COM = [geo(r).buffer(6) for r in load('land_use') if r.get('class') in ('retail', 'commercial') and 'Polygon' in r['g']['type']]

def tidy(n):
    n = re.sub(r'\s*(\||\(| - | – |,| @ ).*$', '', n.strip())
    n = re.sub(r'\s+(in |of )?Beaconsfield( Branch| Store| Ltd\.?| Limited)?$', '', n, flags=re.I)
    return re.sub(r'\s+(Ltd\.?|Limited|LLP)$', '', n, flags=re.I).strip()
# entries that read as a listing, not as anything you would see over a door
NO_SIGN = {'Oven Cleaning', 'Private Conveyancing', 'Business & Personal Investment', 'Orderlunch4me', '1 Stop Solution',
           'Bespoke Restaurants', 'Whitbread', 'Water Trade', 'Catabase Private', 'Gerrards Cross', 'Gym Equipment', 'Home Gym Equipment Showroom',
           'Supplemental', 'Askgroup', 'Sap-Star', 'Digital Sprinti', 'Provincial Grand Lodge'}

tree = STRtree(shapes)
places = [r for r in load('place') if name(r) and (CHAINS.match(name(r)) or r.get('basic_category') in FRONTS)]
places.sort(key=lambda r: (not CHAINS.match(name(r)), -(r.get('confidence') or 0)))
spots = [geo(r) for r in places]
taken = set()
for r, g in zip(places, spots):
    if not BOUND.contains(g): continue
    chain = bool(CHAINS.match(name(r)))
    label = tidy(name(r))
    key = re.sub(r'\W|the|beaconsfield', '', label.lower())
    real = chain or (2 < len(label) <= 30 and label not in NO_SIGN and not NOT_A_SHOP.search(label) and (r.get('confidence') or 0) >= .4 and key not in taken)
    near = sorted((shapes[i].distance(g), int(i)) for i in tree.query(g.buffer(14)))
    for d, i in near:
        o = buildings[i]
        if d > 14 or o.get('q') or o.get('k') in ('g', 'o', 'c') or (o.get('k') == 'h' and not chain): continue
        parade = chain or o.get('k') == 'r' or any(c.intersects(g) for c in COM) or sum(g.distance(q) < 35 for q in spots) > 3
        kind = FRONTS.get(r.get('basic_category'), 'other')
        text = label if real and parade else ''
        if not o.get('s'):
            # the categories added above only get a sign if it can carry their name
            if not text and r.get('basic_category') not in SHOP and not chain: continue
            o['s'] = [text, kind]
        elif not text or text in [o['s'][0]] + [m[0] for m in o.get('m', [])]: continue
        elif not o['s'][0]: o['s'] = [text, kind]
        elif shapes[i].length > 18 * (2 + len(o.get('m', []))) and len(o.get('m', [])) < 5: o.setdefault('m', []).append([text, kind])
        else: continue
        if text: taken.add(key)
        break

# Businesses the fascias have no room for get a sign hanging over the pavement (u): only the kinds
# that have customers through the door, never trades and consultants who may be somebody's home.
HANGING = set(SHOP) | set('bank_or_credit_union financial_service travel_service legal_service attorney_or_law_firm printing_service gym fitness_studio '
                          'auto_dealer vehicle_dealer automotive_service animal_or_pet_service vision_or_eye_care_clinic dental_clinic gas_station bed_and_breakfast '
                          'community_center sport_court sport_or_fitness_facility taxi_or_ride_share_service rental_service music_venue'.split())
# people's own names, and listings that are garbled or not a shop at all
NOT_HANGING = NO_SIGN | {'Cancelled', 'Closed', 'Plumbers', 'Isa Save Club', 'Costa Express', 'Jo Tuffrey', 'Ewelina Kurasinska', 'Hayley Zikri Body Love Pt', 'Jessica James',
                         'Ben Marks', 'Jen', 'Grace', 'S-Thetics by Miss Sherina Balaratnam', 'DermaZest Aesthetics by Nicky Maguire', 'Rachel Callum Beauty And Aesthetics',
                         'Adam Property Maintenance', 'Drainage Beaconsfield- Blocked Drains', 'My Coffe Shop', 'Risktosaftey', 'Vehicle Rental Services', 'Do Yourself a Favour',
                         'Property Support Solutions', 'R&v Life Coaching Uk', 'The Taps at', 'Dugroup',
                         'Asda Holtspur Express Petrol', 'Stanley Harper Inventory', 'Ellie Sanderson Luxury Bridal Studio'}
have = {re.sub(r'\W|the|beaconsfield', '', n.lower()) for b in buildings for n, _ in [b.get('s', ['', ''])] + b.get('m', []) if n}
for r, g in sorted(((r, geo(r)) for r in load('place') if name(r) and r.get('basic_category') in HANGING), key=lambda q: -(q[0].get('confidence') or 0)):
    label = re.sub(r'[^\w&\'’.,! +-]', '', tidy(name(r))).strip()
    key = re.sub(r'\W|the|beaconsfield', '', label.lower())
    if not BOUND.contains(g) or not 2 < len(label) <= 38 or label in NOT_HANGING or NOT_A_SHOP.search(name(r)) or (r.get('confidence') or 0) < .5: continue
    if len(key) < 3 or any(key in h or h in key for h in have if len(h) > 3): continue
    if not (any(c.intersects(g) for c in COM) or sum(g.distance(q) < 35 for q in spots) > 3): continue
    for d, i in sorted((shapes[i].distance(g), int(i)) for i in tree.query(g.buffer(22))):
        o = buildings[i]
        if d > 22 or o.get('q') or o.get('k') in ('g', 'o', 'c', 'h') or len(o.get('u', [])) > shapes[i].length / 9: continue
        o.setdefault('u', []).append(label); have.add(key)
        break

# The middle of the New Town, put right by hand from photographs and the shops' own addresses:
# {the building's first name now: its fronts in order along the street}. What is left over hangs.
NEW_FRONTS = {
    # The Chiltern (Wetherspoon) has the old cinema that was Prezzo, at the north end; GAIL's is at Grove Court, the south
    'M&S Simply Food': ["GAIL's Bakery", 'Sweaty Betty', 'M&S Simply Food', 'Whistles', 'Country House Menswear', 'The Chiltern'],
    'Clarks': ['Clarks', 'Greggs', 'Space NK', 'Mint Velvet', 'De Marsac The Jewellers', 'TGJones'],
    'Boots': ['Boots', 'Taxassist Accountants', 'Bakers Fine Jewellery', 'Smallbone of Devizes'],
    'The Beech House': ['The House Of Klamer', 'The Beech House', 'Fields Domestic Appliances', 'James And Wallis', 'Radical', 'Pure Interiors'],
    'Waitrose': ['Waitrose', 'Waitrose'],
    'Starbucks': ["Sainsbury's", 'Argos', 'Starbucks'],
}
GONE = {'Prezzo', 'WHSmith', 'LloydsPharmacy', 'Clothing Bank', 'Nicholas King Homes', 'First4windows', 'Crcl', 'Triangle Management Services'}
FOOD = {'The Chiltern', 'The Beech House', "GAIL's Bakery", 'Waitrose', "Sainsbury's", 'Greggs', 'M&S Simply Food', 'Starbucks'}
done = set()
for b in buildings:
    first = b.get('s', [''])[0]
    if first not in NEW_FRONTS or first in done or (first == 'Starbucks' and b.get('n') != "Sainsbury's"): continue
    done.add(first)
    row = NEW_FRONTS[first]
    had = [first] + [m[0] for m in b.get('m', [])] + b.get('u', [])
    fronts = [[n, 'food' if n in FOOD else 'other'] for n in row]
    b['s'], b['m'], b['u'] = fronts[0], fronts[1:], [n for n in had if n not in row and n not in GONE]
assert len(done) == len(NEW_FRONTS), done
# the railway station's own building, and the car park beside it
at_station = lambda x, y: next(b for b, s in zip(buildings, shapes) if s.contains(Point(x, y)))
b = at_station(-456, -1121); b.pop('s', None); b.update(n='Beaconsfield Station', k='t')
at_station(-350, -1140)['k'] = 'p'
# its footbridge is drawn with the station (js/station.js), so the path over it goes
edges = [e for e in edges if not (e['t'] in ('steps', 'footway') and all(abs(x + 481) < 5 for x in e['p'][::2]) and all(-1119 < y < -1092 for y in e['p'][1::2]))]

# a raised path that crosses no railway isn't a bridge (one ran along by Waitrose and over the roundabout)
line_of = lambda p: LineString(list(zip(p[::2], p[1::2])))
rail_lines = unary_union([line_of(r['p']) for r in rails])
raised = [e for e in edges if e.get('l')]
while raised:
    group = [raised.pop()]
    for e in group:
        for o in [o for o in raised if {o['a'], o['b']} & {e['a'], e['b']}]: raised.remove(o); group.append(o)
    if all(e['t'] in ('footway', 'steps', 'path') for e in group) and not any(line_of(e['p']).crosses(rail_lines) for e in group):
        for e in group: del e['l']

# ---------------------------------------------------------------- land cover
KIND = {}
for ks, v in {'wood forest': 'wood', 'scrub': 'scrub', 'meadow grassland grass': 'meadow', 'farmland': 'farm', 'farmyard': 'yard',
              'pitch recreation_ground track': 'pitch', 'residential': 'res', 'retail commercial industrial institutional stadium': 'com',
              'garages construction brownfield quarry': 'dirt', 'park garden schoolyard religious cemetery grave_yard school university kindergarten playground golf_course theme_park': 'park',
              'allotments greenhouse_horticulture': 'allot', 'pedestrian': 'paved', 'parking parking_space': 'park_lot',
              'swimming_pool': 'pool', 'pond water basin': 'water'}.items():
    for k in ks.split(): KIND[k] = v
areas, points, lines = [], [], []
for f in ('land_use', 'land', 'water', 'infrastructure'):
    for r in load(f):
        c = r.get('class'); t = r['g']['type']
        if 'Polygon' in t and c in KIND:
            k = KIND[c]
            if c == 'grass' : k = 'grass'
            if c == 'pitch': k = 'sport'
            if f == 'infrastructure' and c == 'parking_space': k = 'bays'
            if f == 'water' and c == 'sea': continue
            g = geo(r).buffer(0).intersection(AREA)
            for q in getattr(g, 'geoms', [g]):
                if q.geom_type != 'Polygon' or q.area < 6: continue
                q = q.simplify(.5 if q.area > 900 else .2)
                o = dict(k=k, z=round(q.area), p=flat(list(q.exterior.coords)[:-1]))
                inn = [flat(list(i.coords)[:-1]) for i in q.interiors if Polygon(i).area > 25]
                if inn: o['i'] = inn
                if c in ('school', 'kindergarten', 'schoolyard', 'playground'): o['q'] = 1
                elif name(r) and q.area > 500 and not DULL.search(name(r)) and not any(s.intersects(q.representative_point()) for s in SCHOOLS): o['n'] = name(r)
                areas.append(o)
        elif t == 'Point':
            k = {'tree': 't', 'bench': 'b', 'post_box': 'p', 'bus_stop': 's', 'traffic_signals': 'l', 'crossing': 'z', 'waste_basket': 'w'}.get(c)
            g = geo(r)
            if k and g.within(BOUND): points.append([k, r1(g.x), r1(g.y)])
        elif t == 'LineString':
            k = {'hedge': 'h', 'fence': 'f', 'wall': 'w', 'tree_row': 't', 'platform': 'p', 'stream': 'r', 'river': 'r'}.get(c)
            g = geo(r).intersection(BOUND)
            if k:
                for q in getattr(g, 'geoms', [g]):
                    if q.geom_type == 'LineString' and q.length > 1: lines.append(dict(k=k, p=flat(q.simplify(.3).coords)))
areas.sort(key=lambda a: -a['z'])

# ---------------------------------------------------------------- named places used by the game
want = {
    'station': ('Beaconsfield Railway Station', 'Beaconsfield Station'), 'bekonscot': ('Bekonscot Model Village', 'Bekonscot Model Village'),
    'townhall': ('Town Hall', 'Town Hall'), 'nfts': ('National Film and Television School', 'Film School'), 'church': ('St Mary and All Saints', "St Mary & All Saints"),
    'saracens': ('Royal Saracens Head', 'Royal Saracens Head'), 'waitrose': ('Waitrose', 'Waitrose'), 'golf': ('Beaconsfield Golf Club', 'Golf Club'),
    'hallbarn': ('Hall Barn', 'Hall Barn'), 'rugby': ('Beaconsfield Rugby Club clubhouse', 'Rugby Club'), 'cricket': ('Beaconsfield Cricket Club', 'Cricket Club'),
    'library': ('Beaconsfield Library', 'Library'), 'walkwood': ('Walk Wood', 'Walk Wood'), 'holtspur': ('Holtspur United Reformed Church', 'Holtspur Parade'),
    'curzon': ('The Curzon Centre', 'Curzon Centre'), 'dobbies': ('Dobbies', 'Garden Centre'), 'medical': ('Beaconsfield Medical Centre', 'Medical Centre'),
    'tennis': ('Beaconsfield Tennis Club', 'Tennis Club'), 'hogback': ('Hogback Wood', 'Hogback Wood'), 'dipple': ('Dipple Wood', 'Dipple Wood'),
    'butterfly': ('Holtspur Bottom Butterfly Reserve', 'Butterfly Reserve'), 'overs': ("Over's Farm", "Over's Farm"), 'chesterton': ('Chesterton Green', 'Chesterton Green'),
    'springfield': ('Springfield Farm Quarry', 'Springfield Farm'), 'steakhouse': ('Miller & Carter', 'A40 Steakhouse'),
}
pois = {}
for f in ('building', 'land_use', 'land', 'infrastructure', 'place'):
    for r in load(f):
        for k, (n, label) in want.items():
            if k not in pois and name(r) == n:
                g = geo(r); q = g.representative_point()
                if BOUND.contains(q): pois[k] = dict(n=label, x=r1(q.x), y=r1(q.y))
pois['station'].update(x=-455.6, y=-1121)      # the building, not the middle of its car park
print('missing pois:', set(want) - set(pois))

ring = lambda g: flat(list(g.exterior.coords)[:-1])
M = dict(lat=LAT, lon=LON, kx=KX, ky=KY, bound=ring(BOUND.simplify(1)), closures=closures, nodes=nodes, edges=edges, rails=rails, track=track, buildings=buildings, areas=areas, points=points, lines=lines, pois=pois)
s = json.dumps(M, separators=(',', ':'), ensure_ascii=False)
s = re.sub(r'(\d)\.0(?=[,\]}])', r'\1', s)
open(H + '/../map.js', 'w').write('// Generated by tools/build_map.py. Map data (c) OpenStreetMap contributors, ODbL, via Overture Maps.\nwindow.MAP=' + s + ';\n')
print(f'{len(nodes)} nodes, {len(edges)} edges, {len(buildings)} buildings ({cut} trimmed off roads), {len(areas)} areas, {len(points)} points, {len(lines)} lines, {sum("s" in b for b in buildings)} shops, {len(closures)} closures, rails {len(rails)}, track {len(track)//2} pts {main[0].length if main else 0:.0f} m, map.js {len(s)//1024} KB')
print(collections.Counter(e['t'] for e in edges), 'decks', [(e.get('n'), e['t']) for e in edges if e.get('l')])
print({k: (v['x'], v['y']) for k, v in pois.items()})
