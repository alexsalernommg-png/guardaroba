/* Disegni dei capi nel loro colore reale. Riquadro 100x110 per ogni capo. */
const Garments = (() => {
  const mix = (hex, amt) => { const t = amt < 0 ? 0 : 255, k = Math.abs(amt); return '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + t * k).toString(16).padStart(2, '0')).join(''); };
  const LONG = 'M36 9 Q50 16 64 9 L79 17 Q87 24 89 40 L96 86 L83 90 L75 46 L76 102 Q50 107 24 102 L25 46 L17 90 L4 86 L11 40 Q13 24 21 17 Z';
  const SHORT = 'M36 9 Q50 18 64 9 L80 17 L97 43 L81 52 L75 42 L76 102 Q50 106 24 102 L25 42 L19 52 L3 43 L20 17 Z';
  const COAT = 'M37 6 L50 12 L63 6 L78 13 Q86 20 88 36 L94 82 L82 85 L76 44 L80 108 L20 108 L24 44 L18 85 L6 82 L12 36 Q14 20 22 13 Z';
  const LEGS = 'M27 6 L73 6 Q77 40 79 106 L57 107 L50 40 L43 107 L21 106 Q23 40 27 6 Z';
  const SHORTS = 'M25 22 L75 22 Q80 50 83 80 L54 83 L50 50 L46 83 L17 80 Q20 50 25 22 Z';
  const lines = (d, c, w = 1.3, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`;
  const shoe = (k, hex, d, l) => {
    const one = (dx, dy) => { const t = `translate(${dx} ${dy})`;
      if (k === 'stivaletti') return `<g transform="${t}"><path d="M12 8 L38 8 L39 30 Q60 34 74 42 Q80 46 79 52 L10 52 Q9 28 12 8Z" fill="${hex}"/><path d="M24 14 L38 12 L39 30 L28 34Z" fill="${d}" opacity=".55"/><path d="M9 51 L80 51 L80 56 L9 56Z" fill="#2c231d"/></g>`;
      const white = k === 'sneakers' || k === 'running';
      return `<g transform="${t}"><path d="M10 26 Q12 18 20 21 Q30 27 38 17 L46 17 Q56 32 74 36 Q82 39 81 48 L10 48Z" fill="${hex}"/><path d="M10 26 Q12 18 20 21 L25 48 L10 48Z" fill="${d}" opacity=".5"/>${k === 'mocassini' ? lines('M40 22 Q50 33 64 36 M36 27 L52 24', d, 2) : lines('M42 24 L50 20 M46 29 L54 25 M51 33 L59 29', white ? d : l, 2)}${k === 'running' ? lines('M24 42 Q42 40 60 30', l, 3) : ''}<path d="M9 47 L82 47 Q83 ${white ? 55 : 51} 78 ${white ? 55 : 51} L11 ${white ? 55 : 51}Z" fill="${white ? '#fbfaf7' : '#2a201a'}" stroke="${white ? '#c9c5bd' : 'none'}" stroke-width=".8"/></g>`; };
    return one(14, 4) + one(3, 46);
  };
  let uid = 0;
  function draw(i) {
    const hex = /^#[0-9a-f]{6}$/i.test(i.hex) ? i.hex : '#8a8a8a', dark = parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16) < 260;
    const d = mix(hex, -.2), dd = mix(hex, dark ? .28 : -.34), l = mix(hex, .28), k = i.cat, id = 'g' + (++uid);
    const pat = { righe: `<path d="M3 0V8" stroke="${dd}" stroke-width="1.4"/>`, quadri: `<path d="M4 0V12M0 4H12" stroke="${dd}" stroke-width="2.2" opacity=".6"/>`, melange: `<circle cx="1" cy="1" r=".6" fill="${l}" opacity=".45"/><circle cx="3.500" cy="3.500" r=".6" fill="${d}" opacity=".6"/>`, fantasia: `<circle cx="3" cy="3" r="1.8" fill="${dd}"/><circle cx="9" cy="9" r="1.8" fill="${l}"/>` }[i.pattern];
    const sz = { righe: 6, quadri: 12, melange: 5, fantasia: 12 }[i.pattern];
    const def = pat ? `<pattern id="${id}" width="${sz}" height="${sz}" patternUnits="userSpaceOnUse">${pat}</pattern>` : '';
    const base = (p, sh = '') => `<path d="${p}" transform="translate(2.5 3.5)" fill="#000" opacity=".2"/><path d="${p}" fill="${hex}"/>${pat ? `<path d="${p}" fill="url(#${id})"/>` : ''}<clipPath id="c${id}"><path d="${p}"/></clipPath><g clip-path="url(#c${id})"><path d="M66 0 L110 0 L110 112 L70 112 Q62 60 66 0Z" fill="${d}" opacity=".45"/>${sh}</g>`;
    const collar = `<path d="M36 9 L50 24 L41 30 L31 12Z" fill="${l}" stroke="${dd}" stroke-width=".9"/><path d="M64 9 L50 24 L59 30 L69 12Z" fill="${l}" stroke="${dd}" stroke-width=".9"/>`;
    const dots = (x, y0, n, st) => Array.from({ length: n }, (_, j) => `<circle cx="${x}" cy="${y0 + j * st}" r="1.3" fill="${dd}"/>`).join('');
    const arms = lines('M25 46 L24 34 M75 46 L76 34', dd, 1.1, .7), rib = lines('M24 97 Q50 102 76 97 M5 81 L18 85 M95 81 L82 85', dd, 1.1, .7);
    const neck = `<path d="M36 9 Q50 25 64 9 Q50 16 36 9Z" fill="${dd}"/>`;
    const lapel = `<path d="M37 6 L50 52 L30 34 L33 24 L27 20Z" fill="${l}" stroke="${dd}" stroke-width=".8"/><path d="M63 6 L50 52 L70 34 L67 24 L73 20Z" fill="${d}" stroke="${dd}" stroke-width=".8"/>`;
    const D = {
      camicia: () => base(LONG) + arms + lines('M50 24 L50 104 M4 82 L17 86 M96 82 L83 86', dd, 1.1, .8) + dots(50, 36, 6, 12) + collar,
      polo: () => base(SHORT) + lines('M50 24 L50 46 M20 50 L25 44 M80 50 L75 44', dd, 1.1, .8) + dots(50, 32, 2, 8) + collar,
      tshirt: () => base(SHORT) + neck + lines('M25 42 L25 32 M75 42 L75 32 M24 98 Q50 102 76 98', dd, 1.1, .6),
      tshirtsport: () => base(SHORT, `<path d="M0 0 L30 0 L24 110 L0 110Z" fill="${l}" opacity=".6"/>`) + neck,
      dolcevita: () => base(LONG) + `<path d="M37 2 Q50 6 63 2 L64 13 Q50 20 36 13Z" fill="${l}" stroke="${dd}" stroke-width=".9"/>` + arms + rib,
      maglia: () => base(LONG) + neck + arms + rib + lines('M24 93 Q50 98 76 93', dd, .9, .5),
      cardigan: () => base(LONG) + `<path d="M37 8 L50 48 L63 8 Q50 14 37 8Z" fill="${mix(hex, -.45)}"/>` + arms + rib + lines('M50 48 L50 104', dd) + dots(53, 54, 4, 13),
      felpa: () => base(LONG) + `<path d="M33 10 Q50 -6 67 10 Q62 28 50 30 Q38 28 33 10Z" fill="${d}" stroke="${dd}" stroke-width=".9"/><path d="M40 12 Q50 4 60 12 Q56 22 50 23 Q44 22 40 12Z" fill="${mix(hex, -.45)}"/>` + arms + rib + lines('M34 90 L38 72 L62 72 L66 90', dd),
      giacca: () => base(LONG) + `<path d="M37 7 L50 52 L63 7 Q50 13 37 7Z" fill="${mix(hex, -.5)}"/>` + arms + lapel + lines('M50 52 L50 104 M29 76 L41 77 M59 77 L71 76 M59 40 L68 38', dd) + dots(47, 60, 2, 12),
      cappotto: () => base(COAT) + lapel + arms + lines('M50 52 L50 108 M27 74 L40 78 M60 78 L73 74', dd) + dots(46, 58, 3, 14),
      trench: () => base(COAT) + lapel + arms + `<path d="M22 60 L78 60 L79 67 L21 67Z" fill="${dd}" opacity=".7"/>` + lines('M50 67 L50 108', dd) + dots(42, 48, 1, 0) + dots(58, 48, 1, 0),
      giubbotto: () => base(LONG) + `<path d="M36 5 Q50 10 64 5 L65 17 Q50 22 35 17Z" fill="${l}"/>` + lines('M24 34 Q50 40 76 34 M24 50 Q50 56 76 50 M24 66 Q50 72 76 66 M24 82 Q50 88 76 82 M9 54 L22 57 M7 70 L19 73 M91 54 L78 57 M93 70 L81 73 M50 18 L50 104', dd, 1.6, .75),
      antivento: () => base(LONG, `<path d="M0 0 L100 0 L100 40 L0 40Z" fill="${l}" opacity=".6"/>`) + lines('M50 14 L50 104', dd, 1.6),
      camice: () => base(COAT) + lapel + arms + lines('M50 52 L50 108 M27 74 L41 74 L41 90 L27 90Z M59 74 L73 74 L73 90 L59 90Z M59 36 L70 36 L70 48 L59 48Z', dd) + dots(46, 60, 3, 14),
      divisa: () => base(SHORT) + `<path d="M37 9 L50 32 L63 9 Q50 14 37 9Z" fill="${dd}"/>` + lines('M56 48 L69 48 L69 62 L56 62Z M30 78 L44 78 L44 96 M56 78 L70 78', dd),
      jeans: () => base(LEGS) + lines('M27 13 L73 13 M50 13 L50 34 M29 14 Q32 24 26 28 M71 14 Q68 24 74 28 M23 100 L43 101 M57 101 L77 100', '#c98a4b', 1.3, .9),
      chino: () => base(LEGS) + lines('M27 13 L73 13 M50 13 L50 34 M33 14 L27 32 M67 14 L73 32', dd),
      pantaloni: () => base(LEGS) + lines('M27 13 L73 13 M50 13 L50 34 M34 14 L28 32 M66 14 L72 32 M37 16 L33 104 M63 16 L67 104', dd, 1.1, .85),
      tuta: () => base(LEGS, `<path d="M18 0 L30 0 L26 110 L14 110Z" fill="${l}"/>`) + lines('M27 13 L73 13 M46 13 L45 26 M54 13 L55 24 M22 98 L43 99 M57 99 L78 98', dd),
      short: () => base(SHORTS) + lines('M25 29 L75 29 M50 29 L50 48 M33 30 L27 44 M67 30 L73 44', dd),
      shortsport: () => base(SHORTS, `<path d="M10 0 L28 0 L22 110 L8 110Z" fill="${l}"/>`) + lines('M25 29 L75 29 M47 30 L46 42 M53 30 L54 40', dd),
      cravatta: () => base('M43 8 L57 8 L55 20 L64 88 L50 104 L36 88 L45 20Z') + lines('M45 20 L55 20', dd),
      cintura: () => `<circle cx="50" cy="56" r="33" fill="none" stroke="#000" opacity=".2" stroke-width="10" transform="translate(2.5 3.5)"/><circle cx="50" cy="56" r="33" fill="none" stroke="${hex}" stroke-width="10"/><circle cx="50" cy="56" r="29.5" fill="none" stroke="${d}" stroke-width="2"/><rect x="40" y="14" width="20" height="18" rx="2.5" fill="none" stroke="#cfcabd" stroke-width="3.4"/>`,
      intimo: () => base('M34 8 L58 8 L58 56 Q74 66 80 78 Q82 92 66 92 Q48 88 36 72 Q33 66 34 56Z') + lines('M34 17 L58 17', dd),
      altro: () => base('M50 26 L92 66 Q94 74 86 74 L14 74 Q6 74 8 66Z') + lines('M50 26 Q50 18 56 16 Q58 8 50 8 Q44 9 44 14', dd, 2.4)
    };
    if (['stringate', 'mocassini', 'stivaletti', 'sneakers', 'running'].includes(k)) return shoe(k, hex, k === 'sneakers' ? mix(hex, -.22) : d, l);
    return (def ? `<defs>${def}</defs>` : '') + (D[k] || D.altro)();
  }
  const svg = (i, cls = '') => `<svg class="${cls}" viewBox="0 0 100 112" aria-hidden="true">${draw(i)}</svg>`;
  // composizione "stesa sul letto" di un look
  function board(x) {
    const at = (i, X, Y, s, r = 0) => i ? `<g transform="translate(${X} ${Y}) scale(${s}) rotate(${r} 50 55)">${draw(i)}</g>` : '';
    const o = x.outer, m = x.mid, left = o || m, w = 360;
    let g;
    if (o && m) g = at(o, 8, 8, 1.62, -4) + at(x.top, 208, 4, 1.4, 4) + at(m, 122, 66, 1.5, -2) + at(x.bottom, 26, 200, 1.62, 3);
    else if (left) g = at(x.top, 170, 6, 1.68, 5) + at(left, 16, 22, 1.78, -4) + at(x.bottom, 40, 200, 1.62, 3);
    else g = at(x.top, 30, 10, 1.95, -4) + at(x.bottom, 176, 128, 2, 4);
    g += left ? at(x.shoes, 218, 268, 1.12) : at(x.shoes, 40, 262, 1.15);
    if (x.belt) g += left ? at(x.belt, 190, 226, .6) : at(x.belt, 262, 24, .8);
    if (x.tie) g += at(x.tie, 268, 158, 1.02, 8);
    return `<svg class="board" viewBox="0 0 ${w} 392" role="img" aria-label="Il look steso">${g}</svg>`;
  }
  return { svg, board };
})();
