/* 編成画面（「戦闘」を押す前）から、だれがどのマスにいるかを読む。画像も動画も、この端末の中だけで見る。
   マップの写り方はどのステージも同じなので、マスの位置は決まっている。英雄の頭の上の「Lv.」の札を探し、
   札の真下のマスを、その英雄の場所とする。だれかは、勝利画面で読んだ英雄と、札の勢力の印から決める。
   同じ勢力が2体いて決めきれないときは、選んでもらう。 */
'use strict';
const PLH = [84.515, -10.9572, 87.6979, 0.584193, 69.7617, 815.244, 0.000312952, -0.0172686, 1];   // マスの位置（半マス、行）→ 画面の位置（幅 1320）
const plAt = (x, r) => { const w = PLH[6] * x + PLH[7] * r + PLH[8]; return [(PLH[0] * x + PLH[1] * r + PLH[2]) / w, (PLH[3] * x + PLH[4] * r + PLH[5]) / w]; };
const PLLV = 'IyIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg4ODg8ODw8PDw8PDg4ODg4ODg4ODg4ODg4OER8+WSspRkxOTkAeDw4ODg4ODg4ODg4ODi5wosq7UjR2o8Cwgz0UDQ4ODg4ODg4ODg4OPpDQ/dNaGjqRyqFRIw4NDg4ODg4ODg4ODg4TL5v41FoaLYG5kEMYDRAZICEgHSEhIRgODg4gkfbUWiEwgLiPRBgNHWSZpZRylaScUgoODiGR9tRaJzKBuI9EGA0VYM/+xmuw98JCAw4OIZH21FwoMoC4j0QYDQ4Zhe/IR5LeXgALDg4gkfbUXSoxgLiPRBgNDhVW1OuWxrIhCg4ODiCR9tRdLTSBuI9EGQ8kQD2j9drgcwAPDw8PIJH21F0wNoO5kEclMniPOW/n/805DRgfFhIlk/jYXDZMnNKvgXiZxIMhPb38pRwXSn07I1ey/vKNUH+jvbSrrLWmPxIjgcmOHRdnwVI0kcTb3Lo2Pjs8PDw8PDASExkzRjMSFjBPIiBHTk1NTBsTDw4ODg4ODxIVFhURDxMWFBERFBMQEBAQIiAfHh0dHRgiGhcZJSgnIxobFxgdHx8eHh87PTo1MD1MNTwwQD48RkdIRUJBODc6OTtCOQ==';   // 「Lv.」の文字の形（26×20、明るさだけ）
/* 画像の明るさを、2画素ずつまとめた表にする */
function plLight({ data: d, width: w, height: h }, y0, y1) {
  const W = w >> 1, H = (y1 - y0) >> 1, g = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const Y = y0 + y * 2 + b; if (Y < 0 || Y >= h) continue; const i = (Y * w + x * 2 + a) * 4; s += Math.max(d[i], d[i + 1], d[i + 2]); } g[y * W + x] = s / 4; }
  return { g, W, H, y0 };
}
/* 幅が 1320 の画像から読む。deep は、画面の縦の長さがちがう端末のために、上下にずらしても探す */
async function scPlace(img, tick = async () => {}, deep = false) {
  if (img.width !== 1320) return null;
  const m = plLight(img, 480, Math.min(img.height, 2000)), n = 26, k = 20, raw = Uint8Array.from(atob(PLLV), c => c.charCodeAt(0)), mean = raw.reduce((a, v) => a + v, 0) / raw.length, t = Float32Array.from(raw, v => v - mean), st = Math.sqrt(t.reduce((a, v) => a + v * v, 0));
  const like = (x, y) => { if (x < 0 || y < 0 || x + n > m.W || y + k > m.H) return 0; let a = 0, b = 0, e = 0; for (let j = 0; j < k; j++) for (let i = 0, o = (y + j) * m.W + x, q = j * n; i < n; i++) { const v = m.g[o + i]; a += v; b += v * v; e += v * t[q + i]; } const z = b - a * a / (n * k); return z > n * k * 60 ? e / Math.sqrt(z) / st : 0; };
  /* マスごとに、札があるはずの場所の近くを見る */
  const look = dy => TILES.map(id => {
    const [cx, cy] = plAt(POS[id].x, POS[id].r), out = { t: id, cx, cy: cy + dy, s: 0, x: 0, y: 0 };
    for (let y = Math.round((cy + dy - 256 - m.y0) / 2); y <= (cy + dy - 218 - m.y0) / 2; y++) for (let x = Math.round((cx - 72) / 2); x <= (cx - 14) / 2; x++) { const s = like(x, y); if (s > out.s) Object.assign(out, { s, x: x * 2, y: y * 2 + m.y0 }); }
    return out;
  }).filter(o => o.s > .68);
  let dy = 0, tags = look(0); await tick();
  if (tags.length < 2 && deep) {
    const spots = []; for (let y = 0; y + k <= m.H; y += 2) { if (y % 40 === 0) await tick(); for (let x = 0; x + n <= m.W; x += 2) { const s = like(x, y); if (s > .5) spots.push([x * 2, y * 2 + m.y0]); } }
    const votes = {}; for (const [x, y] of spots) for (const id of TILES) { const [cx, cy] = plAt(POS[id].x, POS[id].r); if (x > cx - 72 && x < cx - 14) { const v = Math.round((y - cy + 238) / 12) * 12; (votes[v] ||= new Set()).add(id); } }
    for (const [v] of Object.entries(votes).filter(([v, s]) => s.size > 1 && Math.abs(v) < 420).sort((a, b) => b[1].size - a[1].size).slice(0, 6)) { const l = look(+v); await tick(); if (l.length > tags.length) { tags = l; dy = +v; } }
  }
  if (tags.length < 2) return null;
  /* マスの色で、味方と敵を分ける。味方は白っぽい黄か緑、敵は赤 */
  const { data: d, width: w, height: h } = img, side = o => {
    const p = POS[o.t]; let red = 0, mine = 0, c = 0;
    for (let s = .3; s < 1; s += .09) for (let i = 0; i < 6; i++) for (let q = 0; q < 1; q += .125) {
      const C = [[0, -2 / 3], [1, -1 / 3], [1, 1 / 3], [0, 2 / 3], [-1, 1 / 3], [-1, -1 / 3]], a = C[i], b = C[(i + 1) % 6], [X, Y] = plAt(p.x + (a[0] + (b[0] - a[0]) * q) * s, p.r + (a[1] + (b[1] - a[1]) * q) * s).map(Math.round); if (X < 0 || X >= w || Y + dy < 0 || Y + dy >= h) continue;
      const z = ((Y + dy) * w + X) * 4, R = d[z], G = d[z + 1], B = d[z + 2]; c++; if (R > G + 55 && R > B + 45 && Math.abs(G - B) < 45) red++; else if (G >= R - 14 && G > B + 8 && G > 95) mine++;
    }
    return red / c > .1 && red > mine ? 'foe' : mine / c > .06 && mine > red * 3 ? 'ally' : '';
  };
  for (const o of tags) o.side = side(o);
  const mine = tags.filter(o => o.side === 'ally'); if (mine.length < 2 || mine.length > 7) return null;
  return { dy, mine: mine.map(o => ({ t: o.t, x: o.cx, y: o.cy, fac: plFac(img, o) })), foes: tags.filter(o => o.side === 'foe').map(o => o.t), wed: TILES.filter(id => !tags.some(o => o.t === id) && plWedge(img, id, dy)) };
}
/* 戦いの始まり（リプレイでも同じ）から読む。始まってすぐは、だれも動かず、全員の頭の上に体力の帯が出ている。
   味方は緑、敵は赤。戦いの写り方も決まっているので、帯の横の位置からマスが1つに決まる。縦は背の高さで少しずれる */
