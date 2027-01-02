/* AFK Tactica。データはこの端末の中だけに保存し、どこにも送らない。 */
'use strict';

/* ---------- マップの形 ---------- */
const POS = {};   // マス → { x, r }（x は半マス単位、r は上からの行）
const AT = {};    // 'x,r' → マス
ROWS.forEach((row, r) => row.tiles.forEach((t, i) => {
  if (t === null) return;
  const x = row.x + i * 2;
  POS[t] = { x, r };
  AT[x + ',' + r] = t;
}));
const TILES = Object.keys(POS).filter(t => /^\d+$/.test(t)).map(Number);
/* 味方は右上が前。敵は向きが逆になる */
const DIR = { front: [1, -1], back: [-1, 1] };
const step = (t, [dx, dr], side) => {
  const s = side === 'foe' ? -1 : 1, p = POS[t];
  const n = AT[(p.x + dx * s) + ',' + (p.r + dr * s)];
  return typeof n === 'number' ? n : null;
};

/* ---------- 英雄 ---------- */
const PIECE = {};
for (const [faction, list] of Object.entries(HEROES)) for (const [id, name, job] of list) PIECE[id] = { id, ja: name, name: L(name, enName(id)), faction, job: JOBS[job], color: FACTIONS[faction] };
for (const [id, name, mark] of SPIRITS) PIECE[id] = { id, ja: name, name: L(name, enName(id)), faction: '幻霊', color: FACTIONS['幻霊'], mark };
const piece = id => Object.hasOwn(PIECE, id) ? PIECE[id] : { id, name: id.replace(/^c:/, ''), faction: '追加', color: FACTIONS['追加'] };
const isSpirit = id => piece(id).faction === '幻霊';
const heroCount = side => new Set(Object.values(side).filter(id => !isSpirit(id)).map(id => PAIRS[id] || id)).size;

/* ---------- 保存 ---------- */
const KEY = PRE + '.v1';
const newDraft = map => ({ id: null, name: '', note: '', map, ally: {}, foe: {}, art: '', foeArt: '', mode: '', set: '', no: 0, setName: '', code: '', codeOf: '', spare: null, turn: false });
const db = { saved: [], maps: [], recent: [], draft: null, backupAt: 0, roster: {}, rosterAt: 0, rosterV: 3, auto: null, looks: [], app: VERSION, tour: '', votes: {}, sent: '', clears: [], groups: [], me: '', kept: { roster: {}, saved: [] } };
let storageOk = true;
function load() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    const old = JSON.parse(text || 'null');
    if (old && typeof old === 'object') {
      if (old.app !== VERSION) keepBefore(text, old.app);
      const raw = carry(old); db.maps = [];
      const c = clean(raw);
      /* 新しい版が足した項目は、分からなくてもそのまま持っておく */
      for (const k of Object.keys(old)) if (!has(db, k) && k !== '__proto__') db[k] = old[k];
      const roster = cleanRoster(raw.roster, raw.rosterV);
      db.kept = leftover(raw, roster, c.saved);
      tidy(c.saved);
      Object.assign(db, c, { recent: Array.isArray(raw.recent) ? raw.recent.filter(x => typeof x === 'string').slice(0, 9) : [], backupAt: +raw.backupAt || 0, roster, rosterAt: +raw.rosterAt || 0, auto: cleanAuto(raw.auto), looks: cleanLooks(raw.looks), votes: cleanVotes(raw.votes), sent: str(raw.sent, 60000), clears: cleanClears(raw.clears), groups: cleanGroups(raw.groups), me: cleanBy(raw.me), tour: ['done', 'home', 'heroes', 'rank', 'five', 'team', 'foe', 'add'].includes(raw.tour) ? raw.tour : '' });
      const d = raw.draft && cleanForm(raw.draft, db.maps);
      if (d) db.draft = Object.assign(core(d), { id: db.saved.some(f => f.id === raw.draft.id) ? raw.draft.id : null });
    }
  } catch {
    storageOk = false;
    /* 読めない内容は、上書きする前に別の場所へ移しておく */
    try { if (text) localStorage.setItem(BROKEN, text); } catch { /* 空きがない */ }
  }
  db.auto ||= newAuto();
  db.draft ||= newDraft(thisWeek()?.maps[0] || 'arena-1');
}
function store() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); storageOk = true; return true; }
  catch { storageOk = false; toast(L('保存できませんでした。空き容量かプライベートブラウズを確かめてください', 'Could not save. Check free space or private browsing')); return false; }
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const core = f => ({ id: f.id ?? null, name: f.name, note: f.note, map: f.map, ally: { ...f.ally }, foe: { ...f.foe }, art: f.art, foeArt: f.foeArt, mode: f.mode, set: f.set, no: f.no, setName: f.setName, code: f.code || '', codeOf: f.codeOf || '', spare: f.spare || null, turn: !!f.turn });
/* 通常アリーナでは、幻霊とシーズンの残響を使えない。前に入れた分は消さずに spare へ預け、ほかの遊び方に移したときに空いている所へ戻す */
const plain = f => f.mode === 'arena';
const offArena = f => ['ally', 'foe'].some(k => Object.values(f[k]).some(isSpirit)) || ['art', 'foeArt'].some(k => f[k] && !BASEART.includes(f[k]));
function fitMode(f) {
  const fresh = f.code && f.codeOf === sig(f), s = { ally: { ...f.spare?.ally }, foe: { ...f.spare?.foe }, art: f.spare?.art || '', foeArt: f.spare?.foeArt || '' };
  if (plain(f)) {
    if (!offArena(f)) return f;
    for (const k of ['ally', 'foe']) { const gone = Object.entries(f[k]).filter(([, id]) => isSpirit(id)); if (gone.length) s[k] = Object.fromEntries(gone); for (const [t] of gone) delete f[k][t]; }
    for (const k of ['art', 'foeArt']) if (f[k] && !BASEART.includes(f[k])) { s[k] = f[k]; f[k] = ''; }
    f.spare = s;
  } else if (f.spare) {
    for (const k of ['ally', 'foe']) for (const [t, id] of Object.entries(s[k])) if (!f[k][t] && !Object.values(f[k]).includes(id) && kindOf(mapOf(f.map), +t) === k) f[k][t] = id;
    for (const k of ['art', 'foeArt']) f[k] ||= s[k];
    f.spare = null;
  }
  if (fresh) f.codeOf = sig(f);
  return f;
}
const same = (a, b) => ['ally', 'foe'].every(k => { const x = Object.entries(a[k]), y = b[k]; return x.length === Object.keys(y).length && x.every(([t, id]) => y[t] === id); }) && ['map', 'art', 'foeArt'].every(k => a[k] === b[k]);

/* 読み込んだデータは、形を確かめてから使う */
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const okId = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);
const tileList = v => [...new Set((Array.isArray(v) ? v : []).filter(t => TILES.includes(t)))].sort((a, b) => a - b);
function cleanMap(m) {
  if (!m || !okId(m.id) || !m.id.startsWith('my-')) return null;
  const ally = tileList(m.ally), foe = tileList(m.foe).filter(t => !ally.includes(t));
  return { id: m.id, name: str(m.name, 40) || L('自作のマップ', 'Custom map'), ally, foe, buff: tileList(m.buff).filter(t => ally.includes(t) || foe.includes(t)), block: tileList(m.block).filter(t => !ally.includes(t) && !foe.includes(t)) };
}
function cleanForm(f, maps) {
  if (!f || typeof f !== 'object' || !(MAPS.some(m => m.id === f.map) || maps.some(m => m.id === f.map))) return null;
  const side = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([t, id]) => TILES.includes(+t) && typeof id === 'string' && id).map(([t, id]) => [+t, id.slice(0, 40)]));
  /* 残響はシーズンで入れ替わるので、一覧から消えた名前も残す */
  const art = v => typeof v === 'string' && /^[A-Za-z][A-Za-z' -]{0,29}$/.test(v) ? v : '', mode = has(MODES, f.mode) ? f.mode : '', lost = !mode && okId(f.mode) ? f.mode : okId(f.modeWas) ? f.modeWas : '';
  const placed = { ally: side(f.ally), art: art(f.art) }, code = typeof f.code === 'string' && GAMECODE.test(f.code) ? f.code : '';
  /* battles は、前の版で記録した勝敗。画面には出さないが、消さずに残す */
  const kept = f.spare && typeof f.spare === 'object' ? { ally: side(f.spare.ally), foe: side(f.spare.foe), art: art(f.spare.art), foeArt: art(f.spare.foeArt) } : null;
  return fitMode({
    id: okId(f.id) ? f.id : uid(), name: str(f.name, 60), note: str(f.note, 2000), map: f.map,
    ...placed, foe: side(f.foe), foeArt: art(f.foeArt), code, codeOf: code && (str(f.codeOf, 900) || sig(placed)),
    mode: mode || (lost ? 'other' : ''), ...(lost && { modeWas: lost }), set: okId(f.set) ? f.set : '', no: [0, 1, 2, 3, 4].includes(f.no) ? f.no : 0, setName: str(f.setName, 40), updatedAt: +f.updatedAt || 0, ...(kept && { spare: kept }), ...(f.turn === true && { turn: true }),
    battles: (Array.isArray(f.battles) ? f.battles : []).filter(b => b && ['w', 'l', 'd'].includes(b.res)).map(b => ({ id: okId(b.id) ? b.id : uid(), res: b.res, date: /^\d{4}-\d\d-\d\d$/.test(b.date) ? b.date : today(), who: str(b.who, 60), memo: str(b.memo, 1000) })),
  });
}
function clean(raw) {
  const maps = (Array.isArray(raw.maps) ? raw.maps : []).map(cleanMap).filter(Boolean);
  return { maps, saved: (Array.isArray(raw.saved) ? raw.saved : []).map(f => cleanForm(f, maps.concat(db.maps))).filter(Boolean) };
}

