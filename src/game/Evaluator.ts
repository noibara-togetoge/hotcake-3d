import {
  AlbumEntry,
  CookingState,
  DishEvaluation,
  classifyBatter,
  createInitialCookingState,
} from '../types';

const STORAGE_KEY = 'komorebi_hotcake_album_v1';

interface RecipeCatalogItem {
  id: string;
  title: string;
  rank: DishEvaluation['rank'];
  stars: number;
  hint: string;
  description: string;
}

export const RECIPE_CATALOG: RecipeCatalogItem[] = [
  {
    id: 'kissaten_legend',
    title: '至高の純喫茶ふわとろホットケーキ',
    rank: 'S',
    stars: 5,
    hint: '材料をバランスよく混ぜ、鉄フライパンに油膜を作って冷まし、両面きつね色に焼く',
    description:
      '油膜と濡れ布巾の極意が生んだシルクのように均一なきつね色。外はさっくり、中は雲のようにふわふわな伝説の一枚。',
  },
  {
    id: 'cozy_homemade',
    title: 'おうちカフェの幸せホットケーキ',
    rank: 'A',
    stars: 4,
    hint: '材料を入れておいしく両面を焼く',
    description:
      '甘くて香ばしい休日のごほうび。バターとメープルをたっぷりかければ、おうちが一瞬で幸せな喫茶店に早変わり。',
  },
  {
    id: 'rustic_sweet',
    title: '素朴な朝ごはんホットケーキ',
    rank: 'B',
    stars: 3,
    hint: 'ちょっと不揃いだけど温かみのある一枚を焼く',
    description:
      '焼き色に少しムラがあるけれど、手作りならではのほっとする温かさが魅力の素朴なホットケーキ。',
  },
  {
    id: 'void_plate',
    title: '虚無のホットケーキ（お皿のみ）',
    rank: '珍',
    stars: 0,
    hint: '何も焼かずに、堂々とお皿に盛りつけてみる',
    description:
      '真っ白でピカピカなお皿だけが堂々と提供される前衛的スタイル。心眼で見つめると、ふっくら見えてくるかもしれません。',
  },
  {
    id: 'charcoal_masterpiece',
    title: '特級・備長炭ホットケーキ',
    rank: '珍',
    stars: 1,
    hint: '焼きすぎて真っ黒な炭にしてしまう',
    description:
      'こんがりを遥かに通り越した純黒の芸術品。叩くと「コンコン」と良い音が鳴り、消臭剤としては一級品です。',
  },
  {
    id: 'desk_pancake',
    title: '机と仲良くなった悲劇の一枚',
    rank: '珍',
    stars: 1,
    hint: 'フライ返しで全力すぎるフリップを決めて場外へ飛ばす',
    description:
      '華麗な全力フリップでフライパンから大ジャンプし、机に着地した悲劇の一枚。そっと拾ってお皿へ戻しました。',
  },
  {
    id: 'raw_egg_only',
    title: 'ただの生卵（お皿のせ）',
    rank: '珍',
    stars: 1,
    hint: '卵だけを混ぜずに、まったく焼かずに盛りつける',
    description:
      '材料も火入れもすべて省略し、ぷるっぷるの生卵をそのままお皿へ。せめてあたたかいご飯の上にかけてあげたい一皿。',
  },
  {
    id: 'raw_beaten_egg',
    title: 'ただの生・溶き卵（お皿盛り）',
    rank: '珍',
    stars: 1,
    hint: '卵だけを混ぜて、まったく焼かずに盛りつける',
    description:
      '丁寧に溶いた黄金色の卵液を、一度も焼かずにそのままお皿へ注いだ一品。すき焼きのお肉をくぐらせたくなります。',
  },
  {
    id: 'egg_only_medamayaki',
    title: 'ただの目玉焼き（メープル添え）',
    rank: '珍',
    stars: 2,
    hint: 'ミックスも牛乳も入れず、卵をまったく混ぜずにそのまま焼く',
    description:
      '波打つ白身とぷるぷるの黄身が輝く、朝ごはんとして100点満点の目玉焼き。ただしここはホットケーキ屋さんです。',
  },
  {
    id: 'egg_only_tamagoyaki',
    title: 'ただの卵焼き（メープル風味）',
    rank: '珍',
    stars: 2,
    hint: 'ミックスも牛乳も入れず、卵を混ぜてから焼いてみる',
    description:
      '溶き卵だけでふんわり焼き上げた黄金色の卵焼き。お弁当のおかずには最高ですが、デザートとしては斬新です。',
  },
  {
    id: 'raw_milk_only',
    title: 'ただの冷たい牛乳（お皿盛り）',
    rank: '珍',
    stars: 1,
    hint: '牛乳だけをまったく温めずにお皿へ盛りつける',
    description:
      '温めもせず、ただ冷たい牛乳をお皿に注いだストイックな一皿。フォークとナイフでいただくのは至難の業です。',
  },
  {
    id: 'hot_milk_plate',
    title: 'お皿でいただくホットミルク',
    rank: '珍',
    stars: 2,
    hint: '牛乳だけをフライパンでほどよく温めて盛りつける',
    description:
      '鉄フライパンでじっくり温めた湯気たっぷりのやさしいホットミルク。メープルを浮かべると意外とおいしそうです。',
  },
  {
    id: 'milk_only_skin',
    title: 'こんがり焦げホットミルク',
    rank: '珍',
    stars: 1,
    hint: '牛乳だけをフライパンで焦げるまで煮詰める',
    description:
      '牛乳を煮詰めすぎて湯葉のような香ばしい焦げ膜が張った一品。キャラメルの甘い香りだけは漂っています。',
  },
  {
    id: 'raw_mix_only',
    title: 'ただの生のホットケーキミックスの山',
    rank: '珍',
    stars: 1,
    hint: 'ホットケーキミックスだけをまったく焼かずにお皿に盛る',
    description:
      '袋から出した直後の真っ白サラサラな粉をうず高く盛りつけた一皿。息を吹きかけると大惨事になります。',
  },
  {
    id: 'mix_only_powder',
    title: '焼いただけの小麦粉の山',
    rank: '珍',
    stars: 1,
    hint: '水分なしでホットケーキミックスだけを焼く',
    description:
      '水気なしでサラサラのまま香ばしく煎り焼きにした粉の山。口の中の水分がすべて奪われる漢気あふれる一品です。',
  },
  {
    id: 'raw_batter',
    title: '完全な生生地（お皿盛り）',
    rank: '珍',
    stars: 1,
    hint: 'せっかく作った生地をまったく焼かずに盛りつける',
    description:
      'つやつやクリーミーな生生地をそのままお皿へ流した現代アート。お腹を壊すので絶対に食べてはいけません。',
  },
  {
    id: 'stuck_torn_cake',
    title: '鉄パンと離れられないボロボロケーキ',
    rank: 'C',
    stars: 2,
    hint: '油膜を作らずに焼いてフライパンにガッチリこべりつかせる',
    description:
      '油膜なしで焼いたため、生地の底が鉄フライパンと永遠の愛を誓ってしまいビリビリに剥がれた哀愁の一枚。',
  },
  {
    id: 'no_egg_desk_tragedy',
    title: '机に消えた卵の思い出パンケーキ',
    rank: 'B',
    stars: 3,
    hint: '卵を机に落としてしまったあと、卵なしで焼き上げる',
    description:
      '卵を机に落とすハプニングを乗り越え、卵なしで焼き上げた色白もっちりパンケーキ。どこか愛着が湧きます。',
  },
  {
    id: 'no_egg_simple',
    title: 'たまご忘れのもちもちケーキ',
    rank: 'B',
    stars: 3,
    hint: '卵を入れずにミックスと牛乳だけで焼く',
    description:
      '卵を入れ忘れてしまったけれど、ミックスと牛乳だけでも意外と焼けるもちもちのおやき風ホットケーキ。',
  },
  {
    id: 'deep_fried',
    title: '油風呂ディープフライドケーキ',
    rank: '珍',
    stars: 2,
    hint: 'フライパンに油をドバドバ入れて揚げ焼きにする',
    description:
      'たっぷりの油で豪快に揚げ焼きにした、ドーナツと天ぷらの間の子のようなギルティな美味しさの一枚。',
  },
  {
    id: 'raw_danger',
    title: '生焼けトロトロ危険物',
    rank: 'C',
    stars: 1,
    hint: 'ほとんど火を通さずに盛りつけてしまう',
    description:
      'ふわとろを通り越してほぼ液体のまま引き上げてしまった生焼けケーキ。もう一度フライパンへ戻したくなります。',
  },
  {
    id: 'lumpy_rustic',
    title: 'ダマだらけのワイルドケーキ',
    rank: 'C',
    stars: 2,
    hint: 'あまり混ぜずにダマが残ったまま焼く',
    description:
      '白い粉のダマがゴロゴロ残ったワイルドな仕上がり。噛むたびに食感のサプライズが訪れます。',
  },
  {
    id: 'crepe_watery',
    title: '薄焼きクレープ（のつもり）',
    rank: 'B',
    stars: 3,
    hint: '牛乳を入れすぎてシャバシャバの生地で焼く',
    description:
      '牛乳たっぷりのシャバシャバ生地で焼いた優雅なぺたんこクレープ。フルーツと生クリームを巻きたくなります。',
  },
  {
    id: 'cookie_thick',
    title: '硬派なずっしりスコーン風',
    rank: 'B',
    stars: 3,
    hint: 'ミックス多め・牛乳少なめの固い生地で焼く',
    description:
      'ミックス多め・牛乳控えめの硬派な配合でほろほろずっしり焼き上げた、紅茶が似合うスコーン風の一枚。',
  },
  {
    id: 'scorched_bitter',
    title: '大人のビター焦げケーキ（言い訳）',
    rank: 'C',
    stars: 2,
    hint: 'ちょっと焼きすぎて真っ黒一歩手前で引き上げる',
    description:
      '香ばしすぎる焦げ色がついてしまった一枚。「キャラメリゼです」と言い張ればギリギリおしゃれなカフェスイーツ。',
  },
];

