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
const WASH = { '95': '95°', '60': '60°', '40': '40°', '30': '30°', mano: 'A mano', secco: 'Solo a secco', no: 'Non lavare' };
const SRC = { etichetta: 'letta dalla tua foto dell\'etichetta', web: 'trovata online, confrontala con l\'etichetta', manuale: 'impostata da te', stima: 'stimata dal tipo di capo: fotografa l\'etichetta per averla certa' };
const seasonTemp = () => ({ 11: 'freddo', 0: 'freddo', 1: 'freddo', 2: 'fresco', 3: 'fresco', 4: 'mite', 5: 'caldo', 6: 'caldo', 7: 'caldo', 8: 'mite', 9: 'fresco', 10: 'fresco' }[new Date().getMonth()]);

let ui = { tab: 'oggi', occ: [0, 6].includes(new Date().getDay()) ? 'casual' : 'studio', temp: seasonTemp(), n: 0, filter: 'Tutti', q: '', ask: '', sheet: null, draft: null };
let items = [], prefs = { kg: 8, dryer: false, budget: 'equilibrato', blocked: [] }, ideas = {}, ready = false, offline = false, late = false;
let sample = null, assets = null, limits = {}, db = null;
let queue = { n: 0, done: 0, on: false }, busy = {}, asked = null, askErr = '', sheetErr = '', stale = false, gapCache = { key: '', v: [] };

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
  use('sample').then(async s => { sample = s; if (s) limits = await s.limits().catch(() => ({})); paint(); });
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
const canSee = () => sample && limits.images;
const why = e => ({ not_granted: 'Per questa funzione devi consentire alla pagina di usare Claude. Riapri la pagina e accetta la richiesta.', rate_limited: 'Hai raggiunto il limite di richieste a Claude. Riprova più tardi.', image_rejected: 'Non riesco a leggere questa foto. Prova con un\'altra.', session_expired: 'Devi accedere di nuovo a Claude.', invalid_json: 'Risposta incompleta. Riprova.', refused: 'Claude non ha risposto a questa richiesta.' }[e && e.code] || 'Qualcosa non ha funzionato. Riprova tra poco.');
const oneOf = (v, list, d) => list.includes(v) ? v : d, str = (v, n = 80) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const P_ITEM = `Sei un esperto di abbigliamento maschile. Nella foto ci sono uno o più capi da inserire in un inventario. Ignora sfondo, grucce, letto e persone.
Rispondi SOLO con un array JSON, un oggetto per ogni capo distinto (un paio di scarpe conta uno; un abito va diviso in giacca e pantaloni):
{"nome": breve in italiano, es. "Camicia oxford azzurra", "cat": una tra ${Object.keys(E.C).join('|')}, "colore": nome in italiano, "hex": colore dominante reale del tessuto "#rrggbb" corretto per la luce della stanza, "fantasia": ${PATTERNS.join('|')}, "materiale": ipotesi oppure "", "peso": leggero|medio|pesante, "marca": solo se logo o scritta leggibile, altrimenti "", "box": [x,y,larghezza,altezza] da 0 a 1 attorno al capo}
Scegli "tshirtsport", "tuta", "shortsport", "running", "antivento" solo per capi tecnici da allenamento. Se non vedi capi rispondi [].`;

