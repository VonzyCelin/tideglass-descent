/* Tideglass Descent — game flow: rooms, events, shop, rest, input, and
   deterministic screenshot staging (?shot=cover|map|reward|shop). */
"use strict";
let deckPickMode = null; // "upgrade" | "remove" | null
let mapPeekReturn = null;

const EVENTS = [
  {icon:"🪞",title:"The Mirror Pool",text:"Still water shows you older, stronger, and missing a finger. The reflection holds out a card you almost recognize.",
   choices:[
     {icon:"🤝",title:"Take its hand",desc:"Gain a random rare card. Lose 6 HP.",run(){ const id = R.pick(CARDS.filter(c=>c.rarity==="rare")).id; G.deck.push(makeCardInstance(id)); G.hp -= 6; return "The reflection smiles. " + CARD_BY_ID[id].name + " joins your deck. (-6 HP)"; }},
     {icon:"🚶",title:"Walk on",desc:"Nothing happens. The reflection keeps waving.",run(){ return "You leave yourself behind."; }}]},
  {icon:"🦀",title:"A Crab With a Ledger",text:"A huge crab in spectacles audits your pockets. \"Undeclared gold,\" it clicks. \"Fines are payable in blood or coin.\"",
   choices:[
     {icon:"🪙",title:"Pay the fine",desc:"Lose 40 gold. Gain a relic from its hoard.",run(){ G.gold = Math.max(0, G.gold - 40); const r = randomRelic(); grantRelic(r); return r ? "It stamps your chart. Relic gained: " + RELIC_BY_ID[r].name : "It stamps your chart. (-40 gold)"; }},
     {icon:"🩸",title:"Refuse",desc:"Lose 9 HP fighting the auditor.",run(){ G.hp -= 9; return "You win, technically. (-9 HP)"; }}]},
  {icon:"⛲",title:"Fountain of Second Chances",text:"The water tastes of rain and birthdays. A plaque reads: DRINK DEEP, OR BOTTLE IT FOR LATER.",
   choices:[
     {icon:"💧",title:"Drink deep",desc:"Heal 18 HP.",run(){ const h = heal(18); return "Warmth spreads. (+" + h + " HP)"; }},
     {icon:"🍶",title:"Bottle it",desc:"Gain a random potion.",run(){ const p = randomPotionId(); return addPotion(p) ? "Bottled: " + POTION_BY_ID[p].name : "Your potion belt is full — you drink it instead. (+" + heal(10) + " HP)"; }}]},
  {icon:"📜",title:"The Unfinished Chart",text:"A chart of this very staircase, drawn in your handwriting, ends mid-line. The pen is still wet.",
   choices:[
     {icon:"✒️",title:"Finish the line",desc:"Upgrade a random card in your deck.",run(){ const cands = G.deck.filter(c=>!c.upgraded); if (cands.length) { const c = R.pick(cands); c.upgraded = true; return cardDef(c).name + " is upgraded."; } return "Every line is already finished."; }},
     {icon:"🔥",title:"Burn it",desc:"Remove a random starter card from your deck. Gain 30 gold from the ashes' buyer.",run(){ const i = G.deck.findIndex(c=>cardDef(c).rarity==="starter"); if (i>=0) G.deck.splice(i,1); gainGold(30); return "The ashes sell surprisingly well. (+30 gold)"; }}]},
  {icon:"🎲",title:"The Gambler's Raft",text:"A raft, a dice cup, and a grin with too many teeth. \"Double or nothing, cartographer.\"",
   choices:[
     {icon:"🎲",title:"Roll",desc:"50%: gain 90 gold. 50%: lose 45 gold.",run(){ if (R.chance(0.5)) { gainGold(90); return "Snake eyes — for him. (+90 gold)"; } G.gold = Math.max(0, G.gold - 45); return "The grin widens. (-45 gold)"; }},
     {icon:"🧭",title:"Decline politely",desc:"Gain 15 gold for your manners.",run(){ gainGold(15); return "\"Manners! Rare down here.\" (+15 gold)"; }}]},
  {icon:"🗿",title:"Statue of the First Cartographer",text:"Her stone hand points up. Her stone pockets, tradition says, are for offerings — or for the bold.",
   choices:[
     {icon:"🙏",title:"Make an offering",desc:"Lose 25 gold. +6 max HP and heal 6.",run(){ G.gold = Math.max(0, G.gold - 25); G.maxHp += 6; heal(6); return "The stone hand warms. (+6 max HP)"; }},
     {icon:"🖐️",title:"Check her pockets",desc:"Gain 55 gold and a potion. She will remember this.",run(){ gainGold(55); const p = randomPotionId(); addPotion(p); return "55 gold and a " + POTION_BY_ID[p].name + ". The statue's eyes follow you."; }}]},
];

