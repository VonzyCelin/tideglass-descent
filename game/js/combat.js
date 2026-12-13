/* Tideglass Descent — turn-based card combat.
   Energy, a hand of cards, draw/discard/exhaust piles, Block, and the four
   statuses (Exposed, Sapped, Venom, Might). Enemies telegraph intents;
   planning around them is the game. */
"use strict";

function encounterFor(node) {
  const row = node.row;
  if (node.type === "boss") return ["drowned-cartographer"];
  if (node.type === "elite") return [R.pick(["harbor-warden", "glass-leviathan", "tide-oracle"])];
  const easy = ["brine-rat", "rust-crab", "lantern-eel"];
  const mid = ["kelp-wraith", "bell-golem", "chart-thief", "mirror-jelly"];
  const hard = ["anchor-knight", "siren-automaton", "abyss-urchin", "bell-golem"];
  if (row <= 1) return R.chance(0.5) ? [R.pick(easy)] : [R.pick(easy), R.pick(easy)];
  if (row <= 5) return R.sample(easy.concat(mid), R.chance(0.65) ? 2 : 3).slice(0, R.chance(0.3) ? 3 : 2);
  if (row <= 9) return R.chance(0.45) ? [R.pick(hard), R.pick(mid)] : [R.pick(mid), R.pick(mid), R.pick(easy)];
  return R.chance(0.5) ? [R.pick(hard), R.pick(hard)] : [R.pick(hard), R.pick(mid), R.pick(mid)];
}

function makeEnemy(id, row) {
  const def = ENEMY_BY_ID[id];
  const scale = 1 + Math.max(0, row - 2) * 0.035;
  const hp = Math.round(R.int(def.hp[0], def.hp[1]) * scale);
  return {
    uid: uidCounter++, id, def, hp, maxHp: hp, block: 0,
    status: {}, moveIndex: R.int(0, def.moves.length - 1), move: null, dead: false, hitFlash: false,
  };
}
function rollIntent(enemy) {
  enemy.move = enemy.def.moves[enemy.moveIndex % enemy.def.moves.length];
  enemy.moveIndex++;
}

function startCombat(node) {
  const ids = encounterFor(node);
  const c = {
    nodeType: node.type, row: node.row, turn: 0, busy: false,
    energy: 3, maxEnergy: 3,
    drawPile: R.shuffle(G.deck.map(inst => ({ ...inst }))),
    hand: [], discardPile: [], exhaustPile: [],
    enemies: ids.map(id => makeEnemy(id, node.row)),
    playerBlock: 0, playerStatus: {},
    cardsThisTurn: 0, exhaustedThisCombat: 0, firstAttackDone: false,
    selectedUid: null, log: [],
  };
  G.combat = c;
  if (hasRelic("brass-compass")) c.playerBlock += 6;
  if (hasRelic("iron-keel")) addStatus(c.playerStatus, "might", 1);
  if (hasRelic("venom-vial")) for (const e of c.enemies) addStatus(e.status, "venom", 3);
  if (hasRelic("captains-bell")) for (const e of c.enemies) addStatus(e.status, "exposed", 1);
  for (const e of c.enemies) rollIntent(e);
  startPlayerTurn(true);
  G.screen = "combat";
}

function addStatus(status, kind, amt) {
  status[kind] = (status[kind] || 0) + amt;
  if (status[kind] <= 0) delete status[kind];
}
function statusOf(status, kind) { return status[kind] || 0; }

