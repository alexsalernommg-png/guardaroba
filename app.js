
{
const E = Engine, G = Garments, $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const ago = iso => Math.round((Date.parse(today() + 'T12:00') - Date.parse(iso + 'T12:00')) / 864e5);
const TABS = { oggi: 'Oggi', armadio: 'Armadio', lavatrice: 'Lavatrice', migliora: 'Migliora' };
const ICON = {
  oggi: '<path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c-1 2-7 2-8 0Z"/>', armadio: '<path d="M4 3h16v17H4zM12 3v17M9.500 11v2M14.500 11v2M6 20v2M18 20v2"/>',
  lavatrice: '<path d="M4 3h16v18H4zM4 7.500h16M7 5.300h2"/><circle cx="12" cy="14" r="4.300"/><path d="M8 14.500c2-1.500 5 1.500 8 0"/>', migliora: '<path d="M5 8h14l1 13H4zM8.500 10V6.500a3.500 3.500 0 0 1 7 0V10"/>' };
const PATTERNS = ['tinta unita', 'melange', 'righe', 'quadri', 'fantasia'];
const WASH = { '50':'50°','70':'70°', '95': '95°', '60': '60°', '40': '40°', '30': '30°', mano: 'A mano', secco: 'Solo a secco', no: 'Non lavare' };
const SRC = { etichetta: 'letta dalla tua foto dell\'etichetta', web: 'trovata online, confrontala con l\'etichetta', manuale: 'impostata da te', stima: 'stimata dal tipo di capo: fotografa l\'etichetta per averla certa' };
const seasonTemp = () => ({ 11: 'freddo', 0: 'freddo', 1: 'freddo', 2: 'fresco', 3: 'fresco', 4: 'mite', 5: 'caldo', 6: 'caldo', 7: 'caldo', 8: 'mite', 9: 'fresco', 10: 'fresco' }[new Date().getMonth()]);

let ui = { tab: 'oggi', occ: [0, 6].includes(new Date().getDay()) ? 'casual' : 'studio', temp: seasonTemp(), n: 0, filter: 'Tutti', q: '', ask: '', sheet: null, draft: null };
let items = [], prefs = { kg: 8, dryer: false, budget: 'equilibrato', blocked: [] }, ideas = {}, ready = false, offline = false, late = false;
let assets=null, db=null;
let sheetErr = '', stale = false, gapCache = { key: '', v: [] };

// ---------- archivio ----------
const mem = {}; // usato solo se l'archivio non è raggiungibile in questa vista
const store = {
  async set(path, data) { if (db) return db.doc(path).set(data); mem[path] = data; local(); },
  async del(path) { if (db) return db.doc(path).delete(); delete mem[path]; local(); }
};
function local() { items = Object.entries(mem).filter(([p]) => p.startsWith('items/')).map(([p, d]) => ({ ...d, id: p.slice(6) })); if (mem['prefs/main']) prefs = { ...prefs, ...mem['prefs/main'] }; ideas = Object.fromEntries(Object.entries(mem).filter(([p]) => p.startsWith('ideas/')).map(([p, d]) => [p.slice(6), d])); paint(); }
const strip = ({ id, ...d }) => JSON.parse(JSON.stringify(d));
const saveItem = i => store.set('items/' + i.id, strip(i));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const savePrefs = p => { prefs = { ...prefs, ...p }; paint(); return store.set('prefs/main', JSON.parse(JSON.stringify(prefs))).catch(fail); };
async function saveMany(list) { for (const i of list) await saveItem(i); }
function fail(e) {
  const c = e && e.code;
  toast(c === 'quota_exceeded' ? 'Archivio pieno: elimina qualche capo.' : 'Non sono riuscito a salvare. Riprova tra poco.');
}
async function boot() {
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);

  use('assets').then(a => { assets = a; });
  const timer = setTimeout(() => { late = true; paint(); }, 10000);
  db = await use('db');
  if (!db) { clearTimeout(timer); late = false; offline = true; ready = true; return paint(); }
  const err = () => { clearTimeout(timer); late = true; paint(); };
  db.collection('items').onSnapshot(s => {
    items = s.docs.map(d => ({ hex: '#888888', cat: 'altro', name: 'Capo', ...d.data(), id: d.id }));
    if (!s.metadata.fromCache) { ready = true; late = false; clearTimeout(timer); } paint();
  }, err);
  db.doc('prefs/main').onSnapshot(s => { if (s.exists) { prefs = { ...prefs, ...s.data() }; paint(); } }, () => {});
  db.collection('ideas').onSnapshot(s => { ideas = Object.fromEntries(s.docs.map(d => [d.id, d.data()])); paint(); }, () => {});
}

