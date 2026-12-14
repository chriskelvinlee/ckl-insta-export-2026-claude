/* CKL Insta Export 2026 — Taiwan food map */
(() => {
'use strict';
const P = window.PLACES || [];
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const SRC = {
  saved:      {label:'Saved',        long:'Saved on Instagram',                     c:'var(--saved)'},
  story:      {label:'Story',        long:'Location tag from a Story',              c:'var(--story)'},
  pinned:     {label:'Pinned',       long:'Map pin shared in Instagram chat',       c:'var(--pinned)'},
  shared:     {label:'Shared',       long:'Post shared in Instagram chat',          c:'var(--shared)'},
  liked:      {label:'Liked',        long:'Liked on Instagram',                     c:'var(--liked)'},
  recommended:{label:'Friend pick',  long:'Recommended by a friend',                c:'var(--recommended)'},
  michelin:   {label:'Michelin',     long:'MICHELIN Guide Taiwan 2026',             c:'var(--michelin)'},
};
const CAT = {
  'Hot pot':['🍲','#f08a4b','#c8401f'],'Noodles':['🍜','#f3c26b','#d1832b'],'Breakfast':['🥟','#f6d79b','#df9a3c'],
  'Cafés':['☕','#c9a27e','#7c5537'],'Bars':['🍸','#7a6bd6','#3a2f8c'],'Taiwanese':['🥢','#e8735a','#a8331f'],
  'Japanese':['🍣','#f19a8f','#c44a5a'],'Dining':['🍽️','#7fa59a','#2d5d52'],'Desserts':['🍧','#f4b6c8','#c9607f'],
  'Dumplings':['🥟','#f2c98f','#c27a35'],'Korean':['🥩','#e98a6b','#a63c2a'],
  'Chinese':['🥡','#e9a06b','#b2452a'],'Street food':['🍢','#f0b36a','#c26a2a'],'Vegetarian':['🥬','#9ccf8a','#3f7d3a'],
};
const MICH = {'3':'★★★','2':'★★','1':'★',bib:'',sel:''};
const michTag = p => p.mich ? `${MICH[p.mich]?MICH[p.mich]+' Michelin':p.mich==='bib'?'Bib Gourmand':'Michelin Selected'}${p.green?' · Green Star':''}` : '';
const michMatch = (p,v) => v==='any' ? !!p.mich : v==='green' ? !!p.green : p.mich===v;
const catOf = p => CAT[p.cat] || ['🍴','#d9c6a5','#8a6d43'];
const grad = p => { const [,a,b] = catOf(p); return `linear-gradient(145deg,${a},${b})`; };

const state = { q:'', chip:'all', bounds:null, active:null, me:null, showClosed:false };

/* ---------- distances ---------- */
const R = 6371e3, rad = d => d*Math.PI/180;
function dist(a, b){ const dLat=rad(b.lat-a.lat), dLng=rad(b.lng-a.lng);
  const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2; return 2*R*Math.asin(Math.sqrt(h)); }
function fmtDist(m){ if(m<950) return `${Math.round(m/10)*10} m`; if(m<20000) return `${(m/1000).toFixed(1)} km`; return `${Math.round(m/1000)} km`; }
function walk(m){ const min=Math.round(m/78); return m<2500 ? `${Math.max(1,min)} min walk` : ''; }

/* ---------- opening hours (OSM syntax subset) ---------- */
const DAYS=['Mo','Tu','We','Th','Fr','Sa','Su'], DAYN=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
function parseHours(s){
  if(!s) return null; if(s.trim()==='24/7') return DAYS.map(()=>[[0,1440]]);
  const week=DAYS.map(()=>null);
  for(const part of s.split(';').map(x=>x.trim()).filter(Boolean)){
    const m=part.match(/^((?:[A-Z][a-z](?:-[A-Z][a-z])?,?)+)\s+(.+)$/); if(!m) return null;
    const days=[]; for(const d of m[1].split(',')){ const [a,b]=d.split('-'); const i=DAYS.indexOf(a), j=b?DAYS.indexOf(b):i; if(i<0||j<0) return null;
      for(let k=i;;k=(k+1)%7){days.push(k); if(k===j) break;} }
    let spans=[]; if(/^off|closed$/i.test(m[2])) spans=[];
    else for(const t of m[2].split(',')){ const x=t.trim().match(/^(\d\d):(\d\d)-(\d\d):(\d\d)$/); if(!x) return null;
      const o=+x[1]*60+ +x[2]; let c=+x[3]*60+ +x[4]; if(c<=o) c+=1440; spans.push([o,c]); }
    days.forEach(d=>week[d]=spans);
  }
  return week;
}
function taipeiNow(){ const f=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Taipei',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
  const g=t=>f.find(x=>x.type===t).value; return {day:DAYN.indexOf(g('weekday')), min:+g('hour')*60+ +g('minute')}; }
function openState(p){
  const w=p._hours; if(!w) return null; const {day,min}=taipeiNow(); const prev=(day+6)%7;
  const inSpan=(spans,t)=>(spans||[]).some(([o,c])=>t>=o&&t<c);
  if(w[day]===null && w.every(x=>x===null)) return null;
  if(inSpan(w[day],min)||inSpan(w[prev],min+1440)){
    const sp=[...(w[day]||[]).filter(([o,c])=>min>=o&&min<c),...(w[prev]||[]).filter(([o,c])=>min+1440>=o&&min+1440<c).map(([o,c])=>[o-1440,c-1440])][0];
    const left=sp[1]-min; return {open:true, text: left<=60 ? `Closes soon · ${hm(sp[1])}` : `Open · until ${hm(sp[1])}`};
  }
  const next=(w[day]||[]).find(([o])=>o>min); return {open:false, text: next?`Closed · opens ${hm(next[0])}`:'Closed now'};
}
const hm = m => { m=((m%1440)+1440)%1440; const h=Math.floor(m/60), mm=m%60; return `${h}:${String(mm).padStart(2,'0')}`; };
P.forEach(p => p._hours = parseHours(p.hours));

/* ---------- map ---------- */
const TAIPEI=[121.535,25.045];
const map = new maplibregl.Map({
  container:'map', style:'https://tiles.openfreemap.org/styles/positron', center:TAIPEI, zoom:12.6,
  attributionControl:{compact:true}, pitchWithRotate:false, dragRotate:false, maxBounds:[[118.2,21.2],[123.6,26.6]], fadeDuration:150,
});
map.touchZoomRotate.disableRotation(); window.__map=map; map.on('error',e=>console.error('MAPERR',e.error&&e.error.message));
map.on('styleimagemissing', ()=>{});
map.on('load', () => {
  // warm the palette
  const set=(id,prop,val)=>{ if(map.getLayer(id)) try{map.setPaintProperty(id,prop,val)}catch(e){} };
  set('background','background-color','#f4efe4'); set('water','fill-color','#cfe1e4'); set('park','fill-color','#e2ead2');
  set('landcover_wood','fill-color','#e2ead2'); set('building','fill-color','#ece4d4'); set('landuse_residential','fill-color','#f1ebdf');
  for(const l of map.getStyle().layers){
    if(l.type==='symbol' && /label_(city|town|village|other|state)/.test(l.id)){
      try{ map.setLayoutProperty(l.id,'text-field',['case',['all',['has','name:en'],['has','name']],['format',['get','name:en'],{},'\n',{},['get','name'],{'font-scale':0.85}],['coalesce',['get','name:en'],['get','name']]]); }catch(e){}
    }
  }
  // MRT stations: useful when walking
  try{
    map.addLayer({id:'mrt',type:'circle',source:'openmaptiles','source-layer':'poi',minzoom:12.5,
      filter:['all',['==',['get','class'],'railway'],['in',['get','subclass'],['literal',['subway','station']]]],
      paint:{'circle-radius':['interpolate',['linear'],['zoom'],12.5,2.5,16,5],'circle-color':'#fff','circle-stroke-color':'#1f6fbf','circle-stroke-width':2}});
    map.addLayer({id:'mrt-l',type:'symbol',source:'openmaptiles','source-layer':'poi',minzoom:14,
      filter:['all',['==',['get','class'],'railway'],['in',['get','subclass'],['literal',['subway','station']]]],
      layout:{'text-field':['coalesce',['get','name:en'],['get','name']],'text-size':11,'text-offset':[0,1.1],'text-anchor':'top','text-font':['Noto Sans Regular']},
      paint:{'text-color':'#1f6fbf','text-halo-color':'#fff','text-halo-width':1.4}});
  }catch(e){}
});
setTimeout(ready,0);

/* ---------- markers + stacking (photo-map style) ---------- */
const markers=new Map(); let stacks=[];
function markerEl(p){
  const el=document.createElement('div'); el.className='mk'+(p.status?' closed':''); el.style.setProperty('--c', SRC[p.src].c);
  el.innerHTML=`<div class="in"><div class="b"><i style="${p.photo?`background-image:url('${esc(p.photo.thumb||p.photo.src)}')`:`background:${grad(p)}`}">${p.photo?'':catOf(p)[0]}</i></div><div class="t"></div><div class="lab">${esc(p.en)}</div></div>`;
  el.addEventListener('click', e=>{ e.stopPropagation(); select(p.id,{from:'map'}); });
  return el;
}
function visible(){ return P.filter(match); }
function match(p){
  if(p.status && !state.showClosed) return false;
  if(state.showClosed && state.chip==='closed' && !p.status) return false;
  const c=state.chip;
  if(c!=='all' && c!=='closed'){
    if(c.startsWith('cat:') && p.cat!==c.slice(4)) return false;
    if(c.startsWith('area:') && p.area!==c.slice(5)) return false;
    if(c.startsWith('src:') && p.src!==c.slice(4) && p.also!==c.slice(4)) return false;
    if(c.startsWith('mich:') && !michMatch(p,c.slice(5))) return false;
  }
  if(state.q){ const hay=norm([p.zh,p.en,p.cat,p.area,p.areaZh,p.city,p.addrZh,p.addrEn,p.dish,SRC[p.src].label].join(' ')); if(!norm(state.q).split(/\s+/).every(t=>hay.includes(t))) return false; }
  return true;
}
const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ’'·.,|]/g,'').replace(/臺/g,'台');

function drawMarkers(){
  const list=visible(); const ids=new Set(list.map(p=>p.id));
  for(const [id,m] of markers){ if(!ids.has(id)){ m.remove(); markers.delete(id);} }
  for(const p of list){ if(!markers.has(p.id)){ const m=new maplibregl.Marker({element:markerEl(p),anchor:'bottom'}).setLngLat([p.lng,p.lat]).addTo(map); markers.set(p.id,m);} }
  restack();
}
function restack(){
  stacks.forEach(s=>s.remove()); stacks=[];
  const z=map.getZoom(); document.body.classList.toggle('showlabels', z>=15.2);
  const pts=[...markers.keys()].map(id=>{const p=byId[id]; const px=map.project([p.lng,p.lat]); return {p,px};});
  const R=z>=16.5?0:44, used=new Set(), groups=[];
  pts.sort((a,b)=>(b.p.id===state.active)-(a.p.id===state.active));
  for(const a of pts){ if(used.has(a.p.id)) continue; const g=[a]; used.add(a.p.id);
    if(R) for(const b of pts){ if(used.has(b.p.id)) continue; if(Math.hypot(a.px.x-b.px.x,a.px.y-b.px.y)<R){ g.push(b); used.add(b.p.id);} }
    groups.push(g); }
  for(const g of groups){
    const head=g.find(x=>x.p.id===state.active)||g[0];
    for(const x of g){ markers.get(x.p.id).getElement().style.display = (g.length>1 && x!==head) ? 'none' : ''; }
    const headEl=markers.get(head.p.id).getElement();
    if(g.length>1 && head.p.id!==state.active){
      headEl.style.display='none';
      const el=document.createElement('div'); el.className='mk stack';
      const ph=g.map(x=>x.p).find(p=>p.photo);
      el.innerHTML=`<div class="in"><div class="b"><i style="${ph?`background-image:url('${esc(ph.photo.thumb||ph.photo.src)}')`:`background:${grad(head.p)}`}">${ph?'':catOf(head.p)[0]}</i><span class="cnt">${g.length}</span></div><div class="t" style="background:var(--ink)"></div></div>`;
      const lng=g.reduce((s,x)=>s+x.p.lng,0)/g.length, lat=g.reduce((s,x)=>s+x.p.lat,0)/g.length;
      el.addEventListener('click',e=>{ e.stopPropagation(); const b=new maplibregl.LngLatBounds(); g.forEach(x=>b.extend([x.p.lng,x.p.lat]));
        map.fitBounds(b,{padding:pad(80),maxZoom:17.2,duration:650}); });
      stacks.push(new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat([lng,lat]).addTo(map));
    }
  }
  for(const [id,m] of markers) m.getElement().classList.toggle('on', id===state.active);
}
const byId=Object.fromEntries(P.map(p=>[p.id,p]));
function pad(n=60){ const peek=innerWidth>=900?0:(document.body.classList.contains('listmode')?0:parseInt(getComputedStyle(document.documentElement).getPropertyValue('--peek'))||250);
  const top=innerWidth>=900?110:118; return {top:top+10,bottom:peek+n*0.6,left:innerWidth>=900?460:n*0.6,right:n*0.6}; }

/* ---------- chips ---------- */
function buildChips(){
  const live=P.filter(p=>!p.status), cnt=f=>live.filter(f).length;
  const cats=Object.keys(CAT).filter(c=>cnt(p=>p.cat===c));
  const areas=[...new Set(live.map(p=>p.area))].sort((a,b)=>cnt(p=>p.area===b)-cnt(p=>p.area===a));
  const srcs=Object.keys(SRC).filter(s=>s!=='michelin' && cnt(p=>p.src===s||p.also===s));
  const michs=[['any','Michelin'],['3','★★★'],['2','★★'],['1','★'],['bib','Bib Gourmand'],['green','Green Star']].filter(([v])=>cnt(p=>michMatch(p,v)));
  const closedN=P.filter(p=>p.status).length;
  const html=[`<button class="chip on" data-c="all">All <span class="n">${live.length}</span></button>`,
    ...michs.map(([v,l])=>`<button class="chip mich" data-c="mich:${v}">${v==='any'?'<span class="e" style="color:var(--michelin)">●</span>':v==='green'?'<span class="e">🌿</span>':''}${l} <span class="n">${cnt(p=>michMatch(p,v))}</span></button>`), '<span class="chip sep"></span>',
    ...cats.map(c=>`<button class="chip" data-c="cat:${c}"><span class="e">${CAT[c][0]}</span>${c}</button>`), '<span class="chip sep"></span>',
    ...areas.map(a=>`<button class="chip" data-c="area:${a}">${a} <span class="n">${cnt(p=>p.area===a)}</span></button>`), '<span class="chip sep"></span>',
    ...srcs.map(s=>`<button class="chip" data-c="src:${s}"><span class="e" style="color:${SRC[s].c}">●</span>${SRC[s].label}</button>`),
    closedN?`<button class="chip" data-c="closed">Closed <span class="n">${closedN}</span></button>`:''];
  $('#chips').innerHTML=html.join('');
  $('#chips').addEventListener('click',e=>{ const b=e.target.closest('.chip[data-c]'); if(!b) return; const c=b.dataset.c;
    state.chip = (state.chip===c && c!=='all') ? 'all' : c; state.showClosed = state.chip==='closed';
    document.querySelectorAll('#chips .chip').forEach(x=>x.classList.toggle('on',x.dataset.c===state.chip));
    state.bounds=null; $('#searchArea').hidden=true; refresh({fit:true}); });
}

/* ---------- cards ---------- */
function thumbStyle(p){ return p.photo?`style="background-image:url('${esc(p.photo.thumb||p.photo.src)}')"`:`class="g" style="--g:${grad(p)}"`; }
function metaLine(p){
  const bits=[];
  if(p.status) bits.push(`<span class="closedtag">${p.status==='temp'?'Temporarily closed':'Closed'}</span>`);
  if(p.mich) bits.push(`<span class="michtag">${esc(michTag(p))}</span>`);
  if(p.rating) bits.push(`<span><span class="star">★</span> <b>${p.rating}</b></span>`);
  if(p.price) bits.push(`<span>${esc(p.price)}</span>`);
  bits.push(`<span>${esc(p.cat)}</span>`);
  if(state.me){ const d=dist(state.me,p); bits.push(`<span><b>${fmtDist(d)}</b></span>`); }
  else bits.push(`<span>${esc(p.area)}</span>`);
  const o=openState(p); if(o && !p.status) bits.push(`<span class="${o.open?'open':'shut'}">${esc(o.text.split(' · ')[0])}</span>`);
  return bits.join('<span>·</span>');
}
function card(p){
  const s=SRC[p.src];
  return `<div class="card" role="listitem" data-id="${p.id}" tabindex="0">
    <div class="ph ${p.photo?'':'g'}" style="${p.photo?`background-image:url('${esc(p.photo.thumb||p.photo.src)}')`:`--g:${grad(p)}`}">${p.photo?'':catOf(p)[0]}
      <span class="src"><span class="badge" style="--c:${s.c}">${s.label}</span></span>${p.photo?'':`<span class="zh">${esc(p.zh)}</span>`}</div>
    <div class="cb"><h3>${esc(p.en)}</h3><div class="zh2" lang="zh-Hant">${esc(p.zh)}${p.areaZh?' · '+esc(p.areaZh):''}</div>
      <div class="meta">${metaLine(p)}</div>
      <div class="go"><a class="mini dark" href="${dirUrl(p)}" target="_blank" rel="noopener" data-stop><svg viewBox="0 0 24 24"><path d="M3 11l18-8-8 18-2-8z"/></svg>Go</a>
        <button class="mini" data-share="${p.id}" data-stop><svg viewBox="0 0 24 24"><path d="M12 15V3m0 0l-4 4m4-4l4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/></svg>Share</button></div></div></div>`;
}
function row(p){
  return `<button class="row" data-id="${p.id}" role="listitem"><span class="th ${p.photo?'':'g'}" style="${p.photo?`background-image:url('${esc(p.photo.thumb||p.photo.src)}')`:`--g:${grad(p)}`}">${p.photo?'':catOf(p)[0]}</span>
    <span class="rb"><h4>${esc(p.en)}</h4><div class="zh2" lang="zh-Hant">${esc(p.zh)}</div><div class="meta">${metaLine(p)}</div></span></button>`;
}

let current=[];
function sortList(list){
  if(state.me) return list.sort((a,b)=>dist(state.me,a)-dist(state.me,b));
  const c=map.getCenter(); return list.sort((a,b)=>dist({lat:c.lat,lng:c.lng},a)-dist({lat:c.lat,lng:c.lng},b));
}
function refresh({fit=false}={}){
  let list=visible();
  if(state.bounds) list=list.filter(p=>state.bounds.contains([p.lng,p.lat]));
  current=sortList(list);
  drawMarkers();
  const scope = state.bounds?'in this area':state.q?`for “${state.q}”`:state.chip==='all'?(state.me?'nearest first':'across Taiwan'):labelFor(state.chip);
  $('#count').textContent = `${current.length} ${current.length===1?'place':'places'}`;
  $('#scope').textContent = scope;
  $('#rail').innerHTML = current.map(card).join('') || `<div class="empty">Nothing here yet. Try another filter, or zoom out.</div>`;
  renderList();
  if(fit && current.length){
    const b=new maplibregl.LngLatBounds(); current.forEach(p=>b.extend([p.lng,p.lat]));
    if(current.length===1) map.easeTo({center:[current[0].lng,current[0].lat],zoom:16,padding:pad(),duration:600});
    else map.fitBounds(b,{padding:pad(70),maxZoom:16,duration:700});
  }
  if(state.active && !current.find(p=>p.id===state.active)) state.active=null;
  restack();
}
function labelFor(c){ if(c==='closed') return 'closed or moved'; const [k,v]=c.split(':'); return k==='src'?SRC[v].long.toLowerCase():v; }
function renderList(){ _renderList(); $('#list').insertAdjacentHTML('beforeend',`<div class="lfoot"><a class="mini wa" href="https://wa.me/?text=${encodeURIComponent('Taiwan food map 🍜\n'+base())}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M12 15V3m0 0l-4 4m4-4l4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/></svg>Share this map on WhatsApp</a><p><b>CKL Insta Export 2026 · Claude</b><br>Places come from Instagram saves, map pins, Stories and friends' picks, checked against Google Maps in Dec 2026, plus the Taipei picks from the MICHELIN Guide Taiwan 2026. Closed spots live under the Closed filter.</p></div>`); }
function _renderList(){
  const L=$('#list');
  if(!current.length){ L.innerHTML='<div class="empty">No places match.</div>'; return; }
  if(state.me||state.bounds){ L.innerHTML=current.map(row).join(''); return; }
  const by={}; current.forEach(p=>(by[p.area]=by[p.area]||[]).push(p));
  L.innerHTML=Object.entries(by).sort((a,b)=>b[1].length-a[1].length).map(([a,ps])=>`<div class="group">${esc(a)} <span style="opacity:.6">${esc(ps[0].areaZh||'')}</span></div>`+ps.map(row).join('')).join('');
}

/* ---------- selection: pin <-> card <-> map follow ---------- */
let railLock=false, railTimer;
function select(id,{from}={}){
  const p=byId[id]; if(!p) return;
  if(!current.find(x=>x.id===id)){ state.bounds=null; state.chip='all'; state.q=''; $('#q').value=''; document.querySelectorAll('#chips .chip').forEach(x=>x.classList.toggle('on',x.dataset.c==='all'));
    if(p.status){ state.chip='closed'; state.showClosed=true; document.querySelectorAll('#chips .chip').forEach(x=>x.classList.toggle('on',x.dataset.c==='closed')); }
    refresh(); }
  state.active=id; restack();
  document.querySelectorAll('.card').forEach(c=>c.classList.toggle('on',c.dataset.id===id));
  if(from!=='rail'){
    setSheet('peek');
    const c=$(`#rail .card[data-id="${id}"]`);
    if(c){ railLock=true; const r=$('#rail'), far=Math.abs(c.offsetLeft+c.offsetWidth/2-(r.scrollLeft+r.clientWidth/2))>c.offsetWidth*2.5;
      c.scrollIntoView({behavior:(from==='map'&&!far)?'smooth':'auto',inline:'center',block:'nearest'}); clearTimeout(railTimer); railTimer=setTimeout(()=>railLock=false,900); }
  }
  const z=Math.max(map.getZoom(), from==='rail'?map.getZoom():14.8);
  map.easeTo({center:[p.lng,p.lat],zoom:Math.min(z,17),padding:pad(),duration:from==='rail'?450:650});
}
$('#rail').addEventListener('scroll',()=>{
  if(railLock) return; clearTimeout(railTimer);
  railTimer=setTimeout(()=>{ const r=$('#rail'), mid=r.scrollLeft+r.clientWidth/2; let best=null,bd=1e9;
    r.querySelectorAll('.card').forEach(c=>{const d=Math.abs(c.offsetLeft+c.offsetWidth/2-mid); if(d<bd){bd=d;best=c;}});
    if(best && best.dataset.id!==state.active) select(best.dataset.id,{from:'rail'}); },120);
},{passive:true});

document.addEventListener('click',e=>{
  const sh=e.target.closest('[data-share]'); if(sh){ e.stopPropagation(); e.preventDefault(); sharePlace(byId[sh.dataset.share]); return; }
  if(e.target.closest('[data-stop]')) return;
  const c=e.target.closest('.card[data-id], .row[data-id]');
  if(c){ const id=c.dataset.id; if(c.classList.contains('row')){ setSheet('peek'); select(id,{from:'list'}); openDetail(id); }
    else if(state.active===id || c.closest('.near')) openDetail(id); else select(id,{from:'card'}); }
});

/* ---------- bottom sheet gestures ---------- */
const sheet=$('#sheet');
function setSheet(s){ sheet.dataset.state=s; document.body.classList.toggle('listmode',s==='full'); $('#toggleList').textContent = s==='full'?'Map':'List'; }
$('#toggleList').onclick=()=>setSheet(sheet.dataset.state==='full'?'peek':'full');
(function dragSheet(){
  let y0,x0,t0,axis,base,h,dragging=false;
  const peekY=()=>sheet.offsetHeight-(parseInt(getComputedStyle(document.documentElement).getPropertyValue('--peek'))||250);
  sheet.addEventListener('pointerdown',e=>{ if(innerWidth>=900) return; if(e.target.closest('a,button:not(.grab)')&&!e.target.closest('.card,.row')) return;
    y0=e.clientY;x0=e.clientX;t0=performance.now();axis=null;dragging=true;h=sheet.offsetHeight;
    base=sheet.dataset.state==='full'?0:peekY(); },{passive:true});
  window.addEventListener('pointermove',e=>{ if(!dragging) return; const dy=e.clientY-y0, dx=e.clientX-x0;
    if(!axis){ if(Math.abs(dy)<7&&Math.abs(dx)<7) return; axis=Math.abs(dy)>Math.abs(dx)?'y':'x';
      if(axis==='y'){ const L=$('#list'); if(sheet.dataset.state==='full' && e.target.closest('.list') && (L.scrollTop>0||dy<0)) {axis='n';return;} sheet.classList.add('drag'); } }
    if(axis!=='y') return; const y=Math.max(0,Math.min(h-40,base+dy)); sheet.style.transform=`translateY(${y}px)`; },{passive:true});
  window.addEventListener('pointerup',e=>{ if(!dragging) return; dragging=false; if(axis!=='y'){axis=null;return;}
    const dy=e.clientY-y0, v=dy/Math.max(1,performance.now()-t0); sheet.classList.remove('drag'); sheet.style.transform='';
    const s=sheet.dataset.state; if(s==='peek' && (dy<-60||v<-0.45)) setSheet('full'); else if(s==='full' && (dy>80||v>0.45)) setSheet('peek'); else setSheet(s);
    window.__dragged=Date.now(); });
  sheet.addEventListener('click',e=>{ if(window.__dragged && Date.now()-window.__dragged<250){ e.stopPropagation(); e.preventDefault(); } },true);
  $('.grab').addEventListener('click',()=>setSheet(sheet.dataset.state==='full'?'peek':'full'));
})();

/* ---------- detail ---------- */
const D=$('#detail');
function openDetail(id){
  const p=byId[id]; if(!p) return; state.active=id; restack();
  const s=SRC[p.src], o=openState(p);
  const near=P.filter(x=>x.id!==id && !x.status).map(x=>({x,d:dist(p,x)})).sort((a,b)=>a.d-b.d).slice(0,6);
  const hrs = p._hours ? `<table class="hours">${p._hours.map((sp,i)=>`<tr class="${i===taipeiNow().day?'today':''}"><td>${DAYN[i]}</td><td>${sp===null?'—':sp.length?sp.map(([a,b])=>hm(a)+'–'+hm(b)).join(', '):'Closed'}</td></tr>`).join('')}</table>` : '';
  const ig = p.ig ? `<a class="igbtn" href="${esc(p.ig)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></svg>Original Instagram post</a>
      <div class="igwrap" data-ig="${esc(p.ig)}"></div>` : '';
  $('#dbody').innerHTML = `
    <div class="hero ${p.photo?'':'g'}" style="${p.photo?`background-image:url('${esc(p.photo.src)}')`:`--g:${grad(p)}`}">${p.photo?'':catOf(p)[0]}
      <div class="htxt"><div class="zh" lang="zh-Hant">${esc(p.zh)}</div><div class="en">${esc(p.en)}</div></div>
      ${p.photo?`<div class="credit">${p.photo.href?`<a href="${esc(p.photo.href)}" target="_blank" rel="noopener">${esc(p.photo.credit)}</a>`:esc(p.photo.credit)}</div>`:''}</div>
    <div class="dsec"><div class="chipsline"><span class="badge" style="--c:${s.c}">${s.label}</span>${p.also?`<span class="badge" style="--c:${SRC[p.also].c}">${SRC[p.also].label}</span>`:''}
      ${p.mich?`<span class="tag michtag">${esc(michTag(p))}</span>`:''}<span class="tag">${catOf(p)[0]} ${esc(p.cat)}</span><span class="tag">${esc(p.area)}${p.areaZh?' '+esc(p.areaZh):''}</span>
      ${p.rating?`<span class="tag"><span class="star">★</span>&nbsp;${p.rating}${p.reviews?` <span style="opacity:.55;font-weight:500">&nbsp;(${esc(p.reviews)})</span>`:''}</span>`:''}${p.price?`<span class="tag">${esc(p.price)}</span>`:''}
      ${p.status?`<span class="tag closedtag">${p.status==='temp'?'Temporarily closed':'Closed'}</span>`:''}</div></div>
    <div class="actions">
      <a class="act primary" href="${dirUrl(p)}" target="_blank" rel="noopener"><span class="c"><svg viewBox="0 0 24 24"><path d="M3 11l18-8-8 18-2-8z"/></svg></span>Directions</a>
      <a class="act" href="${esc(p.gmaps||placeUrl(p))}" target="_blank" rel="noopener"><span class="c"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></span>Google Maps</a>
      <a class="act wa" href="${waUrl(p)}" target="_blank" rel="noopener"><span class="c"><svg viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1112 20a8 8 0 01-4-1z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 01-2-2l.8-1-1-2z"/></svg></span>WhatsApp</a>
      <button class="act" data-share="${p.id}"><span class="c"><svg viewBox="0 0 24 24"><path d="M12 15V3m0 0l-4 4m4-4l4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/></svg></span>Share</button>
    </div>
    <div class="facts">
      <div class="fact"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
        <div>${p.addrZh?`<div lang="zh-Hant">${esc(p.addrZh)}</div>${p.addrEn?`<div class="sub">${esc(p.addrEn)}</div>`:''}`:`<div>${esc(p.addrEn||'')}</div>`}${state.me?`<div class="sub"><b>${fmtDist(dist(state.me,p))}</b> from you ${walk(dist(state.me,p))?'· '+walk(dist(state.me,p)):''}</div>`:''}</div></div>
      <div class="fact"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        <div>${o?`<div class="${o.open?'open':'shut'}">${esc(o.text)}</div>`:''}${hrs||`<div>Hours not confirmed. <a href="${esc(p.gmaps||placeUrl(p))}" target="_blank" rel="noopener">Check today’s hours</a></div>`}
        ${p.hoursSrc?`<div class="sub" style="margin-top:4px">${esc(p.hoursSrc)}</div>`:''}</div></div>
      <div class="fact"><svg viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>
        <div><div>${esc(s.long)}${p.when?` · ${esc(p.when)}`:''}</div>${p.note?`<div class="sub">${esc(p.note)}</div>`:''}</div></div>
    </div>
    ${p.mguide?`<a class="igbtn mguide" href="${esc(p.mguide)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>MICHELIN Guide page</a>`:''}
    ${ig}
    ${near.length?`<div class="near"><h5>Nearby saves</h5><div class="rail">${near.map(({x,d})=>card(x).replace('<div class="meta">',`<div class="meta"><span><b>${fmtDist(d)}</b></span><span>·</span>`)).join('')}</div></div>`:''}`;
  if(window.__onDetail) try{ window.__onDetail(p,$('#dbody')); }catch(e){ console.error(e); }
  D.classList.add('open'); D.setAttribute('aria-hidden','false'); document.body.classList.add('detail'); $('#dbody').scrollTop=0;
  history.replaceState(null,'',`#${encodeURIComponent(id)}`);
  const iw=$('.igwrap'); if(iw){ setTimeout(()=>{ const m=p.ig.match(/instagram\.com\/(p|reel)\/([^/?#]+)/); if(m && m[2].length<20) iw.innerHTML=`<iframe loading="lazy" src="https://www.instagram.com/${m[1]}/${m[2]}/embed/" title="Instagram post" allowtransparency="true"></iframe>`; else iw.remove(); },450); }
  map.easeTo({center:[p.lng,p.lat],zoom:Math.max(map.getZoom(),15.5),padding:{top:20,bottom:innerWidth>=900?0:innerHeight*0.6,left:0,right:innerWidth>=900?440:0},duration:600});
}
function closeDetail(){ D.classList.remove('open'); D.setAttribute('aria-hidden','true'); document.body.classList.remove('detail'); history.replaceState(null,'',location.pathname+location.search);
  setTimeout(()=>{$('#dbody').innerHTML='';},420); const p=byId[state.active]; if(p) map.easeTo({center:[p.lng,p.lat],padding:pad(),duration:500}); }
$('#dclose').onclick=closeDetail;
(function dragDetail(){ let y0=null,dy=0; const g=$('.dgrab'), body=$('#dbody');
  D.addEventListener('touchstart',e=>{ if(body.scrollTop>0 && !e.target.closest('.dgrab')) return; y0=e.touches[0].clientY; dy=0; },{passive:true});
  D.addEventListener('touchmove',e=>{ if(y0===null) return; dy=e.touches[0].clientY-y0; if(dy<=0){ D.style.transform=''; return; } D.classList.add('drag'); D.style.transform=`translateY(${dy}px)`; },{passive:true});
  D.addEventListener('touchend',()=>{ if(y0===null) return; D.classList.remove('drag'); D.style.transform=''; if(dy>110) closeDetail(); y0=null; });
})();
addEventListener('keydown',e=>{ if(e.key==='Escape') closeDetail(); });

/* ---------- links + sharing ---------- */
function dirUrl(p){ return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.addrZh?p.zh+' '+p.addrZh:p.en+' '+(p.addrEn||''))}&destination_place_id=&travelmode=walking`.replace('&destination_place_id=',''); }
function placeUrl(p){ return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.addrZh?p.zh+' '+p.addrZh:p.en+' '+(p.addrEn||''))}`; }
const base = () => location.origin+location.pathname;
function shareText(p){ return `${p.zh} ${p.en!==p.zh?'· '+p.en:''}\n${p.cat} · ${p.area}${p.rating?` · ★${p.rating}`:''}\n${p.addrZh||''}\n${base()}#${p.id}`; }
function waUrl(p){ return `https://wa.me/?text=${encodeURIComponent(shareText(p))}`; }
async function sharePlace(p){
  const data={title:`${p.zh} · ${p.en}`, text:shareText(p).replace(/\n[^\n]*$/,''), url:`${base()}#${p.id}`};
  if(navigator.share){ try{ await navigator.share(data); }catch(e){} return; }
  location.href=waUrl(p);
}
$('#shareMap').onclick=async()=>{
  const data={title:'CKL Insta Export 2026 · Claude · Taiwan food map', text:'Our Taiwan food map 🍜', url:base()};
  if(navigator.share){ try{ await navigator.share(data);}catch(e){} return; }
  location.href=`https://wa.me/?text=${encodeURIComponent(data.text+'\n'+data.url)}`;
};

/* ---------- search ---------- */
let qT;
$('#q').addEventListener('input',e=>{ state.q=e.target.value.trim(); $('#qclear').hidden=!state.q; clearTimeout(qT); qT=setTimeout(()=>{state.bounds=null;$('#searchArea').hidden=true;refresh({fit:!!state.q});},160); });
$('#q').addEventListener('focus',()=>{ if(innerWidth<900) setSheet('peek'); });
$('#q').addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.target.blur(); if(current[0]) select(current[0].id,{from:'search'}); } });
$('#qclear').onclick=()=>{ $('#q').value=''; state.q=''; $('#qclear').hidden=true; refresh({fit:true}); };

/* ---------- search this area ---------- */
let userMoved=false;
map.on('dragstart',()=>userMoved=true); map.on('zoomstart',e=>{ if(e.originalEvent) userMoved=true; });
map.on('moveend',()=>{ restack(); if(userMoved){ $('#searchArea').hidden=false; userMoved=false; } });
map.on('zoom',()=>{ if(Math.abs(map.getZoom()-(map.__lz||0))>0.25){ map.__lz=map.getZoom(); restack(); } });
$('#searchArea').onclick=()=>{ const b=map.getBounds(); const ne=map.unproject([innerWidth, innerWidth>=900?0:140]), sw=map.unproject([0, innerHeight-(innerWidth>=900?0:250)]);
  state.bounds=new maplibregl.LngLatBounds(sw,ne); $('#searchArea').hidden=true; refresh(); setSheet('peek'); if(current[0]&&!current.find(p=>p.id===state.active)) { state.active=null; } };
map.on('click',()=>{ if(D.classList.contains('open')) return; state.active=null; restack(); document.querySelectorAll('.card').forEach(c=>c.classList.remove('on')); });

/* ---------- location ---------- */
let meMarker=null, watchId=null;
$('#locate').onclick=()=>{
  if(!navigator.geolocation){ toast('Location is not available on this device'); return; }
  if(state.me){ map.easeTo({center:[state.me.lng,state.me.lat],zoom:15.5,padding:pad(),duration:600}); return; }
  $('#locate').classList.add('busy');
  navigator.geolocation.getCurrentPosition(pos=>{
    $('#locate').classList.remove('busy'); $('#locate').classList.add('on');
    setMe(pos.coords); const inTW = state.me.lat>21.5&&state.me.lat<25.6&&state.me.lng>119&&state.me.lng<122.5;
    if(inTW) map.easeTo({center:[state.me.lng,state.me.lat],zoom:15,padding:pad(),duration:800});
    else toast('You’re outside Taiwan, so distances are approximate');
    refresh();
    watchId=navigator.geolocation.watchPosition(p=>{ setMe(p.coords); },()=>{}, {enableHighAccuracy:true,maximumAge:15000});
  }, err=>{ $('#locate').classList.remove('busy'); toast(err.code===1?'Location permission was declined':'Couldn’t find your location'); }, {enableHighAccuracy:true,timeout:12000,maximumAge:30000});
};
let meT=0;
function setMe(c){ state.me={lat:c.latitude,lng:c.longitude};
  if(!meMarker){ const el=document.createElement('div'); el.className='me'; meMarker=new maplibregl.Marker({element:el}).setLngLat([c.longitude,c.latitude]).addTo(map); }
  else meMarker.setLngLat([c.longitude,c.latitude]);
  if(Date.now()-meT>20000){ meT=Date.now(); const a=state.active; refresh(); if(a){state.active=a; restack();} } }

function toast(t){ const el=$('#toast'); el.textContent=t; el.classList.add('show'); clearTimeout(el._t); el._t=setTimeout(()=>el.classList.remove('show'),2600); }

/* ---------- boot ---------- */
function ready(){
  buildChips(); refresh();
  const id=decodeURIComponent(location.hash.slice(1));
  if(byId[id]){ select(id,{from:'link'}); setTimeout(()=>openDetail(id),350); }
  else { const b=new maplibregl.LngLatBounds(); P.filter(p=>p.city==='Taipei'&&!p.status&&p.lat<25.1&&p.lng>121.5).forEach(p=>b.extend([p.lng,p.lat]));
    map.fitBounds(b,{padding:pad(40),maxZoom:14.5,duration:0}); }
}
addEventListener('hashchange',()=>{ const id=decodeURIComponent(location.hash.slice(1)); if(byId[id]) { select(id,{from:'link'}); openDetail(id);} });
})();
