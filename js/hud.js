// What sits on top of the game: minimap, big map, street name, buttons and frame counter.
import { tall } from './screen.js';
import { UI, MODE_UI } from './text.js';
import { STORY_UI } from './storytext.js';
import { COLOURS, cleanColour } from './protocol.js';
import { streetAt, DRIVE } from './world.js';
import { legsTo, nextStops, inLane, onPavement } from './roadline.js';
import { marks, badge, pin, youMark, LOOK, ARRIVED } from './mapmarks.js';
import { settings } from './settings.js';
import { atShop, atGarage, repairCost } from './shop.js';
import { healthOf, DAMAGE } from './damage.js';
import { clamp } from './util.js';
import { speedOf } from './vehicles.js';
import { hasRadio } from './radio.js';
import { hasSiren, sirenOn } from './units.js';
import { SHOP_UI, CAR_UI, SETTINGS_UI } from './noticetext.js';
import { carInReach } from './game.js';
import { meOf, rideInReach } from './passengers.js';
import { questOf } from './modes.js';

const SCALE = 0.4;      // map picture pixels per metre
const $ = id => document.getElementById(id);

function drawMap(map) {
  const xs = map.bound.filter((_, i) => !(i % 2)), ys = map.bound.filter((_, i) => i % 2);
  const x0 = Math.min(...xs) - 20, y0 = Math.min(...ys) - 20, w = Math.max(...xs) - x0 + 20, h = Math.max(...ys) - y0 + 20;
  const canvas = document.createElement('canvas');
  canvas.width = w * SCALE; canvas.height = h * SCALE;
  const c = canvas.getContext('2d');
  c.scale(SCALE, SCALE); c.translate(-x0, -y0);
  c.lineCap = c.lineJoin = 'round';
  const path = (p, close) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); if (close) c.closePath(); };
  path(map.bound, true); c.fillStyle = '#8fbf68'; c.fill();
  const LAND = { wood: '#4f8a45', scrub: '#6b9d4e', farm: '#d8c172', water: '#58a9d8', park_lot: '#a9a6ad', com: '#c9c2b5' };
  for (const a of map.areas) if (LAND[a.k]) { path(a.p, true); c.fillStyle = LAND[a.k]; c.fill(); }
  c.fillStyle = '#a8705f';
  for (const b of map.buildings) { path(b.p, true); c.fill(); }
  const roads = map.edges.filter(e => (DRIVE.has(e.t) || e.t === 'motorway') && !e.d);
  for (const [extra, colour] of [[6, '#2b2233'], [2, null]]) {
    for (const e of roads) {
      path(e.p); c.lineWidth = e.w + extra;
      c.strokeStyle = colour || (e.t === 'motorway' ? '#5fa8e0' : e.w > 7 ? '#ffd45c' : '#fff');
      c.stroke();
    }
  }
  c.strokeStyle = '#4a4a52'; c.lineWidth = 4; c.setLineDash([12, 8]);
  for (const r of map.rails) if (!r.u) { path(r.p); c.stroke(); }
  return { canvas, x0, y0 };
}