/* ---------- マップの一覧と週 ---------- */
const mapOf = id => MAPS.find(m => m.id === id) || db.maps.find(m => m.id === id) || guests.find(m => m.id === id) || MAPS[0];
const foeTiles = m => m.foe || m.ally.map(t => 46 - t);
const buffTiles = m => m.foe ? m.buff : (m.buff || []).flatMap(t => [t, 46 - t]);
const kindOf = (m, t) => m.ally.includes(t) ? 'ally' : foeTiles(m).includes(t) ? 'foe' : (m.block || []).includes(t) ? 'block' : '';
const slots = (m, side) => side === 'ally' ? [...m.ally].sort((a, b) => a - b) : [...foeTiles(m)].sort((a, b) => b - a);
const slotNo = (m, side, t) => slots(m, side).indexOf(+t) + 1;
const weekStart = w => Date.parse(w.from + 'T09:00:00+09:00');
const thisWeek = (now = Date.now()) => WEEKS.find(w => weekStart(w) <= now && now < weekStart(w) + 7 * 864e5);
const nextWeek = (now = Date.now()) => WEEKS.find(w => weekStart(w) > now);
const md = s => s.slice(5).split('-').map(Number).join('/');
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
/* 殿堂アリーナのマップには名前がないので、今週と次の週のものは「今週の第1」のように呼ぶ。[見出し, 添え書き] */
function mapTitle(id, mode) {
  const w = thisWeek(), i = w ? w.maps.indexOf(id) : -1, n = nextWeek(), j = n ? n.maps.indexOf(id) : -1, hall = !mode || mode === 'hall';
  if (hall && i >= 0) return [L(`今週の第${i + 1}`, `This week no. ${i + 1}`), MODES.hall[0]];
  if (hall && j >= 0) return [L(`${md(n.from)}からの第${j + 1}`, `From ${md(n.from)}, no. ${j + 1}`), MODES.hall[0]];
  return [mapOf(id).name, mapSize(id)];
}
/* 通常アリーナの編成が、ゲームの6つにない形のマップにあるか。前の版では選べたので、消さずにそのまま開く */
const offMap = f => plain(f) && !ARENAS.some(m => shapeOf(m) === shapeOf(mapOf(f.map)));
const offMapNote = f => offMap(f) ? `<p class="notice">${L('ゲームの通常アリーナにはないマップです。並びはそのまま残しています。', 'This map is not in the game\'s Arena. Your layout is kept as it is.')}</p>` : '';
const mapSize = id => {
  return L(`${mapOf(id).ally.length}マス`, `${mapOf(id).ally.length} tiles`);
};

