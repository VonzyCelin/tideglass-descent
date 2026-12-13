/* Tideglass Descent — seeded RNG and the whole run state in one object.
   A run is fully described by its seed: same seed, same map, same offers. */
"use strict";
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function makeRng(seedStr) {
  let a = hashSeed(seedStr) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = {
  rng: Math.random,
  next() { return this.rng(); },
  int(lo, hi) { return lo + Math.floor(this.rng() * (hi - lo + 1)); },
  pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; },
  chance(p) { return this.rng() < p; },
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  },
  sample(arr, n) { return this.shuffle(arr).slice(0, n); },
};

let uidCounter = 1;
function makeCardInstance(id, upgraded) {
  return { uid: uidCounter++, id, upgraded: !!upgraded, costOverride: null };
}
function cardDef(inst) { return CARD_BY_ID[inst.id]; }
function cardCost(inst) { return inst.costOverride !== null ? inst.costOverride : cardDef(inst).cost; }
function cardFx(inst) { const d = cardDef(inst); return inst.upgraded && d.upFx ? d.upFx : d.fx; }
function cardText(inst) { const d = cardDef(inst); return inst.upgraded && d.upText ? d.upText : d.text; }

function startingDeck() {
  const ids = ["chart-strike", "chart-strike", "chart-strike", "chart-strike",
               "tide-guard", "tide-guard", "tide-guard", "tide-guard",
               "lantern-swing", "read-currents"];
  return ids.map(id => makeCardInstance(id));
}

const G = {
  screen: "title",        // title | map | combat | reward | shop | rest | event | treasure | end
  seed: "", rngState: null,
  hp: 78, maxHp: 78, gold: 99, floor: 0,
  deck: [], relics: [], potions: [null, null, null],
  map: null, currentNode: null, visited: [],
  combat: null, reward: null, shop: null, event: null,
  stats: { kills: 0, cardsPlayed: 0, goldEarned: 0, elites: 0, turns: 0 },
  won: false, message: "",
};

function newRun(seed) {
  G.seed = seed || String(Math.floor(Math.random() * 900000) + 100000);
  R.rng = makeRng("tideglass-" + G.seed);
  G.hp = 78; G.maxHp = 78; G.gold = 99; G.floor = 0;
  G.deck = startingDeck();
  G.relics = ["brass-compass"];
  G.potions = [makePotion("ember-draught"), null, null];
  G.currentNode = null; G.visited = [];
  G.combat = null; G.reward = null; G.shop = null; G.event = null;
  G.stats = { kills: 0, cardsPlayed: 0, goldEarned: 0, elites: 0, turns: 0 };
  G.won = false; G.message = "";
  G.map = generateMap();
  G.screen = "map";
}
function makePotion(id) { return { uid: uidCounter++, id }; }
function hasRelic(id) { return G.relics.includes(id); }
function gainGold(n) { G.gold += n; if (n > 0) G.stats.goldEarned += n; }
function heal(n) { const before = G.hp; G.hp = Math.min(G.maxHp, G.hp + n); return G.hp - before; }

function randomCardOffer(count, rarityBoost) {
  const pool = CARDS.filter(c => c.rarity !== "starter");
  const offers = [];
  const used = new Set();
  let guard = 0;
  while (offers.length < count && guard++ < 200) {
    const roll = R.next() - (rarityBoost || 0);
    const want = roll < 0.08 ? "rare" : roll < 0.38 ? "uncommon" : "common";
    const cands = pool.filter(c => c.rarity === want && !used.has(c.id));
    if (!cands.length) continue;
    const c = R.pick(cands);
    used.add(c.id); offers.push(c.id);
  }
  return offers;
}
function randomRelic() {
  const left = RELICS.filter(r => !G.relics.includes(r.id));
  return left.length ? R.pick(left).id : null;
}
function grantRelic(id) {
  if (!id || G.relics.includes(id)) return;
  G.relics.push(id);
  if (id === "pharos-lens") { G.maxHp += 10; heal(10); }
  if (id === "deep-pockets") gainGold(60);
}
function randomPotionId() { return R.pick(POTIONS).id; }
function addPotion(id) {
  const slot = G.potions.indexOf(null);
  if (slot < 0) return false;
  G.potions[slot] = makePotion(id);
  return true;
}