const plFight = (t, dy) => { const [x, y] = plAt(POS[t].x, POS[t].r), Y = y * 1.02517 - x * .00882 - 38.13; return [x * 1.07537 - y * .00731 - 40.58, Y + dy, 76 + (Y - 1000) * .0122]; };   // まん中の横と縦、帯の半分の長さ
const FIGHTH = 1320 * 1280 / 588;
function scBars(img, dy = (img.height - FIGHTH) / 2) {
  const { data: d, width: w, height: h } = img; if (w !== 1320) return null;
  const runs = [[], []], y0 = Math.max(0, Math.round(680 + dy)), y1 = Math.min(h - 16, Math.round(1800 + dy));
  for (let y = y0; y < y1; y += 2) for (let x = 0, was = -1, s = 0; x <= w; x += 2) {
    const i = (y * w + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], k = x >= w ? -1 : g > 145 && g - r > 18 && g - b > 60 ? 0 : r > 150 && r - g > 100 && r - b > 90 ? 1 : -1;
    if (k === was) continue;
    if (was >= 0 && x - s >= 60) { const o = runs[was].find(o => y - o.y1 <= 4 && Math.abs(o.s - s) < 9 && Math.abs(o.e - x) < 14); if (o) { o.y1 = y; o.n++; o.s = Math.min(o.s, s); o.e = Math.max(o.e, x); } else runs[was].push({ s, e: x, y0: y, y1: y, n: 1 }); }
    was = k; s = x;
  }
  const spots = TILES.map(t => [t, ...plFight(t, dy)]), read = l => {
    const out = {};
    for (const o of l) {
      if (o.n < 3 || o.y1 - o.y0 > 24) continue; const cy = (o.y0 + o.y1) / 2; let best = null;
      for (const [t, x, y, half] of spots) { const a = Math.abs(o.s - x + half), b = Math.abs(o.e - x - half), low = cy - y, q = low > 0 ? low * .6 : -low; if (low < -60 || low > 155 ||   /* 小さい英雄の帯は、低い所に出る */ Math.min(a, b) > 9 || o.e - o.s < 100 && a > 9 && b > 6) continue; const c = Math.min(a, b) + (Math.max(a, b) > 14 ? 8 : 0) + (a > 9 ? 6 : 0) + q * .2;   /* 帯の右側が隠れることは少なく、左は前の帯に隠れることがある */ if (!best || c < best.c) best = { t, x, y: cy, c, full: Math.max(a, b) < 12 }; }
      if (best && (!out[best.t] || out[best.t].c > best.c)) { let on = 0; for (let y = o.y1 + 3; y < o.y1 + 12; y++) for (let x = Math.round(best.x) - 74; x < best.x - 64; x++) { const i = (y * w + x) * 4; if (Math.min(d[i], d[i + 1], d[i + 2]) > 125 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 90) on++; } out[best.t] = { ...best, up: on > 12 }; }
    }
    return out;
  };
  const mine = read(runs[0]), foes = read(runs[1]); /* ほかの画面の緑や赤と取り違えないように、両端まで合う帯が続けてあるときだけ戦いとみなす */
  const full = k => Object.values(k).filter(o => o.full).length; return full(mine) > 1 && (full(mine) + Math.min(2, full(foes)) > 3 || Object.keys(mine).length > 3) ? { mine, foes } : null;
}
/* 何コマか重ねて、2コマ以上で見えたマスだけを使う。動き出した英雄を別のマスと取り違えないように、始まりの0.2秒より後に初めて出たものは使わない。
   力の線がほとんど見えないものは、幻霊かもしれない */
