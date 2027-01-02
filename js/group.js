/* ステージの記録を見せる相手。自分だけか、知り合いだけかを、記録ごとに選ぶ。初めは自分だけ。
   前の版にあった「みんなに公開」は PUBLIC が false の間は出さない。戻すときは true にし、server/Code.gs の PUBLIC もそろえる。
   知り合いだけの記録は、グループの番号（code）を知っている人だけが受け取れる。番号はこの端末で作る59ビットの乱数で、招待のリンクで渡す。
   リンクは #g= より後ろに中身を入れるので、開いただけではサーバーに送られない。グループの名前は端末の中だけで使う。 */
'use strict';
const PUBLIC = false;
const CODECHARS = 'abcdefghjkmnpqrstuvwxyz23456789', GCODE = /^[a-hjkmnp-z2-9]{12}$/, MAXGROUPS = 5;
const cleanGroups = l => { const seen = new Set(); return (Array.isArray(l) ? l : []).filter(g => g && typeof g.code === 'string' && GCODE.test(g.code) && !seen.has(g.code) && seen.add(g.code)).slice(0, MAXGROUPS).map(g => ({ code: g.code, name: str(g.name, 20) || L('知り合い', 'Friends') })); };
/* ユーザー名。だれの記録か分かるように、知り合いに見せる記録にだけ付ける。1回入れると端末に残り（db.me）、あとから変えられる。
   記録を集める窓口を変えずに送るため、必殺のタイミングの後ろ、メモの前に「👤名前👤」と入れて送る。受け取った側で外して、名前として出す。
   ほかの人が入れた文字なので、送る前にも受け取った後にも cleanBy を通し、画面には文字としてだけ出す。リンク（#s=）には入れない。 */