function startPlayerTurn(first) {
  const c = G.combat;
  c.turn++; G.stats.turns++;
  c.cardsThisTurn = 0;
  if (!first) {
    const keep = hasRelic("anchor-charm") ? Math.min(4, c.playerBlock) : 0;
    c.playerBlock = keep;
  }
  const regen = statusOf(c.playerStatus, "regen");
  if (regen && !first) { const h = heal(regen); if (h) floater("hero", "+" + h + " HP", "heal"); }
  c.energy = c.maxEnergy + statusOf(c.playerStatus, "focus");
  if (first && hasRelic("storm-lantern")) c.energy += 1;
  let draw = 5 + statusOf(c.playerStatus, "drawPlus");
  if (first && hasRelic("sailcloth")) draw += 1;
  drawCards(draw);
  if (first && hasRelic("moon-mirror") && G.deck.length) {
    const copy = { ...R.pick(G.deck), uid: uidCounter++, costOverride: 0 };
    if (c.hand.length < 10) c.hand.push(copy);
  }
  c.log.push("Turn " + c.turn + " — read the intents, then spend your Energy.");
}

function drawCards(n) {
  const c = G.combat;
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= 10) return;
    if (!c.drawPile.length) {
      if (!c.discardPile.length) return;
      c.drawPile = R.shuffle(c.discardPile);
      c.discardPile = [];
      toast("Discard pile shuffled into your deck");
    }
    c.hand.push(c.drawPile.pop());
  }
}

function livingEnemies() { return G.combat.enemies.filter(e => !e.dead); }

function damageEnemy(enemy, raw, isAttack) {
  const c = G.combat;
  if (enemy.dead) return 0;
  let dmg = raw;
  if (isAttack) {
    dmg += statusOf(c.playerStatus, "might");
    if (statusOf(c.playerStatus, "sapped")) dmg = Math.floor(dmg * 0.75);
    if (statusOf(enemy.status, "exposed")) dmg = Math.floor(dmg * 1.5);
    if (hasRelic("kraken-tooth") && !c.firstAttackDone) { dmg *= 2; c.firstAttackDone = true; }
  }
  dmg = Math.max(0, dmg);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const dealt = dmg - blocked;
  enemy.hp -= dealt;
  enemy.hitFlash = true;
  floater("foe-" + enemy.uid, dealt > 0 ? "-" + dealt : "BLOCKED", dealt >= 16 ? "big" : "dmg");
  Sound.play(dealt >= 16 ? "bigHit" : "hit");
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true; enemy.hp = 0;
    G.stats.kills++;
    floater("foe-" + enemy.uid, "SUNK!", "info");
    Sound.play("die");
  }
  return dealt;
}

function damagePlayer(raw, attacker) {
  const c = G.combat;
  let dmg = raw;
  if (attacker) {
    dmg += statusOf(attacker.status, "might");
    if (statusOf(attacker.status, "sapped")) dmg = Math.floor(dmg * 0.75);
    if (statusOf(c.playerStatus, "exposed")) dmg = Math.floor(dmg * 1.5);
  }
  dmg = Math.max(0, dmg);
  const blocked = Math.min(c.playerBlock, dmg);
  c.playerBlock -= blocked;
  const dealt = dmg - blocked;
  G.hp -= dealt;
  if (dealt > 0) { floater("hero", "-" + dealt, dealt >= 14 ? "big" : "dmg"); Sound.play("hurt"); shakeStage(); }
  else floater("hero", "BLOCKED", "block");
  const thorns = statusOf(c.playerStatus, "thorns");
  if (attacker && thorns && !attacker.dead) {
    attacker.hp -= thorns;
    floater("foe-" + attacker.uid, "-" + thorns + " 🌵", "dmg");
    if (attacker.hp <= 0) { attacker.dead = true; attacker.hp = 0; G.stats.kills++; }
  }
  return dealt;
}

