/* ステージを突破した編成の記録。難しいステージは、借りた英雄1体を足して6人で挑める。
   自分の記録は端末の中に残し、リンクで送れる。集める場所（hub.js の HUB）があれば、知り合いやみんなにも見せられる（group.js）。
   入れてもらうのは、英雄、配置、動画まで。育成（grow）は前の版で残した分だけが端末に残り、画面にもリンクにも出さない。
   リンクは #s= より後ろに中身を入れるので、サーバーには送られない。 */
'use strict';
/* 今のシーズンは日付で決まる。前のシーズンの記録も、上の切り替えでいつでも見られる */
const seasonNow = () => (SEASONS.filter(s => s.from <= today()).pop() || SEASONS[0]).n;
/* どのフェーズにも、通常と先鋒の両方がある。phase が0の記録は、フェーズを選ぶ前の版で残した通常ステージ */
const STAGES = { n: L('通常', 'Normal'), v: L('先鋒', 'Vanguard') }, PHASES = [1, 2, 3], phaseName = p => L(`フェーズ${p}`, `Phase ${p}`);
const sv = { who: 'me', grp: '', season: 0, kind: '', phase: 0, no: '' };
const seasonOf = () => sv.season || seasonNow();
const seasonList = more => [...new Set([seasonNow(), ...SEASONS.filter(s => s.from <= today()).map(s => s.n), ...more.map(c => c.season)])].sort((a, b) => b - a);
const seasonName = n => L(`シーズン${n}`, `Season ${n}`);
const stageName = c => `${c.phase ? phaseName(c.phase) + L('・', ', ') : ''}${STAGES[c.kind]}`;

/* ---------- 形を確かめる。リンク、ファイル、みんなの記録のどれも、ここを通ってから画面に出る ---------- */
/* リプレイのリンクは https だけ。開く先が分かるように、サイトの名前を一緒に出す */
const urlOf = s => { try { const u = new URL(String(s).trim()); return u.protocol === 'https:' && !u.username && !u.password && u.href.length <= 300 ? u : null; } catch { return null; } };
const heroOk = h => typeof h === 'string' && (h === 'Twins' || (has(PIECE, h) && !isSpirit(h) && !PAIRS[h]));
const cleanGrow = r => r && Number.isInteger(r.k) && r.k >= -4 && r.k <= 4 ? { k: r.k, e: Number.isInteger(r.e) && r.e >= 0 && r.e <= 29 ? r.e : null, c: typeof r.c === 'string' && CMARK[r.c] ? r.c : null } : null;
function cleanClear(c) {
  if (!c || typeof c !== 'object' || !has(STAGES, c.kind)) return null;
  const no = +c.no; if (!Number.isInteger(no) || no < 1 || no > 99999) return null;
  const team = [...new Set((Array.isArray(c.team) ? c.team : []).map(nowHero).filter(heroOk))].slice(0, 5), help = nowHero(c.help); if (!team.length) return null;
  const lent = heroOk(help) && !team.includes(help) ? help : '', grow = {};
  for (const [h, r] of Object.entries(obj(c.grow))) { const x = cleanGrow(r), n = nowHero(h); if (x && (team.includes(n) || n === lent)) grow[n] = x; }
  /* 知り合いから届いた記録では、必殺のタイミングがメモの頭に入っている */
  const all = str(c.note, 400), pack = all.match(ULTNOTE)?.[1] || '', note = all.replace(ULTNOTE, '');
  return { id: okId(c.id) ? c.id : uid(), at: +c.at || Date.now(), season: Number.isInteger(c.season) && c.season > 0 && c.season < 999 ? c.season : seasonNow(), kind: c.kind, phase: PHASES.includes(+c.phase) ? +c.phase : 0, no, team, help: lent, art: ARTIFACTS.includes(nowName('art', c.art)) ? nowName('art', c.art) : '', grow, url: urlOf(c.url)?.href || '', pos: cleanAt(c.pos, placed({ team, help: lent })), foes: cleanTiles(c.foes), wed: cleanTiles(c.wed), note: str(note, 200), ults: cleanUlts(c.ults || openUlts(pack, ultTeam({ team, help: lent })), ultTeam({ team, help: lent })), man: cleanMan(c.man || openMan(pack, ultTeam({ team, help: lent })), ultTeam({ team, help: lent })), video: c.video && +c.video.s > 0 ? { s: +c.video.s, d: +c.video.d || 0, ...(c.video.b > 0 && { a: +c.video.a || 0, b: +c.video.b }) } : null, ...(c.film && +c.film.s > 0 && { film: { s: +c.film.s, d: +c.film.d || 0, v: str(c.film.v, 12), ...(c.film.old && { old: 1 }) } }), hub: okId(c.hub) ? c.hub : '', ...(okId(c.hub) && { ...(c.to && { to: c.to === 'all' || GCODE.test(c.to) ? c.to : 'all' }), ...(c.sum && { sum: str(c.sum, 8) }) }) };
}
const cleanClears = l => { const ids = new Set(); return (Array.isArray(l) ? l : []).map(cleanClear).filter(c => c && !ids.has(c.id) && ids.add(c.id)); };

