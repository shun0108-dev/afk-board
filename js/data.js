/* マップと英雄のデータ。新しい英雄やマップは、ここに足す。 */
'use strict';

/* アプリの中で使う版の数。更新の知らせと、端末の内容を残す仕組みが見る。直して公開するたびに1つ増やし、sw.js の番号と同じにする（tools/check.js が確かめる）。
   使う人に見せる番号（1.1.2 など）は js/log.js */
const VERSION = 59;
/* 目印（id）を変えたときの対応表。{ 前の目印: 今の目印 }。端末に残っている古い目印を、開いたときに直す。
   例 hero: { Tumble: 'Tamble' } 。一度公開した目印は、消すときも変えるときも必ずここに書く */
const RENAMED = { hero: {}, map: {}, art: {}, mode: {} };

/* マスの並び。上の行ほど敵側。x は半マス単位の横位置、番号は下から数えた 1〜45。
   A1 と A2 は残響を置くマス。どのマップも、この形の中のマスを使う。 */
const ROWS = [
  { x: 7, tiles: [43, 45, null, 'A2'] },
  { x: 4, tiles: [35, 38, 40, 42, 44] },
  { x: 3, tiles: [28, 31, 34, 37, 39, 41] },
  { x: 2, tiles: [21, 24, 27, 30, 33, 36] },
  { x: 1, tiles: [14, 17, 20, 23, 26, 29, 32] },
  { x: 2, tiles: [10, 13, 16, 19, 22, 25] },
  { x: 1, tiles: [5, 7, 9, 12, 15, 18] },
  { x: 2, tiles: [2, 4, 6, 8, 11] },
  { x: 1, tiles: ['A1', null, 1, 3] },
];

/* ally = 味方のマス。敵のマスは点対称（46 から引いた番号）なので書かない。
   names = [日本語, 英語, 前の版で書き出した文字に入っている名前…]。3つ目からは、文字を読むときだけ使う。
   arena- で始まる6つは、ゲームの通常アリーナで選べるマップで、名前もゲームと同じ。通常アリーナではこの6つだけを選べる。
   sa- は殿堂アリーナのマップ。ゲームに名前がないので番号で呼ぶ。番号は変えず、新しいマップはいちばん下に続きの番号で足す。
   使わなくなったマップは消さずに old: true を付ける。選ぶ画面には出ず、保存した編成は開ける。
   buff = 強化マス（味方側だけ書く）。block = 英雄を置けない、色つきのマス。 */
