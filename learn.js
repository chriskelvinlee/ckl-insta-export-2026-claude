/* Learn the city · tap a district, MRT station or street to learn its name.
   Words live in learn-data.js. Station dots and street lines come from the map tiles (OpenStreetMap). */
(() => {
'use strict';
const L = window.LEARN, P = window.PLACES || [], map = window.__map;
if (!L || !map) return;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s || '').replace(/臺/g, '台').replace(/\s+/g, '').replace(/站$/, '');
const LINE = Object.fromEntries(L.lines.map(l => [l.id, l]));
const lineOf = code => LINE[code.replace(/\d+$/, '')];

/* ---------- lookups ---------- */
const stationBy = new Map();
for (const s of L.stations) for (const k of [s.zh, ...(s.alt || [])]) stationBy.set(norm(k), s);
const stationByEn = new Map(L.stations.map(s => [s.en.toLowerCase(), s]));
const districtByArea = Object.fromEntries(L.districts.map(d => [d.area, d]));
const findStreet = name => { const n = norm(name); return L.streets.find(s => s.m.some(m => n.includes(m))); };

/* ---------- address reader (ported from Taiwan Eats) ---------- */
const lex = [
  ['台北市','Táiběi Shì','Taipei City'], ['臺北市','Táiběi Shì','Taipei City'],
  ['中正區','Zhōngzhèng Qū','Zhongzheng District'], ['大同區','Dàtóng Qū','Datong District'], ['萬華區','Wànhuá Qū','Wanhua District'],
  ['士林區','Shìlín Qū','Shilin District'], ['北投區','Běitóu Qū','Beitou District'], ['內湖區','Nèihú Qū','Neihu District'],
  ['南港區','Nángǎng Qū','Nangang District'], ['文山區','Wénshān Qū','Wenshan District'],
  ...L.districts.map(d => [d.zh, d.py, d.en]),
  ...L.streets.flatMap(s => s.m.map(m => [m, (s.vp && s.vp[m]) || s.py, s.en])),
  ['地下樓','dìxià lóu','Basement'], ['內','nèi','Inside'],
].sort((a, b) => b[0].length - a[0].length);
const D = 'líng yī èr sān sì wǔ liù qī bā jiǔ'.split(' ');
function say(n) {
  if (n < 10) return D[n];
  if (n < 100) return (n >= 20 ? D[Math.floor(n / 10)] + ' ' : '') + 'shí' + (n % 10 ? ' ' + D[n % 10] : '');
  if (n < 1000) return D[Math.floor(n / 100)] + ' bǎi' + (n % 100 ? ' ' + (n % 100 < 10 ? 'líng ' : n % 100 < 20 ? 'yī ' : '') + say(n % 100) : '');
  return String(n);
}
const UNIT = {段:['duàn','Section'], 巷:['xiàng','Lane'], 弄:['nòng','Alley'], 號:['hào','No.'], 樓:['lóu','Floor']};
function readAddress(s) {
  const out = [];
  while (s) {
    const hit = lex.find(([z]) => s.startsWith(z));
    if (hit) { out.push(hit); s = s.slice(hit[0].length); continue; }
    const m = s.match(/^([一二三四五六七八九十]|\d+)(?:之(\d+))?([段巷弄號樓])(?:之(\d+))?/);
    if (m) {
      const n = Number(m[1]) || '一二三四五六七八九十'.indexOf(m[1]) + 1;
      const [py, en] = UNIT[m[3]], sub = x => x ? ' zhī ' + say(+x) : '';
      out.push([m[0], say(n) + sub(m[2]) + ' ' + py + sub(m[4]), en + ' ' + n + ((m[2] || m[4]) ? '-' + (m[2] || m[4]) : '')]);
      s = s.slice(m[0].length); continue;
    }
    const b = s.match(/^B(\d)/); if (b) { out.push([b[0], 'dìxià ' + say(+b[1]) + ' lóu', 'Basement ' + b[1]]); s = s.slice(b[0].length); continue; }
    out.push([s[0], '', '']); s = s.slice(1);
  }
  return out;
}
window.__readAddress = readAddress;

/* ---------- speech ---------- */
let voice = null;
const pickVoice = () => { const v = speechSynthesis.getVoices(); voice = v.find(x => /zh[-_]TW/i.test(x.lang)) || v.find(x => /^zh/i.test(x.lang)) || null; };
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(t) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-TW'; if (voice) u.voice = voice; u.rate = 0.8; speechSynthesis.speak(u);
}