export function createSampleStateForRecipe(id: string): CookingState {
  const base: CookingState = {
    ...createInitialCookingState(),
    mixAmount: 1.0,
    milkAmount: 1.0,
    eggInBowl: 1,
    eggRemaining: 0,
    mixProgress: 1.0,
    oilAmount: 0.35,
    oilFilmQuality: 1.0,
    heatedToOilPoint: true,
    cooledOnTowel: true,
    cooledProperly: true,
    panTemp: 150,
    pouredAmount: 0.95,
    hasPancakeOnPan: true,
    sideACook: 0.96,
    sideBCook: 0.96,
    internalCook: 1.0,
    riseAmount: 0.95,
    flipCount: 1,
    cookTime: 25,
    butterAdded: false,
    syrupAdded: false,
  };

  switch (id) {
    case 'kissaten_legend':
      return { ...base, riseAmount: 1.0, butterAdded: true, syrupAdded: true };
    case 'cozy_homemade':
      return { ...base, oilFilmQuality: 0.72, cooledProperly: false, sideACook: 0.9, sideBCook: 0.88, butterAdded: true };
    case 'rustic_sweet':
      return { ...base, oilFilmQuality: 0.35, cooledProperly: false, sideACook: 1.15, sideBCook: 0.72, riseAmount: 0.65 };
    case 'void_plate':
      return { ...createInitialCookingState(), hasPancakeOnPan: false, pouredAmount: 0 };
    case 'charcoal_masterpiece':
      return { ...base, sideACook: 2.3, sideBCook: 2.2, riseAmount: 0.7 };
    case 'desk_pancake':
      return { ...base, landedOnDesk: true, sideACook: 0.92, sideBCook: 0.75, riseAmount: 0.8 };
    case 'raw_egg_only':
      return { ...base, mixAmount: 0, milkAmount: 0, eggInBowl: 1, mixProgress: 0, sideACook: 0, sideBCook: 0, riseAmount: 0, cookTime: 0, panTemp: 25 };
    case 'raw_beaten_egg':
      return { ...base, mixAmount: 0, milkAmount: 0, eggInBowl: 1, mixProgress: 0.9, sideACook: 0, sideBCook: 0, riseAmount: 0, cookTime: 0, panTemp: 25 };
    case 'egg_only_medamayaki':
      return { ...base, mixAmount: 0, milkAmount: 0, eggInBowl: 1, mixProgress: 0, sideACook: 0.95, sideBCook: 0.2, riseAmount: 0, flipCount: 0 };
    case 'egg_only_tamagoyaki':
      return { ...base, mixAmount: 0, milkAmount: 0, eggInBowl: 1, mixProgress: 0.95, sideACook: 0.92, sideBCook: 0.85, riseAmount: 0 };
    case 'raw_milk_only':
      return { ...base, mixAmount: 0, milkAmount: 1.0, eggInBowl: 0, sideACook: 0, sideBCook: 0, riseAmount: 0, cookTime: 0, panTemp: 25 };
    case 'hot_milk_plate':
      return { ...base, mixAmount: 0, milkAmount: 1.0, eggInBowl: 0, sideACook: 0.75, sideBCook: 0.6, riseAmount: 0, cookTime: 14 };
    case 'milk_only_skin':
      return { ...base, mixAmount: 0, milkAmount: 1.0, eggInBowl: 0, sideACook: 1.65, sideBCook: 1.5, riseAmount: 0 };
    case 'raw_mix_only':
      return { ...base, mixAmount: 1.0, milkAmount: 0, eggInBowl: 0, sideACook: 0, sideBCook: 0, riseAmount: 0, cookTime: 0, panTemp: 25 };
    case 'mix_only_powder':
      return { ...base, mixAmount: 1.0, milkAmount: 0, eggInBowl: 0, sideACook: 1.05, sideBCook: 0.9, riseAmount: 0 };
    case 'raw_batter':
      return { ...base, sideACook: 0, sideBCook: 0, riseAmount: 0, cookTime: 0, panTemp: 25 };
    case 'stuck_torn_cake':
      return { ...base, oilAmount: 0, oilFilmQuality: 0, cooledProperly: false, stuckDamage: 0.95, sideACook: 1.05, sideBCook: 0.95 };
    case 'no_egg_desk_tragedy':
      return { ...base, eggInBowl: 0, eggDroppedOnDesk: true, riseAmount: 0.55, sideACook: 0.92, sideBCook: 0.9 };
    case 'no_egg_simple':
      return { ...base, eggInBowl: 0, riseAmount: 0.55, sideACook: 0.95, sideBCook: 0.9 };
    case 'deep_fried':
      return { ...base, oilAmount: 1.5, sideACook: 1.25, sideBCook: 1.2, riseAmount: 0.85 };
    case 'raw_danger':
      return { ...base, sideACook: 0.24, sideBCook: 0.12, riseAmount: 0.22 };
    case 'lumpy_rustic':
      return { ...base, mixProgress: 0.15, sideACook: 0.95, sideBCook: 0.9, riseAmount: 0.55 };
    case 'crepe_watery':
      return { ...base, mixAmount: 0.5, milkAmount: 1.6, sideACook: 0.9, sideBCook: 0.88, riseAmount: 0.25 };
    case 'cookie_thick':
      return { ...base, mixAmount: 1.6, milkAmount: 0.45, sideACook: 1.0, sideBCook: 0.95, riseAmount: 0.85 };
    case 'scorched_bitter':
      return { ...base, sideACook: 1.68, sideBCook: 1.62, riseAmount: 0.78 };
    default:
      return base;
  }
}