const MAPS = [
  { id: 'arena-1', names: ['アリーナI', 'Arena I'], ally: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 16] },
  { id: 'arena-2', names: ['アリーナII', 'Arena II'], ally: [1, 2, 3, 4, 5, 6, 7, 8, 10, 13], block: [9, 11, 12, 15, 31, 34, 35, 37] },
  { id: 'arena-3', names: ['アリーナIII', 'Arena III'], ally: [1, 2, 4, 5, 7, 9, 13, 14, 16, 21], buff: [21], block: [10, 12, 15, 17, 22, 24, 29, 31, 34, 36] },
  { id: 'arena-4', names: ['アリーナIV', 'Arena IV'], ally: [1, 3, 4, 6, 8, 9, 21, 24, 28] },
  { id: 'arena-5', names: ['アリーナV', 'Arena V'], ally: [1, 2, 3, 5, 8, 10, 11, 14, 16, 18, 21], block: [12, 13, 19, 20, 26, 27, 33, 34] },
  { id: 'arena-6', names: ['アリーナVI・特殊', 'Arena VI (Special)', 'アリーナVI', 'Arena VI'], ally: [1, 2, 3, 5, 7, 9, 12, 15, 18], buff: [2], block: [4, 6, 8, 11, 35, 38, 40, 42] },
  { id: 'sa-1', names: ['マップ1', 'Map 1', 'Supreme Arena I'], ally: [1, 2, 4, 6, 8, 11, 14, 16, 20], buff: [14], block: [5, 10, 17, 21, 25, 29, 36, 41] },
  { id: 'sa-3', names: ['マップ2', 'Map 2', 'Supreme Arena III'], ally: [1, 2, 4, 11, 14, 16, 18, 25], block: [19, 20, 26, 27] },
  { id: 'sa-7', names: ['マップ3', 'Map 3', 'Supreme Arena VII'], ally: [1, 3, 5, 7, 9, 10, 11, 13, 18, 25], block: [2, 4, 6, 8, 14, 15, 17, 22, 24, 29, 31, 32, 38, 40, 42, 44] },
  { id: 'sa-8', names: ['マップ4', 'Map 4', 'Supreme Arena VIII'], ally: [1, 2, 3, 4, 5, 6, 7, 8, 9, 16, 21, 28], buff: [21], block: [14, 17, 22, 24, 29, 32] },
  { id: 'sa-10', names: ['マップ5', 'Map 5', 'Supreme Arena X'], ally: [1, 2, 3, 5, 7, 9, 12, 15, 18], buff: [2], block: [4, 6, 8, 11, 35, 38, 40, 42] },
  { id: 'sa-11', names: ['マップ6', 'Map 6', 'Supreme Arena XI'], ally: [2, 3, 4, 5, 8, 11, 12, 17], buff: [3, 17], block: [6, 9, 16, 23, 30, 37, 40] },
  { id: 'sa-12', names: ['マップ7', 'Map 7', 'Supreme Arena XII'], ally: [1, 4, 7, 8, 11, 16, 18, 25], buff: [4], block: [3, 6, 9, 37, 40, 43] },
  { id: 'sa-13', names: ['マップ8', 'Map 8', 'Supreme Arena XIII'], ally: [1, 3, 4, 6, 8, 17, 21, 24, 28], buff: [28] },
  { id: 'sa-14', names: ['マップ9', 'Map 9', 'Supreme Arena XIV'], ally: [1, 2, 4, 11, 18, 19, 20, 25], block: [9, 12, 13, 15, 17, 22, 24, 29, 31, 33, 34, 37] },
  { id: 'sa-15', names: ['マップ10', 'Map 10', 'Supreme Arena XV'], ally: [2, 3, 5, 7, 8, 11, 15, 18, 22, 25], buff: [2], block: [1, 6, 12, 34, 40, 45] },
  { id: 'sa-16', names: ['マップ11', 'Map 11', 'Supreme Arena XVI'], ally: [1, 2, 3, 4, 6, 8, 10, 11, 13, 17], buff: [1, 17], block: [5, 7, 9, 37, 39, 41] },
];
for (const m of MAPS) m.name = L(...m.names);
const isArena = id => id.startsWith('arena-'), ARENAS = MAPS.filter(m => isArena(m.id)), HALLS = MAPS.filter(m => !isArena(m.id));

/* シーズンの一覧。from はその国の時刻での始まりの日。次のシーズンの日が決まったら1行足すと、その日から自動で切り替わる */
const SEASONS = [
  { n: 8, from: '2026-09-23' },
];
/* 殿堂アリーナの週ごとのマップ（第1、第2、第3）。月曜9時（日本時間）に切り替わる。 */
const WEEKS = [
  { from: '2026-12-28', maps: ['sa-14', 'sa-3', 'sa-12'] },
  { from: '2027-01-04', maps: ['sa-7', 'sa-10', 'sa-16'] },
  { from: '2027-01-11', maps: ['sa-8', 'sa-15', 'sa-3'] },
  { from: '2027-01-18', maps: ['sa-12', 'sa-14', 'sa-11'] },
];

/* ピックアップの期間（日本時間）。新しい英雄が来たら1行足す。期間の間だけ、育成登録の一番上に「ピックアップ中」として出て、終わると自動で消える。
   hero は HEROES の目印。まだ HEROES にない英雄は、足されるまで出ない。過ぎた行は消してよい。 */
const PICKUPS = [
  { hero: 'Grizzle', from: '2026-12-24T18:00', to: '2027-01-14T09:00' },
  { hero: 'Brock', from: '2027-01-08T09:00', to: '2027-01-29T09:00' },
];

/* 勢力の色 */
const FACTIONS = {
  'セレスチアル': '#b57600',
  'カタストロフ': '#7a3fd1',
  'ボイドビジター': '#0b82b3',
  'ブライト': '#d6620a',
  'ヴェルディア': '#1f9150',
  'ババリア': '#cf3b3b',
  'グレイブボーン': '#4b6a8f',
  '幻霊': '#2b2410',
  '追加': '#4d4f5c',
};

const JOBS = { 'サ': 'サポート', 'タ': 'タンク', '魔': 'メイジ', '暗': 'レンジャー', '戦': 'ファイター', '射': 'アーチャー' };