function applyFx(fx, target) {
  const c = G.combat;
  for (const [kind, amt, extra] of fx) {
    switch (kind) {
      case "dmg": if (target) damageEnemy(target, amt, true); break;
      case "hits": if (target) for (let i = 0; i < extra && !target.dead; i++) damageEnemy(target, amt, true); break;
      case "dmgAll": for (const e of livingEnemies()) damageEnemy(e, amt, true); break;
      case "dmgRandom": { const es = livingEnemies(); if (es.length) damageEnemy(R.pick(es), amt, false); break; }
      case "dmgIfExposed": if (target && statusOf(target.status, "exposed")) damageEnemy(target, amt, true); break;
      case "dmgPerExhaust": if (target) damageEnemy(target, amt * Math.max(1, c.exhaustedThisCombat), true); break;
      case "doubleVenom": if (target && statusOf(target.status, "venom")) { addStatus(target.status, "venom", statusOf(target.status, "venom")); floater("foe-" + target.uid, "VENOM ×2", "venom"); } break;
      case "block": c.playerBlock += amt; floater("hero", "+" + amt + " 🛡️", "block"); Sound.play("block"); break;
      case "blockPerCard": { const b = amt * c.hand.length; c.playerBlock += b; floater("hero", "+" + b + " 🛡️", "block"); Sound.play("block"); break; }
      case "draw": drawCards(amt); break;
      case "energy": c.energy += amt; floater("energy", "+" + amt + " ⚡", "info"); break;
      case "heal": { const h = heal(amt); floater("hero", "+" + h + " HP", "heal"); Sound.play("heal"); break; }
      case "venom": if (target) { addStatus(target.status, "venom", amt); floater("foe-" + target.uid, "☠️ +" + amt, "venom"); Sound.play("venom"); } break;
      case "venomAll": for (const e of livingEnemies()) addStatus(e.status, "venom", amt); Sound.play("venom"); break;
      case "exposed": if (target) addStatus(target.status, "exposed", amt); break;
      case "exposedAll": for (const e of livingEnemies()) addStatus(e.status, "exposed", amt); break;
      case "sapped": if (target) addStatus(target.status, "sapped", amt); break;
      case "sappedAll": for (const e of livingEnemies()) addStatus(e.status, "sapped", amt); break;
      case "might": addStatus(c.playerStatus, "might", amt); Sound.play("power"); break;
      case "thorns": addStatus(c.playerStatus, "thorns", amt); Sound.play("power"); break;
      case "regen": addStatus(c.playerStatus, "regen", amt); Sound.play("power"); break;
      case "focus": addStatus(c.playerStatus, "focus", amt); Sound.play("power"); break;
      case "drawPlus": addStatus(c.playerStatus, "drawPlus", amt); Sound.play("power"); break;
      case "copyHand": {
        const others = c.hand.filter(x => x.uid !== (target && target.uid));
        if (others.length) for (let i = 0; i < amt && c.hand.length < 10; i++)
          c.hand.push({ ...R.pick(others), uid: uidCounter++, costOverride: 0 });
        break;
      }
      case "exhaustDraw": {
        const others = c.hand.slice();
        if (others.length) {
          const victim = R.pick(others);
          c.hand = c.hand.filter(x => x.uid !== victim.uid);
          c.exhaustPile.push(victim); c.exhaustedThisCombat++;
          toast(cardDef(victim).name + " exhausted");
        }
        drawCards(amt);
        break;
      }
    }
  }
}

function playCard(uid, targetUid) {
  const c = G.combat;
  if (!c || c.busy) return false;
  const inst = c.hand.find(x => x.uid === uid);
  if (!inst) return false;
  const def = cardDef(inst);
  const cost = cardCost(inst);
  if (cost > c.energy) { toast("Not enough Energy — that card costs " + cost + " ⚡"); return false; }
  let target = null;
  if (def.target === "enemy") {
    target = livingEnemies().find(e => e.uid === targetUid) || livingEnemies()[0];
    if (!target) return false;
  }
  c.energy -= cost;
  c.hand = c.hand.filter(x => x.uid !== uid);
  c.cardsThisTurn++; G.stats.cardsPlayed++;
  Sound.play("card");
  applyFx(cardFx(inst), target);
  if (def.type === "power" || def.exhaust) { c.exhaustPile.push(inst); c.exhaustedThisCombat++; }
  else c.discardPile.push(inst);
  if (hasRelic("tide-stone") && c.cardsThisTurn % 3 === 0) drawCards(1);
  c.selectedUid = null;
  afterAction();
  return true;
}

