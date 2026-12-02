/* Holo-TDA v3 — application logic (language-neutral; all text comes from window.I18N)
 * Real computations: three-coin probabilities, XOR / Hamming, K4 symmetries,
 * Vietoris-Rips persistent homology (column reduction over Z2), a 4-cycle on Q6.
 */
'use strict';

const $ = (id) => document.getElementById(id);
const I18N = (typeof window !== 'undefined' && window.I18N) || { ui: {}, trigrams: {}, hex: {} };
const STORAGE_KEY = 'holo-tda-v3';
const REFERENCE_SUMS = [8, 9, 7, 9, 6, 8]; // #32 Heng → #39 Jian

function t(key, vars) {
  let s = I18N.ui[key];
  if (s === undefined) return key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}
const defaultIntent = () => t('chip_text_0');

const appState = { intent: '', intentLocked: false, tosses: [], epsilon: 1, selectedCycleIdx: 0 };

// =========================================================================
// 1. BIT HELPERS
// =========================================================================
function getHexInfo(bits) {
  const lower = bits.slice(0, 3), upper = bits.slice(3, 6);
  const data = HEXAGRAM_TABLE[`${lower}_${upper}`] || { num: 0, name: '?' };
  const tx = I18N.hex[data.num] || ['', ''];
  const tri = b => ({ ...TRIGRAMS[b], tr: (I18N.trigrams[b] || [''])[0] });
  return { bits, lower, upper, lowerTri: tri(lower), upperTri: tri(upper), num: data.num, name: data.name, tr: tx[0], summary: tx[1] };
}
function hammingDistance(a, b) { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d; }
function reverseBits(bits) { return bits.split('').reverse().join(''); }
function complementBits(bits) { return bits.split('').map(c => (c === '1' ? '0' : '1')).join(''); }
function xorBits(a, b) { let o = ''; for (let i = 0; i < a.length; i++) o += a[i] === b[i] ? '0' : '1'; return o; }
function flipBit(s, i) { return s.slice(0, i) + (s[i] === '1' ? '0' : '1') + s.slice(i + 1); }
function primaryBitsOf(ts) { return ts.map(x => String(x.bit)).join(''); }
function targetBitsOf(ts) { return ts.map(x => String(x.moving ? 1 - x.bit : x.bit)).join(''); }
function movingIndices(ts) { return ts.map((x, i) => (x.moving ? i : -1)).filter(i => i >= 0); }

function tossFromSum(sum) {
  const coins = { 6: [2, 2, 2], 7: [2, 2, 3], 8: [2, 3, 3], 9: [3, 3, 3] }[sum];
  return { coins: coins.slice(), sum, bit: (sum === 7 || sum === 9) ? 1 : 0, moving: (sum === 6 || sum === 9) };
}
function randomCoin() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) { const b = new Uint8Array(1); crypto.getRandomValues(b); return (b[0] & 1) ? 3 : 2; }
  return Math.random() < 0.5 ? 2 : 3;
}
function makeToss() {
  const coins = [randomCoin(), randomCoin(), randomCoin()];
  const sum = coins[0] + coins[1] + coins[2];
  return { coins, sum, bit: (sum === 7 || sum === 9) ? 1 : 0, moving: (sum === 6 || sum === 9) };
}

// =========================================================================
// 2. K4 SYMMETRIES & KING WEN PAIRS
// =========================================================================
function computeK4Symmetries(bits) {
  const rev = reverseBits(bits), comp = complementBits(bits), compRev = complementBits(rev);
  const info = getHexInfo(bits);
  let orbitType = t('js_orbit_generic'), partner = getHexInfo(rev), rule = t('js_rule_generic');
  if (rev === bits) { orbitType = t('js_orbit_pal'); partner = getHexInfo(comp); rule = t('js_rule_pal'); }
  else if (rev === comp) { orbitType = t('js_orbit_anti'); rule = t('js_rule_anti'); }
  const lo = Math.min(info.num, partner.num), hi = Math.max(info.num, partner.num);
  return {
    rev: getHexInfo(rev), comp: getHexInfo(comp), compRev: getHexInfo(compRev),
    dRev: hammingDistance(bits, rev), dComp: 6, dCompRev: hammingDistance(bits, compRev),
    orbitType, partner, rule, kingWenOk: hi - lo === 1 && lo % 2 === 1, pairLabel: `#${lo}–#${hi}`
  };
}

// =========================================================================
// 3. VIETORIS-RIPS PERSISTENT HOMOLOGY (Z2, dim ≤ 2, Hamming metric)
// =========================================================================
function buildPointCloud(ts) {
  const h = primaryBitsOf(ts);
  const pts = [];
  const add = (bits, label) => {
    const ex = pts.find(p => p.bits === bits);
    if (ex) { if (!ex.labels.includes(label)) ex.labels.push(label); } else pts.push({ bits, labels: [label] });
  };
  add(h, 'h');
  const mv = movingIndices(ts);
  let cur = h;
  mv.forEach((i, k) => { cur = flipBit(cur, i); add(cur, k === mv.length - 1 ? "h'" : `m${k + 1}`); });
  if (mv.length === 0) add(h, "h'");
  add(reverseBits(h), 'rev');
  add(complementBits(h), 'comp');
  add(complementBits(reverseBits(h)), 'comp∘rev');
  return pts;
}
function symDiff(a, b) {
  const out = []; let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (j >= b.length || (i < a.length && a[i] < b[j])) out.push(a[i++]);
    else if (i >= a.length || b[j] < a[i]) out.push(b[j++]);
    else { i++; j++; }
  }
  return out;
}
function ripsPersistence(points) {
  const n = points.length;
  const D = points.map(p => points.map(q => hammingDistance(p.bits, q.bits)));
  const S = [];
  for (let i = 0; i < n; i++) S.push({ v: [i], f: 0, dim: 0 });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) S.push({ v: [i, j], f: D[i][j], dim: 1 });
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++)
    S.push({ v: [i, j, k], f: Math.max(D[i][j], D[i][k], D[j][k]), dim: 2 });
  S.sort((a, b) => a.f - b.f || a.dim - b.dim || a.v.join(',').localeCompare(b.v.join(','), 'en', { numeric: true }));
  const index = new Map(S.map((s, idx) => [s.v.join(','), idx]));
  const lowToCol = new Map(), reduced = [], isLow = new Set(), bars = [];
  S.forEach((s, j) => {
    let col = [];
    if (s.dim > 0) {
      for (let r = 0; r < s.v.length; r++) col.push(index.get(s.v.filter((_, q) => q !== r).join(',')));
      col.sort((a, b) => a - b);
    }
    while (col.length && lowToCol.has(col[col.length - 1])) col = symDiff(col, reduced[lowToCol.get(col[col.length - 1])]);
    reduced[j] = col;
    if (col.length) {
      const low = col[col.length - 1];
      lowToCol.set(low, j); isLow.add(low);
      if (s.f > S[low].f) bars.push({ dim: S[low].dim, birth: S[low].f, death: s.f });
    }
  });
  S.forEach((s, j) => { if (s.dim < 2 && reduced[j].length === 0 && !isLow.has(j)) bars.push({ dim: s.dim, birth: s.f, death: Infinity }); });
  bars.sort((a, b) => a.dim - b.dim || (b.death - b.birth) - (a.death - a.birth) || a.birth - b.birth);
  return { bars, n, D };
}
function bettiAt(bars, eps, dim) { return bars.filter(b => b.dim === dim && b.birth <= eps && eps < b.death).length; }