/* [英語名, 日本語名, 職業] 英語名を保存の目印に使うので、後から変えない。 */
const HEROES = {
  'セレスチアル': [
    ['Rolan', 'ローランド', 'サ'],
    ['Alna', 'アルナ', 'タ'],
    ['Elijah', 'エリア', 'サ'],
    ['Lailah', 'ライラ', 'サ'],
    ['Marene', 'ジョリーン', '魔'],
    ['Athalia', 'アタリア', '暗'],
    ['Talene', 'タレン', '魔'],
    ['Dunlingr', 'ドレアル', 'タ'],
    ['Scarlita', 'スケッギョルド', '戦'],
    ['Dionel', 'サジタリス', '射'],
    ['Baelran', 'バハラム', '戦'],
    ['Aliceth', 'アレクシア', '射'],
    ['Aurora', 'アウロラ', '魔'],
    ['Sylphira', 'シルフィス', '暗'],
  ],
  'カタストロフ': [
    ['Aster', 'ネビュラ', '魔'],
    ['Contess', 'カーディス', 'サ'],
    ['Phraesto', 'プルースト', 'タ'],
    ['Gunnar', 'レトゥム', 'タ'],
    ['Mehira', 'メヒラ', '魔'],
    ['Harak', 'ハラック', '戦'],
    ['Reinier', 'エニエ', 'サ'],
    ['Aneva', 'ウェニエル', '戦'],
    ['Berial', 'ベリル', '暗'],
    ['Cryonaia', 'ティスニア', '魔'],
    ['Kulu', 'クルル', '射'],
    ['Saida', 'シーダ', '暗'],
    ['Lamentis', 'ラメンティス', '射'],
  ],
  'ボイドビジター': [
    ['Frieren', 'フリーレン', '魔'],
    ['Himmel', 'ヒンメル', '戦'],
    ['Taichi & Agumon', '太一＆アグモン', '戦'],
    ['Natsu', 'ナツ', '戦'],
    ['Lucy', 'ルーシィ', '魔'],
    ['Pandora', 'パンドラ', 'サ'],
    ['Laios', 'ライオス', '戦'],
    ['Marcille', 'マルシル', '魔'],
    ['Yamato & Gabumon', 'ヤマト＆ガブモン', '魔'],
    ['Sherlock Holmes', 'ホームズ', 'サ'],
  ],
  'ブライト': [
    ['Cassadee', 'カスティー', '魔'],
    ['Vala', 'ヴィラ', '暗'],
    ['Rowan', 'ロワン', 'サ'],
    ['Atalanta', 'アタランテ', '射'],
    ['Temesia', 'テミシア', 'タ'],
    ['Sonja', 'ソニア', '戦'],
    ['Cyran', 'ディアグレス', '魔'],
    ['Perseus', 'ペルセウス', '戦'],
    ['Gwyneth', 'グウィネス', '射'],
    ['Peggy', 'ペギー', 'サ'],
    ['Orion', 'エイドリアン', '戦'],
    ['Thane', 'セイン', '戦'],
    ['Valen', 'ヴァレン', '戦'],
    ['Mirael', 'ミレイル', '魔'],
    ['Marilee', 'メリス', '射'],
    ['Lucius', 'ルシウス', 'タ'],
    ['Korin', 'コリン', '戦'],
    ['Fay', 'フィー', 'サ'],
    ['Walker', 'ウォルク', '暗'],
    ['Sinbad', 'シンドバッド', '暗'],
    ['Lucca', 'ルカ', 'タ'],
    ['Hugin', 'フーキン', 'サ'],
    ['Zanie', 'ゾーヤ', '射'],
    ['Silven', 'シュー', '射'],
    ['Evie', 'イフリー', 'サ'],
    ['Estrilda', 'セリス', '暗'],
  ],
  'ヴェルディア': [
    ['Lily May', 'メイ', '暗'],
    ['Eironn', 'エルロン', '暗'],
    ['Arden', 'アルドン', '魔'],
    ['Tasi', 'タシー', '魔'],
    ['Hewynn', 'イヴォンヌ', 'サ'],
    ['Granny Dahnie', 'ダウナエ', 'タ'],
    ['Bryon', 'ブライアン', '射'],
    ['Florabelle', 'フラベル', '戦'],
    ['Lorsan', 'クイン', 'サ'],
    ['Indris', 'インドラ', '射'],
    ['Velara', 'エイン', 'サ'],
    ['Pang', 'パン', '戦'],
    ['Ravion', 'サリエ', '暗'],
    ['Solise', 'ソリス', 'サ'],
    ['Pippa', 'ピッパー', '魔'],
    ['Lyca', 'ライカ', '射'],
    ['Damian', 'ダミアン', 'サ'],
    ['Kafra', 'カブラ', '戦'],
    ['Parisa', 'パリーサ', '魔'],
    ['Ulmus', 'アルマス', 'タ'],
    ['Lenya', 'ラミア', '暗'],
    ['Faramor', 'フェルガルド', '暗'],
    ['Thador', 'タドール', 'タ'],
    ['Tilaya', 'ティラヤ', '戦'],
  ],
  'ババリア': [
    ['Brutus', 'ブルータス', '戦'],
    ['Lumont', 'ルル', 'タ'],
    ['Smokey & Meerky', 'アクンとモンモン', 'サ'],
    ['Rhys', 'リース', '射'],
    ['Shakir', 'シャキール', '暗'],
    ['Alsa', 'アルサ', '魔'],
    ['Mikola', 'マンカラ', 'サ'],
    ['Zandrok', 'ザルド', '戦'],
    ['Nazrik', 'ネフィル', '射'],
    ['Galahad', 'ガラハッド', '魔'],
    ['Hepler', 'ホープ', 'タ'],
    ['Voracia', 'ファティマ', '魔'],
    ['Odie', 'アド', '射'],
    ['Seth', 'セトス', '暗'],
    ['Kruger', 'クルーガー', '戦'],
    ['Satrana', 'サテラ', '魔'],
    ['Koko', 'ココ', 'サ'],
    ['Antandra', 'アンダンドラ', 'タ'],
    ['Soren', 'ソーン', '暗'],
    ['Gerda', 'ガルダ', 'タ'],
    ['Kordan', 'ゴーダン', '戦'],
    ['Kazim', 'カジム', '射'],
  ],
  'グレイブボーン': [
    ['Thoran', 'トーラン', 'タ'],
    ['Carolina', 'カレリーナ', '魔'],
    ['Igor', 'イゴール', '戦'],
    ['Cecia', 'セシア', '射'],
    ['Ludovic', 'リュボミル', 'サ'],
    ['Nara', 'ナーラ', '暗'],
    ['Hodgkin', 'ホジキン', '戦'],
    ['Shemira', 'シェミーラ', '魔'],
    ['Daimon', 'ダイモン', 'タ'],
    ['Zorya', 'ザレリヤ', '戦'],
    ['Eryndor', 'エドガー', '魔'],
    ['Senea', 'セレネ', '射'],
    ['Baden', 'バートン', '暗'],
    ['Tephesia', 'テペシュ', 'サ'],
    ['Niru', 'ニル', 'サ'],
    ['Silvina', 'シルヴィナ', '暗'],
    ['Salazer', 'スレーザー', '暗'],
    ['Viperian', 'ヴェパリアン', '魔'],
    ['Bonnie', 'ボニー', '射'],
    ['Valka', 'ヴェリカ', '戦'],
    ['Callan', 'ゴーラン', 'タ'],
    ['Isabella', 'イザベラ', 'サ'],
    ['Shadewing', 'デゼル', '暗'],
    ['Nerion', 'ネルヴァ', '射'],
    ['Karma', 'カーマ', 'タ'],
    ['Grizzle', 'グリーズル', '戦'],
  ],};