function makeShop() {
  const price = base => Math.round(base * (0.9 + R.next() * 0.3));
  G.shop = {
    cards: randomCardOffer(3, 0.06).map(id => ({
      id, sold: false,
      price: price(CARD_BY_ID[id].rarity === "rare" ? 145 : CARD_BY_ID[id].rarity === "uncommon" ? 95 : 60),
    })),
    relic: (() => { const id = randomRelic(); return id ? { id, price: price(160), sold: false } : null; })(),
    potion: { id: randomPotionId(), price: price(48), sold: false },
    removalPrice: hasRelic("deep-pockets") ? 0 : 75,
    removalUsed: false,
  };
}

const Act = {
  startRun(seed) {
    Sound.ensure();
    const input = document.querySelector("#seed-input");
    newRun(seed || (input && input.value.trim()) || undefined);
    mapPeekReturn = null;
    render();
    toast("Floor 1 — pick a glowing room. Elites 💀 guard relics; the boss 👑 waits at the top.");
  },
  chooseNode(id) {
    const node = G.map.byId[id];
    if (!reachableNodes().some(n => n.id === id)) return;
    Sound.play("click");
    enterNode(node);
    if (node.type === "combat" || node.type === "elite" || node.type === "boss") startCombat(node);
    else if (node.type === "shop") { makeShop(); G.screen = "shop"; }
    else if (node.type === "rest") G.screen = "rest";
    else if (node.type === "event") { G.event = R.pick(EVENTS); G.screen = "event"; }
    else if (node.type === "treasure") {
      const relic = randomRelic();
      G.treasure = relic ? { relic } : { gold: 85 };
      if (relic) grantRelic(relic); else gainGold(85);
      Sound.play("gold");
      G.screen = "treasure";
    }
    render();
  },
  leaveRoom() { G.screen = "map"; render(); },
  clickCard(uid) {
    const c = G.combat; if (!c || c.busy) return;
    const inst = c.hand.find(x => x.uid === uid);
    if (!inst) return;
    if (cardCost(inst) > c.energy) { toast("Not enough Energy — " + cardDef(inst).name + " costs " + cardCost(inst) + " ⚡"); return; }
    if (cardDef(inst).target === "enemy" && livingEnemies().length > 1 && c.selectedUid !== uid) {
      c.selectedUid = uid;
      toast(cardDef(inst).name + " — now click a target 🎯");
      render(); return;
    }
    playCard(uid);
  },
  clickEnemy(uid) {
    const c = G.combat; if (!c || c.busy) return;
    if (c.selectedUid) playCard(c.selectedUid, uid);
  },
  endTurn() { endTurn(); },
  potion(i) { usePotion(i); },
  takeCard(i) {
    const id = G.reward.cards[i];
    G.deck.push(makeCardInstance(id));
    this.finishReward("Drafted " + CARD_BY_ID[id].name + " — deck is now " + G.deck.length + " cards.");
  },
  skipCard() { this.finishReward("Skipped the draft — a lean deck draws its best cards."); },
  finishReward(msg) {
    if (G.reward && G.reward.potion) {
      if (!addPotion(G.reward.potion)) msg += " Potion belt full, so it stays behind.";
    }
    G.reward = null;
    G.screen = "map";
    render();
    toast(msg);
  },
  buyCard(i) {
    const item = G.shop.cards[i];
    if (item.sold || G.gold < item.price) { toast("Not enough gold 🪙"); return; }
    G.gold -= item.price; item.sold = true;
    G.deck.push(makeCardInstance(item.id));
    Sound.play("gold"); render();
    toast("Bought " + CARD_BY_ID[item.id].name + ".");
  },
  buyRelic() {
    const s = G.shop.relic;
    if (!s || s.sold || G.gold < s.price) { toast("Not enough gold 🪙"); return; }
    G.gold -= s.price; s.sold = true;
    grantRelic(s.id); Sound.play("power"); render();
    toast("Relic gained: " + RELIC_BY_ID[s.id].name);
  },
  buyPotion() {
    const s = G.shop.potion;
    if (!s || s.sold || G.gold < s.price) { toast("Not enough gold 🪙"); return; }
    if (!addPotion(s.id)) { toast("Potion belt is full (3 max)."); return; }
    G.gold -= s.price; s.sold = true;
    Sound.play("gold"); render();
  },
  buyRemoval() {
    if (G.shop.removalUsed || G.gold < G.shop.removalPrice) { toast("Not enough gold 🪙"); return; }
    deckPickMode = "remove";
    deckOverlay("✂️ Choose a card to remove forever", G.deck, true);
  },
  restHeal() {
    const h = heal(Math.floor(G.maxHp * 0.3));
    Sound.play("heal");
    G.screen = "map"; render();
    toast("Rested. +" + h + " HP — now " + G.hp + "/" + G.maxHp + ".");
  },
  restUpgrade() {
    deckPickMode = "upgrade";
    deckOverlay("🔨 Choose a card to upgrade", G.deck.filter(c => !c.upgraded), true);
  },
  deckPick(uid) {
    const inst = G.deck.find(c => c.uid === uid);
    if (!inst) return;
    if (deckPickMode === "upgrade") {
      inst.upgraded = true;
      deckPickMode = null;
      this.closeOverlay();
      G.screen = "map"; render();
      toast(cardDef(inst).name + "+ — upgraded by lantern-light.");
    } else if (deckPickMode === "remove") {
      G.gold -= G.shop.removalPrice;
      G.shop.removalUsed = true;
      G.deck = G.deck.filter(c => c.uid !== uid);
      deckPickMode = null;
      this.closeOverlay(); render();
      toast("Removed " + cardDef(inst).name + " from your deck.");
    }
  },
  eventChoice(i) {
    const msg = G.event.choices[i].run();
    if (G.hp <= 0) { endRun(false); return; }
    G.event = null;
    G.screen = "map"; render();
    toast(msg);
  },
  showDeck() { deckOverlay("🂠 Your deck", G.deck.slice().sort((a, b) => cardDef(a).name.localeCompare(cardDef(b).name)), false); },
  showPile(which) {
    const c = G.combat; if (!c) return;
    const piles = { draw: ["🂠 Draw pile", c.drawPile], discard: ["♻️ Discard pile", c.discardPile], exhaust: ["🔥 Exhausted", c.exhaustPile] };
    deckOverlay(piles[which][0], piles[which][1], false);
  },
  showMap() {
    if (G.screen === "map" || G.screen === "title" || G.screen === "end") return;
    mapPeekReturn = G.screen;
    G.screen = "map"; render();
    toast("Peeking at the chart — press M to return.");
  },
  closeOverlay() { $("#overlay").innerHTML = ""; deckPickMode = null; },
  toggleMute() { Sound.muted = !Sound.muted; render(); },
};
window.Act = Act;