function usePotion(slot) {
  const c = G.combat;
  if (!c || G.screen !== "combat" || c.busy) return;
  const p = G.potions[slot];
  if (!p) return;
  G.potions[slot] = null;
  applyFx(POTION_BY_ID[p.id].fx, livingEnemies()[0]);
  toast(POTION_BY_ID[p.id].name + " used");
  afterAction();
}

function afterAction() {
  render();
  if (G.hp <= 0) return endRun(false);
  if (!livingEnemies().length) return winCombat();
}

function endTurn() {
  const c = G.combat;
  if (!c || c.busy) return;
  c.busy = true;
  const kept = [];
  for (const inst of c.hand) {
    if (cardDef(inst).retain) kept.push(inst);
    else c.discardPile.push(inst);
  }
  c.hand = kept;
  c.selectedUid = null;
  Sound.play("turn");
  render();
  let delay = 420;
  for (const enemy of livingEnemies()) {
    setTimeout(() => { enemyTurn(enemy); render(); }, delay);
    delay += 620;
  }
  setTimeout(() => {
    c.busy = false;
    if (G.hp <= 0) return endRun(false);
    if (!livingEnemies().length) return winCombat();
    for (const k of ["exposed", "sapped"]) if (c.playerStatus[k]) addStatus(c.playerStatus, k, -1);
    startPlayerTurn(false);
    render();
  }, delay + 120);
}

function enemyTurn(enemy) {
  const c = G.combat;
  if (enemy.dead || G.hp <= 0) return;
  const venom = statusOf(enemy.status, "venom");
  if (venom) {
    enemy.hp -= venom;
    floater("foe-" + enemy.uid, "-" + venom + " ☠️", "venom");
    Sound.play("venom");
    addStatus(enemy.status, "venom", -1);
    if (enemy.hp <= 0) { enemy.dead = true; enemy.hp = 0; G.stats.kills++; floater("foe-" + enemy.uid, "SUNK!", "info"); return; }
  }
  enemy.block = 0;
  const move = enemy.move;
  if (move.k === "attack") {
    const hits = move.hits || 1;
    for (let i = 0; i < hits && G.hp > 0; i++) damagePlayer(move.dmg, enemy);
  } else if (move.k === "block") {
    enemy.block += move.amt;
    floater("foe-" + enemy.uid, "+" + move.amt + " 🛡️", "block");
  } else if (move.k === "buff") {
    addStatus(enemy.status, "might", move.might);
    floater("foe-" + enemy.uid, "+" + move.might + " 💪", "info");
  } else if (move.k === "debuff") {
    addStatus(c.playerStatus, move.status, move.amt);
    floater("hero", (STATUS_INFO[move.status] || {}).icon + " " + move.label, "info");
  }
  for (const k of ["exposed", "sapped"]) if (enemy.status[k]) addStatus(enemy.status, k, -1);
  rollIntent(enemy);
}

function winCombat() {
  const c = G.combat;
  const isBoss = c.nodeType === "boss";
  const isElite = c.nodeType === "elite";
  if (isElite) G.stats.elites++;
  let gold = 0;
  for (const e of c.enemies) gold += R.int(e.def.gold[0], e.def.gold[1]);
  if (hasRelic("gilded-chart")) gold = Math.round(gold * 1.25);
  gainGold(gold);
  if (hasRelic("pearl-heart")) heal(4);
  Sound.play(isBoss ? "win" : "gold");
  if (isBoss) return endRun(true);
  G.reward = {
    gold,
    cards: randomCardOffer(3, isElite ? 0.12 : 0),
    relic: isElite ? randomRelic() : null,
    potion: R.chance(isElite ? 0.8 : 0.38) ? randomPotionId() : null,
    elite: isElite,
  };
  if (G.reward.relic) grantRelic(G.reward.relic);
  G.combat = null;
  G.screen = "reward";
  render();
}

function endRun(won) {
  G.won = won;
  G.screen = "end";
  Sound.play(won ? "win" : "lose");
  render();
}