/* ---------- マップの絵 ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FONT = `font-family="Seed, -apple-system, 'Hiragino Sans', 'Noto Sans JP', 'Yu Gothic UI', sans-serif"`;
const XY = t => [POS[t].x * 45, POS[t].r * 78 + 52];
const hex = (cx, cy, R) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i + Math.PI / 2; return (cx + R * Math.cos(a)).toFixed(1) + ',' + (cy + R * Math.sin(a)).toFixed(1); }).join(' ');
const wide = s => [...s].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? .6 : 1), 0);
function label(s, x, y, size, max, attrs) {
  const fit = wide(s) * size > max ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : '';
  return `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" dominant-baseline="central"${fit} ${attrs}>${esc(s)}</text>`;
}
const lines = name => LANG === 'en' && !SPLIT[name] && /[\s]/.test(name) ? name.replace(/^(\S+ of|\S+ &|\S+) /, '$1|').split('|') : (SPLIT[name] || (wide(name) > (LANG === 'en' ? 9 : 6) ? [...name].slice(0, Math.ceil([...name].length / 2)).join('') + '|' + [...name].slice(Math.ceil([...name].length / 2)).join('') : name)).split('|');
/* 幻霊の印が付く見込みの英雄。前は右上、右、左上の順、後ろは左下、左、右下の順 */
function markTarget(f, side, t) {
  const m = piece(f[side][t]).mark;
  if (!m) return null;
  const dirs = m === 'front' ? [[1, -1], [2, 0], [-1, -1]] : [[-1, 1], [-2, 0], [1, 1]];
  for (const d of dirs) { const n = step(t, d, side); if (n && f[side][n] && !isSpirit(f[side][n])) return n; }
  return null;
}
/* マスに入りきらない「太一＆アグモン」のような名前は、前の1人だけにする */
const tileName = (n, spirit) => spirit ? (SPLIT[n] || n).replace('|', LANG === 'en' ? ' ' : '') : wide(n) > (LANG === 'en' ? 5 : 6) && /[＆& ]/.test(n) ? n.split(/\s*[＆& ]\s*/)[0] : n;
/* 顔の切り抜きの名前。1つの画面にマップがいくつあっても重ならないようにする */
let clipNo = 0;
/* 反転は見せ方だけ。盤面を半回転して相手側から見た向きにする。マスの番号、前後の関係、保存する中身は変わらない */
const seen = (t, turn) => { const [x, y] = XY(t); return turn ? [630 - x, 728 - y] : [x, y]; };
const turnBtn = (act, v = '') => `<button type="button" class="wipe all turn" data-a="${act}" data-v="${v}">${svg('turn', 16)}${L('反転', 'Flip')}</button>`;
/* 配置の見出し。相手側から見た向きのときは、そうと分かるように書く */
const sideCap = (turn, act, v = '', help = '') => `<div class="cap"><b>${L('配置', 'Placement')}</b>${help}${turn ? `<small class="muted">${L('相手側からの向き', 'Enemy side view')}</small>` : ''}${turnBtn(act, v)}</div>`;
const clipOf = t => `f${clipNo}-${t}`;
function boardSVG(f, o = {}) {
  clipNo++;
  const m = o.map || mapOf(f.map), buff = buffTiles(m), out = [], over = [], sel = o.sel, turn = o.turn ?? !!f.turn;
  const fr = sel ? step(sel.t, DIR.front, sel.side) : null, bk = sel ? step(sel.t, DIR.back, sel.side) : null;
  for (const t of [...TILES, 'A1', 'A2']) {
    const [cx, cy] = seen(t, turn), tap = o.tap ? ` data-t="${t}" role="button" tabindex="0"` : '';
    if (typeof t === 'string') {
      if (o.mini || o.noArt) continue;
      const a = t === 'A1' ? f.art : f.foeArt;
      out.push(`<g${tap}${o.tap ? ` aria-label="${t === 'A1' ? L('味方', 'Ally') : L('敵', 'Enemy')} ${L('残響', 'artifact')} ${a ? esc(artName(a)) : L('なし', 'none')}"` : ''}><polygon points="${hex(cx, cy, 48)}" fill="#1c2134" stroke="#ffc55a" stroke-width="2.5" stroke-dasharray="${a ? 'none' : '7 6'}"/>`
        + (a && ART[a] ? artMark(a, cx, cy - 9, 25) + label(artName(a), cx, cy + 28, LANG === 'en' ? 13 : 17, 62, 'fill="#ffd98a" font-weight="700"')
          : a ? lines(a).map((l, i, z) => label(l, cx, cy + (i - (z.length - 1) / 2) * 21, 20, 78, 'fill="#ffd98a" font-weight="600"')).join('')
          : `<path d="M${cx} ${cy - 20}l15 15-15 25-15-25zM${cx - 15} ${cy - 5}h30" fill="none" stroke="#ffdc9a" stroke-width="3" stroke-linejoin="round"/>`) + '</g>');
      continue;
    }
    const k = kindOf(m, t), id = (k === 'ally' || k === 'foe') ? f[k][t] : null, p = id && piece(id);
    const no = k === 'ally' || k === 'foe' ? slotNo(m, k, t) : '';
    if (!k) { if (!o.mini || o.edit) out.push(`<g${o.edit ? tap : ''}><polygon points="${hex(cx, cy, 48)}" fill="transparent" stroke="#434c69" stroke-width="1.5"/></g>`); continue; }
    if (k === 'block') { out.push(`<g${o.edit ? tap : ''}><polygon points="${hex(cx, cy, 48)}" fill="#1a1f30" stroke="#353d57" stroke-width="2"/></g>`); continue; }
    const on = sel && sel.t === t && sel.side === k, near = sel && (t === fr || t === bk);
    const edge = on ? '#ffd23e' : p && p.mark ? '#ffcf6b' : k === 'ally' ? (p ? '#ffffff' : '#a9c0f5') : (p ? '#ffd9d6' : '#f79bab');
    let g = `<polygon points="${hex(cx, cy, 47)}" fill="${p ? p.color : k === 'ally' ? '#5a77b8' : '#c2546a'}" stroke="${edge}" stroke-width="${on ? 8 : p ? 4 : 2.5}"/>`;
    if (near && !on) g += `<polygon points="${hex(cx, cy, 39)}" fill="none" stroke="#ffd23e" stroke-width="3" stroke-dasharray="8 6"/>`;
    if (!o.mini) {
      const job = p && jobIcon(id), pic = p && !p.mark && faceOf(id);
      if (pic || job) {
        /* 顔か職業の記号の上に、名前の帯と番号を重ねる */
        const fa = facOf(id), top = `<path d="M${cx - 40.500} ${cy + 11}h81v12.500l-19 11h-43l-19-11z" fill="#12162a" fill-opacity="${pic ? .8 : .5}"/>${label(tileName(p.name, p.mark), cx, cy + 20, 18, 72, 'fill="#fff" font-weight="700"')}`
          + (pic ? `<circle cx="${cx}" cy="${cy - 36}" r="11" fill="#12162a" fill-opacity=".75"/>` : '') + label(String(no), cx, cy - 35, 15, 22, 'fill="#fff" font-weight="600"')
          + (FMARK[fa] ? `<circle cx="${cx + 26}" cy="${cy - 19}" r="12.500" fill="#ffffff"/><g transform="translate(${cx + 17} ${cy - 28}) scale(.750)" fill="currentColor" color="${FACTIONS[fa]}">${FMARK[fa]}</g>` : '');
        g += pic ? (o.bare ? '' : `<image href="${pic}" x="${cx - 39}" y="${cy - 57}" width="78" height="89.200" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipOf(t)})"/>`)
          : `<g transform="translate(${cx - 23} ${cy - 23}) scale(1.210)" fill="none" stroke="${p.mark ? SPIRITMARK[id][1] : '#fff'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SVGS[job]}</g>`;
        if (pic && !o.bare) g += `<clipPath id="${clipOf(t)}"><polygon points="${hex(cx, cy, 45)}"/></clipPath>`;
        g += top; if (pic) over.push(top);
      } else if (p) {
        const ls = lines(p.name);
        g += label(String(no), cx, cy - 31, 16, 40, 'fill="#fff" fill-opacity=".85"') + ls.map((l, i) => label(l, cx, cy + 2 + (i - (ls.length - 1) / 2) * 22, 21, 76, `fill="${p.mark ? '#f3d88f' : '#fff'}" font-weight="700"`)).join('');
      } else g += label(String(no), cx, cy, 25, 60, `fill="#fff"`);
      const tag = near && !on ? (t === fr ? L('前', 'front') : L('後', 'back')) : buff.includes(t) ? '★' : '';
      if (tag) { const s = label(tag, cx, cy + (pic || job ? 38 : 33), 14, 40, `fill="${near ? '#ffe48a' : '#ffe2a3'}" font-weight="700"${pic ? ' stroke="#12162a" stroke-width="4" paint-order="stroke"' : ''}`); g += s; if (pic) over.push(s); }
    }
    const aria = `${k === 'ally' ? L('味方', 'Ally') : L('敵', 'Enemy')} ${no} ${p ? p.name : L('空き', 'empty')}`;
    out.push(`<g${tap}${o.tap ? ` aria-label="${esc(aria)}"` : ''}>${g}</g>`);
  }
  if (!o.mini) for (const side of ['ally', 'foe']) for (const t of Object.keys(f[side]).map(Number)) {
    const n = markTarget(f, side, t);
    if (!n) continue;
    const [ax, ay] = seen(t, turn), [bx, by] = seen(n, turn), D = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / D, uy = (by - ay) / D, mx = (ax + bx) / 2, my = (ay + by) / 2;
    const q = (a, b) => (mx + ux * a - uy * b).toFixed(1) + ',' + (my + uy * a + ux * b).toFixed(1);
    const arrow = `<polygon points="${q(13, 0)} ${q(-9, 10)} ${q(-9, -10)}" fill="#ffcf6b" stroke="#12162a" stroke-width="3" pointer-events="none"/>`;
    out.push(arrow); over.push(arrow);
  }
  const top = o.top || 0, body = (o.over ? over : out).join('');
  if (o.inner) return body;
  const floor = o.edit || o.tap || !o.mini ? '' : ' mini';
  return `<svg class="board${floor}" viewBox="0 ${turn ? 0 : top} 630 ${728 - top}" ${FONT}${o.tap ? ` role="group" aria-label="${L('マップ', 'Board')}"` : ' aria-hidden="true"'}>${body}</svg>`;
}

/* 書き出し用の1枚 */
function exportSVG(f) {
  const m = mapOf(f.map), withFoe = Object.keys(f.foe).length || f.foeArt, W = 1080, k = 1040 / 630;
  const top = withFoe ? 0 : Math.max(0, Math.min(...m.ally.map(t => POS[t].r)) * 78 - 6), y0 = f.turn ? 0 : top, head = 170, H = Math.round(head + (728 - top) * k + 24);
  const t = (s, x, y, size, fill, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
  const title = titleOf(f), fit = wide(title) * 50 > 850 ? 'textLength="850" lengthAdjust="spacingAndGlyphs"' : '';
  return { W, H, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${FONT}><rect width="${W}" height="${H}" fill="#f4f5f9"/><rect y="${head - 14}" width="${W}" height="${H}" fill="#272d42"/>`
    + t(title, 36, 76, 50, '#1c2033', `font-weight="700" ${fit}`) + t([m.name, f.art && artName(f.art)].filter(Boolean).join('　'), 36, 132, 32, '#626c82')
    + t(f.turn ? L('前方 ↙', 'Front ↙') : L('前方 ↗', 'Front ↗'), 1044, 72, 32, '#14805a', 'text-anchor="end" font-weight="600"')
    + `<g transform="translate(20 ${head - y0 * k}) scale(${k})"><clipPath id="c"><rect x="0" y="${y0}" width="630" height="${728 - top}"/></clipPath><g clip-path="url(#c)">${boardSVG(f, { inner: true, bare: true })}</g></g></svg>`,
    over: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" ${FONT}><g transform="translate(20 ${head - y0 * k}) scale(${k})">${boardSVG(f, { inner: true, bare: true, over: true })}</g></svg>`,
    at: t => { const [x, y] = seen(t, f.turn); return [20 + x * k, head - y0 * k + y * k, k]; } };
}
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function exportPNG(f) {
  const { svg, over, at, W, H } = exportSVG(f), asUrl = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s), img = await loadImg(asUrl(svg));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
  /* 顔は絵の中に入れ子にすると出ない端末があるので、1枚ずつ重ねる */
  const pics = [...Object.entries(f.ally), ...Object.entries(f.foe)].map(([t, id]) => [+t, isSpirit(id) ? '' : faceOf(id)]).filter(([t, u]) => u && kindOf(mapOf(f.map), t));
  for (const [t, u] of pics) {
    const p = await loadImg(u), [x, y, k] = at(t), w = 78 * k, h = w * FH / FW;
    g.save(); g.beginPath(); hex(x, y, 45 * k).split(' ').forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q.split(',').map(Number))); g.clip();
    g.drawImage(p, x - w / 2, y - 57 * k, w, h); g.restore();
  }
  if (pics.length) g.drawImage(await loadImg(asUrl(over)), 0, 0, W, H);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('image')), 'image/png'));
}