function plVote(list) {
  const need = list.length > 2 ? 2 : 1, sum = k => { const n = {}; for (const f of list) for (const [t, o] of Object.entries(f[k])) { if (!n[t] && f.at > .25) continue; (n[t] ||= { t: +t, x: o.x, y: o.y, n: 0, up: 0 }).n++; n[t].up += o.up * (need > 1 ? 1 : 9); } return Object.values(n).filter(o => o.n >= need).sort((a, b) => b.t - a.t); };
  const mine = sum('mine'), foes = sum('foes').filter(o => !mine.some(m => m.t === o.t)).map(o => o.t); return mine.length > 1 && mine.length < 10 ? { mine, foes } : null;
}
/* 札の左の印から勢力を読む。印のまん中の 9×9 の色を、見本と比べる。はっきりしなければ空 */
const PLMARKS = {
  'セレスチアル': ['9fb28uzV+M9X/OWm9vn367Rg9NWm+OGr+9Nc+tuG8OHF7rBg7+7s7MaQ66go9MNI+Nqc+dBm7Kgs7J0/+/Lq/PPo9dug9MEg+c0z+ea9+dd09sAd9cVn8eHL/cqC+shl++KL+u+t+/jt+u7O+uea+s97975e8NK2+bp2+sBR+813/O7V+9ih+r5Z+L9t+M2d5+3669nN7qpH+8JJ/d+t/tJs96028ceK8vf577+m7LN19s57+9iO+s967sFy7Ll26+Xt8+3i/M+L9t237+32', 'oJOEU0M1Sjkrcl1Rq5V5yrty5c+Jn49GkH83wKZh07dp2Lpr9/C2za9c1bA92sht2slw3b9XxKFB27Vf+eW79t6p5MBs7MJA6td479x/6spX2bJK6cBj8d2l2ruX7MaJ/9p2++CU/uSX/dN698lf6r1I18WE3sCV5L977sRf9NuE+N6H7cFl6bpT7sda3s2T9+Su0q5hyJo269Nq7tZt4bVWy5w69dV1//PF0bGA5rZ36taD4s988cqL37N04LV59ea+49qc2tCS9t6v+N21'],
  'ブライト': ['L1x6RWx5s5mEUGN8NlmALVB0K1dxdIx57cmIZneALVh6LVl2ME99K09wP2JyvbeR9eWusLWcLWd9LmB7N2aGXWh9lI2BycOc8uy49vG+8uGqw7CEjpSCWXOCt52Q6cKN9uOr9vC3+Oup+OKT+N2O68+Nr6KOVm2GY3CDpp2R5tSV9+WI5dWFq6SFaXuCWXONZH+aTmeLRmKFqaWF9eqFpaZ9N2KASW+OZYSoe4emZHGSiImM5M+Od4SEXG2McX6en5+/nZqvwrCtnpetnpe5'],
  'ヴェルディア': ['QHd2aayRjN61fc2qSYx+OmBwVoqAldyjmt+olOKzdMGjOW1wMFNjOVhviNCtnOexteq/peSukdqlTIR/MWdqRmh1O1dthdilrO/A1PXgyvLVnOWqU4KENl9pgbmjR2hxgtmoufLIzPbV0/bdouq2W46JXoyJkdewhcakjNusvfHH0PjUzffYmOizf86bi9ujqd7Cndy4md2vv/HL0PLWzvPUneO2l920lNylzfPdx/LVy/LY2vfnzfLXwO3SyOzQxfDY1fjj4Prs4Pnpx+rX', 'TXhjib6hpOC6ismhQYNiN25cfLOdodm9ouG8n9+4a69/JWVND0c6QnlnoNi/pt+8pOK5o+S4hMiVL29WGVVOIlpOSH9sotm+sOnDtPPHuPnLjtKeRIVrKWVdcKicX5aDm9O5t/DKtPPJs/TKis2lW5x+b62Wj8e7hbyomdC2t/DMtPHLs/LKoeK8hcSmks22o9zLmtG7o9rBte3PsezMse3MpOG/oNe8pdfAxvjru/XduPTXvfnbtO/SuO7Ru+7UsObQwPPdy/vos+fPqtvC'],
  'ボイドビジター': ['RFaEQ0eDXVSReXO/aYfkVH6fSE6PaVWinluwiFafX1+nZXfRXnaQTFiJUFCUaEmSeVtya15mR0BnRDxzT0KAko1xZF9tRT93fXZpzLRu0rlokIhjSkdtYldw08l1uKdrZUtt1NBd65qw84bF1MBneHBspqNztry1d2x5Tz11palr3LeB4q2LqqBnR013a3CBoKrncXKhWFmETlR0Y2ZtdnJyhGWWX2ifcX+jqaThkJfXf3+4eW6goXKylHSzhH+yzMT7u7n0wLHqw6HTs5/H'],
  'ババリア': ['xKt5gXlhSkItVkIsnYNg9uSO9OeZtpRmkW1EmHZPv5tu9dWk069m/eCT0MB33bWG9tGk6Mebv5Rl5raG6sWfrn9S8MqZv61388OX/96x+eCs051s3Z1w4bampm4t8MJ70rdxyaRs9tSg+Myj0ppx6K+D4LlywYc/8cR29NyQuppfyqVv46qD6bGK+tuw5cBn3a5l4Ldl+OOR5cuCu5pUyaFi+Nmm9tyt5sF30rJ5x6dt8tac4cCG48KL6MiYu5pupIBetpRp372R5syctZtu'],
  'カタストロフ': ['Mgw2NhIrRw0xSA41LRI8hkyffDmMjECRex9ykDOFhzmJgUiTYUCVfU+gl1OoqEums0aitUikp0mhjUeaczuLayyQUjWAjEuewlOy6WzP01a5qTqaeyR+ayN6ezSYQidyg0Oa5XXe/YHu8X7snC6YYwtxfzeXlFCzeVypnFy1xlrD7nTj3GTTtku2lUGnkUyteFepilaqo2C5ok+sq0mwvFjBqlO4kVS1fUuoMyVmSzB3mW+9vmzGsV24Zi2CVy16IiFbWkyOrmu7dS9/Oxhh', 'LxBTWDl8Y0R/RiZhORZSXDqIbDaFnluqo1ali0OTazSEeUyojFS6imO5lE+npUqjvlOxs1GtkUypg0q0ajiday+VgEyllEuot12/xlzBtVC0lD+fdjmkdj2lYSKJXiqDkEak34Xm6oXnuVS4ZRJvWR6Hdz2ljUmxe0egmU+t0nna8IzuvFe7eCaCcjagg0mwl2K5kGa2rWe/rlSyvFK0tVCwrVizm13GilW8WTWBkFKmt2fBrlWxqVWwdzWKbTmdSyFtm2e4n3C/XjiGIRZd'],
  'グレイブボーン': ['TVhDQ045MDsnLz0sQFJDXWlSSlc8S1c8PUovNEQtTmJMXnZjSlg/QU4xanZRrryVtsWcjqB2XG5KR1g9Z3NgPU0zWmlJwtKopreIlKZ3xNemnbCGQFIyRFA6Okswh5h24PLEcYVRVGgzyt6ptsmcOkwpNUApOkswdYdl2+2/oLSBhJhky9+qmayAMUQhT1tER1c/P1AxjJ5yw9amxNemtMaUXG5ERlY2ZnFcSVlAV2lCTF44U2Y/VmU6Slk0TVtBYXFjTV5JTl9JZ3FcX2lW', 'Wl5RaW9fbnRjaW9eVlxMUE9EZGpcT1Y+OEEmV2BFX2hRVV1OXFtUT1RGUFlJcHxWgI1gdYJVS1g1T1lIXmhZUVlOPUk1gJNpvM2Qr8B7wtSOhJVaL0AXU2NQS1RJO0o1qr2QrL5+cYM7vM2Fv9GTOUsfSFhFTFVLQE45prmMusyLgZNKwtSKtcaHP04iTlpMWF9SR1NBZnlbtMiVvdGXscWLZ3lJQVE0YGpcW2ZWSFlHWm5KYHZKWG5CUmZDX29eTl5JVWpSR19FU2tRT2VN'],
};
function plFac(img, o) {
  const N = 9, R = 13, on = []; for (let i = 0; i < N * N; i++) if (Math.hypot(i % N - 4, Math.floor(i / N) - 4) < 4.6) on.push(i);
  const flat = l => { const m = [0, 0, 0]; l.forEach((v, i) => { m[i % 3] += v / on.length; }); return l.map((v, i) => v - m[i % 3] * .35); };
  plFac.looks ||= Object.entries(PLMARKS).flatMap(([f, l]) => l.map(s => [f, flat(Array.from(atob(s), c => c.charCodeAt(0)))]));
  const best = {};
  for (let dx = -38; dx <= -22; dx += 2) for (let dy = 14; dy <= 22; dy += 2) {
    const x = o.x + dx, y = o.y + dy; if (x < R || y < R) continue;
    const s = scShrink(img, N, N, x - R, y - R, x + R, y + R), p = flat(on.flatMap(i => [s[i * 4], s[i * 4 + 1], s[i * 4 + 2]]));
    for (const [f, q] of plFac.looks) { let d = 0; for (let i = 0; i < p.length; i++) d += Math.abs(p[i] - q[i]); d /= p.length; if (d < (best[f] ?? 999)) best[f] = d; }
  }
  const l = Object.entries(best).sort((a, b) => a[1] - b[1]); return l.length > 1 && l[0][1] < 25 && l[1][1] - l[0][1] > 5 ? l[0][0] : '';
}
/* 楔の柱。上に付いた太陽の形の印を、見本と比べる */
const PLWEDGE = ["iVxDoFUywYI8lEwjclMseHoqh1odvHFLs4ZCvXxWi1sZgW4gd2RMwqdBqYFFpHtfnoJZf145wplJwZo3Xz0igUwZrGshcFY12Mqk+eW+48ujf146l2M8dTcK3Zk1d0MNtZF679+uw6yE9N64o4hpe1o0y4Myo3JEjEobkYFf+uax79aj+eOwyq+PiGc1r2I3X0MproQxn3s00KmTzKOLwZ2FlnI9q4kYh1s0xb9XzY0/iE4nfT8XkFwu1LBawqY5hmIrtGtD5J1ZrnU7dFEy", "dk01qmk7xnEkhD8paEg1fl4ZoF44voJNsINOrGxNjmISf3IriVwl2a9Fj2YruYxbk29XgltA5MBSlmYeTywYwGUbiFwjpINf/OC0/uXD1a2OdFMroGgvVxwDzJY4YDYe4sCs89Wx3r+Z7c6adVdCsntCvWU90oE2WCwV3L2b+d228New/eW5ooRltnlDfEcsrVgmmGohuY5r17WY27mcsI9un3cYqWsvWVFE2sI9pWsxeUAfdz8dkmlG6c1Fh3UcfV0zwoFP0YtXn29HYFUu"];
function plWedge(img, id, dy) {
  const N = 9, R = 28, on = []; for (let i = 0; i < N * N; i++) if (Math.hypot(i % N - 4, Math.floor(i / N) - 4) < 4.6) on.push(i);
  const flat = l => { const m = [0, 0, 0]; l.forEach((v, i) => { m[i % 3] += v / on.length; }); return l.map((v, i) => v - m[i % 3] * .35); }, [cx, cy] = plAt(POS[id].x, POS[id].r);
  plWedge.looks ||= PLWEDGE.map(s => flat(Array.from(atob(s), c => c.charCodeAt(0))));
  for (let dx = -14; dx <= 10; dx += 3) for (let b = -224; b <= -206; b += 3) {
    const x = cx + dx, y = cy + dy + b; if (x < R || y < R || x + R > img.width || y + R > img.height) continue;
    const s = scShrink(img, N, N, x - R, y - R, x + R, y + R), p = flat(on.flatMap(i => [s[i * 4], s[i * 4 + 1], s[i * 4 + 2]]));
    if (plWedge.looks.some(q => { let d = 0; for (let i = 0; i < p.length; i++) d += Math.abs(p[i] - q[i]); return d / p.length < 25; })) return true;
  }
  return false;
}

