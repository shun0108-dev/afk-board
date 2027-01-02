/* 「編成作成」と「育成登録」の画面。計算は brain.js、共通の部品は app.js にある。 */
'use strict';
/* 遊び方の一覧。[名前, 編成の数, マップの並び]。数は5まで、0は自由。マップが決まっているイベントは3つ目に並べて書く。
   例 duel: [L('ギルド対決', 'Guild Duel'), 3, ['arena-1', 'sa-1', 'sa-11']] */
const MODES = { arena: [L('通常アリーナ', 'Arena'), 1], hall: [L('殿堂アリーナ', 'Supreme Arena'), 3], peak: [L('頂上リーグ', 'Supreme League'), 5], other: [L('その他', 'Other'), 0] };
/* 「その他」の中身。フリー編成（free）は1〜5編成とマップを自由に選ぶ。ほかは数とマップが一度に入り、マップは後から1つずつ変えられる */
const PRESETS = { duel: [L('ギルド対決', 'Guild Duel'), ['arena-1', 'sa-1', 'sa-11']], statue: [L('神像紛争', 'Statue event'), Array(5).fill('arena-1')] };
const LEVELS = { '-15': L('格下', 'Low'), 0: L('同格', 'Same'), 15: L('格上', 'High') };
/* foes と grow は、0〜4 が1人目（相手A）の第1〜第5、5〜9 が2連戦の2人目（相手B）の第1〜第5。arts は相手の残響（見るだけで、計算には入らない）。two は頂上リーグの2連戦 */
const SECOND = 5;
const newAuto = () => ({ mode: 'arena', two: false, def: false, n: 1, lv: 0, map: 'arena-1', arena: 'arena-1', count: 3, kind: 'free', free: null, maps: Array(5).fill('arena-1'), foes: Array.from({ length: 10 }, () => []), grow: Array.from({ length: 10 }, () => ({})), arts: Array(10).fill(''), off: [], turn: [false, true] });
const okHero = h => h === 'Twins' || (Object.hasOwn(PIECE, h) && !PIECE[h].mark && !PAIRS[h]);
const cleanAuto = a => {
  const d = newAuto(); if (!a || typeof a !== 'object') return d;
  const mode = Object.hasOwn(MODES, a.mode) ? a.mode : { 3: 'hall', 5: 'peak' }[a.n] || 'arena', count = [1, 2, 3, 4, 5].includes(a.count) ? a.count : 3;
  const five = l => d.maps.map((m, i) => okId(l?.[i]) ? nowName('map', l[i]) : m), fits = k => PRESETS[k][1].length === count && PRESETS[k][1].every((m, i) => m === a.maps?.[i]);
  /* 前の版には kind がなく、初めの形がギルド対決だった。触っていないその形は、フリー編成の初めの形にする */
  const kind = a.kind === 'free' || has(PRESETS, a.kind) ? a.kind : fits('statue') ? 'statue' : 'free', fresh = !a.kind && fits('duel'), was = obj(a.free);
  return { mode, two: a.two === true, def: a.def === true, count, n: MODES[mode][1] || count, kind, free: [1, 2, 3, 4, 5].includes(was.n) ? { n: was.n, maps: five(was.maps) } : null, maps: fresh ? d.maps : five(a.maps), lv: LEVELS[a.lv] ? +a.lv : 0, map: okId(a.map) ? a.map : d.map, arena: [a.arena, a.map].find(id => ARENAS.some(m => m.id === id)) || d.arena, foes: d.foes.map((_, i) => [...new Set(Array.isArray(a.foes?.[i]) ? a.foes[i].filter(okHero) : [])].slice(0, 5)), grow: d.grow.map((_, i) => cleanRoster(a.grow?.[i], 3)), arts: d.arts.map((_, i) => ARTIFACTS.includes(nowName('art', a.arts?.[i])) ? nowName('art', a.arts[i]) : ''), off: Array.isArray(a.off) ? a.off.filter(okHero) : [], turn: [a.turn?.[0] === true, a.turn?.[1] !== false] };
};
/* 図の向き。攻めは自分側から、防衛はゲームの防衛の画面と同じ相手側から。反転すると、攻めと防衛で別々に覚える */
const autoTurn = () => db.auto.turn[+isDef()];
const isTwo = () => db.auto.mode === 'peak' && db.auto.two;
/* 防衛。頂上リーグは両方が同時に編成を決めるので、攻めと防衛の区別がない */
const isDef = () => db.auto.mode !== 'peak' && db.auto.def;
/* 今の遊び方で使う、相手の番号 */
const a5 = () => db.auto.n > 3;   // 組み合わせが多く、計算に時間がかかる
const foeAt = side => { const a = db.auto, one = [...Array(a.n).keys()], b = one.map(i => i + SECOND); return side === 'A' ? one : side === 'B' ? b : isTwo() ? [...one, ...b] : one; };
const mark = k => `<i class="ab${k === 'B' ? ' b' : ''}">${k}</i>`;
const AB = k => L(`相手${k}`, `Enemy ${k}`), foeName = i => isTwo() ? AB(i < SECOND ? 'A' : 'B') : db.auto.mode === 'peak' ? L('相手の予想', 'Expected enemy') : L('対戦相手', 'Enemy');
let result = null;   // 直前の計算結果。{ plans, kinds, show }
const teamOf = side => [...new Set(Object.values(side).filter(id => !isSpirit(id) && !id.startsWith('c:')).map(id => PAIRS[id] || id))].slice(0, 5);
const autoMaps = () => { const a = db.auto, w = thisWeek() || nextWeek(), ok = id => MAPS.concat(db.maps).some(m => m.id === id) ? id : 'arena-1'; return a.mode === 'arena' ? [a.arena] : a.mode === 'hall' && w ? [...w.maps] : MODES[a.mode][2] ? [...MODES[a.mode][2]] : a.mode === 'other' || a.mode === 'hall' ? a.maps.slice(0, a.n).map(ok) : Array(a.n).fill(ok(a.map)); };
let mapSlot = 0;   // マップを選んでいる編成の番号
/* arena は通常アリーナのマップ。ゲームの6つのどれか。map はほかの遊び方で使う */
const pc = p => Math.round(p * 100) + '%';
const noOf = i => L(`第${i + 1}`, `No. ${i + 1}`);   // 殿堂アリーナの、その週の何番目のマップか
const nth = i => L(`第${i + 1}`, `Team ${i + 1}`);
/* 六角の印。英雄のアイコンは faces.js の medal */
const hexa = (name, color) => `<i class="medal" style="--c:${color}" aria-hidden="true">${esc(name)}</i>`;
const face = (h, a, note, r) => `<button type="button" class="face" data-a="${a}" data-v="${esc(h)}" aria-label="${esc([heroName(h), cardNote(r), note].filter(Boolean).join(' '))}">${card(h, r)}<span>${nameHTML(heroName(h))}${r?.c ? `<small>${charmName(r.c)}</small>` : ''}</span></button>`;
const owned = () => Object.values(db.roster).filter(usable).length;
/* 勝率の輪と、勝ち負けの帯 */
const tone = p => p >= .55 ? 'good' : p >= .45 ? 'even' : 'bad';
const ring = (p, label, t = tone(p)) => `<div class="ring ${t}" role="img" aria-label="${esc(label)} ${pc(p)}"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34"/><circle cx="40" cy="40" r="34" pathLength="100" stroke-dasharray="${Math.round(p * 100)} 100"/></svg><b class="num">${Math.round(p * 100)}<small>%</small></b></div>`;
const wl = (w, l, label) => `<div class="wl num" role="img" aria-label="${esc(label)} ${w}-${l}"><b>${w}</b><i><i style="width:${w / (w + l) * 100}%"></i></i><span>${l}</span></div>`;
const cluster = n => { const at = { 1: [[0, 0]], 2: [[-9, -7], [9, -7]], 4: [[-9, 0], [9, 0], [0, -15.6], [-18, -15.6]], 3: [[-9, 0], [9, 0], [0, -15.6]], 5: [[-18, 0], [0, 0], [18, 0], [-9, -15.6], [9, -15.6]] }[n]; return `<svg class="cluster" width="60" height="38" viewBox="-30 -26 60 38" aria-hidden="true">${(at || [[0, -7]]).map(([x, y]) => `<polygon points="${hex(x, y + (n === 1 ? -7 : 0), n ? (n === 1 ? 13 : 9.4) : 15)}"${n ? '' : ' class="open"'}/>`).join('')}${n ? '' : '<path d="M-6-7H6M0-13V-1"/>'}</svg>`; };