/* ---------- 文字 ---------- */
const titleOf = f => (f.set ? nth(f.no) + ' ' : '') + nameOf(f);
function nameOf(f) {
  if (f.name) return f.name;
  const n = Object.keys(f.ally).map(Number).filter(t => !isSpirit(f.ally[t])).sort((a, b) => a - b).map(t => piece(f.ally[t]).name);
  return n.length ? n.slice(0, 2).join(L('・', ' / ')) + (n.length > 2 ? L('ほか', ' +') : '') : L('名前のない編成', 'Untitled');
}
function toText(f) {
  const m = mapOf(f.map), side = k => slots(m, k).map((t, i) => f[k][t] && `${i + 1} ${piece(f[k][t]).name}`).filter(Boolean);
  const out = [titleOf(f), /^(マップ|Map )\d/.test(m.name) ? m.name : `${L('マップ', 'Map')} ${m.name}`];
  if (f.art) out.push(artName(f.art));
  if (freshCode(f)) out.push(`${L('ゲームのコード', 'Game code')} ${f.code}`);
  out.push(...side('ally'));
  if (Object.keys(f.foe).length || f.foeArt) out.push('', L('相手', 'Enemy') + (f.foeArt ? ' ' + artName(f.foeArt) : ''), ...side('foe'));
  return out.join('\n');
}
/* 「7 セレネ」「セレネ7」「7のセレネ」のような文字から、マップを作る */
const NAMES = Object.values(PIECE).flatMap(p => [[p.ja, p.id], [enName(p.id).replace(/&/g, '＆'), p.id], [p.id.replace(/&/g, '＆'), p.id]]).filter(([n]) => !n.startsWith('spirit-')).concat(Object.entries(ALIASES)).sort((a, b) => b[0].length - a[0].length);
function fromText(text, base) {
  const src = text.normalize('NFKC').replace(/&/g, '＆'), low = src.toLowerCase();
  /* マップは、日本語、英語、前の版の名前のどれでも分かる。長い名前から見て、「マップ1」と「マップ11」、「V」と「VI」を取り違えない */
  const all = [...MAPS, ...db.maps].flatMap(m => (m.names || [m.name]).map(n => ({ id: m.id, n: n.normalize('NFKC').toLowerCase() }))).sort((a, b) => b.n.length - a.n.length);
  const hit = all.find(({ n }) => { const i = low.indexOf(n); return i >= 0 && !/[ivx\d]/.test(low[i + n.length] || ''); });
  const f = { ...newDraft(hit ? hit.id : base.map) }, m = mapOf(f.map), skipped = [];
  let side = 'ally', n = 0;
  for (const line of src.split('\n')) {
    if (/^\s*(相手|敵|enemy)/i.test(line)) side = 'foe';
    const art = ARTIFACTS.find(a => line.toLowerCase().includes(a.toLowerCase()) || line.includes(ART[a][0]));
    if (art) f[side === 'ally' ? 'art' : 'foeArt'] ||= art;
    for (const token of line.split(/[、,/|;]|\s{2,}|と(?=\d)/)) {
      const name = NAMES.find(([x]) => /^[A-Z]/.test(x) ? new RegExp(`(^|[^A-Za-z])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`, 'i').test(token) : token.includes(x)), own = !name && token.match(/^\s*(\d{1,2})\s+([^\s\d].{0,19})\s*$/);
      if (!name && !own) continue;
      /* 番号は名前のすぐ隣にあるものだけ。「第1 ジョリーンの編成」のような題名は拾わない */
      const re = name && name[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const no = name ? token.match(new RegExp(`(?:^|[\\s(。])(\\d{1,2})\\s*(?:番?[のにはが])?\\s*${re}(?!の編成|型|軸|ほか)`, 'i')) || token.match(new RegExp(`${re}\\s*[をがはに]?\\s*(\\d{1,2})(?!\\d)`, 'i')) : own;
      if (!no) continue;
      const t = slots(m, side)[+no[1] - 1], id = name ? name[1] : 'c:' + own[2].trim();
      if (!t || f[side][t]) { skipped.push(name ? name[0] : own[2]); continue; }
      for (const k in f[side]) if (f[side][k] === id) delete f[side][k];
      f[side][t] = id; n++;
    }
  }
  return { f, n, skipped, found: !!hit };
}

/* ---------- 画面 ---------- */
const $ = s => document.querySelector(s);
const app = $('#app'), sheet = $('#sheet');
let tab = 'auto', sel = null, undo = [], toastTimer = 0;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const savedOf = d => d.id && db.saved.find(f => f.id === d.id);
const UNDO = svg('undo'), CLOSE = svg('close');

function toast(msg, undoable) {
  const el = $('#toast');
  el.textContent = msg;
  if (undoable) { const b = document.createElement('button'); b.type = 'button'; b.dataset.a = undoable === true ? 'undo' : undoable; b.textContent = L('元に戻す', 'Undo'); b.style.cssText = 'border:0;background:none;color:#a8d99a;font-weight:700;min-height:32px;padding:0 4px;white-space:nowrap'; el.append(b); }
  /* 画面を開いている間は、その中に出さないと隠れてしまう */
  (sheet.open ? sheet : document.body).append(el);
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), undoable ? 6000 : 3500);
}
function change(fn) {
  undo.push(JSON.stringify(db.draft));
  if (undo.length > 40) undo.shift();
  fn(db.draft);
  store(); render();
}
/* 画面を替える。マップはタブを持たず、開いた画面に戻る。スマホの「戻る」でも戻れるように、マップだけ履歴に足す */
let from = 'auto', fromY = 0;
history.scrollRestoration = 'manual'; history.replaceState(null, '');
function show(v, y = 0) {
  const was = tab; if (v !== 'roster') rosterQ = '';
  if (v === 'board' && was !== 'board') { from = was; fromY = scrollY; history.pushState({ board: 1 }, ''); }
  if (was === 'shared' && v !== was) { shared = null; dropHash(); }
  tab = v; sel = null; render(); scrollTo(0, y);
  if (was === 'board' && v !== 'board' && history.state?.board) history.back();
}
addEventListener('popstate', () => { if (tab === 'board' && !history.state?.board) { close(); show(from, fromY); } });
function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.v === (tab === 'board' ? from : tab) ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  app.innerHTML = { board: boardPage, auto: autoPage, roster: rosterPage, list: listPage, shared: sharedPage, heroes: heroesPage, stage: stagePage }[tab]();
}

const pips = (n, cls) => `<span class="dots ${cls}" role="img" aria-label="${cls === 'foe' ? L('敵', 'Enemy') : L('味方', 'Ally')} ${n}/5">${Array.from({ length: Math.max(5, n) }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`;
function boardPage() {
  const d = db.draft, m = mapOf(d.map), s = savedOf(d), dirty = !s || !same(s, d);
  if (sel && !d[sel.side][sel.t]) sel = null;
  let strip;
  if (sel) {
    const id = d[sel.side][sel.t], p = piece(id), mk = markTarget(d, sel.side, sel.t);
    strip = `<div class="row">${medal(id, true)}<div class="grow"><b class="name">${esc(p.name)}</b><p class="small muted">${p.mark ? (mk ? `▶ ${esc(piece(d[sel.side][mk]).name)}` : L('印の付く英雄がいません', 'No hero to mark')) : L('動かす先をタップ', 'Tap a tile to move')}</p></div>
      <button type="button" class="btn icon" data-a="replace" aria-label="${L('変更', 'Replace')}">${svg('swap')}</button><button type="button" class="btn icon" data-a="remove" aria-label="${L('外す', 'Remove')}">${svg('trash')}</button></div>`;
  } else {
    const n = heroCount(d.ally), e = heroCount(d.foe);
    strip = `<div class="row"><div class="grow">${n || e ? pips(n, 'ally') + (e ? pips(e, 'foe') : '') : `<span class="tip">${svg('tap')}${L('マスをタップ', 'Tap a tile')}</span>`}</div>${info('board')}
      <button type="button" class="btn" data-a="art" data-v="ally">${d.art ? artTag(d.art) : L('残響', 'Artifact')}</button></div>`;
  }
  const [called, sub] = mapTitle(m.id, d.mode), saved = s && !dirty, b = (a, i, t, x = '') => `<button type="button" class="btn${a === 'save' ? ' main' : ''}" data-a="${a}"${x}>${svg(i)}<span>${t}</span></button>`;
  return `<header class="top slim"><div class="row"><button type="button" class="btn icon" data-a="back" aria-label="${L('戻る', 'Back')}">${svg('back', 24)}</button><button type="button" class="mapbtn grow" data-a="maps" aria-label="${esc(`${L('マップを選択', 'Choose map')} ${called}`)}"><b>${esc(called)}</b><small>${esc(s ? titleOf(s) : d.mode && (d.set || plain(d)) ? place4(d) : sub)}${s && dirty ? ' ●' : ''}</small></button>
    <button type="button" class="btn icon" data-a="undo" aria-label="${L('1つ戻す', 'Undo')}"${undo.length ? '' : ' disabled'}>${UNDO}</button>${menuBtn()}</div></header>
    ${boardSVG(d, { tap: true, sel })}
    <div class="strip">${strip}</div>
    <div class="acts">${b('save', saved ? 'check' : 'mark', saved ? L('保存済み', 'Saved') : L('保存', 'Save'), saved ? ' disabled' : '')}${b('turnboard', 'turn', L('反転', 'Flip'), ` aria-pressed="${!!d.turn}"`)}${b('export', 'share', L('書き出し', 'Export'), ' data-v=""')}${b('more', 'more', L('その他', 'More'))}</div>${owned() ? '' : `<div class="stack" style="margin-top:12px">${firstNote()}</div>`}`;
}

