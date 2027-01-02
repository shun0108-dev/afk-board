/* 「保存編成」の画面。通常アリーナ、殿堂アリーナ、頂上リーグ、その他に分ける。
   殿堂アリーナは3編成、頂上リーグは5編成を1つのセットにする。セットは、同じ set を持つ編成の集まり。 */
'use strict';
let listMode = '';   // 見ている分け方
const sizeOf = mode => MODES[mode]?.[1] || 0;
const seated = mode => sizeOf(mode) > 1;
const byNo = (a, b) => a.no - b.no;
const mates = (mode, set) => set ? db.saved.filter(f => f.mode === mode && f.set === set).sort(byNo) : [];
const place4 = f => `${MODES[f.mode][0]}${f.set ? ` ${nth(f.no)}` : ''}`;
const mapFor = (mode, no, now) => mode === 'hall' ? (thisWeek() || nextWeek())?.maps[no] || now : mode === 'arena' ? db.auto.arena : now;

/* 分け方のない編成（前の版で保存したもの）に、分け方を付ける。番号の重なりもここで直す */
function tidy(list) {
  const batch = {};
  for (const f of list.filter(f => !f.mode)) {
    f.mode = 'other'; f.set = f.setName = ''; f.no = 0;
    /* 前の版の「一括保存」は、名前の頭に日付と番号があり、時刻が1ずつずれている */
    const m = f.name.match(/^(\d+\/\d+) (?:第|Team )([1-5])(?: |$)/);
    if (m) (batch[`${m[1]} ${f.updatedAt + +m[2] - 1}`] ||= []).push({ f, no: m[2] - 1, day: m[1], cut: m[0].length });
  }
  for (const g of Object.values(batch).filter(g => g.length > 1)) {
    const set = uid(), maps = g.map(x => x.f.map), hall = g.length === 3 && WEEKS.some(w => w.maps.every(m => maps.includes(m)));
    for (const { f, no, day, cut } of g) Object.assign(f, { mode: hall ? 'hall' : g.length === 5 ? 'peak' : 'other', set, no, setName: day, name: f.name.slice(cut) });
  }
  const used = new Set();
  for (const f of [...list].sort((a, b) => b.updatedAt - a.updatedAt)) {
    if (f.mode === 'arena') { f.set = f.setName = ''; f.no = 0; continue; }
    if (seated(f.mode)) { f.no = Math.min(f.no, sizeOf(f.mode) - 1); f.set ||= uid(); }
    if (!f.set) continue;
    if (used.has([f.mode, f.set, f.no].join())) f.set = uid();
    used.add([f.mode, f.set, f.no].join());
  }
  return list;
}
/* セットの名前。新しいセットは今日の日付で、同じ名前があれば番号を足す */
function setNameOf(mode, set) {
  const have = mates(mode, set)[0]; if (have) return have.setName;
  const used = new Set(db.saved.filter(f => f.mode === mode).map(f => f.setName)), day = md(today());
  let name = day; for (let i = 2; used.has(name); i++) name = `${day} (${i})`;
  return name;
}
/* 保存する場所を決める。空いていなければ、同じセットの中は入れ替え、それ以外は新しいセットにする */
function seat(to, self) {
  let { mode, set, no } = to;
  if (mode === 'arena' || (mode === 'other' && !set)) return { mode, set: '', no: 0, setName: '' };
  const there = mates(mode, set).find(f => f !== self && f.no === no);
  if (there) { if (self && self.mode === mode && self.set === set) there.no = self.no; else if (mode === 'other') return { mode, set: '', no: 0, setName: '' }; else set = ''; }
  return { mode, set: set || uid(), no, setName: setNameOf(mode, set) };
}

