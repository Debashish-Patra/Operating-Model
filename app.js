{
const $ = id => document.getElementById(id), app = $('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dec = id => DECISIONS.find(d => d.id === id), blk = id => BLOCKS.find(b => b.id === id), of = b => DECISIONS.filter(d => d.b === b);
let picks = {};            // decision id -> {choice:[option names], note}
let ui = {open:{}, place:0, placed:null, phase:0, find:''};
let store = null, status = 'Loading your saved choices…', saving = {}, busy = {}, touched = {};   // touched: changed before the saved data arrived

const chosen = id => picks[id]?.choice || [];
const done = b => of(b).filter(d => chosen(d.id).length).length;
const total = () => DECISIONS.filter(d => chosen(d.id).length).length;
const warnings = id => CHECKS.filter(c => (!id || c.if.some(([d]) => d === id)) && c.if.every(([d, o]) => chosen(d).some(x => o.includes(x))));
let timer; const say = t => { $('msg').textContent = t; clearTimeout(timer); timer = setTimeout(() => $('msg').textContent = '', 2600); };

// Save one decision at a time; the latest value always wins.
async function save(id) {
  if (!store) { touched[id] = 1; return; }
  if (busy[id]) { saving[id] = 1; return; }
  busy[id] = 1;
  try { do { saving[id] = 0; const p = picks[id]; if (p && (p.choice.length || p.note)) await store.doc(id).set({choice:p.choice, note:p.note || ''}); else await store.doc(id).delete(); } while (saving[id]); }
  catch (e) { say('Not saved. Your choice stays here until you close the page.'); }
  busy[id] = 0;
}

const VIEWS = [['map','Model map'],['place','Place an activity'],['phases','Project phases'],['decisions','My decisions']];
const link = (h, t, c='') => `<a href="#${h}" class="${c}">${t}</a>`;

function home() {
  const tile = b => { const n = done(b.id), t = of(b.id).length; return `<a class="tile ${BLOCKS.indexOf(b) < 3 ? 'w' : ''}" href="#${b.id}"><div><b>${b.name}</b><span>${b.q}</span></div><i>${n ? `${n} of ${t} chosen` : `${t} decisions`}</i></a>`; };
  return `<section class="field"><div class="wrap"><h1>Operating model guide</h1><p>How an organization runs day to day to deliver its strategy. Tap a block to see its decisions.</p>
  <div class="map"><div class="drv">Business strategy</div><div class="drv">Function strategy</div><div class="drv">IT strategy</div><div class="arrow" aria-hidden="true">↓</div>${BLOCKS.map(tile).join('')}</div></div></section>
  <div class="wrap"><div class="tools">${link('place','<b>Place an activity</b><span>Four questions show where a piece of work belongs.</span>')}${link('phases','<b>Project phases</b><span>Seven steps, each with a question to pass.</span>')}${link('decisions','<b>My decisions</b><span>Your choices, and warnings when they clash.</span>')}</div>
  <div class="find"><label for="find">Find a decision or option</label><input id="find" type="search" autocomplete="off" placeholder="For example: outsourcing, layers, cloud" value="${esc(ui.find)}"><div class="hits" id="hits">${hits()}</div></div><p class="soft" style="margin-top:22px">Need the full explanation? <a href="https://claude.ai/artifact/MpgfowFuEG35GbKUfjppiJ">Open the detailed guide</a></p></div>`;
}
function hits() {
  const q = ui.find.trim().toLowerCase(); if (q.length < 2) return '';
  const r = DECISIONS.filter(d => [d.n, d.q, blk(d.b).name, ...d.o.map(o => o[0] + ' ' + o[1])].join(' ').toLowerCase().includes(q)).slice(0, 8);
  return r.length ? r.map(d => link(d.id, `<b>${d.n}</b> <span>${blk(d.b).name}: ${d.q}</span>`)).join('') : '<p class="soft" style="padding:12px 0">Nothing found. Try a shorter word.</p>';
}
const rail = (b, cur) => `<div class="rail">${b.groups.map((g, i) => `<small>${g}</small>` + of(b.id).filter(d => d.g === i).map(d => `<a href="#${d.id}" ${d.id === cur ? 'aria-current="page"' : ''}>${d.n}<span aria-label="${chosen(d.id).length ? 'chosen' : ''}">${chosen(d.id).length ? '✓' : ''}</span></a>`).join('')).join('')}</div>`;

function block(b) {
  const next = BLOCKS[BLOCKS.indexOf(b) + 1];
  return `<div class="wrap" style="padding-top:28px"><h2>${b.name}</h2><p class="lead">${b.line}</p>
  ${b.groups.map((g, i) => `<h3 style="margin-top:26px">${g}</h3><div class="cards">${of(b.id).filter(d => d.g === i).map(d => `<a href="#${d.id}"><b>${d.n}</b><span>${d.q}</span>${chosen(d.id).length ? `<em>✓ ${chosen(d.id).map(esc).join(', ')}</em>` : ''}</a>`).join('')}</div>`).join('')}
  <h3>Easily confused</h3>${b.mix.map(m => `<details><summary>${m[0]} or ${m[1].charAt(0).toLowerCase() + m[1].slice(1)}?</summary><p>${m[2]}</p></details>`).join('')}
  <details><summary>What this block produces</summary><p>${b.out}.</p></details>
  <div class="foot">${link('map','Back to the map')}${next ? link(next.id, `Next block: ${next.name}`) : link('decisions','Review my decisions')}</div></div>`;
}
function decision(d) {
  const b = blk(d.b), i = DECISIONS.indexOf(d), prev = DECISIONS[i - 1], next = DECISIONS[i + 1], c = chosen(d.id);
  const open = ui.open[d.id] ?? 0;
  const opts = d.o.map((o, k) => { const on = open === k, p = c.includes(o[0]);
    return `<div class="opt ${on ? 'on' : ''} ${p ? 'pick' : ''}"><button id="o${k}" data-open="${k}" aria-expanded="${on}">${esc(o[0])}<span>${p ? '✓ Chosen' : o[3] ? 'In slide example' : ''}</span></button>${on ? `<div class="body"><p>${esc(o[1])}</p>${o[2] ? `<p><b>Choose when:</b> ${esc(o[2])}</p>` : ''}<button class="${p ? 'alt' : 'go'}" ${p ? 'style="margin-top:13px"' : ''} id="p${k}" data-pick="${k}">${p ? 'Remove choice' : 'Choose this'}</button></div>` : ''}</div>`; }).join('');
  const marked = d.o.filter(o => o[3]).map(o => o[0]);
  return `<div class="wrap"><div class="cols">${rail(b, d.id)}<div><p class="soft">${link(b.id, b.name)} · ${d.n}</p><h2 style="margin-top:8px">${d.q}</h2>${d.e ? `<p class="soft" style="margin-top:10px">Supplier invoice example: ${esc(d.e)}</p>` : ''}
  <div class="two"><section><h3>Options</h3><p class="soft" style="font-size:15px;margin-top:4px">${d.m ? 'You can choose several.' : 'Choose one.'}</p>${d.r ? `<div class="scale">${d.r.map(x => `<span>${x}</span>`).join('')}</div>` : ''}${opts}
  ${warnings(d.id).map(w => `<p class="warn"><b>Check:</b> ${esc(w.t)}</p>`).join('')}</section>
  <section>${d.h.length ? `<h3>How to choose</h3>${d.h.map((h, k) => `<details ${k ? '' : 'open'}><summary>${esc(h[0])}</summary><p>${esc(h[1])}</p></details>`).join('')}` : ''}
  ${d.w ? `<p class="note">${esc(d.w)}</p>` : ''}
  ${marked.length ? `<details style="margin-top:10px"><summary>What the slide example chose</summary><p>${marked.length === d.o.length && marked.length > 2 ? 'All of them' : marked.map(esc).join(' and ')}. ${esc(d.s)} This is one client's answer, not a rule.</p></details>` : ''}
  <p style="margin-top:18px"><label for="note"><b>Our reason</b></label><textarea id="note" rows="2" maxlength="600" placeholder="Why this choice fits"></textarea></p></section></div>
  <div class="foot">${prev ? link(prev.id, `← ${prev.n}`) : link('map','← Model map')}${next ? link(next.id, `${next.n} →`) : link('decisions','My decisions →')}</div></div></div></div>`;
}
function place() {
  const r = ui.placed, p = PLACE[ui.place];
  return `<div class="wrap"><div class="quiz"><h2>Place an activity</h2><p class="lead">Think of one piece of work, such as "match an invoice to its order". Stop at the first yes.</p><div class="bar" aria-hidden="true">${PLACE.map((_, i) => `<i class="${i <= ui.place ? 'f' : ''}"></i>`).join('')}</div>
  ${r === null ? `<p class="big">${p[0]}</p><div class="row"><button class="go" id="yes">Yes</button><button class="alt" id="no">No</button>${ui.place ? '<button class="alt" id="undo">Back</button>' : ''}</div>`
   : r === 'none' ? `<p class="big">Ask whether this work is needed at all.</p><p>It has no clear home. If it must stay, keep it in the business until its purpose is clear.</p>`
   : `<p class="big">It belongs in: ${PLACE[r][1]}</p><p>${PLACE[r][2]}</p>`}
  ${r !== null ? `<div class="row" style="margin-top:20px"><button class="go" id="again">Try another activity</button><button class="alt" id="undo">Change last answer</button></div>` : ''}</div></div>`;
}
function phases() {
  const p = PHASES[ui.phase];
  return `<div class="wrap" style="padding-top:28px"><h2>Project phases</h2><p class="lead">Do not start the next phase while its question is open.</p><div class="steps">${PHASES.map((x, i) => `<button id="ph${i}" data-phase="${i}" aria-pressed="${i === ui.phase}">${x[0]}</button>`).join('')}</div>
  <div class="ph"><div><h3>What you do</h3><p>${p[1]}</p></div><div><h3>What you produce</h3><p>${p[2]}.</p></div><div><h3>Question to pass</h3><p class="q">${p[3]}</p></div></div>
  ${ui.phase === 2 ? `<div class="foot">${link('map','Open the six blocks')}</div>` : ''}</div>`;
}
let sure = false;
function decisions() {
  const w = warnings(), n = total();
  return `<div class="wrap" style="padding-top:28px"><h2>${n} of ${DECISIONS.length} decisions made</h2><p class="lead">${status}</p>
  <div class="row" style="margin-top:16px"><button class="go" id="copy" ${n ? '' : 'disabled style="opacity:.45"'}>Copy as a table</button>${n ? `<button class="alt" id="clear">${sure ? 'Yes, clear all choices' : 'Start a new engagement'}</button>${sure ? '<button class="alt" id="keep">Keep them</button>' : ''}` : ''}</div>
  ${sure ? '<p class="warn">This removes every choice and reason. Copy them first if you need them.</p>' : ''}
  ${w.length ? `<h3 style="margin-top:26px">Check these before sign-off</h3>${w.map(x => `<p class="warn">${esc(x.t)} ${x.if.map(([d]) => link(d, dec(d).n)).join(' · ')}</p>`).join('')}` : ''}
  <div class="log">${BLOCKS.map(b => `<h3>${b.name}</h3>${of(b.id).map(d => `<a href="#${d.id}"><b>${d.n}</b><span class="${chosen(d.id).length ? '' : 'soft'}">${chosen(d.id).length ? chosen(d.id).map(esc).join(', ') + (picks[d.id].note ? `<br><span class="soft">${esc(picks[d.id].note)}</span>` : '') : 'Open'}</span></a>`).join('')}`).join('')}</div></div>`;
}

const here = () => location.hash.slice(1) || 'map';
function render(top) {
  const h = here(), d = dec(h), b = blk(h), f = document.activeElement?.id;
  const known = d || b || VIEWS.some(v => v[0] === h), v = known ? h : 'map';
  $('nav').innerHTML = VIEWS.map(([id, t]) => `<a href="#${id}" ${v === id || (id === 'map' && (d || b)) ? 'aria-current="page"' : ''}>${t}${id === 'decisions' && total() ? ` (${total()})` : ''}</a>`).join('');
  app.innerHTML = d ? decision(d) : b ? block(b) : ({map:home, place, phases, decisions})[v]();
  if (d) { $('note').value = picks[d.id]?.note || ''; const r = app.querySelector('.rail'), a = r.querySelector('[aria-current]'); r.scrollLeft = a.offsetLeft - r.offsetLeft - 16; }
  if (top) scrollTo(0, 0); else if (f && $(f)) $(f).focus({preventScroll:true});
}
addEventListener('hashchange', () => { sure = false; render(true); });

app.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = dec(here());
  if (t.dataset.open) { const k = +t.dataset.open; ui.open[d.id] = (ui.open[d.id] ?? 0) === k ? -1 : k; }
  else if (t.dataset.pick) {
    const name = d.o[+t.dataset.pick][0], c = chosen(d.id), has = c.includes(name);
    const choice = has ? c.filter(x => x !== name) : d.m ? d.o.map(o => o[0]).filter(x => x === name || c.includes(x)) : [name];
    picks[d.id] = {choice, note:picks[d.id]?.note || ''}; save(d.id);
  }
  else if (t.dataset.phase) ui.phase = +t.dataset.phase;
  else if (t.id === 'yes') ui.placed = ui.place;
  else if (t.id === 'no') { if (ui.place === PLACE.length - 1) ui.placed = 'none'; else ui.place++; }
  else if (t.id === 'undo') { if (ui.placed !== null) ui.placed = null; else ui.place--; }
  else if (t.id === 'again') { ui.place = 0; ui.placed = null; }
  else if (t.id === 'copy') return copy();
  else if (t.id === 'keep') sure = false;
  else if (t.id === 'clear') { if (!sure) sure = true; else { const ids = Object.keys(picks); picks = {}; sure = false; ids.forEach(save); say('Cleared. Ready for a new engagement.'); } }
  render();
});
let wait = {};
app.addEventListener('input', e => {
  if (e.target.id === 'find') { ui.find = e.target.value; $('hits').innerHTML = hits(); }
  if (e.target.id === 'note') { const id = here(); picks[id] = {choice:chosen(id), note:e.target.value}; clearTimeout(wait[id]); wait[id] = setTimeout(() => { delete wait[id]; save(id); }, 700); }
});
async function copy() {
  const cell = s => esc(s || ''), rows = DECISIONS.map(d => [blk(d.b).name, d.n, chosen(d.id).join(', ') || 'Open', picks[d.id]?.note || '']);
  const head = ['Block','Decision','Choice','Reason'], text = [head, ...rows].map(r => r.map(x => x.replace(/\s+/g, ' ')).join('\t')).join('\n');
  const html = `<table>${[head, ...rows].map(r => `<tr>${r.map(x => `<td>${cell(x)}</td>`).join('')}</tr>`).join('')}</table>`;
  try { await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([text], {type:'text/plain'}), 'text/html':new Blob([html], {type:'text/html'})})]); say('Copied. Paste into Excel, Word or a doc.'); }
  catch { try { await navigator.clipboard.writeText(text); say('Copied. Paste into Excel or a doc.'); } catch { say('Copying is blocked here.'); } }
}

// Outside Claude there is no shared store, so choices stay in this browser.
function useBrowser() {
  const key = 'operating-model-guide';
  try {
    const kept = JSON.parse(localStorage.getItem(key) || '{}');
    for (const [id, v] of Object.entries(kept)) if (dec(id) && !picks[id] && Array.isArray(v?.choice)) picks[id] = {choice:v.choice.filter(c => dec(id).o.some(o => o[0] === c)), note:typeof v.note === 'string' ? v.note : ''};
    localStorage.setItem(key, JSON.stringify(picks));
    const put = () => localStorage.setItem(key, JSON.stringify(picks));
    store = {doc:() => ({set:async () => put(), delete:async () => put()})};
    status = 'Your choices are saved in this browser only.';
  } catch { status = 'Choices are not being saved here. Copy them before you leave.'; }
  render();
}
async function connect() {
  if (!window.claude) return useBrowser();
  const off = 'Choices are not being saved here. Copy them before you leave.';
  try {
    const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]);
    const id = user && await user.id();
    if (!db || !id) { status = off; if (here() === 'decisions') render(); return; }
    const col = db.collection('data/users/' + id);
    let first = true;
    const slow = setTimeout(() => { status = 'Saved choices cannot be reached yet.'; if (here() === 'decisions') render(); }, 10000);
    col.onSnapshot(s => {
      if (s.metadata.fromCache && s.empty) return;
      const got = {}; s.docs.forEach(x => { const v = x.data(); if (dec(x.id) && Array.isArray(v.choice)) got[x.id] = {choice:v.choice.filter(c => dec(x.id).o.some(o => o[0] === c)), note:typeof v.note === 'string' ? v.note : ''}; });
      const mine = Object.keys(picks).filter(k => touched[k] || busy[k] || wait[k]);   // made here, not stored yet
      mine.forEach(k => got[k] = picks[k]);
      Object.keys(busy).forEach(k => { if (busy[k] && !picks[k]) delete got[k]; });
      const changed = JSON.stringify(Object.entries(got).sort()) !== JSON.stringify(Object.entries(picks).sort());
      picks = got; status = 'Your choices are saved automatically, and only you can see them.';
      if (!s.metadata.fromCache) { clearTimeout(slow); if (first) { first = false; store = col; const t = Object.keys(touched); touched = {}; t.forEach(save); } }
      if ((changed || here() === 'decisions') && document.activeElement?.id !== 'note' && document.activeElement?.id !== 'find') render();
    }, () => { clearTimeout(slow); store = null; status = off; if (here() === 'decisions') render(); });
  } catch { status = off; if (here() === 'decisions') render(); }
}
const boot = s => { if (s?.ui) { picks = s.picks; ui = s.ui; } render(); connect(); };
window.claude?.hot?.snapshot(() => ({picks, ui}));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