/* 2マスに分かれる英雄。1体として数える。 */
const PAIRS = { Elijah: 'Twins', Lailah: 'Twins' };

/* [目印, 名前, 印の向き] front は前の英雄、back は後ろの英雄に印が付く。人数には数えない。 */
const SPIRITS = [
  ['spirit-matter', '物質の楔', 'front'],
  ['spirit-power', '権能の楔', 'back'],
  ['spirit-graveborn', 'グレイブボーンの幻霊', 'front'],
  ['spirit-lightbearer', '耀光の幻霊', 'front'],
  ['spirit-mauler', '蛮血の幻霊', 'front'],
  ['spirit-wilder', '緑裔の幻霊', 'back'],
];

/* 残響（英語では Artifact）。目印は英語名のまま変えない。[日本語名, 色2つ, 記号]。
   日本語名は Stargazer の日本語と英語の一覧を1つずつ照らし合わせたもの（2026-12-31）。記号はこのアプリのために描いた */
const ART = {
  Tidesurge: ['荒波術', '#ff8a4d', '#b3172f', '<path d="M12 2c4 3 5 6 3.500 9 1.500 0 2-1 2.500-2 1.500 5-1 10-6 10S4.500 15 6 10c1 1.500 2 2 3 1.500C8 8 9 4.500 12 2z" fill="currentColor"/><path d="M4 20c5 3 11 3 16 0"/>'],
  Healwind: ['風癒術', '#54d6a0', '#0c7d63', '<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="currentColor"/>'],
  Candleflame: ['燭光術', '#ffcf5a', '#b8740f', '<path d="M12 1.500c3 3 4 5 4 6.500a4 4 0 0 1-8 0C8 6.500 9 4.500 12 1.500z" fill="currentColor"/><path d="M8.500 14h7v8h-7z" fill="currentColor"/>'],
  Coreforge: ['陣地術', '#46b7f2', '#1a4aa8', '<path d="M12 12.500a1.800 1.800 0 1 1 1.800-1.800c0 3-2 4.600-4.300 4.600A5.500 5.500 0 0 1 6 10c0-4 3-6.500 6.500-7.500C16 4 19 7 19 11.500A7.500 7.500 0 0 1 11.500 20"/>'],
  Meteorfall: ['隕石術', '#ffc04a', '#c2560c', '<path d="M12 22c-5-2-8-6-9-12l4.500 3L7 5l4 5 1-8 1 8 4-5-.500 8 4.500-3c-1 6-4 10-9 12z" fill="currentColor"/>'],
  Bladesummon: ['召剣術', '#ffa93d', '#ad4d0b', '<path d="M8 5h12M8 12h14M8 19h12M5.500 2.500v5M5.500 9.500v5M5.500 16.500v5M2 5h3M2 12h3M2 19h3" stroke-width="2.600"/>'],
  Bladestorm: ['剣陣術', '#ff6b57', '#a5122b', '<path d="M4 20 20 4M6 14l4 4M14 6l4 4" stroke-width="2.600"/><path d="M3 11a9 9 0 0 1 8-8M21 13a9 9 0 0 1-8 8"/>'],
  Hurricane: ['暴風術', '#5cc8f7', '#12528f', '<path d="M12 9c0-4 3-6.500 8-6.500M15 12c4 0 6.500 3 6.500 8M12 15c0 4-3 6.500-8 6.500M9 12c-4 0-6.500-3-6.500-8" stroke-width="2.800"/><circle cx="12" cy="12" r="2.200" fill="currentColor"/>'],
  Soulbound: ['連結術', '#4aa3e8', '#0f7a5a', '<circle cx="7" cy="7" r="3.500" fill="currentColor"/><circle cx="17" cy="7" r="3.500" fill="currentColor"/><path d="M2.500 19c0-4 2-6 4.500-6s3.500 1 5 3c1.500-2 2.500-3 5-3s4.500 2 4.500 6z" fill="currentColor"/>'],
  Soulshock: ['震魂術', '#b06bf0', '#4b1f9e', '<circle cx="6" cy="7" r="3" fill="currentColor"/><circle cx="18" cy="7" r="3" fill="currentColor"/><path d="M2 20c0-5 1.500-7.500 4-7.500S9.500 15 9.500 20zM14.500 20c0-5 1-7.500 3.500-7.500s4 2.500 4 7.500z" fill="currentColor"/><path d="M13.500 3 10.500 9h3L10.500 15"/>'],
  Synergy: ['団結術', '#e8a13a', '#8a2f8f', '<circle cx="12" cy="4.200" r="2.700" fill="currentColor"/><circle cx="19" cy="8.200" r="2.700" fill="currentColor"/><circle cx="19" cy="16" r="2.700" fill="currentColor"/><circle cx="12" cy="20" r="2.700" fill="currentColor"/><circle cx="5" cy="16" r="2.700" fill="currentColor"/><circle cx="5" cy="8.200" r="2.700" fill="currentColor"/><path d="M12 9.500v5M9.500 12h5"/>'],
  Thundermight: ['迅雷術', '#ffb23d', '#1f4fa8', '<path d="M12 1.500 3.500 11.500h5L6 21l10-11h-5.500z" fill="currentColor"/><path d="M20.500 6 16 13h4l-4.500 8"/>'],
  Awakening: ['回復術', '#63d99b', '#0a6b4c', '<path d="M9.500 3h5v5.500H20v5h-5.500V21h-5v-7.500H4v-5h5.500z" fill="currentColor"/>'],
  Starshard: ['星墜術', '#ffb54d', '#a8410c', '<path d="M3 3l8 6M10 2l5 6M2 10l6 5"/><path d="M14 8l2 4.500 5 .500-3.700 3.300 1 4.700-4.300-2.500L9.700 21l1-4.700L7 13l5-.500z" fill="currentColor"/>'],
  Enlightening: ['明星術', '#5fb6ff', '#1b3f9c', '<path d="M12 4l2 5.500 6 .200-4.700 3.700 1.700 5.800-5-3.400-5 3.400 1.700-5.800L4 9.700l6-.200z" fill="currentColor"/>'],
  Blazing: ['烈炎術', '#ff7d52', '#a11a1a', '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.500-4 2-6 1.500 1 2 2 2 3 2-2 2.500-5 2-9z" fill="currentColor"/>'],
  Confining: ['拘束術', '#b178e0', '#4a2280', '<path d="M4 4l16 16M20 4 4 20" stroke-dasharray="4 2.500" stroke-width="3"/><circle cx="12" cy="12" r="4" fill="currentColor"/>'],
  Ironwall: ['鉄壁術', '#f0b545', '#8c5a10', '<path d="M12 2l8 3v7c0 5-3.500 8-8 10-4.500-2-8-5-8-10V5z" fill="currentColor"/>'],
};
const ARTIFACTS = Object.keys(ART);
/* シーズンに関係なくいつでも使える残響。ほかの12種はシーズンのもので、通常アリーナでは使えない。
   Prydwen の「基本の残響」6種と「シーズン8の残響」12種の一覧で確かめた（2027-01-01）。新しいシーズンの残響は、ここに足さなければシーズンのものとして扱う */