/* ---------- 一覧 ---------- */
const newest = () => db.saved.reduce((a, f) => !a || f.updatedAt > a.updatedAt ? f : a, null);
function groups(mode) {
  const out = new Map();
  for (const f of db.saved.filter(f => f.mode === mode)) { const k = f.set || f.id; out.has(k) ? out.get(k).push(f) : out.set(k, [f]); }
  const at = g => Math.max(...g.map(f => f.updatedAt));
  return [...out.values()].sort((a, b) => at(b) - at(a)).map(g => g.sort(byNo));
}
const crew = f => [...new Set(slots(mapOf(f.map), 'ally').map(t => f.ally[t]).filter(id => id && !isSpirit(id)).map(id => PAIRS[id] || id))].slice(0, 6);
function teamRow(f) {
  return `<li><button type="button" class="card" data-a="open" data-v="${f.id}" aria-label="${esc(titleOf(f))}"><span class="thumb">${boardSVG(f, { mini: true })}${f.set ? `<b class="no num">${f.no + 1}</b>` : ''}</span>
    <div>${f.name || !crew(f).length ? `<h2>${esc(nameOf(f))}</h2>` : ''}<span class="medals">${crew(f).map(tagged).join('')}</span></div></button>${codeChip(f, f.id)}</li>`;
}
function setCard(g) {
  const { mode, set, setName } = g[0], n = seated(mode) ? sizeOf(mode) : 0;
  const rows = n ? Array.from({ length: n }, (_, i) => g.find(f => f.no === i) || i) : g;
  return `<section class="set"><div class="row"><h2 class="grow">${esc(setName || MODES[mode][0])}</h2>${n && g.length < n ? `<span class="num muted small">${g.length}/${n}</span>` : ''}<button type="button" class="btn icon" data-a="linkset" data-v="${set}" aria-label="${esc(`${setName} ${L('をリンクで送る', 'send as a link')}`)}">${svg('link', 22)}</button><button type="button" class="btn icon" data-a="setmenu" data-v="${set}" aria-label="${esc(`${setName} ${L('のセットを直す', 'edit set')}`)}">${svg('more', 22)}</button></div>
    <ul class="cards">${rows.map(f => typeof f === 'number' ? `<li><button type="button" class="card free" data-a="fill" data-v="${set}|${f}" aria-label="${nth(f)} ${L('を足す', 'add')}"><span class="thumb"><b class="no num">${f + 1}</b></span>${svg('plus', 24)}</button></li>` : teamRow(f)).join('')}</ul></section>`;
}
function listPage() {
  if (!Object.hasOwn(MODES, listMode)) listMode = newest()?.mode || db.auto.mode;
  const all = Object.fromEntries(Object.keys(MODES).map(k => [k, groups(k)])), items = all[listMode];
  return `${headBar(L('保存編成', 'Saved teams'), 'list')}<div class="stack">${homeNote()}
    <div class="seg modes">${Object.entries(MODES).map(([k, [t, n]]) => `<button type="button" data-a="lmode" data-v="${k}" aria-pressed="${listMode === k}">${cluster(n)}${t}${all[k].length ? `<b class="cnt num">${all[k].length}</b>` : ''}</button>`).join('')}</div>
    ${items.length ? items.map(g => g[0].set ? setCard(g) : `<ul class="cards">${teamRow(g[0])}</ul>`).join('')
      : `<div class="empty"><i class="medal big none">${svg('mark', 34)}</i><p>${L('保存データなし', 'Nothing saved yet')}</p><button type="button" class="btn main" data-a="gomode" data-v="${listMode}">${L('自動編成', 'Build teams')}</button></div>`}
    <div class="two"><button type="button" class="btn" data-a="byhand">${svg('plus', 18)}${L('手動配置', 'Place by hand')}</button><button type="button" class="btn" data-a="pastelink">${svg('link', 18)}${L('リンクを開く', 'Open a link')}</button></div>${owned() ? '' : firstNote()}</div>`;
}

/* ---------- 保存する場所を選ぶ ---------- */
function pickSeat(v, self) {
  const n = sizeOf(v.mode);
  let out = `<div class="seg modes">${Object.entries(MODES).map(([k, [t, c]]) => `<button type="button" data-a="smode" data-v="${k}" aria-pressed="${v.mode === k}">${cluster(c)}${t}</button>`).join('')}</div>`;
  if (n < 2) return out;
  const here = mates(v.mode, v.set), room = groups(v.mode).filter(g => g[0].set === v.set || g.length < n);
  const taken = i => here.some(f => f !== self && f.no === i), swap = self && self.mode === v.mode && self.set === v.set;
  if (room.length) out += `<label class="field">${L('セット', 'Set')}<select id="sset"><option value=""${here.length ? '' : ' selected'}>${L('新規セット', 'New set')}</option>${room.map(g => `<option value="${g[0].set}"${g[0].set === v.set ? ' selected' : ''}>${esc(g[0].setName || MODES[v.mode][0])}${L('（', ' (')}${g.length}/${n}${L('）', ')')}</option>`).join('')}</select></label>`;
  return `${out}<div class="seg slim" role="group" aria-label="${L('何番目の編成か', 'Which team')}">${Array.from({ length: n }, (_, i) => `<button type="button" class="num" data-a="sno" data-v="${i}" aria-pressed="${v.no === i}" aria-label="${nth(i)}${taken(i) && swap ? L(' と入れ替える', ', swap') : ''}"${taken(i) && !swap ? ' disabled' : ''}>${taken(i) && swap ? svg('swap', 15) : ''}${i + 1}</button>`).join('')}</div>`;
}
const firstFree = (mode, set, self) => { const used = mates(mode, set).filter(f => f !== self).map(f => f.no); return [0, 1, 2, 3, 4].find(i => !used.includes(i)) ?? 0; };
/* 画面を開いたときの、最初に選んでおく場所 */
function startSeat(f, self) {
  const at = self || f, mode = at.mode || listMode || 'arena', v = { mode, set: at.mode ? at.set : '', no: at.mode ? at.no : 0 };
  if (!self && mates(v.mode, v.set).some(x => x.no === v.no)) v.set = '';
  return v;
}
function moveTo(mode) {
  const s = view.self && formOf(view.self);
  Object.assign(view, { mode }, s && s.mode === mode ? { set: s.set, no: s.no } : { set: '', no: 0 });
}
const setSheet = set => open(L('セット', 'Set'), v => { const g = db.saved.filter(f => f.set === v.set); return `
  <label class="field">${L('名前', 'Name')}<input type="text" id="sname" maxlength="40" value="${esc(g[0].setName)}"></label>
  <button type="button" class="btn main" data-a="setname">${L('名前を保存', 'Save name')}</button>
  <button type="button" class="btn danger" data-a="delset">${svg('trash', 18)}${L(`${g.length}編成をまとめて削除`, `Delete all ${g.length} teams`)}</button>`; }, { set, help: 'set' });