// ---------- foto ----------
function loadImg(file) { return new Promise((ok, no) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = () => { URL.revokeObjectURL(u); no({ code: 'image_rejected' }); }; im.src = u; }); }
function jpeg(im, max, box) {
  const W = im.naturalWidth, H = im.naturalHeight, b = box || [0, 0, 1, 1], sx = b[0] * W, sy = b[1] * H, sw = b[2] * W, sh = b[3] * H, k = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no({ code: 'image_rejected' }), 'image/jpeg', .84));
}
const upload = async b => assets ? (await assets.upload(b)).id : '';
let pending = null, remaining = [], saving = false;
function clearPhoto() {
  if (pending) URL.revokeObjectURL(pending.url);
  pending = null;
}
function sampleColor(im,x=.5,y=.5,size=.36) {
  const c=document.createElement('canvas'), ctx=c.getContext('2d');
  c.width=c.height=41;
  const left=Math.max(0,Math.min(1-size,x-size/2)), top=Math.max(0,Math.min(1-size,y-size/2));
  ctx.drawImage(im,left*im.naturalWidth,top*im.naturalHeight,size*im.naturalWidth,size*im.naturalHeight,0,0,41,41);
  const a=ctx.getImageData(0,0,41,41).data;
  return '#'+[0,1,2].map(k=>Array.from({length:1681},(_,i)=>a[4*i+k]).sort((a,b)=>a-b)[840].toString(16).padStart(2,'0')).join('');
}
function shade(hex) {
  const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  const m=Math.max(r,g,b), n=Math.min(r,g,b), delta=m-n;
  if(m<34) return 'nero';
  if(delta<17) return m>226?'bianco':m<90?'antracite':m>168?'grigio chiaro':'grigio';
  const h=(360+60*(m===r?(g-b)/delta:m===g?2+(b-r)/delta:4+(r-g)/delta))%360;
  if(h<15||h>=340) return n>135?'rosa':m<145?'bordeaux':'rosso';
  if(h<50) return m<160?'marrone':n>110?'beige':'arancione';
  if(h<70) return m<155?'oliva':'giallo';
  if(h<165) return 'verde';
  if(h<190) return 'ottanio';
  if(h<255) return m<110?'blu navy':m>168?'azzurro':'blu';
  return h<300?'viola':'rosa';
}
function estimate(d) {
  d.material=({polo:'cotone piqué',jeans:'denim di cotone',chino:'cotone twill',maglia:'lana',dolcevita:'lana',cardigan:'lana',pantaloni:'lana',giacca:'lana',cappotto:'lana',cravatta:'seta',cintura:'pelle',giubbotto:'poliestere',trench:'cotone misto',camice:'cotone misto',divisa:'cotone misto',altro:''})[d.cat] ??
    (E.cat(d).g==='Sport'?'poliestere':E.cat(d).slot==='shoes'?'pelle o tessuto':'cotone');
  d.materialEstimate=true;
}
async function nextPhoto() {
  while(remaining.length) {
    try {
      const blob=await jpeg(await loadImg(remaining.shift()),900), hex=sampleColor(await loadImg(blob));
      pending={blob,url:URL.createObjectURL(blob)};
      open('item',{draft:{...fromCap({name:'',cat:'altro',hex,colore:shade(hex),pattern:'tinta unita'}),check:true}});
      $('dlg').scrollTop=0;
      return;
    } catch { clearPhoto(); toast('Foto non leggibile. Prova con un JPEG.'); }
  }
}
function addPhotos(files) {
  if(!db||!assets) return toast('Archivio non disponibile. Riapri l’app.');
  remaining=files; ui.filter='Tutti'; ui.q=''; nextPhoto();
}
function photoPanel(d,fresh) {
  const url=pending?.url || photoURL(d.img);
  const domain=new Map(Object.entries({"levi's":"levi.com",uniqlo:"uniqlo.com","uniqlo u":"uniqlo.com",zara:"zara.com",lacoste:"lacoste.com","luca faloni":"lucafaloni.com",columbia:"columbiasportswear.it","jack & jones":"jackjones.com",velasca:"velasca.com"})).get((d.brand||'').trim().toLowerCase());
  const query=[domain?'site:'+domain:'',d.brand,d.code,E.cat(d).l,d.colore,'uomo'].filter(Boolean).join(' ');
  return (url ? `<img id="samplePhoto" src="${esc(url)}" alt="Foto del capo">
    <p class="sm mut" style="text-align:center">Tocca il tessuto per correggere il colore</p>` : G.svg(d,'hero')) +
    (fresh ? '' : `<div class="row"><button class="b g" data-a="rephoto">${url?'Cambia copertina':'Aggiungi foto'}</button>
    ${d.originalImg||pending&&d.img?'<button class="b t" data-a="original">Ripristina originale</button>':''}</div>
    <details><summary>Foto del marchio</summary><p class="sm">Cerca il modello esatto, salva la foto sul telefono e sceglila come copertina. La ricerca invia a Google solo queste parole.</p>
    <a target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}">Cerca immagini · ${esc(query)}</a></details>`);
}
function types(d) {
  const c=E.care(d);
  return `<p class="note" role="status">${d.cat==='altro'&&!d.materialEstimate?'Scegli il tipo di capo':esc(E.cat(d).l)+' · '+esc(d.material||'materiale da verificare')+(d.materialEstimate?' (stima)':'')+' · '+esc(WASH[c.wash])+(!d.labelCare?.wash&&c.src==='stima'?' (stima)':'')}</p>
    <div class="pick types">${Object.entries(E.C).map(([cat,v])=>`<button data-a="choose" data-v="${cat}" aria-pressed="${d.cat===cat&&!!d.materialEstimate}">${G.svg({cat,hex:d.hex,pattern:'tinta unita'})}${esc(v.l)}</button>`).join('')}</div>`;
}
document.addEventListener('click',e=>{
  const im=e.target;
  if(im.id!=='samplePhoto'||!im.naturalWidth)return;
  const rect=im.getBoundingClientRect(), d=ui.draft;
  d.hex=sampleColor(im,(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height,.025);
  d.colore=shade(d.hex); sheet();
});






































































































// ---------- pezzi di pagina ----------
const pic = (i, cls) => i.img ? `<img class="${cls || ''}" src="${esc(photoURL(i.img))}" alt="" loading="lazy" data-fb="${esc(i.id)}">` : G.svg(i, cls);
const chips = (act, opts, cur) => `<div class="chips">${opts.map(([v, l]) => `<button data-a="${act}" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
const pieces = x => `<ul class="pieces">${E.parts(x).map(i => `<li><button data-a="open" data-v="${esc(i.id)}">${pic(i, 'th')}<span><b>${esc(i.name)}</b><br><span class="mut sm">${esc([E.cat(i).l, i.brand].filter(Boolean).join(', '))}</span></span></button></li>`).join('')}</ul>`;
const demo = () => E.CAP.map(c => ({ ...c, status: 'clean', last: '', demo: true })).concat([
  { id: 'd1', cat: 'tshirtsport', name: 'Maglia tecnica', colore: 'blu', hex: '#2c4a86', status: 'clean' }, { id: 'd2', cat: 'tuta', name: 'Pantaloni sportivi', colore: 'nero', hex: '#23262b', status: 'clean' }, { id: 'd3', cat: 'running', name: 'Scarpe da corsa', colore: 'grigio', hex: '#c9ccd1', status: 'clean' }, { id: 'd4', cat: 'shortsport', name: 'Short sportivi', colore: 'nero', hex: '#23262b', status: 'clean' }]);
let shown = null;
const V = {
  oggi() {
    const empty = !items.length, src = empty ? demo() : items, list = E.looks(src, { occ: ui.occ, temp: ui.temp, today: today(), history:empty?[]:prefs.history||[], blocked: prefs.blocked || [] });
    const x = list.length ? list[ui.n % list.length] : null, ex = x && E.explain(x, ui.occ); shown = x;
    const miss = x ? [] : E.missing(src, ui.occ, ui.temp), dirty = items.filter(i => i.status === 'dirty').length;
    return `<div class="field"><div class="w today"><h1>Cosa metto oggi</h1>
      ${chips('occ', Object.entries(E.OCC).map(([k, o]) => [k, o.l]), ui.occ)}<div>${chips('temp', Object.entries(E.TEMP).map(([k, t]) => [k, t[0]]), ui.temp)}<p class="sm" style="margin-top:4px">${E.TEMP[ui.temp][1]}</p></div>
      ${x ? G.board(x) : `<p class="miss" style="padding:30px 0;font-size:19px;font-weight:700">${miss.length?'Ti manca '+esc(miss.join(', '))+'.':E.looks(src,{occ:ui.occ,temp:ui.temp,today:today(),blocked:prefs.blocked||[]}).length?'Hai esaurito le combinazioni di questa settimana. Riprova lunedì.':'Non trovo una combinazione adatta con i capi disponibili.'}${dirty ? ' Alcuni capi sono da lavare.' : ''}</p>`}
      </div></div>
      <div class="w">${state()}
      ${empty && ready ? `<section><h2>Qui sopra c'è un esempio. Ora tocca ai tuoi capi.</h2><p class="mut" style="margin:8px 0 16px">Stendi i vestiti sul letto e fotografali: una foto per capo. Poi scegli tipo e colore.</p><div class="row"><button class="b" data-a="add">Fotografa i capi</button><button class="b g" data-a="quick">Spunta quello che hai già</button></div></section>` : ''}
      ${x ? `<section class="look"><h2>${esc(ex.scheme)}</h2><p>${esc(ex.why)}</p>${pieces(x)}
        <div class="row">${empty ? '' : '<button class="b" data-a="wear">Lo indosso</button>'}<button class="b g" data-a="next">Altro look</button>${empty ? '' : '<button class="b t" data-a="block">Non mi piace</button>'}</div></section>` : `<section><button class="b" data-a="go" data-v="${dirty ? 'lavatrice' : 'migliora'}">${dirty ? 'Vai alla lavatrice' : 'Vedi cosa aggiungere'}</button></section>`}


      ${empty?'':learning(x)}
      <details style="margin-bottom:26px"><summary class="sm mut" style="min-height:44px;padding:10px 0;cursor:pointer">Perché in ambulatorio propongo camicia e camice</summary><p class="sm">In uno studio su 958 pazienti italiani, per il medico di base l'abbinamento più scelto è stato abito curato con camice (31,6%). Camice con abiti casual 17,6%, camice con divisa 13,5%. È una preferenza dichiarata, non una prova che cambi la qualità delle cure. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9535197" target="_blank" rel="noopener">BMJ Open 2022</a></p></details></div>`;
  },
  armadio() {
    const cnt = {}; for (const i of items) cnt[E.cat(i).g] = (cnt[E.cat(i).g] || 0) + 1;
    const q = ui.q.toLowerCase(), list = items.filter(i => (ui.filter === 'Tutti' || (ui.filter === 'Da controllare' ? i.check : E.cat(i).g === ui.filter)) && (!q || [i.name, i.brand, i.colore, i.material, E.cat(i).l].join(' ').toLowerCase().includes(q))).sort((a, b) => !!b.check - !!a.check || E.GROUPS.indexOf(E.cat(a).g) - E.GROUPS.indexOf(E.cat(b).g) || a.cat.localeCompare(b.cat));
    const chk = items.filter(i => i.check).length, f = [['Tutti', `Tutti ${items.length}`], ...(chk ? [['Da controllare', `Da controllare ${chk}`]] : []), ...E.GROUPS.filter(g => cnt[g]).map(g => [g, `${g} ${cnt[g]}`])];
    if (!f.some(([v]) => v === ui.filter)) { ui.filter = 'Tutti'; }
    return `<div class="field"><div class="w"><h1>Il tuo armadio</h1><div class="row" style="margin-top:16px"><button class="b k" data-a="add">Fotografa i capi</button><button class="b g" data-a="quick">Aggiungi senza foto</button></div><div class="row" style="margin-top:6px"><button class="b t" style="color:inherit" data-a="backup">Salva una copia</button><button class="b t" style="color:inherit" data-a="restore">Carica una copia</button></div></div></div>
      <div class="w">${state()}<section>${items.length ? `<label class="vh" for="q">Cerca</label><input id="q" type="search" placeholder="Cerca per nome, marca o colore" value="${esc(ui.q)}" style="margin-bottom:12px">${chips('filter', f, ui.filter)}
        <div class="grid">${list.map(i => `<button class="it" data-a="open" data-v="${esc(i.id)}"><span class="pic">${pic(i)}${i.status === 'dirty' ? '<span class="tag">Da lavare</span>' : i.check ? '<span class="tag c">Controlla</span>' : ''}</span><b>${esc(i.name)}</b><small>${esc(i.brand || i.colore || '')}</small></button>`).join('')}</div>${list.length ? '' : '<p class="mut">Nessun capo con questi filtri.</p>'}`
      : `<h2>Parti da dieci capi, non da tutto</h2><p class="mut" style="margin-top:8px">Quelli che usi ogni settimana bastano per avere look sensati già domani mattina. Luce naturale, capo steso, sfondo semplice: il colore viene più fedele.</p>`}</section></div>`;
  },
  lavatrice() {
    const dirty = items.filter(i => i.status === 'dirty'), loads = E.plan(dirty, prefs), wash = loads.filter(l => !l.out), full = wash.filter(l => l.fill >= .6).length;
    const head = !dirty.length ? 'Cesta vuota' : full ? (full === 1 ? 'Una lavatrice da fare' : `${full} lavatrici da fare`) : wash.length ? 'Puoi ancora aspettare' : 'Niente per la lavatrice';
    return `<div class="field"><div class="w"><h1>${head}</h1><p style="margin:8px 0 16px;max-width:60ch">${!dirty.length ? 'Quando premi "Lo indosso" conto gli usi. Ogni capo finisce qui quando è ora di lavarlo: la camicia dopo una volta, i jeans dopo sei.' : full ? 'Parti dal carico più pieno.' : wash.length ? 'Nessun carico arriva al 60%. Se ti serve un capo subito, unisci solo capi della stessa sezione.' : 'I capi in cesta vanno in tintoria o puliti a mano.'}</p><button class="b k" data-a="basket">Metti capi in cesta</button></div></div>
      <div class="w">${state()}<section class="loads">${loads.map((l, n) => `<article class="load"><div class="hd"><h2>${esc(l.title)}</h2>${l.out ? '' : `<span class="deg">${l.temp}°</span>`}</div>
        ${l.out ? '' : `<div class="bar ${l.fill >= .6 ? 'ok' : ''}" role="img" aria-label="Pieno al ${Math.round(l.fill * 100)}%"><i style="width:${Math.max(4, l.fill * 100)}%"></i></div><p class="sm mut">Circa ${l.w.toFixed(1).replace('.', ',')} kg su ${l.max.toFixed(1).replace('.', ',')} per questo programma</p>
        <dl><dt>Programma</dt><dd>${esc(l.prog)}</dd><dt>Centrifuga</dt><dd>fino a ${l.rpm} giri</dd><dt>Detersivo</dt><dd>${esc(l.det)}</dd><dt>Asciugatura</dt><dd>${esc(l.dry)}</dd><dt>Stiro consentito</dt><dd>${l.iron || 'niente'}</dd></dl>`}
        <div class="minis">${l.items.map(i => `<button data-a="open" data-v="${esc(i.id)}" aria-label="${esc(i.name)}">${pic(i, 'th')}</button>`).join('')}</div>
        <ul class="tips">${l.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${l.guess ? `<p class="sm mut" style="margin-bottom:12px">${l.guess === 1 ? 'Per un capo la cura è almeno in parte stimata' : `Per ${l.guess} capi la cura è almeno in parte stimata`}: vale sempre l'etichetta.</p>` : ''}
        <button class="b ${l.fill >= .6 ? '' : 'g'}" data-a="washed" data-v="${n}">${l.out ? 'Fatto, sono puliti' : 'Lavato, rimetti in armadio'}</button></article>`).join('')}</section>
      <section style="border-top:1px solid var(--rule)"><h2>La tua lavatrice</h2><div class="two"><label class="f"><span>Capacità</span><select id="kg" data-c="kg">${[5, 6, 7, 8, 9, 10, 11, 12].map(k => `<option value="${k}" ${k === prefs.kg ? 'selected' : ''}>${k} kg</option>`).join('')}</select></label><label class="f"><span>Asciugatrice</span><select id="dryer" data-c="dryer"><option value="">Non ce l'ho</option><option value="1" ${prefs.dryer ? 'selected' : ''}>Ce l'ho</option></select></label></div>
      <p class="sm mut" style="margin-top:16px">Per le divise usa 60° solo se consentiti dall’etichetta perché una revisione sulle divise riutilizzabili lavate in casa indica almeno 15 minuti a 60-69°, carico separato e asciugatura completa. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10244870/" target="_blank" rel="noopener">Leggi la revisione</a></p></section></div>`;
  },
  migliora() {
    const key = items.map(i => i.id + i.cat + i.hex + i.pattern + i.peso).join() + today(); if (gapCache.key !== key) gapCache = { key, v: E.gaps(items, today()) };
    const gs = gapCache.v, own = E.CAP.length - gs.length, old = items.filter(i => i.created && ago(i.created) > 120 && (!i.last || ago(i.last) > 120) && E.cat(i).slot && !['tie', 'med'].includes(E.cat(i).slot));

    return `<div class="field"><div class="w"><h1>Compra meno, abbina di più</h1><p style="margin-top:10px;max-width:60ch">La mia base per te sono ${E.CAP.length} capi che stanno tutti insieme: blu, grigio, bianco, marrone e un accento bordeaux. Ne copri ${own}.</p><div class="bar" style="background:color-mix(in srgb,var(--fink) 18%,transparent)" role="img" aria-label="${own} capi su ${E.CAP.length}"><i style="width:${own / E.CAP.length * 100}%;background:var(--fink)"></i></div></div></div>
      <div class="w">${state()}<section><h2>${gs.length ? 'Prossimi acquisti, in ordine di utilità' : 'La base è completa'}</h2><label class="f" style="max-width:320px"><span>Budget per la ricerca</span><select id="budget" data-c="budget">${['essenziale', 'equilibrato', 'investimento'].map(b => `<option ${b === prefs.budget ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
      <div style="margin-top:20px">${gs.slice(0, ui.all ? 99 : 6).map(c => { const r = ideas[c.id]; return `<article class="gap">${G.svg(c)}<div><h3>${esc(c.name)}</h3><p>${esc(c.why)}</p>${c.unlock ? `<p style="font-weight:700;margin-top:4px">${c.unlock === 1 ? 'Sblocca un nuovo look' : `Sblocca ${c.unlock} nuovi look`} con quello che hai</p>` : ''}<p class="sm mut" style="margin-top:4px">Come riconoscerlo buono: ${esc(c.q)}</p>
        <div class="row" style="margin-top:12px"><button class="b g" data-a="have" data-v="${c.id}">Ce l'ho già</button></div>

        ${r && r.list ? `<div style="margin-top:14px">${r.list.map(p => `<div class="prod"><h3>${esc(p.marca)} ${esc(p.nome)}</h3><p class="sm">${esc([p.prezzo, p.materiale, p.mii === 'dichiarato' ? 'Made in Italy dichiarato' : p.mii === 'no' ? 'Non prodotto in Italia' : 'Origine non dichiarata'].filter(Boolean).join(' · '))}</p><p>${esc(p.perche)}</p>${p.limite ? `<p class="mut">Limite: ${esc(p.limite)}</p>` : ''}${/^https:\/\//.test(p.url) ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Vai al prodotto</a>` : ''}</div>`).join('')}<p class="sm mut">Ricerca del ${esc(r.day.split('-').reverse().join('/'))}. Prezzi e origine vanno verificati sul sito.</p></div>` : ''}</div></article>`; }).join('')}</div>
      ${gs.length > 6 ? `<button class="b t" data-a="all">${ui.all ? 'Mostra solo i primi sei' : `Mostra tutti e ${gs.length}`}</button>` : ''}</section>
      ${old.length ? `<section><h2>Fermi da quattro mesi</h2><p class="mut" style="margin-top:6px">Se non è una questione di stagione, valuta se tenerli.</p><div class="grid">${old.slice(0, 12).map(i => `<button class="it" data-a="open" data-v="${esc(i.id)}"><span class="pic">${pic(i)}</span><b>${esc(i.name)}</b></button>`).join('')}</div></section>` : ''}</div>`;
  }
};
const state = () => offline ? '<p class="note">Qui il browser non permette di salvare. Esci dalla navigazione privata e riapri la pagina.</p>' : late ? '<p class="note">L\'archivio non risponde. Quello che vedi potrebbe non essere aggiornato.</p>' : !ready ? '<p class="note">Apro il tuo armadio…</p>' : '';

function paint() {
  const a = document.activeElement;
  if (a && $('main').contains(a) && a.matches('input,textarea') && a.id !== 'q') { stale = true; return nav(); }
  const same = $('main').dataset.t === ui.tab; $('main').dataset.t = ui.tab;
  const keep = a && a.id === 'q' ? [a.selectionStart, a.selectionEnd] : null, sc = [...document.querySelectorAll('.chips')].map(c => c.scrollLeft);
  $('main').innerHTML = V[ui.tab](); stale = false; nav();
  document.querySelectorAll('.chips').forEach((c, i) => { c.scrollLeft = same && sc[i] || 0; });
  if (keep) { const q = $('q'); if (q) { q.focus(); q.setSelectionRange(...keep); } }
}
function nav() { const d = items.filter(i => i.status === 'dirty').length; $('nav').innerHTML = Object.entries(TABS).map(([k, l]) => `<a href="#${k}" ${k === ui.tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${l}${k === 'lavatrice' && d ? `<em>${d}</em>` : ''}</a>`).join(''); }

// ---------- schede ----------
let labelPhoto=null, reading=false;
function releaseLabel(){
  if(labelPhoto) URL.revokeObjectURL(labelPhoto.url);
  labelPhoto=null;
}
const groups={
 wash:['Lavaggio', {...WASH,50:'50°',70:'70°',mano:'A mano',no:'Non lavare in acqua'}],
 bleach:['Candeggio',{no:'Vietato',ossigeno:'Solo ossigeno',si:'Consentito'}],
 tumble:['Asciugatrice',{no:'Vietata',bassa:'Bassa',si:'Normale'}],
 natural:['Asciugatura naturale',{line:'Appeso',drip:'Appeso, gocciolante',flat:'In piano',wet:'In piano, gocciolante'}],
 iron:['Stiro',{0:'Non stirare',1:'Basso',2:'Medio',3:'Alto'}],
 dry:['Pulizia a secco',{no:'Vietata',P:'P',P1:'P delicato',F:'F',F1:'F delicato'}],
 wet:['Pulizia professionale ad acqua',{no:'Vietata',W:'W',W1:'W delicato',W2:'W molto delicato'}]
};
delete groups.wash[1].secco;
function mark(k,v){
 const cross='<path d="M4 4L40 37M40 4L4 37"/>', circle='<circle cx="22" cy="20" r="15"/>', square='<rect x="5" y="3" width="34" height="34"/>',
 dots=(n,y)=>Array.from({length:n},(_,i)=>`<circle cx="${22+(i-(n-1)/2)*7}" cy="${y}" r="2" fill="currentColor" stroke="none"/>`).join(''),
 word=t=>`<text x="22" y="26" text-anchor="middle" fill="currentColor" stroke="none" font-size="15" font-weight="700">${esc(t)}</text>`,
 [code,bars]=v.split('-');
 let shape='';
 if(k==='wash')shape='<path d="M3 7l6 24h26l6-24M5 13q4-3 8 0t9 0t9 0t8 0"/>'+
 (code==='mano'?'<path fill="var(--card)" d="M26 3l-5 12-6 2-3 5 5-2-2 7 11-2 7-20"/>':code==='no'||code==='secco'?cross:word(code));
 else if(k==='bleach')shape='<path d="M22 4L3 36h38Z"/>'+(v==='ossigeno'?'<path d="M13 36L27 12M23 36L32 21"/>':'');
 else if(k==='iron')shape='<path d="M4 33Q8 17 20 17H35L39 33ZM12 7H33L35 17"/>'+(v==='0'?cross:dots(+v,26));
 else if(k==='natural')shape=square+'<path d="'+({line:'M22 3V37',drip:'M18 3V37M26 3V37',flat:'M5 20H39',wet:'M5 16H39M5 24H39'})[code]+'"/>'+(bars==='s'?'<path d="M5 16L18 3"/>':'');
 else if(k==='tumble')shape=square+circle+dots(v==='si'?2:v==='bassa'?1:0,20);
 else shape=circle+(v==='no'&&k==='dry'?'':word(k==='wet'?'W':v[0]));
 const n=k==='wash'?+bars:['dry','wet'].includes(k)?+v[1]:0;
 return `<svg aria-hidden="true" viewBox="0 0 44 45" stroke="currentColor" fill="none" stroke-width="2" stroke-linejoin="round">${shape}${v==='no'&&k!=='wash'?cross:''}${n?'<path d="M8 38H36"/>':''}${n===2?'<path d="M8 42H36"/>':''}</svg>`;
}
function options(k){
 const out=[];
 for(const [v,title] of Object.entries(groups[k][1])){
   out.push([v,title]);
   if(k==='wash'&&['30','40','50','60'].includes(v))out.push([v+'-1',title+' delicato']);
   if(k==='wash'&&['30','40'].includes(v))out.push([v+'-2',title+' molto delicato']);
   if(k==='natural')out.push([v+'-s',title+' all’ombra']);
 }
 return out;
}
function careRows(d){
 const c=E.care(d);
 return Object.entries(groups).map(([k,[name]])=>{
   const v=String(c[k]??'')+(k==='wash'&&+c.wash&&c.gentle?'-'+c.gentle:'');
   const own=d.labelCare?.[k]!=null, opts=options(k);
   const desc=opts.find(o=>o[0]===v)?.[1] || (v==='secco'?'Solo a secco':'Da indicare');
   const source=own?'Etichetta':!v?'':d.care?.[k]!=null&&d.care.src!=='stima'?'Già inserito':'Stima';
   return `<details data-group="${k}"><summary>${v?mark(k,v):'<span>＋</span>'}<span>${name}<small>${source?source+' · ':''}${desc}</small></span><b>⌄</b></summary>
   <div class="pick types">${opts.map(([id,text])=>`<button data-a="symbol" data-v="${k}:${id}" aria-pressed="${own&&id===v}">${mark(k,id)}${text}</button>`).join('')}</div>
   ${own?`<button class="b t" data-a="symbol" data-v="${k}:">Annulla conferma</button>`:''}</details>`;
 }).join('');
}
function labelPanel(d){
 const url=labelPhoto?.url||photoURL(d.labelImg);
 return `<section id="labelPanel"><h2>Etichetta di lavaggio</h2>
 <p class="sm mut">Tocca una riga e scegli il simbolo che leggi. La foto è un promemoria. Le stime restano tali finché non confermi.</p>
 ${url?`<img alt="Etichetta del capo" src="${esc(url)}">`:''}
 <div class="row"><button class="b g" data-a="label">${url?'Cambia foto':'Fotografa l’etichetta'}</button>${url?'<button class="b t" data-a="unlabel">Rimuovi foto</button>':''}</div>
 <p id="labelMsg" role="status"></p><div id="careRows">${careRows(d)}</div></section>`;
}
function symbol(key){
 const [k,v]=key.split(':'), d=ui.draft, o=d.labelCare={...d.labelCare};
 if(v)o[k]=k==='iron'?+v:v;else delete o[k];
 if(k==='wash'){
   if(v){o.wash=v.split('-')[0];o.gentle=+(v.split('-')[1]||0);}
   else delete o.gentle;
 }
 if(!Object.keys(o).length)delete d.labelCare;
 const top=$('careRows').querySelector('[data-group="'+k+'"]').getBoundingClientRect().top;
 if(pending&&$('body').querySelector('.types')&&!items.some(i=>i.id===d.id)){sheet();return;}
 $('careRows').innerHTML=careRows(d);
 $('dlg').scrollTop+=$('careRows').querySelector('[data-group="'+k+'"]').getBoundingClientRect().top-top;
}
async function readPhoto(file){
 const d=ui.draft;
 reading=true;
 $('labelMsg').textContent='Preparo la foto…';
 try{
   const blob=await jpeg(await loadImg(file),1800);
   if(ui.draft!==d)return;
   releaseLabel();labelPhoto={blob,url:URL.createObjectURL(blob)};
   $('labelPanel').outerHTML=labelPanel(d);
 }catch{if(ui.draft===d)$('labelMsg').textContent='Foto non leggibile. Riprova con un JPEG.';}
 finally{reading=false;}
}
const sel = (k, l, opts, v) => `<label class="f"><span>${l}</span><select id="d-${k}" data-d="${k}">${opts.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
const txt = (k, l, v, ph = '') => `<label class="f"><span>${l}</span><input id="d-${k}" data-d="${k}" value="${esc(v)}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
function sheet() {
  const D = $('dlg'), y = D.scrollTop;
  if (!ui.sheet) { if (D.open) D.close(); return; }
  if (ui.sheet === 'item') {
    const d = ui.draft, c = E.care(d), isNew = !items.some(i => i.id === d.id);
    $('body').innerHTML = `<div class="sheet"><div class="top"><button class="b t" data-a="close">Annulla</button><button class="b" data-a="save" ${saving||isNew&&pending&&!d.materialEstimate&&!d.material?"disabled":""}>Salva</button></div>
      ${photoPanel(d,isNew&&pending)}
      <div class="f"><span>Colore del capo</span><div class="row" style="flex-wrap:nowrap"><input type="color" id="d-hex" data-d="hex" value="${esc(d.hex)}" aria-label="Colore reale"><input id="d-colore" data-d="colore" value="${esc(d.colore)}" placeholder="blu navy" aria-label="Nome del colore"></div><small class="mut" style="font-size:14px">Confrontalo alla luce naturale: gli abbinamenti partono da qui.</small></div>
      ${isNew&&pending?types(d):''}
      ${sheetErr ? `<p class="err" role="alert">${esc(sheetErr)}</p>` : ''}

      ${d.web && /^https:\/\//.test(d.web.url) ? `<p class="note">${d.web.match === 'esatto' ? 'Trovato' : 'Prodotto simile, non identico'}: <a href="${esc(d.web.url)}" target="_blank" rel="noopener noreferrer">${esc(d.web.name || 'scheda prodotto')}</a>${d.web.note ? `<br><span class="sm">${esc(d.web.note)}</span>` : ''}</p>` : ''}
      ${txt('name', 'Nome', d.name)}<div class="two">${sel('cat', 'Tipo', Object.entries(E.C).map(([k, v]) => [k, v.l]), d.cat)}${sel('pattern', 'Fantasia', PATTERNS.map(p => [p, p]), d.pattern)}</div>

      <div class="two">${txt('brand', 'Marca', d.brand)}${txt('code', 'Codice modello', d.code)}</div>${txt('material', d.materialEstimate?'Materiale (stima)':'Materiale', d.material, '100% cotone')}
      <div class="two">${sel('peso', 'Peso', [['leggero', 'leggero'], ['medio', 'medio'], ['pesante', 'pesante']], d.peso || 'medio')}${sel('formal', 'Formalità', [['', 'come il tipo'], [1, 'sport'], [2, 'casual'], [3, 'curato'], [4, 'elegante'], [5, 'formale']], d.formal || '')}</div>
      ${labelPanel(d)}
      <label class="chk"><input type="checkbox" data-d="check" ${d.check?'checked':''}> Da controllare</label>
      <div style="margin-top:16px"><label class="chk"><input type="checkbox" id="d-dirty" data-d="dirty" ${d.status === 'dirty' ? 'checked' : ''}> È da lavare</label><label class="chk"><input type="checkbox" id="d-isNew" data-d="isNew" ${d.isNew ? 'checked' : ''}> Nuovo, mai lavato</label><label class="chk"><input type="checkbox" id="d-fav" data-d="fav" ${d.fav ? 'checked' : ''}> Tra i preferiti</label></div>
      ${isNew ? '' : `<p class="sm mut" style="margin:10px 0">Indossato ${d.total || 0} volte, lavato ${d.washes || 0}. ${d.last ? 'Ultima volta il ' + esc(d.last.split('-').reverse().join('/')) + '.' : ''}</p><button class="b d" data-a="del">${ui.sure ? 'Tocca ancora per eliminare' : 'Elimina capo'}</button>`}</div>`;
  } else if (ui.sheet === 'quick') {
    const have = new Set(ui.sel || []);
    $('body').innerHTML = `<div class="sheet"><div class="top"><button class="b t" data-a="close">Annulla</button><button class="b" data-a="savequick" ${have.size ? '' : 'disabled'}>Aggiungi ${have.size || ''}</button></div><h2>Cosa hai già?</h2><p class="mut" style="margin-top:6px">Tocca i capi simili ai tuoi. Colore e foto si correggono dopo.</p>
      <div class="pick">${[...E.CAP, ...EXTRA].map(c => `<button data-a="tick" data-v="${c.id}" aria-pressed="${have.has(c.id)}">${G.svg(c)}${esc(c.name)}</button>`).join('')}</div><button class="b g" data-a="blank">Inserisci un capo diverso</button></div>`;
  } else if (ui.sheet === 'basket') {
    const s = new Set(ui.sel || []), l = items.filter(i => i.status !== 'dirty' && E.cat(i).kg);
    $('body').innerHTML = `<div class="sheet"><div class="top"><button class="b t" data-a="close">Annulla</button><button class="b" data-a="savebasket" ${s.size ? '' : 'disabled'}>In cesta ${s.size || ''}</button></div><h2>Cosa va lavato?</h2>${l.length ? `<div class="pick">${l.sort((a, b) => (b.wears || 0) - (a.wears || 0)).map(i => `<button data-a="tick" data-v="${esc(i.id)}" aria-pressed="${s.has(i.id)}">${G.svg(i)}${esc(i.name)}</button>`).join('')}</div>` : '<p class="mut" style="margin-top:8px">Nessun capo pulito in armadio.</p>'}</div>`;
  }
  if (!D.open) D.showModal(); D.scrollTop = y;
}
const EXTRA = [['camice', 'Camice', 'bianco', '#fbfbfa'], ['divisa', 'Divisa sanitaria', 'blu', '#3c6aa5'], ['tshirtsport', 'Maglia tecnica', 'blu', '#2c4a86'], ['tuta', 'Pantaloni sportivi', 'nero', '#23262b'], ['shortsport', 'Short sportivi', 'nero', '#23262b'], ['running', 'Scarpe da corsa', 'grigio', '#c9ccd1'], ['giubbotto', 'Piumino blu', 'blu navy', '#26334f'], ['tshirt', 'T-shirt nera', 'nero', '#1d1d1f'], ['short', 'Bermuda beige', 'beige', '#cbb796'], ['stringate', 'Scarpe nere', 'nero', '#1c1b1b'], ['cintura', 'Cintura nera', 'nero', '#1c1b1b']].map(([cat, name, colore, hex], n) => ({ id: 'ex' + n, cat, name, colore, hex, pattern: 'tinta unita' }));
const fromCap = c => ({ id: newId(), name: c.name, cat: c.cat, colore: c.colore, hex: c.hex, pattern: c.pattern, material: '', brand: '', peso: 'medio', img: '', status: 'clean', wears: 0, washes: 0, last: '', created: today() });
function open(kind, extra = {}) { sheetErr = ''; ui = { ...ui, sheet: kind, sel: [], sure: false, ...extra }; sheet(); $('dlg').scrollTop = 0; }
const close = () => { if(saving)return; releaseLabel(); clearPhoto(); remaining=[]; ui.sheet = null; ui.draft = null; sheet(); };

let tt; function toast(t, undo) { clearTimeout(tt); const T = $('toast'); T.textContent = t; if (undo) { const b = document.createElement('button'); b.textContent = 'Annulla'; b.onclick = () => { T.hidden = true; undo(); }; T.append(b); } T.hidden = false; tt = setTimeout(() => { T.hidden = true; }, 8000); }
const revert = before => () => saveMany(before).catch(fail);
let recording=false;
async function recordLook(history,clothes,notice,undo){
  if(recording)return;
  recording=true;
  try{
    await db.record([['prefs/main',{...prefs,history}],...clothes.map(i=>['items/'+i.id,strip(i)])]);
    ui.n=0;paint();toast(notice,undo);
  }catch(e){fail(e);}finally{recording=false;}
}
function feedback(x,liked){
  if(!x||!items.length||recording)return;
  const old=prefs.history||[], day=today(), next=E.learn(old,x,ui.occ,day,liked);
  const before=liked?E.parts(x).filter(i=>items.some(j=>j.id===i.id)):[];
  const after=before.map(i=>{
    const wears=(i.wears||0)+1,max=E.cat(i).max;
    return {...i,wears,total:(i.total||0)+1,last:day,status:max&&wears>=max?'dirty':'clean'};
  });
  const dirty=after.filter(i=>i.status==='dirty').length;
  recordLook(next,after,liked?'Look registrato.'+(dirty?' In cesta: '+dirty+'.':''):'Scartato per questa occasione fino a lunedì.',
    ()=>recordLook(old,before,'Scelta annullata.'));
}
function learning(x){
  const events=(prefs.history||[]).filter(h=>h.occ===ui.occ), yes=events.filter(h=>h.liked).length;
  const points=x?.preference||0;
  return `<details style="margin:18px 0"><summary style="cursor:pointer;padding:14px 0"><b>Le tue preferenze · ${E.OCC[ui.occ].l}</b></summary>
  <p>${yes} indossati · ${events.length-yes} scartati</p>
  ${x?`<p>Effetto sul look attuale: ${points>0?'+':''}${points} punti.</p>`:''}
  <p class="sm mut">Lo indosso aggiunge 5 punti alla coppia sopra e pantaloni, 2 ai colori e 1 al tipo di maglia o camicia. Non mi piace toglie rispettivamente 9, 3 e 1. I limiti sono ±12, ±6 e ±4 punti. Contano le ultime 300 scelte.</p>
  <p class="sm mut">Fino a lunedì escludo le coppie indossate in tutte le occasioni e quelle scartate solo qui. Altro look non cambia i tuoi gusti.</p></details>`;
}
const A = {
  occ: v => { ui.occ = v; ui.n = 0; paint(); }, temp: v => { ui.temp = v; ui.n = 0; paint(); }, filter: v => { ui.filter = v; paint(); }, all: () => { ui.all = !ui.all; paint(); },
  go: v => { location.hash = v; }, next: () => { ui.n++; paint(); }, wear: () => feedback(shown,true),
  block:()=>feedback(shown,false),
  add: () => { if (!ready) return toast('Un attimo, sto ancora aprendo l\'armadio.'); $('photos').click(); }, quick: () => ready ? open('quick') : toast('Un attimo, sto ancora aprendo l\'armadio.'), basket: () => open('basket'),
  have: async v => { const i = fromCap(E.CAP.find(c => c.id === v)); try { await saveItem(i); toast(`${i.name}: aggiunto all'armadio.`, () => store.del('items/' + i.id).catch(fail)); } catch (e) { fail(e); } },
  open: v => { const i = items.find(i => i.id === v); if (i) open('item', { draft: JSON.parse(JSON.stringify(i)) }); },
  blank: () => open('item', { draft: { ...fromCap({ name: '', cat: 'camicia', colore: '', hex: '#a9c4e4', pattern: 'tinta unita' }) } }),
  tick: v => { const s = new Set(ui.sel); s.has(v) ? s.delete(v) : s.add(v); ui.sel = [...s]; const b = $('dlg').querySelector(`[data-a=tick][data-v="${CSS.escape(v)}"]`); if (b) b.setAttribute('aria-pressed', s.has(v)); const k = $('dlg').querySelector('.top .b:last-child'); k.disabled = !s.size; k.textContent = (ui.sheet === 'quick' ? 'Aggiungi ' : 'In cesta ') + (s.size || ''); },
  savequick: async () => { const l = [...E.CAP, ...EXTRA].filter(c => ui.sel.includes(c.id)).map(fromCap); close(); try { await saveMany(l); toast(`${l.length === 1 ? 'Un capo aggiunto' : l.length + ' capi aggiunti'}.`); } catch (e) { fail(e); } },
  savebasket: async () => { const l = items.filter(i => ui.sel.includes(i.id)), b = l.map(i => ({ ...i })); close(); try { await saveMany(l.map(i => ({ ...i, status: 'dirty' }))); toast('In cesta.', revert(b)); } catch (e) { fail(e); } },
  washed: async v => { const l = E.plan(items.filter(i => i.status === 'dirty'), prefs)[+v]; if (!l) return; const b = l.items.map(i => ({ ...i })); try { await saveMany(l.items.map(i => ({ ...i, status: 'clean', wears: 0, washes: (i.washes || 0) + 1, isNew: false }))); toast('Fatto, capi di nuovo in armadio.', revert(b)); } catch (e) { fail(e); } },
  backup: () => Backup.save(), restore: () => $('restore').click(),
  symbol, label:()=>{if(!reading)$('labelphoto').click();},
  unlabel:()=>{if(reading)return;releaseLabel();delete ui.draft.labelImg;$('labelPanel').outerHTML=labelPanel(ui.draft);},
  close, rephoto: () => $('itemphoto').click(),
  original:()=>{clearPhoto();const d=ui.draft; if(d.originalImg){d.img=d.originalImg;delete d.originalImg;} sheet();},
  choose:cat=>{const d=ui.draft;d.cat=cat;if(!d.material||d.materialEstimate)estimate(d);sheet();$('dlg').scrollTop=0;},
  save: async () => {
    if(saving)return;
    if(reading){$('labelMsg').textContent='Attendi la foto prima di salvare.';return;}
    saving=true;
    const d={...ui.draft}, rest=remaining;
    if(!d.name.trim()) d.name=[E.cat(d).l,d.colore].filter(Boolean).join(' ');
    
    try {
      if(pending){
        if(!assets)throw Error();
        if(d.img&&!d.originalImg)d.originalImg=d.img;
        d.img=await upload(pending.blob);
      }
      if(labelPhoto){
        if(!assets)throw Error();
        d.labelImg=await upload(labelPhoto.blob);
      }
      await saveItem(d);saving=false;close();toast('Salvato.');
      remaining=rest;await nextPhoto();
    } catch {saving=false;sheetErr='Salvataggio non riuscito. Controlla lo spazio disponibile.';sheet();}
  },
  del: async () => { if (!ui.sure) { ui.sure = true; return sheet(); } const d = items.find(i => i.id === ui.draft.id); close(); try { await store.del('items/' + d.id); toast('Eliminato.', () => saveItem(d).catch(fail)); } catch (e) { fail(e); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b.dataset.v); });
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.d;
  if (t.id === 'q') { ui.q = t.value; paint(); }
  if (!k || !ui.draft) return; const d = ui.draft, v = t.type === 'checkbox' ? t.checked : t.value;
  if (k === 'dirty') { d.status = v ? 'dirty' : 'clean'; } else if (k.startsWith('c.')) d.care = { ...E.care(d), [k.slice(2)]: ['c.gentle', 'c.iron'].includes(k) ? +v : v, src: 'manuale' };
  else if (k === 'formal') d.formal = v ? +v : 0; else d[k] = v;
  if(k==='material')d.materialEstimate=false;
  if(k==='hex'){d.colore=shade(v);$('d-colore').value=d.colore;}
  if(k==='cat'&&(d.materialEstimate||!d.material))estimate(d);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.c) { t.blur(); savePrefs({ [t.dataset.c]: t.dataset.c === 'kg' ? +t.value : t.dataset.c === 'dryer' ? !!t.value : t.value }); }
  else if (t.id === 'restore' && t.files[0]) { const f = t.files[0]; t.value = ''; Backup.load(f).then(n => toast(`${n} capi caricati.`)).catch(() => toast('Questo file non è una copia valida del guardaroba.')); }
  else if (t.id === 'photos') { const f = [...t.files]; t.value = ''; addPhotos(f); }

  else if(t.id==='labelphoto'&&t.files[0]&&ui.draft){const f=t.files[0];t.value='';readPhoto(f);}
  else if(t.id==='itemphoto'&&t.files[0]&&ui.draft){
    const f=t.files[0],d=ui.draft;t.value='';
    (async()=>{try{
      const blob=await jpeg(await loadImg(f),900);
      if(ui.draft!==d)return;
      clearPhoto();pending={blob,url:URL.createObjectURL(blob)};sheet();
    }catch{sheetErr='Foto non leggibile. Prova con un JPEG.';sheet();}})();
  }
  else if (t.dataset.d && (t.tagName === 'SELECT' || t.type === 'color')) sheet();
});
document.addEventListener('focusout', e => { if (stale && e.target.closest('#main')) setTimeout(() => { if (stale) paint(); }, 150); });
document.addEventListener('error', e => { const id = e.target.dataset?.fb; if (!id) return; const i = items.find(i => i.id === id); if (i) e.target.outerHTML = G.svg(i, e.target.className); }, true);
$('dlg').addEventListener('cancel', e => { e.preventDefault(); close(); });
const route = () => { const h = location.hash.slice(1); if (TABS[h] && h !== ui.tab) { ui.tab = h; paint(); scrollTo(0, 0); } };
addEventListener('hashchange', route);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ready&&ui.tab==='oggi')paint();});
const start = s => { if (s && s.tab) ui = { ...ui, ...s }; else if (TABS[location.hash.slice(1)]) ui.tab = location.hash.slice(1); paint(); if (ui.sheet) sheet(); boot(); };
const hot = window.claude?.hot; hot?.snapshot?.(() => JSON.parse(JSON.stringify(ui)));
hot?.ready ? hot.ready(start) : start(hot?.data);
}