const BYMAX = 16, BYNOTE = /^👤([^👤]{0,60})👤/u;
const cleanBy = s => [...str(s, 200).normalize('NFC').replace(/[\s\u2800\u3164\u115f\u1160\uffa0]+/g, ' ').replace(/[\p{Cc}\p{Cf}\p{Cs}\p{Co}👤⏱]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').trim()].slice(0, BYMAX).join('').trim();
/* グループから届いた記録。控えから読み直すときは、もう外してあるので by をそのまま使う */
function seenBy(x) { const c = cleanClear(x); if (!c) return c; const m = typeof x.by === 'string' ? null : c.note.match(BYNOTE); if (m) c.note = c.note.slice(m[0].length); return { ...c, by: cleanBy(m ? m[1] : x.by) }; }
const byLine = (c, mine) => { if (c.by === undefined) return ''; const own = mine === false && db.clears.some(x => x.hub === c.id); return `<p class="by${c.by ? '' : ' muted'}">${svg('person', 18)}<b dir="auto">${esc(c.by || L('名前なし', 'No name'))}</b>${own ? `<small class="muted">${L('自分の記録', 'Your clear')}</small>` : ''}</p>`; };
const groupOf = code => db.groups.find(g => g.code === code);
function newCode() { let s = ''; while (s.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 248 && s.length < 12) s += CODECHARS[b % 31]; return s; }
const showCode = c => c.match(/.{4}/g).join('-');

/* ---------- 招待 ---------- */
const inviteLink = g => { const body = g.code + b64(new TextEncoder().encode(g.name)); return location.href.split(/[?#]/)[0] + '#g=' + body + sumOf(body); };
/* リンクのほか、番号だけでも開ける */
function openInvite(src) {
  const t = String(src).trim(), m = t.match(/#g=([\w-]*)/), bare = t.toLowerCase().replace(/[\s-]/g, '');
  if (!m) return HUB && GCODE.test(bare) && /^[\w\s-]{12,16}$/.test(t) ? { group: cleanGroups([{ code: bare }])[0] } : null;
  const body = m[1].slice(0, -2), code = body.slice(0, 12);
  if (!GCODE.test(code) || sumOf(body) !== m[1].slice(-2)) return { bad: 'broken' };
  if (!HUB) return { bad: 'newer' };
  try { return { group: cleanGroups([{ code, name: new TextDecoder().decode(Uint8Array.from(atob(body.slice(12).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))) }])[0] }; } catch { return { bad: 'broken' }; }
}
function groupShared() {
  const g = shared.group, have = groupOf(g.code);
  return `${headBar(L('グループへの招待', 'Invitation'), 'scope')}<div class="stack"><div class="empty"><i class="medal big none">${svg('group', 34)}</i><h2>${esc(have?.name || g.name)}</h2><p>${have ? L('もう入っています', 'You are already in') : L('参加すると、このグループだけに見せている突破の記録が見られます。', 'Join to see the clears shared only with this group.')}</p></div>
    ${installed ? '' : `<p class="small muted">${L('ホーム画面のアプリで使うときは、招待のリンクをコピーして、アプリの「ステージ」にある「リンクを開く」に貼ってください。', 'To join in the home screen app, copy the invitation, then use "Open a link" under Stages in the app.')}</p>`}</div>
    <div class="dock pair"><button type="button" class="btn" data-a="tab" data-v="stage">${L('閉じる', 'Close')}</button><button type="button" class="btn main" data-a="gjoin">${have ? L('記録を見る', 'See clears') : L('参加する', 'Join')}</button></div>`;
}

/* ---------- グループを作る、招待する、抜ける ---------- */
const groupNew = back => open(L('グループを作る', 'New group'), () => `
  <label class="field">${L('グループの名前', 'Group name')}<input type="text" id="gname" maxlength="20" placeholder="${L('ギルドのみんな', 'Guildmates')}"></label>
  <button type="button" class="btn main" data-a="gmake">${L('作る', 'Create')}</button>
  <p class="muted small">${L('作ったあとに、招待のリンクを知り合いに送ります。', 'Next, send the invitation link to your friends.')}</p>`, { back: back || '', help: 'scope' });
function groupSheet(code, back) {
  const g = groupOf(code); if (!g) return;
  open(g.name, v => `<p>${L('このリンクを開いて「参加する」を押した人だけが、このグループの記録を見られます。', 'Only people who open this link and tap Join can see this group\'s clears.')}</p>
    <div class="two">${navigator.share ? `<button type="button" class="btn main" data-a="sendlink">${svg('share', 18)}${L('招待を送る', 'Send invite')}</button>` : ''}<button type="button" class="btn${navigator.share ? '' : ' main wide'}" data-a="copylink">${svg('copy', 18)}${L('招待をコピー', 'Copy invite')}</button></div>
    <p class="muted small">${L('番号でも入れます', 'Or enter this code')} <b class="num gcode">${showCode(code)}</b><br>${L('受け取った人は、ほかの人にも渡せます。見せたくない人に広まったときは、抜けて新しいグループを作ってください。', 'Anyone who has it can pass it on. If it spreads too far, leave and make a new group.')}</p>
    ${v.back ? `<button type="button" class="btn" data-a="stscope" data-v="${esc(v.back)}">${svg('back', 18)}${L('記録に戻る', 'Back to the clear')}</button>` : ''}
    <button type="button" class="btn danger" data-a="gleave" data-v="${code}">${L('グループから抜ける', 'Leave the group')}</button>`, { url: inviteLink(g), say: `AFK Tactica ${g.name}`, back: back || '', help: 'scope' });
}

/* ---------- 記録を見せる相手 ---------- */
const toOf = c => c.hub ? c.to || 'all' : '';
/* 送る中身。メモは自由に書けるので、みんなに公開するときは入れない */
function outBody(c, to, by = db.me) {
  const { season, kind, phase, no, team, help, art, url } = c;
  return { season, kind, phase, no, team, help, art, grow: {}, url, pos: c.pos || {}, foes: c.foes || [], wed: c.wed || [], ...(to !== 'all' && (c.note || c.ults?.length || by) && { note: (c.ults?.length ? `⏱${packPlay(c)}⏱` : '') + (by ? `👤${by}👤` : '') + c.note }) };
}
const sentSum = (c, to, by) => sumOf(JSON.stringify([to, outBody(c, to, by)])) + sumOf(JSON.stringify([outBody(c, to, by), to, 1]));
/* 窓口が受け取れるのは、名前とタイミングも合わせて200文字まで。はみ出すメモは、送る前に切って見せる */
const fitNote = o => o.note?.length > 200 ? { ...o, note: o.note.slice(0, 200).replace(/[\ud800-\udbff]$/, '') } : o;
/* 出したあとに中身を直して、まだ送り直していない記録 */
const stale = c => !!c.hub && (c.sum !== sentSum(c, toOf(c)) || !!c.film?.old);
/* 動画も見せるか。選ぶまでは、動画があれば見せる方にしておく */
const filmTodo = (c, on) => crowd.film > 0 && (on ? !c.film || !!c.film.old : !!c.film && (!!c.film.old || !!c.video));   // 動画を送るか、取り下げるか
const filmOn = (v, c) => !!v.to && v.to !== 'all' && !!c.video && crowd.film > 0 && v.filmOff !== true;
const scopeName = to => !to ? [L('自分だけ', 'Only me'), 'lock'] : to === 'all' ? [L('みんなに公開', 'Everyone'), 'globe'] : [groupOf(to)?.name || L('知り合いだけ', 'Friends only'), 'group'];
const scopeChip = c => { if (!HUB) return ''; const to = toOf(c), [n, i] = scopeName(to); return `<button type="button" class="chip scope${to ? ' on' : ''}" data-a="stscope" data-v="${c.id}" aria-label="${esc(`${L('見せる相手', 'Who can see it')} ${n}`)}">${svg(i, 17)}${esc(n)}${stale(c) ? `<b>${L('直した分は未送信', 'Changes not sent')}</b>` : ''}</button>`; };
function scopeSheet(id, to, filmOff) {
  const c = db.clears.find(x => x.id === id); if (!c) return; groupGet();
  open(L('見せる相手', 'Who can see it'), drawScope, { id, to: to ?? toOf(c), help: 'scope', filmOff: filmOff ?? (toOf(c) ? !c.film : false) }, 'full');
}
const byField = v => `<label class="field">${L('ユーザー名', 'User name')}<input type="text" id="byname" maxlength="${BYMAX * 2}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${L('ゲームの中の名前', 'Your in-game name')}" value="${esc(v.by ?? db.me)}"></label>
    <p class="muted small">${L('だれの記録か分かるように、グループの人に見えます。ゲームの中の名前で大丈夫です。本名は入れないでください。', 'People in the group see this, so they know whose clear it is. Your in-game name is fine. Please do not use your real name.')}</p>`;
function drawScope(v) {
  const c = db.clears.find(x => x.id === v.id), was = toOf(c), grp = v.to && v.to !== 'all', ask = grp && !db.me, out = outBody(c, v.to, grp ? cleanBy(v.by) || db.me : ''), film = filmOn(v, c), same = v.to === was && !ask && (!was || c.sum === sentSum(c, v.to) && !filmTodo(c, film));
  if (v.send) return sendBusy(v);
  const row = (to, n, i, x, on) => `<button type="button" class="pickrow" data-a="scto" data-v="${esc(to)}" aria-pressed="${on}">${svg(i, 24)}<span><b>${esc(n)}</b><small>${x}</small></span>${on ? svg('check', 20) : ''}</button>`;
  const press = !v.to ? L('自分だけに戻す', 'Make it private') : same ? v.to === 'all' ? L('公開中', 'Shared') : L('共有中', 'Shared') : was === v.to ? L('相手に見える内容を更新', 'Update what they see') : v.to === 'all' ? L('みんなに公開する', 'Share with everyone') : L('このグループに見せる', 'Share with this group');
  return `${trialNote()}<div class="picks">${row('', L('自分だけ', 'Only me'), 'lock', L('この端末の中だけに残ります', 'Stays on this device'), !v.to)}
    ${db.groups.map(g => row(g.code, g.name, 'group', L('知り合いだけ。このグループの人が見られます', 'Friends only. People in this group can see it'), v.to === g.code)).join('')}
    ${db.groups.length < MAXGROUPS ? `<button type="button" class="pickrow" data-a="gnew" data-v="${esc(v.id)}">${svg('plus', 24)}<span><b>${db.groups.length ? L('グループを作る', 'New group') : L('知り合いだけ', 'Friends only')}</b><small>${db.groups.length ? L('見せる人を分けたいとき', 'To share with different people') : L('グループを作って、招待した人だけに見せます', 'Make a group and share only with people you invite')}</small></span></button>` : ''}
    ${PUBLIC ? row('all', L('みんなに公開', 'Everyone'), 'globe', L('アプリを使う人みんなの一覧に出ます', 'Shown in the list for everyone using the app'), v.to === 'all') : ''}</div>
    ${grp && c.video && crowd.film ? `<label class="check"><input type="checkbox" id="scfilm"${film ? ' checked' : ''}><span>${L('動画も見せる', 'Share the video too')}</span></label>${film ? `<p class="flag">${svg('info', 18)}<span>${c.video.b ? L('動画は、戦いの部分だけを小さくして送ります。写ったゲーム内の名前や、途中に出た通知は、相手にも見えます。', 'Only the fight part is sent, made smaller. In-game names and any notifications that popped up will be visible.') : L('動画は、最初から最後までを小さくして送ります。写ったゲーム内の名前、チャット、通知は、相手にも見えます。', 'The whole video is sent, made smaller. In-game names, chat and notifications in it will be visible.')}</span></p>` : ''}` : ''}
    ${ask ? byField(v) : grp ? `<button type="button" class="pickrow" data-a="byopen" data-v="${esc(v.id)}">${svg('person', 24)}<span><b dir="auto">${esc(db.me)}</b><small>${L('ユーザー名。グループの人に見えます', 'User name. People in the group see it')}</small></span><small class="muted">${L('変える', 'Change')}</small></button>` : ''}
    ${v.to ? `<div class="cap"><b>${L('相手に見える内容', 'What they see')}</b></div>${stageCard((grp ? seenBy : cleanClear)({ ...fitNote(out), id: 'pre', at: c.at }))}
    <ul class="in"><li>${svg('close', 18)}${grp ? L('育成とほかの記録は入りません', 'Your hero levels and other clears are not included') : L('あなたの名前とほかの記録は入りません', 'Your name and other clears are not included')}</li>${out.note?.length > 200 ? `<li>${svg('info', 18)}${L('メモが長いので、途中までが入ります', 'The note is long, so only the first part is included')}</li>` : ''}${c.note && !grp ? `<li>${svg('close', 18)}${L('メモは入りません', 'The note is not included')}</li>` : ''}${c.video && !film ? `<li>${svg('close', 18)}${L('端末の中の動画は入りません', 'The video on this device is not included')}</li>` : ''}</ul>` : ''}
    ${same && !v.to ? '' : `<button type="button" class="btn main" data-a="scgo"${same ? ' disabled' : ''}>${press}</button>`}
    ${was ? `<p class="muted small">${L('いつでも変えたり、自分だけに戻したりできます。もう見た人の画面には、しばらく残ることがあります。', 'You can change this or make it private any time. People who already saw it may still see it for a while.')}</p>` : ''}`;
}
const sendBusy = v => `<div class="busy" role="status"><p>${v.send}</p><div class="prog"><i id="sendbar" style="width:${Math.round((v.sent || 0) * 100)}%"></i></div><p class="small muted">${L('終わるまで、この画面を開いたままにしてください', 'Keep this screen open until it is done')}</p></div>`;
const trialNote = () => HUB === 'trial' ? `<p class="flag">${svg('info', 18)}${L('開発版のお試しです。送っても、この端末の中だけに残ります', 'Preview only. Nothing leaves this device')}</p>` : '';

/* ---------- 知り合いの一覧 ---------- */
const groupNow = () => groupOf(sv.grp) || db.groups[0];
function groupBar() {
  const g = groupNow(); if (!g) return '';
  return `<div class="row grow-row"><div class="chips grow">${db.groups.map(x => `<button type="button" data-a="sgrp" data-v="${x.code}" aria-pressed="${x === g}">${esc(x.name)}</button>`).join('')}</div><button type="button" class="btn" data-a="gopen" data-v="${g.code}">${svg('share', 17)}${L('招待', 'Invite')}</button>${db.groups.length < MAXGROUPS ? `<button type="button" class="btn icon" data-a="gnew" aria-label="${L('グループを作る', 'New group')}">${svg('plus', 20)}</button>` : ''}</div>${byBar()}`;
}
/* 一覧の上の自分のユーザー名。前の版で名前なしのまま見せている人には、入れてもらえるように目立たせる */
const byBar = () => { const n = db.clears.filter(c => c.hub && toOf(c) !== 'all').length; return !db.me && n ? `<div class="flag">${svg('person', 20)}<span class="grow">${L(`見せている${n}件に、ユーザー名がまだ付いていません`, `Your ${n} shared ${n > 1 ? 'clears have' : 'clear has'} no user name yet`)}</span><button type="button" class="btn" data-a="byopen">${L('入れる', 'Add')}</button></div>` : `<button type="button" class="chip byme" data-a="byopen" aria-label="${esc(db.me ? L(`ユーザー名 ${db.me} を変える`, `Change user name ${db.me}`) : L('ユーザー名を入れる', 'Add a user name'))}">${svg('person', 17)}<span dir="auto">${esc(db.me || L('ユーザー名を入れる', 'Add a user name'))}</span>${db.me ? svg('text', 15) : ''}</button>`; };
function bySheet(back, to, filmOff) {
  open(L('ユーザー名', 'User name'), v => v.send ? sendBusy(v) : `${byField(v)}<button type="button" class="btn main" data-a="bysave">${L('保存', 'Save')}</button>${sharedBy(db.me).length ? `<p class="muted small">${L('今見せている記録の名前も、一緒に変わります。', 'The name on clears you already share changes too.')}</p>` : ''}`, { id: back || '', to, filmOff, help: 'scope' });
}
/* 名前のほかは送ったときのままの、自分が見せている記録。直しかけの分は、知らないうちに送らないように入れない */
const sharedBy = was => db.clears.filter(c => c.hub && toOf(c) !== 'all' && c.sum === sentSum(c, c.to, was));
async function bySend(list, v) {
  let n = 0;
  for (const c of list) {
    if (view === v) { v.send = L('名前を付けています', 'Adding the name'); v.sent = n / list.length; drawKeep(); }
    try { const r = await hubCall({ dev: myId(), clear: fitNote(outBody(c, c.to)), to: c.to, id: c.hub }); if (!r.ok) break; if (c.hub !== r.id) delete c.film; Object.assign(c, { hub: r.id, sum: sentSum(c, c.to) }); store(); n++; } catch { break; }
  }
  v.send = ''; if (list.length) { groupGet(true); if (view === v) drawKeep(); } return list.length - n;
}
/* 名前を残し、見せている記録にも付ける。skip は、このあと自分で送る記録 */
async function bySet(name, v, skip) {
  const was = db.me; if (name === was) return 0; const list = sharedBy(was).filter(c => c.id !== skip); db.me = name; if (!store()) { db.me = was; return -1; }
  return bySend(list, v);
}
const groupEmpty = () => `<div class="empty"><i class="medal big none">${svg('group', 34)}</i><p>${L('グループを作って招待すると、知り合いだけで突破の記録を見せ合えます。', 'Make a group, invite friends, and share clears just among yourselves.')}</p><button type="button" class="btn main" data-a="gnew">${L('グループを作る', 'New group')}</button></div>`;
let seeing = false, sawAt = 0;
async function groupGet(now) {
  if (!HUB || !db.groups.length || seeing || (!now && Date.now() - sawAt < 12e4)) return;
  seeing = true; sawAt = Date.now();
  try {
    const r = await hubCall({ dev: myId(), see: db.groups.map(g => g.code) }); if (!r.ok) throw 0;
    crowd.groups = cleanSeen(r.groups); crowd.film = +r.film || 0; keepCrowd(); if (tab === 'stage' && sv.who === 'grp') redraw(); if (view?.to && view.id && !view.send) { if (document.activeElement?.id === 'byname') view.wait = true; else drawKeep(); }   // 名前を入れている途中は、描き直さずに待つ
  } catch { /* 電波がないときは、前に受け取った分を見せる */ }
  seeing = false;
}
const groupAct = {
  stseen2: filmSeen,
  sgrp: v => { sv.grp = v; redraw(); }, gnew: v => groupNew(v), gopen: v => groupSheet(v),
  gmake: () => {
    const name = $('#gname').value.trim(), back = view.back; if (!name) return toast(L('名前を入れてください', 'Enter a name'));
    const g = { code: newCode(), name: name.slice(0, 20) }; db.groups.push(g); if (!store()) { db.groups.pop(); return; }
    sv.grp = g.code; if (back) { scopeSheet(back, g.code); toast(L('グループを作りました。招待は「知り合い」の一覧から送れます', 'Group made. Send invites from the Friends list')); } else groupSheet(g.code); redraw();
  },
  gjoin: () => {
    const g = shared.group;
    if (!groupOf(g.code)) { if (db.groups.length >= MAXGROUPS) return toast(L(`グループは${MAXGROUPS}つまでです`, `Up to ${MAXGROUPS} groups`)); db.groups.push({ ...g }); if (!store()) { db.groups.pop(); return; } }
    Object.assign(sv, { who: 'grp', grp: g.code, kind: '', phase: 0, no: '' }); show('stage'); groupGet(true); toast(L('参加しました', 'Joined'));
  },
  gleave: code => once(async () => {
    const g = groupOf(code), mine = db.clears.filter(c => c.hub && c.to === code);
    if (!confirm(L(`「${g.name}」から抜けますか？${mine.length ? `自分が見せている${mine.length}件も取り下げます。` : ''}`, `Leave "${g.name}"?${mine.length ? ` Your ${mine.length} shared clears will be taken back.` : ''}`))) return;
    if (!await hubSend({ leave: code })) return;
    db.groups = db.groups.filter(x => x !== g); for (const c of mine) unshare(c); delete crowd.groups[code]; keepCrowd(); store(); close(); toast(L('抜けました', 'You left the group'));
  }),
  byopen: id => bySheet(id, view?.to, view?.filmOff),
  bysave: () => once(async () => {
    const v = view, name = cleanBy($('#byname').value); if (!name) return byAsk();
    const left = await bySet(name, v); if (left < 0) return;
    if (view === v) { if (v.id) scopeSheet(v.id, v.to, v.filmOff); else close(); } else redraw();
    toast(left ? L(`ユーザー名を残しました。${left}件は電波の都合でまだ前のままです。「直した分は未送信」から更新できます`, `Saved. ${left} could not be updated yet. Tap "Changes not sent" on them to try again`) : L('ユーザー名を残しました', 'User name saved'));
  }),
  stscope: id => scopeSheet(id),
  scto: v => { view.to = v; drawKeep(); },
  scgo: () => once(async () => {
    const v = view, c = db.clears.find(x => x.id === v.id);
    /* 名前を入れている間に「動画も見せる」が出せるようになっていたら、見せてから決めてもらう */
    if (v.wait) { v.wait = false; if (v.to && c.video) { drawKeep(); return toast(L('動画も見せるかを確かめて、もう一度押してください', 'Check whether to share the video, then tap again')); } }
    if (!v.to) { if (!await hubSend({ drop: c.hub })) return; unshare(c); store(); toast(L('自分だけに戻しました', 'Only you can see it now')); }
    else {
      const grp = v.to !== 'all', name = cleanBy(v.by) || db.me; if (grp && !name) return byAsk();
      const film = filmOn(v, c); if (grp && name !== db.me && await bySet(name, v, c.id) < 0) return;
      const r = await hubSend({ clear: fitNote(outBody(c, v.to)), to: v.to, ...(c.hub && { id: c.hub }) }); if (!r) return;
      if (c.hub !== r.id) delete c.film; Object.assign(c, { hub: r.id, to: v.to, sum: sentSum(c, v.to) }); store();
      if (v.to !== 'all' && filmTodo(c, film) && !await filmSend(v, c, film)) { if (view === v) { v.send = ''; drawKeep(); } redraw(); return; } toast(v.to === 'all' ? L('公開しました。ありがとうございます', 'Shared. Thank you') : L('グループに見せました', 'Shared with the group'));
    }
    if (view === v) close(); else redraw();
  }),
};
const byAsk = () => { const i = $('#byname'); i?.scrollIntoView({ block: 'center' }); i?.focus(); toast(L('ユーザー名を入れてください', 'Enter a user name')); };
const unshare = c => { c.hub = ''; delete c.to; delete c.sum; delete c.film; };
/* 前の版で「みんなに公開」にした記録を、自分だけに戻す。取り下げられるまでは印を残し、次に開いたときにまた試す */
async function endPublic() {
  const l = PUBLIC || !HUB ? [] : db.clears.filter(c => c.hub && toOf(c) === 'all'); let n = 0;
  for (const c of l) try { if (!(await hubCall({ dev: myId(), drop: c.hub })).ok) break; unshare(c); n++; } catch { break; }
  if (n) { store(); redraw(); toast(L(`「みんなに公開」をやめたため、${n}件を自分だけに戻しました。記録は残っています`, `Public sharing has ended. ${n} of your clears are private again. Nothing was deleted`)); }
}

/* ---------- 知り合いに動画を渡す ---------- */
const sendStep = (v, text, n) => { if (view !== v) throw new Error('closed'); v.sent = n; if (v.send !== text) { v.send = text; drawKeep(); } else { const b = $('#sendbar'); if (b) b.style.width = `${Math.round(n * 100)}%`; } };
const b64Of = blob => new Promise((ok, ng) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = ng; r.readAsDataURL(blob); });
/* 動画を小さくして送る。on が false なら、送った動画を取り下げる。うまくいかなくても、記録そのものは見せたままにする */
async function filmSend(v, c, on) {
  if (!on) { if (!await hubSend({ nofilm: c.hub })) return false; delete c.film; store(); return true; }
  const small = L('動画を小さくしています', 'Making the video smaller');
  try {
    sendStep(v, small, 0); const file = await filmGet(c.id); if (!file) { toast(L('この端末に動画がありません。記録は見せました', 'The video is not on this device. The clear was shared without it')); return false; }
    const s = await shrinkFilm(file, c.video.a, c.video.b, n => sendStep(v, small, n)); if (!s) { toast(L('この端末では動画を小さくできませんでした。記録は見せました', 'This device could not make the video smaller. The clear was shared without it')); return false; }
    sendStep(v, L(`動画を送っています（${mb(s.blob.size)}）`, `Sending the video (${mb(s.blob.size)})`), 1);
    const r = await hubCall({ dev: myId(), film: { id: c.hub, d: Math.max(1, Math.round(s.d)), data: await b64Of(s.blob) } });
    if (!r.ok) { toast(r.why === 'films' ? L('見せられる動画の数を超えています。古い記録の動画を外してください', 'You are sharing too many videos. Turn off the video on an older clear') : r.why === 'full' ? L('今は動画を置く場所がいっぱいです。記録は見せました', 'There is no room for videos right now. The clear was shared without it') : L('動画を送れませんでした。もう一度押してください', 'Could not send the video. Please try again')); return false; }
    c.film = { s: s.blob.size, d: Math.round(s.d) }; store(); groupGet(true); return true;
  } catch (e) { if (view === v) toast(L('動画を送れませんでした。電波を確かめて、もう一度押してください', 'Could not send the video. Check your connection and try again')); else toast(L('途中で閉じたので、動画は送っていません', 'You closed it, so the video was not sent')); return false; }
}
/* 知り合いの動画を受け取って見る。受け取った動画は、アプリを閉じるまで覚えておく */
const gotFilms = new Map();
async function filmSeen(id) {
  const g = groupNow(), c = (crowd.groups[g?.code] || []).find(x => x.id === id); if (!c?.film) return; const key = id + c.film.v, name = `${stageName(c)} ${c.no}`;
  open(name, v => v.url ? `<video class="shot" src="${v.url}" controls playsinline autoplay></video>` : `<div class="busy" role="status"><p>${L('動画を受け取っています', 'Getting the video')}</p><div class="prog"><i id="sendbar" style="width:0"></i></div></div>`, {}); const v = view;
  try {
    let b = gotFilms.get(key); if (!b) {
      const parts = []; let n = 0, size = 1; while (n < size) { const r = await hubCall({ dev: myId(), play: id, code: g.code, from: n }); if (view !== v) return; if (!r.ok || !r.data) throw new Error(r.why); const x = Uint8Array.from(atob(r.data), q => q.charCodeAt(0)); if (!x.length) throw 0; parts.push(x); n += x.length; size = r.size; const bar = $('#sendbar'); if (bar) bar.style.width = `${Math.round(n / size * 100)}%`; }
      b = new Blob(parts, { type: 'video/mp4' }); gotFilms.set(key, b);
    }
    v.url = URL.createObjectURL(b); drawSheet();
  } catch (e) { if (view !== v) return; close(); toast(e?.message === 'none' ? L('この動画は、もう見られません', 'This video is no longer available') : L('動画を受け取れませんでした。もう一度押してください', 'Could not get the video. Please try again')); }
}
/* 名前を入れている間は描き直さず、下の見本の名前だけを変える */
document.addEventListener('input', e => { if (e.target.id !== 'byname' || !view) return; view.by = e.target.value; const b = $('#sheet .by b'); if (b) { b.textContent = cleanBy(view.by) || L('名前なし', 'No name'); b.parentElement.classList.toggle('muted', !cleanBy(view.by)); } });
document.addEventListener('focusout', e => { const v = view; if (e.target.id === 'byname') setTimeout(() => { if (v?.wait && view === v && !v.send && document.activeElement?.id !== 'byname') { v.wait = false; drawKeep(); } }, 350); });
document.addEventListener('change', e => { if (e.target.id === 'scfilm' && view) { view.filmOff = !e.target.checked; drawKeep(); } });