const moveSheet = id => { const f = formOf(id); open(L('保存先', 'Where to keep it'), v => `${pickSeat(v, formOf(v.self))}${arenaNote(v, formOf(v.self))}${offMapNote({ ...formOf(v.self), mode: v.mode })}<button type="button" class="btn main" data-a="domove">${L('ここに移動', 'Move here')}</button>`, { ...startSeat(f, f), self: id, help: 'set' }); };

/* ---------- 押したとき ---------- */
const keepNames = () => { if ($('#fname')) Object.assign(view, { fname: $('#fname').value, fnote: $('#fnote').value, fcode: $('#fcode').value }); };
/* マップに、保存していない並びがあれば残す。なければ新しいマップにする */
const blankFor = (mode, set = '', no = 0) => {
  const d = db.draft, s = savedOf(d), idle = s ? same(s, d) : !Object.keys(d.ally).length && !Object.keys(d.foe).length;
  return { idle, form: { ...newDraft(mapFor(mode, no, d.map)), mode, set, no } };
};
const setAct = {
  lmode: v => { listMode = v; render(); },
  gomode: v => { if (db.auto.mode !== v) autoAct.mode(v); show('auto'); },
  byhand: () => { const { idle, form } = blankFor(listMode); if (idle) change(d => Object.assign(d, form)); show('board'); },
  fill: v => { const [set, no] = v.split('|'), { idle, form } = blankFor(listMode, set, +no); change(d => Object.assign(d, form)); show('board'); if (!idle) toast(L('新しいマップにしました', 'Started a new board'), true); },
  smode: v => { keepNames(); moveTo(v); drawKeep(); },
  sno: v => { keepNames(); view.no = +v; drawKeep(); },
  setmenu: setSheet,
  setname: () => {
    const name = $('#sname').value.trim(), g = db.saved.filter(f => f.set === view.set), old = g[0].setName;
    if (!name) return toast(L('名前を入れてください', 'Enter a name'));
    g.forEach(f => { f.setName = name; });
    if (!store()) return g.forEach(f => { f.setName = old; });
    close(); toast(L('保存しました', 'Saved'));
  },
  delset: () => {
    const g = db.saved.filter(f => f.set === view.set);
    if (!confirm(L(`「${g[0].setName}」の${g.length}編成を削除しますか？元に戻せません。`, `Delete the ${g.length} teams in "${g[0].setName}"? This cannot be undone.`))) return;
    db.saved = db.saved.filter(f => !g.includes(f)); if (g.some(f => f.id === db.draft.id)) db.draft.id = null;
    store(); close(); toast(L('削除しました', 'Deleted'));
  },
  move: () => moveSheet(view.id),
  domove: () => {
    const f = formOf(view.self), before = JSON.stringify(db.saved), to = seat(view, f);
    Object.assign(f, to); delete f.modeWas; fitMode(f);
    if (!store()) { db.saved = JSON.parse(before); return; }
    if (db.draft.id === f.id) { fitMode(Object.assign(db.draft, to)); store(); }
    listMode = f.mode; close(); toast(L(`${place4(f)}に移しました`, `Moved to ${place4(f)}`));
  },
};
document.addEventListener('change', e => { if (e.target.id === 'sset') { keepNames(); view.set = e.target.value; const s = view.self && formOf(view.self); view.no = s && s.mode === view.mode && s.set === view.set ? s.no : firstFree(view.mode, view.set, s); drawKeep(); } });