/* ---------- 組む ---------- */
function runAuto() {
  const a = db.auto, roster = Object.fromEntries(Object.entries(db.roster).map(([h, r]) => [h, a.off.includes(h) ? { k: NONE, e: 0 } : r]));
  const who = { roster, foes: a.foes.slice(0, a.n), grow: a.grow, level: a.lv, plain: a.mode === 'arena', ...(isTwo() && { foes2: a.foes.slice(SECOND, SECOND + a.n), grow2: a.grow.slice(SECOND) }) }, def = isDef(), r = def ? guard({ ...who, n: a.n }) : build(who), maps = autoMaps();
  if (def) { who.foes = who.foes.map(() => []); who.grow = []; }
  /* 相手が決まっていない試合の中で、並べやすいマップに割り当てる */
  for (const p of r.plans) {
    const free = p.teams.map((_, i) => i).filter(i => !r.set[i]);
    p.teams.forEach((t, i) => { t.map = maps[i]; });
    if (new Set(maps).size > 1 && free.length > 1 && p.teams.length <= 3) {
      const fit = {}; const v = (t, m) => fit[t.x.key + m] ??= place(m, t.x.team, who.plain).v;
      const perms = xs => xs.length < 2 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map(y => [x, ...y]));
      const best = perms(free).map(o => ({ o, s: o.reduce((s, from, i) => s + v(p.teams[from], maps[free[i]]), 0) })).sort((x, y) => y.s - x.s)[0].o, old = [...p.teams];
      best.forEach((from, i) => { p.teams[free[i]] = old[from]; old[from].map = maps[free[i]]; });
    }
    p.teams.forEach(t => { t.at = place(t.map, t.x.team, who.plain).at; });
  }
  result = { ...r, show: 0, need2: missing({ ...who, plans: r.plans }) };
}
/* 案内で見せる見本の結果。端末には残さず、本人の育成にも入れない。よく使う英雄をS+でそろえた手持ちで組む */
function showSample() {
  const roster = Object.fromEntries(KEYHEROES.map(h => [h, { k: 0, e: 15, c: null }])), plain = db.auto.mode === 'arena', r = build({ roster, foes: [[]], plain }), t = r.plans[0].teams[0];
  t.map = autoMaps()[0]; t.at = place(t.map, t.x.team, plain).at;
  result = { ...r, plans: [r.plans[0]], show: 0, need2: [], sample: roster };
}
const autoSoon = jump => {
  result = { busy: true }; cards = {}; render();
  setTimeout(() => { try { runAuto(); } catch { result = { fail: true }; } render(); if (jump) $('#result')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60);   // 先に「計算中」を描いてから計算する
};

const menuBtn = () => `<button type="button" class="btn icon" data-a="menu" aria-label="${L('メニュー', 'Menu')}">${svg('menu', 24)}</button>`;
const headBar = (title, help = '', side = '') => `<header class="top">${help ? '<p class="brand">AFK Tactica</p>' : ''}${DEV ? `<b class="devmark">${L('開発版', 'Preview')}</b>` : ''}<div class="row"><h1 class="grow">${title}${help ? info(help, title) : ''}</h1>${side}${menuBtn()}</div></header>`;
function autoPage() {
  const a = db.auto, maps = autoMaps(), two = isTwo(), filled = side => foeAt(side).filter(i => a.foes[i].length).length, any = !isDef() && filled() > 0, def = isDef(), other = a.mode === 'other';
  const vs = i => {
    const t = a.foes[i], who = `${nth(i % SECOND)} ${two ? foeName(i) + ' ' : ''}`;
    return `<button type="button" class="vs" data-a="foe" data-v="${i}" aria-label="${esc(`${who}${L('対戦相手を選択', 'Choose enemy heroes')}`)}"><b>${two ? mark(i < SECOND ? 'A' : 'B') : svg('sword', 18)}${foeName(i)}${a.arts[i] && t.length ? `<span class="foeart">${artIcon(a.arts[i], 20)}${two ? '' : `<span>${esc(artName(a.arts[i]))}</span>`}</span>` : ''}</b><span class="medals">${Array.from({ length: 5 }, (_, j) => t[j] ? tagged(t[j], a.grow[i][t[j]]) : `<i class="medal none">${j === t.length ? svg('plus', 16) : ''}</i>`).join('')}</span></button>${t.length ? `<button type="button" class="wipe" data-a="foewipe" data-v="${i}" aria-label="${esc(`${who}${L('相手をリセット', 'Reset enemies')}`)}">${svg('trash', 15)}${L('リセット', 'Reset')}</button>` : ''}`; };
  const fight = i => {
    const m = maps[i], pic = `${boardSVG(EMPTY, { map: mapOf(m), mini: true, turn: autoTurn() })}<small>${esc(a.mode === 'hall' && (thisWeek() || nextWeek()) ? noOf(i) : mapOf(m).name)}</small>`;
    return `<div class="fight">${MODES[a.mode][2] || a.mode === 'hall' && (thisWeek() || nextWeek()) ? `<div class="thumb">${pic}</div>` : `<button type="button" class="thumb" data-a="amap" data-v="${i}" aria-label="${esc(`${nth(i)} ${L('マップを変更', 'Change map')} ${mapOf(m).name}`)}">${pic}</button>`}
      ${def ? '' : two ? `<div class="pairup">${[i, i + SECOND].map(k => `<div>${vs(k)}</div>`).join('')}</div>` : vs(i)}</div>`; };
  return `${headBar(L('編成作成', 'Build'), 'build', `<button type="button" class="btn onbar" data-a="tab" data-v="roster" aria-label="${L('育成登録', 'Add heroes')}">${svg('person', 20)}${owned() ? `<span class="num">${owned()}</span>` : `<span>${L('育成登録', 'Add heroes')}</span>`}</button>`)}<div class="stack">
    <div class="seg modes">${Object.entries(MODES).map(([k, [t, n]]) => `<button type="button" data-a="mode" data-v="${k}" aria-pressed="${a.mode === k}">${cluster(n)}${t}</button>`).join('')}</div>
    ${a.mode === 'peak' ? `<div class="row"><div class="seg slim grow">${[[0, L('1戦', 'One match')], [1, L('2連戦', 'Two in a row')]].map(([k, t]) => `<button type="button" data-a="two" data-v="${k}" aria-pressed="${+a.two === k}">${t}</button>`).join('')}</div>${info('peak')}</div>${two ? '' : `<p class="hint">${L('予選とスイスは、相手が空のままで編成', 'Qualifiers and Swiss: leave enemies empty')}</p>`}` : ''}
    ${other ? `<div class="seg slim evts">${[...Object.entries(PRESETS), ['free', [L('フリー編成', 'Free build')]]].map(([k, [t]]) => `<button type="button" data-a="preset" data-v="${k}" aria-pressed="${a.kind === k}">${t}</button>`).join('')}</div>
    ${a.kind === 'free' ? `<div class="seg count" role="group" aria-label="${L('編成の数', 'Number of teams')}">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-a="acount" data-v="${n}" aria-pressed="${a.n === n}" aria-label="${L(`${n}編成`, `${n} ${n > 1 ? 'teams' : 'team'}`)}">${cluster(n)}<b class="num">${n}</b></button>`).join('')}</div>` : ''}` : ''}
    ${a.mode === 'peak' ? '' : `<div class="row"><div class="seg slim grow">${[[0, 'sword', L('攻め', 'Attack')], [1, 'jshield', L('防衛', 'Defense')]].map(([k, i, t]) => `<button type="button" data-a="def" data-v="${k}" aria-pressed="${+def === k}">${svg(i, 17)} ${t}</button>`).join('')}</div>${info('side')}</div>`}
    <div class="cap"><b>${def ? L('マップ', 'Map') : a.mode === 'peak' ? L('マップと相手の予想', 'Map and expected enemy') : L('マップと対戦相手', 'Map and enemy')}</b>${info(a.mode === 'peak' ? 'peak' : 'fight')}${two || def ? '' : filled() > 1 ? `<button type="button" class="wipe all" data-a="foewipe" data-v="all">${svg('trash', 15)}${L('すべてリセット', 'Reset all')}</button>` : ''}</div>${two && any ? `<div class="row clears">${['A', 'B'].filter(k => filled(k)).map(k => `<button type="button" class="wipe" data-a="foewipe" data-v="${k}">${svg('trash', 15)}${L(`相手${k}をリセット`, `Reset enemy ${k}`)}</button>`).join('')}</div>` : ''}
    <div class="fights${def ? ' maponly' : ''}">${Array.from({ length: a.n }, (_, i) => fight(i)).join('')}</div>
    ${any || def ? `<div class="row"><span class="small muted cap">${L('相手の育成', 'Enemy level')}${info('level')}</span><div class="seg slim grow">${['-15', '0', '15'].map((k, i) => `<button type="button" data-a="lv" data-v="${k}" aria-pressed="${a.lv === +k}"><i aria-hidden="true">${'▼＝▲'[i]}</i> ${LEVELS[k]}</button>`).join('')}</div></div>` : ''}
    <button type="button" class="btn main go" data-a="runauto"${result?.busy ? ' disabled aria-busy="true"' : ''}>${result?.busy ? `<i class="spin" aria-hidden="true"></i>${L('計算中', 'Calculating')}` : result && !result.sample ? L('再編成', 'Rebuild') : L('自動編成', 'Build teams')}</button>
    ${a.off.length ? `<div class="offs">${a.off.map(h => `<button type="button" class="chip" data-a="unoff" data-v="${esc(h)}" aria-label="${esc(heroName(h))} ${L('を戻す', 'bring back')}"><s>${esc(heroName(h))}</s> ${svg('undo', 15)}</button>`).join('')}</div>` : ''}
    <div id="result" class="stack in">${result ? resultPart() : ''}</div></div>`;
}
function resultPart() {
  if (result.busy) return `<p class="busy" role="status">${a5() ? L('良い組み合わせを探しています。数秒かかることがあります', 'Looking for the best mix. It can take a few seconds') : L('編成中', 'Building')}</p>`;
  if (result.fail) return `<p class="busy">${L('計算が止まりました。もう一度押してください。', 'Something stopped. Please try again.')}</p>`;
  if (result.sample) return `<div class="sample" inert><b class="demo">${L('見本', 'Sample')}</b>${teamCard(result.plans[0].teams[0], 0)}</div>`;
  const a = db.auto, p = result.plans[result.show], got = p ? p.teams.length : 0;
  const more = (result.need2.length ? result.need2.map(m => [m.h, m.with.slice(0, 2)]) : got < a.n ? KEYHEROES.filter(h => !db.roster[h]).map(h => [h, []]) : []).slice(0, 4);
  const ask = more.length ? `<section class="ask"><h2 class="cap">${L('おすすめ英雄', 'Do you own these too?')}${info('ask')}</h2>${more.map(([h, w]) => heroRow(h, w)).join('')}</section>` : '';
  if (!p) return `<p class="notice">${L('5人そろう編成がまだありません。英雄を足してください。', 'No full team of five yet. Please add more heroes.')}</p>${ask}`;
  const best = Math.max(...result.plans.map(x => x.all)), ahead = result.show === 0 && p.all < best - 1e-9 && a.mode !== 'arena';
  return `${result.plans.length > 1 ? `<div class="seg slim">${result.plans.map((x, i) => `<button type="button" data-a="plan" data-v="${i}" aria-pressed="${i === result.show}">${L('案', 'Plan ')}${i + 1}</button>`).join('')}</div>` : ''}
    ${ahead ? `<p class="small muted">${L(`案1は、幻霊が出る編成を優先しています。見込みが一番高い案との差は${Math.max(1, Math.round((best - p.all) * 100))}ポイントで、記録の誤差の中です。`, `Plan 1 puts phantimals first. It is ${Math.max(1, Math.round((best - p.all) * 100))} points below the top plan, within the error of the records.`)}</p>` : ''}
    ${a.n > 1 && got === a.n ? `${isTwo() ? `<div class="sum duo"><div class="both">${ring(p.all, L('両方に勝つ見込み', 'Chance to beat both'), tone(Math.sqrt(p.all)))}<b class="cap">${L('両方に勝つ', 'Beat both')}${info('peak')}</b></div><div class="each">${['A', 'B'].map((k, s) => `<div class="one"><span>${mark(k)}${L('に勝つ', ' win')}</span><b class="num ${tone(p.wins[s])}">${pc(p.wins[s])}</b>${pips5(p.teams.map(t => s ? t.b.p : t.p), .6)}</div>`).join('')}</div></div>`
      : `<div class="sum">${ring(p.all, result.guard ? L('守り切る見込み', 'Chance to hold') : L('勝ち越す見込み', 'Chance to win the match'), result.guard ? tone(p.all + .2) : undefined)}<div><b class="cap">${result.guard ? L('守り切る', 'Hold') : L(`${result.need}勝以上`, `${result.need}+ wins`)}${info(result.guard ? 'side' : 'match')}</b>${pips5(p.teams.map(t => t.p), 1)}</div></div>`}` : ''}
    <button type="button" class="src" data-a="about">${svg('chart', 18)}<span><b>${L('勝率の出どころ', 'Where the win rates come from')}</b>AFK Stargazer ${L(`${META_INFO.games.toLocaleString()}戦の集計`, `${META_INFO.games.toLocaleString()} battles`)}</span></button>
    ${a.mode === 'arena' ? `<p class="small muted">${L('通常アリーナでは幻霊とシーズンの残響を使えないので、勝率は目安です。', 'Arena has no phantimals or seasonal artifacts, so treat the win rate as a guide.')}</p>` : ''}
    ${got < a.n ? `<p class="notice">${L(`英雄が足りず、${got}編成までです。`, `Not enough heroes: ${got} of ${a.n} teams.`)}</p>` : ''}
    ${p.teams.map((t, i) => teamCard(t, i)).join('')}
    ${got > 1 ? `<button type="button" class="btn" data-a="keepall">${svg('mark', 18)}${L('一括保存', 'Save all')}</button>` : ''}<button type="button" class="btn" data-a="linkplan">${svg('link', 18)}${L('リンクで送る', 'Send as a link')}</button>${raiseBtn()}${ask}`;
}
/* 5編成の勝率の棒。z は高さの倍率 */
const pips5 = (ps, z) => `<div class="pips">${ps.map(p => `<i class="${tone(p)}" style="height:${Math.round((14 + p * 40) * z)}px"></i>`).join('')}</div>`;
/* その5人で出る幻霊。出ない編成は、そうと分かるように書く */
const spiritTag = team => { const s = spiritsFor(team); return `<p class="ghosts${s.length ? '' : ' no'}">${s.length ? s.map(k => `<span>${svg(SPIRITMARK[k][0], 16)}${esc(piece(k).name)}</span>`).join('') : `<span>${svg('ghost', 16)}${L('幻霊なし', 'No phantimal')}</span>`}</p>`; };
const GAP = .2;   // 2人との勝率の差がこれ以上なら「A向き」「B向き」を出す
let cards = {};   // マップを開いている編成
function teamCard(t, i) {
  const g = GROUP[t.x.g], n = t.x.w + t.x.l, a = db.auto, m = mapOf(t.map), f = { ...newDraft(t.map), ally: t.at, art: t.art.n, turn: !result.sample && autoTurn() };
  const cut = Math.max(0, Math.min(...m.ally.map(x => POS[x].r)) * 78 - 4), demo = result.sample, on = !demo && (cards[i] ?? a.n === 1);
  return `<section class="team"><div class="head"><button type="button" class="thumb" data-a="showmap" data-v="${i}" aria-expanded="${on}" aria-label="${esc(`${nth(i)} ${L('配置', 'Placement')}`)}">${boardSVG(f, { mini: true })}${a.n > 1 && !demo ? `<b class="no num">${i + 1}</b>` : ''}</button>
      <div class="grow"><p class="art cap">${a.mode === 'arena' && !demo ? `<button type="button" class="btn artbtn" data-a="teamart" data-v="${i}">${t.art.n ? artTag(t.art.n, 26) : L('残響を選ぶ', 'Pick artifact')}</button>` : t.art.n ? artTag(t.art.n, 26) : ''}${info('team')}</p>${n ? `${wl(t.x.w, t.x.l, L('この5人の記録', 'Record of these five'))}<small class="rec">${L('この5人の記録', 'these five')}</small>` : `<div class="dim">${wl(g.w, g.l, L('似た型の記録', 'Record of similar teams'))}<small>${L('似た型の記録', 'similar teams')}</small></div>`}${[[result.kinds[i], t.v, 'A'], [t.b && result.kinds2[i], t.b?.v, 'B']].map(([k, v, s]) => k && v ? `<div class="row small">${t.b ? mark(s) : svg('sword', 16)}<span class="grow">${wl(v[0], v[1], t.b ? L(`相手${s}との記録`, `Record against enemy ${s}`) : L('この相手との記録', 'Record against this enemy'))}</span></div>` : '').join('')}</div>
      ${t.b ? `<div class="abs">${[['A', t.p], ['B', t.b.p]].map(([s, p]) => `<span class="${tone(p)}">${mark(s)}<b class="num">${pc(p)}</b></span>`).join('')}${Math.abs(t.p - t.b.p) >= GAP ? `<small>${t.p > t.b.p ? L('A向き', 'Best vs A') : L('B向き', 'Best vs B')}</small>` : ''}</div>` : ring(t.p, L('勝率の見込み', 'Estimated win rate'))}</div>
    ${a.mode === 'arena' || demo ? '' : spiritTag(t.x.team)}
    <div class="five">${t.x.team.map(h => face(h, 'off', L('外して再編成', 'remove and rebuild'), (demo || db.roster)[h])).join('')}</div>
    ${on ? `${sideCap(f.turn, 'turnauto', '', info('place'))}${boardSVG(f, { top: cut, noArt: true })}` : ''}
    ${demo ? '' : `<div class="three"><button type="button" class="btn" data-a="showmap" data-v="${i}">${svg('board', 20)}${on ? L('閉じる', 'Hide') : L('配置', 'Placement')}</button><button type="button" class="btn" data-a="charm" data-v="${i}">${svg('gem', 20)}${L('アクセサリ', 'Accessories')}</button><button type="button" class="btn" data-a="toboard" data-v="${i}">${svg('swap', 20)}${L('編集・保存', 'Edit, save')}</button></div>`}</section>`;
}
const formFrom = (t, i) => {
  const a = db.auto, foe = isDef() ? [] : a.foes[i] || [], foe2 = t.b ? a.foes[i + SECOND] : [], vs = (k, f) => f.length ? `\n${L('相手', 'vs')}${k && L('', ' ') + k} ${f.map(heroName).join(L('、', ', '))}` : '', set = a.n > 1 ? ((result.sets ||= {})[result.show] ||= uid()) : '';
  return { ...newDraft(t.map), turn: autoTurn(), ally: { ...t.at }, art: t.art.n, mode: a.mode, set, no: set ? i : 0, setName: set ? setNameOf(a.mode, set) : '', note: `${isDef() ? L('防衛の見込み', 'Defense est.') : L('見込み', 'Est.')} ${t.b ? `A ${pc(t.p)}${L('、', ', ')}B ${pc(t.b.p)}` : pc(t.p)}${vs(t.b ? 'A' : '', foe)}${vs('B', foe2)}` };
};

/* 相手の英雄を選ぶ */
const foeSheet = i => open(db.auto.n === 1 ? L('相手の英雄', 'Enemy heroes') : isTwo() ? L(`${foeName(+i)}の第${i % SECOND + 1}`, `${foeName(+i)}, team ${i % SECOND + 1}`) : L(`第${+i + 1}の相手`, `Enemy of team ${+i + 1}`), drawFoe, { i: +i, q: '', f: noSift(), foe: true, grow: false }, 'full');
const foeSlots = v => { const t = db.auto.foes[v.i]; return Array.from({ length: 5 }, (_, i) => t[i] ? face(t[i], 'foehero', L('外す', 'remove'), db.auto.grow[v.i][t[i]]) : '<span class="face"><i class="medal none"></i></span>').join(''); };
function drawFoe(v) {
  const t = db.auto.foes[v.i];
  return `<div class="find"><div class="slots">${foeSlots(v)}</div>
    <div class="two${t.length ? ' tri' : ''}"><button type="button" class="btn" data-a="shot">${svg('camera', 20)}${L('スクショ', 'Screenshot')}</button>${t.length ? `<button type="button" class="btn" data-a="foewipe" data-v="${v.i}">${svg('trash', 20)}${L('リセット', 'Reset')}</button>` : ''}<button type="button" class="btn main" data-a="close">${svg('check', 20)}${L('決定', 'Done')}</button></div>
    ${t.length ? `<div class="seg slim">${[[0, 'person', L('英雄', 'Heroes')], [1, 'chart', L('相手の育成', 'Their levels')]].map(([k, i, n]) => `<button type="button" data-a="foetab" data-v="${k}" aria-pressed="${!!v.grow === !!k}">${svg(i, 17)} ${n}</button>`).join('')}</div>` : ''}
    ${v.grow && t.length ? `</div><input type="file" id="shotfile" accept="image/*" multiple hidden><div class="hrs">${t.length > 1 ? heroRow('@*') : ''}${t.map(h => heroRow('@' + h)).join('')}</div>
    <p class="muted small">${L('入れていない英雄は、自分と同じくらいの育成として計算します。', 'Heroes left blank count as about your own level.')}</p>${Object.keys(db.auto.grow[v.i]).length ? `<button type="button" class="btn text" data-a="ungrow">${svg('undo', 18)}${L('相手の育成をクリア', 'Clear their levels')}</button>` : ''}` : `</div>
    <div class="finder"><input type="search" id="q" placeholder="${L('英雄を検索', 'Search')}" autocomplete="off" autocorrect="off" enterkeyhint="search" aria-label="${L('英雄を検索', 'Search by name')}" value="${esc(v.q)}">
    ${sifter('hits', v.f)}</div>
    <input type="file" id="shotfile" accept="image/*" multiple hidden>
    ${egBox('foe')}<div id="hits">${foeHits(v)}</div>`}`;
}
/* 英雄の絞り込み。勢力、職業、特徴。同じ種類の中は「どれか」、種類の間は「どれも」。特徴は、まとまり（TAGSETS）ごとに1つの種類として数える。英雄を選ぶ画面はすべてこれを使う */
const SIFTJOBS = { 'タンク': 'jshield', 'ファイター': 'sword', 'メイジ': 'jstar', 'アーチャー': 'jbow', 'レンジャー': 'jdagger', 'サポート': 'jheart' };
const noSift = () => ({ fac: [], job: [], tag: [] }), sifted = f => f.fac.length + f.job.length + f.tag.length > 0;
const fits = (h, f) => (!f.fac.length || f.fac.includes(heroFac(h))) && (!f.job.length || f.job.includes(piece(h === 'Twins' ? 'Elijah' : h).job)) && TAGSETS.every(([, , set]) => { const on = f.tag.filter(t => t in set); return !on.length || on.some(t => INFO[h]?.[2].includes(t)); });
/* 1行分。左に見出し、右に同じ大きさのボタン。入りきらない分は横に送る */
const siftRow = (n, x) => `<div class="siftrow"><b aria-hidden="true">${n}</b><div class="chips" role="group" aria-label="${n}">${x.join('')}</div></div>`;
/* 特徴は、まとまりを押すと中の選択肢が下に開く。1つだけのまとまりは、押すとそのまま選ぶ */
let tagOpen = '';
function tagRows(f) {
  const on = set => Object.keys(set).filter(t => f.tag.includes(t)).length, b = (t, n) => `<button type="button" data-a="sift" data-v="tag|${t}" aria-pressed="${f.tag.includes(t)}"><span>${L(...n)}</span></button>`;
  const now = TAGSETS.find(x => x[0] === tagOpen);
  return `${siftRow(L('特徴', 'Traits'), TAGSETS.map(([ja, en, set]) => { const e = Object.entries(set); return e.length === 1 ? b(e[0][0], [ja, en]) : `<button type="button" class="setof${on(set) ? ' on' : ''}" data-a="tagset" data-v="${ja}" aria-expanded="${ja === tagOpen}"><span>${L(ja, en)}</span>${on(set) ? `<b class="num">${on(set)}</b>` : ''}</button>`; }))}${now ? `<div class="tagset" role="group" aria-label="${L(now[0], now[1])}">${Object.entries(now[2]).map(x => b(...x)).join('')}${setHasTerms(now[2]) ? `<button type="button" class="i" data-a="term" data-v="s:${now[0]}" aria-label="${L(`${now[0]}の説明`, `${now[1]} help`)}">${svg('info', 20)}</button>` : ''}</div>` : ''}`;
}
const tagDraw = box => { const t = box.querySelector('.tagrows'); if (!t) return; const x = t.querySelector('.chips').scrollLeft; t.innerHTML = tagRows((view || hv).f); t.querySelector('.chips').scrollLeft = x; };
function tagSet(v) { tagOpen = tagOpen === v ? '' : v; const box = siftBox(); tagDraw(box); box.querySelector(`[data-v="${v}"]`).focus({ preventScroll: true }); }
function sifter(id, f, more = {}) {
  const b = (k, v, t) => `<button type="button" data-a="sift" data-v="${k}|${v}" aria-pressed="${f[k].includes(v)}">${t}</button>`;
  return `<div class="sift" data-for="${id}">${siftRow(L('勢力', 'Faction'), [...Object.keys(HEROES), ...(more.spirits ? ['幻霊'] : [])].map(k => b('fac', k, `${facMark(k, 20) || '<i style="background:#e08e00"></i>'}<span>${facName(k)}</span>`)))}${siftRow(L('職業', 'Class'), Object.entries(SIFTJOBS).map(([k, i]) => b('job', k, `${svg(i, 20)}<span>${L(k, JOB_EN[k])}</span>`)))}${more.tags ? `<div class="tagrows">${tagRows(f)}</div>` : ''}</div>`;
}
/* いま選んでいる条件と人数。always のときは、何も選んでいなくても人数を出す */
function siftLine(f, n, q, always) {
  if (!always && !sifted(f) && (n || !q)) return '';
  const now = [f.fac.map(facName), f.job.map(k => L(k, JOB_EN[k])), ...TAGSETS.map(([, , set]) => Object.keys(set).filter(k => f.tag.includes(k)).map(k => L(...set[k])))].filter(x => x.length).map(x => x.map(t => `<b>${t}</b>`).join(L('、', ', '))).join(' ＋ ');
  return `<div class="sifting" role="status"><p><span class="num">${n ? L(`${n}体`, `${n} ${n > 1 ? 'heroes' : 'hero'}`) : L('当てはまる英雄がいません', 'No heroes match')}</span> ${now}</p>${sifted(f) || !n ? `<button type="button" class="btn text" data-a="siftoff">${CLOSE}${L('すべて外す', 'Clear')}</button>` : ''}</div>`;
}
/* 結果だけを描き直す。ボタンの列は描き直さないので、横に送った位置が戻らない */
const SIFTS = { hits: v => v.foe ? foeHits(v) : pickHits(v), hhits: () => heroHits(), sthits: v => pickStage(v), fhits: v => faceHits(v) };
const siftDraw = box => { const id = box.dataset.for; $('#' + id).innerHTML = SIFTS[id](view); if (box.closest('.find')) sheet.scrollTop = 0; };
const siftBox = () => (view ? sheet : $('#app')).querySelector('.sift');
function sift(x) {
  const [k, v] = x.split('|'), f = (view || hv).f, on = !f[k].includes(v), box = siftBox();
  f[k] = on ? [...f[k], v] : f[k].filter(y => y !== v); if (k === 'tag') { tagDraw(box); box.querySelector(`[data-v="${x}"]`).focus({ preventScroll: true }); } else box.querySelector(`[data-v="${x}"]`).setAttribute('aria-pressed', on); siftDraw(box);
}
function siftOff() {
  const box = siftBox(), v = view || hv; v.f = noSift(); v.q = '';
  const q = box.parentElement.querySelector('input[type=search]'); if (q) q.value = '';
  box.querySelectorAll('[aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', false)); tagDraw(box); siftDraw(box); box.querySelector('button').focus({ preventScroll: true });
}
const ALLHEROES = () => ['Twins', ...Object.values(PIECE).filter(p => !p.mark && !PAIRS[p.id]).map(p => p.id)];
function foeHits(v) {
  const t = db.auto.foes[v.i], q = kana(v.q);
  const base = q || sifted(v.f) ? [...OFTEN, ...ALLHEROES().filter(h => !OFTEN.includes(h))] : OFTEN.slice(0, 40);
  const list = base.filter(h => fits(h, v.f) && (!q || (kana(heroName(h)).includes(q) || h.toLowerCase().includes(q))));
  return `${siftLine(v.f, list.length, q)}<div class="heroes">${list.map(h => `<button type="button" class="hero" data-a="foehero" data-v="${esc(h)}"${t.includes(h) ? ' data-on' : ''}>${medal(h, true)}<b>${esc(heroName(h))}</b></button>`).join('')}</div>`;
}

/* ---------- 育成 ---------- */
const FIRST = 24;   // 先に選んでもらう英雄の数
const PICKS = [[NONE, L('なし', 'None')], [-4, '〜L+'], [-3, 'M'], [-2, 'M+'], [-1, 'S'], [0, 'S+'], ['p', 'P']];
const radios = (name, label, list, now) => `<div class="radios" role="radiogroup" aria-label="${esc(label)}">${list.map(([v, t]) => `<label><input type="radio" name="${esc(name)}" value="${v}"${String(now) === String(v) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
/* 育成の置き場所。頭に @ が付くと相手の英雄、@* は相手の全員 */
const evenly = k => { const v = db.auto.foes[view.i].map(h => db.auto.grow[view.i][h]?.[k] ?? null); return v.every(x => x === v[0]) ? v[0] : null; };
const growOf = id => id === '@*' ? { k: evenly('k'), e: evenly('e') } : id[0] === '@' ? db.auto.grow[view.i][id.slice(1)] : db.roster[id];
/* アクセサリをまだ入れていない、持っている英雄 */
const bareNeck = h => usable(db.roster[h]) && (db.roster[h].c ?? null) === null && !!CHARM[h];
/* 1体の行。w は一緒に組める英雄 */
function heroRow(id, w = []) {
  const foe = id[0] === '@', all = id === '@*', h = foe ? id.slice(1) : id, r = growOf(id), n = all ? L('一括設定', 'All of them') : heroName(h), up = !all && r && r.k > 0, best = !foe && CHARM[h]?.t;
  return `<div class="hr${r && !all ? ' done' : ''}" data-h="${esc(id)}" data-w="${esc(w.join('|'))}"><div class="who">${all ? svg('person', 24) : card(h, r)}<b>${esc(n)}</b>${w.length ? `<span class="with" aria-label="${esc(w.map(heroName).join(' '))}">${svg('plus', 14)}${w.map(x => medal(x)).join('')}</span>` : ''}</div>
    ${radios(`rank:${id}`, `${n} ${L('のランク', 'rank')}`, all ? [[-1, 'S'], [0, 'S+'], [1, 'P1'], [2, 'P2'], [3, 'P3'], [4, 'P4']] : foe ? PICKS.slice(1) : PICKS, r ? (up ? 'p' : r.k) : '')}
    ${up ? `<div class="more"><b>P</b>${radios(`para:${id}`, `${n} P`, [1, 2, 3, 4].map(x => [x, x]), r.k)}</div>` : ''}
    ${all || (r && r.k >= -2) ? `<div class="more"><b>${L('武器', 'EX')}</b>${radios(`gear:${id}`, `${n} ${L('武器の+', 'weapon level')}`, [0, 5, 10, 15, 20, 25].map(x => [x, '+' + x]), r.e > 25 ? 25 : r.e)}</div>${r.e >= 25 ? `<div class="more"><b>${L('精錬', 'Refine')}</b>${radios(`fine:${id}`, `${n} ${L('精錬', 'refine')}`, [0, 1, 2, 3, 4].map(x => [25 + x, x]), r.e)}</div>` : ''}` : ''}
    ${!foe && usable(r) && CANWEAR[h] ? `<div class="more wear"><b>${L('アクセ', 'Acc.')}</b>${radios(`wear:${id}`, `${n} ${L('アクセサリ', 'accessory')}`, [...CANWEAR[h]].sort((a, b) => (b === best) - (a === best)).map(t => [t, `${charmIcon(t, 24)}<em>${charmName(t)}</em>${t === best ? '<i>★</i>' : ''}`]).concat([['', L('なし', 'None')]]), r.c ?? '-')}</div>` : ''}</div>`;
}
const bar = () => {
  const a = KEYHEROES.slice(0, FIRST), n = a.filter(h => db.roster[h]).length, left = 5 - owned();
  return `<div class="prog"><i style="width:${n / a.length * 100}%"></i></div><div class="row"><b class="grow num">${n < a.length ? `${n} / ${a.length}` : svg('check', 24)}</b><button type="button" class="btn main" data-a="gobuild"${left > 0 ? ' disabled' : ''}>${L('自動編成', 'Build teams')}</button></div>`;
};
/* いまピックアップ中の英雄（data.js の PICKUPS）。先に終わる順。期間の間は一番上の枠に出し、下の一覧には出さない（同じ英雄の行が2つ並ばないように） */
const jst = t => Date.parse(t + ':00+09:00');
const pickups = (now = Date.now()) => PICKUPS.filter(p => jst(p.from) <= now && now < jst(p.to) && ALLHEROES().includes(p.hero)).sort((a, b) => jst(a.to) - jst(b.to));
function untilOf(p, now = Date.now()) {
  const d = new Date(jst(p.to)), hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, h = Math.ceil((jst(p.to) - now) / 36e5), n = Math.ceil(h / 24);
  return [L(`${d.getMonth() + 1}/${d.getDate()} ${hm}まで`, `Until ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${hm}`), h <= 24 ? L(`あと${h}時間`, `${h}h left`) : L(`あと${n}日`, `${n} days left`)];
}
/* 検索している間は、結果の行と重ならないように枠を隠す */
const pickupBox = () => { const l = rosterQ.trim() ? [] : pickups(); return l.length ? `<section class="pickup"><h3>${svg('star', 20)}${L('ピックアップ中', 'Rate-up now')}</h3>${l.map(p => { const [t, n] = untilOf(p); return `<div class="hrs"><p class="until num"><span>${t}</span><b>${n}</b></p>${heroRow(p.hero)}</div>`; }).join('')}</section>` : ''; };
/* 育成登録の検索。日本語の名前でも英語の名前でも見つかる。探している間は一覧の代わりに結果だけを出す（同じ英雄の行が2つ並ばないように） */
let rosterQ = '';
function rosterFound(q) {
  const names = h => h === 'Twins' ? ['エリア', 'ライラ', 'エリア＆ライラ', 'Elijah & Lailah', h] : [piece(h).ja, enName(h), h];
  const rank = h => Math.min(...names(h).map(n => { const i = kana(n).indexOf(q); return i < 0 ? 9 : i ? 1 : 0; }));
  return ALLHEROES().map(h => [h, rank(h)]).filter(([, r]) => r < 9).sort((x, y) => x[1] - y[1]).map(([h]) => h);
}
function rosterList() {
  const q = kana(rosterQ.trim()); if (!q) return rosterAll();
  const list = rosterFound(q), cut = list.slice(0, 20);
  return `<p class="small muted" role="status">${list.length ? L(`${list.length}体`, `${list.length} ${list.length > 1 ? 'heroes' : 'hero'}`) + (list.length > cut.length ? L(`のうち${cut.length}体。名前を続けて入れると絞れます`, `, showing ${cut.length}. Keep typing to narrow it down`) : '') : L('当てはまる英雄がいません', 'No heroes match')}</p><div class="hrs">${cut.map(h => heroRow(h)).join('')}</div>`;
}
document.addEventListener('input', e => { if (e.target.id === 'rq') { rosterQ = e.target.value; const box = $('#rlist'); box.classList.toggle('on', !!rosterQ.trim()); box.innerHTML = rosterList(); $('#pickup').innerHTML = pickupBox(); seeFound(e.target); } });
/* 文字の入力板に結果が隠れないよう、探している間は検索の欄を画面の上に寄せる */
const seeFound = q => { if (rosterQ.trim() && q.getBoundingClientRect().top > 90) q.scrollIntoView({ block: 'start' }); };
function rosterAll() {
  const up = pickups().map(p => p.hero), not = h => !up.includes(h), a = KEYHEROES.slice(0, FIRST).filter(not), b = KEYHEROES.slice(FIRST).filter(not), c = Object.keys(db.roster).filter(h => !KEYHEROES.includes(h) && not(h));
  const rest = (k, t, x, on) => x.length ? `<details class="box" data-k="${k}"${on ? ' open' : ''}><summary>${t}<span class="muted num">${x.length}</span></summary><div class="hrs">${x.map(h => heroRow(h)).join('')}</div></details>` : '';
  return `<div class="hrs">${a.map(h => heroRow(h)).join('')}</div>
    ${rest('rest', L('ほかの英雄', 'More heroes'), b, restOpen ?? b.some(h => db.roster[h]))}
    ${rest('none', L('計算に使わない英雄', 'Not used in the estimate'), c, false)}`;
}
function rosterPage() {
  return `${headBar(L('育成登録', 'Add heroes'), 'roster')}
    <div class="stack"><div id="pickup">${pickupBox()}</div>${homeNote()}${raiseBtn()}<div class="legend"><span class="cap"><b>${L('ランク', 'Rank')}</b>${info('rank')}</span><span class="cap"><b>${L('武器', 'Weapon')}</b>${info('gear')}</span><span class="cap"><b>${L('アクセ', 'Accessory')}</b>${info('charm')}</span></div>${Object.keys(db.roster).some(bareNeck) ? `<button type="button" class="btn" data-a="wearall">${svg('gem', 18)}${L('おすすめアクセを一括装着', 'Give everyone the recommended accessory')}</button>` : ''}<button type="button" class="btn scanin" data-a="scan">${svg('camera', 22)}${L('スクショでまとめて登録', 'Add all from screenshots')}</button><input type="search" id="rq" placeholder="${L('英雄を検索', 'Search')}" autocomplete="off" autocorrect="off" enterkeyhint="search" aria-label="${L('英雄を検索', 'Search by name')}" value="${esc(rosterQ)}">
    <div id="rlist"${rosterQ.trim() ? ' class="on"' : ''}>${rosterList()}</div>
    <button type="button" class="btn text" data-a="rostertext">${svg('text', 18)}${L('テキスト一括入力', 'Enter as text')}</button></div>
    <div class="dock" id="dock">${bar()}</div>`;
}
let restOpen;
document.addEventListener('toggle', e => { if (e.target.dataset?.k === 'rest') restOpen = e.target.open; }, true);
function setHero(id, k, e, c) {
  const old = growOf(id), r = { k, e: k < -2 ? null : e !== undefined ? e : old?.e ?? null, c: k === NONE ? null : c !== undefined ? c : old?.c ?? null };
  if (id[0] === '@') db.auto.grow[view.i][id.slice(1)] = r; else { db.roster[id] = r; delete db.kept.roster[id]; db.rosterAt = Date.now(); }
}
const rosterSheet = () => open(L('テキスト入力', 'Enter as text'), () => `
  <textarea id="rtext" rows="7" aria-label="${L('名前とランク', 'Names and ranks')}" placeholder="${L('ローランド S、フリーレン M+、アルナ M', 'Rolan S, Frieren M+, Alna M')}"></textarea>
  <button type="button" class="btn main" data-a="readroster">${L('読み込む', 'Read')}</button>
  <p class="small muted">${L('表計算の表も、そのまま貼れます。', 'You can also paste cells from a spreadsheet.')}</p>
  ${Object.keys(db.roster).length ? `<label class="field">${L('今の育成', 'Current heroes')}<textarea readonly id="ftext" rows="5">${esc(rosterText(db.roster))}</textarea></label><button type="button" class="btn" data-a="copytext">${svg('text', 18)}${L('コピー', 'Copy')}</button><button type="button" class="btn danger" data-a="wiperoster">${svg('trash', 18)}${L('育成をすべてクリア', 'Clear all heroes')}</button>` : ''}`, { help: 'rtext' });
/* 育成がまだの人への案内 */
const firstNote = () => `<button type="button" class="first" data-a="goto" data-v="roster"><i class="medal" style="--c:#ff8a3d">${svg('person', 20)}</i><span><b>${L('育成を登録しよう', 'Add your heroes first')}</b><small>${L('手持ちに合わせて自動編成', 'Then teams fit what you own')}</small></span></button>`;

/* ---------- メニュー ---------- */
let install = null;   // Android の Chrome が、ホーム画面に置けると知らせてきたとき
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; });
const menuRow = ([a, v, i, t, n = '']) => `<button type="button" data-a="${a}" data-v="${v}">${svg(i, 26)}<b>${t}</b><span class="num">${n}</span></button>`;
/* よく使う順に上から。見出しは3つ */
const menuSheet = () => open(L('メニュー', 'Menu'), () => `<nav class="menu">
  <h3>${L('編成の準備', 'Get ready')}</h3>${[['goto', 'roster', 'person', L('育成登録', 'Add heroes'), owned()], ...(owned() ? [['raise', '', 'chart', L('次に育てる英雄', 'Who to raise next')]] : []), ['goto', 'board', 'board', L('手動配置', 'Place by hand')]].map(menuRow).join('')}
  <h3>${L('ヘルプ', 'Help')}</h3>${[['tour', '', 'tap', L('使い方', 'How to use')], ['terms', '', 'text', L('用語集', 'Glossary')], ['about', '', 'info', L('勝率の出どころ', 'Where win rates come from')], ['log', '', 'clock', L('更新履歴', 'Update history'), LOG[0].v]].map(menuRow).join('')}
  <h3>${L('設定', 'Settings')}</h3>${[['backup', '', 'box', L('バックアップ', 'Backup')], ['faces', '', 'camera', L('英雄の顔', 'Hero faces'), Object.keys(faces).length || '']].map(menuRow).join('')}
  <div>${svg('globe', 26)}<div class="seg slim grow" role="group" aria-label="Language"><button type="button" data-a="lang" data-v="ja" aria-pressed="${LANG === 'ja'}">日本語</button><button type="button" data-a="lang" data-v="en" aria-pressed="${LANG === 'en'}">English</button></div></div>${install ? menuRow(['install', '', 'plus', L('ホーム画面に追加', 'Add to home screen')]) : ''}</nav><p class="muted small mid">${L('非公式のファンツール', 'Unofficial fan tool')}</p>`, {}, 'side');
const srcRow = (a, b, real) => `<tr><th>${a}</th><td>${b}</td><td><span class="tag ${real ? 'real' : 'temp'}">${real ? L('記録', 'Data') : L('仮', 'Guess')}</span></td></tr>`;
const aboutSheet = () => open(L('勝率の出どころ', 'Where the win rates come from'), () => `
  <a class="origin" href="${META_INFO.url}" target="_blank" rel="noopener"><small>${L('元のレポート', 'Source report')}</small><b>AFK Stargazer</b><span>${L('シーズン8 頂上リーグ', 'Season 8 Supreme League')}</span><span class="num">${L(`${META_INFO.games.toLocaleString()}戦　${META_INFO.updated.replace(/-/g, '/')} 更新`, `${META_INFO.games.toLocaleString()} battles, updated ${META_INFO.updated}`)}</span></a>
  <p>${L('プレイヤーが持ち寄った試合結果を、サイトが自動で集計したものです。課金の多い上位の人の対戦が中心で、全部の試合ではありません。', 'The site counts match results shared by players. Most come from top spenders, and not every match is included.')}</p>
  <h3>${L('勝率への入れ方', 'What goes into the number')}</h3>
  <table class="srcs">${srcRow(L('型と5人の勝敗', 'Wins and losses of the team'), L('少ない記録は控えめに', 'less weight if few'), 1)}${srcRow(L('相手の型との勝敗', 'Record against the enemy type'), L('入れたとき', 'if entered'), 1)}${srcRow(L('P1つの差', 'One paragon level'), L('約+7%', 'about +7%'), 1)}${srcRow(L('精錬4つの差', 'Four refines'), L('約+3%', 'about +3%'), 1)}${srcRow(L('S+より下の差', 'Ranks below S+'), L('このアプリの値', 'set by this app'), 0)}${srcRow(L('武器+25より下の差', 'Weapon below +25'), L('このアプリの値', 'set by this app'), 0)}${srcRow(L('防衛で攻めてくる相手', 'Attackers in defense'), L('よく使われた編成から作成', 'made from common teams'), 0)}</table>
  <p class="small">${L('「仮」は記録がないので、このアプリで決めた値です。%は互角の相手と戦ったときの目安です。', '"Guess" means there is no record, so this app sets the value. The percentages are for an even match.')}</p>
  <h3>${L('幻霊', 'Phantimals')}</h3>
  <p>${L('元の勝敗は、幻霊が出る編成も出ない編成も、出たままの結果です。幻霊だけの強さを分けた記録はないので、勝率には足していません。そのかわり、見込みの差が記録の誤差の中のときは、幻霊が出る編成を先に出します。', 'The records already include battles with and without phantimals. Nothing separates out how much a phantimal adds, so the number does not include a bonus. Instead, when two plans are within the error of the records, the one with phantimals comes first.')}</p>
  <h3>${L('入っていないもの', 'Not included')}</h3>
  <p>${L('アクセサリ、配置、操作の差。元の記録に、アクセサリの情報はありません。', 'Accessories, placement and play skill. The source has no accessory data.')}</p>
  <h3>${L('相手の育成', 'Enemy levels')}</h3>
  <p>${L('入れた英雄はその値で計算します。入れていない英雄は、格上、同格、格下の選択に合わせます。', 'Heroes you filled in use your values. The rest follow High, Same or Low.')}</p>
  <h3>${L('このアプリ', 'This app')}</h3>
  <p class="small">${L('個人が作った非公式のファンツールで、AFKジャーニーの運営会社とは関係ありません。英雄の絵の権利は、開発元、運営会社、コラボ作品の権利者にあります。100体は公式がファン向けに配っている素材集に載っている英雄です。新しい英雄など34体は載っておらず、公式の配布を確認できていません。権利者から求めがあれば外します。入力した内容は、この端末の外に送りません。リンクで送るときだけ、並びがリンクの中に入ります。', 'An unofficial fan tool, not connected with the makers of AFK Journey. Hero art belongs to them and to the owners of the collab titles. 100 heroes are in the official asset library for fan creators. The other 34, mostly newer ones, are not, and we could not confirm an official release of their art. It will be removed if a rights holder asks. Nothing you enter leaves this device, except a layout you choose to send as a link.')}</p>`);

/* ---------- 押したとき ---------- */
let wiped = null;   // リセットする前の相手
const autoAct = {
  menu: menuSheet, about: aboutSheet, log: logSheet, help: showTip, tipclose: () => $('#tip').close(), install: async () => { const p = install; install = null; close(); await p?.prompt(); },
  charm: i => charmSheet(result.plans[result.show].teams[i].x.team),
  showmap: i => { cards[i] = !(cards[i] ?? db.auto.n === 1); render(); },
  goto: v => { show(v); close(); },
  lang: v => { if (v === LANG) return; try { localStorage.setItem(PRE + '.lang', v); } catch { return; } location.reload(); },
  acount: v => { if (v < 1 || v > 5) return; db.auto.count = db.auto.n = +v; result = null; store(); render(); },
  /* フリー編成の数とマップは、ほかを選んでいる間も取っておく */
  preset: k => {
    const a = db.auto; if (a.kind === k) return;
    if (a.kind === 'free') a.free = { n: a.n, maps: a.maps };
    const m = k === 'free' ? a.free?.maps || a.maps : PRESETS[k][1];
    a.kind = k; a.count = a.n = k === 'free' ? a.free?.n || a.n : m.length; a.maps = [...m, ...a.maps.slice(m.length)]; result = null; store(); render();
  },
  amap: i => { mapSlot = +i; pickMap(); },
  mode: v => { const a = db.auto; a.mode = v; a.n = MODES[v][1] || a.count; result = null; store(); render(); },
  two: v => { db.auto.two = !!+v; result = null; store(); render(); },
  turnauto: () => { const t = db.auto.turn, i = +isDef(); t[i] = !t[i]; store(); render(); },
  def: v => { db.auto.def = v === '1'; result = null; store(); render(); },
  lv: v => { db.auto.lv = +v; store(); if (result && !result.busy) autoSoon(); else render(); },
  /* 英雄がまだいないときは、計算せずに登録へ案内する */
  runauto: () => { if (owned()) return autoSoon(true); show('roster'); if (db.tour === 'done') toast(L('先に、持っている英雄を選んでください', 'First, choose the heroes you own')); },
  gobuild: () => { show('auto'); autoSoon(true); },
  plan: v => { result.show = +v; render(); },
  off: h => { db.auto.off.push(h); store(); autoSoon(); toast(L(`${heroName(h)}を外して組み直します`, `Rebuilding without ${heroName(h)}`)); },
  unoff: h => { db.auto.off = db.auto.off.filter(x => x !== h); store(); if (result) autoSoon(); else render(); },
  foe: i => foeSheet(i),
  foetab: k => { if ($('#q')) view.q = $('#q').value; view.grow = !!+k; drawKeep(); },
  /* 相手の英雄と、その育成を消す。直前の内容は「元に戻す」で戻せる */
  foewipe: v => {
    const a = db.auto, was = JSON.stringify([a.foes, a.grow, a.arts]), at = isNaN(v) ? foeAt(v) : [+v];
    for (const i of at) { a.foes[i] = []; a.grow[i] = {}; a.arts[i] = ''; }
    wiped = was; result = null; store(); if (view?.foe) { view.grow = false; drawKeep(); } render();
    toast(L('相手をリセットしました', 'Enemies cleared'), 'foeback');
  },
  foeback: () => { if (!wiped) return; [db.auto.foes, db.auto.grow, db.auto.arts] = JSON.parse(wiped); wiped = null; result = null; store(); if (view?.foe) drawKeep(); render(); $('#toast').classList.remove('on'); },
  ungrow: () => { db.auto.grow[view.i] = {}; result = null; store(); drawKeep(); },
  wearall: () => { const hs = Object.keys(db.roster).filter(bareNeck); for (const h of hs) db.roster[h].c = CHARM[h].t; db.rosterAt = Date.now(); store(); render(); toast(L(`${hs.length}体におすすめのアクセサリを付けました`, `Recommended accessories set for ${hs.length} heroes`)); },
  foehero: h => {
    const t = db.auto.foes[view.i], i = t.indexOf(h);
    if (i >= 0) { t.splice(i, 1); delete db.auto.grow[view.i][h]; if (!t.length) { view.grow = false; db.auto.arts[view.i] = ''; } } else if (t.length >= 5) return toast(L('相手は5体までです', 'Five heroes at most')); else t.push(h);
    result = null; store(); drawKeep();
  },
  toboard: i => { const t = result.plans[result.show].teams[+i], f = formFrom(t, +i); sel = null; change(d => Object.assign(d, f)); show('board'); toast(L('配置は目安です。ゲーム内で確認してください', 'Placement is a guide. Please check it in the game'), true); },
  teamart: i => open(L('残響', 'Artifact'), v => artGrid('setteamart', result.plans[result.show].teams[v.i].art.n, BASEART), { i: +i }),
  setteamart: v => { const t = result?.plans?.[result.show]?.teams[view.i]; if (t) t.art = { ...NOART, n: v }; close(); },
  keepall: () => {
    /* 先に1つずつ保存した編成があれば、同じセットの残りだけを足す */
    const before = db.saved.length, now = Date.now(), fs = result.plans[result.show].teams.map((t, i) => formFrom(t, i));
    fs.filter(f => !mates(f.mode, f.set).some(x => x.no === f.no)).forEach((f, i) => db.saved.push({ ...core(f), id: uid(), battles: [], updatedAt: now - i }));
    if (!store()) { db.saved.length = before; return; }
    navigator.storage?.persist?.().catch(() => {});
    listMode = fs[0].mode; show('list'); toast(db.saved.length > before ? L('保存しました', 'Saved') : L('もう保存してあります', 'Already saved'));
  },
  counter: () => { const t = teamOf(db.draft.foe); if (!t.length) return toast(L('先に赤いマスへ相手を置いてください', 'Place enemies on the red tiles first')); Object.assign(db.auto, { mode: 'arena', n: 1, map: db.draft.map }); db.auto.foes[0] = t; db.auto.grow[0] = {}; db.auto.arts[0] = ''; store(); close(); show('auto'); if (owned()) autoSoon(true); else render(); },
  rostertext: rosterSheet,
  readroster: () => {
    if (/^\s*\{/.test($('#rtext').value)) return restoreText($('#rtext').value);   // ファイルの中身をそのまま貼ったとき
    const r = readRoster($('#rtext').value), n = Object.keys(r).length;
    if (!n) return toast(L('名前とランクが見つかりませんでした', 'No names and ranks found'));
    for (const h in r) if (r[h].c === null) r[h].c = db.roster[h]?.c ?? null;
    Object.assign(db.roster, r); for (const h in r) delete db.kept.roster[h]; db.rosterAt = Date.now(); result = null; store(); close();
    toast(L(`${n}体を読み込みました`, `${n} heroes read`));
  },
  wiperoster: () => { if (!confirm(L('入力した育成をすべて消しますか？元に戻せません。', 'Clear all heroes you entered? This cannot be undone.'))) return; db.roster = {}; db.kept.roster = {}; db.rosterAt = Date.now(); result = null; store(); close(); },
};
document.addEventListener('change', e => {
  const s = e.target, [kind, h] = (s.type === 'radio' ? s.name : '').split(/:(.*)/s);
  if (!h || !['rank', 'para', 'gear', 'fine', 'wear'].includes(kind)) return;
  const foe = h[0] === '@';
  if (h === '@*') {
    /* 武器だけを選んだときは、まだランクのない英雄をS+と見る */
    for (const x of db.auto.foes[view.i]) { const r = growOf('@' + x); if (kind === 'rank') setHero('@' + x, +s.value); else setHero('@' + x, r && r.k >= -2 ? r.k : 0, +s.value); }
    result = null; store(); return drawKeep();
  }
  const old = growOf(h);
  if (kind === 'rank') setHero(h, s.value === 'p' ? (old?.k > 0 ? old.k : 1) : +s.value);
  else if (kind === 'para') setHero(h, +s.value);
  else if (kind === 'wear') setHero(h, old.k, undefined, s.value);
  else setHero(h, old.k, +s.value);
  store();
  if (foe || tab !== 'auto') result = null;
  if (foe) $('.slots').innerHTML = foeSlots(view);
  /* 画面が動かないよう、この行だけ描き直す */
  const row = s.closest('.hr'), v = s.value;
  row.outerHTML = heroRow(h, row.dataset.w ? row.dataset.w.split('|') : []);
  document.querySelector(`input[name="${CSS.escape(s.name)}"][value="${v}"]`)?.focus({ preventScroll: true });
  if ($('#dock')) $('#dock').innerHTML = bar();
  if (kind === 'wear' && $('[data-a=wearall]') && !Object.keys(db.roster).some(bareNeck)) $('[data-a=wearall]').remove();
});
