/* 表示の言語。端末の言語に合わせ、メニューで変えられる */
'use strict';
/* 開発版（/dev/ に置いたもの）は、本番と同じ住所の中にあるので、保存する場所の名前を分ける。
   最初に開いたときだけ、本番に入れてある内容を写して始める。本番の内容には書き込まない */
const DEV = typeof location !== 'undefined' && /\/dev\//.test(String(location.pathname)), PRE = DEV ? 'afk-dev' : 'afk-board';
if (DEV) try {
  if (!localStorage.getItem('afk-dev.v1')) for (const k of ['v1', 'lang', 'faces', 'skins']) { const v = localStorage.getItem('afk-board.' + k); if (v !== null) localStorage.setItem('afk-dev.' + k, v); }
} catch { /* 保存が使えないか、空きがない。空の状態で始める */ }
const LANG = (() => {
  try { const v = localStorage.getItem(PRE + '.lang'); if (v === 'ja' || v === 'en') return v; } catch { /* 保存が使えない */ }
  return typeof navigator !== 'undefined' && navigator.language && !/^ja/i.test(navigator.language) ? 'en' : 'ja';
})();
const L = (ja, en) => LANG === 'en' ? en : ja;
if (typeof document !== 'undefined') document.documentElement.lang = LANG;

/* データの中では日本語の名前を目印に使い、見せるときだけ訳す */
const FAC_EN = { 'セレスチアル': 'Celestial', 'カタストロフ': 'Hypogean', 'ボイドビジター': 'Dimensional', 'ブライト': 'Lightbearer', 'ヴェルディア': 'Wilder', 'ババリア': 'Mauler', 'グレイブボーン': 'Graveborn', '幻霊': 'Phantimals', '追加': 'Custom' };
const facName = f => L(f, FAC_EN[f] || f);
const NAME_EN = { Grizzle: 'Grezhul', 'spirit-matter': 'Wedge of Matter', 'spirit-power': 'Wedge of Power', 'spirit-graveborn': 'Plague Creeper', 'spirit-lightbearer': 'Gervan', 'spirit-mauler': 'Crystal Beetle', 'spirit-wilder': 'Seralyth' };
const enName = id => NAME_EN[id] || id;

