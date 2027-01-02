/* 編成をリンクで送る、受け取る。ゲームの編成コードのメモ欄もここにある。
   リンクの中身は # より後ろに入れる。ブラウザはそこをサーバーに送らないので、見られるのはリンクを受け取った人だけ。
   入れるのは、マップ、並び、残響、編成の名前、ゲームのコードだけ。育成とメモは入れない。
   並びは [マスの1文字、英雄の番号] で詰める。番号は ids.js の順で、そこは後ろに足すだけなので、前に送ったリンクも読める。 */
'use strict';
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', LINKV = 1;
const guests = [];   // 送られてきた編成が使う、この端末にないマップ
const sumOf = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return ABC[h % 62] + ABC[Math.floor(h / 62) % 62]; };
const b64 = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/* ---------- 詰める ---------- */
function packTeams(forms) {
  let out = '';
  const num = v => { do { const d = v & 31; v >>= 5; out += ABC[d | (v ? 32 : 0)]; } while (v); };
  const text = s => { const u = new TextEncoder().encode(s); num(u.length); out += b64(u); };
  const ref = (kind, v) => { const i = v ? IDS[kind].indexOf(v) : -2; if (i === -1) { num(1); text(v); } else num(i + 2); };
  const tiles = l => { num(l.length); for (const t of l) out += ABC[t]; };
  num(LINKV); num(forms.length);
  for (const f of forms) {
    const m = mapOf(f.map), own = !MAPS.includes(m), foe = Object.keys(f.foe).length || f.foeArt;
    out += ABC[(foe ? 1 : 0) | (f.name ? 2 : 0) | (freshCode(f) ? 4 : 0) | (own ? 8 : 0)];
    ref('mode', f.mode); num(f.no || 0);
    if (own) { text(m.name); for (const k of ['ally', 'foe', 'buff', 'block']) tiles(m[k] || []); } else ref('map', m.id);
    for (const [side, art] of foe ? [['ally', 'art'], ['foe', 'foeArt']] : [['ally', 'art']]) {
      const list = slots(m, side).filter(t => f[side][t]);
      ref('art', f[art]); num(list.length); for (const t of list) { out += ABC[t]; ref('hero', f[side][t]); }
    }
    if (f.name) text(f.name);
    out += freshCode(f);
  }
  return out + sumOf(out);
}
const linkOf = forms => location.href.split(/[?#]/)[0] + '#t=' + packTeams(forms);

/* ---------- 開く。壊れていれば { bad }、リンクでなければ null ---------- */
function openPack(src) {
  const m = String(src).match(/#t=([\w-]*)/); if (!m) return null;
  const s = m[1], body = s.slice(0, -2);
  if (s.length < 8 || s.length > 4000 || sumOf(body) !== s.slice(-2)) return { bad: 'broken' };
  let at = 0;
  const chr = () => { const i = ABC.indexOf(body[at++] || '?'); if (i < 0) throw 0; return i; };
  const num = () => { let v = 0, n = 0, d; do { d = chr(); v |= (d & 31) << n; n += 5; } while (d & 32 && n < 20); return v; };
  const text = () => { const n = num(), l = Math.ceil(n * 4 / 3); if (n > 300 || at + l > body.length) throw 0; const t = atob(body.slice(at, at += l).replace(/-/g, '+').replace(/_/g, '/')); return new TextDecoder().decode(Uint8Array.from(t, c => c.charCodeAt(0))); };
  /* 番号が一覧より大きければ、送った人のアプリが新しい */
  const ref = kind => { const i = num(); return i === 0 ? '' : i === 1 ? text() : IDS[kind][i - 2] ?? null; };
  const tiles = () => Array.from({ length: Math.min(num(), 45) }, chr);
  try {
    if (num() > LINKV) return { bad: 'newer' };
    const teams = [], maps = [], odd = new Set(), n = num();
    if (n < 1 || n > 5) return { bad: 'broken' };
    for (let i = 0; i < n; i++) {
      const flag = chr(), f = { mode: ref('mode') || 'other', no: num() }, id = 'my-' + uid();
      let map;
      if (flag & 8) { const name = text(), [ally, foe, buff, block] = [tiles(), tiles(), tiles(), tiles()]; map = cleanMap({ id, name, ally, foe, buff, block }); } else f.map = nowName('map', ref('map'));
      for (const [side, art] of flag & 1 ? [['ally', 'art'], ['foe', 'foeArt']] : [['ally', 'art']]) {
        f[art] = ref('art') || ''; f[side] = {};
        for (let k = Math.min(num(), 45), seen = new Set(); k > 0; k--) {
          const t = chr(), was = ref('hero'), h = was === null ? `c:${L('新しい英雄', 'New hero')}${seen.size ? ' ' + (seen.size + 1) : ''}` : nowHero(was);
          if (!h || seen.has(h)) continue;
          if (was === null || (!has(PIECE, h) && !h.startsWith('c:'))) odd.add('hero');
          seen.add(h); f[side][t] = h;
        }
      }
      if (flag & 2) f.name = text();
      if (flag & 4) f.code = body.slice(at, at += 8);
      /* この版にないマップは、置いてあるマスだけの形で見せる */
      if (!map && !MAPS.some(x => x.id === f.map)) { odd.add('map'); map = cleanMap({ id, name: L('新しいマップ', 'New map'), ally: Object.keys(f.ally).map(Number), foe: Object.keys(f.foe || {}).map(Number) }); }
      if (map) { maps.push(map); f.map = map.id; }
      const c = cleanForm(formNow(f), maps), shape = map || MAPS.find(x => x.id === f.map);
      if (!c || !shape) return { bad: 'broken' };
      for (const side of ['ally', 'foe']) for (const t of Object.keys(c[side])) if (kindOf(shape, +t) !== side) { delete c[side][t]; odd.add('tile'); }
      c.codeOf = c.code && sig(c);
      teams.push(c);
    }
    if (at !== body.length || !teams.some(f => Object.keys(f.ally).length + Object.keys(f.foe).length)) return { bad: 'broken' };
    const seats = new Set(teams.map(f => f.no)); if (seats.size < teams.length) teams.forEach((f, i) => { f.no = i; });
    guests.push(...maps);
    return { teams, maps, odd: [...odd] };
  } catch { return { bad: 'broken' }; }
}

/* ---------- 送る ---------- */
const filled = f => Object.keys(f.ally).length + Object.keys(f.foe).length > 0;
function linkSheet(forms) {
  forms = forms.filter(filled); if (!forms.length) return toast(L('英雄を置くと送れます', 'Place a hero first'));
  const url = linkOf(forms), mode = MODES[forms[0].mode]?.[0];
  open(L('リンクで送る', 'Send as a link'), () => `
    <div class="lk">${forms.map(f => `<div><span class="thumb">${boardSVG(f, { mini: true })}${f.set ? `<b class="no num">${f.no + 1}</b>` : ''}</span><small>${esc(f.name || mapOf(f.map).name)}</small></div>`).join('')}</div>
    <div class="two">${navigator.share ? `<button type="button" class="btn main" data-a="sendlink">${svg('share', 18)}${L('送る', 'Send')}</button>` : ''}<button type="button" class="btn${navigator.share ? '' : ' main wide'}" data-a="copylink">${svg('copy', 18)}${L('コピー', 'Copy')}</button></div>
    <ul class="in"><li class="yes">${svg('check', 18)}${L('マップ、並び、残響、名前、コード', 'Map, layout, artifact, name, code')}</li><li>${svg('close', 18)}${L('育成とメモは入りません', 'Your levels and notes are not included')}</li></ul>`,
  { url, say: ['AFK Tactica', mode, forms.length > 1 ? L(`${forms.length}編成`, `${forms.length} teams`) : forms[0].name].filter(Boolean).join(' '), help: 'link' });
}
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); } catch {
    const el = document.createElement('textarea'); el.value = text; el.style.cssText = 'position:fixed;opacity:0'; (sheet.open ? sheet : document.body).append(el); el.select(); document.execCommand('copy'); el.remove();
  }
  toast(msg);
}