/* ---------- だれがどこか ---------- */
/* 双子は2マスに立つので、2人に分けて置く */
const placed = c => [...c.team, c.help].filter(Boolean).flatMap(h => h === 'Twins' ? ['Elijah', 'Lailah'] : [h]);
const cleanAt = (at, who) => { const seen = new Set(), out = {}; for (const [t, h] of Object.entries(obj(at))) if (TILES.includes(+t) && who.includes(h) && !seen.has(h)) { seen.add(h); out[+t] = h; } return out; };
const cleanTiles = l => [...new Set((Array.isArray(l) ? l : []).filter(t => TILES.includes(t)))];
/* 結果の一覧は、マスの番号の大きい順に並んでいる（分かっている配置11回分で、全部そうだった）。
   一覧の順、勢力の印、もう選んだ英雄の全部に合う並び方を数え上げる。双子の片方（ライラ）と幻霊は一覧に出ないので、どこにいてもよい */
function placeWays(v) {
  const c = v.c, tiles = v.tiles, order = v.order; if (!tiles || !order || order.some(h => !h) || [...order].sort().join() !== [...c.team, c.help].filter(Boolean).sort().join()) return null;
  const twin = order.includes('Twins'), names = order.map(h => h === 'Twins' ? 'Elijah' : h), more = tiles.length - names.length - twin; if (more < -1 || more > 3) return null;
  /* 編成から出るはずの幻霊の数。読んだ数と合わないときは、1体見えていない場合も数えて、決めつけない */
  const due = tiles.every(o => o.lv) ? 0 : plDue(names), out = [];   // 「Lv.」の札は英雄だけに付く
  let still = 0;   // 幻霊は、力の線がいちばん見えないものから選ぶ。1コマだけなら、ほかの光が重なったものとみなす
  const power = o => Math.max(0, o.up - 1);
  const go = (i, k, left, lai, at, miss) => {
    if (miss && k < names.length) go(i, k + 1, left, lai, at, miss - 1);
    if (i === tiles.length) { if (k === names.length && !left && !lai && !miss) out.push(at); return; }
    const o = tiles[i], was = c.pos[o.t], put = h => (!o.fac || facOf(h) === o.fac) && (was ? was === h : !Object.values(c.pos).includes(h));
    if (k < names.length && put(names[k])) go(i + 1, k + 1, left, lai, { ...at, [o.t]: names[k] }, miss);
    if (lai && put('Lailah')) go(i + 1, k, left, false, { ...at, [o.t]: 'Lailah' }, miss);
    if (left && !was && !o.fac && power(o) <= still) go(i + 1, k, left - 1, lai, { ...at, [o.t]: '' }, miss);
  };
  for (const s of more === due ? [due] : [0, 1, 2, 3]) if (s >= more && s - more < 2) { still = s ? tiles.map(power).sort((a, b) => a - b)[s - 1] : 0; go(0, 0, s, twin, {}, s - more); }
  return out.length ? out : null;
}
/* どの並び方でも同じになるマスを決める。残ったら、いちばん絞れるマスを1つだけ聞く */
function placeSort(v) {
  const ways = placeWays(v); if (!ways) return false; const c = v.c; let ask = null;
  for (const o of v.tiles) { const n = {}; for (const w of ways) n[w[o.t]] = (n[w[o.t]] || 0) + 1; const l = Object.keys(n); if (l.length > 1) { const top = Math.max(...Object.values(n)); if (!ask || top < ask.top) ask = { ...o, top, who: l }; } else if (l[0]) c.pos[o.t] = l[0]; else if (!c.wed.includes(o.t)) c.wed.push(o.t); }
  v.spots = ask ? [ask] : []; return true;
}
/* 決めきれる所だけを決める。一覧の順が使えないときは、同じ勢力の英雄と札が1つずつ残っていれば、その英雄 */
function placeFit(v) {
  if (placeSort(v)) return; const c = v.c, open = () => placed(c).filter(h => !Object.values(c.pos).includes(h));
  for (let go = true; go;) {
    go = false; v.spots = (v.spots || []).filter(s => !c.pos[s.t]);
    for (const s of v.spots) { const l = whoAt(v, s), same = v.spots.filter(x => x.fac === s.fac); if (s.fac && l.length === 1 && facOf(l[0]) === s.fac && same.length === 1 || v.spots.length === 1 && l.length === 1 && open().length === 1) { c.pos[s.t] = l[0]; go = true; break; } }
  }
}
const whoAt = (v, s) => { if (s.who) return s.who; const left = placed(v.c).filter(h => !Object.values(v.c.pos).includes(h)), l = left.filter(h => facOf(h) === s.fac); return l.length ? l : left; };

