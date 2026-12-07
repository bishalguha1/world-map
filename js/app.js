/* বিশ্ব মানচিত্র — চাকরিপ্রার্থীদের জন্য | অ্যাপ লজিক (Leaflet) */
(function () {
  'use strict';
  const C = window.WM_CONTENT, G = window.WM_GEO, CB = window.WM_COUNTRIES, WL = window.WM_WATER_LABELS, T = window.WM_TRADE;
  const $ = s => document.querySelector(s);
  const BND = '০১২৩৪৫৬৭৮৯';
  const bn = x => String(x).replace(/\d/g, d => BND[d]);
  const fmt = n => bn(Number(n).toLocaleString('en-IN'));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const short = s => String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const EXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h6"/></svg>';
  const { wiki, bnwiki, brit } = C.helpers;

  /* ---------- রঙ ---------- */
  const WATER = '#9ccaec', WATER_SEA = '#9ccaec', LAKE = '#7fbbe6';
  const NEUTRAL_LAND = '#e9e1cf', OTHER_LAND = '#d8dde4', DEP_LAND = '#d6d9de';
  function hex2hsl(h) { const n = parseInt(h.slice(1), 16); let r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let H = 0, S = 0; const L = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; S = L > .5 ? d / (2 - mx - mn) : d / (mx + mn); H = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H *= 60; } return [H, S, L]; }
  function hsl2hex(H, S, L) { H = ((H % 360) + 360) % 360; S = Math.max(0, Math.min(1, S)); L = Math.max(0, Math.min(1, L)); const c = (1 - Math.abs(2 * L - 1)) * S, x = c * (1 - Math.abs((H / 60) % 2 - 1)), m = L - c / 2; let [r, g, b] = H < 60 ? [c, x, 0] : H < 120 ? [x, c, 0] : H < 180 ? [0, c, x] : H < 240 ? [0, x, c] : H < 300 ? [x, 0, c] : [c, 0, x]; return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join(''); }
  const DL = [0, -0.085, 0.075, -0.15, 0.13], DH = [0, 6, -6, 11, -10];
  function tone(hex, i, k) { k = k == null ? 1 : k; const [h, s, l] = hex2hsl(hex); return hsl2hex(h + DH[i % 5] * k, s, l + DL[i % 5] * k); }
  function mix(hex, w, t) { const a = parseInt(hex.slice(1), 16), b = parseInt(w.slice(1), 16); const ch = sh => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t); return '#' + [16, 8, 0].map(sh => ch(sh).toString(16).padStart(2, '0')).join(''); }

  // প্রতিবেশী দেশ যেন আলাদা শেড পায় — গ্রাফ কালারিং
  const TONE = {};
  const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  Object.keys(CB).sort((a, b) => (CB[b].area || 0) - (CB[a].area || 0)).forEach(id => {
    const br = (CB[id].brd || []).map(b => b === 'UNK' ? 'XKX' : b);
    if (!br.length) { TONE[id] = hash(id) % 5; return; }
    const used = new Set(br.map(b => TONE[b]).filter(v => v != null));
    let t = hash(id) % 5, tries = 0; while (used.has(t) && tries < 5) { t = (t + 1) % 5; tries++; }
    TONE[id] = t;
  });
  const tn = id => TONE[id] || 0;

  /* ---------- সংস্থার সদস্য তালিকা ---------- */
  const NONMEM = { un: ['obs'], eu: ['cand', 'left'], g7: ['eu', 'ex'], g20: ['eu', 'au'], brics: ['q', 'p'], asean: ['o'], opec: ['x'], nato: [] };
  const STATUS_LABEL = { cand: 'ইইউ প্রার্থী দেশ', left: 'ইইউ সাবেক সদস্য', ex: 'জি-৮ থেকে স্থগিত (২০১৪)', q: 'ব্রিকস — অবস্থা অস্পষ্ট', p: 'ব্রিকস অংশীদার দেশ', o: 'আসিয়ান পর্যবেক্ষক', x: 'ওপেক সাবেক সদস্য', obs: 'জাতিসংঘ পর্যবেক্ষক' };
  const ORG = {};
  Object.entries(C.ORGS).forEach(([k, o]) => {
    const m = {};
    o.groups.forEach(g => {
      let entries = [];
      if (g.list === '*UN') entries = Object.keys(CB).filter(i => CB[i].un).map(i => [i, '']);
      else if (Array.isArray(g.list)) entries = g.list.map(i => [i, '']);
      else if (g.m) entries = Object.entries(g.m);
      entries.forEach(([i, y]) => { if (!m[i]) m[i] = { g, y }; });
    });
    ORG[k] = m;
  });
  ['g7', 'g20'].forEach(k => {
    const o = C.ORGS[k];
    const gEU = o.groups.find(g => g.key === 'eu'), gAU = o.groups.find(g => g.key === 'au');
    if (gEU) Object.entries(ORG.eu).forEach(([i, v]) => { if (!NONMEM.eu.includes(v.g.key) && !ORG[k][i]) ORG[k][i] = { g: gEU, y: '' }; });
    if (gAU) Object.keys(CB).forEach(i => { if ((CB[i].ck === 'AF' && CB[i].sov) || i === 'ESH') { if (!ORG[k][i]) ORG[k][i] = { g: gAU, y: '' }; } });
  });
  const isMember = (k, id) => ORG[k][id] && !NONMEM[k].includes(ORG[k][id].g.key);

  /* ---------- বিন্দু/রেখাভিত্তিক বিষয় (প্রণালী, খাল, বাণিজ্য) ---------- */
  const GEN = {};
  GEN.straits = Object.assign({}, C.TOPICS.straits, {
    color: '#d9631e', accent: '#e8843c', soft: '#f5c79a',
    legend: [['dia', '#d9631e', 'সবচেয়ে গুরুত্বপূর্ণ প্রণালী'], ['dia', '#f08a3c', 'অন্যান্য প্রণালী'], ['fill', '#f6d2ac', 'প্রণালী-তীরবর্তী দেশ'], ['fill', '#e8843c', 'নির্বাচিত প্রণালীর দেশ']],
    items: C.STRAITS.map(s => ({ t: 'pt', dia: 1, k: s.k, lz: s.lz, bn: s.bn, en: s.en, p: s.p, c: s.c || [], d: [['সংযুক্ত করেছে', s.j], ['বিচ্ছিন্ন করেছে', s.s]], n: s.n }))
  });
  GEN.canals = Object.assign({}, C.TOPICS.canals, {
    color: '#d9443b', accent: '#e0645c', soft: '#f5c4be',
    legend: [['line', '#d9443b', 'খালের আনুমানিক পথ'], ['fill', '#f5c4be', 'খাল যে দেশে অবস্থিত'], ['fill', '#e0645c', 'নির্বাচিত খালের দেশ']],
    items: C.CANALS.map(c => ({ t: 'line', canal: 1, k: c.k, bn: c.bn, en: c.en, path: c.path, m: c.path[Math.floor((c.path.length - 1) / 2)], c: c.c || [], d: c.d, n: c.n }))
  });
  Object.entries(T.TRADE).forEach(([k, v]) => { GEN[k] = Object.assign({ accent: '#f7d36b', soft: mix(v.color, '#ffffff', 0.72) }, v); });
  const RS = window.WM_RES || {};
  Object.entries(RS).forEach(([k, v]) => {
    const g = Object.assign({ accent: '#f7d36b', soft: mix(v.color, '#ffffff', 0.74) }, v);
    if (v.ranks) {
      g.noSoft = true; g.rankOf = {};
      v.ranks.forEach(([iso, val], i) => { g.rankOf[iso] = { i: i + 1, val, fill: mix(v.color, '#ffffff', 0.08 + 0.5 * (v.ranks.length > 1 ? i / (v.ranks.length - 1) : 0)) }; });
      (v.others || []).forEach(iso => { if (!g.rankOf[iso]) g.rankOf[iso] = { i: 0, val: '', fill: mix(v.color, '#ffffff', 0.7) }; });
    }
    GEN[k] = g;
  });
  GEN.zones.noSoft = true;
  GEN.straits.legendNote = 'জুম করলে সব প্রণালীর নাম দেখা যাবে।';
  GEN.canals.legendNote = 'খালগুলো ছোট — চিহ্নে ক্লিক করুন বা জুম করুন।';
  const WATER_MODES = ['oceans', 'seas', 'lakes'];
  const isGen = m => !!GEN[m];
  const neutralLand = m => WATER_MODES.includes(m) || isGen(m);

  /* ---------- মানচিত্র ---------- */
  const mapEl = $('#map'), lp = $('#lp'), rp = $('#rp');
  const wide = () => window.innerWidth > 900;
  // প্যানেল খোলা থাকলেও পুরো বিশ্ব দেখা যাবে এমন ন্যূনতম জুম
  const fitZoom = () => { const w = mapEl.clientWidth - (wide() ? 296 + 394 + 20 : 20); return Math.max(1, Math.floor(Math.log2(Math.max(300, w) / 256) * 4) / 4); };
  const map = L.map('map', { zoomControl: false, minZoom: fitZoom(), maxZoom: 8, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 110, worldCopyJump: false, maxBoundsViscosity: 1, inertia: true });
  window.WM_MAP = map;
  map.attributionControl.setPrefix(false).addAttribution('মানচিত্র ডেটা: Natural Earth');
  [['water', 350], ['coast', 370], ['land', 400], ['lakes', 420], ['zones', 430], ['lines', 440], ['mk', 610], ['lbl', 650]].forEach(([p, z]) => { map.createPane(p).style.zIndex = z; });
  map.getPane('lbl').style.pointerEvents = 'none';

  const panelPx = () => ({ l: wide() && !lp.classList.contains('collapsed') ? 296 : 0, r: wide() && !rp.classList.contains('hidden') ? 394 : 0 });
  // প্যানেলের নিচের অংশও টেনে বের করা যায় — সীমানা প্যানেলের প্রস্থ অনুযায়ী বাড়ানো
  function updateBounds() {
    const ppd = 256 * Math.pow(2, map.getZoom()) / 360, { l, r } = panelPx();
    map.setMaxBounds([[-84, -180 - (l + 30) / ppd], [86, 180 + (r + 30) / ppd]]);
  }
  const pad = () => { const { l, r } = panelPx(); return wide() ? { paddingTopLeft: [l + 20, 20], paddingBottomRight: [r + 20, 20] } : { padding: [10, 10] }; };
  function fitWorld(anim) {
    const z = fitZoom(), ppd = 256 * Math.pow(2, z) / 360, { l, r } = panelPx();
    const lon = 8 - ((l - r) / 2) / ppd;
    anim ? map.flyTo([28, lon], z, { duration: 0.8 }) : map.setView([28, lon], z, { animate: false });
  }
  map.on('zoomend', updateBounds);
  window.addEventListener('resize', () => { map.setMinZoom(fitZoom()); updateBounds(); });

  const topo = t => topojson.feature(t, t.objects[Object.keys(t.objects)[0]]);
  const countriesFC = topo(G.countries), marineFC = topo(G.marine), lakesFC = topo(G.lakes);
  const caspianFeat = marineFC.features.filter(f => f.properties.name === 'Caspian Sea');
  marineFC.features = marineFC.features.filter(f => f.properties.name !== 'Caspian Sea');
  lakesFC.features = lakesFC.features.concat(caspianFeat);

  let mode = null, selected = null, HL = new Set(), SOFT = new Set(), itemRefs = [], selItem = -1;
  const byId = {};

  /* ---------- স্টাইল ---------- */
  function countryFill(id) {
    const r = CB[id] || {};
    if (mode === 'continents') { const ci = T.CONTINENT_INFO[r.ck]; return ci ? tone(ci.color, tn(id), 0.28) : DEP_LAND; }
    if (id === 'ATA') return '#eef2f5';
    if (mode === 'countries') { const c = C.CONTINENTS[r.ck]; return r.sov && c ? tone(c.color, tn(id), 1) : tone(DEP_LAND, tn(id), 0.4); }
    if (mode === 'islands') return ISL.has(id) ? tone('#2f9e8f', tn(id), 0.7) : tone(OTHER_LAND, tn(id), 0.45);
    if (isGen(mode)) {
      const g = GEN[mode];
      if (HL.has(id)) return g.accent;
      if (g.rankOf && g.rankOf[id]) return tone(g.rankOf[id].fill, tn(id), 0.18);
      if (SOFT.has(id)) return tone(g.soft, tn(id), 0.35);
      return tone(OTHER_LAND, tn(id), 0.45);
    }
    if (WATER_MODES.includes(mode)) return tone(NEUTRAL_LAND, tn(id), 0.55);
    if (ORG[mode]) { const m = ORG[mode][id]; return m ? tone(m.g.color, tn(id), 0.5) : tone(OTHER_LAND, tn(id), 0.45); }
    return OTHER_LAND;
  }
  const styleCountry = f => ({ fillColor: countryFill(f.properties.id), fillOpacity: 1, color: '#ffffff', weight: 0.95, opacity: 1 });
  function styleMarine(f) {
    const n = f.properties.name, oc = C.OCEAN_OF[n], isOcean = /ocean/i.test(f.properties.cla || '') || /OCEAN|Ocean/.test(n);
    if (mode === 'oceans' && oc) { const c = C.OCEANS[oc].color; const fc = isOcean ? c : mix(c, '#ffffff', 0.22); return { fillColor: fc, fillOpacity: 1, color: fc, weight: 0.8, opacity: 1 }; }
    if (mode === 'seas') return C.SEAS[n] ? { fillColor: '#3f93d3', fillOpacity: 1, color: '#ffffff', weight: 1, opacity: 1 } : { fillColor: '#cfe5f5', fillOpacity: 1, color: '#cfe5f5', weight: 0.6, opacity: 1 };
    return { fillOpacity: 0, opacity: 0, weight: 0 };
  }
  function styleLake(f) {
    const n = f.properties.name;
    if (mode === 'lakes') return C.LAKES[n] ? { fillColor: '#1f6fae', fillOpacity: 1, color: '#164f80', weight: 0.7, opacity: 1 } : { fillColor: '#8fc3ea', fillOpacity: 1, color: '#8fc3ea', weight: 0.4, opacity: 1 };
    return { fillColor: LAKE, fillOpacity: 1, color: LAKE, weight: 0.4, opacity: 1 };
  }
  function waterBg() { mapEl.style.background = mode === 'seas' ? '#cfe5f5' : mode === 'oceans' ? '#bcd4e6' : WATER; }

  /* ---------- স্তর ---------- */
  const ISL = new Set(C.ISLANDS);
  // উপকূলের হালকা আভা — পানিকে আরও বাস্তব দেখায়
  const coastLayer = L.geoJSON(countriesFC, { pane: 'coast', interactive: false, style: { fill: false, color: '#d2ebfa', weight: 7, opacity: 0.85, lineJoin: 'round' } }).addTo(map);
  const coastLayer2 = L.geoJSON(countriesFC, { pane: 'coast', interactive: false, style: { fill: false, color: '#b8dcf4', weight: 14, opacity: 0.55, lineJoin: 'round' } }).addTo(map);
  coastLayer.bringToFront();
  const countryLayer = L.geoJSON(countriesFC, {
    pane: 'land', style: styleCountry,
    onEachFeature: (f, layer) => {
      const id = f.properties.id; byId[id] = layer;
      layer.bindTooltip(() => countryTip(id), { sticky: true, className: 'tip', direction: 'top', offset: [0, -8] });
      layer.on({
        mouseover: () => { if ((id === 'ATA' && mode !== 'continents') || id === 'KAS') return; if (layer !== selected) layer.setStyle({ color: '#1b2a3d', weight: 1.6 }); },
        mouseout: () => { if (layer !== selected) countryLayer.resetStyle(layer); },
        click: () => {
          if (mode === 'continents') { const ck = (CB[id] || {}).ck; if (T.CONTINENT_INFO[ck]) showContinent(ck, false); return; }
          if (id === 'ATA' || id === 'KAS') return; selectCountry(id, false);
        }
      });
    }
  }).addTo(map);
  const marineLayer = L.geoJSON(marineFC, {
    pane: 'water', style: styleMarine,
    onEachFeature: (f, layer) => {
      const n = f.properties.name;
      layer.bindTooltip(() => waterTip(n), { sticky: true, className: 'tip', direction: 'top', offset: [0, -8] });
      layer.on({
        mouseover: () => { if (mode === 'seas' && C.SEAS[n]) layer.setStyle({ fillColor: '#1e6fae' }); if (mode === 'oceans') layer.setStyle({ weight: 2, color: '#ffffff' }); },
        mouseout: () => marineLayer.resetStyle(layer),
        click: () => { if (mode === 'oceans' && C.OCEAN_OF[n]) showOcean(C.OCEAN_OF[n]); else if (mode === 'seas' && C.SEAS[n]) showSea(n); }
      });
    }
  }).addTo(map);
  const lakeLayer = L.geoJSON(lakesFC, {
    pane: 'lakes', style: styleLake,
    onEachFeature: (f, layer) => {
      const n = f.properties.name;
      layer.bindTooltip(() => { const l = C.LAKES[n]; return '<b>' + esc(l ? l.bn : (f.properties.bn || n)) + '</b><small>' + esc(n) + '</small>'; }, { sticky: true, className: 'tip', direction: 'top', offset: [0, -8] });
      layer.on({ mouseover: () => { if (mode === 'lakes') layer.setStyle({ fillColor: '#0f4a7c' }); }, mouseout: () => lakeLayer.resetStyle(layer), click: () => { if (mode === 'lakes' && C.LAKES[n]) showLake(n); } });
    }
  }).addTo(map);
  const overlay = L.layerGroup().addTo(map), labelLayer = L.layerGroup().addTo(map);
  let labels = [];
  const setInteractive = (pane, on) => map.getPane(pane).classList.toggle('noint', !on);

  function countryTip(id) {
    const r = CB[id] || {};
    if (mode === 'continents') { const ci = T.CONTINENT_INFO[r.ck]; return ci ? '<b>' + esc(ci.bn) + '</b><small>' + esc(ci.en) + '</small><br><span class="tsub">' + esc(short(r.bn)) + '</span>' : ''; }
    let h = '<b>' + esc(r.bn || id) + '</b><small>' + esc(r.en || '') + '</small>';
    if (ORG[mode]) { const m = ORG[mode][id]; if (m) h += '<br><span class="tsub">' + esc(m.g.label) + (m.y ? ' — ' + esc(bn(m.y)) : '') + '</span>'; }
    else if (mode === 'countries' && r.cap) h += '<br><span class="tsub">রাজধানী: ' + esc(short(r.cap.split(',')[0])) + '</span>';
    else if (isGen(mode) && GEN[mode].rankOf && GEN[mode].rankOf[id]) { const rk = GEN[mode].rankOf[id]; h += '<br><span class="tsub">' + (rk.i ? 'বিশ্বে ' + bn(rk.i) + ' নম্বর' : 'অন্যতম প্রধান উৎপাদক') + (rk.val ? ' — ' + esc(rk.val) : '') + '</span>'; }
    else if (isGen(mode) && SOFT.has(id)) { const its = GEN[mode].items.filter(it => (it.c || []).includes(id)).map(it => short(it.bn)); if (its.length) h += '<br><span class="tsub">' + esc(its.slice(0, 4).join(', ')) + (its.length > 4 ? ' …' : '') + '</span>'; }
    return h;
  }
  function waterTip(n) {
    if (mode === 'oceans' && C.OCEAN_OF[n]) { const o = C.OCEANS[C.OCEAN_OF[n]]; const sea = C.SEAS[n]; return '<b>' + esc(sea ? sea.bn : o.bn) + '</b><small>' + esc(sea ? n : o.en) + '</small>' + (sea ? '<br><span class="tsub">' + esc(o.bn) + '-এর অংশ</span>' : ''); }
    if (mode === 'seas') { const s = C.SEAS[n]; return s ? '<b>' + esc(s.bn) + '</b><small>' + esc(n) + '</small>' : '<small style="margin:0">' + esc(n) + '</small>'; }
    return '';
  }

  /* ---------- লেবেল ---------- */
  function addLabel(latlng, text, cls, minZ, html) {
    labels.push({ m: L.marker(latlng, { pane: 'lbl', interactive: false, keyboard: false, icon: L.divIcon({ className: 'lbl ' + (cls || ''), html: html || ('<span>' + esc(text) + '</span>'), iconSize: null }) }), z: minZ || 0 });
  }
  function refreshLabels() {
    const z = map.getZoom();
    labels.forEach(l => { const on = z >= l.z; const has = labelLayer.hasLayer(l.m); if (on && !has) labelLayer.addLayer(l.m); else if (!on && has) labelLayer.removeLayer(l.m); });
  }
  map.on('zoomend', refreshLabels);
  const zFor = a => !a ? 6 : a >= 2.5e6 ? 2 : a >= 7e5 ? 3 : a >= 1.8e5 ? 4 : a >= 4e4 ? 5 : 6;
  function countryLabels(ids, boost, cls) {
    const small = ids.length <= 12;
    ids.forEach(id => {
      const r = CB[id]; if (!r || !r.lp) return;
      let z = small ? 1 : Math.max(1, zFor(r.area) - (boost || 0));
      if (boost && !(r.area >= 4e4)) z = Math.min(z, 4);
      if (id === 'BGD') z = 1;
      addLabel(r.lp, short(r.bn), ((r.area || 0) >= 2.5e6 ? 'big ' : '') + (cls || ''), z);
    });
  }
  function smallDots(ids, colorFn) {
    ids.forEach(id => {
      const r = CB[id]; if (!r || !r.lp || !(r.area < 3200)) return;
      const c = colorFn(id); if (!c) return;
      const mk = L.circleMarker(r.cp && r.area < 800 ? r.cp : r.lp, { pane: 'mk', radius: 4.2, fillColor: c, fillOpacity: 1, color: '#fff', weight: 1.5 });
      mk.bindTooltip(() => countryTip(id), { className: 'tip', direction: 'top', offset: [0, -6] });
      mk.on('click', () => selectCountry(id, false));
      overlay.addLayer(mk);
    });
  }
  // আন্তর্জাতিক তারিখরেখা (১৮০°) অতিক্রমকারী রেখা ভাগ করা
  function splitDL(path) {
    const segs = [[path[0]]];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      if (Math.abs(a[1]) === 180 && Math.abs(b[1]) === 180) { segs.push([b]); continue; }
      if (Math.abs(b[1] - a[1]) > 180) {
        const bl = b[1] + (a[1] > 0 ? 360 : -360), edge = a[1] > 0 ? 180 : -180;
        const t = (edge - a[1]) / (bl - a[1]), lat = a[0] + t * (b[0] - a[0]);
        segs[segs.length - 1].push([lat, edge]); segs.push([[lat, -edge], b]);
      } else segs[segs.length - 1].push(b);
    }
    return segs.filter(s => s.length > 1);
  }

  /* ---------- মোড পরিবর্তন ---------- */
  function setMode(sub) {
    mode = sub; clearSelection(); HL = new Set(); selItem = -1; itemRefs = [];
    SOFT = new Set(isGen(mode) && !GEN[mode].noSoft ? GEN[mode].items.flatMap(it => it.c || []) : []);
    overlay.clearLayers(); labelLayer.clearLayers(); labels = [];
    countryLayer.setStyle(styleCountry); marineLayer.setStyle(styleMarine); lakeLayer.setStyle(styleLake); waterBg();
    map.getPane('coast').style.opacity = mode === 'oceans' || mode === 'seas' ? 0.45 : 1;
    setInteractive('land', !WATER_MODES.includes(mode));
    setInteractive('water', mode === 'oceans' || mode === 'seas');
    setInteractive('lakes', mode === 'lakes');
    const all = Object.keys(CB);

    if (mode === 'countries') {
      const sov = all.filter(i => CB[i].sov);
      countryLabels(sov, 0);
      smallDots(sov, id => { const c = C.CONTINENTS[CB[id].ck]; return c ? tone(c.color, 3, 1) : null; });
      sov.forEach(id => { const r = CB[id]; if (!r.cp) return; labels.push({ m: L.marker(r.cp, { pane: 'lbl', interactive: false, icon: L.divIcon({ className: '', html: '<div class="capdot"></div>', iconSize: null }) }), z: 4 }); addLabel(r.cp, short((r.cap || '').split(',')[0]), 'cap', 5); });
    } else if (mode === 'continents') {
      Object.entries(T.CONTINENT_INFO).forEach(([k, v]) => addLabel(v.lab, v.bn, 'cont', 0));
      countryLabels(all.filter(i => CB[i].sov), 0, 'dim');
    } else if (mode === 'islands') {
      countryLabels(C.ISLANDS, 2);
      smallDots(C.ISLANDS, () => '#1f7d71');
    } else if (mode === 'oceans') {
      Object.values(C.OCEANS).forEach(o => o.labels.forEach(p => addLabel(p, o.bn, 'ocean', 0)));
    } else if (mode === 'seas') {
      const major = ['Bay of Bengal', 'Arabian Sea', 'South China Sea', 'Mediterranean Sea', 'Caribbean Sea', 'Gulf of Mexico', 'Red Sea', 'Philippine Sea', 'Bering Sea', 'Hudson Bay', 'Coral Sea', 'Tasman Sea', 'Sargasso Sea', 'Gulf of Guinea', 'Black Sea', 'North Sea', 'Barents Sea'];
      Object.entries(C.SEAS).forEach(([n, s]) => { const p = WL[n]; if (p) addLabel(p, s.bn, 'sea', major.includes(n) ? 0 : 3.25); });
    } else if (mode === 'lakes') {
      const major = ['Caspian Sea', 'Lake Superior', 'Lake Victoria', 'Lake Baikal', 'Lake Tanganyika', 'Lago Titicaca', 'Lake Malawi', 'Lake Balkhash', 'Lake Chad', 'Great Bear Lake', 'Lake Eyre North', 'Lake Ladoga', 'North Aral Sea'];
      Object.entries(C.LAKES).forEach(([n, l]) => {
        const p = WL[n]; if (!p) return;
        addLabel(p, l.bn, 'lake', major.includes(n) ? 0 : 4);
        const dot = L.circleMarker(p, { pane: 'mk', radius: 3.8, fillColor: '#16609c', fillOpacity: 1, color: '#fff', weight: 1.4 });
        dot.bindTooltip('<b>' + esc(l.bn) + '</b><small>' + esc(n) + '</small>', { className: 'tip', direction: 'top', offset: [0, -6] });
        dot.on('click', () => showLake(n, false)); overlay.addLayer(dot);
      });
    } else if (isGen(mode)) {
      renderItems(GEN[mode]);
      countryLabels(GEN[mode].rankOf ? Object.keys(GEN[mode].rankOf) : [...SOFT], 2, 'dim');
    } else if (ORG[mode]) {
      const ids = Object.keys(ORG[mode]).filter(i => !['eu', 'au'].includes(ORG[mode][i].g.key));
      countryLabels(ids, ids.length <= 35 ? 2 : 1);
      smallDots(Object.keys(ORG[mode]), id => tone(ORG[mode][id].g.color, 3, 0.6));
    }
    refreshLabels();
    renderLegend(); renderTopic(); renderTabs();
    if (location.hash !== '#' + mode) history.replaceState(null, '', '#' + mode);
  }

  /* ---------- বিন্দু/রেখা/অঞ্চল আঁকা ---------- */
  function itemColor(g, it) {
    if (it.bd) return '#1f8a4c';
    if (it.tanker) return '#c0392b';
    if (it.dia) return it.k ? '#d9631e' : '#f08a3c';
    if (it.t === 'pt' && !it.ring && !(it.k || (it.rank && it.rank <= 10))) return mix(g.color, '#ffffff', 0.38);
    return g.color;
  }
  function renderItems(g) {
    g.items.forEach((it, i) => {
      const col = itemColor(g, it), tipHtml = '<b>' + esc(it.bn) + '</b><small>' + esc(it.en) + '</small>';
      const ref = { it };
      if (it.t === 'line') {
        const segs = splitDL(it.path);
        overlay.addLayer(L.polyline(segs, { pane: 'lines', color: '#ffffff', weight: it.canal ? 8 : 6.5, opacity: 0.85, interactive: false, lineCap: 'round' }));
        const ln = L.polyline(segs, { pane: 'lines', color: col, weight: it.canal ? 4 : 3.2, opacity: 0.95, dashArray: it.dash || (it.tanker ? '8 6' : null), lineCap: 'round', lineJoin: 'round' });
        ln.bindTooltip(tipHtml, { sticky: true, className: 'tip' }); ln.on('click', () => showItem(i, false));
        ln.on('mouseover', () => { if (selItem !== i) ln.setStyle({ weight: 5.5 }); }); ln.on('mouseout', () => { if (selItem !== i) ln.setStyle({ weight: it.canal ? 4 : 3.2 }); });
        overlay.addLayer(ln); ref.line = ln; ref.w = it.canal ? 4 : 3.2;
        const mk = L.marker(it.m, { pane: 'mk', icon: L.divIcon({ className: '', html: '<div class="lnmk" style="background:' + col + '"></div>', iconSize: null }) });
        mk.bindTooltip(tipHtml, { className: 'tip', direction: 'top', offset: [0, -8] }); mk.on('click', () => showItem(i, false));
        overlay.addLayer(mk); ref.mk = mk;
        addLabel(it.m, short(it.bn), 'itm', it.lz || (it.k ? 0 : 4.25), '<span style="color:' + mix(col, '#000000', 0.25) + '">' + esc(short(it.bn)) + '</span>');
      } else if (it.t === 'zone') {
        const z = L.circle(it.p, { pane: 'zones', radius: it.r * 1000, color: col, weight: 1.8, dashArray: '5 5', fillColor: col, fillOpacity: 0.14 });
        z.bindTooltip(tipHtml, { sticky: true, className: 'tip' }); z.on('click', () => showItem(i, false));
        z.on('mouseover', () => z.setStyle({ fillOpacity: 0.26 })); z.on('mouseout', () => { if (selItem !== i) z.setStyle({ fillOpacity: 0.14 }); });
        overlay.addLayer(z); ref.zone = z;
        addLabel(it.p, short(it.bn), 'zonel', it.k ? 0 : 3.5, '<span style="color:' + mix(col, '#000000', 0.3) + '">' + esc(short(it.bn)) + '</span>');
      } else {
        let html;
        if (it.dia) html = '<div class="strmk' + (it.k ? ' k' : '') + '"></div>';
        else if (it.ring) html = '<div class="ringmk"></div>';
        else if (it.rank) html = '<div class="pin" style="background:' + col + '">' + bn(it.rank) + '</div>';
        else html = '<div class="pin dot" style="background:' + col + '"></div>';
        const mk = L.marker(it.p, { pane: 'mk', riseOnHover: true, icon: L.divIcon({ className: '', html, iconSize: null }) });
        mk.bindTooltip(tipHtml, { className: 'tip', direction: 'top', offset: [0, -12] }); mk.on('click', () => showItem(i, false));
        overlay.addLayer(mk); ref.mk = mk;
        addLabel(it.p, short(it.bn), it.dia ? 'str' : 'itm pt', it.lz || (it.k || (it.rank && it.rank <= 3) ? 0 : 4.25), it.dia ? null : '<span style="color:' + mix(col, '#000000', 0.3) + '">' + esc(short(it.bn)) + '</span>');
      }
      itemRefs[i] = ref;
    });
  }
  function markItem(i) {
    itemRefs.forEach((r, k) => {
      if (!r) return; const on = k === i;
      if (r.line) r.line.setStyle({ weight: on ? 6 : r.w });
      if (r.zone) r.zone.setStyle({ fillOpacity: on ? 0.3 : 0.14, weight: on ? 3 : 1.8 });
      if (r.mk && r.mk._icon) r.mk._icon.classList.toggle('sel', on);
    });
  }

  /* ---------- নির্বাচন ---------- */
  function clearSelection() {
    if (selected) { const s = selected; selected = null; countryLayer.resetStyle(s); }
  }
  function selectCountry(id, fly) {
    const layer = byId[id]; if (!layer) return;
    clearSelection(); selected = layer;
    layer.setStyle({ color: '#0f2236', weight: 2.4 }); layer.bringToFront();
    if (fly) flyToCountry(id);
    showCountry(id);
  }
  function flyToCountry(id) {
    const r = CB[id]; if (!r || !r.bb) return;
    map.flyToBounds(L.latLngBounds([r.bb[0], r.bb[1]], [r.bb[2], r.bb[3]]), Object.assign({ maxZoom: (r.area || 0) < 5000 ? 6.5 : 5.25, duration: 0.9 }, pad()));
  }
  function setHL(list) { HL = new Set(list || []); countryLayer.setStyle(styleCountry); if (selected) selected.setStyle({ color: '#0f2236', weight: 2.4 }); }

  /* ---------- ট্যাব ---------- */
  function renderTabs() {
    $('#tabs').innerHTML = C.TABS.map((t, ti) => {
      const open = t.subs.some(s => s.id === mode);
      return '<div class="tab' + (open ? ' open' : '') + '" data-t="' + t.id + '"><button class="tb"><span class="num">' + bn(ti + 1) + '</span>' + esc(t.name) + '<span class="chev">›</span></button><div class="subs">' +
        t.subs.map(s => '<button class="sb' + (s.id === mode ? ' act' : '') + '" data-s="' + s.id + '">' + esc(s.name) + '</button>').join('') + '</div></div>';
    }).join('');
  }
  $('#tabs').addEventListener('click', e => {
    const sb = e.target.closest('.sb'); if (sb) { setMode(sb.dataset.s); openPanel(); return; }
    const tb = e.target.closest('.tb'); if (tb) {
      const tab = tb.parentElement; const t = C.TABS.find(x => x.id === tab.dataset.t);
      if (tab.classList.contains('open')) { tab.classList.remove('open'); return; }
      document.querySelectorAll('.tab.open').forEach(x => x.classList.remove('open'));
      tab.classList.add('open');
      if (!t.subs.some(s => s.id === mode)) { setMode(t.subs[0].id); openPanel(); }
    }
  });

  /* ---------- প্যানেল খোলা/বন্ধ ---------- */
  function panelsChanged() { updateBounds(); }
  $('#lpToggle').onclick = () => { lp.classList.add('collapsed'); $('#showLeft').classList.add('on'); panelsChanged(); };
  $('#showLeft').onclick = () => { lp.classList.remove('collapsed'); $('#showLeft').classList.remove('on'); panelsChanged(); };
  function openPanel() { if (rp.classList.contains('hidden')) { rp.classList.remove('hidden'); $('#showPanel').classList.remove('on'); panelsChanged(); } }
  $('#rpClose').onclick = () => { rp.classList.add('hidden'); $('#showPanel').classList.add('on'); panelsChanged(); };
  $('#showPanel').onclick = openPanel;
  $('#legend').addEventListener('click', e => { if (e.target.closest('h4')) $('#legend').classList.toggle('min'); });

  /* ---------- লেজেন্ড ---------- */
  function renderLegend() {
    const sw = (c, l, cls) => '<div class="row"><span class="sw ' + (cls || '') + '" style="' + (cls === 'ring' ? 'border-color:' + c : 'background:' + c) + '"></span>' + l + '</div>';
    let h = '', title = '', note = '';
    if (mode === 'countries') {
      const cnt = {}; Object.values(CB).forEach(r => { if (r.sov) cnt[r.ck] = (cnt[r.ck] || 0) + 1; });
      title = 'মহাদেশ (স্বাধীন দেশের সংখ্যা)';
      h = Object.entries(C.CONTINENTS).map(([k, v]) => sw(v.color, v.bn + ' (' + bn(cnt[k] || 0) + ')')).join('') + sw(DEP_LAND, 'নির্ভরশীল/বিরোধপূর্ণ অঞ্চল');
      note = 'একই মহাদেশের পাশাপাশি দেশ আলাদা শেডে। জুম করলে রাজধানী দেখা যাবে।';
    } else if (mode === 'continents') {
      title = 'মহাদেশ (আয়তনের ক্রমে)';
      h = ['AS', 'AF', 'NA', 'SA', 'AN', 'EU', 'OC'].map((k, i) => sw(T.CONTINENT_INFO[k].color, bn(i + 1) + '. ' + T.CONTINENT_INFO[k].bn)).join('');
    } else if (mode === 'islands') {
      title = 'দ্বীপরাষ্ট্র'; h = sw('#2f9e8f', 'দ্বীপরাষ্ট্র (' + bn(C.ISLANDS.length) + 'টি)') + sw('#1f7d71', 'ক্ষুদ্র দ্বীপরাষ্ট্র (বিন্দু)') + sw(OTHER_LAND, 'অন্যান্য দেশ');
    } else if (mode === 'oceans') {
      title = 'মহাসাগর (আয়তনের ক্রমে)'; h = ['P', 'A', 'I', 'S', 'R'].map((k, i) => sw(C.OCEANS[k].color, bn(i + 1) + '. ' + C.OCEANS[k].bn)).join(''); note = 'হালকা শেড = সংশ্লিষ্ট মহাসাগরের প্রান্তিক সাগর-উপসাগর।';
    } else if (mode === 'seas') {
      title = 'সাগর ও উপসাগর'; h = sw('#3f93d3', 'পরীক্ষায় গুরুত্বপূর্ণ (' + bn(Object.keys(C.SEAS).length) + 'টি)') + sw('#cfe5f5', 'অন্যান্য সাগর/উপসাগর');
    } else if (mode === 'lakes') {
      title = 'হ্রদ'; h = sw('#1f6fae', 'গুরুত্বপূর্ণ হ্রদ (' + bn(Object.keys(C.LAKES).length) + 'টি)') + sw('#8fc3ea', 'অন্যান্য হ্রদ');
    } else if (isGen(mode)) {
      const g = GEN[mode]; title = g.title;
      h = (g.legend || []).map(([t, c, l]) => sw(c, esc(l), t === 'line' ? 'ln' : t === 'dash' ? 'ln dash' : t === 'pt' ? 'dot' : t === 'ring' ? 'ring' : t === 'zone' ? 'zone' : t === 'dia' ? 'dia' : '')).join('');
      if (g.ranks) h += '<div class="row"><span class="sw grad" style="background:linear-gradient(90deg,' + mix(g.color, '#ffffff', 0.08) + ',' + mix(g.color, '#ffffff', 0.58) + ')"></span>শীর্ষ দেশ (গাঢ় = বেশি)</div>' + (g.others ? sw(mix(g.color, '#ffffff', 0.7), 'অন্যান্য প্রধান উৎপাদক') : '');
      if (!g.legend || !g.legend.some(x => x[0] === 'fill')) h += (g.noSoft ? '' : sw(g.soft, 'সংশ্লিষ্ট দেশ')) + sw(g.accent, 'নির্বাচিত বিষয়ের দেশ');
      note = g.legendNote || 'নামবিহীন চিহ্নে ক্লিক করুন বা জুম করলে নাম দেখা যাবে।';
    } else if (ORG[mode]) {
      const o = C.ORGS[mode]; title = o.bn;
      h = o.groups.map(g => { const n = Object.values(ORG[mode]).filter(v => v.g === g).length; return sw(g.color, esc(g.label) + (n && !['eu', 'au'].includes(g.key) ? ' — ' + bn(n) : '')); }).join('') + sw(OTHER_LAND, 'অন্যান্য দেশ');
    }
    $('#legend').innerHTML = '<h4>' + esc(title) + '<span class="lgt">▾</span></h4><div class="lgb">' + h + (note ? '<div class="note">' + esc(note) + '</div>' : '') + '</div>';
  }

  /* ---------- ডান প্যানেল ---------- */
  $('#crumb').onclick = () => { clearSelection(); if (isGen(mode)) { setHL([]); selItem = -1; markItem(-1); } renderTopic(); };
  function head(title, en, crumb) {
    $('#rpTitle').textContent = title; $('#rpEn').textContent = en || '';
    $('#crumb').textContent = crumb ? '← ' + crumb : ''; $('#crumb').style.display = crumb ? '' : 'none';
    $('#rpBody').scrollTop = 0; openPanel();
  }
  const sec = (title, inner, cls) => '<div class="sec ' + (cls || '') + '"><h3>' + title + '</h3>' + inner + '</div>';
  const list = arr => '<ul class="facts">' + arr.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  const kv = rows => '<table class="kv">' + rows.filter(r => r[1]).map(r => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>').join('') + '</table>';
  const res = arr => '<div class="res">' + arr.map(r => '<a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + EXT + '<span>' + esc(r.label) + '<small>' + esc(r.src) + '</small></span></a>').join('') + '</div>';
  const stats = arr => '<div class="stats">' + arr.map(s => '<div class="stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>').join('') + '</div>';
  const foot = '<div class="foot">তথ্য হালনাগাদ: ' + esc(C.updated) + '। ভৌগোলিক পরিমাপ ও র‍্যাংকিং উৎসভেদে সামান্য ভিন্ন হতে পারে; পরীক্ষার আগে সাম্প্রতিক তথ্য যাচাই করুন।</div>';
  const topicTitle = () => C.TOPICS[mode] ? C.TOPICS[mode].title : GEN[mode] ? GEN[mode].title : mode === 'continents' ? T.CONTINENTS_TOPIC.title : C.ORGS[mode] ? C.ORGS[mode].bn + ' — সদস্য রাষ্ট্র' : '';
  function chipsFor(ids, colorFn, extraFn) {
    return '<div class="chips">' + ids.map(id => { const r = CB[id] || {}; const c = colorFn ? colorFn(id) : null; const x = extraFn ? extraFn(id) : ''; return '<span class="chip" data-c="' + id + '">' + (c ? '<i style="background:' + c + '"></i>' : '') + esc(short(r.bn || id)) + (x ? ' <small>' + esc(x) + '</small>' : '') + '</span>'; }).join('') + '</div>';
  }
  const sortBn = ids => ids.slice().sort((a, b) => (CB[a] ? CB[a].bn : a).localeCompare(CB[b] ? CB[b].bn : b, 'bn'));

  function renderTopic() {
    const body = $('#rpBody');
    if (ORG[mode]) {
      const o = C.ORGS[mode];
      head(o.bn + ' — সদস্য রাষ্ট্র', o.en);
      let h = sec('মূল পরিচিতি', kv(o.info)) + sec('গুরুত্বপূর্ণ তথ্য', list(o.facts));
      if (o.bd) h += sec('বাংলাদেশ ও ' + o.bn, '<div class="bdbox">' + list(o.bd) + '</div>');
      let mem = '';
      o.groups.forEach(g => {
        if (['eu', 'au'].includes(g.key)) return;
        const ids = sortBn(Object.keys(ORG[mode]).filter(i => ORG[mode][i].g === g)); if (!ids.length) return;
        mem += '<div class="grp-label"><i style="background:' + g.color + '"></i>' + esc(g.label) + ' (' + bn(ids.length) + ')</div>' + chipsFor(ids, null, id => { const y = ORG[mode][id].y; return y ? bn(y) : ''; });
      });
      body.innerHTML = h + sec('সদস্য তালিকা', mem + '<div class="hint">নামে ক্লিক করলে বিস্তারিত দেখাবে</div>') + sec('আরও পড়ুন', res(o.res)) + foot; return;
    }
    if (mode === 'continents') {
      const t = T.CONTINENTS_TOPIC; head(t.title, t.en);
      let h = '<p class="lead">' + esc(t.lead) + '</p>' + stats(t.stats) + sec('মূল তথ্য', list(t.facts)) + sec('পরীক্ষার জন্য মনে রাখুন', '<div class="exam">' + list(t.exam) + '</div>');
      h += sec('মহাদেশ (আয়তনের ক্রমে)', '<div class="chips">' + ['AS', 'AF', 'NA', 'SA', 'AN', 'EU', 'OC'].map(k => '<span class="chip" data-ct="' + k + '"><i style="background:' + T.CONTINENT_INFO[k].color + '"></i>' + T.CONTINENT_INFO[k].bn + '</span>').join('') + '</div>');
      body.innerHTML = h + sec('আরও পড়ুন', res(t.res)) + foot; return;
    }
    if (isGen(mode)) {
      const g = GEN[mode]; head(g.title, g.en);
      let h = '<p class="lead">' + esc(g.lead) + '</p>' + stats(g.stats);
      const tail = sec('মূল তথ্য', list(g.facts)) + sec('পরীক্ষার জন্য মনে রাখুন', '<div class="exam">' + list(g.exam) + '</div>');
      if (!g.ranks) h += tail;
      if (g.ranks) {
        let t = '<table class="ranks">' + g.ranks.map(([iso, val], i) => '<tr data-c="' + iso + '"><td class="rk"><b style="background:' + g.rankOf[iso].fill + '">' + bn(i + 1) + '</b></td><td>' + esc(short((CB[iso] || {}).bn || iso)) + '</td><td class="vl">' + esc(val) + '</td></tr>').join('') + '</table>';
        if (g.others && g.others.length) t += '<div class="grp-label" style="margin-top:10px"><i style="background:' + mix(g.color, '#ffffff', 0.7) + '"></i>অন্যান্য প্রধান উৎপাদক</div>' + chipsFor(g.others);
        h += sec(esc(g.rankTitle || 'শীর্ষ দেশ'), t) + tail;
      }
      h += sec(RS[mode] ? 'খনি/ক্ষেত্র/অঞ্চল (ক্লিক করুন)' : 'তালিকা (ক্লিক করুন)', '<div class="chips">' + g.items.map((it, i) => '<span class="chip" data-it="' + i + '"><i style="background:' + itemColor(g, it) + '"></i>' + (it.rank ? bn(it.rank) + '. ' : '') + esc(short(it.bn)) + '</span>').join('') + '</div>');
      body.innerHTML = h + sec('আরও পড়ুন', res(g.res)) + foot; return;
    }
    const t = C.TOPICS[mode]; if (!t) return;
    head(t.title, t.en);
    let h = '<p class="lead">' + esc(t.lead) + '</p>' + stats(t.stats) + sec('মূল তথ্য', list(t.facts)) + sec('পরীক্ষার জন্য মনে রাখুন', '<div class="exam">' + list(t.exam) + '</div>');
    if (mode === 'islands') h += sec('দ্বীপরাষ্ট্রের তালিকা', chipsFor(sortBn(C.ISLANDS)));
    if (mode === 'countries') {
      let m = '';
      Object.entries(C.CONTINENTS).forEach(([k, v]) => { const ids = sortBn(Object.keys(CB).filter(i => CB[i].sov && CB[i].ck === k)); m += '<div class="grp-label"><i style="background:' + v.color + '"></i>' + v.bn + ' (' + bn(ids.length) + ')</div>' + chipsFor(ids); });
      h += sec('মহাদেশভিত্তিক দেশের তালিকা', m);
    }
    if (mode === 'oceans') h += sec('মহাসাগর', '<div class="chips">' + ['P', 'A', 'I', 'S', 'R'].map(k => '<span class="chip" data-o="' + k + '"><i style="background:' + C.OCEANS[k].color + '"></i>' + C.OCEANS[k].bn + '</span>').join('') + '</div>');
    if (mode === 'seas') h += sec('সাগর-উপসাগরের তালিকা', '<div class="chips">' + Object.entries(C.SEAS).map(([n, s]) => '<span class="chip" data-sea="' + esc(n) + '">' + esc(s.bn) + '</span>').join('') + '</div>');
    if (mode === 'lakes') h += sec('হ্রদের তালিকা', '<div class="chips">' + Object.entries(C.LAKES).map(([n, s]) => '<span class="chip" data-lake="' + esc(n) + '">' + esc(s.bn) + '</span>').join('') + '</div>');
    body.innerHTML = h + sec('আরও পড়ুন', res(t.res)) + foot;
  }

  $('#rpBody').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-c]'); if (tr) { selectCountry(tr.dataset.c, true); return; }
    const c = e.target.closest('.chip'); if (!c) return;
    if (c.dataset.c) selectCountry(c.dataset.c, true);
    else if (c.dataset.o) showOcean(c.dataset.o, true);
    else if (c.dataset.sea) showSea(c.dataset.sea, true);
    else if (c.dataset.lake) showLake(c.dataset.lake, true);
    else if (c.dataset.it) showItem(+c.dataset.it, true);
    else if (c.dataset.ct) showContinent(c.dataset.ct, true);
  });

  function memberships(id) {
    const out = [], other = [];
    Object.keys(C.ORGS).forEach(k => { const m = ORG[k][id]; if (!m) return; if (isMember(k, id)) out.push(C.ORGS[k].bn); else if (STATUS_LABEL[m.g.key]) other.push(STATUS_LABEL[m.g.key]); });
    return { out, other };
  }
  const SOV_MAP = { US1: 'USA', GB1: 'GBR', FR1: 'FRA', DN1: 'DNK', NL1: 'NLD', FI1: 'FIN', AU1: 'AUS', NZ1: 'NZL', CH1: 'CHN', IS1: 'ISR' };

  function showCountry(id) {
    const r = CB[id] || {};
    head(r.bn || id, r.off || r.en, topicTitle());
    let h = '';
    if (ORG[mode]) {
      const m = ORG[mode][id], o = C.ORGS[mode];
      if (m && !['eu', 'au'].includes(m.g.key)) h += '<div class="memnote">' + esc(m.g.label) + (m.y ? ' — <b>' + esc(bn(m.y)) + '</b>' : '') + '</div>';
      else if (m && m.g.key === 'eu') h += '<div class="memnote no">' + esc(o.bn) + '-এ সরাসরি সদস্য নয়; ইউরোপীয় ইউনিয়নের মাধ্যমে প্রতিনিধিত্ব</div>';
      else if (m && m.g.key === 'au') h += '<div class="memnote no">জি-২০-এ সরাসরি সদস্য নয়; আফ্রিকান ইউনিয়নের মাধ্যমে প্রতিনিধিত্ব</div>';
      else h += '<div class="memnote no">' + esc(o.bn) + '-এর সদস্য নয়</div>';
    }
    if (isGen(mode) && GEN[mode].rankOf && GEN[mode].rankOf[id]) { const rk = GEN[mode].rankOf[id]; h += '<div class="memnote">' + esc(GEN[mode].title) + ': ' + (rk.i ? 'বিশ্বে <b>' + bn(rk.i) + '</b> নম্বর' : 'অন্যতম প্রধান উৎপাদক') + (rk.val ? ' — ' + esc(rk.val) : '') + '</div>'; }
    if (isGen(mode)) {
      const its = GEN[mode].items.map((it, i) => [it, i]).filter(([it]) => (it.c || []).includes(id));
      if (its.length) h += sec('এ দেশ সংশ্লিষ্ট — ' + esc(GEN[mode].title), '<div class="chips">' + its.map(([it, i]) => '<span class="chip" data-it="' + i + '"><i style="background:' + itemColor(GEN[mode], it) + '"></i>' + esc(short(it.bn)) + '</span>').join('') + '</div>');
    }
    if (mode === 'islands') h += '<div class="memnote' + (ISL.has(id) ? '' : ' no') + '">' + (ISL.has(id) ? 'দ্বীপরাষ্ট্র' : 'দ্বীপরাষ্ট্র নয়') + '</div>';
    if (!r.sov) {
      const sov = SOV_MAP[(byId[id] && byId[id].feature.properties.sov) || ''];
      h += '<div class="memnote no">স্বাধীন সার্বভৌম রাষ্ট্র নয়' + (sov && CB[sov] ? ' — ' + esc(CB[sov].bn) + '-এর অধীন অঞ্চল' : ' (নির্ভরশীল/বিরোধপূর্ণ অঞ্চল)') + '</div>';
    }
    const nb = (r.brd || []).map(b => CB[b] ? short(CB[b].bn) : (b === 'UNK' ? 'কসোভো' : b)).join(', ');
    h += sec('মূল তথ্য', kv([
      ['ইংরেজি নাম', r.en], ['রাজধানী', r.cap], ['মহাদেশ', r.cont], ['মুদ্রা', r.cur],
      ['আয়তন', r.area ? fmt(Math.round(r.area)) + ' বর্গকিমি' : ''],
      ['স্থলবেষ্টিত', r.area ? (r.ll ? 'হ্যাঁ' : 'না') : ''],
      ['প্রতিবেশী দেশ', r.area ? (nb ? bn((r.brd || []).length) + 'টি — ' + nb : 'নেই (স্থলসীমান্তহীন)') : ''],
      ['জাতিসংঘ', r.un ? 'সদস্য' : (id === 'VAT' || id === 'PSE' ? 'পর্যবেক্ষক রাষ্ট্র' : (r.area ? 'সদস্য নয়' : ''))],
      ['ISO কোড', id.length === 3 && id !== 'XKX' ? id : '']
    ]));
    const ms = memberships(id);
    if (ms.out.length || ms.other.length) h += sec('জোট ও সংস্থায় সদস্যপদ', '<div class="badges">' + ms.out.map(x => '<span class="badge">' + esc(x) + '</span>').join('') + ms.other.map(x => '<span class="badge alt">' + esc(x) + '</span>').join('') + '</div>');
    const facts = [].concat(C.COUNTRY_FACTS[id] || [], (mode === 'islands' || ISL.has(id)) ? (C.ISLAND_FACTS[id] || []).filter(f => !(C.COUNTRY_FACTS[id] || []).includes(f)) : []);
    if (facts.length) h += sec('পরীক্ষার জন্য গুরুত্বপূর্ণ', '<div class="exam">' + list(facts) + '</div>');
    const en = r.en || id;
    h += sec('আরও পড়ুন', res([{ label: short(r.bn) + ' — বাংলা উইকিপিডিয়া', url: bnwiki(short(r.bn)), src: 'বাংলা উইকিপিডিয়া' }, { label: en + ' — Wikipedia', url: wiki(en), src: 'Wikipedia' }, { label: en + ' — Britannica', url: brit(en), src: 'Britannica' }])) + foot;
    $('#rpBody').innerHTML = h;
  }

  function showContinent(k, fly) {
    const ci = T.CONTINENT_INFO[k]; if (!ci) return;
    head(ci.bn, ci.en, T.CONTINENTS_TOPIC.title);
    const ids = sortBn(Object.keys(CB).filter(i => CB[i].sov && CB[i].ck === k));
    let h = '<div class="memnote">আয়তনে অবস্থান: ' + esc(ci.rank) + '</div>' + sec('মূল তথ্য', kv(ci.d)) + sec('পরীক্ষার জন্য গুরুত্বপূর্ণ', '<div class="exam">' + list(ci.n) + '</div>');
    if (ids.length) h += sec('এ মহাদেশের স্বাধীন দেশ (' + bn(ids.length) + ')', chipsFor(ids));
    h += sec('আরও পড়ুন', res([{ label: ci.en + ' — Wikipedia', url: wiki(ci.en.split(' /')[0]), src: 'Wikipedia' }, { label: short(ci.bn) + ' — বাংলা উইকিপিডিয়া', url: bnwiki(short(ci.bn) + ' মহাদেশ'), src: 'বাংলা উইকিপিডিয়া' }, { label: ci.en + ' — Britannica', url: brit(ci.en.split(' /')[0]), src: 'Britannica' }])) + foot;
    $('#rpBody').innerHTML = h;
    if (fly) map.flyTo(ci.lab, Math.max(map.getMinZoom(), 2.5), { duration: 0.8 });
  }
  function showOcean(k, fly) {
    const o = C.OCEANS[k];
    head(o.bn, o.en, C.TOPICS.oceans.title);
    const seas = Object.entries(C.SEAS).filter(([n]) => C.OCEAN_OF[n] === k);
    let h = sec('মূল তথ্য', list(o.facts));
    if (seas.length) h += sec('এ মহাসাগরের গুরুত্বপূর্ণ সাগর-উপসাগর', '<div class="chips">' + seas.map(([n, s]) => '<span class="chip" data-sea="' + esc(n) + '">' + esc(s.bn) + '</span>').join('') + '</div>');
    h += sec('আরও পড়ুন', res([{ label: o.en + ' — Wikipedia', url: wiki(o.en), src: 'Wikipedia' }, { label: o.bn + ' — বাংলা উইকিপিডিয়া', url: bnwiki(o.bn), src: 'বাংলা উইকিপিডিয়া' }, { label: o.en + ' — Britannica', url: brit(o.en), src: 'Britannica' }])) + foot;
    $('#rpBody').innerHTML = h;
    if (fly) map.flyTo(o.labels[0], Math.max(map.getMinZoom(), 2.5), { duration: 0.8 });
  }
  function showSea(n, fly) {
    const s = C.SEAS[n]; if (!s) return;
    if (mode !== 'seas' && mode !== 'oceans') setMode('seas');
    head(s.bn, n, topicTitle());
    const oc = C.OCEANS[C.OCEAN_OF[n]];
    let h = (oc ? '<div class="memnote">' + esc(oc.bn) + '-এর অংশ</div>' : '') + sec('মূল তথ্য', list(s.f));
    h += sec('আরও পড়ুন', res([{ label: n + ' — Wikipedia', url: wiki(n), src: 'Wikipedia' }, { label: s.bn + ' — বাংলা উইকিপিডিয়া', url: bnwiki(s.bn), src: 'বাংলা উইকিপিডিয়া' }, { label: n + ' — Britannica', url: brit(n), src: 'Britannica' }])) + foot;
    $('#rpBody').innerHTML = h;
    if (fly && WL[n]) map.flyTo(WL[n], 4, { duration: 0.8 });
  }
  function showLake(n, fly) {
    const s = C.LAKES[n]; if (!s) return;
    const en = n === 'Lago Titicaca' ? 'Lake Titicaca' : n === 'Lake Eyre North' ? 'Lake Eyre' : n === 'North Aral Sea' ? 'Aral Sea' : n;
    head(s.bn, en, C.TOPICS.lakes.title);
    let h = sec('মূল তথ্য', list(s.f));
    h += sec('আরও পড়ুন', res([{ label: en + ' — Wikipedia', url: wiki(en), src: 'Wikipedia' }, { label: s.bn + ' — বাংলা উইকিপিডিয়া', url: bnwiki(short(s.bn)), src: 'বাংলা উইকিপিডিয়া' }, { label: en + ' — Britannica', url: brit(en), src: 'Britannica' }])) + foot;
    $('#rpBody').innerHTML = h;
    if (fly && WL[n]) map.flyTo(WL[n], 5, { duration: 0.8 });
  }
  function showItem(i, fly) {
    const g = GEN[mode], it = g && g.items[i]; if (!it) return;
    clearSelection(); selItem = i; setHL(it.c); markItem(i);
    head(it.bn, it.en, g.title);
    let h = '';
    if (it.rank) h += '<div class="memnote">বিশ্ব র‍্যাংকিং: <b>' + bn(it.rank) + '</b></div>';
    if (it.d && it.d.length) h += sec('মূল তথ্য', kv(it.d));
    if (it.n && it.n.length) h += sec('পরীক্ষার জন্য গুরুত্বপূর্ণ', '<div class="exam">' + list(it.n) + '</div>');
    if (it.c && it.c.length) h += sec('সংশ্লিষ্ট দেশ (মানচিত্রে গাঢ় রঙে)', chipsFor(it.c.filter(c => CB[c]), () => g.accent));
    const en = it.en.replace(' (China)', ' of China');
    h += sec('আরও পড়ুন', res([{ label: it.en + ' — Wikipedia', url: wiki(en), src: 'Wikipedia' }, { label: short(it.bn) + ' — বাংলা উইকিপিডিয়া', url: bnwiki(short(it.bn)), src: 'বাংলা উইকিপিডিয়া' }, { label: it.en + ' — Britannica', url: brit(it.en), src: 'Britannica' }])) + foot;
    $('#rpBody').innerHTML = h;
    if (fly) {
      if (it.t === 'line') map.flyToBounds(L.latLngBounds(splitDL(it.path).flat()).pad(it.canal ? 0.8 : 0.15), Object.assign({ maxZoom: it.canal ? 7 : 5, duration: 0.9 }, pad()));
      else if (it.t === 'zone') map.flyToBounds(L.latLng(it.p).toBounds(it.r * 2600), Object.assign({ maxZoom: 5.5, duration: 0.9 }, pad()));
      else map.flyTo(it.p, Math.max(map.getZoom(), 5), { duration: 0.9 });
    }
  }

  /* ---------- অনুসন্ধান ---------- */
  const q = $('#q'), qres = $('#qres'); let hits = [], act = 0;
  q.addEventListener('input', () => {
    const s = q.value.trim().toLowerCase(); act = 0;
    if (!s) { qres.classList.remove('open'); return; }
    hits = Object.entries(CB).filter(([i, r]) => i !== 'KAS' && i !== 'ATA' && ((r.bn || '').toLowerCase().includes(s) || (r.en || '').toLowerCase().includes(s) || i.toLowerCase() === s))
      .sort((a, b) => (b[1].sov - a[1].sov) || ((a[1].bn.startsWith(q.value.trim()) || a[1].en.toLowerCase().startsWith(s)) ? -1 : 1)).slice(0, 10);
    qres.innerHTML = hits.length ? hits.map(([i, r], k) => '<div data-i="' + i + '"' + (k === 0 ? ' class="act"' : '') + '>' + esc(r.bn) + '<span>' + esc(r.en) + '</span></div>').join('') : '<div style="cursor:default;color:#888">কিছু পাওয়া যায়নি</div>';
    qres.classList.add('open');
  });
  q.addEventListener('keydown', e => {
    if (!qres.classList.contains('open')) return;
    const items = qres.querySelectorAll('div[data-i]');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items.forEach((d, k) => d.classList.toggle('act', k === act)); }
    if (e.key === 'Enter' && items[act]) pick(items[act].dataset.i);
    if (e.key === 'Escape') qres.classList.remove('open');
  });
  qres.addEventListener('mousedown', e => { const d = e.target.closest('div[data-i]'); if (d) pick(d.dataset.i); });
  q.addEventListener('blur', () => setTimeout(() => qres.classList.remove('open'), 150));
  function pick(id) { qres.classList.remove('open'); q.value = CB[id].bn; if (WATER_MODES.includes(mode) || mode === 'continents') setMode('countries'); selectCountry(id, true); }

  /* ---------- বোতাম ---------- */
  $('#zin').onclick = () => map.zoomIn(0.75);
  $('#zout').onclick = () => map.zoomOut(0.75);
  $('#zreset').onclick = () => fitWorld(true);
  $('#zbd').onclick = () => { if (WATER_MODES.includes(mode) || mode === 'continents') setMode('countries'); selectCountry('BGD', false); map.flyTo([23.7, 90.3], 5.5, { duration: 0.9 }); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.activeElement !== q) { clearSelection(); if (isGen(mode)) { setHL([]); selItem = -1; markItem(-1); } renderTopic(); } });
  $('#updated').textContent = 'তথ্য হালনাগাদ: ' + C.updated;

  /* ---------- শুরু ---------- */
  const valid = C.TABS.flatMap(t => t.subs.map(s => s.id));
  const start = (location.hash || '').slice(1);
  fitWorld(false); updateBounds();
  setMode(valid.includes(start) ? start : 'countries');
  window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (valid.includes(h) && h !== mode) setMode(h); });
})();