/* ---------- リンク ---------- */
function stageLink(c) {
  const n = h => { const i = IDS.hero.indexOf(h); return i < 0 ? h : i; };
  const body = b64(new TextEncoder().encode(JSON.stringify([1, c.season, c.kind, c.phase, c.no, c.team.map(n), c.help ? n(c.help) : '', c.art, [], c.url, c.note, Object.entries(c.pos || {}).map(([t, h]) => [+t, placed(c).indexOf(h)]), c.foes || [], c.wed || [], ...(c.ults?.length ? [packPlay(c)] : [])])));
  return location.href.split(/[?#]/)[0] + '#s=' + body + sumOf(body);
}
function openStage(src) {
  const m = String(src).match(/#s=([\w-]*)/); if (!m) return null;
  const s = m[1], body = s.slice(0, -2);
  if (s.length < 12 || s.length > 4000 || sumOf(body) !== s.slice(-2)) return { bad: 'broken' };
  try {
    const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    if (a[0] > 1) return { bad: 'newer' };
    const h = x => typeof x === 'number' ? IDS.hero[x] : x, team = a[5].map(h), help = a[6] === '' ? '' : h(a[6]);
    const c = cleanClear({ season: a[1], kind: a[2], phase: a[3], no: a[4], team, help, art: a[7], url: a[9], note: a[10], pos: Object.fromEntries((a[11] || []).map(([t, i]) => [t, placed({ team, help })[i]])), foes: a[12], wed: a[13], ults: a[14] ? openUlts(a[14], [...team, help].filter(Boolean)) : [], man: a[14] ? openMan(a[14], [...team, help].filter(Boolean)) : null });
    /* この版にない英雄が入っていれば、読めたことにしない */
    return c && c.team.length === team.length && !!c.help === !!help ? { stage: c } : { bad: c ? 'newer' : 'broken' };
  } catch { return { bad: 'broken' }; }
}

/* ---------- 一覧 ---------- */
const lentMark = () => `<i class="lent">${L('借', 'Lent')}</i>`;
const stageTeam = c => `<div class="six">${c.team.map(h => tagged(h)).join('')}${c.help ? `<span class="plus">${svg('plus', 16)}</span><span class="lend">${tagged(c.help)}${lentMark()}</span>` : ''}</div>`;
const replay = c => { const u = urlOf(c.url); return u ? `<a class="btn" href="${esc(u.href)}" target="_blank" rel="noopener noreferrer nofollow">${svg('play', 18)}<span>${L('リプレイ', 'Replay')}<small>${esc(u.hostname.replace(/^www\./, ''))}</small></span></a>` : ''; };
const stageCard = (c, mine) => `<section class="team stage"><div class="row"><div class="grow"><small class="muted">${mine === undefined ? `${seasonName(c.season)}${L('・', ', ')}` : ''}${stageName(c)}</small><h2 class="num">${c.no}</h2></div>${c.art ? `<b class="art">${artTag(c.art, 26)}</b>` : ''}</div>${byLine(c, mine)}
  ${stageTeam(c)}${mine ? scopeChip(c) : ''}${placeBox(c, mine === undefined)}${ultBox(c, mine === undefined)}${mine !== undefined || c.id === view?.id ? filmBtn(c) : ''}${mine === false && sv.who === 'grp' && c.film ? `<button type="button" class="btn" data-a="stseen2" data-v="${c.id}">${svg('play', 20)}${L('動画を見る', 'Watch the video')}<small class="num">${mmss(c.film.d)} · ${mb(c.film.s)}</small></button>` : ''}${c.note ? `<p class="small">${esc(c.note)}</p>` : ''}
  <div class="tools">${replay(c)}${mine === undefined || !mine && sv.who === 'grp' ? '' : `<button type="button" class="btn" data-a="stlink" data-v="${mine ? '' : '~'}${c.id}">${svg('link', 18)}${L('送る', 'Send')}</button>`}${mine ? `<button type="button" class="btn icon" data-a="stedit" data-v="${c.id}" aria-label="${L('直す', 'Edit')}">${svg('text', 20)}</button>` : ''}</div></section>`;
function stagePage() {
  if (PUBLIC || VOTES) hubGet(); if (sv.who === 'grp') groupGet();
  const from = stageFrom(), mine = sv.who === 'me', lost = sv.who === 'grp' && !db.groups.length, seg = (a, k, t, on) => `<button type="button" data-a="${a}" data-v="${k}" aria-pressed="${on}">${t}</button>`;
  return `${headBar(L('ステージ', 'Stages'), 'stage')}<div class="stack">
    ${HUB ? `<div class="seg slim">${seg('swho', 'me', L('自分', 'Mine'), mine)}${seg('swho', 'grp', L('知り合い', 'Friends'), sv.who === 'grp')}${PUBLIC ? seg('swho', 'all', L('みんな', 'Everyone'), sv.who === 'all') : ''}</div>${mine ? '' : trialNote()}${sv.who === 'grp' ? groupBar() : ''}` : ''}
    ${lost ? groupEmpty() : `
    <div class="chips seasons">${seasonList(from).map(n => seg('sseason', n, seasonName(n), seasonOf() === n)).join('')}</div>
    <div class="phases"><div class="seg slim">${PHASES.map(p => seg('sphase', p, phaseName(p), sv.phase === p)).join('')}</div>
    <div class="seg slim">${Object.entries(STAGES).map(([k, t]) => seg('skind', k, t, sv.kind === k)).join('')}</div></div>
    ${from.length ? `<input type="search" inputmode="numeric" id="sq" placeholder="${L('ステージ番号で探す', 'Find a stage number')}" autocomplete="off" aria-label="${L('ステージ番号', 'Stage number')}" value="${esc(sv.no)}">` : ''}
    <div id="shits">${stageHits(from, mine)}</div>`}</div>
    <div class="dock pair"><button type="button" class="btn" data-a="pastelink">${svg('link', 18)}${L('リンクを開く', 'Open a link')}</button><button type="button" class="btn main" data-a="stnew">${svg('plus', 18)}${L('記録する', 'Add')}</button></div>`;
}
const stageFrom = () => sv.who === 'all' ? crowd.clears : sv.who === 'grp' ? crowd.groups[groupNow()?.code] || [] : db.clears;
function stageHits(from, mine) {
  const no = sv.no.normalize('NFKC').replace(/\D/g, ''), here = from.filter(c => c.season === seasonOf()), list = here.filter(c => (!sv.phase || c.phase === sv.phase) && (!sv.kind || c.kind === sv.kind) && (!no || String(c.no).startsWith(no))).sort((a, b) => b.phase - a.phase || (a.kind > b.kind) - (a.kind < b.kind) || b.no - a.no || b.at - a.at);
  fillThumbs();
  return list.length ? `<div class="stack in">${list.slice(0, 60).map(c => stageCard(c, mine)).join('')}</div>` : `<div class="empty"><i class="medal big none">${svg('peak', 34)}</i><p>${here.length ? L('見つかりません', 'Nothing found') : !mine ? L('まだ記録がありません。自分の記録の「自分だけ」を押すと、見せる相手を選べます', 'Nothing here yet. Tap "Only me" on one of your clears to choose who can see it') : L('突破した編成を記録しよう', 'Save the team that cleared a stage')}</p></div>`;
}

/* ---------- 記録する ---------- */
function stageForm(c) {
  const last = db.clears[0], season = seasonOf();
  open(c ? L('記録を直す', 'Edit') : L('突破した編成', 'A team that cleared'), drawStage, { c: c ? structuredClone(c) : { id: '', kind: sv.kind || last?.kind || 'n', phase: sv.phase || (last?.season === season ? last.phase : 0), no: '', team: [], help: '', art: '', grow: {}, url: '', note: '', video: null, season, hub: '', pos: {}, foes: [], wed: [], ults: [] }, film: null, usel: -1, spots: [], psel: '', popen: true, pick: '', q: '', f: noSift(), seen: [], more: !!c?.note }, 'full');
}
const stageSlots = v => { const c = v.c, slot = (h, lend) => h ? `<button type="button" class="face${lend ? ' lend' : ''}" data-a="stpick" data-v="${lend ? 'help' : 'team'}" aria-label="${esc(heroName(h))}">${medal(h, true)}<span>${nameHTML(heroName(h))}</span>${lend ? lentMark() : ''}</button>` : `<button type="button" class="face${lend ? ' lend' : ''}" data-a="stpick" data-v="${lend ? 'help' : 'team'}" aria-label="${lend ? L('借りた英雄を選ぶ', 'Pick the borrowed hero') : L('英雄を選ぶ', 'Pick a hero')}"><i class="medal none">${svg('plus', 20)}</i><span>${lend ? L('借りた', 'Lent') : ''}</span></button>`; return `<div class="slots six">${Array.from({ length: 5 }, (_, i) => slot(c.team[i])).join('')}${slot(c.help, true)}</div>`; };
function drawStage(v) {
  const c = v.c, all = [...c.team, c.help].filter(Boolean);
  if (v.pick === 'art') return `${artGrid('start', c.art)}<button type="button" class="btn ghost" data-a="start" data-v="">${c.art ? L('外す', 'Remove') : L('選ばない', 'None')}</button>`;
  if (v.pick) {
    return `<div class="find">${stageSlots(v)}<div class="two"><div class="seg slim">${[['team', `${c.team.length}/5`], ['help', L('借りる', 'Borrow')]].map(([k, t]) => `<button type="button" data-a="stpick" data-v="${k}" aria-pressed="${v.pick === k}">${t}</button>`).join('')}</div><button type="button" class="btn main" data-a="stpick" data-v="">${svg('check', 20)}${L('決定', 'Done')}</button></div></div>
      <div class="finder"><input type="search" id="stq" placeholder="${L('英雄を検索', 'Search')}" autocomplete="off" autocorrect="off" enterkeyhint="search" aria-label="${L('英雄を検索', 'Search by name')}" value="${esc(v.q)}">${sifter('sthits', v.f)}</div><div id="sthits">${pickStage(v)}</div>`;
  }
  const list = seasonList(db.clears.concat(c));
  return `${filmField(v)}
    ${v.scan ? `<div class="busy" role="status"><p>${v.scan === 'film' ? L('動画から編成と配置を読んでいます', 'Reading the team and placement from the video') : v.scan === 'ult' ? L('動画から必殺のタイミングを読んでいます', 'Reading the ultimates from the video') : L('スクショを読んでいます', 'Reading the screenshot')}</p><div class="prog"><i id="scanbar" style="width:${Math.round((v.scan && v.done || 0) * 100)}%"></i></div>${v.scan === 'ult' ? `<button type="button" class="btn" data-a="stustop">${L('必殺は読まない', 'Skip the ultimates')}</button>` : ''}</div>` : `<button type="button" class="btn scanin" data-a="stscan">${svg('camera', 22)}${L('スクショから読む', 'Read screenshots')}</button>`}<input type="file" id="stshot" accept="image/*" multiple hidden>
    ${v.scan ? '' : egBox('replay')}
    ${list.length > 1 ? `<div class="chips seasons">${list.map(n => `<button type="button" data-a="stseason" data-v="${n}" aria-pressed="${c.season === n}">${seasonName(n)}</button>`).join('')}</div>` : ''}<div class="phases"><div class="seg slim" id="stphases">${PHASES.map(p => `<button type="button" data-a="stphase" data-v="${p}" aria-pressed="${c.phase === p}">${phaseName(p)}</button>`).join('')}</div>
    <div class="seg slim">${Object.entries(STAGES).map(([k, t]) => `<button type="button" data-a="stkind" data-v="${k}" aria-pressed="${c.kind === k}">${t}</button>`).join('')}</div></div>
    <label class="field">${L('ステージ番号', 'Stage number')}<input type="text" id="stno" inputmode="numeric" maxlength="5" value="${esc(c.no)}"></label>
    ${stageSlots(v)}${v.seen.map(seenRow).join('')}
    ${v.lend && c.help ? `<div class="field"><span>${L('借りた英雄は？', 'Which one is borrowed?')}</span><div class="offs">${all.map(h => `<button type="button" class="chip pick" data-a="stlend" data-v="${esc(h)}" aria-pressed="${h === c.help}">${medal(h)}${nameHTML(shortName(h))}</button>`).join('')}</div></div>` : ''}
    ${placeField(v)}${ultField(v)}
    <label class="field">${L('動画のリンク（YouTubeなどにあるとき）', 'Video link (if it is on YouTube or similar)')}<input type="text" id="sturl" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://" value="${esc(c.url)}"></label>
    <details class="box" data-k="stmore"${v.more ? ' open' : ''}><summary>${svg('text', 18)}${L('残響とメモ（任意）', 'Artifact and note (optional)')}${c.art ? ` ${artTag(c.art, 22)}` : ''}</summary><div class="in">
    <div class="field"><span>${L('残響', 'Artifact')}</span><button type="button" class="btn artbtn" data-a="stpick" data-v="art">${c.art ? artTag(c.art, 30) : L('選ぶ', 'Choose')}</button></div>
    <label class="field">${L('メモ（配置やコツ）', 'Note (placement, tips)')}<textarea id="stnote" maxlength="200" rows="2">${esc(c.note)}</textarea></label>
    </div></details>
    <button type="button" class="btn main" data-a="stsave">${L('保存', 'Save')}</button>
    ${c.id ? `<button type="button" class="btn danger" data-a="stdel">${svg('trash', 18)}${L('削除', 'Delete')}</button>` : ''}`;
}
function pickStage(v) {
  const q = kana(v.q), c = v.c, list = ALLHEROES().filter(h => fits(h, v.f) && (!q || found(h, q))), on = h => v.pick === 'help' ? c.help === h : c.team.includes(h);
  return `${siftLine(v.f, list.length, q)}<div class="heroes four">${list.map(h => `<button type="button" class="hero" data-a="stput" data-v="${esc(h)}"${on(h) ? ' data-on' : ''}>${medal(h, true)}<b>${nameHTML(heroName(h))}</b></button>`).join('')}</div>`;
}
const keepStage = () => { if ($('#stno')) Object.assign(view.c, { no: $('#stno').value, url: $('#sturl').value, note: $('#stnote').value }); };
async function saveStage() {
  if (view.busy) return; keepStage(); if (view.scan) return toast(L('動画を読み終わるまで、少し待ってください', 'Please wait until the video is read'));
  const c = view.c, no = String(c.no).normalize('NFKC').replace(/\D/g, '');
  if (!no) return toast(L('ステージ番号を入れてください', 'Enter the stage number'));
  if (!c.phase) { $('#stphases').scrollIntoView({ block: 'center' }); return toast(L('フェーズを選んでください', 'Pick the phase')); }
  if (!c.team.length) return toast(L('英雄を選んでください', 'Pick the heroes'));
  if (c.url.trim() && !urlOf(c.url)) return toast(L('リンクは https:// から始まるものを貼ってください', 'The link must start with https://'));
  c.pos = cleanAt(c.pos, placed(c));
  const id = c.id || uid(), v = view, film = v.film;
  /* 動画を先に残す。入らなければ、記録も変えずに知らせる */
  if (film) { v.busy = true; const ok = await filmPut(id, film); v.busy = false; if (!ok) return toast(L('動画を保存できませんでした。端末の空きが足りないようです', 'Could not save the video. The device may be out of space')); c.video = { s: film.file.size, d: film.d, ...(film.cut && { a: film.cut[0], b: film.cut[1] }) }; if (c.film) c.film.old = 1; }
  const x = cleanClear({ ...c, id, no: +no, at: c.id ? c.at : Date.now() }), i = db.clears.findIndex(y => y.id === x.id), was = db.clears;
  db.clears = i < 0 ? [x, ...was] : was.map(y => y === was[i] ? x : y);
  if (!store()) { db.clears = was; return; }
  if (!x.video) filmDrop(id);
  Object.assign(sv, { who: 'me', season: x.season, kind: sv.kind && x.kind, phase: sv.phase && x.phase, no: '' }); if (view === v) close(); else redraw(); toast(HUB && stale(x) ? L('保存しました。見せている相手の画面は、「直した分は未送信」から更新できます', 'Saved. Tap "Changes not sent" to update what others see') : L('保存しました', 'Saved'));
}

/* ---------- スクショから読む ---------- */
/* はっきりしない英雄。写ったカードと候補を並べて、押して決めてもらう */
const seenRow = (x, i) => `<div class="seen"><img src="${x.img}" alt="${L('スクショのカード', 'Card in the screenshot')}"><div><p class="small">${x.h ? L('この英雄で合っていますか？', 'Is this the right hero?') : L('英雄を選んでください', 'Choose the hero')}</p><div class="offs">${x.list.map(h => `<button type="button" class="chip pick" data-a="stseen" data-v="${i}|${esc(h)}" aria-pressed="${x.h === h}">${medal(h)}${nameHTML(shortName(h))}</button>`).join('')}</div></div></div>`;
/* 幅を 1320 にそろえた1枚から、写っているものを読む。どれも、写っていなければ null */
const viewOf = async (src, w, h) => { const book = await scFaces(), cv = canvasOf(1320, Math.round(1320 * h / w)), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, cv.width, cv.height); return { cv, w, book, px: g.getImageData(0, 0, cv.width, cv.height), facs: Object.fromEntries(book.ids.map(h => [h, facOf(h)])) }; };
const NOVIEW = { art: '', no: '', kind: '', cards: [], place: null };
/* 小さい動画や画像では、枠と星がつぶれて読みまちがえるので、ランクと武器は決めない。中くらいなら、はっきりした分だけ使う */
const viewCards = ({ cv, w }, row) => row.map(c => { const x = scCard(c, cv); return w < 860 ? { ...x, k: null, e: null } : w < 1200 ? { ...x, k: c.rank.sure ? x.k : null, e: scDoubt(c.star) || c.star.n < 3 ? null : x.e } : x; });
const viewCrop = (cv, x, y) => { const c = canvasOf(132, 162); c.getContext('2d').drawImage(cv, x - 92, y, 184, 226, 0, 0, 132, 162); return c.toDataURL('image/jpeg', .85); };
/* 結果の画面。order は一覧の順 */
async function viewWon(o, tick) { const won = await scResult(o.px, o.book, o.facs, tick); return won && { ...NOVIEW, art: scBannerArt(o.px, won.tabs, ARTLOOKS), ...scTitle(o.px, won.tabs), size: won.tabs.s, cards: viewCards(o, won.row).map(c => ({ ...c, list1: true })) }; }
/* 「戦闘」を押す前の画面 */
async function viewPlace(o, tick, deep) { const at = await scPlace(o.px, tick, deep); return at && { ...NOVIEW, place: { ...at, mine: at.mine.map(m => ({ t: m.t, fac: m.fac, lv: true, up: 99, img: viewCrop(o.cv, m.x, m.y + at.dy - 210) })) } }; }
/* 戦いの始まり。list は続けて見たコマ */
function viewFight(cv, list) { const at = plVote(list); return at && { ...NOVIEW, place: { mine: at.mine.map(m => ({ t: m.t, fac: '', up: m.up, img: viewCrop(cv, m.x, m.y + 8) })), foes: at.foes, wed: [], odd: Math.abs(cv.height - FIGHTH) > 60 } }; }
/* 1枚の画像。勝った後の結果、「戦闘」を押す前、戦いの始まり、カードが横に並んだ画面の順に見る */
async function readTeam(file, tick) {
  const im = await createImageBitmap(file); let o; try { o = await viewOf(im, im.width, im.height); } finally { im.close(); }
  const r = await viewWon(o, tick) || await viewPlace(o, tick, true); if (r) return r;
  const f = scBars(o.px), g = f && viewFight(o.cv, [f]); if (g) return g;
  const row = await scTeam(o.px, o.book, o.facs, tick); return row && { ...NOVIEW, art: scArt(o.px, row[0], ARTLOOKS), cards: viewCards(o, row) };
}
/* 何枚かの読みを合わせる。番号がちがうものは、別の戦いなので合わせない */
const joinRead = (a, b) => !a ? b : !b || a.no && b.no && a.no !== b.no ? a : { art: a.art || b.art, no: a.no || b.no, kind: a.kind || b.kind, cards: [...a.cards, ...b.cards], place: joinPlace(a.place, b.place) };
/* 勢力の印が読めている方を土台にし、もう片方で見えた敵を足す */
const joinPlace = (a, b) => { if (!a || !b) return a || b; const [x, y] = b.mine.some(m => m.fac) && !a.mine.some(m => m.fac) ? [b, a] : [a, b]; return { ...x, foes: [...new Set([...x.foes, ...y.foes])].filter(t => !x.mine.some(m => m.t === t)), wed: [...new Set([...x.wed, ...y.wed])] }; };
/* 読んでいる間の印と、途中で閉じたときの止め方 */
function scanTick(v) {
  let last = performance.now(), n = 0;
  return async () => { n++; if (performance.now() - last < 60) return; const b = $('#scanbar'); if (b) b.style.width = `${Math.max(v.done || 0, 1 - 1 / (1 + n / 160)) * 100}%`; await new Promise(x => setTimeout(x)); last = performance.now(); if (view !== v) throw new Error('closed'); };
}
async function stageShot(files) {
  const v = view; if (v.scan) return; keepStage(); v.scan = 'shot'; drawKeep();
  const tick = scanTick(v); let r = null, bad = false;
  for (const f of files) try { r = joinRead(r, await readTeam(f, tick)); } catch { if (view !== v) return; bad = true; }
  v.scan = ''; if (view !== v) return; if (!v.pick) keepStage();
  if (!r) { drawKeep(); return toast(bad ? L('画像を読めませんでした。もう一度お試しください', 'Could not read the image. Please try again') : L('編成が見つかりませんでした。勝った後のダメージの画面か、リプレイの始まりを、切り抜かずに使ってください', 'No team found. Use an uncropped damage screen after a win, or the start of the replay')); }
  useRead(v, r);
}
/* 読んだ中身を、書きかけの記録に入れる */
function useRead(v, r) {
  egSet('replay', false);   // 読めた人には、見本を次から閉じておく
  const c = v.c, cards = scMerge(r.cards).slice(0, 6), got = cards.filter(x => x.h).map(x => x.h), said = [];
  if (cards.length) {
    /* 6体のときは借りた英雄がいる。自分の育成にない英雄が1体だけならその英雄、分からなければ最後の1体にして、聞く */
    const no = got.filter(h => !usable(db.roster[h])), help = cards.length > 5 && got.length ? no.length === 1 ? no[0] : got.at(-1) : '';
    Object.assign(c, { team: got.filter(h => h !== help).slice(0, 5), help, art: r.art || c.art }); if (r.no) c.no = r.no; if (r.kind) c.kind = r.kind;
    c.pos = cleanAt(c.pos, placed(c));
    Object.assign(v, { lend: !!help, order: cards.every(x => x.list1) ? cards.map(x => x.h) : null, seen: cards.filter(x => !x.h || x.ask.hero).map(x => ({ o: cards.indexOf(x), img: x.img, h: x.h, list: x.list.slice(0, 5).map(y => y.h) })) });
    said.push(r.no && L(`ステージ${r.no}`, `Stage ${r.no}`), L(`${cards.length}体`, `${cards.length} heroes`), r.art && L('残響', 'artifact'));
  }
  if (r.place) { Object.assign(c, { pos: {}, foes: r.place.foes, wed: r.place.wed }); Object.assign(v, { spots: r.place.mine, tiles: [...r.place.mine].sort((a, b) => b.t - a.t), popen: true, psel: '', odd: !!r.place.odd }); said.push(L('配置', 'placement')); }
  else if (cards.length && !Object.keys(c.pos).length) Object.assign(v, { popen: true, spots: [], tiles: null, psel: '' });   // 並びは、マスを押して置く
  drawKeep(); $('#sheet .seen')?.scrollIntoView({ block: 'center' });   // 聞くことがあれば、そこまで動かす
  toast(L(`${said.filter(Boolean).join('、')}を読みました`, `Read ${said.filter(Boolean).join(', ')}`) + (!placed(c).length ? L('。英雄を選ぶと配置に入ります', '. Pick the heroes to fill the board') : ''));
}
/* ---------- 送る ---------- */
function stageLinkSheet(c, mine) {
  const url = stageLink(c);
  open(L('リンクで送る', 'Send as a link'), v => { const now = mine && db.clears.find(x => x.id === c.id); return `${stageCard(c)}
    <div class="two">${navigator.share ? `<button type="button" class="btn main" data-a="sendlink">${svg('share', 18)}${L('送る', 'Send')}</button>` : ''}<button type="button" class="btn${navigator.share ? '' : ' main wide'}" data-a="copylink">${svg('copy', 18)}${L('コピー', 'Copy')}</button></div>
    <ul class="in"><li class="yes">${svg('check', 18)}${L('ステージ、英雄、配置、必殺のタイミング、残響、動画のリンク、メモ', 'Stage, heroes, placement, ultimate timing, artifact, video link, note')}</li>${now?.video ? `<li>${svg('close', 18)}${L('動画はリンクに入りません。下のボタンで、続けて送れます', 'The video is not in the link. Send it with the button below')}</li>` : ''}</ul>
    ${now?.video ? `<button type="button" class="btn" data-a="stfilmsend"${v.film ? '' : ' disabled'}>${svg('play', 18)}${L('動画を送る', 'Send the video')}<small class="num">${mb(now.video.s)}</small></button>` : ''}`; },
  { url, say: `AFK Tactica ${stageName(c)} ${c.no}`, id: c.id });
  if (mine && c.video) { const v = view; filmGet(c.id).then(f => { if (view === v && f) { v.film = fileOf(c, f); drawKeep(); } }); }
}
function stageShared() {
  const c = shared.stage;
  return `${headBar(L('届いた記録', 'Shared'), 'stage')}<div class="stack">${stageCard(c)}</div>
    <div class="dock pair"><button type="button" class="btn" data-a="tab" data-v="stage">${L('閉じる', 'Close')}</button><button type="button" class="btn main" data-a="stkeep">${svg('mark', 18)}${L('自分の記録に入れる', 'Save to mine')}</button></div>`;
}
const alike = (a, b) => ['season', 'kind', 'phase', 'no', 'help', 'art'].every(k => a[k] === b[k]) && [...a.team].sort().join() === [...b.team].sort().join();
/* 借りた英雄を入れ替える。前に借りていた英雄は、自分の5体に戻す */
function lendTo(h) { const c = view.c, i = c.team.indexOf(h); if (i < 0) return; if (c.help) c.team[i] = c.help; else c.team.splice(i, 1); c.help = h; drawKeep(); }
const stageAct = {
  ...filmAct, ...placeAct, ...ultAct,
  swho: v => { sv.who = v; redraw(); }, sseason: v => { Object.assign(sv, { season: +v, kind: '', phase: 0, no: '' }); redraw(); },
  skind: v => { sv.kind = sv.kind === v ? '' : v; redraw(); }, sphase: v => { sv.phase = sv.phase === +v ? 0 : +v; redraw(); },
  stnew: () => stageForm(), stedit: id => stageForm(db.clears.find(c => c.id === id)),
  stkind: v => { keepStage(); view.c.kind = v; drawKeep(); }, stphase: v => { keepStage(); view.c.phase = +v; drawKeep(); }, stseason: v => { keepStage(); view.c.season = +v; drawKeep(); },
  stpick: v => { keepStage(); if (!view.pick) view.top = sheet.scrollTop; view.pick = v; if (v === 'art') { drawSheet(); sheet.scrollTop = 0; } else if (v) { drawKeep(); } else { view.q = ''; view.f = noSift(); drawSheet(); } },
  stput: h => {
    const c = view.c;
    if (view.pick === 'help') { if (c.team.includes(h)) return lendTo(h); c.help = c.help === h ? '' : h; }
    else if (c.team.includes(h)) c.team = c.team.filter(x => x !== h);
    else if (c.team.length >= 5) return toast(L('自分の英雄は5体までです。6体目は「借りる」で選びます', 'Five of your own at most. Pick the sixth under Borrow'));
    else { c.team.push(h); if (c.help === h) c.help = ''; }
    view.q = $('#stq').value; drawKeep();
  },
  start: a => { view.c.art = a; view.pick = ''; drawSheet(); sheet.scrollTop = view.top || 0; },
  stscan: () => $('#stshot').click(), stlend: h => { keepStage(); lendTo(h); },
  stseen: v => {
    keepStage(); const [i, h] = v.split('|'), x = view.seen[+i], c = view.c, was = x.h;
    if (h !== was && [...c.team, c.help].includes(h)) return toast(L('その英雄はもう入っています', 'That hero is already in'));
    if (was && c.help === was) c.help = h; else if (was && c.team.includes(was)) c.team[c.team.indexOf(was)] = h; else if (!was) { if (c.team.length < 5) c.team.push(h); else if (!c.help) c.help = h; else return toast(L('もう6体入っています', 'There are already six heroes')); }
    x.h = h; if (view.order && x.o >= 0) view.order[x.o] = h; view.seen.splice(+i, 1); drawKeep(); if (!view.seen.length && view.later) { view.later = false; filmUlts(); }
  },
  stsave: saveStage,
  stdel: () => once(async () => {
    if (!confirm(L('この記録を削除しますか？元に戻せません。', 'Delete this record? This cannot be undone.'))) return;
    const v = view, c = db.clears.find(x => x.id === v.c.id);
    /* 見せている記録は、先に取り下げる。取り下げられないうちに消すと、相手の一覧から消せなくなる */
    if (HUB && c.hub && !await hubSend({ drop: c.hub })) return;
    db.clears = db.clears.filter(x => x !== c); store(); filmDrop(c.id); if (view === v) close(); toast(L('削除しました', 'Deleted'));
  }),
  stlink: v => v[0] === '~' ? stageLinkSheet(crowd.clears.find(c => c.id === v.slice(1))) : stageLinkSheet(db.clears.find(c => c.id === v), true),
  stkeep: () => { const c = shared.stage, have = db.clears.find(x => alike(x, c)); if (!have) { db.clears = [{ ...c, id: uid(), at: Date.now(), hub: '', video: null }, ...db.clears]; if (!store()) { db.clears.shift(); return; } } Object.assign(sv, { who: 'me', season: c.season, kind: '', phase: 0, no: '' }); show('stage'); toast(have ? L('もう保存してあります', 'Already saved') : L('保存しました', 'Saved')); },
};
document.addEventListener('input', e => {
  if (e.target.id === 'sq') { sv.no = e.target.value; $('#shits').innerHTML = stageHits(stageFrom(), sv.who === 'me'); }
  if (e.target.id === 'stq') { view.q = e.target.value; $('#sthits').innerHTML = pickStage(view); }
});
document.addEventListener('toggle', e => { if (e.target.dataset?.k === 'stmore' && view?.c) view.more = e.target.open; if (e.target.dataset?.k === 'stult' && view?.c) view.uopen = e.target.open; }, true);
document.addEventListener('change', e => { if (e.target.id === 'stshot' && e.target.files[0]) { const f = [...e.target.files].slice(0, 4); e.target.value = ''; return stageShot(f); } if (e.target.id === 'stfile' && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; takeFilm(f); } });