async function addPhotos(files) {
  files = [...files]; if (!files.length) return;
  queue = { n: queue.on ? queue.n + files.length : files.length, done: queue.on ? queue.done : 0, on: true };
  ui.tab = 'armadio'; location.hash = 'armadio'; paint();
  let added = 0, problem = '', last = null;
  for (const f of files) {
    try {
      const im = await loadImg(f), big = await jpeg(im, 1400);
      let list = null;
      if (canSee() && !problem) {
        try { list = await sample.json(P_ITEM, { images: [big], cache: false }); if (!Array.isArray(list)) list = [list]; }
        catch (e) { problem = why(e); }
      } else if (!problem) problem = 'Foto salvata: ora scegli tipo e colore.';
      if (list && !list.length) { problem = problem || 'In una foto non ho trovato capi.'; }
      if (!list) list = [{}];
      for (const r of list.slice(0, 12)) {
        let box = null;
        if (list.length > 1 && Array.isArray(r.box) && r.box.length === 4 && r.box.every(n => n >= 0 && n <= 1) && r.box[2] > .05 && r.box[3] > .05) {
          const [x, y, w, h] = r.box, m = .03, X = Math.max(0, x - m), Y = Math.max(0, y - m); box = [X, Y, Math.min(1 - X, w + 2 * m), Math.min(1 - Y, h + 2 * m)];
        }
        const img = await upload(await jpeg(im, 900, box)), cat = oneOf(r.cat, Object.keys(E.C), 'altro');
        const it = { id: newId(), name: str(r.nome) || 'Capo da completare', cat, colore: str(r.colore, 40), hex: /^#[0-9a-f]{6}$/i.test(r.hex) ? r.hex.toLowerCase() : '#8a8a8a', pattern: oneOf(r.fantasia, PATTERNS, 'tinta unita'), material: str(r.materiale), peso: oneOf(r.peso, ['leggero', 'medio', 'pesante'], 'medio'), brand: str(r.marca, 40), img, status: 'clean', wears: 0, washes: 0, last: '', check: true, created: today() };
        await saveItem(it); added++; last = it;
      }
    } catch (e) { problem = e && (e.code === 'quota_exceeded' || e.code === 'resource_exhausted') ? 'Non riesco a salvare altre foto adesso.' : why(e); }
    queue.done++; paint();
  }
  if (queue.done >= queue.n) queue.on = false;
  paint();
  toast(problem || (added === 1 ? `Aggiunto: ${last.name}` : `${added} capi aggiunti. Dai un'occhiata ai colori.`));
}
async function readLabel(file) {
  const id = ui.draft.id; busy.label = true; sheetErr = ''; sheet();
  try {
    const b = await jpeg(await loadImg(file), 1600);
    const r = await sample.json(`Foto dell'etichetta interna di un capo. Leggi solo quello che si vede davvero, con i simboli di manutenzione ISO 3758. Rispondi SOLO con JSON:
{"leggibile": true|false, "marca": "", "codice": codice modello o "", "materiale": composizione in italiano con percentuali o "", "origine": "Made in ..." o "", "wash": "95"|"60"|"40"|"30"|"mano"|"secco"|"no"|null, "gentle": 0 nessuna barra, 1 una barra, 2 due barre, "tumble": "no"|"bassa"|"si"|null, "iron": 0-3 (numero di punti, 0 vietato)|null, "bleach": "no"|"ossigeno"|"si"|null}
Vaschetta barrata con cerchio P o F ammesso = "secco". Vaschetta barrata e cerchio barrato = "no". Se un simbolo non è leggibile usa null, non indovinare. Per 50° usa "40"; per 70° usa "60".`, { images: [b], cache: false });
    if (ui.draft?.id !== id) return;
    if (!r || !r.leggibile) sheetErr = 'Etichetta poco leggibile. Riprova da vicino, con luce piena e senza pieghe.';
    else {
      const d = ui.draft, c = { ...E.care(d) }; let got = false;
      if (r.wash in WASH) { c.wash = String(r.wash); c.gentle = [0, 1, 2].includes(r.gentle) ? r.gentle : 0; c.src = 'etichetta'; got = true; }
      if (['no', 'bassa', 'si'].includes(r.tumble)) c.tumble = r.tumble; if ([0, 1, 2, 3].includes(r.iron)) c.iron = r.iron; if (['no', 'ossigeno', 'si'].includes(r.bleach)) c.bleach = r.bleach;
      if (got) d.care = c; if (str(r.marca)) d.brand = str(r.marca, 40); if (str(r.materiale)) d.material = str(r.materiale, 120); if (str(r.codice)) d.code = str(r.codice, 40); if (str(r.origine)) d.origin = str(r.origine, 40);
      sheetErr = got ? '' : 'Ho letto il testo ma non il simbolo di lavaggio. Controllalo a mano qui sotto.';
    }
  } catch (e) { sheetErr = why(e); } finally { busy.label = false; if (ui.draft?.id === id) sheet(); }
}
async function findWeb() {
  const d = ui.draft, id = d.id; busy.web = true; sheetErr = ''; sheet();
  try {
    const r = await sample.json(`Cerca online la scheda ufficiale di questo capo da uomo, prima sul sito del marchio, poi su rivenditori noti.
Marca: ${d.brand || 'sconosciuta'}. Codice: ${d.code || 'non noto'}. Descrizione: ${d.name}, ${d.colore || ''}, ${d.pattern}, ${d.material || ''}.
Rispondi SOLO con JSON: {"trovato": "esatto"|"simile"|"no", "nome": nome del prodotto, "url": pagina https del prodotto davvero trovata nella ricerca, "materiale": composizione dichiarata o "", "wash": "95"|"60"|"40"|"30"|"mano"|"secco"|"no"|null, "gentle":0|1|2, "tumble":"no"|"bassa"|"si"|null, "iron":0|1|2|3|null, "nota": una frase in italiano}.
"esatto" solo se codice o nome coincidono. Metti null se il sito non dice come lavarlo: non dedurlo.`, { webSearch: true, cache: false });
    if (ui.draft?.id !== id) return;
    const u = /^https:\/\//.test(r?.url || '') ? r.url.slice(0, 500) : '';
    if (!r || r.trovato === 'no' || !u) sheetErr = 'Non ho trovato una scheda affidabile. Con la foto dell\'etichetta (marca e codice) le probabilità salgono molto.';
    else {
      d.web = { url: u, name: str(r.nome, 120), match: r.trovato === 'esatto' ? 'esatto' : 'simile', note: str(r.nota, 240) };
      if (r.trovato === 'esatto') {
        if (!d.material && str(r.materiale)) d.material = str(r.materiale, 120);
        if (r.wash in WASH && !['etichetta', 'manuale'].includes(E.care(d).src)) d.care = { ...E.care(d), wash: String(r.wash), gentle: [0, 1, 2].includes(r.gentle) ? r.gentle : 0, ...(['no', 'bassa', 'si'].includes(r.tumble) ? { tumble: r.tumble } : {}), ...([0, 1, 2, 3].includes(r.iron) ? { iron: r.iron } : {}), src: 'web' };
      }
    }
  } catch (e) { sheetErr = why(e); } finally { busy.web = false; if (ui.draft?.id === id) sheet(); }
}
async function shop(id) {
  const c = E.CAP.find(c => c.id === id); if (!c || busy[id]) return; busy[id] = true; delete busy['err' + id]; paint();
  const fascia = { essenziale: 'fascia accessibile, miglior rapporto qualità prezzo', equilibrato: 'fascia media, qualità che dura', investimento: 'fascia alta, artigianalità' }[prefs.budget];
  try {
    const r = await sample.json(`Sei un personal shopper per uomo. Cerca online 3 prodotti acquistabili oggi in Italia: "${c.name}" (${c.colore}). Criteri di qualità: ${c.q} Budget: ${fascia}.
Preferisci marchi italiani con produzione dichiarata in Italia, ma se un prodotto non italiano è chiaramente migliore includilo e dillo. Usa solo pagine trovate davvero nella ricerca, meglio il sito del marchio.
Rispondi SOLO con un array JSON: [{"nome":"","marca":"","prezzo":"es. 129 € oppure vuoto se non visto","madeInItaly":"dichiarato"|"non dichiarato"|"no","materiale":"","perche":"una frase concreta sulla qualità","limite":"un difetto onesto","url":"https://..."}]`, { webSearch: true, cache: false });
    const list = (Array.isArray(r) ? r : []).filter(p => p && /^https:\/\//.test(p.url || '')).slice(0, 4).map(p => ({ nome: str(p.nome, 120), marca: str(p.marca, 60), prezzo: str(p.prezzo, 40), mii: str(p.madeInItaly, 30), materiale: str(p.materiale, 120), perche: str(p.perche, 240), limite: str(p.limite, 240), url: p.url.slice(0, 500) }));
    if (!list.length) busy['err' + id] = 'Nessun prodotto affidabile trovato. Prova con un altro budget.';
    else { ideas = { ...ideas, [id]: { list, day: today(), budget: prefs.budget } }; await store.set('ideas/' + id, ideas[id]); }
  } catch (e) { busy['err' + id] = why(e); } finally { busy[id] = false; paint(); }
}
async function askStylist() {
  const q = ui.ask.trim(); if (!q || busy.ask) return; busy.ask = true; askErr = ''; asked = null; paint();
  const list = items.filter(i => E.cat(i).slot && E.cat(i).slot !== 'med'), own = list.length >= 3;
  try {
    const r = await sample.json(`Sei il personal stylist di un uomo di 34 anni, medico, con poco tempo. Tono diretto e sincero, in italiano. Occasione: "${q.slice(0, 600)}".
Armadio (numero|capo|tipo|colore|fantasia|materiale|stato):\n${list.map((i, n) => [n, i.name, i.cat, i.colore, i.pattern, i.material, i.status === 'dirty' ? 'DA LAVARE' : 'pulito'].join('|')).join('\n')}
Proponi da 1 a 2 look usando solo questi numeri, evitando i capi da lavare se possibile. Ogni look: un "top", un "bottom", "shoes", e se servono "mid", "outer", "tie", "belt".
Rispondi SOLO con JSON: {"looks":[{"titolo":"","top":n,"mid":n|null,"bottom":n,"shoes":n,"outer":n|null,"tie":n|null,"belt":n|null,"perche":"2 frasi su colori e adeguatezza"}],"manca":"se all'armadio manca qualcosa di importante per l'occasione dillo in una frase, altrimenti vuoto"}`, { cache: false });
    const g = n => Number.isInteger(n) ? list[n] || null : null;
    asked = { q, manca: str(r?.manca, 400), looks: (r?.looks || []).slice(0, 2).map(l => ({ title: str(l.titolo, 80), why: str(l.perche, 500), top: g(l.top), mid: g(l.mid), bottom: g(l.bottom), shoes: g(l.shoes), outer: g(l.outer), tie: g(l.tie), belt: g(l.belt) })).filter(l => l.top && l.bottom && l.shoes) };
    if (!asked.looks.length && !asked.manca) askErr = 'Con i capi che hai non riesco a comporre un look per questa occasione.';
  } catch (e) { askErr = why(e); } finally { busy.ask = false; paint(); }
}

// ---------- pezzi di pagina ----------
const pic = (i, cls) => i.img ? `<img class="${cls || ''}" src="${esc(photoURL(i.img))}" alt="" loading="lazy" data-fb="${esc(i.id)}">` : G.svg(i, cls);
const chips = (act, opts, cur) => `<div class="chips">${opts.map(([v, l]) => `<button data-a="${act}" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
const pieces = x => `<ul class="pieces">${E.parts(x).map(i => `<li><button data-a="open" data-v="${esc(i.id)}">${pic(i, 'th')}<span><b>${esc(i.name)}</b><br><span class="mut sm">${esc([E.cat(i).l, i.brand].filter(Boolean).join(', '))}</span></span></button></li>`).join('')}</ul>`;
const demo = () => E.CAP.map(c => ({ ...c, status: 'clean', last: '', demo: true })).concat([
  { id: 'd1', cat: 'tshirtsport', name: 'Maglia tecnica', colore: 'blu', hex: '#2c4a86', status: 'clean' }, { id: 'd2', cat: 'tuta', name: 'Pantaloni sportivi', colore: 'nero', hex: '#23262b', status: 'clean' }, { id: 'd3', cat: 'running', name: 'Scarpe da corsa', colore: 'grigio', hex: '#c9ccd1', status: 'clean' }, { id: 'd4', cat: 'shortsport', name: 'Short sportivi', colore: 'nero', hex: '#23262b', status: 'clean' }]);
let shown = null;
const V = {
  oggi() {
    const empty = !items.length, src = empty ? demo() : items, list = E.looks(src, { occ: ui.occ, temp: ui.temp, today: today(), blocked: prefs.blocked || [] });
    const x = list.length ? list[ui.n % list.length] : null, ex = x && E.explain(x, ui.occ); shown = x;
    const miss = x ? [] : E.missing(src, ui.occ, ui.temp), dirty = items.filter(i => i.status === 'dirty').length;
    return `<div class="field"><div class="w today"><h1>Cosa metto oggi</h1>
      ${chips('occ', Object.entries(E.OCC).map(([k, o]) => [k, o.l]), ui.occ)}<div>${chips('temp', Object.entries(E.TEMP).map(([k, t]) => [k, t[0]]), ui.temp)}<p class="sm" style="margin-top:4px">${E.TEMP[ui.temp][1]}</p></div>
      ${x ? G.board(x) : `<p class="miss" style="padding:30px 0;font-size:19px;font-weight:700">Per questo look ti manca: ${esc(miss.join(', ') || 'una combinazione adatta')}.${dirty ? ' Alcuni capi sono da lavare.' : ''}</p>`}
      </div></div>
      <div class="w">${state()}
      ${empty && ready ? `<section><h2>Qui sopra c'è un esempio. Ora tocca ai tuoi capi.</h2><p class="mut" style="margin:8px 0 16px">Stendi i vestiti sul letto e fotografali: una foto per capo. Poi scegli tipo e colore.</p><div class="row"><button class="b" data-a="add">Fotografa i capi</button><button class="b g" data-a="quick">Spunta quello che hai già</button></div></section>` : ''}
      ${x ? `<section class="look"><h2>${esc(ex.scheme)}</h2><p>${esc(ex.why)}</p>${pieces(x)}
        <div class="row">${empty ? '' : '<button class="b" data-a="wear">Lo indosso</button>'}<button class="b g" data-a="next">Altro look</button>${empty ? '' : '<button class="b t" data-a="block">Non mi piace</button>'}</div></section>` : `<section><button class="b" data-a="go" data-v="${dirty ? 'lavatrice' : 'migliora'}">${dirty ? 'Vai alla lavatrice' : 'Vedi cosa aggiungere'}</button></section>`}
      ${!empty && sample ? `<section><h2>Hai un'occasione particolare?</h2><label class="vh" for="ask">Descrivi l'occasione</label><textarea id="ask" style="margin:12px 0" placeholder="Congresso a Milano, cena la sera stessa, un solo bagaglio">${esc(ui.ask)}</textarea><button class="b k" data-a="ask" ${busy.ask ? 'disabled' : ''}>${busy.ask ? 'Ci penso, può volerci un minuto…' : 'Chiedi allo stylist'}</button>
        ${askErr ? `<p class="err">${esc(askErr)}</p>` : ''}${asked ? asked.looks.map((l, n) => `<div style="margin-top:26px"><h3>${esc(l.title)}</h3>${G.board(l)}<p>${esc(l.why)}</p>${pieces(l)}<button class="b" data-a="wearask" data-v="${n}">Lo indosso</button></div>`).join('') + (asked.manca ? `<p class="note">${esc(asked.manca)}</p>` : '') : ''}</section>` : ''}
      <details style="margin-bottom:26px"><summary class="sm mut" style="min-height:44px;padding:10px 0;cursor:pointer">Perché in ambulatorio propongo camicia e camice</summary><p class="sm">In uno studio su 958 pazienti italiani, per il medico di base l'abbinamento più scelto è stato abito curato con camice (31,6%). Camice con abiti casual 17,6%, camice con divisa 13,5%. È una preferenza dichiarata, non una prova che cambi la qualità delle cure. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9535197" target="_blank" rel="noopener">BMJ Open 2022</a></p></details></div>`;
  },
  armadio() {
    const cnt = {}; for (const i of items) cnt[E.cat(i).g] = (cnt[E.cat(i).g] || 0) + 1;
    const q = ui.q.toLowerCase(), list = items.filter(i => (ui.filter === 'Tutti' || (ui.filter === 'Da controllare' ? i.check : E.cat(i).g === ui.filter)) && (!q || [i.name, i.brand, i.colore, i.material, E.cat(i).l].join(' ').toLowerCase().includes(q))).sort((a, b) => !!b.check - !!a.check || E.GROUPS.indexOf(E.cat(a).g) - E.GROUPS.indexOf(E.cat(b).g) || a.cat.localeCompare(b.cat));
    const chk = items.filter(i => i.check).length, f = [['Tutti', `Tutti ${items.length}`], ...(chk ? [['Da controllare', `Da controllare ${chk}`]] : []), ...E.GROUPS.filter(g => cnt[g]).map(g => [g, `${g} ${cnt[g]}`])];
    if (!f.some(([v]) => v === ui.filter)) { ui.filter = 'Tutti'; }
    return `<div class="field"><div class="w"><h1>Il tuo armadio</h1><div class="row" style="margin-top:16px"><button class="b k" data-a="add">Fotografa i capi</button><button class="b g" data-a="quick">Aggiungi senza foto</button></div><div class="row" style="margin-top:6px"><button class="b t" style="color:inherit" data-a="backup">Salva una copia</button><button class="b t" style="color:inherit" data-a="restore">Carica una copia</button></div>${queue.on ? `<p style="margin-top:14px;font-weight:700" role="status">Leggo la foto ${Math.min(queue.done + 1, queue.n)} di ${queue.n}. Tieni aperta la pagina.</p>` : ''}</div></div>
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
        <dl><dt>Programma</dt><dd>${esc(l.prog)}</dd><dt>Centrifuga</dt><dd>fino a ${l.rpm} giri</dd><dt>Detersivo</dt><dd>${esc(l.det)}</dd><dt>Asciugatura</dt><dd>${esc(l.dry)}</dd><dt>Da stirare</dt><dd>${l.iron || 'niente'}</dd></dl>`}
        <div class="minis">${l.items.map(i => `<button data-a="open" data-v="${esc(i.id)}" aria-label="${esc(i.name)}">${pic(i, 'th')}</button>`).join('')}</div>
        <ul class="tips">${l.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>${l.guess ? `<p class="sm mut" style="margin-bottom:12px">${l.guess === 1 ? 'Per un capo la cura è stimata' : `Per ${l.guess} capi la cura è stimata`}: vale sempre l'etichetta.</p>` : ''}
        <button class="b ${l.fill >= .6 ? '' : 'g'}" data-a="washed" data-v="${n}">${l.out ? 'Fatto, sono puliti' : 'Lavato, rimetti in armadio'}</button></article>`).join('')}</section>
      <section style="border-top:1px solid var(--rule)"><h2>La tua lavatrice</h2><div class="two"><label class="f"><span>Capacità</span><select id="kg" data-c="kg">${[5, 6, 7, 8, 9, 10, 11, 12].map(k => `<option value="${k}" ${k === prefs.kg ? 'selected' : ''}>${k} kg</option>`).join('')}</select></label><label class="f"><span>Asciugatrice</span><select id="dryer" data-c="dryer"><option value="">Non ce l'ho</option><option value="1" ${prefs.dryer ? 'selected' : ''}>Ce l'ho</option></select></label></div>
      <p class="sm mut" style="margin-top:16px">Per le divise uso i 60° perché una revisione sulle divise riutilizzabili lavate in casa indica almeno 15 minuti a 60-69°, carico separato e asciugatura completa. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10244870/" target="_blank" rel="noopener">Leggi la revisione</a></p></section></div>`;
  },
  migliora() {
    const key = items.map(i => i.id + i.cat + i.hex + i.pattern + i.peso).join() + today(); if (gapCache.key !== key) gapCache = { key, v: E.gaps(items, today()) };
    const gs = gapCache.v, own = E.CAP.length - gs.length, old = items.filter(i => i.created && ago(i.created) > 120 && (!i.last || ago(i.last) > 120) && E.cat(i).slot && !['tie', 'med'].includes(E.cat(i).slot));
    const web = sample && limits.webSearch;
    return `<div class="field"><div class="w"><h1>Compra meno, abbina di più</h1><p style="margin-top:10px;max-width:60ch">La mia base per te sono ${E.CAP.length} capi che stanno tutti insieme: blu, grigio, bianco, marrone e un accento bordeaux. Ne copri ${own}.</p><div class="bar" style="background:color-mix(in srgb,var(--fink) 18%,transparent)" role="img" aria-label="${own} capi su ${E.CAP.length}"><i style="width:${own / E.CAP.length * 100}%;background:var(--fink)"></i></div></div></div>
      <div class="w">${state()}<section><h2>${gs.length ? 'Prossimi acquisti, in ordine di utilità' : 'La base è completa'}</h2><label class="f" style="max-width:320px"><span>Budget per la ricerca</span><select id="budget" data-c="budget">${['essenziale', 'equilibrato', 'investimento'].map(b => `<option ${b === prefs.budget ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
      <div style="margin-top:20px">${gs.slice(0, ui.all ? 99 : 6).map(c => { const r = ideas[c.id]; return `<article class="gap">${G.svg(c)}<div><h3>${esc(c.name)}</h3><p>${esc(c.why)}</p>${c.unlock ? `<p style="font-weight:700;margin-top:4px">${c.unlock === 1 ? 'Sblocca un nuovo look' : `Sblocca ${c.unlock} nuovi look`} con quello che hai</p>` : ''}<p class="sm mut" style="margin-top:4px">Come riconoscerlo buono: ${esc(c.q)}</p>
        <div class="row" style="margin-top:12px">${web ? `<button class="b" data-a="shop" data-v="${c.id}" ${busy[c.id] ? 'disabled' : ''}>${busy[c.id] ? 'Cerco, circa un minuto…' : r ? 'Cerca di nuovo' : 'Trova prodotti'}</button>` : ''}<button class="b g" data-a="have" data-v="${c.id}">Ce l'ho già</button></div>
        ${busy['err' + c.id] ? `<p class="err">${esc(busy['err' + c.id])}</p>` : ''}
        ${r && r.list ? `<div style="margin-top:14px">${r.list.map(p => `<div class="prod"><h3>${esc(p.marca)} ${esc(p.nome)}</h3><p class="sm">${esc([p.prezzo, p.materiale, p.mii === 'dichiarato' ? 'Made in Italy dichiarato' : p.mii === 'no' ? 'Non prodotto in Italia' : 'Origine non dichiarata'].filter(Boolean).join(' · '))}</p><p>${esc(p.perche)}</p>${p.limite ? `<p class="mut">Limite: ${esc(p.limite)}</p>` : ''}${/^https:\/\//.test(p.url) ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Vai al prodotto</a>` : ''}</div>`).join('')}<p class="sm mut">Ricerca del ${esc(r.day.split('-').reverse().join('/'))}. Prezzi e origine vanno verificati sul sito.</p></div>` : ''}</div></article>`; }).join('')}</div>
      ${gs.length > 6 ? `<button class="b t" data-a="all">${ui.all ? 'Mostra solo i primi sei' : `Mostra tutti e ${gs.length}`}</button>` : ''}</section>
      ${old.length ? `<section><h2>Fermi da quattro mesi</h2><p class="mut" style="margin-top:6px">Se non è una questione di stagione, valuta se tenerli.</p><div class="grid">${old.slice(0, 12).map(i => `<button class="it" data-a="open" data-v="${esc(i.id)}"><span class="pic">${pic(i)}</span><b>${esc(i.name)}</b></button>`).join('')}</div></section>` : ''}</div>`;
  }
};
const state = () => offline ? '<p class="note">Qui il browser non permette di salvare. Esci dalla navigazione privata e riapri la pagina.</p>' : late ? '<p class="note">L\'archivio non risponde. Quello che vedi potrebbe non essere aggiornato.</p>' : !ready ? '<p class="note">Apro il tuo armadio…</p>' : '';

function paint() {
  const a = document.activeElement;
  if (a && $('main').contains(a) && a.matches('input,textarea') && a.id !== 'q' && !busy.ask) { stale = true; return nav(); }
  const same = $('main').dataset.t === ui.tab; $('main').dataset.t = ui.tab;
  const keep = a && a.id === 'q' ? [a.selectionStart, a.selectionEnd] : null, sc = [...document.querySelectorAll('.chips')].map(c => c.scrollLeft);
  $('main').innerHTML = V[ui.tab](); stale = false; nav();
  document.querySelectorAll('.chips').forEach((c, i) => { c.scrollLeft = same && sc[i] || 0; });
  if (keep) { const q = $('q'); if (q) { q.focus(); q.setSelectionRange(...keep); } }
}
function nav() { const d = items.filter(i => i.status === 'dirty').length; $('nav').innerHTML = Object.entries(TABS).map(([k, l]) => `<a href="#${k}" ${k === ui.tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${l}${k === 'lavatrice' && d ? `<em>${d}</em>` : ''}</a>`).join(''); }

// ---------- schede ----------
const symbols = c => { const X = '<path d="M5 5 39 35M39 5 5 35" stroke-width="2.4"/>', tub = '<path d="M4 9 10 32H34L40 9M4 12q6 5 12 0t12 0 12 0"/>', bars = c.gentle ? `<path d="M10 36H34"/>${c.gentle > 1 ? '<path d="M10 39H34"/>' : ''}` : '';
  const w = c.wash === 'secco' || c.wash === 'no' ? tub + X : c.wash === 'mano' ? tub + '<path d="M15 20q8-3 14 4M18 25q5-1 8 2"/>' : `${tub}<text x="22" y="28">${esc(c.wash)}</text>${bars}`;
  const dot = n => Array.from({ length: n }, (_, i) => `<circle cx="${22 + (i - (n - 1) / 2) * 6}" cy="0" r="1.8" fill="currentColor"/>`).join('');
  const s = (l, g) => `<svg viewBox="0 0 44 41" role="img" aria-label="${l}"><title>${l}</title>${g}</svg>`;
  return `<div class="sym">${s('Lavaggio: ' + WASH[c.wash], w)}${s('Candeggio: ' + c.bleach, '<path d="M22 5 40 35H4Z"/>' + (c.bleach === 'no' ? X : c.bleach === 'ossigeno' ? '<path d="M18 35 28 16M25 35 32 23"/>' : ''))}${s('Asciugatrice: ' + c.tumble, '<path d="M6 5H38V36H6Z"/><circle cx="22" cy="20.500" r="12"/>' + (c.tumble === 'no' ? X : `<g transform="translate(0 20.500)">${dot(c.tumble === 'si' ? 2 : 1)}</g>`))}${s('Stiro: ' + (c.iron ? c.iron + ' punti' : 'no'), '<path d="M5 32Q8 18 24 18H36L39 32ZM14 18Q14 9 22 9H34L36 18"/>' + (c.iron ? `<g transform="translate(1 26)">${dot(c.iron)}</g>` : X))}${c.wash === 'secco' ? s('Lavaggio a secco', '<circle cx="22" cy="20" r="15"/><text x="22" y="25">P</text>') : ''}</div>`; };
const sel = (k, l, opts, v) => `<label class="f"><span>${l}</span><select id="d-${k}" data-d="${k}">${opts.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
const txt = (k, l, v, ph = '') => `<label class="f"><span>${l}</span><input id="d-${k}" data-d="${k}" value="${esc(v)}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
function sheet() {
  const D = $('dlg'), y = D.scrollTop;
  if (!ui.sheet) { if (D.open) D.close(); return; }
  if (ui.sheet === 'item') {
    const d = ui.draft, c = E.care(d), isNew = !items.some(i => i.id === d.id);
    $('body').innerHTML = `<div class="sheet"><div class="top"><button class="b t" data-a="close">Annulla</button><button class="b" data-a="save">Salva</button></div>
      ${d.img ? pic(d, 'hero') : G.svg(d, 'hero')}
      ${sheetErr ? `<p class="err" role="alert">${esc(sheetErr)}</p>` : ''}
      <div class="row" style="margin-top:14px">${canSee() ? `<button class="b k" data-a="label" ${busy.label ? 'disabled' : ''}>${busy.label ? 'Leggo…' : 'Fotografa l\'etichetta'}</button>` : ''}${sample && limits.webSearch ? `<button class="b g" data-a="web" ${busy.web ? 'disabled' : ''}>${busy.web ? 'Cerco, circa un minuto…' : 'Cerca online'}</button>` : ''}${assets ? `<button class="b t" data-a="rephoto">${d.img ? 'Cambia foto' : 'Aggiungi foto'}</button>` : ''}</div>
      ${d.web && /^https:\/\//.test(d.web.url) ? `<p class="note">${d.web.match === 'esatto' ? 'Trovato' : 'Prodotto simile, non identico'}: <a href="${esc(d.web.url)}" target="_blank" rel="noopener noreferrer">${esc(d.web.name || 'scheda prodotto')}</a>${d.web.note ? `<br><span class="sm">${esc(d.web.note)}</span>` : ''}</p>` : ''}
      ${txt('name', 'Nome', d.name)}<div class="two">${sel('cat', 'Tipo', Object.entries(E.C).map(([k, v]) => [k, v.l]), d.cat)}${sel('pattern', 'Fantasia', PATTERNS.map(p => [p, p]), d.pattern)}</div>
      <div class="f"><span>Colore del capo</span><div class="row" style="flex-wrap:nowrap"><input type="color" id="d-hex" data-d="hex" value="${esc(d.hex)}" aria-label="Colore reale"><input id="d-colore" data-d="colore" value="${esc(d.colore)}" placeholder="blu navy" aria-label="Nome del colore"></div><small class="mut" style="font-size:14px">Confrontalo alla luce naturale: gli abbinamenti partono da qui.</small></div>
      <div class="two">${txt('brand', 'Marca', d.brand)}${txt('code', 'Codice modello', d.code)}</div>${txt('material', 'Materiale', d.material, '100% cotone')}
      <div class="two">${sel('peso', 'Peso', [['leggero', 'leggero'], ['medio', 'medio'], ['pesante', 'pesante']], d.peso || 'medio')}${sel('formal', 'Formalità', [['', 'come il tipo'], [1, 'sport'], [2, 'casual'], [3, 'curato'], [4, 'elegante'], [5, 'formale']], d.formal || '')}</div>
      <h2 style="margin-top:28px">Come si lava</h2>${symbols(c)}<p class="sm mut">Cura ${SRC[c.src] || SRC.stima}.</p>
      <div class="two">${sel('c.wash', 'Lavaggio', Object.entries(WASH), c.wash)}${sel('c.gentle', 'Delicatezza', [[0, 'normale'], [1, 'delicato (una barra)'], [2, 'molto delicato (due barre)']], c.gentle)}${sel('c.tumble', 'Asciugatrice', [['no', 'no'], ['bassa', 'bassa temperatura'], ['si', 'sì']], c.tumble)}${sel('c.iron', 'Ferro', [[0, 'non stirare'], [1, 'tiepido, 110°'], [2, 'medio, 150°'], [3, 'caldo, 200°']], c.iron)}</div>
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
const close = () => { ui.sheet = null; ui.draft = null; sheet(); };

let tt; function toast(t, undo) { clearTimeout(tt); const T = $('toast'); T.textContent = t; if (undo) { const b = document.createElement('button'); b.textContent = 'Annulla'; b.onclick = () => { T.hidden = true; undo(); }; T.append(b); } T.hidden = false; tt = setTimeout(() => { T.hidden = true; }, 8000); }
const revert = before => () => saveMany(before).catch(fail);
async function wear(x) {
  const list = E.parts(x).filter(i => items.some(j => j.id === i.id)), before = list.map(i => ({ ...i }));
  const after = list.map(i => { const w = (i.wears || 0) + 1, m = E.cat(i).max; return { ...i, wears: w, total: (i.total || 0) + 1, last: today(), status: m && w >= m ? 'dirty' : i.status || 'clean' }; });
  try { await saveMany(after); const d = after.filter((i, n) => i.status === 'dirty' && before[n].status !== 'dirty').length; ui.n = 0; paint(); toast(d ? `Segnato. Da stasera in cesta: ${d === 1 ? 'un capo' : d + ' capi'}.` : 'Segnato. Buona giornata.', revert(before)); } catch (e) { fail(e); }
}
const A = {
  occ: v => { ui.occ = v; ui.n = 0; paint(); }, temp: v => { ui.temp = v; ui.n = 0; paint(); }, filter: v => { ui.filter = v; paint(); }, all: () => { ui.all = !ui.all; paint(); },
  go: v => { location.hash = v; }, next: () => { ui.n++; paint(); }, wear: () => shown && wear(shown), wearask: v => asked && wear(asked.looks[+v]),
  block: () => { if (!shown) return; const old = prefs.blocked || []; savePrefs({ blocked: [...old, E.core(shown)].slice(-300) }); toast('Non te lo propongo più.', () => savePrefs({ blocked: old })); },
  add: () => { if (!ready) return toast('Un attimo, sto ancora aprendo l\'armadio.'); $('photos').click(); }, quick: () => ready ? open('quick') : toast('Un attimo, sto ancora aprendo l\'armadio.'), basket: () => open('basket'), ask: askStylist, shop,
  have: async v => { const i = fromCap(E.CAP.find(c => c.id === v)); try { await saveItem(i); toast(`${i.name}: aggiunto all'armadio.`, () => store.del('items/' + i.id).catch(fail)); } catch (e) { fail(e); } },
  open: v => { const i = items.find(i => i.id === v); if (i) open('item', { draft: JSON.parse(JSON.stringify(i)) }); },
  blank: () => open('item', { draft: { ...fromCap({ name: '', cat: 'camicia', colore: '', hex: '#a9c4e4', pattern: 'tinta unita' }) } }),
  tick: v => { const s = new Set(ui.sel); s.has(v) ? s.delete(v) : s.add(v); ui.sel = [...s]; const b = $('dlg').querySelector(`[data-a=tick][data-v="${CSS.escape(v)}"]`); if (b) b.setAttribute('aria-pressed', s.has(v)); const k = $('dlg').querySelector('.top .b:last-child'); k.disabled = !s.size; k.textContent = (ui.sheet === 'quick' ? 'Aggiungi ' : 'In cesta ') + (s.size || ''); },
  savequick: async () => { const l = [...E.CAP, ...EXTRA].filter(c => ui.sel.includes(c.id)).map(fromCap); close(); try { await saveMany(l); toast(`${l.length === 1 ? 'Un capo aggiunto' : l.length + ' capi aggiunti'}.`); } catch (e) { fail(e); } },
  savebasket: async () => { const l = items.filter(i => ui.sel.includes(i.id)), b = l.map(i => ({ ...i })); close(); try { await saveMany(l.map(i => ({ ...i, status: 'dirty' }))); toast('In cesta.', revert(b)); } catch (e) { fail(e); } },
  washed: async v => { const l = E.plan(items.filter(i => i.status === 'dirty'), prefs)[+v]; if (!l) return; const b = l.items.map(i => ({ ...i })); try { await saveMany(l.items.map(i => ({ ...i, status: 'clean', wears: 0, washes: (i.washes || 0) + 1, isNew: false }))); toast('Fatto, capi di nuovo in armadio.', revert(b)); } catch (e) { fail(e); } },
  backup: () => Backup.save(), restore: () => $('restore').click(),
  close, label: () => $('labelphoto').click(), rephoto: () => $('itemphoto').click(), web: findWeb,
  save: async () => { const d = ui.draft; if (!d.name.trim()) d.name = [E.cat(d).l, d.colore].filter(Boolean).join(' '); d.check = false; close(); try { await saveItem(d); toast('Salvato.'); } catch (e) { fail(e); } },
  del: async () => { if (!ui.sure) { ui.sure = true; return sheet(); } const d = items.find(i => i.id === ui.draft.id); close(); try { await store.del('items/' + d.id); toast('Eliminato.', () => saveItem(d).catch(fail)); } catch (e) { fail(e); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b.dataset.v); });
document.addEventListener('input', e => {
  const t = e.target, k = t.dataset.d;
  if (t.id === 'ask') ui.ask = t.value; else if (t.id === 'q') { ui.q = t.value; paint(); }
  if (!k || !ui.draft) return; const d = ui.draft, v = t.type === 'checkbox' ? t.checked : t.value;
  if (k === 'dirty') { d.status = v ? 'dirty' : 'clean'; } else if (k.startsWith('c.')) d.care = { ...E.care(d), [k.slice(2)]: ['c.gentle', 'c.iron'].includes(k) ? +v : v, src: 'manuale' };
  else if (k === 'formal') d.formal = v ? +v : 0; else d[k] = v;
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.c) { t.blur(); savePrefs({ [t.dataset.c]: t.dataset.c === 'kg' ? +t.value : t.dataset.c === 'dryer' ? !!t.value : t.value }); }
  else if (t.id === 'restore' && t.files[0]) { const f = t.files[0]; t.value = ''; Backup.load(f).then(n => toast(`${n} capi caricati.`)).catch(() => toast('Questo file non è una copia valida del guardaroba.')); }
  else if (t.id === 'photos') { const f = [...t.files]; t.value = ''; addPhotos(f); }
  else if (t.id === 'labelphoto' && t.files[0] && ui.draft) { const f = t.files[0]; t.value = ''; readLabel(f); }
  else if (t.id === 'itemphoto' && t.files[0] && ui.draft) { const f = t.files[0], d = ui.draft; t.value = ''; (async () => { try { d.img = await upload(await jpeg(await loadImg(f), 900)); } catch (x) { sheetErr = why(x); } if (ui.draft === d) sheet(); })(); }
  else if (t.dataset.d && (t.tagName === 'SELECT' || t.type === 'color')) sheet();
});
document.addEventListener('focusout', e => { if (stale && e.target.closest('#main')) setTimeout(() => { if (stale) paint(); }, 150); });
document.addEventListener('error', e => { const id = e.target.dataset?.fb; if (!id) return; const i = items.find(i => i.id === id); if (i) e.target.outerHTML = G.svg(i, e.target.className); }, true);
$('dlg').addEventListener('cancel', e => { e.preventDefault(); close(); });
const route = () => { const h = location.hash.slice(1); if (TABS[h] && h !== ui.tab) { ui.tab = h; paint(); scrollTo(0, 0); } };
addEventListener('hashchange', route);
const start = s => { if (s && s.tab) ui = { ...ui, ...s }; else if (TABS[location.hash.slice(1)]) ui.tab = location.hash.slice(1); paint(); if (ui.sheet) sheet(); boot(); };
const hot = window.claude?.hot; hot?.snapshot?.(() => JSON.parse(JSON.stringify(ui)));
hot?.ready ? hot.ready(start) : start(hot?.data);
}