// =========================================================================
// 4. INNER–OUTER HARMONY (Hamming distance between lower & upper trigram)
// =========================================================================
function computeHarmony(bits) {
  const lo = bits.slice(0, 3), up = bits.slice(3, 6), d = hammingDistance(lo, up);
  return { d, lowerName: TRIGRAMS[lo].name, upperName: TRIGRAMS[up].name, lowerTr: I18N.trigrams[lo][0], upperTr: I18N.trigrams[up][0], text: t('js_harm_' + d) };
}

// =========================================================================
// 5. 4-CYCLE ON Q6
// =========================================================================
function getCycleForHexagram(ts) {
  const h = primaryBitsOf(ts), mv = movingIndices(ts);
  let i, j, why;
  if (mv.length >= 2) { i = mv[0]; j = mv[1]; why = t('js_why_two', { i, j }); }
  else if (mv.length === 1) { i = mv[0]; j = (mv[0] + 3) % 6; why = t('js_why_one', { i, j }); }
  else { i = 2; j = 3; why = t('js_why_none'); }
  const area = k => t(k < 3 ? 'js_area_inner' : 'js_area_outer');
  const n1 = flipBit(h, i), n2 = flipBit(n1, j), n3 = flipBit(n2, i);
  const raw = [
    { bits: h, role: t('js_role_0'), note: t('js_note_0') },
    { bits: n1, role: t('js_role_1', { i }), note: t('js_note_1', { area: area(i) }) },
    { bits: n2, role: t('js_role_2', { j }), note: t('js_note_2', { area: area(j) }) },
    { bits: n3, role: t('js_role_3', { i }), note: t('js_note_3') }
  ];
  const nodes = raw.map(n => ({ ...n, info: getHexInfo(n.bits) }));
  const path = nodes.map(n => '#' + n.info.num).concat('#' + nodes[0].info.num).join(' → ');
  return { nodes, steps: 4, summary: t('js_cycle_summary', { why, path }) };
}

// =========================================================================
// 6. INTERACTION
// =========================================================================
function scrollToStep(id) {
  const el = $(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  ['pill-step-1', 'pill-step-2', 'pill-step-3'].forEach(p => $(p) && $(p).classList.remove('is-active'));
  const p = $('pill-' + id);
  if (p) p.classList.add('is-active');
}
function setStatus(text, warn) { const m = $('intent-status'); if (!m) return; m.textContent = text; m.classList.toggle('is-warn', !!warn); }
function handleIntentChange(val) { appState.intent = val; if (appState.tosses.length === 6) renderPromptPanel(); appState.intentLocked = false; qCheckOverride = false; setStatus(''); if ($('q-check')) $('q-check').hidden = true; persistState(); }
function applyIntentTemplate(i) {
  const text = t('chip_text_' + i);
  $('intent-input').value = text; appState.intent = text;
  setStatus(t('js_tpl_loaded')); persistState();
}
function lockIntentionAndProceed() {
  const val = $('intent-input').value.trim();
  if (val.length < 5) { setStatus(t('js_need_question'), true); return; }
  if (!qCheckOverride) {
    const issues = checkQuestion(val);
    if (issues.length) { renderQuestionCheck(issues, questionTemplates(val)); setStatus(''); return; }
  }
  qCheckOverride = false;
  if ($('q-check')) $('q-check').hidden = true;
  appState.intent = val; appState.intentLocked = true;
  if (appState.tosses.length >= 6) startNewReading(); // a new question starts a new reading
  setStatus(t('js_locked'));
  $('pill-step-1').classList.add('is-done');
  persistState(); scrollToStep('step-2');
}
function startNow() {
  scrollToStep('step-1');
  const ta = $('intent-input');
  setTimeout(() => { ta.focus({ preventScroll: true }); ta.select(); }, 450);
}
function toggleTooltip(id) { const el = $(id); if (el) el.hidden = !el.hidden; }

function tossCoinsOnce() {
  if (appState.tosses.length >= 6) { startNewReading(); return; }
  const x = makeToss(); appState.tosses.push(x); animateCoins(x.coins); afterTossChange(true);
}
// Start a fresh reading without the double-click confirmation (keeps the question)
function startNewReading() {
  appState.tosses = []; appState.selectedCycleIdx = 0;
  resetCoins();
  $('last-toss-desc').textContent = t('js_start_hint');
  $('last-toss-sum').textContent = '—';
  $('last-toss-sum').className = 'badge';
  afterTossChange(false);
  scrollToStep('step-2');
}
function completeAllTosses() {
  if (appState.tosses.length >= 6) return;
  while (appState.tosses.length < 6) appState.tosses.push(makeToss());
  animateCoins(appState.tosses[5].coins); afterTossChange(true);
}
function loadReferencePreset() {
  appState.intent = defaultIntent(); appState.intentLocked = true;
  $('intent-input').value = appState.intent;
  appState.tosses = REFERENCE_SUMS.map(tossFromSum); appState.selectedCycleIdx = 0;
  animateCoins(appState.tosses[5].coins); afterTossChange(true); scrollToStep('step-3');
}
function resetSimulation(btn) {
  if (btn && btn.dataset.armed !== 'true') {
    btn.dataset.armed = 'true'; btn.textContent = t('js_reset_confirm');
    setTimeout(() => { btn.dataset.armed = 'false'; btn.textContent = t('js_reset'); }, 3000);
    return;
  }
  if (btn) { btn.dataset.armed = 'false'; btn.textContent = t('js_reset'); }
  appState.tosses = []; appState.selectedCycleIdx = 0;
  resetCoins();
  $('last-toss-desc').textContent = t('js_start_hint');
  $('last-toss-sum').textContent = '—';
  afterTossChange(false);
}
function resetCoins() {
  for (let i = 0; i < 3; i++) { $(`coin-${i}-txt`).textContent = '?'; $(`coin-${i}-lbl`).textContent = `${t('js_coin', { n: i + 1 })}: —`; }
}
function afterTossChange(anim) {
  if (appState.tosses.length < 6) appState.selectedCycleIdx = 0;
  renderTossState(anim); updateShareHash(); persistState();
}
function updateEpsilon(val) {
  const num = parseFloat(val);
  appState.epsilon = isNaN(num) ? 1 : Math.max(0, Math.min(6, num));
  $('eps-readout').textContent = appState.epsilon.toFixed(1);
  $('eps-slider').value = appState.epsilon;
  if (appState.tosses.length === 6) renderLayer2();
  persistState();
}
function selectCycleNode(idx) { appState.selectedCycleIdx = idx; if (appState.tosses.length === 6) renderLayer3(); persistState(); }
function handleCycleNodeKey(e, idx) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectCycleNode(idx); } }