function clampScore(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function evaluateDish(state: CookingState): DishEvaluation {
  const archetype = classifyBatter(state);
  const hasDish = state.hasPancakeOnPan && state.pouredAmount > 0.04 && archetype !== 'empty';
  const maxCook = Math.max(state.sideACook, state.sideBCook);
  const minCook = Math.min(state.sideACook, state.sideBCook);
  const avgCook = (state.sideACook + state.sideBCook) * 0.5;

  // --- Calculate 4 Detailed Sub-Scores ---
  const idealDistA = Math.abs(state.sideACook - 0.96);
  const idealDistB = Math.abs(state.sideBCook - 0.96);
  const browningScore = hasDish
    ? clampScore(100 - (idealDistA + idealDistB) * 58 - state.stuckDamage * 25)
    : 0;

  const fluffScore = hasDish
    ? clampScore(
        (archetype === 'normal' ? 50 : archetype === 'no_egg' ? 28 : 10) +
          state.riseAmount * 36 +
          state.mixProgress * 18 +
          (state.isTwinEgg && state.eggInBowl > 0 ? 12 : 0) -
          (state.earlyFlipSplat ? 18 : 0) -
          (maxCook > 1.7 ? 45 : 0)
      )
    : 0;

  const mixRatioDiff = Math.abs(state.mixAmount - 1.0) + Math.abs(state.milkAmount - 1.0);
  const balanceScore = hasDish
    ? clampScore(
        100 -
          mixRatioDiff * 38 -
          (state.eggInBowl === 0 ? 28 : 0) -
          (1 - state.mixProgress) * 32 -
          (state.eggShellInBowl ? 15 : 0)
      )
    : 0;

  const ironSkillScore = clampScore(
    state.oilFilmQuality * 45 +
      (state.cooledProperly ? 40 : state.cooledOnTowel ? 18 : 0) +
      (state.oilAmount >= 0.15 && state.oilAmount <= 0.7 ? 15 : 0) -
      (state.oilFlareUp ? 35 : 0) -
      (state.maxPanTemp > 265 ? 25 : 0)
  );

  // --- Collect Playful Incident Tags ---
  const tags: string[] = [];
  if (state.isTwinEgg && state.eggInBowl > 0) tags.push('🍳✨ 奇跡の双子卵');
  if (state.eggDroppedOnDesk) {
    tags.push(state.isTwinEgg ? '🥚💔 レア双子卵が机にダイブ' : '🥚 机に卵がダイブ');
  }
  if (state.eggShellInBowl) tags.push('🐚 カラ入りカルシウム強化');
  if (state.mixSpilledOnDesk > 0.18) tags.push('☁️ 机が粉まみれ');
  if (state.milkSpilledOnDesk > 0.18) tags.push('🥛 机に牛乳の海');
  if (state.oilFilmQuality >= 0.72) tags.push('✨ 鉄パン油膜マスター');
  if (state.cooledProperly) tags.push('❄️ 濡れ布巾の極意');
  if (state.oilAmount < 0.08 && hasDish) tags.push('🍳 油なし直焼き');
  if (state.stuckDamage >= 0.45) tags.push('🧲 鉄パンにこべりつき');
  if (state.oilAmount > 0.95) tags.push('🫧 オイルだくだく');
  if (state.oilFlareUp) tags.push('🔥 炎のフランベ発生');
  if (state.pouredOutsidePan > 0.15) tags.push('💧 コンロに生地こぼし');
  if (state.landedOnDesk) tags.push('🚀 場外ホームラン返し');
  if (state.earlyFlipSplat) tags.push('💦 生焼け早返し');
  if (state.butterCount >= 40) tags.push('🧈 背徳のバター山脈');
  else if (state.butterCount >= 10) tags.push('🧈 追いバターの極み');
  else if (state.butterAdded) tags.push('🧈 とろけるバター');
  if (state.syrupDrawPoints >= 25) tags.push('🎨 メープルアート');
  else if (state.syrupAdded) tags.push('🍁 メープルたっぷり');

  const scores = {
    browning: browningScore,
    fluffiness: fluffScore,
    balance: balanceScore,
    ironSkill: ironSkillScore,
  };

  // --- Priority Evaluation Tree (Hilarious edge cases + Genuine Cozy S-Rank!) ---

  // 1. Empty Plate (Void!)
  if (!hasDish) {
    return {
      id: 'void_plate',
      title: '虚無のホットケーキ（お皿のみ）',
      subtitle: '※心眼で見つめると、ふっくら見えてきます',
      rank: '珍',
      stars: 0,
      review:
        state.butterAdded || state.syrupAdded
          ? '真っ白なお皿の上に直接バターやシロップを盛りつけるという前衛的スタイル！お皿はとてもピカピカでおいしそうです。'
          : 'とても美しい真っ白なお皿ですね！次はぜひボウルに材料を入れて、フライパンに生地を流してみてくださいね♪',
      scores,
      tags: tags.length ? tags : ['🍽️ エア調理マスター'],
      isSuccess: false,
    };
  }

  // 2. Launched onto Desk!
  if (state.landedOnDesk) {
    return {
      id: 'desk_pancake',
      title: '机と仲良くなった悲劇の一枚',
      subtitle: '※3秒ルールを信じるか信じないかはあなた次第',
      rank: '珍',
      stars: 1,
      review:
        '華麗な全力フリップで見事フライパンの外へ大ジャンプ！そっと拾ってお皿に盛りつけました。ちょっと木の香りがするかもしれません。',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 3. Solid Charcoal!
  if (maxCook >= 1.92) {
    return {
      id: 'charcoal_masterpiece',
      title: '特級・備長炭ホットケーキ',
      subtitle: '※叩くと「コンコン」と良い音がします',
      rank: '珍',
      stars: 1,
      review:
        'こんがり…を遥かに通り越して、見事な純黒の炭に仕上がりました！消臭剤やバーベキューの燃料としては一級品です。メープルをかけると少しだけ切ない輝きを放ちます。',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 4. Egg Only -> Completely Raw Egg vs Cooked Fried Egg (目玉焼き) / Tamagoyaki (卵焼き)!
  const isCompletelyRaw = maxCook < 0.14;
  if (archetype === 'egg_only') {
    const isUnmixedEgg = state.milkAmount < 0.04 && state.mixProgress < 0.15;
    if (isCompletelyRaw) {
      if (isUnmixedEgg) {
        return {
          id: 'raw_egg_only',
          title: 'ただの生卵（お皿のせ）',
          subtitle: '※せめてあたたかいご飯の上にかけてあげてください',
          rank: '珍',
          stars: 1,
          review:
            'ミックスも牛乳も入れず、混ぜもせず、さらに一度も火を通さずにそのままお皿へ！ぷるっぷるの立派な生卵にバターとメープルを合わせる前衛的な一皿です。',
          scores,
          tags: [...tags, '🥚 完全な生！'],
          isSuccess: false,
        };
      }
      return {
        id: 'raw_beaten_egg',
        title: 'ただの生・溶き卵（お皿盛り）',
        subtitle: '※すき焼きの用意はできていますか？',
        rank: '珍',
        stars: 1,
        review:
          'ボウルで丁寧に溶いた卵を、まったく焼かずにそのままお皿へ注ぎました！とても美しい黄金色の生卵液です。お肉をくぐらせたくなりますね。',
        scores,
        tags: [...tags, '🥚 完全な生！'],
        isSuccess: false,
      };
    }

    if (isUnmixedEgg) {
      return {
        id: 'egg_only_medamayaki',
        title: state.isTwinEgg ? '奇跡の双子目玉焼き（メープル添え）' : 'ただの目玉焼き（メープル添え）',
        subtitle: '※醤油か塩コショウを持ってきましょうか？',
        rank: '珍',
        stars: state.isTwinEgg ? 3 : 2,
        review: state.isTwinEgg
          ? '超レアな双子卵を、ミックスも牛乳も入れず混ぜもせずに焼いた結果、黄身が2つ並んだ豪華すぎる「双子目玉焼き」が完成しました！朝から幸運すぎるけど、ここはホットケーキ屋さんです。'
          : 'ミックスも牛乳も入れず、さらに混ぜもせずに卵をそのまま焼いたので、つやつやの「目玉焼き」が完成しました！朝ごはんとしては100点満点ですが、ここはホットケーキ屋さんです。',
        scores,
        tags,
        isSuccess: false,
      };
    }
    return {
      id: 'egg_only_tamagoyaki',
      title: 'ただの卵焼き（メープル風味）',
      subtitle: '※ホットケーキミックスを忘れていませんか？',
      rank: '珍',
      stars: 2,
      review:
        'ミックスを入れずに溶き卵だけで焼いたので、きれいな黄金色の「ただの卵焼き」が完成しました！お弁当のおかずには最高ですが、デザートとしては斬新です。',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 5. Milk Only -> Cold Raw Milk / Warm Hot Milk / Scorched Milk Skin!
  if (archetype === 'milk_only') {
    if (isCompletelyRaw) {
      return {
        id: 'raw_milk_only',
        title: 'ただの冷たい牛乳（お皿盛り）',
        subtitle: '※コップに注ぐのがおすすめです',
        rank: '珍',
        stars: 1,
        review:
          'ホットケーキミックスも卵も入れず、温めもせず、ただの冷たい牛乳をお皿に注ぎました！猫ちゃんは大喜びしそうですが、ナイフとフォークでいただくのは至難の業です。',
        scores,
        tags: [...tags, '❄️ ひんやり生牛乳'],
        isSuccess: false,
      };
    }
    if (maxCook < 1.38) {
      return {
        id: 'hot_milk_plate',
        title: 'お皿でいただくホットミルク',
        subtitle: '※ホッとする香り…だけどフォークでは飲めません',
        rank: '珍',
        stars: 2,
        review:
          '牛乳だけを鉄フライパンでじっくり温めた、湯気たっぷりのやさしいホットミルクになりました！メープルとバターを浮かべると意外とおいしそう…お皿に直接口をつけてどうぞ♪',
        scores,
        tags: [...tags, '☕ あったかホットミルク'],
        isSuccess: false,
      };
    }
    return {
      id: 'milk_only_skin',
      title: 'こんがり焦げホットミルク',
      subtitle: '※湯葉のような香ばしい膜が張っています',
      rank: '珍',
      stars: 1,
      review:
        '牛乳だけをフライパンで煮詰めすぎて、こんがり焦げたミルクの膜に！甘いミルクキャラメルの香りは漂っていますが、どう見てもホットケーキではありません。',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 6. Mix Only -> Raw Uncooked Flour Mountain vs Toasted Flour Mountain!
  if (archetype === 'mix_only') {
    if (isCompletelyRaw) {
      return {
        id: 'raw_mix_only',
        title: 'ただの生のホットケーキミックスの山',
        subtitle: '※息を吹きかけると大惨事になります',
        rank: '珍',
        stars: 1,
        review:
          '水気も火気も一切なし！袋から出したばかりの真っ白サラサラなホットケーキミックスを、そのままうず高くお皿に盛りつけました。食べると確実にむせます。',
        scores,
        tags: [...tags, '☁️ 完全な生の粉！'],
        isSuccess: false,
      };
    }
    return {
      id: 'mix_only_powder',
      title: '焼いただけの小麦粉の山',
      subtitle: '※お水を用意してからお召し上がりください',
      rank: '珍',
      stars: 1,
      review:
        '牛乳も卵も入れず、サラサラのホットケーキミックスをそのまま煎り焼きにしました！香ばしい匂いはしますが、口の中の水分がすべて奪われる漢気あふれる一皿です。',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 7. Completely Raw Uncooked Batter vs Half-Raw Danger!
  if (isCompletelyRaw) {
    return {
      id: 'raw_batter',
      title: '完全な生生地（お皿盛り）',
      subtitle: '※お腹を壊すので絶対に食べないでください',
      rank: '珍',
      stars: 1,
      review:
        'せっかく混ぜた生地を、まったく火を通さずにそのままお皿へ流しました！つやつやのクリーミーな生生地にバターを乗せる姿は、もはや現代アートです。次はぜひコンロに火をつけてね♪',
      scores,
      tags: [...tags, '⚠️ 完全な生生地！'],
      isSuccess: false,
    };
  }

  if (avgCook < 0.34 || minCook < 0.14) {
    return {
      id: 'raw_danger',
      title: '生焼けトロトロ危険物',
      subtitle: '※食べる前にもう一度フライパンへどうぞ',
      rank: 'C',
      stars: 1,
      review:
        '表面がまだ生焼けのままお皿に盛ってしまいました！ふわとろを通り越してほぼ液体です。お腹を壊す前にもう少し両面をじっくり焼きましょう♪',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 8. Oil Flooded Deep-Fried!
  if (state.oilAmount > 1.05 || state.oilFlareUp) {
    return {
      id: 'deep_fried',
      title: '油風呂ディープフライドケーキ',
      subtitle: '※カロリーのことは考えないのが吉',
      rank: '珍',
      stars: 2,
      review:
        'たっぷりの油で豪快に揚げ焼きにされた結果、ドーナツと天ぷらの間の子のようなギルティな美味しさに！外はカリカリ、胃袋はヘビー級です。',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 9. Scorched (not quite charcoal yet)
  if (maxCook >= 1.48) {
    return {
      id: 'scorched_bitter',
      title: '大人のビター焦げケーキ（言い訳）',
      subtitle: '※「キャラメリゼです」と言い張ればオシャレ',
      rank: 'C',
      stars: 2,
      review:
        'ちょっと目を離したすきに、香ばしすぎる焦げ色に！苦味をメープルシロップで全力カバーすれば、ギリギリ大人のカフェスイーツ…かもしれません。',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 9.5 Severely Stuck & Torn because no cast-iron oil film was created!
  if (state.stuckDamage >= 0.7) {
    return {
      id: 'stuck_torn_cake',
      title: '鉄パンと離れられないボロボロケーキ',
      subtitle: '※生地の半分がフライパンと永遠の愛を誓いました',
      rank: 'C',
      stars: 2,
      review:
        '鉄フライパンに油膜を作らずに焼いたため、生地の底がガッチリこべりついてビリビリに剥がれてしまいました！味はちゃんとおいしいので、次はぜひ油を敷いて熱してから冷ましてみてくださいね♪',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 10. Dropped Egg on Desk -> Eggless Pancake!
  if (archetype === 'no_egg' && state.eggDroppedOnDesk) {
    return {
      id: 'no_egg_desk_tragedy',
      title: '机に消えた卵の思い出パンケーキ',
      subtitle: '※机の上の卵がこちらを見つめています',
      rank: 'B',
      stars: 3,
      review:
        '卵を机に落としてしまうハプニングを乗り越え、なんとか卵なしで焼き上げました！少し色白でもっちりした素朴な味わいに、なんだか愛着が湧きますね。',
      scores,
      tags,
      isSuccess: true,
    };
  }

  // 11. Forgot Egg!
  if (archetype === 'no_egg') {
    return {
      id: 'no_egg_simple',
      title: 'たまご忘れのもちもちケーキ',
      subtitle: '※卵なしでも意外と焼けるんです',
      rank: 'B',
      stars: 3,
      review:
        '卵を入れ忘れてしまいましたが、ミックスと牛乳だけでもモチモチのおやき風ホットケーキに！次はぜひ卵もポトンと入れてみてくださいね♪',
      scores,
      tags,
      isSuccess: true,
    };
  }

  // 12. Unmixed Lumpy!
  if (state.mixProgress < 0.42) {
    return {
      id: 'lumpy_rustic',
      title: 'ダマだらけのワイルドケーキ',
      subtitle: '※噛むとときどき粉が飛び出します',
      rank: 'C',
      stars: 2,
      review:
        '泡立て器でほとんど混ぜずに焼いたため、あちこちに白い粉のダマがゴロゴロ！食感のサプライズを楽しめる、とてもワイルドな仕上がりです。',
      scores,
      tags,
      isSuccess: false,
    };
  }

  // 13. Too much milk -> Crepe!
  if (archetype === 'watery') {
    return {
      id: 'crepe_watery',
      title: '薄焼きクレープ（のつもり）',
      subtitle: '※フルーツと生クリームを巻きたくなります',
      rank: 'B',
      stars: 3,
      review:
        '牛乳たっぷりシャバシャバ生地で焼いたので、ぺたんこの優雅なクレープに！しっとり美味しいので、これはこれでアリですね♪',
      scores,
      tags,
      isSuccess: true,
    };
  }

  // 14. Too little milk -> Scone / Thick biscuit!
  if (archetype === 'thick') {
    return {
      id: 'cookie_thick',
      title: '硬派なずっしりスコーン風',
      subtitle: '※紅茶と一緒にいただくのがおすすめ',
      rank: 'B',
      stars: 3,
      review:
        'ミックスたっぷり・牛乳控えめの硬派な配合で、ほろほろずっしりなスコーン風に焼き上がりました！食べごたえ抜群です。',
      scores,
      tags,
      isSuccess: true,
    };
  }

  // --- Genuine Tasty Hotcake Tiers (S / A / B) ---
  const totalAvg =
    browningScore * 0.36 + fluffScore * 0.24 + balanceScore * 0.22 + ironSkillScore * 0.18;

  if (
    totalAvg >= 80 &&
    browningScore >= 76 &&
    state.oilFilmQuality >= 0.6 &&
    state.cooledProperly &&
    !state.eggShellInBowl
  ) {
    return {
      id: 'kissaten_legend',
      title: '至高の純喫茶ふわとろホットケーキ',
      subtitle: state.isTwinEgg
        ? '★ 奇跡の双子卵×鉄フライパンが生んだ黄金の極厚スフレ ★'
        : '★ 鉄フライパンの極意が生んだ奇跡のきつね色 ★',
      rank: 'S',
      stars: 5,
      review: state.isTwinEgg
        ? 'めずらしい双子卵の濃厚な黄身のおかげで、いつもよりほんのり黄金色が濃く、驚くほどふっくら極厚に膨れ上がりました！鉄フライパンの均一なきつね色と合わさった、一生忘れられない伝説の一枚です。'
        : '油膜を作って濡れ布巾で冷ました鉄フライパンだからこそ生まれる、シルクのように均一なきつね色！外はさっくり、中は雲のようにふわふわで、口に入れた瞬間とろける至福の一枚です。',
      scores,
      tags,
      isSuccess: true,
    };
  }

  if (totalAvg >= 62) {
    return {
      id: 'cozy_homemade',
      title: 'おうちカフェの幸せホットケーキ',
      subtitle: '甘くて香ばしい、休日のごほうび',
      rank: 'A',
      stars: 4,
      review: state.eggShellInBowl
        ? 'とってもおいしそうに焼けました！…あっ、ときどき「ジャリッ」と卵のカラの食感があるのも、ご愛嬌ですね♪'
        : 'ふんわりおいしそうな焼き色に仕上がりました！バターとメープルシロップをたっぷりかければ、おうちが一瞬で幸せな喫茶店に早変わり♪',
      scores,
      tags,
      isSuccess: true,
    };
  }

  return {
    id: 'rustic_sweet',
    title: '素朴な朝ごはんホットケーキ',
    subtitle: 'ちょっと不器用だけど、ちゃんと美味しい一枚',
    rank: 'B',
    stars: 3,
    review:
      '焼き色に少しムラができたりしたけれど、手作りならではの温かみがたっぷり！鉄フライパンを濡れ布巾で冷ますと、もっと均一な純喫茶カラーになりますよ♪',
    scores,
    tags,
    isSuccess: true,
  };
}

// =========================================================================
// Persistent Recipe & Disaster Album (localStorage)
// =========================================================================

export function loadAlbum(): AlbumEntry[] {
  let saved: Record<string, string> = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = {};
  }

  return RECIPE_CATALOG.map((item) => ({
    ...item,
    discovered: Boolean(saved[item.id]),
    discoveredAt: saved[item.id],
  }));
}

export function recordAlbumDiscovery(id: string): { isNew: boolean; album: AlbumEntry[] } {
  let saved: Record<string, string> = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = {};
  }

  const isNew = !saved[id];
  if (isNew) {
    saved[id] = new Date().toLocaleDateString('ja-JP');
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage quota errors
    }
  }
  return { isNew, album: loadAlbum() };
}