/* ---------- lesson card ---------- */
const panel = document.createElement('section');
panel.id = 'lesson'; panel.setAttribute('aria-hidden', 'true'); panel.setAttribute('aria-label', 'Name lesson');
document.body.appendChild(panel);
const kinds = {district:'District · 區', station:'MRT station · 捷運站', street:'Street · 路', line:'MRT line · 線', grid:'Reading an address'};
const cnt = area => P.filter(p => p.area === area && !p.status).length;
function chars(ch) { return `<div class="lch">${ch.map(([c, py, en]) => `<button class="lc" data-say="${esc(c)}"><b lang="zh-Hant">${esc(c)}</b><i>${esc(py)}</i><span>${esc(en)}</span></button>`).join('')}</div>`; }
function open(kind, e) {
  let body = '';
  if (kind === 'grid') {
    body = `<p class="lnote">${esc(L.grid)}</p>${chars(L.units)}`;
    e = {zh:'地址', py:'dìzhǐ', en:'Address'};
  } else {
    let extra = '';
    if (kind === 'station') extra = `<div class="llines">${e.codes.map(c => { const l = lineOf(c); return l ? `<button class="lline" style="--c:${l.color}" data-line="${l.id}">${esc(c)} · ${esc(l.zh)}</button>` : ''; }).join('')}</div>`;
    if (kind === 'district') { const n = cnt(e.area); if (n) extra = `<button class="lgo" data-area="${esc(e.area)}">Show your ${n} saves in ${esc(e.en.replace(' District', ''))}</button>`; }
    body = `${extra}${chars(e.ch)}${e.note ? `<p class="lnote">${esc(e.note)}</p>` : ''}`;
  }
  panel.innerHTML = `<button class="icon round lclose" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    <div class="lkind">${esc(kinds[kind])}</div>
    <div class="lhead"><div><div class="lzh" lang="zh-Hant">${esc(e.zh)}</div><div class="lpy">${esc(e.py)}</div><div class="len">${esc(e.en)}</div></div>
      <button class="lsay" data-say="${esc(e.zh)}" aria-label="Hear it"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11"/></svg></button></div>
    ${body}
    ${kind !== 'grid' ? '<button class="lgrid textbtn" data-grid>How to read a Taipei address</button>' : ''}`;
  panel.classList.add('open'); panel.setAttribute('aria-hidden', 'false');
}
function close() { panel.classList.remove('open'); panel.setAttribute('aria-hidden', 'true'); }
panel.addEventListener('click', ev => {
  const t = ev.target;
  if (t.closest('.lclose')) return close();
  const sy = t.closest('[data-say]'); if (sy) return speak(sy.dataset.say);
  const ln = t.closest('[data-line]'); if (ln) return open('line', LINE[ln.dataset.line]);
  if (t.closest('[data-grid]')) return open('grid');
  const ar = t.closest('[data-area]'); if (ar) { close(); const c = document.querySelector(`#chips .chip[data-c="area:${CSS.escape(ar.dataset.area)}"]`); if (c && !c.classList.contains('on')) c.click(); }
});
addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
window.__learn = { open, close, readAddress };