/* ---------- 受け取る ---------- */
let shared = null;   // 今見ている、送られてきた編成
const dropHash = () => { if (location.hash) history.replaceState(history.state, '', location.href.split('#')[0]); };
function takeLink() {
  const r = openInvite(location.hash) || openStage(location.hash) || openPack(location.hash); if (!r) return false;
  shared = r; tab = 'shared'; return true;
}
const codeChip = (f, id) => f.code ? `<button type="button" class="code" data-a="copycode" data-v="${id}" aria-label="${L('ゲームのコード', 'Game code')} ${f.code} ${L('をコピー', 'copy')}"><small>${L('ゲームのコード', 'Game code')}</small><b class="num">${f.code}</b>${svg('copy', 18)}</button>` : '';
function sharedPage() {
  if (shared.stage) return stageShared();
  if (shared.group) return groupShared();
  const v = shared, head = headBar(L('届いた編成', 'Shared'), 'link');
  if (v.bad) return `${head}<div class="stack"><div class="empty"><i class="medal big none">${svg('link', 34)}</i><p>${v.bad === 'newer' ? L('新しい版のリンクです。ページを読み込み直してください。', 'This link is from a newer version. Please reload the page.') : L('リンクが途中で切れているようです。もう一度送ってもらってください。', 'The link seems to be cut off. Please ask for it again.')}</p>${v.bad === 'newer' ? `<button type="button" class="btn main" data-a="reload">${L('読み込み直す', 'Reload')}</button>` : ''}<button type="button" class="btn${v.bad === 'newer' ? ' text' : ' main'}" data-a="tab" data-v="auto">${L('アプリを開く', 'Open the app')}</button></div></div>`;
  const many = v.teams.length > 1, mode = v.teams[0].mode;
  return `${head}<div class="stack"><div class="row got">${cluster(sizeOf(mode))}<b class="grow">${MODES[mode][0]}${many ? ` <span class="num">${L(`${v.teams.length}編成`, `${v.teams.length} teams`)}</span>` : ''}</b></div>
    ${v.odd.includes('hero') || v.odd.includes('map') ? `<p class="notice">${L('この版にない英雄かマップが入っています。読み込み直すと出ることがあります。', 'It has a hero or map this version does not know. Reloading may help.')}</p>` : ''}
    ${v.teams.map((f, i) => { const m = mapOf(f.map), foe = Object.keys(f.foe).length || f.foeArt, cut = foe ? 0 : Math.max(0, Math.min(...m.ally.map(x => POS[x].r)) * 78 - 4); return `<section class="team">
      <div class="row">${many || seated(f.mode) ? `<b class="seat num">${f.no + 1}</b>` : ''}<div class="grow"><h2>${esc(f.name || m.name)}</h2>${f.name ? `<small class="muted">${esc(m.name)}</small>` : ''}</div>${f.art ? `<b class="art">${artTag(f.art)}</b>` : ''}</div>
      ${sideCap(f.turn, 'turnshared', i)}${boardSVG(f, { top: cut, noArt: !foe })}${codeChip(f, '#' + i)}</section>`; }).join('')}
    ${owned() ? '' : firstNote()}${installed ? '' : `<p class="small muted">${L('ホーム画面のアプリに残すときは、リンクをコピーして、アプリの「保存編成」にある「リンクを開く」に貼ってください。', 'To keep it in the home screen app, copy the link, then use "Open a link" under Saved teams in the app.')}</p>`}</div>
    <div class="dock pair"><button type="button" class="btn" data-a="tab" data-v="auto">${L('閉じる', 'Close')}</button><button type="button" class="btn main" data-a="keepshared">${svg('mark', 18)}${L('自分の保存に入れる', 'Save to mine')}</button></div>`;
}
/* 押したときだけ、自分の保存に足す。前からある編成には触らない */
function keepShared() {
  const { teams, maps } = shared, now = Date.now(), was = JSON.stringify([db.saved, db.maps]);
  const alike = f => db.saved.find(s => s.mode === f.mode && ['ally', 'foe'].every(k => JSON.stringify(s[k]) === JSON.stringify(f[k])) && s.art === f.art && s.foeArt === f.foeArt && s.code === f.code && s.name === f.name && (s.map === f.map || shapeOf(mapOf(s.map)) === shapeOf(mapOf(f.map))));
  const twin = teams.map(alike);
  if (twin.every(Boolean) && new Set(twin.map(f => f.set)).size === 1) { listMode = teams[0].mode; show('list'); return toast(L('もう保存してあります', 'Already saved')); }
  /* 自作のマップは、同じ形が端末にあればそれを使う */
  const use = {};
  for (const m of maps) { const have = db.maps.find(x => x.name === m.name && shapeOf(x) === shapeOf(m)); if (!have) db.maps.push(m); use[m.id] = (have || m).id; }
  const mode = teams[0].mode, set = teams.length > 1 || seated(mode) ? uid() : '';
  let setName = '';
  if (set) { const base = `${md(today())} ${L('届いた編成', 'shared')}`, used = new Set(db.saved.map(f => f.setName)); setName = base; for (let i = 2; used.has(setName); i++) setName = `${base} (${i})`; }
  const to = mode === 'arena' && set ? 'other' : mode;
  teams.forEach((f, i) => db.saved.push(fitMode({ ...core(f), id: uid(), map: use[f.map] || f.map, mode: to, set, no: set ? f.no : 0, setName, battles: [], updatedAt: now - i })));
  if (!store()) { [db.saved, db.maps] = JSON.parse(was); return; }
  navigator.storage?.persist?.().catch(() => {});
  listMode = to; show('list'); toast(L('保存しました', 'Saved'));
}
const shapeOf = m => JSON.stringify([m.ally, foeTiles(m), m.buff || [], m.block || []].map(l => [...l].sort((a, b) => a - b)));
const pasteLink = () => open(L('リンクを開く', 'Open a link'), () => `
  <textarea id="inlink" rows="4" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="${L('送られてきたリンク', 'The link you received')}" placeholder="${L('送られてきたリンクを貼る', 'Paste the link you received')}"></textarea>
  <button type="button" class="btn main" data-a="readlink">${L('開く', 'Open')}</button>`, { help: 'link' });

