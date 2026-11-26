/* Ordtrening: ordkort, quiz med poeng, fyll inn, memory, ordsøk, kryssord, gjett ordet, stokk om og sett inn ordet (26.11.2026).
   Ordene ligger i <script type="application/json" id="ordtrening"> på sida: [{o, f, s, dk, t}] */
(function () {
  'use strict';
  const SPRAK = { ar: 'Arabisk', ti: 'Tigrinja', ckb: 'Sorani', prs: 'Dari', ps: 'Pashto' };
  const RTL = { ar: 1, ckb: 1, prs: 1, ps: 1 };
  const LAGER = 'fov_ordtrening_v1';
  let lager = {}; try { lager = JSON.parse(localStorage.getItem(LAGER) || '{}') || {}; } catch (e) {}
  const lagre = () => { try { localStorage.setItem(LAGER, JSON.stringify(lager)); } catch (e) {} };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const stokk = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const kjerne = o => o.replace(/^(en|et|ei|å)\s+/i, '').trim();
  const enkelt = o => { const k = kjerne(o).toLowerCase(); return /^[a-zæøåé]{3,13}$/.test(k) ? k.replace('é', 'e') : null; };
  const kort = f => f.length > 90 ? f.slice(0, f.lastIndexOf(' ', 88)) + ' …' : f;


  // ---------------------------------------------------------------- lyd
  let stemme = null;
  function finnStemme() { const v = (window.speechSynthesis && speechSynthesis.getVoices()) || []; stemme = v.find(x => /^(nb|no|nn)(-|_|$)/i.test(x.lang)) || null; }
  if (window.speechSynthesis) { finnStemme(); speechSynthesis.onvoiceschanged = finnStemme; }
  function siTale(t) {
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'nb-NO'; if (stemme) u.voice = stemme; u.rate = .85; speechSynthesis.speak(u);
  }
  // 27.10.2026: fagord som er lest inn (lyd/<id>.mp3, samme filer som Lytt bruker) spilles av i stedet for nettleserstemmen
  const rotSti = () => /\/(matematikk|naturfag|samfunnsfag)\/[^\/]*$/.test(location.pathname) ? '../' : '';
  let innlest = null, spiller = null;
  if (location.protocol !== 'file:' && window.fetch) fetch(rotSti() + 'lyd/lyd.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { if (j && j.filer) innlest = new Set(j.filer); }).catch(() => {});
  const ORDMAP = {};
  async function lydId(t) { const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(t)); return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('').slice(0, 16); }
  async function si(t) {
    if (spiller) { spiller.pause(); spiller = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
    const hel = ORDMAP[String(t).toLowerCase()] || t;
    try {
      if (innlest && window.crypto && crypto.subtle) {
        const id = await lydId(hel);
        if (innlest.has(id)) { spiller = new Audio(rotSti() + 'lyd/' + id + '.mp3'); await spiller.play(); return; }
      }
    } catch (e) {}
    siTale(t);
  }
  const lydKnapp = t => `<button class="ot-lyd" data-si="${esc(t)}" title="Hør" aria-label="Hør">🔊</button>`;
  let aktivRot = null;

  // ---------------------------------------------------------------- én ordtrening (hel side, oppsummering eller ett delkapittel)
  function monter(rot, ALLE, valg = {}) {
  const KAP = valg.kap, FAG = valg.fag, kompakt = !!valg.kompakt;
  ALLE.forEach(x => { ORDMAP[kjerne(x.o).toLowerCase()] = x.o; ORDMAP[x.o.toLowerCase()] = x.o; });
  const $ = id => rot.querySelector('#' + id);
  let dkValg = valg.dk || 'alle', modus = valg.modus || 'kort', sprak = lager.sprak || '';
  const harSprak = ALLE.some(x => x.t);
  const dkListe = [...new Set(ALLE.map(x => x.dk))];
  if (!valg.dk && valg.startDk && dkListe.includes(valg.startDk)) dkValg = valg.startDk;
  const ord = () => dkValg === 'alle' ? ALLE : ALLE.filter(x => x.dk === dkValg);
  rot.classList.add('ot-rot');
  rot.addEventListener('click', e => { const b = e.target.closest('[data-si]'); if (b) { e.stopPropagation(); si(b.dataset.si); } });
  rot.addEventListener('pointerdown', () => { aktivRot = rot; });
  rot.addEventListener('focusin', () => { aktivRot = rot; });

  // ---------------------------------------------------------------- ramme
  const MODUS = [['kort', '🃏', 'Ordkort'], ['quiz', '⏱', 'Quiz'], ['fyll', '✎', 'Fyll inn'], ['memory', '◫', 'Memory'],
    ['ordsok', '🔍', 'Ordsøk'], ['kryss', '✚', 'Kryssord'], ['gjett', '?', 'Gjett ordet'], ['stokk', '🔀', 'Stokk om'], ['luke', '📝', 'Sett inn ordet']];
  const SPILL = [['labyrint', '🌀', 'Labyrint'], ['skyt', '🚀', 'Skyt riktig svar'], ['kapp', '🏁', 'Kappløp']];
  rot.innerHTML = `
    <div class="ot-valg">
      ${kompakt ? `<p class="ot-overskrift">${valg.tittel || 'Ordtrening'} <span>· ${ALLE.length} fagord</span></p>` : ''}
      <div class="ot-moduser" role="tablist">${MODUS.map(([m, i, t]) => `<button role="tab" data-m="${m}"><span class="i">${i}</span>${t}</button>`).join('')}</div>
      <div class="ot-moduser ot-spillrad" role="tablist"><span class="ot-spilletikett">Spill:</span>${SPILL.map(([m, i, t]) => `<button role="tab" data-m="${m}"><span class="i">${i}</span>${t}</button>`).join('')}</div>
      <div class="ot-filter">
        ${valg.dk ? '' : `<label>Delkapittel <select id="otDk"><option value="alle">Hele kapittel ${esc(KAP)} (${ALLE.length} ord)</option>${dkListe.map(d => `<option value="${esc(d)}">${esc(d)} (${ALLE.filter(x => x.dk === d).length} ord)</option>`).join('')}</select></label>`}
        ${harSprak ? `<label>Mitt språk <select id="otSprak"><option value="">Bare norsk</option>${Object.entries(SPRAK).map(([k, v]) => `<option value="${k}" ${k === sprak ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}
      </div>
    </div>
    <div class="ot-flate" id="otFlate" ${kompakt ? 'hidden' : ''}></div>`;
  const flate = $('otFlate');
  rot.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    if (kompakt && !flate.hidden && modus === b.dataset.m) { stoppTimer(); flate.hidden = true; b.classList.remove('paa'); return; }   // trykk igjen: lukk
    modus = b.dataset.m; flate.hidden = false; start();
    if (valg.hash) try { history.replaceState(null, '', '#' + modus); } catch (e) {}
  });
  if ($('otDk')) $('otDk').value = dkValg;
  if ($('otDk')) $('otDk').onchange = e => { dkValg = e.target.value; if (!flate.hidden) start(); };
  const sp = $('otSprak'); if (sp) sp.onchange = e => { sprak = e.target.value; lager.sprak = sprak; lagre(); if (!flate.hidden) start(); };
  let stoppTimer = () => {};
  function start() {
    stoppTimer(); stoppTimer = () => {};
    rot.querySelectorAll('[data-m]').forEach(b => { b.classList.toggle('paa', b.dataset.m === modus); b.setAttribute('aria-selected', b.dataset.m === modus); });
    const o = ord();
    if (o.length < 2) { flate.innerHTML = '<p class="ot-tom">For få ord her. Velg hele kapitlet.</p>'; return; }
    if (['labyrint', 'skyt', 'kapp'].includes(modus) && ALLE.length < 4) { flate.innerHTML = '<p class="ot-tom">For få ord til spill her.</p>'; return; }
    ({ kort: ordkort, quiz, fyll, memory, ordsok, kryss, gjett, stokk: stokkOm, luke: settInn, labyrint, skyt, kapp })[modus](o);
  }
  const oversett = x => sprak && x.t && x.t[sprak] ? `<p class="ot-overs" dir="${RTL[sprak] ? 'rtl' : 'ltr'}" lang="${sprak}">${esc(x.t[sprak])}</p>` : '';
  const ferdigBoks = (tittel, tekst, igjen) => {
    flate.innerHTML = `<div class="ot-ferdig"><div class="stor">🎉</div><h3>${tittel}</h3>${tekst}<button class="ot-k hoved" id="otIgjen">Prøv igjen</button></div>`;
    $('otIgjen').onclick = igjen;
  };

  // ---------------------------------------------------------------- 1 ordkort
  function ordkort(o) {
    let bunke = stokk(o), i = 0, snudd = false, kan = 0;
    const tegn = () => {
      if (i >= bunke.length) { ferdigBoks('Du har gått gjennom alle kortene!', `<p>Du kunne ${kan} av ${o.length} ord med en gang.</p>`, () => ordkort(o)); return; }
      const x = bunke[i];
      flate.innerHTML = `
        <p class="ot-teller">Kort ${i + 1} av ${bunke.length} · trykk på kortet for å snu det</p>
        <div class="ot-kort ${snudd ? 'snudd' : ''}" tabindex="0" role="button" aria-label="Snu kortet">
          <div class="side forside"><div class="ord">${esc(x.o)}</div>${lydKnapp(x.o)}${oversett(x)}</div>
          <div class="side bakside"><div class="ord liten">${esc(x.o)}</div><p class="forkl">${esc(x.f)}</p>${x.s ? `<p class="setn">«${esc(x.s)}»</p>` : ''}${lydKnapp(x.f)}</div>
        </div>
        <div class="ot-rad">
          <button class="ot-k" id="kForr" ${i ? '' : 'disabled'}>◀ Forrige</button>
          <button class="ot-k ov" id="kOv">Øv mer på dette</button>
          <button class="ot-k hoved" id="kKan">Jeg kan det ✓</button>
        </div>`;
      const k = flate.querySelector('.ot-kort');
      const snu = () => { snudd = !snudd; k.classList.toggle('snudd', snudd); };
      k.onclick = snu; k.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); snu(); } };
      $('kForr').onclick = () => { i = Math.max(0, i - 1); snudd = false; tegn(); };
      $('kKan').onclick = () => { kan++; i++; snudd = false; tegn(); };
      $('kOv').onclick = () => { bunke.push(x); i++; snudd = false; tegn(); };
    };
    tegn();
  }

  // ---------------------------------------------------------------- 2 quiz med poeng
  function quiz(o) {
    const n = Math.min(10, o.length), spm = stokk(o).slice(0, n).map((x, i) => {
      const andre = stokk(ALLE.filter(y => y.o !== x.o)).slice(0, 3);
      const typ = i % 2 ? 'ord' : 'forkl';
      return { x, typ, valg: stokk([x, ...andre]) };
    });
    let i = 0, poeng = 0, riktige = 0, rekke = 0, bom = [];
    const TID = 25;
    const vis = () => {
      if (i >= spm.length) {
        const best = (lager.best || {})[`${FAG}|${KAP}|${dkValg}`] || 0, ny = poeng > best;
        if (ny) { lager.best = lager.best || {}; lager.best[`${FAG}|${KAP}|${dkValg}`] = poeng; lagre(); }
        ferdigBoks(`${poeng} poeng`, `<p>${riktige} av ${spm.length} riktige. ${ny ? '<strong>Ny rekord!</strong>' : `Rekorden din er ${best} poeng.`}</p>` +
          (bom.length ? `<div class="ot-bom"><p>Øv mer på disse:</p><ul>${bom.map(x => `<li><strong>${esc(x.o)}</strong> – ${esc(x.f)}</li>`).join('')}</ul></div>` : ''), () => quiz(o));
        return;
      }
      const q = spm[i];
      const tekst = q.typ === 'forkl' ? `Hva betyr <strong>${esc(q.x.o)}</strong>? ${lydKnapp(q.x.o)}` : `Hvilket ord passer?<br><span class="ot-def">${esc(q.x.f)}</span>`;
      flate.innerHTML = `
        <div class="ot-quizlinje"><span>Spørsmål ${i + 1} av ${spm.length}</span><span class="poeng">${poeng} poeng${rekke > 1 ? ` · 🔥 ${rekke} på rad` : ''}</span></div>
        <div class="ot-tid"><div id="qTid"></div></div>
        <p class="ot-spm">${tekst}</p>
        <div class="ot-alt">${q.valg.map((v, j) => `<button class="ot-svar" data-j="${j}">${esc(q.typ === 'forkl' ? kort(v.f) : v.o)}</button>`).join('')}</div>
        <p class="ot-tilbake" id="qMelding" aria-live="polite"></p>`;
      const t0 = Date.now(), bar = $('qTid');
      let ferdig = false;
      const tick = setInterval(() => { const g = (Date.now() - t0) / 1000; bar.style.width = Math.max(0, 100 - g / TID * 100) + '%'; if (g >= TID) svar(-1); }, 100);
      stoppTimer = () => clearInterval(tick);
      function svar(j) {
        if (ferdig) return; ferdig = true; clearInterval(tick);
        const rett = j >= 0 && q.valg[j] === q.x, g = (Date.now() - t0) / 1000;
        flate.querySelectorAll('.ot-svar').forEach((b, k) => { b.disabled = true; if (q.valg[k] === q.x) b.classList.add('rett'); else if (k === j) b.classList.add('galt'); });
        if (rett) { riktige++; rekke++; const p = 100 + Math.round(Math.max(0, TID - g) / TID * 100) + (rekke > 2 ? 25 : 0); poeng += p; $('qMelding').innerHTML = `Riktig! +${p} poeng`; }
        else { rekke = 0; bom.push(q.x); $('qMelding').innerHTML = j < 0 ? 'Tiden er ute.' : `Ikke helt. <strong>${esc(q.x.o)}</strong>: ${esc(q.x.f)}`; }
        const neste = document.createElement('button'); neste.className = 'ot-k hoved'; neste.textContent = i + 1 < spm.length ? 'Neste →' : 'Se resultatet';
        neste.onclick = () => { i++; vis(); }; flate.appendChild(neste); neste.focus();
      }
      flate.querySelectorAll('.ot-svar').forEach(b => b.onclick = () => svar(Number(b.dataset.j)));
    };
    vis();
  }

  // ---------------------------------------------------------------- 3 fyll inn ordet i setningen
  function finnIStting(x) {
    if (!x.s) return null;
    const k = kjerne(x.o).toLowerCase(); if (k.includes('/') || k.split(' ').length > 3) return null;
    const s = x.s;
    const forsok = [k, k.length > 5 ? k.slice(0, -1) : null, k.length > 6 ? k.slice(0, -2) : null].filter(Boolean);
    for (const f of forsok) {
      const re = new RegExp('(^|[^a-zæøå])(' + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-zæøå]*)', 'i');
      const m = s.match(re); if (m) { const start = m.index + m[1].length; return { foer: s.slice(0, start), hull: m[2], etter: s.slice(start + m[2].length) }; }
    }
    return null;
  }
  function fyll(o) {
    const oppg = stokk(o).map(x => ({ x, h: finnIStting(x) })).filter(y => y.h).slice(0, 10);
    if (oppg.length < 2) { flate.innerHTML = '<p class="ot-tom">Det finnes for få setninger å øve på her. Velg hele kapitlet.</p>'; return; }
    let i = 0, riktige = 0;
    const vis = () => {
      if (i >= oppg.length) { ferdigBoks(`${riktige} av ${oppg.length} riktige`, '', () => fyll(o)); return; }
      const { x, h } = oppg[i];
      const valg = stokk([x, ...stokk(ALLE.filter(y => y.o !== x.o)).slice(0, 3)]);
      flate.innerHTML = `<p class="ot-teller">Setning ${i + 1} av ${oppg.length} · hvilket ord mangler?</p>
        <p class="ot-setning">${esc(h.foer)}<span class="hull">${'_'.repeat(Math.max(4, h.hull.length))}</span>${esc(h.etter)}</p>
        <div class="ot-alt">${valg.map((v, j) => `<button class="ot-svar" data-j="${j}">${esc(v.o)}</button>`).join('')}</div>
        <p class="ot-tilbake" aria-live="polite"></p>`;
      flate.querySelectorAll('.ot-svar').forEach(b => b.onclick = () => {
        const v = valg[Number(b.dataset.j)], rett = v === x;
        flate.querySelectorAll('.ot-svar').forEach((c, k) => { c.disabled = true; if (valg[k] === x) c.classList.add('rett'); else if (c === b) c.classList.add('galt'); });
        flate.querySelector('.hull').textContent = h.hull; flate.querySelector('.hull').classList.add(rett ? 'rett' : 'galt');
        if (rett) riktige++;
        flate.querySelector('.ot-tilbake').innerHTML = rett ? 'Riktig!' : `Riktig ord: <strong>${esc(x.o)}</strong> – ${esc(x.f)}`;
        const n = document.createElement('button'); n.className = 'ot-k hoved'; n.textContent = 'Neste →'; n.onclick = () => { i++; vis(); }; flate.appendChild(n); n.focus();
      });
    };
    vis();
  }

  // ---------------------------------------------------------------- 4 memory
  function memory(o) {
    const par = stokk(o).slice(0, Math.min(6, o.length));
    const kort = stokk(par.flatMap((x, i) => [{ id: i, t: x.o, type: 'ord' }, { id: i, t: x.f.length > 70 ? x.f.slice(0, x.f.lastIndexOf(' ', 68)) + ' …' : x.f, type: 'forkl' }]));
    let apne = [], funnet = 0, trekk = 0, laast = false; const t0 = Date.now();
    flate.innerHTML = `<p class="ot-teller">Finn ordet og forklaringen som hører sammen. <span id="mInfo"></span></p>
      <div class="ot-memory">${kort.map((k, i) => `<button class="mk" data-i="${i}" aria-label="Kort ${i + 1}"><span class="bak">?</span><span class="fram ${k.type}">${esc(k.t)}</span></button>`).join('')}</div>`;
    const info = $('mInfo');
    const oppdater = () => { info.textContent = `Forsøk: ${trekk} · Par: ${funnet} av ${par.length}`; }; oppdater();
    flate.querySelectorAll('.mk').forEach(b => b.onclick = () => {
      if (laast || b.classList.contains('apen') || b.classList.contains('funnet')) return;
      b.classList.add('apen'); apne.push(b);
      if (apne.length < 2) return;
      trekk++; const [a, c] = apne, ka = kort[a.dataset.i], kc = kort[c.dataset.i];
      if (ka.id === kc.id && ka.type !== kc.type) {
        a.classList.add('funnet'); c.classList.add('funnet'); apne = []; funnet++; oppdater();
        if (funnet === par.length) setTimeout(() => ferdigBoks('Alle par er funnet!', `<p>${trekk} forsøk på ${Math.round((Date.now() - t0) / 1000)} sekunder.</p>`, () => memory(o)), 600);
      } else { laast = true; oppdater(); setTimeout(() => { a.classList.remove('apen'); c.classList.remove('apen'); apne = []; laast = false; }, 1100); }
    });
  }

  // ---------------------------------------------------------------- 5 ordsøk
  const BOKST = 'ABCDEFGHIJKLMNOPRSTUVYÆØÅ';
  function ordsok(o) {
    let vanskelig = !!lager.ordsokVanskelig;
    const kand = stokk(o.map(x => ({ x, w: enkelt(x.o) })).filter(y => y.w));
    if (kand.length < 3) { flate.innerHTML = '<p class="ot-tom">For få enkeltord her til ordsøk. Velg hele kapitlet.</p>'; return; }
    const valgte = kand.slice(0, 8), N = Math.max(10, Math.min(14, Math.max(...valgte.map(y => y.w.length)) + 2));
    const ret = vanskelig ? [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0]] : [[0, 1], [1, 0], [1, 1]];
    let G, plass;
    for (let forsok = 0; forsok < 60; forsok++) {
      G = Array.from({ length: N }, () => Array(N).fill('')); plass = [];
      let ok = true;
      for (const y of [...valgte].sort((a, b) => b.w.length - a.w.length)) {
        const W = y.w.toUpperCase(); let satt = false;
        for (let t = 0; t < 300 && !satt; t++) {
          const [dr, dc] = ret[Math.floor(Math.random() * ret.length)], r = Math.floor(Math.random() * N), c = Math.floor(Math.random() * N);
          const re = r + dr * (W.length - 1), ce = c + dc * (W.length - 1);
          if (re < 0 || re >= N || ce < 0 || ce >= N) continue;
          let kan = true; for (let k = 0; k < W.length; k++) { const g = G[r + dr * k][c + dc * k]; if (g && g !== W[k]) { kan = false; break; } }
          if (!kan) continue;
          for (let k = 0; k < W.length; k++) G[r + dr * k][c + dc * k] = W[k];
          plass.push({ y, r, c, dr, dc, L: W.length, funnet: false }); satt = true;
        }
        if (!satt) { ok = false; break; }
      }
      if (ok) break;
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!G[r][c]) G[r][c] = BOKST[Math.floor(Math.random() * BOKST.length)];
    flate.innerHTML = `<p class="ot-teller">Finn ordene. Trykk på første og siste bokstav i ordet (eller dra over det).
      <label class="ot-bryter"><input type="checkbox" id="osVansk" ${vanskelig ? 'checked' : ''}> Vanskelig (baklengs og bare forklaringer)</label></p>
      <div class="ot-ordsok"><div class="ot-gitter" style="--n:${N}">${G.map((rad, r) => rad.map((b, c) => `<span data-r="${r}" data-c="${c}">${b}</span>`).join('')).join('')}</div>
      <ul class="ot-ordliste">${plass.map((p, i) => `<li data-i="${i}">${vanskelig ? esc(kort(p.y.x.f)) : esc(p.y.w.toUpperCase())}</li>`).join('')}</ul></div>`;
    $('osVansk').onchange = e => { lager.ordsokVanskelig = e.target.checked; lagre(); ordsok(o); };
    const gitter = flate.querySelector('.ot-gitter'), celle = (r, c) => gitter.children[r * N + c];
    let start = null, funnet = 0;
    const linje = (a, b) => {
      const dr = Math.sign(b.r - a.r), dc = Math.sign(b.c - a.c), L = Math.max(Math.abs(b.r - a.r), Math.abs(b.c - a.c)) + 1;
      if (!(a.r === b.r || a.c === b.c || Math.abs(b.r - a.r) === Math.abs(b.c - a.c))) return null;
      return Array.from({ length: L }, (_, k) => ({ r: a.r + dr * k, c: a.c + dc * k }));
    };
    const fjernMerk = () => gitter.querySelectorAll('.merk').forEach(e => e.classList.remove('merk'));
    function prov(a, b) {
      const l = linje(a, b); fjernMerk(); if (!l) return false;
      const t = l.map(p => G[p.r][p.c]).join('');
      const p = plass.find(p => !p.funnet && p.L === l.length && (t === p.y.w.toUpperCase() || [...t].reverse().join('') === p.y.w.toUpperCase()) &&
        ((p.r === a.r && p.c === a.c) || (p.r === b.r && p.c === b.c)));
      if (!p) return false;
      p.funnet = true; funnet++;
      l.forEach(q => celle(q.r, q.c).classList.add('funnet'));
      const li = flate.querySelector(`.ot-ordliste li[data-i="${plass.indexOf(p)}"]`); li.classList.add('funnet'); if (vanskelig) li.textContent = p.y.w.toUpperCase() + ' – ' + kort(p.y.x.f);
      si(p.y.w);
      if (funnet === plass.length) setTimeout(() => ferdigBoks('Du fant alle ordene!', '', () => ordsok(o)), 700);
      return true;
    }
    const pos = e => { const t = document.elementFromPoint(e.clientX, e.clientY); const s = t && t.closest('.ot-gitter span'); return s ? { r: Number(s.dataset.r), c: Number(s.dataset.c) } : null; };
    let drar = false, drastart = null;
    gitter.addEventListener('pointerdown', e => { const p = pos(e); if (!p) return; e.preventDefault(); drar = true; drastart = p; gitter.setPointerCapture(e.pointerId); });
    gitter.addEventListener('pointermove', e => { if (!drar) return; const p = pos(e); if (!p) return; fjernMerk(); const l = linje(drastart, p); if (l) l.forEach(q => celle(q.r, q.c).classList.add('merk')); });
    gitter.addEventListener('pointerup', e => {
      if (!drar) return; drar = false; const p = pos(e) || drastart;
      if (p.r !== drastart.r || p.c !== drastart.c) { prov(drastart, p); start = null; return; }
      // trykk: første og siste bokstav
      if (!start) { start = p; fjernMerk(); celle(p.r, p.c).classList.add('merk'); }
      else { if (!prov(start, p)) { celle(start.r, start.c).classList.remove('merk'); } start = null; }
    });
  }

  // ---------------------------------------------------------------- 6 kryssord
  function lagKryssord(liste) {
    const ordene = [...liste].sort((a, b) => b.w.length - a.w.length);
    let best = null;
    for (let f = 0; f < 25; f++) {
      const rekke = f ? [ordene[0], ...stokk(ordene.slice(1))] : ordene;
      const G = new Map(), plass = [];
      const k = (r, c) => r + ',' + c;
      const kan = (W, r, c, dir) => {
        const dr = dir === 'ned' ? 1 : 0, dc = dir === 'ned' ? 0 : 1; let kryss = 0;
        if (G.has(k(r - dr, c - dc)) || G.has(k(r + dr * W.length, c + dc * W.length))) return -1;
        for (let i = 0; i < W.length; i++) {
          const rr = r + dr * i, cc = c + dc * i, g = G.get(k(rr, cc));
          if (g) { if (g.b !== W[i] || g[dir]) return -1; kryss++; }
          else if (G.has(k(rr + dc, cc + dr)) || G.has(k(rr - dc, cc - dr))) return -1;
        }
        return kryss;
      };
      const sett = (y, r, c, dir) => { const W = y.w.toUpperCase(), dr = dir === 'ned' ? 1 : 0, dc = dir === 'ned' ? 0 : 1;
        for (let i = 0; i < W.length; i++) { const kk = k(r + dr * i, c + dc * i), g = G.get(kk) || { b: W[i] }; g[dir] = true; G.set(kk, g); }
        plass.push({ y, r, c, dir, W }); };
      sett(rekke[0], 0, 0, 'tvers');
      for (const y of rekke.slice(1)) {
        const W = y.w.toUpperCase(); let bestPl = null;
        for (const [kk, g] of G) {
          const [r0, c0] = kk.split(',').map(Number);
          for (let i = 0; i < W.length; i++) if (W[i] === g.b) for (const dir of ['ned', 'tvers']) {
            if (g[dir]) continue;
            const r = dir === 'ned' ? r0 - i : r0, c = dir === 'ned' ? c0 : c0 - i, s = kan(W, r, c, dir);
            if (s > 0 && (!bestPl || s > bestPl.s)) bestPl = { r, c, dir, s };
          }
        }
        if (bestPl) sett(y, bestPl.r, bestPl.c, bestPl.dir);
      }
      const rs = [...G.keys()].map(x => x.split(',').map(Number)), r0 = Math.min(...rs.map(x => x[0])), c0 = Math.min(...rs.map(x => x[1]));
      const H = Math.max(...rs.map(x => x[0])) - r0 + 1, B = Math.max(...rs.map(x => x[1])) - c0 + 1;
      const poeng = plass.length * 100 - H * B / 4;
      if (!best || poeng > best.poeng) best = { poeng, plass: plass.map(p => ({ ...p, r: p.r - r0, c: p.c - c0 })), H, B };
    }
    return best;
  }
  function kryss(o) {
    const kand = stokk(o.map(x => ({ x, w: enkelt(x.o) })).filter(y => y.w)).slice(0, 10);
    if (kand.length < 3) { flate.innerHTML = '<p class="ot-tom">For få enkeltord her til kryssord. Velg hele kapitlet.</p>'; return; }
    const K = lagKryssord(kand);
    const nr = {}; let n = 0;
    [...K.plass].sort((a, b) => a.r - b.r || a.c - b.c).forEach(p => { const kk = p.r + ',' + p.c; if (!nr[kk]) nr[kk] = ++n; p.nr = nr[kk]; });
    const fasit = {}; K.plass.forEach(p => { for (let i = 0; i < p.W.length; i++) fasit[(p.r + (p.dir === 'ned' ? i : 0)) + ',' + (p.c + (p.dir === 'ned' ? 0 : i))] = p.W[i]; });
    let html = '';
    for (let r = 0; r < K.H; r++) for (let c = 0; c < K.B; c++) {
      const kk = r + ',' + c;
      html += fasit[kk] ? `<span class="ot-rute">${nr[kk] ? `<i>${nr[kk]}</i>` : ''}<input maxlength="1" data-k="${kk}" aria-label="Rute" autocomplete="off" autocapitalize="characters"></span>` : '<span class="ot-blank"></span>';
    }
    const ledetekst = dir => K.plass.filter(p => p.dir === dir).sort((a, b) => a.nr - b.nr).map(p => `<li data-p="${K.plass.indexOf(p)}"><b>${p.nr}</b> ${esc(kort(p.y.x.f))} <span class="lengde">(${p.W.length})</span></li>`).join('');
    flate.innerHTML = `<p class="ot-teller">Skriv ordene i rutene. Trykk på en forklaring for å hoppe til ordet.</p>
      <div class="ot-kryss"><div class="ot-kgitter" style="--b:${K.B}">${html}</div>
      <div class="ot-ledetekst"><h4>Vannrett →</h4><ol>${ledetekst('tvers')}</ol><h4>Loddrett ↓</h4><ol>${ledetekst('ned')}</ol></div></div>
      <div class="ot-rad"><button class="ot-k hoved" id="kSjekk">Sjekk</button><button class="ot-k" id="kHint">Vis én bokstav</button><button class="ot-k" id="kFasit">Vis svaret</button></div>
      <p class="ot-tilbake" aria-live="polite"></p>`;
    const inn = [...flate.querySelectorAll('.ot-kgitter input')], fra = kk => inn.find(i => i.dataset.k === kk);
    let retning = 'tvers';
    inn.forEach(i => {
      i.addEventListener('input', () => {
        i.value = i.value.toUpperCase().slice(-1); i.classList.remove('rett', 'galt');
        const [r, c] = i.dataset.k.split(',').map(Number), neste = fra(retning === 'tvers' ? `${r},${c + 1}` : `${r + 1},${c}`) || fra(retning === 'tvers' ? `${r + 1},${c}` : `${r},${c + 1}`);
        if (i.value && neste) neste.focus();
      });
      i.addEventListener('keydown', e => {
        const [r, c] = i.dataset.k.split(',').map(Number);
        const m = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
        if (m) { e.preventDefault(); retning = m[0] ? 'ned' : 'tvers'; const x = fra(`${r + m[0]},${c + m[1]}`); if (x) x.focus(); }
        if (e.key === 'Backspace' && !i.value) { const x = fra(retning === 'tvers' ? `${r},${c - 1}` : `${r - 1},${c}`); if (x) { x.focus(); x.value = ''; } }
      });
      i.addEventListener('focus', () => { i.select(); });
    });
    flate.querySelectorAll('.ot-ledetekst li').forEach(li => li.onclick = () => { const p = K.plass[li.dataset.p]; retning = p.dir; const x = fra(p.r + ',' + p.c); if (x) x.focus(); });
    const melding = flate.querySelector('.ot-tilbake');
    $('kSjekk').onclick = () => {
      let rett = 0, tom = 0;
      inn.forEach(i => { i.classList.remove('rett', 'galt'); if (!i.value) { tom++; return; } if (i.value === fasit[i.dataset.k]) { rett++; i.classList.add('rett'); } else i.classList.add('galt'); });
      if (rett === inn.length) { melding.textContent = 'Alt er riktig! 🎉'; } else melding.textContent = `${rett} av ${inn.length} bokstaver er riktige${tom ? `, ${tom} er tomme` : ''}.`;
    };
    $('kHint').onclick = () => { const t = inn.filter(i => i.value !== fasit[i.dataset.k]); if (!t.length) return; const i = t[Math.floor(Math.random() * t.length)]; i.value = fasit[i.dataset.k]; i.classList.add('rett'); };
    $('kFasit').onclick = () => { inn.forEach(i => { i.value = fasit[i.dataset.k]; i.classList.remove('galt'); }); melding.textContent = 'Her er svaret. Trykk «Kryssord» for et nytt.'; };
  }

  // ---------------------------------------------------------------- 7 gjett ordet
  function gjett(o) {
    const kand = stokk(o.filter(x => /^[a-zæøåé \-]+$/i.test(kjerne(x.o)) && kjerne(x.o).length <= 22));
    if (!kand.length) { flate.innerHTML = '<p class="ot-tom">Ingen ord å gjette her.</p>'; return; }
    let i = 0, vunnet = 0;
    const runde = () => {
      stoppTimer();
      if (i >= Math.min(5, kand.length)) { ferdigBoks(`Du gjettet ${vunnet} av ${Math.min(5, kand.length)} ord`, '', () => gjett(o)); return; }
      const x = kand[i], W = kjerne(x.o).toUpperCase().replace('É', 'E'); let liv = 7; const gjettet = new Set();
      const tegn = () => {
        const vist = [...W].map(b => /[A-ZÆØÅ]/.test(b) ? (gjettet.has(b) ? b : '_') : b);
        const loest = !vist.includes('_');
        flate.innerHTML = `<p class="ot-teller">Ord ${i + 1} av ${Math.min(5, kand.length)} · Gjett ordet bokstav for bokstav.</p>
          <p class="ot-def stor">${esc(x.f)}</p>
          <p class="ot-gjett">${vist.map(b => b === ' ' ? '<span class="mellom"></span>' : `<span>${b === '_' ? '' : b}</span>`).join('')}</p>
          <p class="ot-liv">${'❤️'.repeat(liv)}${'🤍'.repeat(7 - liv)}</p>
          <div class="ot-tastatur">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ'].map(b => `<button data-b="${b}" ${gjettet.has(b) || loest || !liv ? 'disabled' : ''} class="${gjettet.has(b) ? (W.includes(b) ? 'rett' : 'galt') : ''}">${b}</button>`).join('')}</div>
          <p class="ot-tilbake" aria-live="polite">${loest ? `Riktig! <strong>${esc(x.o)}</strong>` : !liv ? `Ordet var <strong>${esc(x.o)}</strong>.` : ''}</p>`;
        if (loest || !liv) {
          if (loest) { vunnet++; si(x.o); }
          const n = document.createElement('button'); n.className = 'ot-k hoved'; n.textContent = 'Neste ord →'; n.onclick = () => { i++; runde(); }; flate.appendChild(n); n.focus();
          return;
        }
        flate.querySelectorAll('[data-b]').forEach(b => b.onclick = () => gjettBokstav(b.dataset.b));
      };
      const gjettBokstav = b => { if (gjettet.has(b) || !liv) return; gjettet.add(b); if (!W.includes(b)) liv--; tegn(); };
      const tast = e => { if (modus !== 'gjett' || flate.hidden || (aktivRot && aktivRot !== rot)) return; const b = e.key.toUpperCase(); if (/^[A-ZÆØÅ]$/.test(b) && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) gjettBokstav(b); };
      document.addEventListener('keydown', tast); stoppTimer = () => document.removeEventListener('keydown', tast);
      tegn();
    };
    runde();
  }

  // ---------------------------------------------------------------- 8 stokk om (03.11.2026): skriv ordet og setningen selv
  // Først ord med stokkede bokstaver, så setninger med stokkede ord. Eleven skriver svaret selv.
  function stokkOm(o) {
    const vask = t => t.toLowerCase().replace(/[.,!?;:«»"()]/g, '').replace(/\s+/g, ' ').trim();
    const blandet = a => { if (new Set(a).size < 2) return a; let b; do { b = stokk(a); } while (b.join('|') === a.join('|')); return b; };
    const rentOrd = x => kjerne(x.o).replace(/\s*\(.*?\)\s*/g, ' ').trim();
    const ordOppg = stokk(o.filter(x => /^[a-zæøåé\-]{3,16}$/i.test(rentOrd(x)))).slice(0, 6)
      .map(x => { const w = rentOrd(x); return { type: 'ord', x, svar: w, brikker: blandet([...w.toUpperCase()]) }; });
    const setnOppg = stokk(o.filter(x => x.s && x.s.split(/\s+/).length >= 3 && x.s.split(/\s+/).length <= 12)).slice(0, 4)
      .map(x => { const d = x.s.replace(/[.!?]+$/, '').split(/\s+/); const v = [...d]; if (/^[A-ZÆØÅ][a-zæøå]/.test(v[0]) && v[0] !== v[0].toUpperCase()) v[0] = v[0][0].toLowerCase() + v[0].slice(1);
        return { type: 'setn', x, svar: x.s, brikker: blandet(v) }; });
    const oppg = [...ordOppg, ...setnOppg];
    if (oppg.length < 2) { flate.innerHTML = '<p class="ot-tom">For få ord å øve på her. Velg hele kapitlet.</p>'; return; }
    let i = 0, riktige = 0;
    const vis = () => {
      if (i >= oppg.length) { ferdigBoks(`${riktige} av ${oppg.length} riktige`, '', () => stokkOm(o)); return; }
      const q = oppg[i], ord = q.type === 'ord';
      flate.innerHTML = `<p class="ot-teller">${i + 1} av ${oppg.length} · ${ord ? 'Bokstavene er stokket. Skriv ordet.' : 'Ordene er stokket. Skriv hele setningen.'}</p>
        ${ord ? `<p class="ot-def stor">${esc(q.x.f)}</p>` : ''}
        <div class="ot-brikker ${ord ? 'bokst' : 'ordb'}">${q.brikker.map(b => `<span>${esc(b)}</span>`).join('')}</div>
        <div class="ot-skriv"><input id="soSvar" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${ord ? 'Skriv ordet her' : 'Skriv setningen her'}" aria-label="Svaret ditt">
          <button class="ot-k hoved" id="soSjekk">Sjekk</button></div>
        <p class="ot-tilbake" aria-live="polite"></p>`;
      const inn = $('soSvar'), knapp = $('soSjekk'); inn.focus();
      const sjekk = () => {
        if (!inn.value.trim()) { inn.focus(); return; }
        const rett = vask(inn.value) === vask(q.svar);
        inn.disabled = true; knapp.remove(); inn.classList.add(rett ? 'rett' : 'galt');
        if (rett) riktige++;
        flate.querySelector('.ot-tilbake').innerHTML = (rett ? '<strong>Riktig!</strong> ' : `Riktig svar: <strong>${esc(q.svar)}</strong> `) + lydKnapp(ord ? q.x.o : q.svar);
        const n = document.createElement('button'); n.className = 'ot-k hoved'; n.textContent = 'Neste →'; n.onclick = () => { i++; vis(); }; flate.appendChild(n); n.focus();
      };
      knapp.onclick = sjekk; inn.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); sjekk(); } };
    };
    vis();
  }

  // ---------------------------------------------------------------- 9 sett inn ordet (26.11.2026): med og uten hjelpeord
  // Eleven setter inn ordene som mangler i én setning eller en kort tekst. Nivå 1: ordbank (trykk på ordet).
  // Nivå 2: eleven skriver ordene selv. Setningene er de samme som i «Fyll inn».
  function settInn(o) {
    const L = lager.luke = Object.assign({ niva: 'hjelp', lengde: 'tekst' }, lager.luke || {});
    const lengdeVisning = () => L.niva === 'uten' ? L.lengde : 'tekst';   // med hjelpeord er det alltid kort tekst: ett hull med få ord å velge mellom blir for lett
    const norm = t => String(t).toLowerCase().replace(/[^a-zæøåé0-9]/g, '');
    const avstand = (a, b) => { const d = []; for (let i = 0; i <= a.length; i++) { d[i] = [i]; } for (let j = 1; j <= b.length; j++) d[0][j] = j;
      for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      return d[a.length][b.length]; };
    const kand = stokk(o).map(x => ({ x, h: finnIStting(x) })).filter(y => y.h);
    const valgHtml = `<div class="ot-luke-valg"><span class="tekst">Nivå:</span>
        <button class="ot-k${L.niva === 'hjelp' ? ' paa' : ''}" data-n="hjelp">Med hjelpeord</button><button class="ot-k${L.niva === 'uten' ? ' paa' : ''}" data-n="uten">Uten hjelpeord</button>
        ${L.niva === 'uten' ? `<span class="tekst">Lengde:</span>
        <button class="ot-k${L.lengde === 'en' ? ' paa' : ''}" data-l="en">Én setning</button><button class="ot-k${L.lengde === 'tekst' ? ' paa' : ''}" data-l="tekst">Kort tekst</button>` : ''}</div>`;
    const koble = () => {
      flate.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { L.niva = b.dataset.n; lagre(); settInn(o); });
      flate.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { L.lengde = b.dataset.l; lagre(); settInn(o); });
    };
    if (kand.length < 2) { flate.innerHTML = valgHtml + '<p class="ot-tom">Det finnes for få setninger å øve på her. Velg hele kapitlet.</p>'; koble(); return; }
    const per = lengdeVisning() === 'tekst' ? 3 : 1, runder = [];
    for (let i = 0; i + per <= kand.length && runder.length < (per === 3 ? 3 : 8); i += per) runder.push(kand.slice(i, i + per));
    if (!runder.length) runder.push(kand);
    let r = 0, riktigeTot = 0, mulige = 0;
    const vis = () => {
      if (r >= runder.length) {
        ferdigBoks(`${riktigeTot} av ${mulige} riktige`, L.niva === 'hjelp' ? '<p>Vil du prøve uten hjelpeord?</p><button class="ot-k ov" id="lukeUten">Prøv uten hjelpeord</button>' : '', () => settInn(o));
        const u = flate.querySelector('#lukeUten'); if (u) u.onclick = () => { L.niva = 'uten'; lagre(); settInn(o); };
        return;
      }
      const rund = runder[r], n = rund.length, svar = rund.map(y => y.h.hull);
      let bank = [];
      if (L.niva === 'hjelp') {
        const dkene = new Set(rund.map(y => y.x.dk)), brukt = new Set(svar.map(norm));
        const ekstra = stokk(ALLE.filter(z => !dkene.has(z.dk))).map(z => kjerne(z.o).toLowerCase()).filter(w => /^[a-zæøåé-]+$/.test(w) && !brukt.has(norm(w))).slice(0, n === 1 ? 3 : 2);
        bank = stokk([...svar, ...ekstra]);
      }
      const fylt = new Array(n).fill(null); let aktiv = 0, sjekket = false;
      const tekst = rund.map((y, i) => esc(y.h.foer) + (L.niva === 'hjelp'
        ? `<button class="luke-hull" data-g="${i}" aria-label="Hull ${i + 1}"></button>`
        : `<input class="luke-inn" data-g="${i}" size="${Math.max(4, y.h.hull.length + 1)}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Hull ${i + 1}">`) + esc(y.h.etter)).join(' ');
      flate.innerHTML = valgHtml + `<p class="ot-teller">${per === 3 ? 'Tekst' : 'Setning'} ${r + 1} av ${runder.length} · ${L.niva === 'hjelp' ? 'trykk på ordet som passer i hullet' : 'skriv ordet som mangler'}</p>
        <p class="ot-tekstblokk">${tekst}</p>
        ${L.niva === 'hjelp' ? `<div class="ot-bank">${bank.map((w, k) => `<button data-b="${k}">${esc(w)}</button>`).join('')}</div>` : ''}
        <p class="ot-tilbake" aria-live="polite"></p><button class="ot-k hoved" id="lukeSjekk" disabled>Sjekk</button>`;
      koble();
      const hull = [...flate.querySelectorAll('[data-g]')].filter(e => e.closest('.ot-tekstblokk'));
      const sjekkKnapp = flate.querySelector('#lukeSjekk');
      const tegnHjelp = () => {
        hull.forEach((h, i) => { h.textContent = fylt[i] == null ? '' : bank[fylt[i]]; h.classList.toggle('aktiv', !sjekket && i === aktiv); });
        flate.querySelectorAll('[data-b]').forEach(b => b.disabled = sjekket || fylt.includes(Number(b.dataset.b)));
        sjekkKnapp.disabled = sjekket || fylt.some(v => v == null);
      };
      const ferdigVis = () => {
        sjekket = true; let ok = 0; const full = [];
        hull.forEach((h, i) => {
          const gitt = L.niva === 'hjelp' ? (fylt[i] == null ? '' : bank[fylt[i]]) : h.value.trim();
          const a = norm(gitt), b = norm(svar[i]);
          const rett = a === b || (L.niva === 'uten' && b.length >= 6 && a.length >= 5 && avstand(a, b) <= 1);
          if (rett) ok++;
          h.classList.add(rett ? 'rett' : 'galt'); if (h.tagName === 'INPUT') h.readOnly = true; else h.disabled = true;
          if (!rett) h.insertAdjacentHTML('afterend', `<span class="luke-fasit">${esc(svar[i])}</span>`);
          else if (h.tagName === 'INPUT' && a !== b) h.insertAdjacentHTML('afterend', `<span class="luke-fasit">${esc(svar[i])}</span>`);
          full.push(rund[i].h.foer + svar[i] + rund[i].h.etter);
        });
        riktigeTot += ok; mulige += n;
        flate.querySelectorAll('[data-b]').forEach(b => b.disabled = true);
        flate.querySelector('.ot-tilbake').innerHTML = (ok === n ? 'Riktig! ' : `${ok} av ${n} riktige. `) + lydKnapp(full.join(' '));
        sjekkKnapp.textContent = r + 1 >= runder.length ? 'Se resultatet' : 'Neste →'; sjekkKnapp.disabled = false; sjekkKnapp.focus();
      };
      sjekkKnapp.onclick = () => { if (sjekket) { r++; vis(); } else ferdigVis(); };
      if (L.niva === 'hjelp') {
        hull.forEach((h, i) => h.onclick = () => { if (sjekket) return; if (fylt[i] != null) fylt[i] = null; aktiv = i; tegnHjelp(); });
        flate.querySelectorAll('[data-b]').forEach(b => b.onclick = () => {
          if (sjekket) return; const k = Number(b.dataset.b); if (fylt[aktiv] != null) { const tom = fylt.findIndex(v => v == null); if (tom < 0) return; aktiv = tom; }
          fylt[aktiv] = k; const neste = fylt.findIndex(v => v == null); if (neste >= 0) aktiv = neste; tegnHjelp();
        });
        tegnHjelp();
      } else {
        const oppdater = () => { sjekkKnapp.disabled = sjekket || hull.some(h => !h.value.trim()); };
        hull.forEach((h, i) => { h.oninput = oppdater; h.onkeydown = e => { if (e.key !== 'Enter') return; e.preventDefault(); if (i + 1 < hull.length) hull[i + 1].focus(); else if (!sjekkKnapp.disabled) sjekkKnapp.click(); }; });
        hull[0].focus();
      }
    };
    vis();
  }

  // ---------------------------------------------------------------- SPILL (27.10.2026): labyrint, skyt riktig svar, kappløp
  function spillSporsmal(o, n) {
    const kort = f => f.length > 110 ? f.slice(0, f.lastIndexOf(' ', 108)) + ' …' : f;
    const ord = stokk(o), ut = [];
    for (let i = 0; i < n; i++) {
      const x = ord[i % ord.length], andre = stokk(ALLE.filter(y => y.o !== x.o && kjerne(y.o) !== kjerne(x.o))).slice(0, 3);
      ut.push({ tekst: kort(x.f), riktig: kjerne(x.o), valg: stokk([x, ...andre]).map(y => kjerne(y.o)), x });
    }
    return ut;
  }
  const hjerter = (n, maks) => '❤️'.repeat(Math.max(0, n)) + '🤍'.repeat(Math.max(0, maks - n));
  function spillRamme(navn, hjelp) {
    flate.innerHTML = `<div class="ot-spill">
      <div class="ot-spill-topp"><span id="spInfo"></span><span id="spLiv"></span></div>
      <p class="ot-spill-spm" id="spSpm"></p>
      <div class="ot-spill-flate" id="spFlate"></div>
      <p class="ot-spill-hjelp">${hjelp}</p></div>`;
    return { info: $('spInfo'), liv: $('spLiv'), spm: $('spSpm'), flate: $('spFlate') };
  }
  function lerret(holder, forhold) {
    const c = document.createElement('canvas'); holder.appendChild(c);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.min(900, holder.clientWidth || 600), H = Math.round(W * forhold);
    c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px';
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c, x, W, H };
  }
  function tekstBoks(x, t, cx, cy, maksB, farge, bak) {
    let fs = 18; x.font = `700 ${fs}px system-ui, sans-serif`;
    while (x.measureText(t).width > maksB - 10 && fs > 10) { fs--; x.font = `700 ${fs}px system-ui, sans-serif`; }
    const b = Math.min(maksB, x.measureText(t).width + 14);
    if (bak) { x.fillStyle = bak; x.beginPath(); x.roundRect ? x.roundRect(cx - b / 2, cy - fs * .8, b, fs * 1.6, 6) : x.rect(cx - b / 2, cy - fs * .8, b, fs * 1.6); x.fill(); }
    x.fillStyle = farge; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, cx, cy + 1);
  }

  // ---- 1 labyrint: styr til riktig ord, unngå romvesenene (fullskjerm, økende vanskelighet, åpen start, tunneler på sidene)
  function labyrint(o) {
    const N = 10, KOL = 15, RAD = 9, START = { r: 4, k: 7 }, TUN = [2, 4, 6];
    const sp = spillSporsmal(o, N), ui = spillRamme('Labyrint', 'Styr med piltastene eller knappene. Gå inn i rommet med riktig ord. Pass deg for romvesenene 👾! Du kan gå ut på siden og komme inn igjen på den andre siden.');
    const el = flate.querySelector('.ot-spill'); el.classList.add('ot-full');
    ui.flate.insertAdjacentHTML('afterend', `<div class="ot-pad"><button data-d="0,-1" aria-label="Opp">▲</button><button data-d="-1,0" aria-label="Venstre">◀</button><button data-d="1,0" aria-label="Høyre">▶</button><button data-d="0,1" aria-label="Ned">▼</button></div>`);
    el.querySelector('.ot-spill-topp').insertAdjacentHTML('beforeend', '<button class="ot-fullknapp" id="spFull" type="button"></button>');
    const fullKnapp = $('spFull');
    const c = document.createElement('canvas'); ui.flate.appendChild(c); const x = c.getContext('2d');
    let W = 600, H = 360, CW = W / KOL, CH = H / RAD;
    const tilpass = () => {
      const full = el.classList.contains('ot-full'), dpr = Math.min(2, window.devicePixelRatio || 1);
      c.style.width = c.style.height = '0px';
      const bb = ui.flate.clientWidth || 600, hh = ui.flate.clientHeight;
      W = full && hh > 100 ? Math.min(bb, hh * KOL / RAD) : Math.min(900, bb); H = Math.round(W * RAD / KOL); W = Math.round(W);
      c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px'; x.setTransform(dpr, 0, 0, dpr, 0, 0);
      CW = W / KOL; CH = H / RAD; fullKnapp.textContent = full ? '✕ Avslutt fullskjerm' : '⛶ Fullskjerm';
    };
    const settFull = paa => {
      el.classList.toggle('ot-full', paa);
      try { if (paa) { if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {}); } else if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {}
      setTimeout(() => { tilpass(); tegn(); }, 60);
    };
    fullKnapp.onclick = () => { aktivRot = rot; settFull(!el.classList.contains('ot-full')); };
    // labyrint: vegger[r][k] = {n,s,o,v}
    const vegg = Array.from({ length: RAD }, () => Array.from({ length: KOL }, () => ({ n: 1, s: 1, o: 1, v: 1 })));
    const fjern = (r, k, r2, k2) => { if (r2 < r) { vegg[r][k].n = 0; vegg[r2][k2].s = 0; } else if (r2 > r) { vegg[r][k].s = 0; vegg[r2][k2].n = 0; } else if (k2 < k) { vegg[r][k].v = 0; vegg[r2][k2].o = 0; } else { vegg[r][k].o = 0; vegg[r2][k2].v = 0; } };
    const sett = new Set([START.r + ',' + START.k]), stakk = [[START.r, START.k]];
    while (stakk.length) {
      const [r, k] = stakk[stakk.length - 1];
      const nb = [[r - 1, k], [r + 1, k], [r, k - 1], [r, k + 1]].filter(([a, b]) => a >= 0 && a < RAD && b >= 0 && b < KOL && !sett.has(a + ',' + b));
      if (!nb.length) { stakk.pop(); continue; }
      const [a, b] = nb[Math.floor(Math.random() * nb.length)]; fjern(r, k, a, b); sett.add(a + ',' + b); stakk.push([a, b]);
    }
    for (let n = 0; n < 48; n++) { const r = 1 + Math.floor(Math.random() * (RAD - 2)), k = 1 + Math.floor(Math.random() * (KOL - 2)); const [a, b] = [[r - 1, k], [r, k + 1]][n % 2]; fjern(r, k, a, b); }   // flere veier
    // åpen start: alle fire sider åpne, og hver nabo har enda en åpning videre
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dk]) => {
      fjern(START.r, START.k, START.r + dr, START.k + dk);
      const r = START.r + dr, k = START.k + dk, [er, ek] = [[0, 1], [0, -1], [1, 0], [-1, 0]][Math.floor(Math.random() * 4)];
      const r2 = r + er, k2 = k + ek; if (r2 >= 1 && r2 < RAD - 1 && k2 >= 3 && k2 < KOL - 3) fjern(r, k, r2, k2);
    });
    TUN.forEach(r => { vegg[r][0].v = 0; vegg[r][KOL - 1].o = 0; });   // åpninger i sidene: ut til høyre = inn fra venstre
    const ROM = [[0, 0], [0, KOL - 3], [RAD - 1, 0], [RAD - 1, KOL - 3]];   // 3 ruter brede rom i hjørnene
    ROM.forEach(([r, k]) => { fjern(r, k, r, k + 1); fjern(r, k + 1, r, k + 2); });
    const iRom = (r, k) => ROM.findIndex(([rr, kk]) => r === rr && k >= kk && k < kk + 3);
    const kanGaa = (r, k, dr, dk) => { const v = vegg[r][k]; return !((dr === -1 && v.n) || (dr === 1 && v.s) || (dk === -1 && v.v) || (dk === 1 && v.o)); };
    const nr = (r, k, dr, dk) => ({ r: r + dr, k: (k + dk + KOL) % KOL });
    const avstand = (fra) => {   // bredde først fra spilleren; romvesen går ikke inn i rommene
      const d = Array.from({ length: RAD }, () => Array(KOL).fill(99)); d[fra.r][fra.k] = 0; const kø = [[fra.r, fra.k]];
      for (let q = 0; q < kø.length; q++) { const [r, k] = kø[q]; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dr, dk]) => { if (!kanGaa(r, k, dr, dk)) return; const p = nr(r, k, dr, dk); if (iRom(p.r, p.k) >= 0 || d[p.r][p.k] < 99) return; d[p.r][p.k] = d[r][k] + 1; kø.push([p.r, p.k]); }); }
      return d;
    };
    const tilfeldigFjern = (minAvst) => {   // tilfeldig rute langt unna spilleren
      const d = avstand(spiller), mulig = [];
      for (let r = 0; r < RAD; r++) for (let k = 0; k < KOL; k++) if (iRom(r, k) < 0 && d[r][k] >= minAvst && d[r][k] < 99) mulig.push({ r, k });
      return mulig.length ? mulig[Math.floor(Math.random() * mulig.length)] : { r: 0, k: 7 };
    };
    let i = 0, poeng = 0, liv = 3, spiller = { ...START }, fiender = [{ r: 0, k: 7 }, { r: RAD - 1, k: 7 }], blink = 0, slutt = false, etiketter = [], teller = 0;
    const antallFiender = () => Math.min(5, 2 + Math.floor(i / 3));     // flere romvesener etter hvert
    const tikk = () => [7, 6, 5, 5, 4, 4, 3, 3, 3, 2][Math.min(i, 9)];   // raskere: 80 ms per tikk
    const jaktSjanse = () => Math.min(.65, .05 + i * .07);              // flere som jager spilleren
    const nivaa = () => antallFiender() - 1;
    const nyttSpm = () => {
      if (i >= N || liv <= 0) return ferdig(); const q = sp[i];
      ui.spm.innerHTML = `Hvilket ord betyr: <b>${esc(q.tekst)}</b>`; etiketter = stokk(q.valg); ui.liv.textContent = hjerter(liv, 3);
      ui.info.textContent = `Spørsmål ${i + 1} av ${N} · ${poeng} riktige · Nivå ${nivaa()}`;
      spiller = { ...START };
      while (fiender.length < antallFiender()) fiender.push(tilfeldigFjern(7));
      const d = avstand(spiller); fiender.forEach(f => { if (d[f.r][f.k] < 4) Object.assign(f, tilfeldigFjern(7)); });   // ingen romvesen ved start
    };
    const ferdig = () => { slutt = true; stoppTimer(); ferdigBoks(liv > 0 ? 'Du kom gjennom labyrinten!' : 'Tom for liv', `<p>${poeng} av ${N} riktige.</p>`, () => labyrint(o)); };
    function flytt(dk, dr) {
      if (slutt || laast) return;
      if (!kanGaa(spiller.r, spiller.k, dr, dk)) return;
      spiller = nr(spiller.r, spiller.k, dr, dk);
      const rom = iRom(spiller.r, spiller.k);
      if (rom >= 0) {
        const rett = etiketter[rom] === sp[i].riktig;
        if (rett) { poeng++; si(sp[i].riktig); } else { liv--; blink = 12; }
        ui.spm.insertAdjacentHTML('beforeend', ` <span class="${rett ? 'ot-rett' : 'ot-galt'}">${rett ? '✓ Riktig!' : '✗ ' + esc(sp[i].riktig) + ' var riktig'}</span>`);
        i++; laast = true; setTimeout(() => { laast = false; nyttSpm(); }, rett ? 500 : 1300); spiller = { ...START };
      }
    }
    let laast = false;
    function tegn() {
      x.fillStyle = '#1b1440'; x.fillRect(0, 0, W, H);
      ROM.forEach(([r, k], j) => { x.fillStyle = ['#7c3aed', '#1d6fd6', '#c78a00', '#2e8b45'][j]; x.globalAlpha = .55; x.fillRect(k * CW + 2, r * CH + 2, CW * 3 - 4, CH - 4); x.globalAlpha = 1; tekstBoks(x, etiketter[j] || '', (k + 1.5) * CW, (r + .5) * CH, CW * 3 - 6, '#fff', null); });
      x.fillStyle = 'rgba(80,220,255,.55)'; TUN.forEach(r => { x.fillRect(0, r * CH + 4, 4, CH - 8); x.fillRect(W - 4, r * CH + 4, 4, CH - 8); });   // markerer tunnelåpningene
      x.strokeStyle = '#e0b84a'; x.lineWidth = Math.max(2, CW / 22); x.lineCap = 'round'; x.beginPath();
      for (let r = 0; r < RAD; r++) for (let k = 0; k < KOL; k++) { const v = vegg[r][k], X = k * CW, Y = r * CH;
        if (v.n) { x.moveTo(X, Y); x.lineTo(X + CW, Y); } if (v.v) { x.moveTo(X, Y); x.lineTo(X, Y + CH); }
        if (r === RAD - 1 && v.s) { x.moveTo(X, Y + CH); x.lineTo(X + CW, Y + CH); } if (k === KOL - 1 && v.o) { x.moveTo(X + CW, Y); x.lineTo(X + CW, Y + CH); } }
      x.stroke();
      x.font = `${Math.min(CW, CH) * .7}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle';
      fiender.forEach(f => x.fillText('👾', (f.k + .5) * CW, (f.r + .55) * CH));
      if (!(blink && blink % 2)) x.fillText('🧑‍🚀', (spiller.k + .5) * CW, (spiller.r + .55) * CH);
      if (blink) blink--;
    }
    const loop = setInterval(() => {
      if (slutt) return;
      if (++teller % tikk() === 0 && !laast) {
        const d = avstand(spiller);
        fiender.forEach(f => {          // romvesenene går tilfeldig, men jager oftere jo lenger du kommer. De går aldri inn i rommene.
          const mulig = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dr, dk]) => { if (!kanGaa(f.r, f.k, dr, dk)) return false; const p = nr(f.r, f.k, dr, dk); return iRom(p.r, p.k) < 0; });
          if (!mulig.length) return;
          let m = (f.sist && mulig.length > 1) ? mulig.filter(([a, b]) => !(a === -f.sist[0] && b === -f.sist[1])) : mulig;
          if (Math.random() < jaktSjanse()) { const best = Math.min(...mulig.map(([dr, dk]) => { const p = nr(f.r, f.k, dr, dk); return d[p.r][p.k]; })); m = mulig.filter(([dr, dk]) => { const p = nr(f.r, f.k, dr, dk); return d[p.r][p.k] === best; }); }
          const [dr, dk] = m[Math.floor(Math.random() * m.length)]; const p = nr(f.r, f.k, dr, dk); f.r = p.r; f.k = p.k; f.sist = [dr, dk];
        });
      }
      if (!laast && fiender.some(f => f.r === spiller.r && f.k === spiller.k)) {
        liv--; blink = 12; spiller = { ...START }; ui.liv.textContent = hjerter(liv, 3); if (liv <= 0) return ferdig();
        const d = avstand(spiller); fiender.forEach(f => { if (d[f.r][f.k] < 4) Object.assign(f, tilfeldigFjern(7)); });
      }
      tegn();
    }, 80);
    const tast = e => {
      if (slutt || flate.hidden || (aktivRot && aktivRot !== rot)) return;
      if (e.key === 'Escape' && el.classList.contains('ot-full') && !document.fullscreenElement) { settFull(false); return; }
      const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] }[e.key]; if (d) { e.preventDefault(); flytt(d[0], d[1]); }
    };
    document.addEventListener('keydown', tast);
    let hold = null;
    flate.querySelectorAll('[data-d]').forEach(b => {
      const [dk, dr] = b.dataset.d.split(',').map(Number);
      b.addEventListener('pointerdown', e => { e.preventDefault(); aktivRot = rot; flytt(dk, dr); clearInterval(hold); hold = setInterval(() => flytt(dk, dr), 170); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => b.addEventListener(t, () => clearInterval(hold)));
    });
    let sveip = null;
    c.addEventListener('pointerdown', e => { sveip = [e.clientX, e.clientY]; aktivRot = rot; });
    c.addEventListener('pointerup', e => { if (!sveip) return; const dx = e.clientX - sveip[0], dy = e.clientY - sveip[1]; sveip = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return; if (Math.abs(dx) > Math.abs(dy)) flytt(Math.sign(dx), 0); else flytt(0, Math.sign(dy)); });
    const omstor = () => { tilpass(); tegn(); };
    window.addEventListener('resize', omstor); document.addEventListener('fullscreenchange', omstor);
    stoppTimer = () => { clearInterval(loop); clearInterval(hold); document.removeEventListener('keydown', tast); window.removeEventListener('resize', omstor); document.removeEventListener('fullscreenchange', omstor); try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) {} };
    nyttSpm(); tilpass(); tegn();
    try { if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); } catch (e) {}   // helskjerm (krever at eleven nettopp har trykket)
  }

  // ---- 2 skyt riktig svar: trykk på riktig ord før det faller ned
  function skyt(o) {
    const N = 10, sp = spillSporsmal(o, N), ui = spillRamme('Skyt', 'Trykk på ordet som passer, før det faller ned. Du kan også bruke tastene 1–4.');
    const { c, x, W, H } = lerret(ui.flate, .6);
    let i = 0, poeng = 0, liv = 3, bobler = [], skudd = null, slutt = false, sist = performance.now(), fart = H / 14;
    const stjerner = Array.from({ length: 60 }, () => [Math.random() * W, Math.random() * H, Math.random() * 1.5 + .3]);
    const nyRunde = () => {
      if (i >= N || liv <= 0) return ferdig();
      const q = sp[i]; ui.spm.innerHTML = `Hvilket ord betyr: <b>${esc(q.tekst)}</b>`; ui.info.textContent = `Spørsmål ${i + 1} av ${N} · ${poeng} poeng`; ui.liv.textContent = hjerter(liv, 3);
      const valg = stokk(q.valg); bobler = valg.map((v, j) => ({ t: v, x: W * (j + .5) / valg.length, y: -30 - Math.random() * 70, r: Math.min(W / valg.length / 2 - 6, 70), nr: j + 1, ut: false }));
      fart = H / (16 - Math.min(6, i * .6));
    };
    const ferdig = () => { slutt = true; stoppTimer(); ferdigBoks(liv > 0 ? 'Bra skutt!' : 'Tom for liv', `<p>${poeng} av ${N} riktige.</p>`, () => skyt(o)); };
    const treff = b => {
      if (slutt || b.ut) return;
      skudd = { x: b.x, y: b.y, t: 10 }; b.ut = true;
      const rett = b.t === sp[i].riktig;
      if (rett) { poeng++; si(b.t); i++; setTimeout(nyRunde, 450); }
      else { liv--; ui.liv.textContent = hjerter(liv, 3); if (liv <= 0) setTimeout(ferdig, 500); }
    };
    c.addEventListener('pointerdown', e => {
      aktivRot = rot; const r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const b = bobler.find(b => !b.ut && Math.hypot(px - b.x, py - b.y) < b.r + 8); if (b) treff(b);
    });
    const tast = e => { if (slutt || flate.hidden || (aktivRot && aktivRot !== rot)) return; const n = Number(e.key); if (n >= 1 && n <= bobler.length) { const b = bobler.find(x => x.nr === n); if (b) treff(b); } };
    document.addEventListener('keydown', tast);
    let raf;
    const loop = t => {
      const dt = Math.min(.05, (t - sist) / 1000); sist = t;
      x.fillStyle = '#0d1230'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff'; stjerner.forEach(s => { s[1] = (s[1] + s[2] * 20 * dt) % H; x.globalAlpha = .6; x.fillRect(s[0], s[1], s[2], s[2]); }); x.globalAlpha = 1;
      if (!slutt) bobler.forEach(b => {
        if (b.ut) return; b.y += fart * dt;
        if (b.y - b.r > H - 40) { b.ut = true; if (b.t === sp[i].riktig) { liv--; ui.liv.textContent = hjerter(liv, 3); ui.spm.insertAdjacentHTML('beforeend', ` <span class="ot-galt">✗ ${esc(sp[i].riktig)} slapp unna</span>`); i++; setTimeout(nyRunde, 1200); } }
      });
      bobler.forEach(b => {
        if (b.ut) return;
        x.fillStyle = 'rgba(80,140,255,.25)'; x.strokeStyle = '#8fb8ff'; x.lineWidth = 2; x.beginPath(); x.arc(b.x, b.y, b.r, 0, 7); x.fill(); x.stroke();
        tekstBoks(x, b.t, b.x, b.y, b.r * 2 - 6, '#fff', null);
        x.font = '600 12px system-ui'; x.fillStyle = '#8fb8ff'; x.fillText(b.nr, b.x, b.y + b.r - 10);
      });
      x.font = '34px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🚀', W / 2, H - 24);
      if (skudd && skudd.t-- > 0) { x.strokeStyle = '#ffde59'; x.lineWidth = 4; x.beginPath(); x.moveTo(W / 2, H - 44); x.lineTo(skudd.x, skudd.y); x.stroke(); x.font = '30px system-ui'; x.fillText('💥', skudd.x, skudd.y); }
      if (!slutt) raf = requestAnimationFrame(loop);
    };
    stoppTimer = () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', tast); };
    nyRunde(); raf = requestAnimationFrame(loop);
  }

  // ---- 3 kappløp mot maskinen (nedtelling, svingende fart, tilpasset: kampen holdes jevn)
  function kapp(o) {
    const N = 10, SEK = 5.5, sp = spillSporsmal(o, N + 8), ui = spillRamme('Kappløp', 'Svar riktig for å kjøre fram. Tre riktige på rad gir turbo 🔥. Rekker du i mål før maskinen?');
    ui.flate.innerHTML = `<div class="ot-bane"><div class="felt"><span class="bil" id="kDeg">🏎️</span><span class="navn">Du</span></div><div class="felt"><span class="bil" id="kMaskin">🚙</span><span class="navn">Maskinen</span></div><div class="maal">🏁</div></div><div class="ot-alt" id="kValg"></div>`;
    let i = 0, meg = 0, maskin = 0, slutt = false, laast = true, riktige = 0, rekke = 0, mult = 1, skiftT = 0, t = 0, loop = null, ned = 3;
    const vis = () => {
      $('kDeg').style.left = `${Math.min(N, meg) / N * 88}%`; $('kMaskin').style.left = `${Math.min(N, maskin) / N * 88}%`;
      ui.info.textContent = `${riktige} riktige${rekke >= 2 ? ' · 🔥 ' + rekke + ' på rad' : ''}`;
      ui.liv.textContent = Math.abs(meg - maskin) < .4 ? '🟡 Side om side!' : meg > maskin ? '🟢 Du leder' : '🔴 Maskinen leder';
    };
    const nytt = () => {
      if (slutt) return; const q = sp[i % sp.length]; laast = false;
      ui.spm.innerHTML = `Hvilket ord betyr: <b>${esc(q.tekst)}</b>`;
      $('kValg').innerHTML = q.valg.map((v, j) => `<button class="ot-svar" data-j="${j}">${esc(v)}</button>`).join('');
      $('kValg').querySelectorAll('.ot-svar').forEach(b => b.onclick = () => {
        if (laast || slutt) return; laast = true; const v = q.valg[b.dataset.j], rett = v === q.riktig;
        b.classList.add(rett ? 'rett' : 'galt');
        if (rett) { rekke++; riktige++; meg += rekke >= 3 ? 1.5 : 1; si(v); if (rekke >= 3) ui.spm.insertAdjacentHTML('beforeend', ' <span class="ot-rett">🔥 Turbo!</span>'); }
        else { rekke = 0; maskin += .4; $('kValg').querySelectorAll('.ot-svar').forEach(c => { if (q.valg[c.dataset.j] === q.riktig) c.classList.add('rett'); }); }
        vis(); i++;
        if (meg >= N) return ferdig(true);
        setTimeout(nytt, rett ? 250 : 1000);
      });
    };
    const ferdig = vant => { slutt = true; stoppTimer(); setTimeout(() => ferdigBoks(vant ? 'Du vant! 🏆' : 'Maskinen vant denne gangen', `<p>${riktige} riktige svar.</p>`, () => kapp(o)), 700); };
    const begynn = () => {
      ui.spm.innerHTML = '<b>🚦 KJØR!</b>'; nytt();
      loop = setInterval(() => {
        if (slutt) return; t += .05;
        if (t > skiftT) { mult = .7 + Math.random() * .75; skiftT = t + 1.2 + Math.random() * 1.8; }   // maskinen skifter fart
        const gap = meg - maskin, k = gap > 2.5 ? 1.25 : gap < -2.5 ? .85 : 1;                          // holder kampen jevn
        maskin += .05 / SEK * mult * k; vis(); if (maskin >= N) ferdig(false);
      }, 50);
    };
    ui.spm.innerHTML = `<b>Gjør deg klar … ${ned}</b>`; vis();
    const nedtell = setInterval(() => { ned--; if (ned > 0) ui.spm.innerHTML = `<b>Gjør deg klar … ${ned}</b>`; else { clearInterval(nedtell); begynn(); } }, 700);
    stoppTimer = () => { clearInterval(nedtell); clearInterval(loop); };
  }

  if (!kompakt) start();
  }

  window.ORDTRENING = { monter };
  const hel = document.getElementById('ot');
  if (hel) {
    // #quiz eller #quiz&dk=1.3 (delkapittel valgt på forhånd, f.eks. fra Lærerlab)
    const hdel = location.hash.slice(1).split('&'), fraHash = hdel[0];
    const hDk = (hdel.find(x => x.indexOf('dk=') === 0) || '').slice(3);
    monter(hel, JSON.parse(document.getElementById('ordtrening').textContent),
      { kap: hel.dataset.kap, fag: hel.dataset.fag, hash: true, startDk: hDk ? decodeURIComponent(hDk) : '', modus: ['kort', 'quiz', 'fyll', 'memory', 'ordsok', 'kryss', 'gjett', 'stokk', 'luke', 'labyrint', 'skyt', 'kapp'].includes(fraHash) ? fraHash : 'kort' });
  }
})();