/* 線だけの小さな絵。文字の代わりに使う */
const SVGS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  hex: '<path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z"/><path d="M8.5 12h7M12 8.500v7"/>',
  board: '<path d="M7 3.500l4 2.300v4.600l-4 2.3-4-2.300V5.800zM17 3.500l4 2.300v4.600l-4 2.3-4-2.300V5.800zM12 12l4 2.300v4.600l-4 2.3-4-2.300v-4.600z"/>',
  mark: '<path d="M6 3.500h12v17l-6-4.5-6 4.500z"/>',
  person: '<circle cx="12" cy="8" r="4.2"/><path d="M4 20.500c.6-4.3 3.7-6.5 8-6.500s7.4 2.2 8 6.5"/>',
  box: '<path d="M4 8v12h16V8M3 4h18v4H3zM10 12h4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.1"/>',
  lock: '<path d="M5 10.500h14V21H5zM8 10.500V7.500a4 4 0 0 1 8 0v3M12 14.500v2.500"/>',
  group: '<circle cx="9" cy="8.500" r="3.700"/><path d="M2.500 20c.4-4 2.800-6 6.500-6s6.100 2 6.500 6M15.500 5.200a3.700 3.700 0 0 1 0 6.600M18 14.600c2 .8 3.200 2.600 3.500 5.400"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.7 4 5.7 4 9s-1 6.3-4 9c-3-2.7-4-5.7-4-9s1-6.3 4-9z"/>',
  camera: '<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13.5" r="3.7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: '<path d="M5 12h.1M12 12h.1M19 12h.1" stroke-width="3.5"/>',
  share: '<path d="M12 15V3.500M7.5 7.5 12 3l4.5 4.500M5 12v8.500h14V12"/>',
  sword: '<path d="M5 3l11.5 11.500M19 3 7.5 14.500M4 14l6 6M20 14l-6 6M4 21l3-3M20 21l-3-3"/>',
  turn: '<path d="M4.500 11A7.700 7.700 0 0 1 18 7.200L20 9.500M20 4v5.500h-5.500M19.500 13A7.700 7.700 0 0 1 6 16.800L4 14.500M4 20v-5.500h5.500"/>',
  swap: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
  trash: '<path d="M4 6.500h16M9 6V3.500h6V6M6 6.500l1 14h10l1-14"/>',
  text: '<path d="M4 5h16M4 10h16M4 15h10M4 20h7"/>',
  fresh: '<path d="M20 5v5h-5M20 10a8.3 8.3 0 1 0 .3 4"/>',
  tap: '<path d="M9 12V5.500a1.8 1.8 0 0 1 3.6 0V11l5.2 1.200c1.3.3 2 1.4 1.8 2.700l-.9 5.600H10.500L5.5 14.500c-1-1.3.6-3 2-2z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  undo: '<path d="M8 4 4 8l4 4"/><path d="M4 8h10a6 6 0 0 1 0 12H8"/>',
  back: '<path d="M15 4.5 7.5 12l7.5 7.5"/>',
  jshield: '<path d="M12 3l7.500 2.800v5.700c0 4.700-3 7.700-7.500 9.500-4.500-1.800-7.500-4.800-7.500-9.500V5.800z"/><path d="M12 7v10M8 11h8"/>',
  jheart: '<path d="M12 20C6 15.700 3.500 12.500 3.500 9A4.400 4.400 0 0 1 12 7.500 4.400 4.400 0 0 1 20.500 9c0 3.500-2.500 6.700-8.500 11z"/>',
  jstar: '<path d="M12 2.500l2.500 7 7 2.500-7 2.500-2.500 7-2.500-7-7-2.500 7-2.500z"/>',
  jdagger: '<path d="M20.500 3.500 10 9.500l4.500 4.500zM7.500 9l7.500 7.500M10.500 13.500 4 20"/>',
  jbow: '<path d="M7 3c8.500 2.500 8.500 15.500 0 18M7 3v18M3 12h17.500M16.500 8l4 4-4 4"/>',
  wedge: '<path d="M6 3h12v7H6zM6 14h12v7H6z"/><path d="M12 4.800v3.400M12 15.800v3.400" stroke-width="3.400"/>',
  ghost: '<path d="M12 2.500c4.700 0 7.500 3.400 7.500 8V21l-2.500-2-2.500 2-2.500-2-2.500 2L7 19l-2.500 2V10.500c0-4.600 2.800-8 7.500-8z"/><path d="M9.300 10v1.200M14.700 10v1.200" stroke-width="2.800"/>',
  gem: '<path d="M12 21 3.500 9.500 7 4h10l3.500 5.500zM3.500 9.500h17M9 9.500l3 11.500 3-11.500L12 4z"/>',
  copy: '<path d="M9 8.500h11V21H9z"/><path d="M15 8.500V3H4v12.500h5"/>',
  link: '<path d="M10 14a4.300 4.300 0 0 0 6.100 0l3.300-3.300a4.300 4.300 0 0 0-6.100-6.100L11.500 6.400"/><path d="M14 10a4.300 4.300 0 0 0-6.100 0l-3.300 3.300a4.300 4.300 0 0 0 6.100 6.100l1.800-1.800"/>',
  clock: '<path d="M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17z"/><path d="M12 7.500V12l3.200 2"/>',
  two: '<path d="M5 5l7 7-7 7M12.500 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  star: '<path d="M12 3l2.700 5.800 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.800z"/>',
  peak: '<path d="M2.500 20 9.500 8.500l4 6.500 2.500-3.500 5.500 8.500z"/><path d="M9.500 8.500V3l5 1.800-5 1.900"/>',
  play: '<path d="M4 5h16v14H4z"/><path d="M10 9.200v5.600l4.800-2.800z"/>',
};
const svg = (n, size = 22) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVGS[n]}</svg>`;