/* 楔は、セレスチアルとカタストロフを合わせて3体いると出る。ほかは、同じ勢力3体で出る幻霊 */
const plSpirit = c => placed(c).filter(h => h !== 'Lailah' && ['セレスチアル', 'カタストロフ'].includes(facOf(h))).length > 2 ? 'wedge' : 'ghost';
/* 配置の図。上が敵側。反転は、開いている箱を閉じずに、出ている図のマスだけを動かす */
let plTurn = false;
const plBar = () => `<div class="cap">${turnBtn('turnplace')}</div>`;
function placeSVG(c, o = {}) {
  clipNo++; const at = c.pos || {}, foes = c.foes || [], wed = c.wed || [];
  const cells = TILES.map(t => {
    const [cx, cy] = XY(t), h = at[t], f = h && faceOf(h), foe = !h && foes.includes(t), w = !h && wed.includes(t), on = h && o.sel === h, p = h && piece(h);
    let g = `<polygon points="${hex(cx, cy, 47)}" fill="${h ? p.color : foe ? '#c2546a' : w ? '#2a3048' : '#39425f'}" stroke="${on ? '#ffd23e' : h ? '#ffffff' : foe ? '#f79bab' : w ? '#ffcf6b' : '#59648a'}" stroke-width="${on ? 8 : h ? 4 : 2}"/>`;
    if (f) g += `<clipPath id="${clipOf(t)}"><polygon points="${hex(cx, cy, 45)}"/></clipPath><image href="${f}" x="${cx - 42}" y="${cy - 56}" width="84" height="96" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipOf(t)})"/>`;
    else if (h) g += label([...p.name].slice(0, 3).join(''), cx, cy, 24, 72, 'fill="#fff" font-weight="700"');
    if (w || foe) g += `<g transform="translate(${cx - 25} ${cy - 25}) scale(2.080)" fill="none" stroke="${w ? '#ffcf6b' : '#ffd9d6'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SVGS[w ? plSpirit(c) : 'sword']}</g>`;
    return `<g style="--x:${630 - 2 * cx}px;--y:${728 - 2 * cy}px"${o.tap ? ` data-a="sttile" data-v="${t}" role="button" tabindex="0" aria-label="${h ? esc(heroName(h)) : foe ? L('敵', 'Enemy') : w ? plSpirit(c) === 'wedge' ? L('楔', 'Wedge') : L('幻霊', 'Phantimal') : L('空き', 'Empty')} ${t}"` : ''}>${g}</g>`;
  });
  return `<svg class="board place${plTurn ? ' turned' : ''}" viewBox="0 0 630 728" ${FONT}${o.tap ? ` role="group" aria-label="${L('配置', 'Placement')}"` : ` role="img" aria-label="${L('配置', 'Placement')}"`}>${cells.join('')}</svg>`;
}
const placeBox = (c, open) => Object.keys(c.pos || {}).length ? `<details class="box"${open ? ' open' : ''}><summary>${svg('board', 18)}${L('配置', 'Placement')}</summary>${plBar()}${placeSVG(c)}</details>` : '';
/* 編成から出るはずの幻霊の数。楔は、セレスチアルとカタストロフを合わせて3体で2つ、ほかは同じ勢力3体で1つ */
function plDue(names) { const n = {}; for (const h of names) if (h !== 'Lailah') { const f = ['セレスチアル', 'カタストロフ'].includes(facOf(h)) ? '楔' : facOf(h); n[f] = (n[f] || 0) + 1; } return Object.entries(n).reduce((a, [f, k]) => a + (k > 2 ? f === '楔' ? 2 : 1 : 0), 0); }
/* 次に置くもの。何も読めていないときは、1体目から順に、マスを押すだけで置いていける。'@' は幻霊 */
const plNext = c => placed(c).find(h => !Object.values(c.pos).includes(h)) || (c.wed.length < plDue(placed(c)) ? '@' : '');
const plSel = v => v.psel || (!Object.keys(v.c.pos).length && !v.spots?.length ? plNext(v.c) : '');
/* 直す画面。英雄を押してから、マスを押す */
function placeField(v) {
  const c = v.c, who = placed(c); if (!who.length) return ''; placeFit(v); const sel = plSel(v), due = Math.max(plDue(who), c.wed.length), ghost = plSpirit(c) === 'wedge' ? [svg('wedge', 20), L('楔', 'Wedge')] : [svg('ghost', 20), L('幻霊', 'Phantimal')];
  const wait = !!v.tiles && !!v.order?.some(h => !h), ask = (wait ? [] : v.spots || []).map((s, i) => `<div class="seen"><img src="${s.img}" alt="${L('編成画面の英雄', 'Hero on the board')}"><div><p class="small">${L('この英雄はだれ？', 'Who is this?')}</p><div class="offs">${whoAt(v, s).map(h => h === '' ? `<button type="button" class="chip pick" data-a="stwho" data-v="${i}|">${svg('ghost', 18)}${L('幻霊', 'Phantimal')}</button>` : `<button type="button" class="chip pick" data-a="stwho" data-v="${i}|${esc(h)}">${medal(h)}${nameHTML(shortName(h))}</button>`).join('')}</div></div></div>`).join('');
  return `<details class="box" data-k="stplace"${v.popen || ask ? ' open' : ''}><summary>${svg('board', 18)}${L('配置', 'Placement')}</summary>${ask}<div class="offs who">${who.map(h => `<button type="button" class="chip pick${Object.values(c.pos).includes(h) ? ' in' : ''}" data-a="stsel" data-v="${esc(h)}" aria-pressed="${sel === h}">${medal(h)}${nameHTML(shortName(h))}</button>`).join('')}${due ? `<button type="button" class="chip pick${c.wed.length >= due ? ' in' : ''}" data-a="stsel" data-v="@" aria-pressed="${sel === '@'}">${ghost[0]}${ghost[1]} <small class="num">${c.wed.length}/${due}</small></button>` : ''}</div>
    <p class="small plhint">${wait ? L('先に、上の英雄を選んでください。並びは自動で入ります', 'Choose the hero above first. The placement then fills in') : sel ? L(`<b>${sel === '@' ? ghost[1] : nameHTML(shortName(sel))}</b>のいたマスを押す`, `Tap the tile of <b>${sel === '@' ? ghost[1] : nameHTML(shortName(sel))}</b>`) : `<span class="muted">${L('動かすときは、英雄を押してからマスを押す', 'To move one, tap a hero, then a tile')}</span>`}${wait || Object.keys(c.pos).length ? '' : `<span class="muted">${L('。空のままでも残せます', '. You can leave this empty')}</span>`}</p>${plBar()}${placeSVG(c, { tap: true, sel })}</details>`;
}
const placeAct = {
  turnplace: () => { plTurn = !plTurn; document.querySelectorAll('.board.place').forEach(b => b.classList.toggle('turned', plTurn)); },
  stsel: h => { keepStage(); view.popen = true; view.psel = view.psel === h ? '' : h; drawKeep(); },
  sttile: t => {
    keepStage(); const v = view, c = v.c, h = c.pos[t]; v.popen = true; v.psel = plSel(v);
    if (v.psel === '@') {
      v.tiles = null; if (c.wed.includes(+t)) c.wed = c.wed.filter(x => x !== +t); else if (h) { v.psel = h; return drawKeep(); } else { c.wed = [...c.wed, +t].slice(-Math.max(1, plDue(placed(c)))); c.foes = c.foes.filter(x => x !== +t); }
      v.psel = c.wed.length < plDue(placed(c)) ? '@' : ''; return drawKeep();
    }
    if (!v.psel && c.wed.includes(+t)) { v.psel = '@'; return drawKeep(); }
    if (!v.psel) { if (h) v.psel = h; else return toast(L('先に英雄を選んでください', 'Pick a hero first')); return drawKeep(); }
    if (h === v.psel) { delete c.pos[t]; v.psel = ''; v.tiles = null; return drawKeep(); }   // 同じマスをもう一度押すと外れる
    v.tiles = null;   // 手で動かした後は、読んだ順で上書きしない
    const from = Object.keys(c.pos).find(x => c.pos[x] === v.psel); if (from) { delete c.pos[from]; if (h) c.pos[from] = h; } c.pos[t] = v.psel; c.foes = c.foes.filter(x => x !== +t); c.wed = c.wed.filter(x => x !== +t);
    v.psel = from ? '' : plNext(c); drawKeep();
  },
  stwho: x => { keepStage(); const [i, h] = x.split('|'), v = view, s = v.spots[+i]; v.popen = true; if (h) v.c.pos[s.t] = h; else { v.c.wed.push(s.t); v.tiles = v.tiles.filter(o => o.t !== s.t); } drawKeep(); },
};