/* ---------- map layers ---------- */
let on = false, added = false; const dmarks = [];
const SUB = ['all', ['==', ['get', 'class'], 'railway'], ['in', ['get', 'subclass'], ['literal', ['subway', 'station']]]];
function stationExpr(field) {
  const pairs = [];
  for (const [k, s] of stationBy) for (const key of new Set([k, k.replace(/台/g, '臺'), k + '站', k.replace(/台/g, '臺') + '站'])) {
    if (!pairs.includes(key)) pairs.push(key, field === 'py' ? s.py : (lineOf(s.codes[0]) || {}).color || '#1d1a16');
  }
  return ['match', ['coalesce', ['get', 'name'], ''], ...pairs, field === 'py' ? '' : '#8a8378'];
}
function streetFilter() { return ['any', ...L.streets.flatMap(s => s.m).map(m => ['in', m, ['coalesce', ['get', 'name'], '']])]; }
function addLayers() {
  if (added) return; added = true;
  try {
    map.addLayer({id:'learn-streets', type:'line', source:'openmaptiles', 'source-layer':'transportation_name', minzoom:12.5, filter:streetFilter(),
      layout:{'line-cap':'round','line-join':'round'}, paint:{'line-color':'#e0452b','line-opacity':0.35,'line-width':['interpolate',['linear'],['zoom'],12.5,2,17,7]}});
    map.addLayer({id:'learn-streets-hit', type:'line', source:'openmaptiles', 'source-layer':'transportation_name', minzoom:12.5, filter:streetFilter(),
      paint:{'line-color':'#000','line-opacity':0,'line-width':18}});
    map.addLayer({id:'learn-streets-l', type:'symbol', source:'openmaptiles', 'source-layer':'transportation_name', minzoom:14.5, filter:streetFilter(),
      layout:{'symbol-placement':'line','text-field':['get','name'],'text-size':13,'text-font':['Noto Sans Regular'],'text-letter-spacing':0.05},
      paint:{'text-color':'#b2331d','text-halo-color':'#fff','text-halo-width':1.6}});
    map.addLayer({id:'learn-st', type:'circle', source:'openmaptiles', 'source-layer':'poi', minzoom:11.5, filter:SUB,
      paint:{'circle-radius':['interpolate',['linear'],['zoom'],11.5,4,16,8],'circle-color':'#fff','circle-stroke-color':stationExpr('color'),'circle-stroke-width':3}});
    map.addLayer({id:'learn-st-l', type:'symbol', source:'openmaptiles', 'source-layer':'poi', minzoom:13, filter:SUB,
      layout:{'text-field':['format',['get','name'],{'font-scale':1},'\n',{},stationExpr('py'),{'font-scale':0.78}],'text-size':13,'text-offset':[0,1.2],'text-anchor':'top','text-font':['Noto Sans Regular']},
      paint:{'text-color':'#1d1a16','text-halo-color':'#fff','text-halo-width':1.6}});
  } catch (e) { console.error('learn layers', e); }
  const hit = (id, fn) => { map.on('click', id, ev => { if (!on || !ev.features || !ev.features[0]) return; fn(ev.features[0].properties || {}); }); map.on('mouseenter', id, () => { if (on) map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', id, () => map.getCanvas().style.cursor = ''); };
  hit('learn-st', pr => { const s = stationBy.get(norm(pr.name)) || stationByEn.get(String(pr['name:en'] || pr.name_en || '').toLowerCase());
    if (s) open('station', s); else open('station', {zh:pr.name || '', py:'', en:pr['name:en'] || pr.name_en || '', codes:[], ch:[], note:'Not in the word list yet.'}); });
  hit('learn-streets-hit', pr => { const s = findStreet(pr.name); if (s) open('street', s); });
}
function districtMarkers() {
  for (const d of L.districts) {
    const ps = P.filter(p => p.area === d.area && p.city === 'Taipei' && p.lat); if (!ps.length) continue;
    const lng = ps.reduce((a, p) => a + p.lng, 0) / ps.length, lat = ps.reduce((a, p) => a + p.lat, 0) / ps.length;
    const el = document.createElement('button'); el.className = 'lmk'; el.innerHTML = `<b lang="zh-Hant">${esc(d.zh)}</b><span>${esc(d.py)}</span>`;
    el.addEventListener('click', e => { e.stopPropagation(); open('district', d); });
    dmarks.push(new maplibregl.Marker({element:el, anchor:'center'}).setLngLat([lng, lat]));
  }
}
function vis(id, v) { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v ? 'visible' : 'none'); }
function setOn(v) {
  on = v; document.body.classList.toggle('learning', v); btn.classList.toggle('on', v); btn.setAttribute('aria-pressed', String(v));
  const go = () => {
    addLayers(); if (!dmarks.length) districtMarkers();
    ['learn-streets','learn-streets-hit','learn-streets-l','learn-st','learn-st-l'].forEach(id => vis(id, v)); ['mrt','mrt-l'].forEach(id => vis(id, !v));
    dmarks.forEach(m => v ? m.addTo(map) : m.remove());
  };
  if (map.isStyleLoaded()) go(); else map.once('idle', go);
  if (!v) close();
  else { const t = $('#toast'); if (t) { t.textContent = 'Tap a district, station or red street to learn its name'; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 3200); } }
  try { localStorage.setItem('learn', v ? '1' : ''); } catch (e) {}
}
const btn = document.createElement('button');
btn.id = 'learnBtn'; btn.className = 'fab'; btn.setAttribute('aria-label', 'Learn the city'); btn.setAttribute('aria-pressed', 'false');
btn.innerHTML = '<span class="lf" lang="zh-Hant">文</span>';
btn.onclick = () => setOn(!on);
$('#fabs').prepend(btn);
try { if (localStorage.getItem('learn')) setOn(true); } catch (e) {}

/* ---------- in each place's detail ---------- */
window.__onDetail = (p, body) => {
  if (!p || !body) return;
  const d = districtByArea[p.area];
  const streets = []; const seen = new Set();
  const addS = s => { if (s && !seen.has(s.zh)) { seen.add(s.zh); streets.push(s); } };
  if (p.addrZh) L.streets.forEach(s => { if (s.m.some(m => p.addrZh.includes(m))) addS(s); });
  else if (p.addrEn) { const a = p.addrEn.toLowerCase(); L.streets.forEach(s => { if (s.e.some(e => a.includes(e))) addS(s); }); }
  let parts = p.addrZh ? readAddress(p.addrZh) : [];
  if (parts.some(x => !x[1])) parts = []; // only show addresses we can read in full
  if (!d && !streets.length && !parts.length) return;
  const pills = [d && `<button class="lpill" data-ld="${esc(d.area)}"><b lang="zh-Hant">${esc(d.zh)}</b> ${esc(d.py)}</button>`,
    ...streets.map(s => `<button class="lpill" data-ls="${esc(s.zh)}"><b lang="zh-Hant">${esc(s.zh)}</b> ${esc(s.py)}</button>`)].filter(Boolean).join('');
  const addr = parts.length ? `<div class="laddr">${parts.map(([z, py, en]) => `<span class="lt"><b lang="zh-Hant">${esc(z)}</b><i>${esc(py)}</i>${en ? `<em>${esc(en)}</em>` : ''}</span>`).join('')}</div>` : '';
  const sec = document.createElement('div'); sec.className = 'learnsec';
  sec.innerHTML = `<h5>Learn the names <button class="textbtn" data-lgrid>How addresses work</button></h5>${pills ? `<div class="lpills">${pills}</div>` : ''}${addr}`;
  const facts = body.querySelector('.facts'); if (facts) facts.after(sec); else body.appendChild(sec);
  sec.addEventListener('click', ev => {
    const a = ev.target.closest('[data-ld]'), s = ev.target.closest('[data-ls]');
    if (a) open('district', districtByArea[a.dataset.ld]);
    else if (s) open('street', L.streets.find(x => x.zh === s.dataset.ls));
    else if (ev.target.closest('[data-lgrid]')) open('grid');
    else { const t = ev.target.closest('.lt b'); if (t) speak(t.textContent); }
  });
};
})();