/* ---------- ゲームのコード。ゲームが出す8文字を、保存した編成に貼っておく ---------- */
const GAMECODE = /^[A-Za-z0-9]{8}$/;
/* コードだけでも、前後に文があっても拾う */
const codeIn = s => { const t = String(s ?? '').normalize('NFKC').trim(); return GAMECODE.test(t) ? t : t.match(/(?:^|[^A-Za-z0-9])((?=[A-Z0-9]*\d)[A-Z0-9]{8})(?![A-Za-z0-9])/)?.[1] || ''; };
/* コードは並びごとに決まるので、並びを変えたら前のコードは使わない */
const sig = f => Object.entries(f.ally).map(([t, h]) => `${t}${h}`).sort().join() + '/' + f.art;
const freshCode = f => f.code && f.codeOf === sig(f) ? f.code : '';
const codeField = (v, old) => `<label class="field">${L('ゲームのコード', 'Game code')}<input type="text" id="fcode" autocapitalize="characters" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="${L('ゲームで作ったコードを貼る', 'Paste the code made in the game')}" value="${esc(v)}"></label>${old && !v ? `<p class="small muted">${L(`並びが変わったので、前のコード ${old} は外します。`, `The layout changed, so the old code ${old} is removed.`)}</p>` : ''}`;
const codeBox = f => f.code && !view.codeEdit ? `<div class="codes">${codeChip(f, f.id)}<button type="button" class="btn icon" data-a="codeedit" aria-label="${L('コードを変える', 'Change the code')}">${svg('swap', 18)}</button></div>`
  : `${codeField(f.code)}${f.code ? `<button type="button" class="btn danger" data-a="codeoff">${L('コードを消す', 'Remove the code')}</button>` : ''}`;
