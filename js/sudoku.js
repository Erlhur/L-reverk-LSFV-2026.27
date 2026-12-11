/* Sudoku (11.12.2026): tre nivåer – lett (4×4), middels (6×6), vanskelig (9×9). Hver oppgave har nøyaktig én løsning. */
(function () {
  'use strict';
  const rot = document.getElementById('su'); if (!rot) return;
  const NIVA = {
    lett: { n: 4, br: 2, bc: 2, fjern: 8, navn: 'Lett', tekst: 'Tallene 1–4' },
    middels: { n: 6, br: 2, bc: 3, fjern: 20, navn: 'Middels', tekst: 'Tallene 1–6' },
    vanskelig: { n: 9, br: 3, bc: 3, fjern: 50, navn: 'Vanskelig', tekst: 'Tallene 1–9' }
  };
  let niva = 'lett', P = null, valgt = -1, startTid = 0, tid = null, ferdig = false;
  const stokk = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function lov(g, c, v, N) {          // kan v stå i celle c?
    const { n, br, bc } = N, r = Math.floor(c / n), k = c % n;
    for (let i = 0; i < n; i++) { if (g[r * n + i] === v || g[i * n + k] === v) return false; }
    const r0 = r - r % br, k0 = k - k % bc;
    for (let i = 0; i < br; i++) for (let j = 0; j < bc; j++) if (g[(r0 + i) * n + k0 + j] === v) return false;
    return true;
  }
  function tell(g, N, maks) {         // antall løsninger (opp til maks)
    const n = N.n; let best = -1, kand = null;
    for (let c = 0; c < n * n; c++) if (!g[c]) {
      const k = []; for (let v = 1; v <= n; v++) if (lov(g, c, v, N)) k.push(v);
      if (best < 0 || k.length < kand.length) { best = c; kand = k; if (k.length < 2) break; }
    }
    if (best < 0) return 1;
    let sum = 0;
    for (const v of kand) { g[best] = v; sum += tell(g, N, maks - sum); g[best] = 0; if (sum >= maks) break; }
    return sum;
  }
  function fyllRutenett(N) {
    const g = new Array(N.n * N.n).fill(0);
    const rek = c => {
      if (c === g.length) return true;
      for (const v of stokk(Array.from({ length: N.n }, (_, i) => i + 1))) if (lov(g, c, v, N)) { g[c] = v; if (rek(c + 1)) return true; g[c] = 0; }
      return false;
    };
    rek(0); return g;
  }
  function lag(N) {
    const los = fyllRutenett(N), opp = los.slice(); let fjernet = 0;
    for (const c of stokk(los.map((_, i) => i))) {
      if (fjernet >= N.fjern) break;
      const v = opp[c]; opp[c] = 0;
      if (tell(opp.slice(), N, 2) === 1) fjernet++; else opp[c] = v;
    }
    return { N, los, opp, g: opp.slice(), gitt: opp.map(x => x !== 0) };
  }

  rot.innerHTML = `<div class="su-niva" role="group" aria-label="Velg nivå">${Object.keys(NIVA).map(k => `<button data-n="${k}"><b>${NIVA[k].navn}</b><span>${NIVA[k].tekst}</span></button>`).join('')}</div>
    <div class="su-flate" id="suFlate"></div>`;
  const flate = rot.querySelector('#suFlate');
  rot.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { niva = b.dataset.n; ny(); });

  function ny() {
    rot.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('paa', b.dataset.n === niva));
    flate.innerHTML = '<p class="su-vent">Lager en ny oppgave …</p>';
    setTimeout(() => { P = lag(NIVA[niva]); valgt = -1; ferdig = false; startTid = Date.now(); tegn(); klokke(); }, 20);
  }
  function klokke() { clearInterval(tid); tid = setInterval(() => { const e = document.getElementById('suTid'); if (e && !ferdig) { const s = Math.floor((Date.now() - startTid) / 1000); e.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); } }, 1000); }
  function feil() {                   // celler som bryter en regel (dobbelt tall)
    const { N, g } = P, f = new Set();
    g.forEach((v, c) => { if (v) { g[c] = 0; if (!lov(g, c, v, N)) f.add(c); g[c] = v; } });
    return f;
  }
  function tegn() {
    const { N, g, gitt } = P, n = N.n, f = feil();
    const like = valgt >= 0 && g[valgt] ? g[valgt] : 0;
    let html = `<div class="su-info"><span>⏱ <b id="suTid">0:00</b></span><span class="su-mld" id="suMld" aria-live="polite"></span></div>
      <div class="su-brett" style="--n:${n}">`;
    for (let c = 0; c < n * n; c++) {
      const r = Math.floor(c / n), k = c % n;
      const kl = ['su-c', gitt[c] ? 'gitt' : '', c === valgt ? 'valgt' : '', f.has(c) ? 'feil' : '', like && g[c] === like && c !== valgt ? 'lik' : '',
        (k + 1) % N.bc === 0 && k < n - 1 ? 'hoyre' : '', (r + 1) % N.br === 0 && r < n - 1 ? 'nederst' : ''].filter(Boolean).join(' ');
      html += `<button class="${kl}" data-c="${c}" aria-label="Rad ${r + 1}, kolonne ${k + 1}${g[c] ? ', ' + g[c] : ', tom'}">${g[c] || ''}</button>`;
    }
    html += `</div><div class="su-tall">${Array.from({ length: n }, (_, i) => `<button data-v="${i + 1}">${i + 1}</button>`).join('')}<button data-v="0" class="su-slett" aria-label="Visk ut">⌫</button></div>
      <div class="su-knapper"><button data-h="sjekk">✔ Sjekk</button><button data-h="hint">💡 Hint</button><button data-h="vis">Vis fasit</button><button data-h="ny">↻ Ny oppgave</button></div>`;
    flate.innerHTML = html;
    flate.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { valgt = Number(b.dataset.c); tegn(); });
    flate.querySelectorAll('[data-v]').forEach(b => b.onclick = () => sett(Number(b.dataset.v)));
    flate.querySelector('[data-h="ny"]').onclick = ny;
    flate.querySelector('[data-h="sjekk"]').onclick = sjekk;
    flate.querySelector('[data-h="hint"]').onclick = hint;
    flate.querySelector('[data-h="vis"]').onclick = () => { P.g = P.los.slice(); ferdig = true; tegn(); mld('Her er løsningen.'); };
    if (ferdig) { const e = document.getElementById('suTid'); if (e && P.tidTekst) e.textContent = P.tidTekst; }
  }
  const mld = t => { const e = document.getElementById('suMld'); if (e) e.textContent = t; };
  function sett(v) {
    if (valgt < 0 || P.gitt[valgt] || ferdig) return;
    P.g[valgt] = v; const klar = P.g.every((x, i) => x === P.los[i]);
    if (klar) { ferdig = true; const s = Math.floor((Date.now() - startTid) / 1000); P.tidTekst = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
    tegn(); if (klar) mld('🎉 Riktig! Bra jobba!');
  }
  function sjekk() {
    const feilTall = P.g.filter((v, i) => v && v !== P.los[i]).length, tom = P.g.filter(v => !v).length;
    if (feilTall) mld(`${feilTall} tall er feil. Se etter røde ruter.`);
    else mld(tom ? `Alt riktig så langt. ${tom} ruter igjen.` : 'Alt riktig!');
    if (feilTall) flate.querySelectorAll('[data-c]').forEach(b => { const c = Number(b.dataset.c); if (P.g[c] && P.g[c] !== P.los[c]) b.classList.add('feil'); });
  }
  function hint() {
    if (ferdig) return;
    const tomme = P.g.map((v, i) => (!v || v !== P.los[i]) ? i : -1).filter(i => i >= 0); if (!tomme.length) return;
    const c = valgt >= 0 && tomme.includes(valgt) ? valgt : tomme[Math.floor(Math.random() * tomme.length)];
    valgt = c; P.g[c] = P.los[c];
    const klar = P.g.every((x, i) => x === P.los[i]); if (klar) ferdig = true;
    tegn(); mld(klar ? '🎉 Ferdig!' : 'Jeg fylte ut ett tall for deg.');
  }
  document.addEventListener('keydown', e => {
    if (!P || valgt < 0) return; const n = P.N.n;
    if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) sett(Number(e.key));
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') sett(0);
    else if (e.key.startsWith('Arrow')) { e.preventDefault(); const r = Math.floor(valgt / n), k = valgt % n;
      const nr = Math.min(n - 1, Math.max(0, r + (e.key === 'ArrowDown') - (e.key === 'ArrowUp'))), nk = Math.min(n - 1, Math.max(0, k + (e.key === 'ArrowRight') - (e.key === 'ArrowLeft')));
      valgt = nr * n + nk; tegn(); const b = flate.querySelector('.valgt'); if (b) b.focus(); }
  });
  ny();
})();