const homeNote = () => ios && !installed ? `<p class="notice row">${svg('info', 26)}<span>${L('先に<b>ホーム画面に追加</b>して、そのアイコンから開いてください。ブラウザで入れた内容は引き継がれません。', 'First, <b>add this page to your home screen</b> and open it from the icon. Data entered in the browser does not carry over.')}</span></p>` : '';

/* ---------- 下から出る画面 ---------- */
let view = null;   // { draw, ... } 今開いている画面の状態
function open(title, draw, state = {}, cls = '') {
  view = { title, draw, cls, help: { drawFoe: 'foe', drawShot: 'shot' }[draw.name], ...state };
  drawSheet();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function drawSheet() {
  if ($('#toast').parentElement === sheet) document.body.append($('#toast'));
  sheet.className = view.cls;
  sheet.innerHTML = `<div class="sheethead"><button type="button" class="btn ghost icon" data-a="close" aria-label="${L('閉じる', 'Close')}">${CLOSE}</button><h2 id="sheet-title">${esc(view.title)}${view.help ? info(view.help) : ''}</h2></div><div class="body">${view.draw(view)}</div>`;
}
const close = () => { if (sheet.open) sheet.close(); };
sheet.addEventListener('close', () => { if (view?.url) URL.revokeObjectURL(view.url); view = null; document.body.append($('#toast')); render(); });
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });

/* 英雄を選ぶ */
const kana = s => s.normalize('NFKC').toLowerCase().replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60)).replace(/[\s＆&・]/g, '');
const pickHero = (side, t) => open(`${side === 'ally' ? L('味方', 'Ally') : L('敵', 'Enemy')} ${slotNo(mapOf(db.draft.map), side, t)}`, drawPick, { side, t, q: '', f: noSift() }, 'full');
function drawPick(v) {
  return `<div class="find"><input type="search" id="q" placeholder="${L('英雄を検索', 'Search')}" autocomplete="off" autocorrect="off" enterkeyhint="search" aria-label="${L('英雄を検索', 'Search by name')}" value="${esc(v.q)}">
    ${sifter('hits', v.f, { spirits: !plain(db.draft) })}</div>${plain(db.draft) ? `<p class="small muted">${L('通常アリーナでは幻霊を使えません。', 'Phantimals cannot be used in Arena.')}</p>` : ''}
    <div id="hits">${pickHits(v)}</div>`;
}
function pickHits(v) {
  const d = db.draft, m = mapOf(d.map), on = id => Object.keys(d[v.side]).find(t => d[v.side][t] === id);
  const btn = p => { const t = on(p.id); return `<button type="button" class="hero" data-a="put" data-v="${esc(p.id)}"${t ? ' data-on' : ''}>${medal(p.id, true)}<b>${esc(p.name)}</b>${t ? `<span>${svg('check', 14)} ${slotNo(m, v.side, t)}</span>` : ''}</button>`; };
  const q = kana(v.q), all = Object.values(PIECE), ok = id => !plain(d) || !isSpirit(id), recent = db.recent.filter(ok);
  let list = all.filter(p => ok(p.id) && fits(p.id, v.f) && (!q || kana(p.ja).includes(q) || kana(p.name).includes(q) || p.id.toLowerCase().startsWith(q)));
  const own = v.q.trim(), exact = all.some(p => kana(p.name) === q);
  let html = '';
  if (!q && !sifted(v.f) && recent.length) html += `<h3>${L('最近', 'Recent')}</h3><div class="heroes" style="margin:6px 0 14px">${recent.map(id => btn(piece(id))).join('')}</div><h3 style="margin-bottom:6px">${L('すべて', 'All')}</h3>`;
  html += `${siftLine(v.f, list.length, own && !exact ? '' : q)}<div class="heroes">${list.map(btn).join('')}</div>`;
  if (own && !exact) html += `<p style="margin-top:14px"></p><button type="button" class="btn" data-a="put" data-v="${esc('c:' + own.slice(0, 20))}">${svg('plus', 18)}${esc(own.slice(0, 20))}</button>`;
  return html;
}
function put(id) {
  const { side, t } = view;
  sel = null;
  change(d => { for (const k in d[side]) if (d[side][k] === id) delete d[side][k]; d[side][t] = id; });
  db.recent = [id, ...db.recent.filter(x => x !== id)].slice(0, 9);
  store(); close();
}

/* 残響（アーティファクト） */
const pickArt = side => open(side === 'ally' ? L('残響', 'Artifact') : L('敵の残響', 'Enemy artifact'), v => {
  const now = db.draft[v.side === 'ally' ? 'art' : 'foeArt'];
  return `${plain(db.draft) ? `<p class="small muted">${L('通常アリーナで使える6種です。シーズンの残響は使えません。', 'These six work in Arena. Seasonal artifacts do not.')}</p>` : ''}${artGrid('setart', now, plain(db.draft) ? BASEART : ARTIFACTS)}${now ? `<button type="button" class="btn ghost" data-a="setart" data-v="">${L('外す', 'Remove')}</button>` : ''}`;
}, { side });

/* マップを選ぶ */
const EMPTY = { ally: {}, foe: {}, art: '', foeArt: '' };
const pickMap = () => open(L('マップ', 'Maps'), () => {
  const card = (id, name) => `<button type="button" class="map" data-a="setmap" data-v="${id}" aria-pressed="${(tab === 'auto' ? autoMaps()[mapSlot] || autoMaps()[0] : db.draft.map) === id}">${boardSVG(EMPTY, { map: mapOf(id), mini: true, turn: tab === 'auto' ? autoTurn() : db.draft.turn })}${esc(name)}</button>`;
  const w = thisWeek(), n = nextWeek();
  const week = (x, t) => `<h3>${t}</h3><div class="maps">${x.maps.map((id, i) => card(id, noOf(i))).join('')}</div>`;
  const part = (t, list) => `<h3>${t}</h3><div class="maps">${list.filter(m => !m.old).map(m => card(m.id, m.name)).join('')}</div>`, own = db.maps.some(m => m.id === db.draft.map) ? `<button type="button" class="btn" data-a="editmap">${L('マップを編集', 'Edit this map')}</button>` : '';
  /* 通常アリーナは、ゲームで選べる6つだけ。前に別のマップで保存した編成は、今のマップも並べて見せる */
  if (tab === 'auto' ? db.auto.mode === 'arena' : plain(db.draft)) return `${part(MODES.arena[0], ARENAS)}${tab === 'auto' || isArena(db.draft.map) ? '' : `${part(L('今のマップ', 'Current map'), [mapOf(db.draft.map)])}${offMapNote(db.draft)}${own}`}`;
  const all = part(MODES.arena[0], ARENAS) + part(MODES.hall[0], HALLS);
  if (tab === 'auto') return `${all}${db.maps.length ? `<h3>${L('自作', 'Custom')}</h3><div class="maps">${db.maps.map(m => card(m.id, m.name)).join('')}</div>` : ''}`;
  return `${w ? week(w, L(`殿堂アリーナ 今週（${md(w.from)}〜）`, `Supreme Arena, this week (${md(w.from)}~)`)) : ''}${n ? week(n, L(`殿堂アリーナ 次の週（${md(n.from)}〜）`, `Supreme Arena, next week (${md(n.from)}~)`)) : ''}
    ${db.maps.length ? `<h3>${L('自作', 'Custom')}</h3><div class="maps">${db.maps.map(m => card(m.id, m.name)).join('')}</div>` : ''}
    <button type="button" class="btn" data-a="newmap">${svg('plus', 18)}${L('マップを作成', 'Make a map')}</button>
    ${own}
    ${all}`;
}, { help: 'maps' }, 'full');
function setMap(id) {
  if (id === db.draft.map) return close();
  let moved = 0, lost = 0;
  sel = null;
  change(d => {
    d.map = id;
    const m = mapOf(id);
    for (const side of ['ally', 'foe']) {
      const ok = slots(m, side), out = Object.keys(d[side]).map(Number).filter(t => !ok.includes(t));
      for (const t of out) {
        const p = d[side][t]; delete d[side][t];
        const free = ok.filter(x => !d[side][x]).sort((a, b) => dist(a, t) - dist(b, t))[0];
        if (free) { d[side][free] = p; moved++; } else lost++;
      }
    }
  });
  close();
  if (moved || lost) toast(lost ? L(`${moved}体を動かし、${lost}体を外しました`, `${moved} moved, ${lost} removed`) : L(`${moved}体を近いマスに動かしました`, `${moved} moved to the nearest tiles`), true);
}
const dist = (a, b) => { const [x, y] = XY(a), [u, w] = XY(b); return Math.hypot(x - u, y - w); };