const BASEART = ['Awakening', 'Starshard', 'Enlightening', 'Blazing', 'Confining', 'Ironwall'];

/* マップの中で2行に分ける名前 */
const SPLIT = {
  'スケッギョルド': 'スケッ|ギョルド', 'アクンとモンモン': 'アクンと|モンモン', '太一＆アグモン': '太一＆|アグモン',
  'ヤマト＆ガブモン': 'ヤマト＆|ガブモン', 'ラメンティス': 'ラメン|ティス', 'ディアグレス': 'ディア|グレス',
  'エイドリアン': 'エイド|リアン', 'シンドバッド': 'シンド|バッド', 'フェルガルド': 'フェル|ガルド',
  'アンダンドラ': 'アンダ|ンドラ', 'ヴェパリアン': 'ヴェパ|リアン', 'グレイブボーンの幻霊': 'グレイブ|の幻霊',
  '物質の楔': '物質|の楔', '権能の楔': '権能|の楔', '耀光の幻霊': '耀光|の幻霊', '蛮血の幻霊': '蛮血|の幻霊', '緑裔の幻霊': '緑裔|の幻霊',
  'Granny Dahnie': 'Granny|Dahnie', 'Plague Creeper': 'Plague|Creeper', 'Crystal Beetle': 'Crystal|Beetle', 'Wedge of Matter': 'Matter|Wedge', 'Wedge of Power': 'Power|Wedge', Florabelle: 'Flora|belle',
  Tidesurge: 'Tide|surge', Healwind: 'Heal|wind', Candleflame: 'Candle|flame', Coreforge: 'Core|forge',
  Meteorfall: 'Meteor|fall', Bladesummon: 'Blade|summon', Bladestorm: 'Blade|storm', Hurricane: 'Hurri|cane',
  Soulbound: 'Soul|bound', Soulshock: 'Soul|shock', Thundermight: 'Thunder|might', Enlightening: 'Enlight|ening',
};

/* リンクやファイルから来た名前で引くので、もともとある名前（constructor など）には当たらないようにする */
for (const o of [ART, SPLIT]) Object.setPrototypeOf(o, null);

/* 文字から読み込むときの別の呼び方 */
const ALIASES = { '太一': 'Taichi & Agumon', 'モンモン': 'Smokey & Meerky', 'ヤマト': 'Yamato & Gabumon', '幻霊グレイブ': 'spirit-graveborn', '力の楔': 'spirit-power' };