function updateShareHash() {
  const url = new URL(window.location.href);
  url.hash = appState.tosses.length === 6 ? 'r=' + appState.tosses.map(x => x.sum).join('') : '';
  history.replaceState(null, '', url.toString().replace(/#$/, ''));
}
function readShareHash() { const m = /r=([6-9]{6})/.exec(window.location.hash); return m ? m[1].split('').map(Number) : null; }
async function copyShareLink() {
  const msg = $('share-status');
  try { await navigator.clipboard.writeText(window.location.href); msg.textContent = t('js_copied'); }
  catch (_e) { msg.textContent = t('js_copy_fail'); }
}

function exportReport() {
  if (appState.tosses.length < 6) return;
  const h = primaryBitsOf(appState.tosses), tg = targetBitsOf(appState.tosses);
  const p = getHexInfo(h), q = getHexInfo(tg);
  const k4 = computeK4Symmetries(h), harm = computeHarmony(h);
  const pts = buildPointCloud(appState.tosses), ph = ripsPersistence(pts);
  const cyc = getCycleForHexagram(appState.tosses);
  const fmt = b => `[${b.birth}, ${b.death === Infinity ? '∞' : b.death})`;
  const content = [
    t('js_rep_title'), '='.repeat(t('js_rep_title').length),
    `${t('js_rep_question')}: ${appState.intent}`,
    `${t('js_rep_tosses')}: ${appState.tosses.map(x => x.sum).join(' ')}`,
    '', `[${t('js_rep_layer', { n: 1 })}]`,
    `${t('l1_primary')}: #${p.num} ${p.name} (${p.tr}) [${h}] — ${t('js_lower')}: ${p.lowerTri.name}, ${t('js_upper')}: ${p.upperTri.name}`,
    `  ${p.summary}`,
    `${t('l1_target')}: #${q.num} ${q.name} (${q.tr}) [${tg}]`,
    `  ${q.summary}`,
    `u = ${xorBits(h, tg)}, d_H(h, h') = ${hammingDistance(h, tg)}`,
    '', `[${t('js_rep_layer', { n: 2 })}]`,
    `K4: ${k4.orbitType}; King Wen ${k4.pairLabel}`,
    `rev: #${k4.rev.num} ${k4.rev.name} (d_H=${k4.dRev}) | comp: #${k4.comp.num} ${k4.comp.name} (d_H=6) | comp∘rev: #${k4.compRev.num} ${k4.compRev.name} (d_H=${k4.dCompRev})`,
    `${t('tda_cloud')} ${pts.map(x => `${x.bits}(${x.labels.join('/')})`).join(', ')}`,
    `H0: ${ph.bars.filter(b => b.dim === 0).map(fmt).join(' ')}`,
    `H1: ${ph.bars.filter(b => b.dim === 1).map(fmt).join(' ') || '—'}`,
    `${t('harm_label')}: d_H(${harm.lowerName}, ${harm.upperName}) = ${harm.d}/3 — ${harm.text}`,
    '', `[${t('js_rep_layer', { n: 3 })}]`,
    cyc.summary, '',
    '', window.location.href, '', t('js_rep_note')
  ].join('\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `holo-tda-${p.num}-${q.num}.txt`;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// =========================================================================
// 7. RENDERING
// =========================================================================
function animateCoins(coins) {
  for (let i = 0; i < 3; i++) {
    const svg = $(`coin-${i}`);
    svg.classList.remove('is-flipping'); void svg.offsetWidth; svg.classList.add('is-flipping');
    setTimeout(() => svg.classList.remove('is-flipping'), 440);
    $(`coin-${i}-txt`).textContent = String(coins[i]);
    $(`coin-${i}-lbl`).textContent = `${t('js_coin', { n: i + 1 })}: ${coins[i] === 3 ? t('js_heads') : t('js_tails')}`;
  }
}

function renderTossState(flash) {
  const count = appState.tosses.length;
  $('toss-counter-badge').textContent = t('js_toss_counter', { n: count });
  const btnOne = $('btn-toss-one');
  btnOne.disabled = false;
  btnOne.textContent = count >= 6 ? t('js_new_reading') : t('js_toss_btn', { n: count });
  $('btn-toss-all').disabled = count >= 6;
  const cb = $('collapse-state-badge');
  cb.textContent = count === 6 ? t('js_collapse_done') : t('js_lines', { n: count });
  cb.className = count === 6 ? 'badge is-positive' : 'badge';
  if (count > 0) {
    const last = appState.tosses[count - 1];
    $('last-toss-desc').textContent = t('js_last_desc', { i: count - 1, coins: last.coins.join(' + '), sum: last.sum, label: t('js_sum_' + last.sum) });
    $('last-toss-sum').textContent = t('js_total', { n: last.sum });
    $('last-toss-sum').className = last.moving ? 'badge is-amber' : 'badge';
  }
  renderHexBuilder();
  renderQ6Projection(flash && count === 6);
  const done = count === 6;
  $('report-pending-banner').hidden = done;
  $('report-layers').hidden = !done;
  $('btn-export-report').disabled = !done;
  $('btn-share').disabled = !done;
  $('pill-step-2').classList.toggle('is-done', done);
  $('pill-step-3').classList.toggle('is-done', done);
  if (done) { renderLayer1(); renderLayer2(); renderLayer3(); renderPromptPanel(); }
}

function renderHexBuilder() {
  let html = '';
  for (let idx = 5; idx >= 0; idx--) {
    if (idx === 2) html += `<div class="trigram-divider">${t('js_divider')}</div>`;
    const x = appState.tosses[idx];
    if (!x) {
      html += `<div class="hex-line-row"><span class="label-mono">b${idx}</span><svg class="hex-bar-svg" viewBox="0 0 180 14" aria-hidden="true"><line x1="6" y1="7" x2="174" y2="7" stroke="var(--outline-variant)" stroke-width="2" stroke-dasharray="4 4"></line></svg><span class="label-mono" style="text-align:right;">${t('js_waiting')}</span></div>`;
      continue;
    }
    const col = x.moving ? 'var(--secondary)' : (x.bit === 1 ? 'var(--primary)' : 'var(--on-surface)');
    const bar = x.bit === 1
      ? `<rect x="6" y="3" width="168" height="8" rx="1" fill="${col}"></rect>`
      : `<rect x="6" y="3" width="72" height="8" rx="1" fill="${col}"></rect><rect x="102" y="3" width="72" height="8" rx="1" fill="${col}"></rect>`;
    const tag = x.moving ? `${x.sum} ${x.bit === 1 ? '✕ Yang→0' : '○ Yin→1'}` : `${x.sum} (${x.bit === 1 ? 'Yang 1' : 'Yin 0'})`;
    html += `<div class="hex-line-row ${x.moving ? 'is-moving' : ''}"><span class="label-mono">b${idx}</span><svg class="hex-bar-svg" viewBox="0 0 180 14" aria-hidden="true">${bar}</svg><span class="mono-val" style="font-size:0.74rem;text-align:right;color:${x.moving ? 'var(--secondary)' : 'var(--on-surface-variant)'};">${tag}</span></div>`;
  }
  $('hex-builder-stack').innerHTML = html;
}

let Q6_LAYOUT = null;
function q6Layout() {
  if (Q6_LAYOUT) return Q6_LAYOUT;
  const nodes = [];
  for (let n = 0; n < 64; n++) { const b = n.toString(2).padStart(6, '0'); nodes.push({ bits: b, weight: b.split('').filter(c => c === '1').length }); }
  const byW = [[], [], [], [], [], [], []];
  nodes.forEach(nd => byW[nd.weight].push(nd));
  const coords = {};
  byW.forEach((col, w) => { const stepY = 230 / (col.length + 1); col.forEach((nd, idx) => { coords[nd.bits] = { x: 38 + w * 57, y: 20 + (idx + 1) * stepY }; }); });
  return (Q6_LAYOUT = { nodes, coords });
}

function renderQ6Projection(flash) {
  const svg = $('q6-hypercube-svg'), box = $('q6-viz-box');
  if (flash) { box.classList.remove('is-collapsing'); void box.offsetWidth; box.classList.add('is-collapsing'); }
  const arr = [];
  for (let i = 0; i < 6; i++) arr.push(appState.tosses[i] ? String(appState.tosses[i].bit) : '?');
  $('q6-vector-readout').textContent = `h = (${arr.join(',')})`;
  const { nodes, coords } = q6Layout();
  const done = appState.tosses.length === 6;
  const h = done ? primaryBitsOf(appState.tosses) : null;
  const tg = done ? targetBitsOf(appState.tosses) : null;
  const path = [];
  if (done) { let c = h; path.push(c); movingIndices(appState.tosses).forEach(i => { c = flipBit(c, i); path.push(c); }); }
  const pathEdges = new Set();
  for (let k = 0; k + 1 < path.length; k++) pathEdges.add([path[k], path[k + 1]].sort().join('-'));
  let out = '';
  nodes.forEach(nd => {
    const a = nd.bits;
    for (let p = 0; p < 6; p++) {
      if (a[p] !== '0') continue;
      const b = a.slice(0, p) + '1' + a.slice(p + 1), p1 = coords[a], p2 = coords[b];
      const onPath = pathEdges.has([a, b].sort().join('-')), nb = h && (a === h || b === h);
      out += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${onPath ? 'var(--secondary)' : nb ? 'var(--primary)' : 'var(--outline-variant)'}" stroke-width="${onPath ? 2.6 : nb ? 1.4 : 0.6}" opacity="${onPath ? 1 : nb ? 0.8 : 0.45}"></line>`;
    }
  });
  nodes.forEach(nd => {
    const p = coords[nd.bits];
    let fill = 'var(--outline)', r = 2.4;
    if (h && hammingDistance(nd.bits, h) === 1) { fill = 'var(--tertiary)'; r = 3.4; }
    if (path.includes(nd.bits)) { fill = 'var(--secondary)'; r = 4; }
    if (tg && nd.bits === tg && tg !== h) { fill = 'var(--secondary)'; r = 5.5; }
    if (nd.bits === h) { fill = 'var(--primary)'; r = 6.5; }
    out += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${fill}"></circle>`;
    if (nd.bits === h) out += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="12" fill="none" stroke="var(--primary)" stroke-width="1.2" opacity="0.85"></circle>`;
  });
  const label = (bits, prefix, color, below) => {
    const p = coords[bits], info = getHexInfo(bits);
    const x = Math.min(Math.max(p.x, 50), 370), y = below ? Math.min(p.y + 12, 250) : Math.max(p.y - 26, 4);
    return `<rect x="${x - 42}" y="${y}" width="84" height="16" rx="2" fill="var(--surface-container-high)" stroke="${color}"></rect><text x="${x}" y="${y + 11}" text-anchor="middle" fill="${color}" font-family="Space Mono, monospace" font-size="9" font-weight="700">${prefix}: #${info.num} ${info.name}</text>`;
  };
  const tAbove = tg && tg !== h && coords[tg].y < coords[h].y;
  if (h) out += label(h, 'h', 'var(--primary)', !!tAbove);
  if (tg && tg !== h) out += label(tg, "h'", 'var(--secondary)', !tAbove);
  svg.innerHTML = out;
}

function miniHexSvg(bits, mask) {
  let out = '';
  for (let i = 0; i < 6; i++) {
    const y = 82 - i * 14, col = mask && mask[i] ? 'var(--secondary)' : (bits[i] === '1' ? 'var(--primary)' : 'var(--on-surface)');
    out += bits[i] === '1'
      ? `<rect x="8" y="${y}" width="64" height="7" rx="1" fill="${col}"></rect>`
      : `<rect x="8" y="${y}" width="27" height="7" rx="1" fill="${col}"></rect><rect x="45" y="${y}" width="27" height="7" rx="1" fill="${col}"></rect>`;
  }
  return out;
}

function triLine(info) {
  return `${t('js_lower')}: ${info.lowerTri.symbol} ${info.lowerTri.name} (${info.lowerTri.tr}) · ${t('js_upper')}: ${info.upperTri.symbol} ${info.upperTri.name} (${info.upperTri.tr})`;
}

function renderLayer1() {
  const h = primaryBitsOf(appState.tosses), tg = targetBitsOf(appState.tosses), dH = hammingDistance(h, tg);
  const p = getHexInfo(h), q = getHexInfo(tg);
  $('l1-vector').textContent = h;
  $('l1-xor').textContent = xorBits(h, tg);
  $('l1-hamming').textContent = t('js_bits', { n: dH });
  $('l1-target-vec').textContent = tg;
  $('l1-primary-title').textContent = `#${p.num} ${p.name} — ${p.tr}`;
  $('l1-primary-trigrams').textContent = triLine(p);
  $('l1-primary-desc').textContent = p.summary;
  $('l1-primary-link').href = `hexagrams.html#h${p.num}`;
  $('l1-target-title').textContent = `#${q.num} ${q.name} — ${q.tr}`;
  $('l1-target-trigrams').textContent = triLine(q);
  $('l1-target-desc').textContent = q.summary;
  $('l1-target-link').href = `hexagrams.html#h${q.num}`;
  $('l1-primary-svg').innerHTML = miniHexSvg(h, appState.tosses.map(x => x.moving));
  $('l1-target-svg').innerHTML = miniHexSvg(tg, null);
  const mv = movingIndices(appState.tosses), movDiv = $('l1-moving-breakdown');
  if (mv.length === 0) {
    movDiv.innerHTML = `<span class="label-mono">${t('js_no_moving_t')}</span><p class="muted" style="font-size:0.86rem;margin-top:4px;">${t('js_no_moving_p')}</p>`;
  } else {
    const items = mv.map(i => `<li style="margin-bottom:4px;"><strong class="mono-val neon-amber">b${i}</strong> [${t(i < 3 ? 'js_inner_area' : 'js_outer_area')}]: ${t(appState.tosses[i].sum === 9 ? 'js_m9' : 'js_m6')}</li>`).join('');
    movDiv.innerHTML = `<span class="label-mono neon-amber">${t('js_moving_title')}</span><ul style="margin:6px 0 0;padding-left:18px;font-size:0.86rem;color:var(--on-surface-variant);">${items}</ul>`;
  }
  $('l1-intent-text').textContent = t('js_intent_echo', { q: appState.intent, p: `#${p.num} ${p.name}`, n: dH, t: `#${q.num} ${q.name}` });
}

function renderLayer2() {
  const h = primaryBitsOf(appState.tosses), k4 = computeK4Symmetries(h);
  $('l2-orbit-badge').textContent = k4.orbitType;
  $('l2-rev-val').textContent = `#${k4.rev.num} ${k4.rev.name} (d_H = ${k4.dRev})`;
  $('l2-rev-bits').textContent = `${k4.rev.bits} · ${k4.rev.tr}`;
  $('l2-comp-val').textContent = `#${k4.comp.num} ${k4.comp.name} (d_H = 6)`;
  $('l2-comp-bits').textContent = `${k4.comp.bits} · ${k4.comp.tr}`;
  $('l2-comprev-val').textContent = `#${k4.compRev.num} ${k4.compRev.name} (d_H = ${k4.dCompRev})`;
  $('l2-comprev-bits').textContent = `${k4.compRev.bits} · ${k4.compRev.tr}`;
  $('l2-reverse-priority-note').textContent = t('js_kingwen_pair', { rule: k4.rule, pair: k4.pairLabel }) + (k4.kingWenOk ? ' ✓' : '');

  const pts = buildPointCloud(appState.tosses), ph = ripsPersistence(pts), eps = appState.epsilon;
  const b0 = bettiAt(ph.bars, eps, 0), b1 = bettiAt(ph.bars, eps, 1);
  $('l2-h0-val').textContent = String(b0);
  $('l2-h1-tda-val').textContent = String(b1);
  $('l2-cloud').textContent = pts.map(p => `${p.bits} (${p.labels.join('/')})`).join(' · ');
  const h1n = ph.bars.filter(b => b.dim === 1).length;
  let note = t('js_tda_head', { eps: eps.toFixed(1), b0, b1 }) + ' ';
  if (eps < 1) note += t('js_tda_lt1');
  else if (b1 > 0) note += t('js_tda_loop');
  else if (b0 === 1) note += t('js_tda_one');
  else note += t('js_tda_some');
  note += ' ' + (h1n ? t('js_tda_count', { n: h1n }) : t('js_tda_none'));
  $('l2-tda-note').textContent = note;
  renderBarcodeSvg(ph.bars, eps);

  const harm = computeHarmony(h);
  renderHarmonyGauge(harm.d);
  const badge = $('l2-sheaf-mismatch-badge');
  badge.textContent = `${harm.lowerName} ↔ ${harm.upperName}: ${harm.d}/3`;
  badge.className = harm.d >= 2 ? 'badge is-amber' : 'badge is-positive';
  $('l2-sheaf-desc').textContent = t('js_harm_desc', { lo: harm.lowerName, loTr: harm.lowerTr, up: harm.upperName, upTr: harm.upperTr, text: harm.text });
}

function renderBarcodeSvg(bars, eps) {
  const svg = $('barcode-svg'), MAX = 6, shown = bars.slice(0, 12), rowH = 13, top = 14;
  svg.setAttribute('viewBox', `0 0 320 ${top + shown.length * rowH + 30}`);
  const toX = v => 56 + (Math.min(v, MAX) / MAX) * 244, axisY = top + shown.length * rowH + 4;
  let out = '';
  for (let k = 0; k <= MAX; k++) {
    out += `<line x1="${toX(k)}" y1="${top - 6}" x2="${toX(k)}" y2="${axisY}" stroke="var(--outline-variant)" stroke-dasharray="2 3"></line>`;
    out += `<text x="${toX(k)}" y="${axisY + 14}" text-anchor="middle" fill="var(--on-surface-variant)" font-family="Space Mono, monospace" font-size="9">${k}</text>`;
  }
  out += `<line x1="56" y1="${axisY}" x2="304" y2="${axisY}" stroke="var(--outline)" stroke-width="1.2"></line>`;
  let lastDim = -1;
  shown.forEach((b, r) => {
    const y = top + r * rowH + 4, col = b.dim === 0 ? 'var(--primary)' : 'var(--secondary)';
    if (b.dim !== lastDim) { out += `<text x="6" y="${y + 3}" fill="${col}" font-family="Space Mono, monospace" font-size="9" font-weight="700">H${b.dim === 0 ? '₀' : '₁'}</text>`; lastDim = b.dim; }
    const x1 = toX(b.birth), x2 = b.death === Infinity ? toX(MAX) + 8 : toX(b.death), alive = b.birth <= eps && eps < b.death;
    out += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${col}" stroke-width="${alive ? 5 : 3}" stroke-linecap="round" opacity="${alive ? 1 : 0.45}"></line>`;
    if (b.death === Infinity) out += `<text x="${x2 + 4}" y="${y + 3}" fill="${col}" font-family="Space Mono, monospace" font-size="9">∞</text>`;
  });
  const ex = toX(eps);
  out += `<line x1="${ex}" y1="4" x2="${ex}" y2="${axisY + 2}" stroke="var(--tertiary)" stroke-width="2"></line><circle cx="${ex}" cy="4" r="3.5" fill="var(--tertiary)"></circle>`;
  svg.innerHTML = out;
}

function renderHarmonyGauge(d) {
  const svg = $('sheaf-gauge-svg'), cx = 140, cy = 122, r = 86, ang = Math.PI * (1 - d / 3);
  const nx = cx + (r - 12) * Math.cos(ang), ny = cy - (r - 12) * Math.sin(ang);
  const ax = cx + r * Math.cos(ang), ay = cy - r * Math.sin(ang);
  const col = d >= 3 ? 'var(--secondary)' : d >= 2 ? 'var(--tertiary)' : 'var(--positive)';
  const arc = d === 0 ? '' : `<path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${ax.toFixed(1)} ${ay.toFixed(1)}" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round"></path>`;
  svg.innerHTML = `<path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--outline-variant)" stroke-width="14" stroke-linecap="round"></path>${arc}
    <line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="var(--on-surface)" stroke-width="2.5" stroke-linecap="round"></line>
    <circle cx="${cx}" cy="${cy}" r="6" fill="${col}"></circle>
    <text x="${cx - r}" y="${cy + 18}" text-anchor="middle" fill="var(--on-surface-variant)" font-family="Space Mono, monospace" font-size="10">0</text>
    <text x="${cx + r}" y="${cy + 18}" text-anchor="middle" fill="var(--on-surface-variant)" font-family="Space Mono, monospace" font-size="10">3</text>
    <text x="${cx}" y="${cy - 26}" text-anchor="middle" fill="${col}" font-family="Sora, sans-serif" font-size="22" font-weight="800">d_H = ${d} / 3</text>`;
}

function renderLayer3() {
  const cyc = getCycleForHexagram(appState.tosses), idx = Math.max(0, Math.min(3, appState.selectedCycleIdx)), nd = cyc.nodes[idx];
  $('l3-node-title').textContent = `#${nd.info.num} ${nd.info.name} — ${nd.info.tr}`;
  $('l3-node-meta').textContent = t('js_l3_meta', { role: nd.role, bits: nd.bits, d: hammingDistance(nd.bits, cyc.nodes[0].bits) });
  $('l3-node-desc').textContent = `${nd.note} ${nd.info.summary}`;
  $('l3-spiral-summary').textContent = cyc.summary;
  renderCycleSvg(cyc, idx);
}

function renderCycleSvg(cyc, sel) {
  const pos = [{ x: 210, y: 52 }, { x: 344, y: 150 }, { x: 210, y: 248 }, { x: 76, y: 150 }];
  let out = `<defs><marker id="cyc-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" style="fill: var(--secondary);"></path></marker></defs>
    <circle cx="210" cy="150" r="98" fill="none" stroke="var(--outline-variant)" stroke-width="1.2" stroke-dasharray="5 4"></circle>
    <circle cx="210" cy="150" r="46" fill="var(--surface-container)" stroke="var(--tertiary)" stroke-width="1" opacity="0.9"></circle>
    <text x="210" y="145" text-anchor="middle" fill="var(--tertiary)" font-family="Space Mono, monospace" font-size="10" font-weight="700">${t('js_cyc_center')}</text>
    <text x="210" y="162" text-anchor="middle" fill="var(--secondary)" font-family="Space Mono, monospace" font-size="11" font-weight="700">${t('js_cyc_steps')}</text>`;
  for (let i = 0; i < 4; i++) {
    const a = pos[i], b = pos[(i + 1) % 4], dx = b.x - a.x, dy = b.y - a.y;
    out += `<line x1="${(a.x + dx * 0.25).toFixed(1)}" y1="${(a.y + dy * 0.25).toFixed(1)}" x2="${(b.x - dx * 0.25).toFixed(1)}" y2="${(b.y - dy * 0.25).toFixed(1)}" stroke="var(--secondary)" stroke-width="1.8" marker-end="url(#cyc-arrow)" opacity="0.85"></line>`;
  }
  cyc.nodes.forEach((nd, i) => {
    const p = pos[i], s = i === sel;
    out += `<g style="cursor:pointer;" onclick="selectCycleNode(${i})" onkeydown="handleCycleNodeKey(event, ${i})" role="button" tabindex="0" aria-label="#${nd.info.num} ${nd.info.name}">
      <rect x="${p.x - 62}" y="${p.y - 26}" width="124" height="52" rx="4" fill="${s ? 'var(--surface-container-high)' : 'var(--surface-container)'}" stroke="${s ? 'var(--primary)' : 'var(--outline)'}" stroke-width="${s ? 2 : 1.2}"></rect>
      <text x="${p.x}" y="${p.y - 5}" text-anchor="middle" fill="${s ? 'var(--primary)' : 'var(--on-surface)'}" font-family="Sora, sans-serif" font-size="12" font-weight="700">#${nd.info.num} ${nd.info.name}</text>
      <text x="${p.x}" y="${p.y + 13}" text-anchor="middle" fill="var(--on-surface-variant)" font-family="Space Mono, monospace" font-size="9">${nd.bits}</text></g>`;
  });
  $('attractor-cycle-svg').innerHTML = out;
}

// =========================================================================
// 8. PERSISTENCE, LANGUAGE MENU & INIT
// =========================================================================
function persistState() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (_e) { /* storage may be blocked */ } }
function restoreState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!s || typeof s !== 'object') return;
    if (typeof s.intent === 'string' && s.intent.trim()) appState.intent = s.intent;
    if (Array.isArray(s.tosses)) appState.tosses = s.tosses.filter(x => x && [6, 7, 8, 9].includes(x.sum)).slice(0, 6).map(x => tossFromSum(x.sum));
    if (typeof s.epsilon === 'number') appState.epsilon = Math.max(0, Math.min(6, s.epsilon));
    if (typeof s.selectedCycleIdx === 'number') appState.selectedCycleIdx = s.selectedCycleIdx;
  } catch (_e) { /* ignore */ }
}

function initApp() {
  appState.intent = defaultIntent();
  restoreState();
  const shared = readShareHash();
  if (shared) appState.tosses = shared.map(tossFromSum);
  else if (appState.tosses.length >= 6) appState.tosses = []; // fresh visit: start with empty coins, not the old reading
  $('intent-input').value = appState.intent;
  $('eps-slider').value = appState.epsilon;
  $('eps-readout').textContent = appState.epsilon.toFixed(1);
  resetCoins();
  $('last-toss-desc').textContent = t('js_start_hint');
  renderTossState(false);
  if (appState.tosses.length > 0) animateCoins(appState.tosses[appState.tosses.length - 1].coins);
  if (shared) setTimeout(() => scrollToStep('step-3'), 200);
}
if (typeof document !== 'undefined' && document.getElementById('intent-input') !== undefined) {
  document.addEventListener('DOMContentLoaded', () => { if ($('intent-input')) initApp(); });
}
if (typeof module !== 'undefined') module.exports = { ripsPersistence, buildPointCloud, bettiAt, computeK4Symmetries, getCycleForHexagram, tossFromSum, primaryBitsOf, targetBitsOf };

// =========================================================================
// 9. QUESTION CHECK (instant, no network)
// =========================================================================
const Q_RULES = {
  tr: { open: ['nasıl', 'neden', 'niçin', 'niye', 'ne', 'neler', 'nelere', 'neyi', 'neye', 'nede', 'hangi', 'hangisi', 'nereye', 'nerede', 'kimle', 'kiminle', 'nedir'],
        particles: ['mı', 'mi', 'mu', 'mü', 'mıyım', 'miyim', 'muyum', 'müyüm', 'mısın', 'misin', 'musun', 'müsün', 'mıyız', 'miyiz', 'muyuz', 'müyüz', 'mıdır', 'midir', 'mudur', 'müdür', 'mısınız', 'misiniz', 'musunuz', 'müsünüz'],
        closedStart: [],
        predict: ['kazanacak', 'kazanır', 'kaybedecek', 'kaybeder', 'ne zaman', 'kim kazan', 'yükselecek', 'düşecek', 'yükselir', 'düşer mi', 'artacak', 'olacak mı', 'tutacak mı', 'geçecek mi', 'kazanacağım', 'kazanır mıyım'] },
  en: { open: ['how', 'why', 'what', 'which', 'where'], particles: [],
        closedStart: ['is', 'are', 'was', 'were', 'will', 'would', 'should', 'shall', 'can', 'could', 'do', 'does', 'did', 'has', 'have', 'had', 'am', 'may', 'might', 'must'],
        predict: ['will win', 'who will', 'when will', 'going to win', 'will i get', 'will i pass', 'will it rise', 'will it fall', 'will the price', 'will i win', 'will they win', 'will we win'] },
  es: { open: ['cómo', 'como', 'por qué', 'porqué', 'qué', 'que', 'cuál', 'cuáles', 'dónde', 'de qué manera'], particles: [], closedStart: [],
        predict: ['ganará', 'perderá', 'quién ganará', 'cuándo', 'subirá', 'bajará', 'aprobaré', 'conseguiré'] },
  de: { open: ['wie', 'warum', 'wieso', 'weshalb', 'was', 'welche', 'welcher', 'welches', 'welchen', 'welchem', 'wo', 'wodurch', 'womit', 'worauf'], particles: [],
        closedStart: ['ist', 'sind', 'war', 'wird', 'werde', 'werden', 'soll', 'sollte', 'kann', 'könnte', 'habe', 'hat', 'haben', 'muss', 'darf', 'gibt', 'bin', 'bekomme'],
        predict: ['gewinnt', 'gewinnen wird', 'wer wird', 'wann wird', 'verlieren wird', 'steigt', 'fällt der', 'bestehe ich'] },
  fr: { open: ['comment', 'pourquoi', 'que', 'quoi', 'quel', 'quelle', 'quels', 'quelles', 'où', 'de quelle manière'], particles: [],
        closedStart: ['est-ce', 'dois-je', 'vais-je', 'puis-je', 'faut-il', 'va-t-il', 'va-t-elle', 'suis-je', 'ai-je', 'y'],
        predict: ['gagnera', 'perdra', 'qui va gagner', 'quand va', 'va monter', 'va baisser', 'montera', 'baissera', 'vais-je réussir'] }
};
let qCheckOverride = false;
let qSuggestions = [];

function checkQuestion(text) {
  const rules = Q_RULES[I18N.lang] || Q_RULES.en;
  const low = ' ' + text.toLocaleLowerCase(I18N.lang || 'en').replace(/[?!.,;:"“”'’()]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const words = low.trim().split(' ').filter(Boolean);
  const has = phrase => low.includes(' ' + phrase + ' ');
  const issues = [];
  if (words.length < 4 || text.trim().length < 15) issues.push('q_issue_short');
  const isOpen = rules.open.some(has);
  const closed = rules.particles.some(p => words.includes(p)) || (words.length && rules.closedStart.includes(words[0]));
  if (closed || (!isOpen && words.length >= 4)) issues.push('q_issue_yesno');
  if (rules.predict.some(p => low.includes(p))) issues.push('q_issue_predict');
  return [...new Set(issues)];
}

function questionTemplates(text) {
  let topic = text.trim().replace(/^[¿¡]+/, '').replace(/[?？!.\s]+$/, '').trim();
  if (topic.length > 60) topic = topic.slice(0, 57).trim() + '…';
  if (!topic) return [t('chip_text_0'), t('chip_text_1'), t('chip_text_2')];
  return [1, 2, 3].map(i => t('q_tpl_' + i, { topic }));
}

function renderQuestionCheck(issues, suggestions) {
  const box = $('q-check');
  if (!box) return;
  if (!issues.length) { box.hidden = true; return; }
  qSuggestions = suggestions;
  $('q-issues').innerHTML = issues.map(k => `<li>${t(k)}</li>`).join('');
  $('q-suggestions').innerHTML = suggestions.map((s, i) => `<button type="button" class="intent-chip q-sugg" onclick="applySuggestion(${i})">${escapeHtml(s)}</button>`).join('');
  box.hidden = false;
}

function applySuggestion(i) {
  const s = qSuggestions[i];
  if (!s) return;
  $('intent-input').value = s;
  appState.intent = s;
  $('q-check').hidden = true;
  qCheckOverride = false;
  setStatus(t('q_applied'));
  persistState();
  $('intent-input').focus();
}

function proceedAnyway() { qCheckOverride = true; $('q-check').hidden = true; lockIntentionAndProceed(); }

// =========================================================================
// 10. "ASK ANY AI": ready-made prompt to copy (nothing is sent anywhere by the site)
// =========================================================================
function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function buildReadingSummary() {
  const ts = appState.tosses, h = primaryBitsOf(ts), tg = targetBitsOf(ts);
  const p = getHexInfo(h), q = getHexInfo(tg), mv = movingIndices(ts);
  const harm = computeHarmony(h), cyc = getCycleForHexagram(ts);
  const tri = i => t('p_trigrams', { lo: `${i.lowerTri.name} (${i.lowerTri.tr})`, up: `${i.upperTri.name} (${i.upperTri.tr})` });
  const lines = [
    `${t('p_question')}: ${appState.intent}`,
    `${t('p_tosses')}: ${ts.map(x => x.sum).join(' ')}`,
    `${t('p_primary')}: #${p.num} ${p.name} — ${p.tr}; ${tri(p)}. ${t('p_meaning')}: ${p.summary}`,
    `${t('p_changing')}: ${mv.length ? mv.map(i => `b${i} — ${t(i < 3 ? 'js_inner_area' : 'js_outer_area')}, ${t(ts[i].sum === 9 ? 'js_m9' : 'js_m6')}`).join('; ') : t('p_none')}`
  ];
  if (mv.length) lines.push(`${t('p_target')}: #${q.num} ${q.name} — ${q.tr}; ${tri(q)}. ${t('p_meaning')}: ${q.summary}`);
  lines.push(t('p_size', { n: mv.length }));
  lines.push(`${t('harm_label')}: ${harm.d}/3 — ${harm.text}`);
  lines.push(`${t('p_loop')}: ${cyc.nodes.map(n => `#${n.info.num} ${n.info.name} (${n.info.tr})`).join(' → ')} → #${cyc.nodes[0].info.num}`);
  return lines.join('\n');
}

function buildPrompt() { return t('prompt_tpl').split('{reading}').join(buildReadingSummary()); }

function renderPromptPanel() {
  const ta = $('ai-prompt');
  if (ta) ta.value = buildPrompt();
}

async function copyPrompt() {
  const ta = $('ai-prompt'), st = $('ai-status');
  ta.value = buildPrompt();
  try {
    await navigator.clipboard.writeText(ta.value);
    st.textContent = t('ai_copied'); st.classList.remove('is-warn');
  } catch (_e) {
    ta.focus(); ta.select();
    try { document.execCommand('copy'); st.textContent = t('ai_copied'); st.classList.remove('is-warn'); }
    catch (_e2) { st.textContent = t('ai_copy_fail'); st.classList.add('is-warn'); }
  }
}