/** guide() is where the first-time help wants you, or null: a route there is drawn on the maps. */
export function createHud(game, guide = () => null) {
  const pace = { t: 0, n: 0, worst: 0 };
  let route = [], routed = 0, line = null;     // line: the way to the next place and the one after, drawn in the world
  let aim = '', leading = false;               // leading: to a waypoint or a job, not just the first-time help
  // where you tapped on the big map: { x, y, name, kind }
  let waypoint = null;
  function setWaypoint(to) { waypoint = to; routed = 0; }
  function plan(dt) {
    const me = meOf(game), racing = game.modes.on && game.modes.state.kind !== 'cops';
    if (waypoint && Math.hypot(waypoint.x - me.x, waypoint.y - me.y) < ARRIVED) { setWaypoint(null); route = []; }
    // a race comes before a waypoint; otherwise you choose where you are going
    const stops = waypoint && !racing ? [waypoint] : nextStops(game, me), help = !stops.length && guide();
    if (help) stops.push(help);
    if (!stops.length) { route = []; routed = 0; line = null; leading = false; return; }
    // a new place to go is planned for at once
    const foot = !me.spec, key = foot + stops.map(s => `${Math.round(s.x / 20)},${Math.round(s.y / 20)}`).join();
    if (key !== aim) { aim = key; routed = 0; }
    if ((routed -= dt) > 0) return;
    routed = 1;
    const legs = legsTo(game, me, stops);
    route = [[[me.x, me.y], ...legs[0], [stops[0].x, stops[0].y]], ...(legs[1] ? [legs[1]] : [])];
    leading = !help;
    // on foot it runs along the pavement, in a car along the left-hand lane
    line = leading ? legs.map((leg, i) => foot ? onPavement(game.world, leg, i ? stops[0] : me, stops[i]) : inLane(game.world, leg)) : null;
  }
  /** In the maps' own picture pixels: the way to the next place, over a paler one to the place after. */
  function drawRoute(c, width) {
    for (let k = route.length - 1; k >= 0; k--) {
      c.beginPath();
      route[k].forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo']((x - picture.x0) * SCALE, (y - picture.y0) * SCALE));
      c.lineJoin = c.lineCap = 'round';
      for (const [w, colour] of [[width * 1.7, '#2b2233'], [width, !leading ? '#ffb000' : k ? '#a9dfe9' : '#14c8e8']]) { c.lineWidth = w; c.strokeStyle = colour; c.stroke(); }
    }
  }
  const picture = drawMap(game.world.map);
  const mini = $('mini'), big = $('bigmap'), bigCanvas = $('bigcanvas'), street = $('street'), button = $('getin'), hooter = $('horn'), siren = $('siren'), radio = $('radio');
  const dash = $('dash'), mph = $('mph'), carState = $('carstate'), chunks = [...$('carhp').children], fix = $('repair');
  let dashed = '';
  /** Speed and damage, and the garage's offer when you have stopped there with something to mend. */
  function drawDash() {
    const car = game.car;
    dash.hidden = !car;
    const hp = car ? healthOf(car) : 100;
    fix.hidden = !(car && hp < 100 && !car.wreck && !car.burning && atGarage(game));
    if (!car) return;
    const speed = Math.round(speedOf(car) * 2.237), state = car.burning || car.wreck ? CAR_UI.fire : hp <= DAMAGE.smoke ? CAR_UI.smoking : CAR_UI.car;
    const key = `${speed}|${Math.round(hp)}|${state}`;
    if (key === dashed) return;
    dashed = key;
    mph.textContent = CAR_UI.mph.replace('{n}', speed);
    carState.textContent = state;
    const colour = hp > DAMAGE.dent ? '#4cc06a' : hp > DAMAGE.smoke ? '#ffb000' : '#e8403a';
    // the one that is mending fills up as it goes
    chunks.forEach((el, i) => { el.style.background = `linear-gradient(90deg, ${colour} ${clamp(hp / DAMAGE.chunk - i, 0, 1) * 100}%, transparent 0)`; });
    $('carhp').setAttribute('aria-valuenow', Math.ceil(hp / DAMAGE.chunk));
    if (!fix.hidden) fix.textContent = CAR_UI.repair.replace('{n}', repairCost(car));
  }
  let lastStreet = null, timer = 0, odd = false, level = 0;
  const slow = () => level >= 2;

  function arrow(c, x, y, a, size) {
    c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.moveTo(size, 0); c.lineTo(-size * 0.7, size * 0.7); c.lineTo(-size * 0.35, 0); c.lineTo(-size * 0.7, -size * 0.7); c.closePath();
    c.fillStyle = '#e8403a'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.fill(); c.stroke();
    c.restore();
  }

  function dot(c, x, y, colour, r, name) {
    c.beginPath(); c.arc(x, y, r, 0, 7);
    c.fillStyle = '#' + COLOURS[cleanColour(colour)].toString(16).padStart(6, '0');
    c.strokeStyle = '#fff'; c.lineWidth = r * 0.35; c.fill(); c.stroke();
    if (settings.safe && name) letter(c, name[0].toUpperCase(), x, y, r * 1.5);
  }
  function letter(c, text, x, y, size) {
    c.font = `800 ${size}px 'Trebuchet MS', system-ui`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = size * 0.22; c.strokeStyle = '#000'; c.strokeText(text, x, y);
    c.fillStyle = '#fff'; c.fillText(text, x, y);
    c.textBaseline = 'alphabetic';
  }
  function diamond(c, x, y, r, colour = '#ffd45c') {
    c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath();
    c.fillStyle = colour; c.strokeStyle = '#2b2233'; c.lineWidth = r * 0.35; c.fill(); c.stroke();
  }
  const others = () => [...(game.share?.peers.values() || [])].filter(p => p.shown && !game.modes.secret(p.id, p.person));

  function drawMini() {
    const me = meOf(game), ratio = Math.min(devicePixelRatio || 1, 2), size = mini.clientWidth * ratio;
    if (mini.width !== size) mini.width = mini.height = size;
    const c = mini.getContext('2d'), span = 260 * SCALE, sx = (me.x - picture.x0) * SCALE - span / 2, sy = (me.y - picture.y0) * SCALE - span / 2;
    c.fillStyle = '#5c8a46';
    c.fillRect(0, 0, size, size);
    // turns with the car, like the view; drawn oversize so the corners stay filled
    const turn = game.facing != null ? -Math.PI / 2 - game.facing : (game.car || game.ride) && !settings.still ? -Math.PI / 2 - me.a : 0, over = 1.5;
    c.save();
    c.translate(size / 2, size / 2); c.rotate(turn);
    c.drawImage(picture.canvas, sx - span * (over - 1) / 2, sy - span * (over - 1) / 2, span * over, span * over, -size * over / 2, -size * over / 2, size * over, size * over);
    c.scale(size / span, size / span);
    c.translate(-(sx + span / 2), -(sy + span / 2));
    drawRoute(c, 4);
    c.restore();
    // friends, held at the rim when they are a long way off
    for (const p of others()) {
      const k = size / span * SCALE;
      let dx = (p.person.x - me.x) * k, dy = (p.person.y - me.y) * k;
      const d = Math.hypot(dx, dy), rim = size / 2 - size * 0.09;
      if (d > rim) { dx *= rim / d; dy *= rim / d; }
      dot(c, size / 2 + dx * Math.cos(turn) - dy * Math.sin(turn), size / 2 + dx * Math.sin(turn) + dy * Math.cos(turn), p.colour, size * 0.055, p.name);
    }
    // missions, races and games: in place when near, a small one at the rim when far
    for (const m of marks(game)) {
      const k = size / span * SCALE;
      let dx = (m.x - me.x) * k, dy = (m.y - me.y) * k;
      const d = Math.hypot(dx, dy), rim = size / 2 - size * 0.08, far = d > rim;
      if (far) { dx *= rim / d; dy *= rim / d; }
      badge(c, size / 2 + dx * Math.cos(turn) - dy * Math.sin(turn), size / 2 + dx * Math.sin(turn) + dy * Math.cos(turn), size * (far ? 0.04 : 0.075), m.kind);
    }
    if (waypoint) {
      const k = size / span * SCALE;
      let dx = (waypoint.x - me.x) * k, dy = (waypoint.y - me.y) * k;
      const d = Math.hypot(dx, dy), rim = size / 2 - size * 0.1;
      if (d > rim) { dx *= rim / d; dy *= rim / d; }
      pin(c, size / 2 + dx * Math.cos(turn) - dy * Math.sin(turn), size / 2 + dx * Math.sin(turn) + dy * Math.cos(turn), size * 0.07);
    }
    // where the job in hand wants you
    for (const t of questOf(game).targets()) {
      const k = size / span * SCALE;
      let dx = (t.x - me.x) * k, dy = (t.y - me.y) * k;
      const d = Math.hypot(dx, dy), rim = size / 2 - size * 0.09;
      if (d > rim) { dx *= rim / d; dy *= rim / d; }
      diamond(c, size / 2 + dx * Math.cos(turn) - dy * Math.sin(turn), size / 2 + dx * Math.sin(turn) + dy * Math.cos(turn), size * 0.06);
    }
    arrow(c, size / 2, size / 2, me.a + turn, size * 0.09);
  }

  let pan = null, drag = null;     // how far the big map has been dragged, in screen pixels
  let lost = null, shownAt = null;      // the way back to you, when you are off the edge; where you were when last drawn
  let scale = 1, placed = [];      // as last drawn: map zoom, and where each mark landed
  const info = $('mapinfo'), infoName = $('mapname'), startCops = $('mapcops'), clear = $('mapclear');
  startCops.textContent = MODE_UI.start;
  clear.textContent = MODE_UI.clear;
  for (const [kind, name] of Object.entries(MODE_UI.legend)) {
    const li = Object.assign(document.createElement('li'), { textContent: name }), dot = document.createElement('i');
    dot.style.background = LOOK[kind].colour;
    dot.textContent = LOOK[kind].letter;
    li.prepend(dot);
    $('maplegend').append(li);
  }

  /** The bar under the map: where the waypoint is, and a way to start what can be started here. */
  function showInfo() {
    info.hidden = !waypoint;
    if (!waypoint) return;
    const cops = waypoint.kind === 'cops', company = [...(game.share?.peers.values() || [])].some(p => p.shown);
    infoName.textContent = cops && !company ? `${waypoint.name}. ${MODE_UI.needFriend}` : waypoint.name || MODE_UI.waypoint;
    startCops.hidden = !cops;
    startCops.disabled = !company;
  }
  startCops.addEventListener('click', () => { setWaypoint(null); big.hidden = true; game.modes.cops(); });
  clear.addEventListener('click', () => { setWaypoint(null); route = []; showInfo(); drawBig(); });

  /** A tap, not a drag: on a mark, on the waypoint to take it away, or anywhere else. */
  function tap(clientX, clientY) {
    const ratio = bigCanvas.width / innerWidth, x = clientX * ratio, y = clientY * ratio, reach = 20 * ratio;
    const near = (px, py) => Math.hypot(px - x, py - y) < reach;
    if (lost && Math.hypot(lost.px - x, lost.py - y) < 34 * ratio) { pan = null; return drawBig(); }
    const hit = placed.find(m => near(m.px, m.py));
    const wx = (x - pan.x) / scale / SCALE + picture.x0, wy = (y - pan.y) / scale / SCALE + picture.y0;
    const onPin = waypoint && near(((waypoint.x - picture.x0) * SCALE) * scale + pan.x, ((waypoint.y - picture.y0) * SCALE) * scale + pan.y);
    if (hit) setWaypoint({ x: hit.x, y: hit.y, name: hit.name, kind: hit.kind });
    else if (onPin) { setWaypoint(null); route = []; }
    else setWaypoint({ x: wx, y: wy });
    plan(0);
    showInfo();
    drawBig();
  }

  let moved = 0;
  bigCanvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; moved = 0; bigCanvas.setPointerCapture(e.pointerId); });
  bigCanvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const ratio = bigCanvas.width / innerWidth;
    moved += Math.hypot(e.clientX - drag[0], e.clientY - drag[1]);
    pan.x += (e.clientX - drag[0]) * ratio; pan.y += (e.clientY - drag[1]) * ratio;
    drag = [e.clientX, e.clientY];
    drawBig();
  });
  bigCanvas.addEventListener('pointerup', e => { if (drag && moved < 8) tap(e.clientX, e.clientY); drag = null; });
  bigCanvas.addEventListener('pointercancel', () => { drag = null; });

  function drawBig() {
    const ratio = Math.min(devicePixelRatio || 1, 2), w = innerWidth * ratio, h = tall() * ratio;
    bigCanvas.width = w; bigCanvas.height = h;
    const c = bigCanvas.getContext('2d'), me = meOf(game);
    const pw = picture.canvas.width, ph = picture.canvas.height;
    // north is always up: on a tall screen the map fills the height and drags sideways
    const s = h > w ? h * 0.7 / ph : Math.min(w / pw, h / ph) * 0.94;
    const limit = (v, size, screen) => size * s <= screen ? (screen - size * s) / 2 : Math.min(0, Math.max(screen - size * s, v));
    pan ||= { x: w / 2 - (me.x - picture.x0) * SCALE * s, y: h / 2 - (me.y - picture.y0) * SCALE * s };
    pan.x = limit(pan.x, pw, w); pan.y = limit(pan.y, ph, h);
    c.setTransform(s, 0, 0, s, pan.x, pan.y);
    c.drawImage(picture.canvas, 0, 0);
    drawRoute(c, 5 * ratio / s);
    const at = (x, y) => [(x - picture.x0) * SCALE, (y - picture.y0) * SCALE];
    c.font = `700 ${12 * ratio / s}px 'Trebuchet MS', system-ui`;
    c.textAlign = 'center';
    const labels = [];
    for (const key of ['police', 'station', 'bekonscot', 'townhall', 'church', 'nfts', 'waitrose', 'holtspur', 'dobbies', 'curzon', 'rugby', 'walkwood', 'hogback']) {
      const p = game.world.map.pois[key];
      if (!p) continue;
      const [x, y] = at(p.x, p.y);
      c.save(); c.translate(x, y);
      const [lx, ly] = [x * s, y * s];
      c.fillStyle = '#2b2233'; c.beginPath(); c.arc(0, 0, 3 * ratio / s, 0, 7); c.fill();
      if (!labels.some(([a, b]) => Math.abs(a - lx) < 70 * ratio && Math.abs(b - ly) < 18 * ratio)) {
        labels.push([lx, ly]);
        c.lineWidth = 3 * ratio / s; c.strokeStyle = '#fff'; c.strokeText(p.n, 0, -6 * ratio / s); c.fillText(p.n, 0, -6 * ratio / s);
      }
      c.restore();
    }
    for (const shop of game.story.places.shops) {
      const [x, y] = at(shop.x, shop.y);
      c.beginPath(); c.arc(x, y, 8 * ratio / s, 0, 7);
      c.fillStyle = '#2f8f55'; c.strokeStyle = '#fff'; c.lineWidth = 2 * ratio / s; c.fill(); c.stroke();
      letter(c, '£', x, y, 11 * ratio / s);
    }
    for (const g of game.story.places.garages) {
      const [x, y] = at(g.x, g.y);
      c.beginPath(); c.arc(x, y, 8 * ratio / s, 0, 7);
      c.fillStyle = '#1d6fd8'; c.strokeStyle = '#fff'; c.lineWidth = 2 * ratio / s; c.fill(); c.stroke();
      letter(c, 'G', x, y, 11 * ratio / s);
    }
    // missions, races and games; any that would sit on another is nudged along
    scale = s;
    placed = [];
    for (const m of marks(game)) {
      const [x, y] = at(m.x, m.y);
      let px = x * s + pan.x;
      const py = y * s + pan.y;
      while (placed.some(o => Math.hypot(o.px - px, o.py - py) < 17 * ratio)) px += 18 * ratio;
      placed.push({ ...m, px, py });
      badge(c, (px - pan.x) / s, y, 9 * ratio / s, m.kind);
    }
    // gold for where the job in hand wants you
    for (const t of questOf(game).targets()) diamond(c, ...at(t.x, t.y), 8 * ratio / s);
    for (const p of others()) {
      const [x, y] = at(p.person.x, p.person.y);
      dot(c, x, y, p.colour, 7 * ratio / s, p.name);
    }
    if (waypoint) pin(c, ...at(waypoint.x, waypoint.y), 9 * ratio / s);
    // you, over everything; dragged out of sight, you wait at the edge and a tap brings the map back
    const [mx, my] = at(me.x, me.y), px = mx * s + pan.x, py = my * s + pan.y, r = 15 * ratio, edge = 44 * ratio;
    const key = $('maplegend').getBoundingClientRect(), ex = clamp(px, edge, w - edge), top = ex < key.right * ratio ? key.bottom * ratio : 0;      // clear of the key
    const ey = clamp(py, edge + (px < edge ? top : 0), h - edge), off = Math.hypot(px - ex, py - ey) > edge;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (off) youMark(c, ex, ey, Math.atan2(py - ey, px - ex), r, UI.findMe); else youMark(c, px, py, me.a, r, UI.you);
    lost = off ? { px: ex, py: ey } : null;
    shownAt = { x: me.x, y: me.y };
  }

  return {
    get mapOpen() { return !big.hidden; },
    get line() { return line; },
    toggleMap(open = big.hidden) { big.hidden = !open; pan = null; if (open) { showInfo(); drawBig(); } },
    resize() { pan = null; if (!big.hidden) drawBig(); },
    update(dt) {
      document.body.classList.toggle('driving', !!game.car);
      const talk = game.story.nearCast();
      const shop = !talk && atShop(game);
      const inside = game.car || game.ride, own = !inside && !talk && !shop && carInReach(game), can = inside ? !game.modes.fixed : talk || shop || own || rideInReach(game);
      button.hidden = !can;
      hooter.hidden = !game.car;
      $('hoot').hidden = !inside;
      radio.hidden = !hasRadio(game);
      if (inside) radio.setAttribute('aria-pressed', settings.radio);
      siren.hidden = !hasSiren(game.car);
      if (!siren.hidden) siren.setAttribute('aria-pressed', sirenOn(game.car));
      if (can) button.textContent = inside ? UI.getOut : talk ? STORY_UI.talk : shop ? SHOP_UI.button : own ? UI.getIn : UI.rideAlong;
      timer -= dt;
      plan(dt);
      drawDash();
      if (inside && (odd = !odd)) drawMini();      // half the frame rate is plenty for a map
      if (timer <= 0) {
        timer = 0.1;
        if (!inside) drawMini();
        const me = meOf(game);
        if (!big.hidden && !drag && Math.hypot(me.x - shownAt.x, me.y - shownAt.y) > 3) drawBig();      // still rolling
        const name = streetAt(game.world, me.x, me.y, me.lv);
        if (name !== lastStreet) { lastStreet = name; street.textContent = name; street.hidden = !name; }
      }
    },
    /** Shown the way to somewhere, as if you had tapped it on the map. */
    goTo(at) { setWaypoint(at); route = []; showInfo(); },
    /** now: the detail level, of so many; 0 is the best. show: put the frame rate in the corner. */
    frame(ms, now, levels, show) {
      level = now;
      if ($('fps').hidden === show) $('fps').hidden = !show;
      if (!show || ms > 1000) return;      // that long means the page was in the background
      pace.t += ms; pace.n++; pace.worst = Math.max(pace.worst, ms);
      if (pace.t < 500) return;
      const told = { fps: Math.round(1000 * pace.n / pace.t), worst: Math.round(pace.worst), level: level + 1, levels };
      $('fps').textContent = SETTINGS_UI.speed.replace(/{(\w+)}/g, (_, k) => told[k]);
      pace.t = pace.n = pace.worst = 0;
    },
  };
}