document.addEventListener("keydown", ev => {
  if (ev.key === "Escape") { Act.closeOverlay(); return; }
  if (document.querySelector("#overlay .dim")) return;
  const k = ev.key.toLowerCase();
  if (k === "m") {
    if (mapPeekReturn) { G.screen = mapPeekReturn; mapPeekReturn = null; render(); }
    else Act.showMap();
    return;
  }
  if (k === "d") { Act.showDeck(); return; }
  if (G.screen === "combat" && G.combat) {
    if (k === "e") { Act.endTurn(); return; }
    if (ev.key === "Tab") {
      ev.preventDefault();
      const c = G.combat;
      const playable = c.hand.filter(x => cardCost(x) <= c.energy);
      if (playable.length) {
        const idx = playable.findIndex(x => x.uid === c.selectedUid);
        c.selectedUid = playable[(idx + 1) % playable.length].uid;
        render();
      }
      return;
    }
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 9 && G.combat.hand[n - 1]) Act.clickCard(G.combat.hand[n - 1].uid);
  } else if (G.screen === "reward" && G.reward) {
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 3) Act.takeCard(n - 1);
  } else if (G.screen === "title" && ev.key === "Enter") Act.startRun();
});

/* ---- deterministic staging for screenshots: rich real states, same code ---- */
function stageCover() {
  newRun("tideglass-cover");
  G.floor = 8; G.hp = 54; G.maxHp = 82; G.gold = 187;
  G.relics = ["brass-compass", "storm-lantern", "venom-vial", "captains-bell", "iron-keel"];
  G.potions = [makePotion("ember-draught"), makePotion("ward-tonic"), makePotion("swift-elixir")];
  G.deck = startingDeck().concat(["anchor-drop", "squall-fan", "salt-ward", "brine-lash", "harpoon-volley",
    "sailors-might", "still-water", "maelstrom", "read-currents", "glass-dagger"].map(id => makeCardInstance(id)));
  startCombat({ type: "elite", row: 7 });
  const c = G.combat;
  c.enemies = ["bell-golem", "lantern-eel", "chart-thief"].map(id => makeEnemy(id, 7));
  c.enemies[0].hp = 31; c.enemies[0].maxHp = 44; c.enemies[0].block = 8;
  c.enemies[0].move = { k: "attack", dmg: 11 }; c.enemies[0].status = { exposed: 2, venom: 4 };
  c.enemies[1].hp = 18; c.enemies[1].maxHp = 26;
  c.enemies[1].move = { k: "debuff", status: "exposed", amt: 1, label: "Exposes you" };
  c.enemies[1].status = { venom: 3 };
  c.enemies[2].hp = 22; c.enemies[2].maxHp = 24;
  c.enemies[2].move = { k: "attack", dmg: 5, hits: 2 }; c.enemies[2].status = { sapped: 1 };
  c.turn = 3; c.energy = 2; c.playerBlock = 9;
  c.playerStatus = { might: 1, thorns: 3 };
  c.hand = [makeCardInstance("anchor-drop"), makeCardInstance("squall-fan"), makeCardInstance("salt-ward"),
            makeCardInstance("brine-lash"), makeCardInstance("sailors-might"),
            makeCardInstance("still-water", true)];
  c.drawPile = G.deck.slice(0, 14).map(x => ({ ...x }));
  c.discardPile = G.deck.slice(0, 6).map(x => ({ ...x }));
  c.exhaustPile = G.deck.slice(0, 2).map(x => ({ ...x }));
  G.screen = "combat";
}
function stageMap() {
  newRun("tideglass-map");
  G.hp = 61; G.maxHp = 82; G.gold = 203;
  G.relics = ["brass-compass", "storm-lantern", "gilded-chart", "pearl-heart"];
  G.potions = [makePotion("ember-draught"), makePotion("healing-salve"), null];
  G.deck = G.deck.concat(["anchor-drop", "squall-fan", "maelstrom", "sailors-might", "venom-chart", "still-water"].map(id => makeCardInstance(id)));
  let node = G.map.rows[0][1];
  for (let r = 0; r < 6; r++) {
    G.visited.push(node.id);
    G.currentNode = node.id;
    const nextId = node.next.slice().sort((a, b) => Math.abs(G.map.byId[a].x - node.x) - Math.abs(G.map.byId[b].x - node.x))[0];
    node = G.map.byId[nextId];
  }
  G.floor = 7;
  G.screen = "map";
}
function stageReward() {
  newRun("tideglass-reward");
  G.floor = 6; G.hp = 58; G.maxHp = 82; G.gold = 214;
  G.relics = ["brass-compass", "storm-lantern", "kraken-tooth"];
  G.deck = G.deck.concat(["anchor-drop", "squall-fan", "venom-chart", "salt-ward"].map(id => makeCardInstance(id)));
  G.reward = { gold: 47, cards: ["leviathan-call", "cartographers-eye", "harpoon-volley"], relic: "tide-stone", potion: "venom-flask", elite: true };
  grantRelic("tide-stone");
  G.screen = "reward";
}
function stageShop() {
  newRun("tideglass-shop");
  G.floor = 9; G.hp = 66; G.maxHp = 82; G.gold = 286;
  G.relics = ["brass-compass", "venom-vial", "sailcloth", "anchor-charm"];
  G.potions = [makePotion("ember-draught"), null, makePotion("might-brew")];
  G.deck = G.deck.concat(["anchor-drop", "maelstrom", "sailors-might", "still-water", "glass-dagger"].map(id => makeCardInstance(id)));
  makeShop();
  G.shop.cards = [
    { id: "final-sounding", price: 148, sold: false },
    { id: "deep-breath", price: 92, sold: false },
    { id: "drowned-crown", price: 151, sold: false },
  ];
  G.shop.relic = { id: "moon-mirror", price: 164, sold: false };
  G.shop.potion = { id: "swift-elixir", price: 47, sold: false };
  G.screen = "shop";
}

(function boot() {
  const params = new URLSearchParams(location.search);
  const shot = params.get("shot");
  if (shot === "cover") stageCover();
  else if (shot === "map") stageMap();
  else if (shot === "reward") stageReward();
  else if (shot === "shop") stageShop();
  else if (params.get("seed")) { newRun(params.get("seed")); }
  else { newRun("preview"); G.screen = "title"; }
  render();
})();