function setCode(f, code) {
  if (f.code === code) { view.codeEdit = false; return drawKeep(); }
  const was = [f.code, f.codeOf, f.updatedAt];
  Object.assign(f, { code, codeOf: code && sig(f), updatedAt: Date.now() });
  if (db.draft.id === f.id) Object.assign(db.draft, { code, codeOf: f.codeOf });
  if (!store()) { [f.code, f.codeOf, f.updatedAt] = was; return; }
  view.codeEdit = false; drawKeep(); toast(code ? L('コードを保存しました', 'Code saved') : L('コードを消しました', 'Code removed'));
}
const badCode = () => toast(L('コードは英数字8文字です', 'A code is 8 letters and numbers'));
document.addEventListener('input', e => { if (e.target.id === 'fcode' && view?.id && codeIn(e.target.value)) setCode(formOf(view.id), codeIn(e.target.value)); });
document.addEventListener('change', e => { if (e.target.id === 'fcode' && view?.id && e.target.value.trim() && !codeIn(e.target.value)) badCode(); });

const linkAct = {
  sendlink: async () => { const v = view; try { await navigator.share({ title: v.say, text: v.say, url: v.url }); } catch (e) { if (e.name !== 'AbortError') copy(v.url, L('リンクをコピーしました', 'Link copied')); } },
  copylink: () => copy(view.url, L('リンクをコピーしました', 'Link copied')),
  linkform: id => linkSheet([id ? formOf(id) : db.draft]),
  linkset: set => linkSheet(db.saved.filter(f => f.set === set).sort(byNo)),
  turnshared: i => { const f = shared.teams[+i]; f.turn = !f.turn; render(); },
  linkplan: () => linkSheet(result.plans[result.show].teams.map((t, i) => formFrom(t, i))),
  keepshared: keepShared, pastelink: pasteLink,
  readlink: () => { const r = openInvite($('#inlink').value) || openStage($('#inlink').value) || openPack($('#inlink').value); if (!r) return toast(L('AFK Tacticaのリンクではないようです', 'This is not an AFK Tactica link')); shared = r; show('shared'); close(); },
  copycode: v => copy((v[0] === '#' ? shared.teams[+v.slice(1)] : formOf(v)).code, L('コードをコピーしました', 'Code copied')),
  codeedit: () => { view.codeEdit = true; drawKeep(); $('#fcode').select(); },
  codeoff: () => setCode(formOf(view.id), ''),
};
/* 開いたままの画面で、別のリンクを開いたとき */
addEventListener('hashchange', () => { if (takeLink()) { close(); render(); scrollTo(0, 0); } });
