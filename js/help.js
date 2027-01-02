/* i のボタンで出る説明。[見本の絵, 見出し, 説明] を並べる */
'use strict';
const info = (k, t = '') => `<button type="button" class="i" data-a="help" data-v="${k}" aria-label="${esc(`${t || HELP[k]?.[0] || ''} ${L('の説明', 'help')}`)}">${svg('info', 20)}</button>`;
const dot = (fill, stroke = fill) => `<svg width="40" height="44" viewBox="-20 -22 40 44" aria-hidden="true"><polygon points="${hex(0, 0, 19)}" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/></svg>`;
const glyph = n => `<span class="gl">${svg(n, 28)}</span>`;
const pill = (t, r) => `<b class="pill" data-r="${r}">${t}</b>`;
const TURNHELP = [glyph('turn'), L('反転', 'Flip'), L('相手側から見た向きに回します。番号と前後の関係は変わりません。', 'Turns the board to the enemy\'s side. Numbers, front and back stay the same.')];
const HELP = {
  heroes: [L('英雄情報', 'Heroes'), () => [
    [glyph('person'), L('一覧', 'List'), L('名前、勢力、職業、特徴で探せます。いくつでも選べて、ブライトとサポートなら、両方に当てはまる英雄が出ます。タップすると、基礎情報、スキル、頂上リーグの記録が出ます。', 'Search by name, faction, class or traits. Pick as many as you like: Wilder plus Support shows heroes that are both. Tap a hero for the basics, skills and Supreme League record.')],
    [glyph('jheart'), L('特徴', 'Traits'), L('スキルの説明を読んで付けた印です。武器の+で付く効果も入れています。技を出している間だけの無敵や足止め無効は入れていません。沈黙には、必殺や技を封じるものも入ります。まとまりを開くと、iのボタンで1つずつの意味が出ます。', 'Marks taken from the skill text, including effects unlocked by weapon levels. Invincibility or control immunity that lasts only while casting is left out. Silence includes effects that block ultimates or skills. Open a group and press i to see what each one means.')],
    [glyph('chart'), L('ティア', 'Tiers'), L('S+がいちばん上で、Cがいちばん下です。遊ぶ場面ごとに分かれています。', 'S+ is the top and C the bottom, with a separate list for each mode.')],
    ...(HUB && VOTES ? [[glyph('star'), L('みんな', 'Everyone'), L('送られた投票の平均です。「送る」を押すまで、付けたティアは送られません。', 'The average of all votes. Your ratings are sent only when you press Send.')]] : [])]],
  skills: [L('スキルの見方', 'Reading skills'), () => [
    ['<b class="gl">Lv</b>', L('右上の印', 'Top right mark'), L('スキルが開く段階です。Lvは英雄のレベル、L+、M+、S+はランクです。時計は、次に使えるまでの秒数です。', 'When the skill unlocks: hero level, or rank L+, M+, S+. The clock is the cooldown.')],
    ['<b class="gl">%</b>', L('攻撃力○%', '% ATK'), L('その英雄の攻撃力に対する割合です。どの数値も、スキルをいちばん上まで上げたときのものです。SPなどで伸びる細かい上乗せは省いています。', 'A share of that hero\'s ATK. Every number is at max skill level. Small bonuses that scale with other stats are left out.')],
    ['<b class="gl">+15</b>', L('武器の+', 'Weapon level'), L('武器の効果は、+5、+10、+15で増えます。太い字が、増える段です。', 'Weapon effects grow at +5, +10 and +15, shown in bold.')],
    ['', '', L('点線の言葉をタップすると、意味が出ます。全部の言葉は、メニューの「用語集」にあります。', 'Tap a dotted word to see what it means. The full list is under Glossary in the menu.')]]],
  tier: [L('ティアの付け方', 'How to rate'), () => [
    [`<b class="g" data-g="S+">S+</b>`, L('S+とS', 'S+ and S'), L('その場面で、いつも候補に入る英雄。', 'Heroes you always consider for that mode.')],
    [`<b class="g" data-g="A">A</b>`, L('A+とA', 'A+ and A'), L('編成が合えば、しっかり働く英雄。', 'Strong when the team fits.')],
    [`<b class="g" data-g="C">C</b>`, L('BとC', 'B and C'), L('ほかの英雄で足りることが多い英雄。もう一度押すと外れます。', 'Usually replaced by others. Press again to remove a rating.')]]],
  hrec: [L('頂上リーグの記録', 'Supreme League record'), () => [
    [wl(30, 20, ''), L('組み合わせの勝敗', 'Record of the core'), L(`シーズン8の${META_INFO.games.toLocaleString()}戦の集計で、その英雄がよく入る組み合わせの勝ちと負けです。出どころは「勝率の出どころ」にあります。`, `Wins and losses of cores that include this hero, from ${META_INFO.games.toLocaleString()} season 8 battles. See "Where win rates come from".`)]]],
  stage: [L('ステージ', 'Stages'), () => [
    [glyph('peak'), L('突破した編成を残す', 'Keep what worked'), L('録画を貼り、入った中身を確かめ、フェーズを選んで保存します。英雄と配置は、手でも入れられます。', 'Attach a recording, check what was filled in, pick the phase and save. You can also enter the heroes and placement by hand.')],
    [glyph('camera'), L('スクショから読む', 'Read a screenshot'), L('勝った後の結果の画面から、ステージの番号、英雄、残響が入ります。並びは、マスを押して置きます。リプレイの始まりか、「戦闘」を押す前の画面も一緒に選ぶと、並びも入ります。画像は端末の中だけで読みます。', 'Choose the result screen shown after a win. The stage number, heroes and the artifact are filled in. Place the heroes by tapping tiles. Add the start of the replay, or the screen before the battle, and the placement is filled in too. The image never leaves this device.')],
    [`<span class="lend">${medal('Rolan')}${lentMark()}</span>`, L('借りた英雄', 'Borrowed hero'), L('ほかの人から英雄を借りて6人で勝ったときは、6人目に入れます。', 'If you borrowed a hero and won with six, put them in the sixth spot.')],
    [glyph('play'), L('プレイ動画', 'Video'), L('勝った後の結果の画面で、画面の録画を始めて「リプレイ」を押します。英雄が動き出したら止めても、編成と配置は読めます。戦いの最後まで撮ると、必殺のタイミングも入ります。動画はこの端末の中に残ります。「知り合いだけ」で「動画も見せる」を選んだときだけ、小さくしたものを送ります。バックアップには入らないので、元の録画も残しておいてください。', 'On the result screen after a win, start a screen recording and tap Replay. You can stop once the heroes move and still get the team and placement. Record to the end of the fight to get the ultimate timing too. It stays on this device unless you choose to share it with friends. It is not in the backup, so keep the original.')],
    [glyph('clock'), L('必殺のタイミング', 'Ultimate timing'), L('録画から、だれが残り何秒で必殺を使ったかを読んで並べます。手動で撃った英雄を押すと、その英雄の分だけが並び、ほかの英雄は頭に「オート」とまとめて出ます。リプレイには手動の印が写らないので、ここだけは自分で選びます。違うところは、押すと直せます。だれを狙ったかと、必殺のほかのスキルは読めません。', 'Lists who used an ultimate and with how many seconds left, read from the recording. Tap the heroes you fired manually to list only those, with the rest named as Auto. Replays do not show which were manual, so you choose. Tap one to correct it. It cannot tell the target, or skills other than the ultimate.')],
    [glyph('link'), L('送る', 'Send'), L('リンクを送ると、相手の画面に同じ編成が出ます。動画は、続けて別に送ります。', 'Send the link and the same team opens on their screen. The video is sent separately.')]]],
  scope: [L('見せる相手', 'Who can see it'), () => [
    [glyph('lock'), L('自分だけ', 'Only me'), L('この端末の中だけに残ります。初めはどの記録もこれです。', 'Stays on this device. Every clear starts here.')],
    [glyph('group'), L('知り合いだけ', 'Friends only'), L('グループを作って招待のリンクを送ります。参加した人だけが、一覧で見られます。メモも入ります。', 'Make a group and send the invitation. Only people who join see it in their list. The note is included.')],
    [glyph('person'), L('ユーザー名', 'User name'), L('知り合いに見せるときに入れます。だれの記録か、グループの人に分かります。ゲームの中の名前で大丈夫です。1回入れると次からはそのまま使い、「知り合い」の一覧から変えられます。リンクで送るときは入りません。', 'You enter it when you share with friends, so the group knows whose clear it is. Your in-game name is fine. It is remembered, and you can change it from the Friends list. It is not added when you send a link.')],
    ...(PUBLIC ? [[glyph('globe'), L('みんなに公開', 'Everyone'), L('アプリを使う人みんなの一覧に出ます。メモは入りません。', 'Shown in the list for everyone using the app. The note is not included.')]] : []),
    [glyph('play'), L('動画も見せる', 'Share the video too'), L('この端末で小さくした動画を、グループの人だけがアプリで見られます。写ったゲーム内の名前や、途中に出た通知も見えます。動画を外すか、自分だけに戻すと、預けた動画も消えます。', 'People in the group can watch a smaller copy made on this device. In-game names and notifications in it are visible. Turn it off or make the clear private and the copy is deleted.')],
    [glyph('undo'), L('変える、やめる', 'Change or stop'), L('いつでも相手を変えたり、自分だけに戻したりできます。機種変更の前にバックアップを取ると、新しい端末からも変えられます。', 'You can change it or make it private any time. Make a backup before changing phones so you can still do it there.')],
    ['', '', L('記録を集めている人は、知り合いだけの記録、ユーザー名、動画も見られます。動画は、その人のGoogleドライブに入ります。間違いやいたずらの記録は、集めている人が隠すことがあります。', 'The person who runs the collection can also see friends-only clears, user names and videos. Videos are kept in their Google Drive. They may hide mistakes or abuse.')]]],
  build: [L('編成作成', 'Build'), () => [
    [cluster(1), L('通常アリーナ', 'Arena'), L('1編成を組みます。マップの絵をタップすると、ゲームと同じ6つから選べます。', 'One team. Tap the board picture to pick one of the six maps in the game.')],
    [cluster(3), L('殿堂アリーナ', 'Supreme Arena'), L('3編成を、今週のマップで組みます。2勝以上する見込みが高い順です。マップは月曜9時（日本時間）に替わります。', 'Three teams on this week\'s maps, ordered by the chance to win two or more. Maps change on Monday at 9:00 JST.')],
    [cluster(5), L('頂上リーグ', 'Supreme League'), L('5編成を組みます。3勝以上する見込みが高い順です。2人と続けて戦うときは「2連戦」を選びます。', 'Five teams, ordered by the chance to win three or more. Pick "Two in a row" when you fight two opponents back to back.')],
    [cluster(0), L('その他', 'Other'), L('ギルド対決と神像紛争は、編成の数とマップが一度にそろいます。フリー編成は1〜5編成を選び、マップも1戦ずつ変えられます。', 'Guild Duel and the Statue event fill in the teams and maps for you. Free build lets you pick one to five teams and a map for each.')],
    ['', '', L('同じ英雄と同じ残響は、1度に1編成だけで使います。', 'Each hero and each artifact is used in only one team at a time.')]]],
  fight: [L('マップと対戦相手', 'Map and enemy'), () => [
    [`<span class="mini">${boardSVG(EMPTY, { map: mapOf('arena-1'), mini: true })}</span>`, L('マップ', 'Map'), L('左下の明るいマスが味方、右上の赤いマスが敵、濃いマスは置けない場所です。', 'Light tiles at the lower left are yours, red tiles are the enemy, dark tiles are blocked.')],
    [hexa('', '#fbe4e8'), L('相手', 'Enemy'), L('空のままでも編成できます。相手の英雄を入れると、その編成に勝った記録の多い型を優先します。3体以上入れると見分けやすくなります。', 'You can leave it empty. If you add enemy heroes, teams with good records against them come first. Three or more work best.')],
    [glyph('trash'), L('リセット', 'Reset'), L('入れた相手を、育成ごと消します。1試合ずつでも、全部まとめてでも消せます。押した直後なら元に戻せます。', 'Clears the enemies and their levels, for one match or all of them. You can undo right after.')],
    [glyph('camera'), L('スクショ', 'Screenshot'), L('相手の欄を開くと、戦った後の結果の画面から、英雄、ランク、武器、残響をまとめて入れられます。「戦闘」を押す前の画面なら、人数と勢力を読めます。', 'Inside the enemy screen, a result screen fills in heroes, ranks, weapons and the artifact. A screen before the battle shows how many enemies there are and their factions.')]]],
  side: [L('攻めと防衛', 'Attack and defense'), () => [
    [glyph('sword'), L('攻め', 'Attack'), L('相手を見て攻めるときの編成です。入れた相手に勝ちやすい順に出します。', 'For when you attack. Teams most likely to beat the enemy you entered come first.')],
    [glyph('jshield'), L('防衛', 'Defense'), L('攻めてくる相手が、こちらの並びを見て一番有利な当て方を選ぶ、と見て計算します。どの当て方でも崩れにくい編成が上に出ます。相手は入れなくて大丈夫です。配置の図は、ゲームの防衛の画面に合わせて、相手側からの向きで出ます。', 'Assumes the attacker sees your teams and picks the best way to match up. Teams that hold up against any matchup come first. You do not need to enter an enemy. Boards are shown from the enemy side, like the defense screen in the game.')],
    [ring(.35, '', 'even'), L('守り切る見込み', 'Chance to hold'), L('相手が選べるぶん、攻めより低い数字になります。攻めの数字とは比べず、案どうしを比べるのに使ってください。', 'It is lower than in attack because the attacker gets to choose. Use it to compare plans, not against attack numbers.')],
    ['', '', L('相手の手持ちは、頂上リーグの記録でよく使われた編成から作った仮のものです。防衛の勝敗の記録はありません。', 'The attackers are made up from teams often used in Supreme League records. There are no records of defense battles.')]]],
  peak: [L('頂上リーグの相手', 'Supreme League enemies'), () => [
    [glyph('sword'), L('相手は予想', 'A guess'), L('相手の編成が見えるのは、自分の編成が確定した後です。前の戦いなどから予想して入れます。予想が外れると、勝率も変わります。', 'You see the enemy teams only after yours are locked. Enter what you expect, for example from their last matches. If the guess is wrong, the win rates change too.')],
    [glyph('person'), L('予選とスイス', 'Qualifiers, Swiss'), L('大勢とランダムに戦うので、「1戦」で相手を空のまま編成します。平均的な相手に3勝しやすい5編成になります。', 'You meet many random players, so pick "One match" and leave the enemies empty. You get five teams likely to win three or more against an average player.')],
    ['<i class="ab big">A</i><i class="ab b big">B</i>', L('2連戦', 'Two in a row'), L('決勝トーナメントのベスト48のように、1度の編成で2人と続けて戦うとき用です。2人目がまだ分からないときは、空のままで編成できます。空の相手は、平均的な相手として計算します。', 'For rounds like the top 48, where one lineup faces two players in a row. If you do not know the second yet, leave it empty. Empty slots count as an average enemy.')],
    [ring(.42, '', 'good'), L('両方に勝つ見込み', 'Chance to beat both'), L('編成も順番も変えずに2人と戦う前提で、それぞれに3勝以上する見込みを掛けています。', 'Assumes the same teams in the same order. It multiplies the chances to win three or more against each.')],
    ['<div class="abs"><small>'+L('A向き', 'Best vs A')+'</small></div>', L('得意な相手', 'Better matchup'), L('AとBの勝率の差が20ポイント以上ある編成に付きます。', 'Shown when the win rates against A and B differ by 20 points or more.')],
    ['', '', L('1戦ごとの勝敗の集計から出した見込みです。2連戦そのものの記録ではありません。', 'An estimate from records of single matches. There are no records of two in a row.')]]],
  level: [L('相手の育成', 'Enemy level'), () => [
    ['<b class="gl">＝</b>', L('同格', 'Same'), L('自分の主力と同じくらいの育成と見て計算します。', 'Assumes the enemy is invested about as much as your best heroes.')],
    ['<b class="gl">▲</b>', L('格上、格下', 'High, Low'), L('相手の育成が上なら格上、下なら格下を選びます。勝率が変わります。', 'Pick High if they are ahead of you, Low if behind. The win rates change.')],
    [glyph('chart'), L('1体ずつ', 'One by one'), L('相手の英雄をタップして「相手の育成」を開くと、ランクと武器を入れられます。入力した英雄はその値で計算し、格上、同格、格下は未入力の英雄だけに反映します。', 'Tap the enemy heroes and open "Their levels" to enter ranks and weapons. Those heroes use your values, and High, Same or Low applies only to the rest.')]]],
  match: [L('全体の見込み', 'Overall chance'), () => [
    [ring(.68, ''), L('大きい輪', 'Large ring'), L('書いてある勝ち数以上を取れる見込みです。殿堂アリーナなら2勝以上、頂上リーグなら3勝以上です。', 'The chance to win at least the number shown: two in Supreme Arena, three in Supreme League.')],
    ['<span class="pips"><i class="good" style="height:44px"></i><i class="even" style="height:32px"></i><i class="bad" style="height:22px"></i></span>', L('棒', 'Bars'), L('左から第1、第2と、それぞれの編成の勝率です。高いほど勝ちやすい編成です。', 'Each team in order, from the left. Taller means more likely to win.')],
    [glyph('chart'), L('案', 'Plans'), L('案1がおすすめです。見込みの差が記録の誤差の中のときは、幻霊が出る編成の多い案を案1にします。案2と案3は、違う英雄を使う候補です。', 'Plan 1 is the pick. When plans are within the error of the records, the one with more phantimals becomes plan 1. Plans 2 and 3 use different heroes.')]]],
  team: [L('編成の見方', 'Reading a team'), () => [
    [ring(.62, ''), L('勝率の見込み', 'Estimated win rate'), L('緑は55%以上、金は45〜54%、赤は44%以下です。記録に育成の差を足した見込みで、アクセサリは入っていません。', 'Green is 55% or more, gold 45 to 54%, red 44% or less. It is an estimate from records plus your levels, without accessories.')],
    [wl(49, 24, ''), L('勝敗の帯', 'Record bar'), L('左が勝ち、右が負けの数です。同じ5人で戦った実際の記録です。', 'Wins on the left, losses on the right. Real battles with the same five heroes.')],
    [`<div class="dim">${wl(30, 20, '')}</div>`, L('薄い帯', 'Faded bar'), L('同じ5人の記録がないときに、似た編成の記録を出しています。', 'Shown when these exact five have no record. It is the record of similar teams.')],
    [glyph('sword'), L('剣の付いた帯', 'Bar with swords'), L('入れた相手の型と戦った記録です。', 'The record against the kind of enemy you entered.')],
    [artIcon('Tidesurge', 38), L('上の名前', 'The name on top'), L('その編成に合う残響です。通常アリーナでは、押して自分で選べます。', 'The artifact that suits the team. In Arena, tap it to pick one yourself.')],
    [card('Senea', { k: 4, e: 29, c: 'Gale' }), L('英雄', 'Heroes'), L('自分の育成をカードに重ねています。枠と右下の文字がランク、星が武器、左下の丸がアクセサリです。タップすると、その英雄を外して再編成します。外した英雄は、上に出る名前をタップすると戻ります。', 'Your levels are drawn on the card: the frame and the corner text show the rank, the stars the weapon, the lower left circle the accessory. Tap a hero to rebuild without them. Tap the name that appears above to bring them back.')],
    ['', '', `<span class="jobs">${jobRow()}</span><span class="jobs two">${facRow()}</span>`]]],
  place: [L('配置', 'Placement'), () => [
    [dot('#5a77b8', '#a9c0f5'), L('番号', 'Numbers'), L('味方のマスを左下から数えた番号です。前は右上、後ろは左下です。', 'Your tiles, counted from the lower left. Front is upper right, back is lower left.')],
    TURNHELP,
    [`<span class="row">${glyph('ghost')}${glyph('wedge')}</span>`, L('黒いマス', 'Black tiles'), L('幻霊や楔です。同じ勢力が3人そろうと置けます。楔はセレスチアルとカタストロフを合わせて3人です。通常アリーナでは使えません。', 'Phantimals and wedges. They need three heroes of one faction. Wedges need three in total from Celestial and Hypogean. Not available in Arena.')],
    ['<b class="gl gold">▶</b>', L('金の矢印', 'Gold arrow'), L('幻霊の印が付く見込みの英雄を指します。', 'Points at the hero the phantimal is likely to mark.')],
    ['', '', L('配置は、職業と相性から出した目安です。ゲームで印を確かめてください。', 'The placement is a guide based on class and synergy. Please check the marks in the game.')]]],
  charm: [L('アクセサリ', 'Accessories'), () => [
    [charmIcon('Arcane', 38), L('種類', 'Type'), L('英雄ごとに付けられる5種類です。★はゲームがすすめる種類です。記号はゲームの絵に近い形で描いたものです。同じ種類のミシック（VI+以上）を3つそろえると効果が付きます。', 'Each hero can wear one of five types. ★ marks the one the game recommends. The symbols are drawn for this app to resemble the ones in the game. The bonus needs three Mythic ones (VI+ or higher) of the same type.')],
    [glyph('gem'), L('下の行', 'Second line'), L('その英雄がアクセサリを3つ付けたときの効果です。数字はミシックのもので、下のランクでは弱くなります。', 'The effect once the hero wears three accessories. Numbers are for Mythic and are lower below that.')],
    [glyph('chart'), L('勝率', 'Win rate'), L('アクセサリの勝敗の記録がないので、勝率には入れていません。', 'There are no records by accessory, so the win rate leaves them out.')]]],
  ask: [L('おすすめ英雄', 'Do you own these too?'), () => [
    [glyph('person'), L('まだ入れていない英雄', 'Heroes not entered yet'), L('持っていれば、もっと良い編成になりそうな英雄です。ランクを選んで再編成してください。', 'These heroes could make better teams. Pick their rank and rebuild.')],
    [glyph('plus'), L('右の印', 'Marks on the right'), L('一緒に組む英雄です。', 'The heroes they would team up with.')]]],
  rank: [L('ランク', 'Rank'), () => [
    [pill('〜L+', -4), L('レジェンド+まで', 'Up to Legendary+'), ''], [pill('M', -3), L('ミシック', 'Mythic'), ''], [pill('M+', -2), L('ミシック+', 'Mythic+'), L('ここから専用装備が使えます。', 'EX weapons unlock here.')],
    [pill('S', -1), L('ミラクル', 'Supreme'), ''], [pill('S+', 0), L('ミラクル+', 'Supreme+'), ''], [pill('P', 'p'), L('その先', 'Paragon'), L('選ぶと、P1〜P4の数字が出ます。', 'Then pick P1 to P4.')],
    [pill(L('なし', 'None'), -9), L('持っていない', 'Not owned'), L('そのまま空けておいても大丈夫です。', 'You can also leave the row blank.')]]],
  gear: [L('武器', 'Weapon'), () => [
    [pill('+15', 'g'), L('武器の+', 'Weapon level'), L('専用装備の強化です。M+から使えるので、M+以上を選ぶと出ます。ゲームの数字に近い、下の段階を選んでください。+17なら+15です。', 'The EX weapon level. It appears from M+, where weapons unlock. Pick the step just below your number, so +17 is +15.')],
    [pill('4', 'g'), L('精錬', 'Refine'), L('+25にした後の段階です。+25を選ぶと出ます。', 'The steps after +25. It appears once you pick +25.')],
    [`<svg width="96" height="54" viewBox="0 0 100 56" aria-hidden="true">${starRow(20, 14)}<g transform="translate(0 26)">${starRow(29, 14)}</g></svg>`, L('カードの星', 'Stars on the card'), L('ゲームのカードと同じ数です。+0で1つ、+5ごとに増えて、+25で6つ。精錬で金色、精錬4で虹色に変わります。', 'Same as the cards in the game. One at +0, one more for every +5, six at +25. They turn gold with refining and rainbow at refine 4.')],
    ['', '', L('空けておくと、武器の差はないものとして計算します。+25より下の差は記録がないので、仮の値です。', 'If you leave it blank, the weapon makes no difference in the estimate. There is no record for levels below +25, so those gaps are provisional.')]]],
  scan: [L('スクショで登録', 'Add from screenshots'), () => [
    [glyph('camera'), L('使える画面', 'Which screens'), L('ゲームの「英雄ホール」のように、英雄のカードがきれいに並ぶ画面です。切り抜かずに、カード全体が写るように撮ってください。', 'Your hero list in the game, or any screen with hero cards in rows. Do not crop, and keep each card fully visible.')],
    [glyph('chart'), L('読めるもの', 'What it reads'), L('英雄、ランク（カードの枠）、武器の+（星の数）です。武器は+5きざみで読み、段の上が切れて星が見えないカードは「？」になります。精錬1〜3は星が同じ金色なので、どれかは自分で選んでください。アクセサリは読みません。', 'Hero, rank (the card frame) and weapon level (the stars). Weapons are read in steps of 5, and stay "?" when the stars are cut off. Refine 1 to 3 share the same gold stars, so pick the exact one yourself. Accessories are not read.')],
    [glyph('tap'), L('確認', 'Checking'), L('自信がないカードは黄色で上に出ます。どのカードも、タップすると直せます。', 'Cards it is not sure about are shown on top in yellow. Tap any card to correct it.')],
    [glyph('box'), L('今の入力', 'What you have now'), L('反映する前に、読んだ内容に替えるか、今の入力を残してない英雄だけ足すかを選べます。写っていない英雄とアクセサリは変わりません。', 'Before anything changes, choose to use what was read or to keep yours and add only missing heroes. Heroes not in the images and accessories stay as they are.')],
    ['', '', L('画像はこの端末の中だけで読み、どこにも送りません。名前を直した英雄は、小さな顔だけをこの端末に覚えて、次から読めるようにします。', 'Images are read on this device only and never sent. When you correct a name, only a small face is remembered on this device so it can be read next time.')]]],
  roster: [L('育成登録', 'Add heroes'), () => [
    [glyph('star'), L('ピックアップ中', 'Rate-up now'), L('新しい英雄は、ピックアップの間だけ一番上に出ます。終わると、いつもの場所に戻ります。入れた育成はそのままです。', 'New heroes stay at the top while their rate-up is running, then move back to their usual place. What you entered stays.')],
    [glyph('camera'), L('スクショでまとめて登録', 'From screenshots'), L('ゲームの英雄の一覧を撮った画像から、ランクと武器を一度に入れられます。', 'Fills in ranks and weapons from pictures of your hero list in the game.')],
    [glyph('tap'), L('ランクを選択', 'Tap a rank'), L('対戦でよく使われる英雄を、上から並べています。最初の24体を入れると、使える編成が広がります。', 'Heroes are listed by how often they are used in battle. Filling in the first 24 opens up most teams.')],
    [glyph('person'), L('英雄を検索', 'Search'), L('名前の一部を入れると、その英雄だけが出ます。日本語でも英語でも探せます。', 'Type part of a name to see only that hero. English and Japanese names both work.')],
    ['<b class="gl num">5</b>', L('編成できるまで', 'Until you can build'), L('勝敗の記録がある5人がそろうと、編成が出ます。上から順に入れるのが近道です。', 'A team appears once you own five heroes with a battle record together. Going down the list is the quickest way.')],
    [glyph('text'), L('テキスト入力', 'As text'), L('一番下から、名前とランクの文字や表計算の表を貼れます。', 'At the bottom you can paste names and ranks, or cells from a spreadsheet.')],
    [glyph('box'), L('保存', 'Saving'), L('選ぶたびに、この端末の中に保存します。外には送りません。', 'Every tap is saved on this device. Nothing is sent anywhere.')]]],
  board: [L('マップ', 'Board'), () => [
    [glyph('tap'), L('置く、動かす', 'Place and move'), L('空いたマスをタップして英雄を選びます。置いた英雄をタップしてから別のマスをタップすると、動かすか入れ替えます。', 'Tap an empty tile to choose a hero. Tap a placed hero, then another tile, to move or swap.')],
    [dot('#5a77b8', '#a9c0f5'), L('明るいマス', 'Light tiles'), L('味方のマスです。番号は左下から数えます。前は右上です。', 'Your tiles, numbered from the lower left. Front is upper right.')],
    TURNHELP,
    [dot('#c2546a', '#f79bab'), L('赤いマス', 'Red tiles'), L('敵のマスです。相手の英雄も置けます。', 'Enemy tiles. You can place enemy heroes too.')],
    ['<b class="gl gold">★</b>', L('強化マス', 'Buff tile'), L('置いた英雄が強くなるマスです。', 'A hero placed here gets a boost.')],
    ['<b class="gl gold">▶</b>', L('金の矢印', 'Gold arrow'), L('幻霊の印が付く見込みの英雄を指します。', 'Points at the hero the phantimal is likely to mark.')],
    [`<svg width="40" height="44" viewBox="-20 -22 40 44" aria-hidden="true"><polygon points="${hex(0, 0, 19)}" fill="#1c2134" stroke="#ffc55a" stroke-width="2" stroke-dasharray="4 3"/><path d="M0-9l8 7-8 12-8-12z" fill="none" stroke="#ffdc9a" stroke-width="2"/></svg>`, L('ひし形', 'Diamond'), L('残響を選びます。左下が味方、右上が敵です。', 'Choose the artifact. Lower left is yours, upper right is the enemy\'s.')],
    ['<b class="gl">●</b>', L('名前の横の丸', 'Dot by the name'), L('保存した後に変えたところがある印です。', 'You have changes that are not saved.')]]],
  list: [L('保存編成', 'Saved teams'), () => [
    [cluster(3), L('セット', 'Set'), L('殿堂アリーナは3編成、頂上リーグは5編成を1つのセットで残します。その他は、まとめて保存したときだけセットになります。', 'Supreme Arena keeps three teams as one set, Supreme League five. Other makes a set only when you save teams together.')],
    [glyph('tap'), L('タップ', 'Tap'), L('マップとメモを見られます。並びを直したり、別の場所に移したりできます。', 'Opens the board and the note. You can change the layout or move the team.')],
    [glyph('plus'), L('手動配置', 'Place by hand'), L('空のマップから、自分で英雄を置けます。セットの空いた枠の＋からも始められます。', 'Put heroes on the board yourself. You can also start from the plus in an empty slot of a set.')]]],
  foe: [L('相手の英雄', 'Enemy heroes'), () => [
    [glyph('tap'), L('選ぶ', 'Choose'), L('タップで入れて、もう一度タップで外します。5体までです。', 'Tap to add, tap again to remove. Up to five.')],
    [glyph('chart'), L('相手の育成', 'Their levels'), L('ランクと武器を、全員まとめて、または1体ずつ入れられます。入れた分だけ勝率に反映します。分からない英雄は空のままで大丈夫です。', 'Enter ranks and weapons for all of them at once or one by one. The win rate uses what you enter, and you can leave the rest empty.')],
    [glyph('camera'), L('スクショ', 'Screenshot'), L('一度戦った相手なら、戦った後のダメージの画面から、英雄、ランク、武器、残響が入ります。3編成の結果はまとめて選べます。まだの相手は、「戦闘」を押す前の画面で人数と勢力を読めます。どちらも切り抜かずに選んでください。', 'After a battle, the damage screen fills in heroes, ranks, weapons and the artifact. Choose all three results at once if you like. Before a battle, the placement screen shows how many there are and their factions. Use uncropped images.')]]],
  foeshot: [L('結果の画面の読み取り', 'Reading a result screen'), () => [
    [cluster(3), L('どの編成の相手か', 'Which team'), L('画面の下の番号を読んで、第1〜第3に振り分けます。番号が読めないときや、ちがうときは選び直してください。', 'The number at the bottom of the screen decides which team it goes to. Choose again if it is missing or wrong.')],
    ['<b class="gl">?</b>', L('だれ？', 'Who?'), L('持っていない衣装など、はっきりしない顔です。タップして選ぶと、次から読めるようになります。選ばなければ入りません。', 'A face that is not clear, such as a skin the app does not know. Tap and choose, and it is recognized next time. It is left out if you do not choose.')],
    [glyph('chart'), L('ランクと武器', 'Ranks and weapons'), L('枠と星から読み、相手の育成に入ります。武器は+5きざみです。精錬は星の色で見分けます。紫が1、金が2、赤が3、虹が4で、紫と赤は推定です。', 'Read from the frame and stars, and saved as their levels. Weapons are read in steps of 5. Refinement comes from the star color: purple 1, gold 2, red 3, rainbow 4. Purple and red are our best guess.')],
    [glyph('hex'), L('残響', 'Artifact'), L('相手の欄に表示するだけで、勝率の計算には入りません。', 'Only shown next to the enemy. It is not part of the win rate.')]]],
  shot: [L('スクショの読み取り', 'Reading a screenshot'), () => [
    [glyph('camera'), L('絵を見て選ぶ', 'Match the picture'), L('左の絵と同じ英雄を選んでください。選んだ答えは色の特徴だけを覚えて、次から先に選んでおきます。', 'Pick the hero in the picture. Only the color pattern is remembered, so next time it is picked for you.')],
    [glyph('more'), L('ほかの英雄', 'More heroes'), L('候補にいないときにタップします。', 'Tap when the hero is not listed.')]]],
  maps: [L('マップを選択', 'Choosing a map'), () => [
    [`<span class="mini">${boardSVG(EMPTY, { map: mapOf('sa-1'), mini: true })}</span>`, L('形で選ぶ', 'Match the shape'), L('ゲームの配置画面と同じ形を選んでください。左下が味方です。', 'Pick the shape you see on the placement screen. Yours is at the lower left.')]]],
  edit: [L('マップを作成', 'Making a map'), () => [
    [glyph('tap'), L('塗る', 'Paint'), L('種類を選んでからマスをタップします。もう一度タップすると消えます。', 'Choose a type, then tap tiles. Tap again to erase.')],
    [glyph('swap'), L('反対側も同じ形', 'Mirror'), L('味方を塗ると、敵の側にも同じ形ができます。', 'Painting your side also paints the same shape for the enemy.')]]],
  form: [L('保存した編成', 'Saved team'), () => [
    TURNHELP,
    [glyph('board'), L('マップで開く', 'Open'), L('マップに戻して、並びを変えられます。元の編成も残したいときは、別の編成として保存してください。', 'Puts it back on the board so you can change it. To keep the original too, save it as a new team.')],
    [glyph('swap'), L('保存している場所', 'Where it is kept'), L('遊ぶ場所や、セットの中の番号を変えられます。', 'Change the mode, the set or the team number.')],
    [glyph('copy'), L('ゲームのコード', 'Game code'), L('ゲームで「コード生成」を押して出た8文字を貼っておけます。タップでコピーできます。並びを変えたら、ゲームで作り直してください。', 'Paste the 8-character code the game makes for you, then tap to copy it. If you change the layout, make a new code in the game.')],
    [glyph('link'), L('リンクで送る', 'Send link'), L('開いた人に、同じマップと並びが見えます。', 'Whoever opens it sees the same map and layout.')]]],
  save: [L('保存', 'Save'), () => [
    [cluster(3), L('保存先', 'Where to keep it'), L('遊ぶ場所を選びます。殿堂アリーナと頂上リーグは、どのセットの何番目に入れるかも選べます。', 'Choose the mode. For Supreme Arena and Supreme League, also choose the set and the team number.')],
    [glyph('mark'), L('上書きと、別の編成', 'Overwrite or new'), L('上書きは元の編成を書き換えます。別の編成として保存すると、元の編成も残ります。', 'Overwrite replaces the saved team. Save as new keeps both.')]]],
  set: [L('セット', 'Set'), () => [
    [cluster(3), L('ひとまとまり', 'One group'), L('同じ試合で使う編成をまとめたものです。', 'Teams you use in the same match.')],
    [glyph('swap'), L('番号を変える', 'Change the number'), L('同じセットの中で番号を選ぶと、2つの編成が入れ替わります。', 'Choosing a used number in the same set swaps the two teams.')]]],
  share: [L('書き出し', 'Export'), () => [
    [glyph('share'), L('画像', 'Image'), L('配置図を1枚の画像にして、送るか保存します。', 'Makes one picture of the placement to send or save.')],
    [glyph('text'), L('文字', 'Text'), L('コピーした文字は、「手動配置」を開いて、「その他」の「テキストから配置」に貼ると戻せます。', 'Open Place by hand, then More, then Place from text, and paste the copied text there.')]]],
  link: [L('リンク', 'Links'), () => [
    [glyph('link'), L('送る', 'Sending'), L('マップ、並び、残響、名前、ゲームのコードが入ります。自分の育成とメモは入りません。', 'A link holds the map, layout, artifact, name and game code. Your levels and notes are not in it.')],
    [glyph('mark'), L('受け取る', 'Receiving'), L('見るだけでは何も変わりません。「自分の保存に入れる」を押すと、保存に足します。', 'Looking changes nothing. Tap Save to mine to add it to your saved teams.')],
    [glyph('board'), L('ゲームに入れる', 'In the game'), L('番号を見ながら並べるか、コードがあればコピーして使います。', 'Place heroes by the tile numbers, or copy the code if there is one.')]]],
  text: [L('テキストから配置', 'Place from text'), () => [
    [glyph('text'), L('番号と名前', 'Number and name'), L('1行に1つずつ、マスの番号と英雄の名前を書きます。マップの名前がなければ、今のマップに置きます。', 'One per line, tile number then hero name. Without a map name, the current map is used.')]]],
  rtext: [L('テキスト入力', 'Enter as text'), () => [
    [glyph('text'), L('書き方', 'Format'), L('「ローランド S+ EX15」「アルナ P1 精錬2」のように、名前、ランク、武器の順に並べます。読めた英雄だけ書き換えます。', 'Name, rank, weapon, like "Rolan S+ EX15" or "Alna P1 R2". Only the heroes it can read are changed.')]]],
  faces: [L('英雄の顔', 'Hero faces'), () => [
    [glyph('camera'), L('スクショ', 'Screenshot'), L('英雄のカードが並んだ画面なら、どれでも使えます。顔のまん中をタップし、−と＋で枠の大きさを合わせて、名前を選びます。', 'Any screen with hero cards works. Tap the middle of a face, fit the frame with − and ＋, then pick the name.')],
    [glyph('box'), L('ファイル', 'File'), L('顔の入ったファイルやバックアップから、まとめて読み込めます。', 'Load many faces at once from a face file or a backup.')],
    ['', '', L('顔ははじめから入っています。このアプリにまだない新しい顔を足すときや、別の絵に替えるときに使います。', 'Faces are built in. Use this to add a missing one or swap in another picture.')],
    ['', '', `<span class="jobs">${jobRow()}</span>`],
    ['', '', `${L('角の丸は勢力です。', 'The small circle shows the faction.')}<span class="jobs two">${facRow()}</span>`]]],
  backup: [L('バックアップ', 'Backup'), () => [
    [glyph('share'), L('書き出し', 'Export'), L('編成、育成、自作のマップ、足した顔を1つのファイルにします。', 'Puts teams, heroes, custom maps and added faces in one file.')],
    [glyph('box'), L('読み込む', 'Import'), L('育成が今の入力と違うときは、どちらを残すか選べます。同じ編成は新しいほうを残します。別の機種にも移せます。', 'If heroes differ from what you entered, you choose which to keep. For the same team, the newer one is kept. It also works between different kinds of phones.')],
    [glyph('fresh'), L('アプリの更新', 'App updates'), L('更新しても、入れた内容はそのまま残ります。更新の直前の内容も1回分控えてあり、戻せます。', 'Updates keep everything you entered. The data from just before the last update is also kept, so you can go back.')],
    [glyph('info'), L('消える場合', 'When data is lost'), L('ブラウザの履歴とデータを消したとき。ブラウザによっては、しばらく開かないと消えることもあります。ホーム画面に追加して使ってください。', 'When you clear your browser data. Some browsers also clear it if you do not visit for a while, so add the app to your home screen.')]]],
};
function showTip(k) {
  const el = document.querySelector('#tip'), [title, rows] = HELP[k];
  el.innerHTML = `<div class="sheethead"><button type="button" class="btn ghost icon" data-a="tipclose" aria-label="${L('閉じる', 'Close')}">${svg('close')}</button><h2 id="tip-title">${title}</h2></div>
    <div class="helps">${rows().map(([pic, t, x]) => pic ? `<div class="pic">${pic}</div><div><b>${t}</b>${x ? `<p>${x}</p>` : ''}</div>` : `<p class="wide">${x}</p>`).join('')}</div>`;
  if (!el.open) el.showModal();
  el.scrollTop = 0;
}
document.querySelector('#tip')?.addEventListener('click', e => { if (e.target.id === 'tip') e.target.close(); });
