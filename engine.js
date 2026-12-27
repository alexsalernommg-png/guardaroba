/* Motore dell'app: categorie, colore, abbinamenti, bucato. Nessun accesso alla pagina, così si può provare da solo. */
const Engine = (() => {
  // slot: posto nel look. f: formalità 1-5. w: calore 0-3. max: usi prima del lavaggio. kg: peso asciutto.
  const C = {
    camicia:   { l: 'Camicia', slot: 'top', f: 4, w: 1, max: 1, kg: .25, g: 'Sopra' },
    polo:      { l: 'Polo', slot: 'top', f: 3, w: 0, max: 1, kg: .25, g: 'Sopra' },
    tshirt:    { l: 'T-shirt', slot: 'top', f: 2, w: 0, max: 1, kg: .18, g: 'Sopra' },
    dolcevita: { l: 'Dolcevita', slot: 'top', f: 3, w: 2, max: 2, kg: .3, g: 'Sopra' },
    maglia:    { l: 'Maglione', slot: 'mid', f: 3, w: 2, max: 5, kg: .4, g: 'Strati' },
    cardigan:  { l: 'Cardigan', slot: 'mid', f: 3, w: 2, max: 5, kg: .45, g: 'Strati' },
    felpa:     { l: 'Felpa', slot: 'mid', f: 2, w: 2, max: 3, kg: .55, g: 'Strati' },
    giacca:    { l: 'Giacca / blazer', slot: 'mid', f: 5, w: 2, max: 15, kg: .8, g: 'Strati' },
    chino:     { l: 'Chino', slot: 'bottom', f: 3, w: 1, max: 3, kg: .5, g: 'Sotto' },
    pantaloni: { l: 'Pantaloni eleganti', slot: 'bottom', f: 4, w: 1, max: 5, kg: .5, g: 'Sotto' },
    jeans:     { l: 'Jeans', slot: 'bottom', f: 2, w: 1, max: 6, kg: .7, g: 'Sotto' },
    short:     { l: 'Bermuda', slot: 'bottom', f: 2, w: 0, max: 2, kg: .3, g: 'Sotto' },
    stringate: { l: 'Scarpe stringate', slot: 'shoes', f: 5, w: 1, max: 0, kg: 0, g: 'Scarpe' },
    mocassini: { l: 'Mocassini', slot: 'shoes', f: 4, w: 0, max: 0, kg: 0, g: 'Scarpe' },
    stivaletti:{ l: 'Stivaletti', slot: 'shoes', f: 3, w: 2, max: 0, kg: 0, g: 'Scarpe' },
    sneakers:  { l: 'Sneakers', slot: 'shoes', f: 2, w: 1, max: 0, kg: 0, g: 'Scarpe' },
    cappotto:  { l: 'Cappotto', slot: 'outer', f: 5, w: 3, max: 40, kg: 1.6, g: 'Fuori' },
    giubbotto: { l: 'Giubbotto / piumino', slot: 'outer', f: 2, w: 3, max: 30, kg: 1, g: 'Fuori' },
    trench:    { l: 'Trench / impermeabile', slot: 'outer', f: 4, w: 1, max: 30, kg: 1, g: 'Fuori' },
    cravatta:  { l: 'Cravatta', slot: 'tie', f: 5, w: 0, max: 0, kg: 0, g: 'Accessori' },
    cintura:   { l: 'Cintura', slot: 'belt', f: 3, w: 0, max: 0, kg: 0, g: 'Accessori' },
    tshirtsport:{ l: 'Maglia tecnica', slot: 'top', f: 1, w: 0, max: 1, kg: .15, g: 'Sport' },
    tuta:      { l: 'Pantaloni sportivi', slot: 'bottom', f: 1, w: 1, max: 1, kg: .35, g: 'Sport' },
    shortsport:{ l: 'Short sportivi', slot: 'bottom', f: 1, w: 0, max: 1, kg: .15, g: 'Sport' },
    antivento: { l: 'Giacca sportiva', slot: 'outer', f: 1, w: 1, max: 5, kg: .35, g: 'Sport' },
    running:   { l: 'Scarpe sportive', slot: 'shoes', f: 1, w: 0, max: 0, kg: 0, g: 'Sport' },
    camice:    { l: 'Camice', slot: 'med', f: 4, w: 0, max: 2, kg: .45, g: 'Lavoro' },
    divisa:    { l: 'Divisa sanitaria', slot: 'med', f: 3, w: 0, max: 1, kg: .35, g: 'Lavoro' },
    intimo:    { l: 'Intimo / calze', slot: '', f: 2, w: 0, max: 1, kg: .08, g: 'Accessori' },
    altro:     { l: 'Altro', slot: '', f: 2, w: 0, max: 3, kg: .3, g: 'Accessori' }
  };
  const GROUPS = ['Sopra', 'Strati', 'Sotto', 'Scarpe', 'Fuori', 'Sport', 'Lavoro', 'Accessori'];
  const OCC = {
    studio:   { l: 'Ambulatorio', top: ['camicia', 'polo'], mid: ['maglia', 'cardigan', 'giacca'], bottom: ['chino', 'pantaloni'], shoes: ['stringate', 'mocassini', 'stivaletti', 'sneakers'], outer: ['cappotto', 'trench', 'giubbotto'], f: 3.5 },
    casual:   { l: 'Casual', top: ['tshirt', 'polo', 'camicia', 'dolcevita'], mid: ['maglia', 'felpa', 'cardigan', 'giacca'], bottom: ['jeans', 'chino', 'short'], shoes: ['sneakers', 'stivaletti', 'mocassini'], outer: ['giubbotto', 'trench', 'cappotto'], f: 2.5 },
    formale:  { l: 'Formale', top: ['camicia'], mid: ['giacca'], bottom: ['pantaloni'], shoes: ['stringate', 'mocassini'], outer: ['cappotto', 'trench'], f: 4.7, needMid: true },
    sportivo: { l: 'Sportivo', top: ['tshirtsport'], mid: ['felpa'], bottom: ['tuta', 'shortsport'], shoes: ['running'], outer: ['antivento'], f: 1 }
  };
  const TEMP = { freddo: ['Freddo', 'Sotto i 10°'], fresco: ['Fresco', 'Da 10° a 17°'], mite: ['Mite', 'Da 18° a 24°'], caldo: ['Caldo', 'Da 25° in su'] };

  // ---------- colore (OKLCH: distanze simili a come le vede l'occhio) ----------
  const memo = new Map();
  function lch(hex) {
    if (memo.has(hex)) return memo.get(hex);
    const h = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#888888';
    const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    const o = { L, A, B, c: Math.hypot(A, B), h: (Math.atan2(B, A) * 180 / Math.PI + 360) % 360 };
    o.fam = family(o); memo.set(hex, o); return o;
  }
  function family({ L, c, h }) {
    if (L < .27 && c < .035) return 'nero';
    if (c < .022) return L > .93 ? 'bianco' : 'grigio';
    if (L > .93 && c < .04) return 'bianco';
    if (h > 225 && h < 295 && L < .42) return 'blu';
    if (h > 225 && h < 290 && c < .1) return 'denim';
    if (h > 30 && h < 112 && c < .1) return L > .7 ? 'beige' : 'marrone';
    return 'accento';
  }
  const dist = (a, b) => { const x = lch(a), y = lch(b); return Math.hypot(x.L - y.L, x.A - y.A, x.B - y.B); };
  const hueGap = (a, b) => { const d = Math.abs(a.h - b.h); return d > 180 ? 360 - d : d; };
  function pair(ha, hb) {
    const k = ha + hb; if (memo.has(k)) return memo.get(k);
    const a = lch(ha), b = lch(hb), dL = Math.abs(a.L - b.L), na = a.fam !== 'accento', nb = b.fam !== 'accento', f = [a.fam, b.fam].sort().join('+');
    let s;
    if (na && nb) {
      s = 82 + (dL >= .25 ? 12 : dL >= .12 ? 4 : -8);
      if (dist(ha, hb) < .06) s -= 8;                       // quasi uguali: sembra un completo sbagliato
      if (f === 'blu+nero') s -= 14;
      if (f === 'marrone+nero') s -= 12;
      if (f === 'beige+blu' || f === 'blu+grigio' || f === 'bianco+blu' || f === 'blu+denim' || f === 'blu+marrone') s += 4;
    } else if (na !== nb) s = 86 + (dL >= .2 ? 6 : 0) - ((na ? b : a).c > .19 ? 8 : 0);
    else {
      const d = hueGap(a, b);
      s = d < 40 ? 80 + (dL > .15 ? 6 : 0) : d >= 150 ? (Math.min(a.c, b.c) < .1 ? 84 : 66) : d >= 100 ? 64 : 58;
      if (a.c > .13 && b.c > .13) s -= 12;
    }
    memo.set(k, s); return s;
  }

  // ---------- look ----------
  const cat = i => C[i.cat] || C.altro;
  const form = i => i.formal || cat(i).f;
  const warm = i => i.peso === 'leggero' ? Math.min(cat(i).w, 1) : i.peso === 'pesante' ? Math.max(cat(i).w, 2) : cat(i).w;
  const plain = i => !i.pattern || i.pattern === 'tinta unita' || i.pattern === 'melange';
  const daysAgo = (iso, today) => iso ? Math.round((Date.parse(today + 'T12:00') - Date.parse(iso + 'T12:00')) / 864e5) : 999;
  const sig = ids => [...ids].sort().join('|');

  const suit = (a, b) => a.cat === 'giacca' && b.cat === 'pantaloni' && dist(a.hex, b.hex) < .025;
  function scoreLook(p, occ, today) {
    const { top, mid, bottom, shoes } = p, O = OCC[occ];
    const parts = [[top, bottom, 3], [bottom, shoes, 2]];
    if (mid) parts.push([mid, top, 2.5], [mid, bottom, 3]);
    let s = 0, w = 0, worst = 100;
    for (const [a, b, k] of parts) { const v = suit(a, b) ? 95 : pair(a.hex, b.hex); s += v * k; w += k; worst = Math.min(worst, v); }
    s = s / w * .75 + worst * .25;
    const all = [top, mid, bottom, shoes].filter(Boolean), fs = all.map(form);
    const spread = Math.max(...fs) - Math.min(...fs);
    if (spread > 2) s -= (spread - 2) * 9;
    s -= Math.abs(fs.reduce((a, b) => a + b, 0) / fs.length - O.f) * 6;
    const acc = all.map(i => lch(i.hex)).filter(x => x.fam === 'accento'), hues = [];
    for (const a of acc) if (!hues.some(h => hueGap(h, a) < 30)) hues.push(a);
    if (hues.length === 1) s += 3; if (hues.length > 2) s -= 14;
    const pat = all.filter(i => !plain(i));
    if (pat.length === 1) s += 3;
    if (pat.length === 2) s -= pat[0].pattern === pat[1].pattern ? 14 : 5;
    if (pat.length > 2) s -= 26;
    const sh = lch(shoes.hex).fam, bt = lch(bottom.hex).fam;
    if (sh === 'nero' && (bt === 'beige' || bt === 'marrone')) s -= 10;
    if (shoes.cat === 'sneakers' && sh === 'bianco') s += 3;
    if (occ === 'studio') {
      if (bottom.cat === 'jeans') s -= lch(bottom.hex).L < .42 ? 7 : 18;
      if (shoes.cat === 'sneakers') s -= plain(shoes) && lch(shoes.hex).fam !== 'accento' ? 10 : 18;
      const t = lch(top.hex); if (t.fam === 'denim' || (t.L > .75 && t.h > 200 && t.h < 280 && t.c > .02)) s += 4;
      if (mid && mid.cat === 'giacca') s -= 4;               // sotto il camice ingombra
    }
    if (occ === 'casual' && mid && mid.cat === 'giacca') s -= 5;
    for (const i of all) { const d = daysAgo(i.last, today); if (i !== shoes && d < 3) s -= (3 - d) * 3; if (i.fav) s += 1; }
    return s;
  }
  const midOk = (m, t) => m.cat === 'giacca' ? true : !(m.cat === 'cardigan' && t.cat === 'polo');

  const tip = (cat, name, colore, hex) => ({ id: 'consiglio-' + cat, cat, name: name + ' (consiglio, non in armadio)', colore, hex, pattern: 'tinta unita', status: 'clean', last: '', tip: true });
  const SHOES_TIP = { studio: tip('mocassini', 'Mocassini marroni', 'marrone scuro', '#5a3826'), casual: tip('sneakers', 'Sneakers bianche', 'bianco', '#f4f3ef'), formale: tip('stringate', 'Derby testa di moro', 'testa di moro', '#3f271b'), sportivo: tip('running', 'Scarpe da corsa', 'grigio', '#c9ccd1') };
  function candidates(items, occ, temp, must) {
    const O = OCC[occ], ok = items.filter(i => i.status !== 'dirty'), has = s => ok.filter(i => O[s].includes(i.cat));
    let top = has('top'), mid = has('mid'), bottom = has('bottom'), shoes = has('shoes');
    if (temp === 'caldo') { top = top.filter(i => warm(i) < 2); bottom = bottom.filter(i => i.peso !== 'pesante'); if (!O.needMid) mid = []; }
    else bottom = bottom.filter(i => !(['short'].includes(i.cat) && temp !== 'mite') && !(i.cat === 'shortsport' && temp === 'freddo'));
    if (temp === 'mite') top = top.filter(i => i.cat !== 'dolcevita');
    if (temp === 'freddo' && !mid.length && occ!=='studio') top = top.filter(i => !['polo'].includes(i.cat));
    if (temp !== 'caldo') bottom = bottom.filter(i => !(i.cat === 'chino' && i.peso === 'leggero' && temp === 'freddo'));
    const mids = O.needMid ? mid : temp === 'mite' ? [null, ...mid.filter(i => warm(i) < 3)] : temp === 'caldo' ? [null] : mid.length ? (['sportivo','studio'].includes(occ) ? [null, ...mid] : mid) : [null];
    // Nessuna scarpa in armadio: propone comunque il look con una scarpa consigliata, segnalata come tale
    if (!items.some(i => O.shoes.includes(i.cat))) shoes = SHOES_TIP[occ] ? [SHOES_TIP[occ]] : [];
    return { top, mids, bottom, shoes };
  }
  // La settimana segue la data locale del telefono, anche a cavallo di Capodanno.
  function monday(day) {
    const d=new Date(day+'T12:00:00Z');
    d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
    return d.toISOString().slice(0,10);
  }
  const combo=x=>sig([x.top.id,x.bottom.id]);
  const tone=i=>{const c=lch(i.hex);return c.fam==='accento'?'h'+Math.round(c.h/30)%12:c.fam;};
  const palette=x=>tone(x.top)+'/'+tone(x.bottom);
  function learn(history,x,occ,day,liked) {
    return [...history,{day,occ,liked,pair:combo(x),type:x.top.cat,colors:palette(x)}].slice(-300);
  }
  function tastes(history,occ,day) {
    const used=new Set(), pairs=new Map(), types=new Map(), colors=new Map();
    const add=(m,k,v)=>m.set(k,(m.get(k)||0)+v);
    const start=monday(day);
    for(const h of history){
      if(h.day>=start&&h.day<=day&&(h.liked||h.occ===occ))used.add(h.pair);
      if(h.occ!==occ)continue;
      add(pairs,h.pair,h.liked?5:-9);
      add(types,h.type,h.liked?1:-1);
      add(colors,h.colors,h.liked?2:-3);
    }
    const limit=(v,n)=>Math.max(-n,Math.min(n,v||0));
    return {used,points:x=>limit(pairs.get(combo(x)),12)+limit(types.get(x.top.cat),4)+limit(colors.get(palette(x)),6)};
  }
  function balanced(list){
    return list.filter(i=>!plain(i)).length<=1 && list.filter(i=>lch(i.hex).fam==='accento').length<=1;
  }
  function contrast(a,b){
    const x=lch(a.hex),y=lch(b.hex),gap=Math.abs(x.L-y.L);
    const tonal=x.fam===y.fam||[x.fam,y.fam].every(f=>['blu','denim'].includes(f));
    return suit(a,b)||a.hex.toLowerCase()===b.hex.toLowerCase()||gap>=(tonal ? .10 : .17);
  }
  function looks(items, { occ, temp, today, history = [], blocked = [], n = 12, must = null }) {
    const k = candidates(items, occ, temp), out = [], no = new Set(blocked), taste=tastes(history,occ,today);
    // limite di sicurezza per armadi molto grandi
    const cut = (a, m) => must && a.includes(must) ? [must] : a.length > m ? [...a].sort((x, y) => (daysAgo(y.last, today) - daysAgo(x.last, today))).slice(0, m) : a;
    const T = cut(k.top, 24), M = cut(k.mids, 18), B = cut(k.bottom, 16), S = cut(k.shoes, 10);
    for (const top of T) for (const mid of M) { if (mid && !midOk(mid, top)) continue;
      for (const bottom of B) for (const shoes of S) {
        const p = { top, mid, bottom, shoes };
        if (must && !Object.values(p).includes(must)) continue;
        if (no.has(sig([top, mid, bottom, shoes].filter(Boolean).map(i => i.id)))) continue;
        if(taste.used.has(combo(p))||!balanced(Object.values(p).filter(Boolean)))continue;
        if(!contrast(top,bottom)||mid&&!contrast(mid,bottom))continue;
        const preference=taste.points(p);
        const bonus=occ==='casual'&&top.cat==='tshirt'?4:top.cat==='polo'?3:0;
        out.push({...p,preference,score:scoreLook(p,occ,today)+preference+bonus});
      } }
    if(occ==='studio'&&['freddo','fresco'].includes(temp)){
      if(out.some(x=>x.mid)){
        for(let i=out.length-1;i>=0;i--)if(!out[i].mid)out.splice(i,1);
      }else for(const x of out)x.needsLayer=true;
    }
    out.sort((a, b) => b.score - a.score);
    if (n === Infinity) return out;
    // varietà: ogni proposta deve cambiare qualcosa di importante
    const pick = [];
    for (const lim of [1, 2, 3]) for (const x of out) {
      if (pick.length >= n) break; if (pick.includes(x)) continue;
      const last = pick.slice(-4);
      if (last.every(p => (p.top === x.top) + (p.bottom === x.bottom) + (!!x.mid && p.mid === x.mid) < lim)) pick.push(x);
    }
    return pick.map(x => finish(x, items, occ, temp));
  }
  function finish(x, items, occ, temp) {
    const ok = items.filter(i => i.status !== 'dirty'), O = OCC[occ], best = (list, f) => list.sort((a, b) => f(b) - f(a))[0] || null;
    if (temp === 'freddo' || temp === 'fresco') x.outer = best(ok.filter(i => O.outer.includes(i.cat) && !(temp === 'fresco' && warm(i) > 2 && ok.some(j => O.outer.includes(j.cat) && warm(j) < 3))), i => pair(i.hex, x.bottom.hex) + pair(i.hex, (x.mid || x.top).hex) - Math.abs(form(i) - O.f) * 4);
    if (occ !== 'sportivo' && x.shoes.cat !== 'sneakers' && x.bottom.cat !== 'short') x.belt = best(ok.filter(i => i.cat === 'cintura' && dist(i.hex, x.shoes.hex) < .2), i => -dist(i.hex, x.shoes.hex));
    if (occ === 'formale') x.tie = best(ok.filter(i => i.cat === 'cravatta'), i => pair(i.hex, x.top.hex) + pair(i.hex, x.mid.hex) - (!plain(i) && !plain(x.top) ? 12 : 0));
    if (occ === 'studio') x.med = ok.find(i => i.cat === 'camice') || null;
    for(const k of ['belt','tie','outer']){
      const item=x[k];
      if(!item)continue;
      if(k==='belt'&&lch(item.hex).fam!==lch(x.shoes.hex).fam ||
        !balanced([x.top,x.mid,x.bottom,x.shoes,...['belt','tie','outer'].slice(0,['belt','tie','outer'].indexOf(k)+1).map(j=>x[j])].filter(Boolean)))x[k]=null;
    }
    return x;
  }
  const parts = x => ['outer', 'mid', 'top', 'tie', 'bottom', 'belt', 'shoes', 'med'].map(k => x[k]).filter(Boolean);
  const core = x => sig([x.top, x.mid, x.bottom, x.shoes].filter(Boolean).map(i => i.id));

  function explain(x, occ) {
    const all = [x.mid, x.top, x.bottom, x.shoes].filter(Boolean), L = all.map(i => ({ i, ...lch(i.hex) })), acc = L.filter(o => o.fam === 'accento');
    const nm = i => (i.colore || cat(i).l).toLowerCase(), r = [];
    let scheme;
    if (x.mid && suit(x.mid, x.bottom)) { scheme = 'Abito'; r.push('Giacca e pantaloni dello stesso colore: è un abito solo se anche il tessuto è identico, controllalo alla luce naturale.'); }
    else if (!acc.length) {
      const fam = new Set(L.map(o => o.fam)), ls = [x.mid || x.top, x.bottom].map(i => lch(i.hex).L), gap = Math.abs(ls[0] - ls[1]);
      if ([...fam].some(f=>['blu','denim'].includes(f)) && fam.size <= 2 && [...fam].every(f => ['blu', 'denim', 'bianco'].includes(f))) { scheme = 'Tonale blu'; r.push('Resti nella stessa famiglia di blu e cambi solo la profondità: ordinato senza sforzo.'); }
      else if (gap >= .25) { scheme = 'Neutri a contrasto'; r.push(`Chiaro contro scuro: ${nm(x.mid || x.top)} e ${nm(x.bottom)} si staccano bene e la figura resta definita.`); }
      else { scheme = 'Neutri vicini'; r.push('Toni neutri vicini tra loro: look sobrio, in cui la differenza la fanno i tessuti.'); }
    } else if (acc.length === 1) { scheme = 'Neutri con un accento'; r.push(`Un solo colore protagonista, ${nm(acc[0].i)}. Tutto il resto fa da sfondo.`); }
    else {
      let d = 0; for (const a of acc) for (const b of acc) d = Math.max(d, hueGap(a, b));
      if (d < 40) { scheme = 'Colori analoghi'; r.push(`${nm(acc[0].i)} e ${nm(acc[1].i)} sono vicini sulla ruota dei colori, quindi si fondono.`); }
      else if (d >= 150) { scheme = 'Complementari'; r.push(`${nm(acc[0].i)} e ${nm(acc[1].i)} sono opposti sulla ruota dei colori: si accendono a vicenda.`); }
      else { scheme = 'Più colori'; r.push('Combinazione più audace: funziona se gli altri pezzi restano semplici.'); }
    }
    const pat = all.filter(i => !plain(i));
    if (pat.length === 1) r.push(`Una sola fantasia (${pat[0].pattern}), il resto in tinta unita.`);
    if (occ === 'studio' && x.top.cat !== 'dolcevita') r.push(lch(x.top.hex).fam === 'bianco' ? 'Sotto il camice il bianco su bianco è neutro: il colletto rigido fa la differenza.' : 'Il colletto colorato si stacca dal camice bianco e incornicia il viso.');
    if(x.needsLayer)r.push('Questa è la base per lo studio. Per il fresco manca uno strato caldo coordinato.');
    if(occ==='studio'&&!x.med)r.push('Indossa il camice sopra. Nessun camice pulito registrato.');
    if (x.belt) r.push('Cintura in tinta con le scarpe.');
    else if (occ !== 'sportivo' && ['stringate', 'mocassini', 'stivaletti'].includes(x.shoes.cat)) r.push(`Se metti la cintura, sceglila nel tono delle scarpe (${nm(x.shoes)}).`);
    return { scheme, why: r.map(s => s[0].toUpperCase() + s.slice(1)).join(' ') };
  }
  function missing(items, occ, temp) {
    const k = candidates(items, occ, temp), O = OCC[occ], m = [], or = a => a.slice(0, 2).map(c => C[c].l.toLowerCase()).join(' o ');
    if (!k.top.length) m.push(or(O.top)); if (!k.bottom.length) m.push(or(O.bottom)); if (!k.shoes.length) m.push(or(O.shoes)); if (O.needMid && !k.mids.length) m.push('giacca');
    return m;
  }

  // ---------- capsule consigliata ----------
  // p: priorità. q: come riconoscere un capo fatto bene.
  const CAP = [
    ['camicia', 'Camicia azzurra', 'azzurro', '#a9c4e4', 'tinta unita', 1, 'Stacca dal camice bianco e sta con ogni pantalone.', 'Popeline o oxford 100% cotone, doppio ritorto, cuciture fitte, colletto con stecche.'],
    ['chino', 'Chino blu navy', 'blu navy', '#22304d', 'tinta unita', 1, 'Il pantalone più versatile per l\'ambulatorio.', 'Gabardina di cotone con 2-3% di elastan, orlo pulito, tasche che non si aprono.'],
    ['mocassini', 'Mocassini marroni', 'marrone scuro', '#5a3826', 'tinta unita', 1, 'Comodi in piedi e più curati di una sneaker.', 'Pelle pieno fiore, suola cucita (Blake o Goodyear), fodera in pelle.'],
    ['sneakers', 'Sneakers bianche in pelle', 'bianco', '#f4f3ef', 'tinta unita', 1, 'Collegano casual e smart casual.', 'Pelle liscia, suola in gomma cucita, nessun logo vistoso.'],
    ['maglia', 'Maglione girocollo blu', 'blu navy', '#26324f', 'tinta unita', 1, 'Sta su camicia e T-shirt e copre dieci mesi l\'anno.', 'Lana merino 100%, filato ritorto a due capi, polsi che tornano in forma.'],
    ['camicia', 'Camicia bianca', 'bianco', '#f7f7f5', 'tinta unita', 2, 'Obbligatoria per il formale.', 'Popeline 100% cotone a trama fitta, non trasparente controluce.'],
    ['jeans', 'Jeans scuri dritti', 'indaco scuro', '#2b3a55', 'tinta unita', 2, 'Senza strappi né sbiaditure valgono come un chino nel tempo libero.', 'Denim 12-14 once, almeno 98% cotone, cuciture a catenella.'],
    ['chino', 'Chino beige', 'beige', '#c9b391', 'tinta unita', 2, 'Con il blu crea il contrasto più facile che ci sia.', 'Gabardina di cotone media, tono sabbia e non giallo.'],
    ['tshirt', 'T-shirt bianca', 'bianco', '#f6f6f4', 'tinta unita', 2, 'Base per tutto il casual.', 'Cotone pettinato 180-220 g/m², collo che non cede.'],
    ['giacca', 'Blazer blu destrutturato', 'blu navy', '#232f4a', 'tinta unita', 2, 'Trasforma un look da studio in uno da congresso.', 'Lana 100%, spalla morbida, mezza tela interna, bottoni in corno o corozo.'],
    ['pantaloni', 'Pantaloni in flanella grigi', 'grigio medio', '#7d8087', 'melange', 2, 'Con il blazer blu è lo spezzato classico.', 'Lana Super 100-120 o flanella, fodera al ginocchio, orlo regolabile.'],
    ['cintura', 'Cintura marrone', 'marrone scuro', '#54341f', 'tinta unita', 2, 'In tinta con i mocassini.', 'Un solo strato di cuoio pieno fiore, 3-3,5 cm.'],
    ['camicia', 'Camicia a righe azzurre', 'righe azzurre', '#bcd0ea', 'righe', 3, 'Una fantasia discreta sotto un maglione in tinta unita.', 'Righe allineate su spalla e taschino.'],
    ['maglia', 'Maglione grigio', 'grigio', '#9a9ca1', 'melange', 3, 'Alternativa neutra al blu.', 'Merino o lana-cashmere, trama compatta.'],
    ['maglia', 'Maglione bordeaux', 'bordeaux', '#6d2436', 'tinta unita', 3, 'L\'accento più facile su blu e grigio.', 'Merino, tintura uniforme su polsi e collo.'],
    ['stringate', 'Derby testa di moro', 'testa di moro', '#3f271b', 'tinta unita', 3, 'Per cerimonie e congressi, più facili delle nere.', 'Pelle pieno fiore, lavorazione Goodyear o Blake, risuolabili.'],
    ['cappotto', 'Cappotto blu o cammello', 'cammello', '#b48a5a', 'tinta unita', 3, 'Copre la giacca e alza il livello di tutto.', 'Almeno 80% lana, oltre 500 g/m², lunghezza a metà coscia o ginocchio.'],
    ['polo', 'Polo blu', 'blu navy', '#27375a', 'tinta unita', 3, 'L\'estate in ambulatorio senza rinunciare al colletto.', 'Piqué di cotone, colletto in maglia che sta su.'],
    ['trench', 'Impermeabile leggero', 'blu scuro', '#2a3446', 'tinta unita', 3, 'In Liguria piove: serve per visite domiciliari e mezze stagioni.', 'Cuciture nastrate, colonna d\'acqua oltre 10.000 mm.'],
    ['tshirt', 'T-shirt blu', 'blu navy', '#28344f', 'tinta unita', 3, 'Sotto felpa o camicia aperta.', 'Cotone pettinato, spalla rinforzata.'],
    ['felpa', 'Felpa grigia', 'grigio chiaro', '#b9bbbe', 'melange', 4, 'Senza logo si porta anche fuori dalla palestra.', 'Cotone garzato oltre 300 g/m².'],
    ['pantaloni', 'Pantaloni blu da abito', 'blu navy', '#232f4a', 'tinta unita', 4, 'Con il blazer dello stesso tessuto hai anche l\'abito.', 'Stessa pezza del blazer: comprali insieme.'],
    ['stivaletti', 'Stivaletti in suede', 'cuoio', '#7a5236', 'tinta unita', 4, 'Da autunno a primavera con jeans e chino.', 'Suede pieno, suola in gomma cucita.'],
    ['cravatta', 'Cravatta bordeaux', 'bordeaux', '#642033', 'tinta unita', 4, 'Una sola, giusta con blu e grigio.', 'Seta o lana, tre pieghe o sette pieghe, larghezza 7,5-8 cm.']
  ].map(([cat, name, colore, hex, pattern, p, why, q], n) => ({ id: 'cap' + n, cat, name, colore, hex, pattern, p, why, q }));

  function gaps(items, today) {
    const own = items.map(i => ({ ...i, status: 'clean', last: '' }));
    const todo = CAP.filter(c => !own.some(i => i.cat === c.cat && dist(i.hex, c.hex) < .13 && plain(i) === plain(c)));
    return todo.map(c => {
      let unlock = 0;
      for (const [occ, temp] of [['studio', 'mite'], ['casual', 'mite'], ['formale', 'fresco']]) {
        if (!['top', 'mid', 'bottom', 'shoes'].includes(C[c.cat].slot) || !OCC[occ][C[c.cat].slot].includes(c.cat)) continue;
        unlock += looks([...own, c], { occ, temp, today, n: Infinity, must: c }).filter(x => x.score >= 78).length;
      }
      return { ...c, unlock };
    }).sort((a, b) => items.length < 6 ? a.p - b.p : (b.unlock - 8 * b.p) - (a.unlock - 8 * a.p));
  }

  // ---------- cura e bucato ----------
  const has = (i, re) => re.test((i.material || '').toLowerCase());
  const DELICATE = /lana|merino|cashmere|cachemire|seta|alpaca|mohair|angora|wool|silk/;
  const SYNTH = /poliest|poliamm|nylon|elastan 1\d|tecnic|gore|acril/;
  function defaultCare(i) {
    const base = { wash: '30', gentle: 0, tumble: 'no', iron: 2, bleach: 'no', src: 'stima' }, c = i.cat, s = C[c] ? C[c].slot : '';
    if (s === 'shoes' || s === 'belt') return { ...base, wash: 'no', iron: 0 };
    if (['giacca', 'cappotto', 'cravatta'].includes(c) || (c === 'pantaloni' && (!i.material || has(i, DELICATE)))) return { ...base, wash: 'secco', iron: 1 };
    if (has(i, DELICATE) || (c === 'maglia' && !i.material) || (c === 'dolcevita' && !i.material) || (c === 'cardigan' && !i.material)) return { ...base, wash: 'mano', gentle: 2, iron: 1 };
    if (C[c] && C[c].g === 'Sport') return { ...base, gentle: 1, iron: 0 };
    if (c === 'giubbotto' || c === 'trench') return { ...base, gentle: 2, iron: 0 };
    if (s === 'med') return { ...base, wash: '60', tumble: 'bassa', iron: 3, bleach: 'ossigeno' };
    if (c === 'intimo') return { ...base, wash: '40', iron: 0 };
    if (lch(i.hex).fam === 'bianco' && !has(i, SYNTH)) return { ...base, wash: '40', iron: 3 };
    if (c === 'jeans') return { ...base, iron: 2 };
    return base;
  }
  function care(i) {
    const o=i.labelCare||{}, c={...defaultCare(i),...i.care,...o};
    if(Object.keys(o).length){
      c.src=['wash','bleach','iron','tumble'].every(k=>o[k]!=null)?'etichetta':'stima';
      if(c.wash==='secco'&&c.dry==='no')c.wash='no';
    }
    return c;
  }
  const LOADS = {
    med:    { l: 'Camici e divise', prog: 'Cotone', cap: 1, goal: 60, rpm: 1200, det: 'Detersivo in polvere per bianchi, con ossigeno attivo se l\'etichetta lo consente.', tips: ['Carico separato, mai con i vestiti di casa.', 'Evita il programma Eco: può lavare sotto la temperatura indicata.', 'Asciuga del tutto. Segui il protocollo di lavoro.'] },
    bianchi:{ l: 'Bianchi', prog: 'Cotone', cap: 1, goal: 40, rpm: 1000, det: 'Polvere per bianchi.', tips: ['Tratta colletti e polsi prima del lavaggio.', 'Solo bianco pieno: un capo colorato basta a ingrigire tutto.'] },
    chiari: { l: 'Colorati chiari', prog: 'Misti', cap: .6, goal: 30, rpm: 1000, det: 'Liquido per colorati.', tips: ['Abbottona i colletti e sbottona i polsi.'] },
    scuri:  { l: 'Scuri e jeans', prog: 'Misti', cap: .6, goal: 30, rpm: 800, det: 'Liquido per capi scuri.', tips: ['Tutto al rovescio, zip e bottoni chiusi.', 'I capi nuovi scuri stingono: il primo lavaggio falli da soli.'] },
    sport:  { l: 'Sport e tecnici', prog: 'Sintetici o Sport', cap: .4, goal: 30, rpm: 800, det: 'Poco liquido delicato, niente ammorbidente.', tips: ['L\'ammorbidente chiude i pori del tessuto e trattiene gli odori.', 'Lavali presto: il sudore fermo nella cesta lascia odore.'] },
    lana:   { l: 'Lana e delicati', prog: 'Lana / a mano', cap: .25, goal: 30, rpm: 600, det: 'Detersivo per lana, senza enzimi.', tips: ['Usa i sacchetti a rete.', 'Per la lana preferisci il piano, salvo diverse indicazioni in etichetta.'] },
    secco:  { l: 'Da portare in tintoria', out: true, tips: ['Una spazzolata e una notte all\'aria spesso bastano e allungano la vita del capo.'] },
    verifica:{l:'Camici e divise da verificare',out:true,tips:['Controlla la vaschetta sull’etichetta prima di scegliere la temperatura.']},
    mano: {l:'Lavaggio a mano',out:true,tips:['Niente lavatrice. Non torcere il tessuto.']},
    no: { l:'Non lavare in acqua',out:true,tips:['Verifica i simboli di pulizia professionale prima di procedere.'] }
  };
  function groupOf(i) {
    const k = care(i), L = lch(i.hex);
    if (k.wash === 'secco') return 'secco'; if (k.wash === 'no') return 'no';
    if(k.wash==='mano')return 'mano';
    if (C[i.cat] && C[i.cat].slot === 'med') return i.labelCare?.wash||i.care?.src==='etichetta'?'med':'verifica';
    if(has(i,DELICATE)&&!(i.materialEstimate&&i.labelCare?.wash))return 'lana';
    if ((C[i.cat] && C[i.cat].g === 'Sport') || i.cat === 'giubbotto' || i.cat === 'trench') return 'sport';
    if (i.cat === 'jeans') return 'scuri';
    if (L.fam === 'bianco' && plain(i)) return 'bianchi';
    return L.L > .62 ? 'chiari' : 'scuri';
  }
  function plan(dirty, { kg = 8, dryer = false } = {}) {
    const by = {}; for (const i of dirty) (by[groupOf(i)] = by[groupOf(i)] || []).push(i);
    const weight = a => a.reduce((s, i) => s + (cat(i).kg || .3), 0);
    const bleeds = i => !i.washes && lch(i.hex).fam !== 'bianco' && (i.cat === 'jeans' || lch(i.hex).c > .1 || lch(i.hex).L < .35) && i.isNew;
    const news = [];
    // un capo nuovo che può stingere si lava da solo
    for (const g of ['chiari', 'scuri']) if (by[g]) { news.push(...by[g].filter(bleeds)); by[g] = by[g].filter(i => !bleeds(i)); if (!by[g].length) delete by[g]; }
    const res = [];
    const push = (g, items, extra = {}) => {
      const D = LOADS[g], cs = items.map(care);
      const tips=[...(extra.tips||[]),...D.tips];
      const guess=cs.filter(c=>c.src==='stima').length;
      items.forEach((i,j)=>{
        const c=cs[j], n=c.natural?.split('-')[0];
        if(n)tips.push(i.name+' · '+({line:'Appeso',drip:'Appeso gocciolante',flat:'In piano',wet:'In piano gocciolante'})[n]+(c.natural.endsWith('-s')?' all’ombra':''));
        if(c.dry||c.wet)tips.push(i.name+' · '+[['Secco',c.dry],['Trattamento professionale ad acqua',c.wet]].filter(a=>a[1]).map(([l,v])=>l+' '+(v==='no'?'vietato':v[0]+(v[1]==='2'?' molto delicato':v[1]?' delicato':''))).join(' · '));
        if(D.out&&cat(i).slot==='med')tips.push('Tieni separato il capo sanitario e verifica il protocollo di lavoro.');
      });
      if(D.out)return res.push({g,items,title:D.l,out:true,tips,fill:0,guess});
      const t=Math.min(D.goal,...cs.map(c=>+c.wash||30)), max=kg*D.cap,w=weight(items);
      if(g==='med'&&t<60)tips.unshift('Limite di '+t+'°. Verifica il protocollo sanitario prima del lavaggio.');
      if(cs.some(c=>c.tumble==='no'))tips.push('Non usare l’asciugatrice per '+items.filter(i=>care(i).tumble==='no').map(i=>i.name).join(', ')+'.');
      if(cs.some(c=>c.bleach==='no'))tips.push('Usa un detersivo senza sbiancanti. Niente candeggio.');
      else if(cs.some(c=>c.bleach==='ossigeno'))tips.push('Solo candeggio all’ossigeno, niente cloro.');
      if(cs.some(c=>c.gentle===2))tips.push('Usa un ciclo molto delicato.');
      const noT = items.filter(i => care(i).tumble === 'no'||care(i).natural), gentle = Math.max(...cs.map(c => c.gentle || 0));
      const iron = items.filter(i => care(i).iron > 0).length;
      res.push({ g, items, title: extra.title || D.l, prog: D.prog + (gentle && !['lana', 'sport'].includes(g) ? ' delicato' : ''), temp: t, rpm: gentle > 1 ? Math.min(600, D.rpm) : gentle ? Math.min(800, D.rpm) : D.rpm, det: cs.some(c=>c.bleach==='no')&&['med','bianchi'].includes(g)?'Detersivo senza sbiancanti.':D.det, tips,
        dry: cs.some(c=>c.natural)?'Segui le indicazioni per capo. Stendi gli altri.' : !dryer ? (g === 'lana' ? 'In piano' : 'Stendi, scuri al rovescio') : noT.length === items.length ? 'Niente asciugatrice' : noT.length ? `Asciugatrice, tranne: ${noT.map(i => i.name).join(', ')}` : 'Asciugatrice a bassa temperatura',
        iron, w, max, fill: Math.min(1, w / max), guess });
    };
    for (const g of ['med', 'bianchi', 'chiari', 'scuri', 'sport', 'lana', 'verifica', 'mano', 'secco', 'no']) if (by[g] && by[g].length) {
      const cap = LOADS[g].out ? Infinity : kg * LOADS[g].cap, bins = [];
      for (const i of by[g].sort((a, b) => cat(b).kg - cat(a).kg)) { const b = bins.find(b => (g!=='med'||Math.min(60,+care(b[0]).wash)===Math.min(60,+care(i).wash)) && weight(b) + cat(i).kg <= cap); b ? b.push(i) : bins.push([i]); }
      for (const b of bins) push(g, b);
    }
    for (const i of news) push(lch(i.hex).L > .62 ? 'chiari' : 'scuri', [i], { title: 'Primo lavaggio: ' + i.name, tips: ['Capo nuovo che può stingere: questa volta da solo.'] });
    return res.sort((a, b) => !!a.out - !!b.out || b.fill - a.fill);
  }
  return { learn, monday, combo, C, GROUPS, OCC, TEMP, CAP, LOADS, lch, pair, dist, looks, parts, core, explain, missing, gaps, care, defaultCare, plan, groupOf, cat, sig };
})();
if (typeof module !== 'undefined') module.exports = Engine;