/* マップを作る */
const BRUSH = { ally: L('味方', 'Ally'), foe: L('敵', 'Enemy'), buff: L('強化', 'Buff'), block: L('障害', 'Block'), '': L('削除', 'Erase') };
const editMap = m => open(m.name ? L('マップを編集', 'Edit map') : L('マップを作成', 'Make a map'), v => `
  <label class="field">${L('名前', 'Name')}<input type="text" id="mapname" maxlength="40" placeholder="${L('頂上リーグ 第1', 'Supreme League 1')}" value="${esc(v.m.name)}"></label>
  <div class="seg">${Object.entries(BRUSH).map(([k, n]) => `<button type="button" data-a="brush" data-v="${k}" aria-pressed="${v.brush === k}">${n}</button>`).join('')}</div>
  <label class="check"><input type="checkbox" id="mirror"${v.mirror ? ' checked' : ''}>${L('反対側も同じ形', 'Mirror to the other side')}</label>
  <div>${boardSVG(EMPTY, { map: v.m, tap: true, edit: true, noArt: true })}</div>
  <button type="button" class="btn main" data-a="savemap">${L('このマップを使う', 'Use this map')}</button>
  ${db.maps.some(x => x.id === v.m.id) ? `<button type="button" class="btn danger" data-a="delmap">${svg('trash', 18)}${L('削除', 'Delete')}</button>` : ''}`,
{ m: { buff: [], block: [], ...structuredClone(m) }, brush: 'ally', mirror: true, help: 'edit' }, 'full');
function paint(t) {
  const { m, brush, mirror } = view, OPP = { ally: 'foe', foe: 'ally' };
  const set = (t, b) => {
    if (b === 'buff') { if (m.ally.includes(t) || m.foe.includes(t)) m.buff = m.buff.includes(t) ? m.buff.filter(x => x !== t) : [...m.buff, t]; return; }
    for (const k of ['ally', 'foe', 'buff', 'block']) m[k] = m[k].filter(x => x !== t);
    if (b) m[b].push(t);
  };
  const b = brush && brush !== 'buff' && m[brush].includes(t) ? '' : brush;
  set(t, b);
  if (mirror && t !== 23) set(46 - t, OPP[b] || b);
  keepMapForm(); drawKeep();
}
const keepMapForm = () => { view.m.name = $('#mapname').value; view.mirror = $('#mirror').checked; };
/* 描き直しても、縦の位置と、絞り込みの列を横に送った位置を保つ */
const drawKeep = () => { const y = sheet.scrollTop, rows = () => [...sheet.querySelectorAll('.sift .chips')], x = rows().map(c => c.scrollLeft); drawSheet(); sheet.scrollTop = y; rows().forEach((c, i) => { if (x[i]) c.scrollLeft = x[i]; }); };

/* 保存する */
function saveSheet() {
  const s = savedOf(db.draft);
  open(L('保存', 'Save'), v => `${homeNote()}${pickSeat(v, v.self && formOf(v.self))}${arenaNote(v, db.draft)}${offMapNote({ ...db.draft, mode: v.mode })}
  <label class="field">${L('名前', 'Name')}<input type="text" id="fname" maxlength="60" placeholder="${esc(nameOf({ ...db.draft, name: '' }))}" value="${esc(v.fname)}"></label>
  <label class="field">${L('メモ', 'Note')}<textarea id="fnote" maxlength="2000">${esc(v.fnote)}</textarea></label>
  ${codeField(v.fcode, v.old)}
  ${v.self ? `<button type="button" class="btn main" data-a="dosave">${L('上書き', 'Overwrite')}</button><button type="button" class="btn" data-a="dosave" data-v="new">${L('別の編成として保存', 'Save as new')}</button>`
    : `<button type="button" class="btn main" data-a="dosave" data-v="new">${L('保存', 'Save')}</button>`}`, { ...startSeat(db.draft, s), self: s?.id || '', fname: db.draft.name, fnote: db.draft.note, fcode: freshCode(db.draft), old: db.draft.code, help: 'save' });
}
/* 通常アリーナに入れると外れるものがあるときの一言 */
const arenaNote = (v, f) => v.mode === 'arena' && offArena(f) ? `<p class="notice">${L('通常アリーナで使えない幻霊とシーズンの残響は外れます。ほかの保存先に移すと戻ります。', 'Phantimals and seasonal artifacts cannot be used in Arena, so they are taken off. Move the team elsewhere to get them back.')}</p>` : '';
function doSave(asNew) {
  const d = db.draft;
  if (!Object.keys(d.ally).length && !Object.keys(d.foe).length) return toast(L('英雄を1体以上置いてから保存してください', 'Place at least one hero first'));
  const old = savedOf(d), before = JSON.stringify([db.saved, d]), code = codeIn($('#fcode').value);
  if (!code && $('#fcode').value.trim()) return badCode();
  d.name = $('#fname').value.trim(); d.note = $('#fnote').value.trim(); d.code = code; d.codeOf = code && sig(d);
  Object.assign(d, seat(view, asNew ? null : old)); fitMode(d);
  if (asNew || !old) { const f = { ...core(d), id: uid(), battles: [], updatedAt: Date.now() }; db.saved.push(f); d.id = f.id; }
  else Object.assign(old, core(d), { updatedAt: Date.now() });
  if (!store()) { [db.saved, db.draft] = JSON.parse(before); return; }
  navigator.storage?.persist?.().catch(() => {});
  sel = null; listMode = d.mode;
  close(); render();
  toast(L(`${place4(d)}に保存しました`, `Saved to ${place4(d)}`));
}

/* 保存した編成の画面 */
const formOf = id => db.saved.find(f => f.id === id);
const openForm = id => open(titleOf(formOf(id)), v => { const f = formOf(v.id); return `
  <div>${sideCap(f.turn, 'turnform', f.id)}${boardSVG(f)}</div>${offMapNote(f)}
  ${f.note ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(f.note)}</p>` : ''}
  ${codeBox(f)}
  <div class="two"><button type="button" class="btn main" data-a="edit">${svg('board', 18)}${L('マップで開く', 'Open')}</button><button type="button" class="btn" data-a="linkform" data-v="${f.id}">${svg('link', 18)}${L('リンクで送る', 'Send link')}</button>
  <button type="button" class="btn" data-a="export" data-v="${f.id}">${svg('share', 18)}${L('書き出し', 'Export')}</button><button type="button" class="btn small" data-a="move" aria-label="${place4(f)} ${L('保存先を変更', 'change where it is kept')}">${svg('swap', 18)}${place4(f)}</button></div>
  <button type="button" class="btn danger" data-a="delform">${svg('trash', 18)}${L('削除', 'Delete')}</button>`; }, { id, help: 'form' }, 'full');

/* 書き出し */
async function exportSheet(id) {
  const f = id ? formOf(id) : db.draft;
  if (!Object.keys(f.ally).length && !Object.keys(f.foe).length) return toast(L('英雄を置くと書き出せます', 'Place a hero first'));
  open(L('書き出し', 'Export'), v => `${v.url ? `<img class="shot" src="${v.url}" alt="${esc(titleOf(f))}">` : `<p class="muted">${v.fail ? L('画像を作れませんでした。文字は使えます。', 'The image failed. The text still works.') : L('画像を作っています。', 'Making the image')}</p>`}
    ${v.url ? `<div class="two"><button type="button" class="btn main" data-a="shareimg">${svg('share', 18)}${L('画像', 'Image')}</button><button type="button" class="btn" data-a="copytext">${svg('text', 18)}${L('文字', 'Text')}</button></div>` : `<button type="button" class="btn" data-a="copytext">${svg('text', 18)}${L('文字', 'Text')}</button>`}
    <button type="button" class="btn" data-a="linkform" data-v="${v.from}">${svg('link', 18)}${L('リンクで送る', 'Send as a link')}</button>
    <label class="field"><textarea readonly aria-label="${L('文字の編成', 'Team as text')}" id="ftext" rows="9">${esc(toText(f))}</textarea></label>`, { f, from: id || '', help: 'share' });
  const mine = view;
  try {
    const blob = await exportPNG(f);
    if (view !== mine) return;
    mine.file = new File([blob], titleOf(f).replace(/[\\/:*?"<>|\s]+/g, '_') + '.png', { type: 'image/png' });
    mine.url = URL.createObjectURL(blob); mine.can = !!navigator.canShare?.({ files: [mine.file] });
  } catch { mine.fail = true; }
  if (view === mine) drawKeep();
}
async function give(file) {
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  return true;
}
async function copyText() {
  const el = $('#ftext');
  try { await navigator.clipboard.writeText(el.value); } catch { el.focus(); el.select(); document.execCommand('copy'); }
  toast(L('文字をコピーしました', 'Copied'));
}

/* その他 */
const moreSheet = () => open(L('その他', 'More'), () => `<nav class="menu">${[['counter', '', 'sword', L('この敵への対策編成', 'Build against these enemies')], ['textsheet', '', 'text', L('テキストから配置', 'Place from text')], ['fresh', '', 'fresh', L('新規編成', 'New team')], ['clear', 'foe', 'close', L('敵をクリア', 'Clear enemies')], ['clear', 'all', 'trash', L('すべてクリア', 'Clear all')]].map(([a, v, i, t]) => `<button type="button" data-a="${a}" data-v="${v}">${svg(i, 26)}<b>${t}</b></button>`).join('')}</nav>
  <p class="muted small">▶ ${L('幻霊の印が付く見込みの英雄。ゲームの表示を優先してください。', 'The hero a phantimal is likely to mark. Trust the game if it differs.')}</p>`);
const textSheet = () => open(L('テキストから配置', 'Place from text'), () => `
  <textarea id="intext" rows="9" aria-label="${L('番号と名前', 'Numbers and names')}" placeholder="${L('アリーナI&#10;Healwind&#10;2 エリア&#10;3 ジョリーン&#10;4 ライラ', 'Arena I&#10;Healwind&#10;2 Elijah&#10;3 Marene&#10;4 Lailah')}"></textarea>
  <button type="button" class="btn main" data-a="dotext">${L('配置', 'Place')}</button>`, { help: 'text' });
function doText() {
  const r = fromText($('#intext').value, db.draft);
  if (!r.n) return toast(L('番号と英雄の名前が見つかりませんでした', 'No numbers and names found'));
  sel = null; r.f.mode = plain(db.draft) ? 'arena' : ''; fitMode(r.f);
  change(d => Object.assign(d, r.f));
  close();
  toast(L(`${r.n}マスに並べました`, `${r.n} tiles placed`) + (r.skipped.length ? ` ${L('置けなかったもの', 'Skipped')} ${[...new Set(r.skipped)].slice(0, 4).join(L('、', ', '))}` : ''), true);
}

/* バックアップ */
const backupSheet = () => open(L('バックアップ', 'Backup'), () => `
  <div class="stats">${[['mark', db.saved.length, L('編成', 'Teams')], ['person', Object.keys(db.roster).length, L('英雄', 'Heroes')], ['peak', db.clears.length, L('ステージ', 'Stages')]].map(([i, n, t]) => `<div>${svg(i, 26)}<b class="num">${n}</b><small>${t}</small></div>`).join('')}</div>
  <p class="small">${L('データはこの端末の中だけにあります。機種変更の前に書き出してください。', 'Your data lives only on this device. Export it before you change phones.')}${db.backupAt ? `<br><span class="muted">${L('前回', 'Last')} ${new Date(db.backupAt).toLocaleDateString(L('ja-JP', 'en-US'))}</span>` : ''}</p>
  <div class="two"><button type="button" class="btn main" data-a="dobackup"${db.saved.length || db.maps.length || Object.keys(db.roster).length || Object.keys(faces).length || nVotes(db.votes) || db.clears.length ? '' : ' disabled'}>${svg('share', 18)}${L('書き出し', 'Export')}</button><button type="button" class="btn" data-a="restore">${svg('box', 18)}${L('読み込む', 'Import')}</button></div>
  <input type="file" id="file" hidden>
  <p class="muted small">${L('読み込んでも、今ある編成は消えません。', 'Importing keeps the teams you already have.')}${db.groups.length || db.clears.some(c => c.hub) ? `<br>${L('ファイルには、グループの招待と、見せている記録を変える鍵も入ります。人には渡さないでください。', 'The file also holds your group invitations and the key to change what you share. Do not give it to others.')}` : ''}</p>${before() ? `<button type="button" class="btn" data-a="swapback">${svg('undo', 18)}${L('更新前の内容に戻す', 'Go back to before the update')}</button>` : ''}`, { help: 'backup' });
async function doBackup() {
  const file = new File([JSON.stringify({ app: 'afk-board', version: 1, by: VERSION, savedAt: new Date().toISOString(), saved: db.saved, maps: db.maps, roster: db.roster, rosterAt: db.rosterAt, rosterV: 3, kept: db.kept, votes: db.votes, clears: db.clears, groups: db.groups, me: db.me, ...(db.groups.length || db.clears.some(c => c.hub) ? { hubId: myId() } : {}), faces }, null, 1)], `${'AFK-Tactica'}_${today()}.json`, { type: 'application/json' });
  if (await give(file)) { db.backupAt = Date.now(); store(); if (view) drawSheet(); toast(L('書き出しました', 'Exported')); }
}
async function restore(file) {
  let text;
  try { text = await file.text(); } catch { return toast(L('ファイルを開けませんでした。もう一度選んでください', 'Could not open the file. Please choose it again')); }
  restoreText(text);
}
/* 自分で選んだファイルなので、新しさでは決めない。端末と違う育成があるときだけ、どちらを残すか聞く */
let waiting = null;
function restoreText(text) {
  let raw;
  try { raw = JSON.parse(text.replace(/^\uFEFF/, '').trim()); if (raw.app !== 'afk-board') throw 0; } catch { return toast(L('AFK Tacticaのファイルではないようです', 'This is not an AFK Tactica file')); }
  /* 英雄メモのファイル。ほかの内容には触らない */
  if (raw.notes) { const n = keepNotes(raw.notes); if (n > 0) { hv.src = ''; close(); toast(L(`${n}体のメモを読み込みました`, `Notes for ${n} heroes imported`)); } else if (!n) toast(L('メモが入っていませんでした', 'The file has no notes')); return; }
  raw = carry(raw);
  const grown = cleanRoster(raw.roster, raw.rosterV), differ = Object.keys(grown).filter(h => db.roster[h] && !sameGrow(blend(h, grown[h]), db.roster[h]));
  if (!differ.length) return bringIn(raw, grown);
  waiting = { raw, grown };
  open(L('育成の読み込み', 'Import heroes'), () => `
    <p>${L(`ファイルに${Object.keys(grown).length}体の育成があります。うち${differ.length}体は、今の入力と違います。`, `The file has ${Object.keys(grown).length} heroes. ${differ.length} of them differ from what you entered.`)}</p>
    <div class="faces">${differ.slice(0, 12).map(h => tagged(h, blend(h, grown[h]))).join('')}</div>${differ.length > 12 ? `<p class="muted small">${L(`ほか${differ.length - 12}体`, `and ${differ.length - 12} more`)}</p>` : ''}
    <button type="button" class="btn main" data-a="bringin" data-v="file">${L('ファイルの内容に替える', 'Use the file')}</button>
    <button type="button" class="btn" data-a="bringin" data-v="mine">${L('今の入力を残し、ない英雄だけ足す', 'Keep mine, add the missing')}</button>
    <p class="muted small">${L('ファイルにない英雄は、どちらでもそのまま残ります。', 'Heroes not in the file stay either way.')}</p>`);
}
/* ファイルで空いているアクセサリと武器は、今の入力を残す */
const blend = (h, r) => { const o = db.roster[h]; return o ? { ...r, e: r.e ?? (r.k >= -2 ? o.e : null), c: r.c ?? (r.k === NONE ? null : o.c) } : r; };
const sameGrow = (a, b) => ['k', 'e', 'c'].every(x => (a[x] ?? null) === (b[x] ?? null));
function bringIn(raw, grown, mine) {
  const keep = JSON.stringify([db.saved, db.maps, db.roster, db.rosterAt, db.kept, db.votes, db.clears, db.groups, db.me]), c = clean(raw), got = Object.keys(grown);
  const put = Object.fromEntries(got.filter(h => !db.roster[h] || (!mine && !sameGrow(blend(h, grown[h]), db.roster[h]))).map(h => [h, blend(h, grown[h])])), nPut = Object.keys(put).length;
  const rest = leftover(raw, grown, c.saved), held = new Set(rest.saved.map(f => f.id));
  db.kept = { roster: mine ? { ...rest.roster, ...db.kept.roster } : { ...db.kept.roster, ...rest.roster }, saved: [...db.kept.saved.filter(f => !held.has(f.id)), ...rest.saved] };
  let add = 0, upd = 0;
  for (const m of c.maps) { const i = db.maps.findIndex(x => x.id === m.id); if (i < 0) db.maps.push(m); }
  for (const f of c.saved) {
    const i = db.saved.findIndex(x => x.id === f.id);
    if (i < 0) { db.saved.push(f); add++; continue; }
    const old = db.saved[i], newer = f.updatedAt > old.updatedAt ? f : old, ids = new Set(newer.battles.map(b => b.id)), other = newer === f ? old : f;
    const extra = other.battles.filter(b => !ids.has(b.id));
    if (newer === f || extra.length) upd++;
    const at = newer.mode ? newer : other;   // 前の版のファイルには分け方がない
    db.saved[i] = { ...newer, mode: at.mode, set: at.set, no: at.no, setName: at.setName, name: newer.mode ? newer.name : other.mode ? other.name : newer.name, battles: [...newer.battles, ...extra] };
  }
  tidy(db.saved);
  /* 投票は、まだ付けていないところだけを足す。突破の記録は、ないものを足す */
  const own = takeId(raw.hubId), votes = cleanVotes(raw.votes), clears = cleanClears(raw.clears).filter(x => !db.clears.some(y => y.id === x.id)).map(x => ({ ...x, ...(own ? {} : { hub: '', to: undefined, sum: undefined, bare: undefined }), video: null })), nWas = nVotes(db.votes);
  for (const h in votes) db.votes[h] = { ...votes[h], ...db.votes[h] };
  db.clears = [...db.clears, ...clears]; db.groups = cleanGroups([...db.groups, ...cleanGroups(raw.groups)]); db.me ||= cleanBy(raw.me); const nNew = nVotes(db.votes) - nWas;
  const pics = cleanFaces(raw.faces), nPics = Object.keys(pics).length;
  if (nPut) { Object.assign(db.roster, put); db.rosterAt = Date.now(); result = null; }
  if (!store()) { [db.saved, db.maps, db.roster, db.rosterAt, db.kept, db.votes, db.clears, db.groups, db.me] = JSON.parse(keep); return; }
  const gotPics = nPics && keepFaces({ ...faces, ...pics });
  render(); if (view) drawSheet();
  const done = [
    nPut && (mine ? L(`${nPut}体の育成を足しました`, `${nPut} heroes added`) : L(`${got.length}体の育成を読み込みました`, `${got.length} heroes imported`)),
    (add || upd) && L(`編成を${add}件追加、${upd}件更新しました`, `${add} teams added, ${upd} updated`),
    clears.length && L(`ステージの記録を${clears.length}件足しました`, `${clears.length} stage clears added`), nNew > 0 && L(`ティアを${nNew}件足しました`, `${nNew} ratings added`),
    gotPics && L(`${nPics}体の顔を読み込みました`, `${nPics} faces imported`),
  ].filter(Boolean);
  toast(done.length ? done.join(L('。', '. ')) : got.length || c.saved.length || nPics || Object.keys(votes).length || raw.clears?.length ? L('ファイルの内容は、もう全部入っています', 'Everything in the file is already here') : L('ファイルに育成も編成も入っていませんでした', 'The file has no heroes or teams'));
}

/* ---------- 押したとき ---------- */
function tapTile(v) {
  if (view?.brush !== undefined) return paint(+v);
  if (v === 'A1' || v === 'A2') return pickArt(v === 'A1' ? 'ally' : 'foe');
  const t = +v, d = db.draft, side = kindOf(mapOf(d.map), t);
  if (side !== 'ally' && side !== 'foe') { sel = null; return render(); }
  if (sel && sel.side === side && sel.t !== t) {
    const from = sel.t; sel = null;
    return change(d => { const a = d[side][from], b = d[side][t]; d[side][t] = a; if (b) d[side][from] = b; else delete d[side][from]; });
  }
  if (sel && sel.t === t) { sel = null; return render(); }
  if (d[side][t]) { sel = { side, t }; return render(); }
  sel = null;
  pickHero(side, t);
}
const act = {
  ...autoAct, ...setAct, ...faceAct, ...linkAct, ...hubAct, ...heroAct, ...termAct, ...stageAct, ...groupAct,
  tab: v => show(v), back: () => show(from, fromY),
  close, maps: pickMap, setmap: v => { if (tab !== 'auto') return setMap(v); if (db.auto.mode === 'other' || db.auto.mode === 'hall') db.auto.maps[mapSlot] = v; else db.auto[db.auto.mode === 'arena' ? 'arena' : 'map'] = v; result = null; store(); close(); }, art: pickArt,
  setart: v => { const k = view.side === 'ally' ? 'art' : 'foeArt'; change(d => { d[k] = v; }); close(); },
  undo: () => { const s = undo.pop(); if (!s) return; db.draft = JSON.parse(s); if (db.draft.id && !savedOf(db.draft)) db.draft.id = null; sel = null; store(); $('#toast').classList.remove('on'); render(); },
  replace: () => pickHero(sel.side, sel.t),
  remove: () => { const s = sel; sel = null; change(d => { delete d[s.side][s.t]; }); },
  put,
  save: () => saveSheet(),
  dosave: v => doSave(v === 'new'),
  open: v => openForm(v),
  edit: () => { const f = formOf(view.id); sel = null; change(d => Object.assign(d, core(f))); show('board'); close(); toast(L('マップに開きました', 'Opened on the board'), true); },
  /* 反転。見せ方だけなので、保存した日時も「未保存」の印も変えない。「1つ戻す」で向きまで戻らないよう、控えの向きもそろえる */
  turnboard: () => { const d = db.draft, s = savedOf(d); d.turn = !d.turn; if (s) s.turn = d.turn; undo = undo.map(x => JSON.stringify({ ...JSON.parse(x), turn: d.turn })); store(); render(); },
  turnform: id => { const f = formOf(id); f.turn = !f.turn; if (db.draft.id === id) db.draft.turn = f.turn; store(); drawKeep(); },
  delform: () => { const f = formOf(view.id); if (!confirm(L(`「${titleOf(f)}」を削除しますか？元に戻せません。`, `Delete "${titleOf(f)}"? This cannot be undone.`))) return; db.saved = db.saved.filter(x => x !== f); if (db.draft.id === f.id) db.draft.id = null; store(); close(); toast(L('削除しました', 'Deleted')); },
  export: v => exportSheet(v), shareimg: () => give(view.file), copytext: copyText,
  more: moreSheet, textsheet: textSheet, dotext: doText,
  fresh: () => { sel = null; change(d => Object.assign(d, newDraft(d.map))); close(); toast(L('新しい編成です', 'New team'), true); },
  clear: v => { sel = null; change(d => { d.foe = {}; d.foeArt = ''; if (v === 'all') { d.ally = {}; d.art = ''; } }); close(); toast(L('クリアしました', 'Cleared'), true); },
  backup: backupSheet, dobackup: doBackup, restore: () => $('#file').click(), bringin: v => { const w = waiting; waiting = null; if (!w) return; backupSheet(); bringIn(w.raw, w.grown, v === 'mine'); }, swapback: swapBefore, reload: () => location.reload(),
  newmap: () => editMap({ id: 'my-' + uid(), name: '', ally: [], foe: [] }),
  editmap: () => editMap(mapOf(db.draft.map)),
  brush: v => { keepMapForm(); view.brush = v; drawKeep(); },
  savemap: () => {
    keepMapForm();
    const m = cleanMap({ ...view.m, name: view.m.name.trim() });
    if (!m.ally.length) return toast(L('味方のマスを1つ以上作ってください', 'Add at least one ally tile'));
    const i = db.maps.findIndex(x => x.id === m.id);
    if (i < 0) db.maps.push(m); else db.maps[i] = m;
    if (db.draft.map === m.id) db.draft.map = 'arena-1';
    setMap(m.id);
  },
  delmap: () => {
    const id = view.m.id, n = db.saved.filter(f => f.map === id).length;
    if (n) return toast(L(`${n}件の編成で使っています。先に編成を削除してください`, `${n} teams use this map. Delete them first`));
    if (!confirm(L('このマップを削除しますか？', 'Delete this map?'))) return;
    undo = undo.filter(s => JSON.parse(s).map !== id);
    db.draft = newDraft('arena-1'); db.maps = db.maps.filter(m => m.id !== id); store(); close();
  },
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-t]');
  if (t) return tapTile(t.dataset.t);
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) act[b.dataset.a]?.(b.dataset.v ?? '');
});
document.addEventListener('keydown', e => { const t = e.target.closest?.('[data-t]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tapTile(t.dataset.t); } });
document.addEventListener('input', e => { if (e.target.id === 'q') { view.q = e.target.value; $('#hits').innerHTML = view.foe ? foeHits(view) : pickHits(view); } });
document.addEventListener('change', e => { if (e.target.id === 'file' && e.target.files[0]) restore(e.target.files[0]).finally(() => { e.target.value = ''; }); });

$('#tabs').innerHTML = [['auto', 'hex', L('編成作成', 'Build')], ['list', 'mark', L('保存編成', 'Saved')], ['stage', 'peak', L('ステージ', 'Stages')], ['heroes', 'person', L('英雄情報', 'Heroes')]].map(([v, i, t]) => `<button type="button" data-a="tab" data-v="${v}">${svg(i, 24)}<span>${t}</span></button>`).join('');
load(); loadFaces(); loadNotes(); loadCrowd(); setTimeout(endPublic, 1500);
$('#newer').innerHTML = `${svg('fresh', 20)}<span>${L('新しい版があります。タップで更新', 'New version. Tap to update')}</span>`;
takeLink();
render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
