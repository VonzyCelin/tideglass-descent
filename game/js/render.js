/* Tideglass Descent — rendering. One screen at a time, rebuilt from state;
   cards, intents and piles are deliberately oversized so the game reads
   at a glance (and in a shrunken screenshot). */
"use strict";
const $ = sel => document.querySelector(sel);
function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }

let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
}
function shakeStage() {
  const s = $("#stage");
  s.classList.remove("shake"); void s.offsetWidth; s.classList.add("shake");
}
function floater(anchor, text, cls) {
  const layer = $("#floaters");
  const el = document.createElement("div");
  el.className = "floater " + (cls || "dmg");
  el.textContent = text;
  let x = 640, y = 300;
  const target = anchor === "energy" ? $(".energy-orb")
    : anchor === "hero" ? $(".hero .sprite")
    : document.querySelector('[data-foe="' + String(anchor).replace("foe-", "") + '"] .sprite');
  if (target) {
    const stage = $("#stage").getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const scale = stage.width / 1280;
    x = (r.left - stage.left) / scale + r.width / scale / 2 + (Math.random() * 50 - 25);
    y = (r.top - stage.top) / scale + 40;
  }
  el.style.left = x + "px"; el.style.top = y + "px";
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

function statusChips(status) {
  return Object.entries(status).filter(([, v]) => v > 0).map(([k, v]) => {
    const info = STATUS_INFO[k] || { icon: "•", label: k, tip: "" };
    return `<span class="status ${k}" title="${esc(info.tip)}">${info.icon} ${info.label} ${v}</span>`;
  }).join("");
}

function cardHtml(inst, opts) {
  opts = opts || {};
  const def = cardDef(inst);
  const cost = cardCost(inst);
  const playable = opts.playable !== false;
  const rot = opts.rot || 0;
  return `<div class="card ${def.type} ${def.rarity === "rare" ? "rare" : ""} ${inst.upgraded ? "upgraded" : ""} ${playable ? "" : "unplayable"} ${opts.picked ? "picked" : ""}"
      style="transform:rotate(${rot}deg)" ${opts.onclick ? `onclick="${opts.onclick}"` : ""} title="${esc(def.name)}">
    <div class="cost">${cost}</div>
    <div class="cname">${esc(def.name)}${inst.upgraded ? "+" : ""}</div>
    <div class="cart">${def.icon}</div>
    <div class="ctype">${def.type}${def.rarity === "rare" ? " · rare" : def.rarity === "uncommon" ? " · uncommon" : ""}</div>
    <div class="ctext">${cardText(inst)}</div>
    ${opts.key ? `<div class="ckey">${opts.key}</div>` : ""}
  </div>`;
}

function renderTopbar() {
  const relics = G.relics.map(id => {
    const r = RELIC_BY_ID[id];
    return `<div class="relic" title="${esc(r.name)} — ${esc(r.text)}">${r.icon}</div>`;
  }).join("");
  const potions = G.potions.map((p, i) => p
    ? `<div class="potion ${G.screen === "combat" ? "usable" : ""}" title="${esc(POTION_BY_ID[p.id].name)} — ${esc(POTION_BY_ID[p.id].text)}${G.screen === "combat" ? " (click to use)" : ""}" onclick="Act.potion(${i})">${POTION_BY_ID[p.id].icon}</div>`
    : `<div class="potion empty" title="Empty potion slot">·</div>`).join("");
  $("#topbar").innerHTML = `
    <div class="brand">TIDEGLASS<small>DESCENT</small></div>
    <div class="pill hp"><span class="ic">❤️</span> ${Math.max(0, G.hp)}/${G.maxHp}</div>
    <div class="pill gold"><span class="ic">🪙</span> ${G.gold}</div>
    <div class="pill floor"><span class="ic">🗺️</span> Floor ${G.floor || "—"}/13</div>
    <div class="pill"><span class="ic">🂠</span> Deck ${G.deck.length}</div>
    <div class="relicrow">${relics}</div>
    <div class="spacer"></div>
    <div class="relicrow">${potions}</div>
    <button class="topbtn" onclick="Act.showDeck()">🂠 Deck (D)</button>
    <button class="topbtn" onclick="Act.showMap()">🗺️ Map (M)</button>
    <button class="topbtn" onclick="Act.toggleMute()">${Sound.muted ? "🔇" : "🔊"}</button>`;
}

function render() {
  renderTopbar();
  const s = $("#screen");
  if (G.screen === "title") s.innerHTML = titleHtml();
  else if (G.screen === "map") s.innerHTML = mapHtml();
  else if (G.screen === "combat") s.innerHTML = combatHtml();
  else if (G.screen === "reward") s.innerHTML = rewardHtml();
  else if (G.screen === "shop") s.innerHTML = shopHtml();
  else if (G.screen === "rest") s.innerHTML = restHtml();
  else if (G.screen === "event") s.innerHTML = eventHtml();
  else if (G.screen === "treasure") s.innerHTML = treasureHtml();
  else if (G.screen === "end") s.innerHTML = endHtml();
  fitStage();
}

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  $("#stage").style.transform = `scale(${scale})`;
}
window.addEventListener("resize", fitStage);

function titleHtml() {
  const today = new Date().toISOString().slice(0, 10);
  return `<div class="title-wrap">
    <div class="game-title">TIDEGLASS</div>
    <div class="game-sub">⚓ Descent ⚓</div>
    <div class="title-card">You are the last <b>tide-cartographer</b>. The chart-house sank, its
      automatons still guard the stairs, and the <b>Drowned Cartographer</b> waits at the top
      with your name already written on his map. Climb <b>13 floors</b> of branching rooms,
      draft a deck from <b>36 cards</b>, collect <b>relics</b> and potions, and read every
      enemy <b>intent</b> before you spend your <b>Energy</b>. Death ends the run — the tide
      redraws the map every time.</div>
    <div style="display:flex;gap:16px">
      <button class="bigbtn" onclick="Act.startRun()">⚓ Begin the Descent</button>
      <button class="ghostbtn" onclick="Act.startRun('${today}')">📅 Daily seed</button>
    </div>
    <div class="seedrow">Seed <input id="seed-input" placeholder="random" maxlength="24">
      <span>same seed = same map, same offers</span></div>
    <div class="keys-hint"><b>1–9</b> play card &nbsp; <b>Tab</b> switch target &nbsp; <b>E</b> end turn
      &nbsp; <b>M</b> map &nbsp; <b>D</b> deck &nbsp; mouse works everywhere</div>
  </div>`;
}

function mapHtml() {
  const reach = reachableNodes().map(n => n.id);
  const all = [];
  for (const row of G.map.rows) for (const n of row) all.push(n);
  all.push(G.map.boss);
  let edges = "";
  for (const n of all) for (const nextId of n.next) {
    const t = G.map.byId[nextId];
    const walked = G.visited.includes(n.id) && G.visited.includes(t.id);
    const open = n.id === G.currentNode && reach.includes(t.id);
    edges += `<line x1="${n.x * 1228}" y1="${n.y * 548}" x2="${t.x * 1228}" y2="${t.y * 548}"
      stroke="${walked ? "#f0c75e" : open ? "#2dd4bf" : "#3d7a86"}" stroke-width="${walked || open ? 5 : 3}"
      stroke-dasharray="${walked || open ? "" : "7 7"}" opacity="${walked || open ? 0.95 : 0.55}"/>`;
  }
  const nodes = all.map(n => {
    const info = NODE_INFO[n.type];
    const cls = ["node", n.type,
      G.visited.includes(n.id) ? "done" : "",
      n.id === G.currentNode ? "current" : "",
      reach.includes(n.id) ? "reachable" : (G.visited.includes(n.id) ? "" : "locked")].join(" ");
    const click = reach.includes(n.id) ? `onclick="Act.chooseNode('${n.id}')"` : "";
    return `<div class="${cls}" style="left:${n.x * 100}%;top:${n.y * 100}%" ${click}
      title="${info.label} — floor ${n.row + 1}">${info.icon}<div class="nlabel">${info.label}</div></div>`;
  }).join("");
  const legend = Object.values(NODE_INFO).map(i => `<span>${i.icon} ${i.label}</span>`).join("");
  return `<div class="mapwrap">
    <div class="maphead"><h2>🗺️ Chart of the Sunken Stairs</h2>
      <div class="hint">${G.currentNode ? "Choose your next room — glowing nodes are reachable." : "Pick a starting room on the bottom row."}
      Seed <b>${esc(G.seed)}</b></div>
      <div class="legend">${legend}</div></div>
    <div class="mapboard"><svg class="edges" viewBox="0 0 1228 548" preserveAspectRatio="none">${edges}</svg>${nodes}</div>
  </div>`;
}

function combatHtml() {
  const c = G.combat;
  if (!c) return "";
  const foes = c.enemies.map(e => {
    const intent = intentText(e.move, statusOf(e.status, "might"));
    const hpPct = Math.max(0, (e.hp / e.maxHp) * 100);
    return `<div class="foe ${e.dead ? "dead" : ""} ${e.hitFlash ? "hit" : ""} ${c.selectedUid ? "targetable" : ""}"
        data-foe="${e.uid}" onclick="Act.clickEnemy(${e.uid})">
      ${e.dead ? "" : `<div class="intent ${intent.cls}" title="Intent: what it will do on its turn"><span class="ic">${intent.icon}</span>${intent.text}</div>`}
      <div class="sprite">${enemySprite(e.def)}</div>
      <div class="nameplate"><div class="nm">${e.def.elite ? "💀 " : ""}${esc(e.def.name)}</div>
        <div class="hpbar"><div class="fill" style="width:${hpPct}%"></div><div class="txt">❤️ ${e.hp}/${e.maxHp}</div></div>
        ${e.block ? `<div class="blockbadge">🛡️ Block ${e.block}</div>` : ""}
        <div class="statusrow">${statusChips(e.status)}</div>
      </div></div>`;
  }).join("");
  const n = c.hand.length;
  const hand = c.hand.map((inst, i) => {
    const rot = n > 1 ? (i - (n - 1) / 2) * 3.2 : 0;
    return cardHtml(inst, {
      rot, key: i + 1,
      playable: cardCost(inst) <= c.energy && !c.busy,
      picked: c.selectedUid === inst.uid,
      onclick: `Act.clickCard(${inst.uid})`,
    });
  }).join("");
  const banner = c.nodeType === "boss" ? "👑 <b>BOSS</b> — The Drowned Cartographer"
    : c.nodeType === "elite" ? "💀 <b>ELITE</b> — win a relic"
    : `⚔️ Floor ${G.floor} — Turn ${c.turn}`;
  return `<div class="combat">
    <div class="arena">
      <div class="turnbanner">${banner} · read the <b>intents</b> above each enemy</div>
      <div class="hero">
        <div class="sprite">${heroSprite()}</div>
        <div class="nameplate"><div class="nm">🧭 Tide Cartographer</div>
          <div class="hpbar hero-hp"><div class="fill" style="width:${Math.max(0, G.hp / G.maxHp * 100)}%"></div>
          <div class="txt">❤️ ${Math.max(0, G.hp)}/${G.maxHp}</div></div>
          ${c.playerBlock ? `<div class="blockbadge">🛡️ Block ${c.playerBlock}</div>` : ""}
          <div class="statusrow">${statusChips(c.playerStatus)}</div>
        </div>
      </div>
      <div class="foes">${foes}</div>
    </div>
    <div class="handzone">
      <div class="energy-orb" title="Energy: spend it to play cards; refills each turn">
        <div class="num">${c.energy}/${c.maxEnergy + statusOf(c.playerStatus, "focus")}</div><div class="lbl">⚡ ENERGY</div></div>
      <div class="pile draw" onclick="Act.showPile('draw')" title="Draw pile — click to peek">
        <div class="stack"><div class="n">${c.drawPile.length}</div><div style="font-size:26px">🂠</div></div>
        <div class="cap">DECK</div></div>
      <div class="hand">${hand || `<div style="font-size:22px;color:#a8d8d2;padding-bottom:90px">Hand empty — end your turn (E)</div>`}</div>
      <button class="endturn" ${c.busy ? "disabled" : ""} onclick="Act.endTurn()">End Turn ⏭️</button>
      <div class="pile discard" onclick="Act.showPile('discard')" title="Discard pile">
        <div class="stack"><div class="n">${c.discardPile.length}</div><div style="font-size:26px">♻️</div></div>
        <div class="cap">DISCARD</div></div>
      <div class="pile exhaust" onclick="Act.showPile('exhaust')" title="Exhausted cards are gone for this combat">
        <div class="stack"><div class="n">${c.exhaustPile.length}</div><div style="font-size:26px">🔥</div></div>
        <div class="cap">EXHAUST</div></div>
    </div>
  </div>`;
}

function rewardHtml() {
  const r = G.reward;
  const cards = r.cards.map((id, i) => cardHtml(makeCardInstance(id), { onclick: `Act.takeCard(${i})`, key: i + 1 })).join("");
  const loot = [`<span>🪙 +${r.gold} gold</span>`];
  if (r.relic) loot.push(`<span>${RELIC_BY_ID[r.relic].icon} Relic: ${esc(RELIC_BY_ID[r.relic].name)}</span>`);
  if (r.potion) loot.push(`<span>${POTION_BY_ID[r.potion].icon} Potion: ${esc(POTION_BY_ID[r.potion].name)}</span>`);
  return `<div class="panelwrap">
    <h2>${r.elite ? "💀 Elite Sunk!" : "⚔️ Victory!"}</h2>
    <div class="lootline">${loot.join("")}</div>
    <div class="sub">Draft <b>1 card</b> into your deck (${G.deck.length} cards) — or skip to keep it lean.
      ${r.relic ? "<br>" + esc(RELIC_BY_ID[r.relic].text) : ""}</div>
    <div class="draftrow">${cards}</div>
    <button class="ghostbtn" onclick="Act.skipCard()">Skip card → back to the map</button>
  </div>`;
}

function shopHtml() {
  const s = G.shop;
  const cards = s.cards.map((item, i) => `<div class="shopitem ${item.sold ? "sold" : ""}">
      ${cardHtml(makeCardInstance(item.id), { onclick: `Act.buyCard(${i})` })}
      <div><span class="price ${G.gold < item.price ? "cant" : ""}">🪙 ${item.price}</span></div></div>`).join("");
  const relic = s.relic ? `<div class="ware ${s.relic.sold ? "sold" : ""}" onclick="Act.buyRelic()">
      <div class="wic">${RELIC_BY_ID[s.relic.id].icon}</div><div class="wnm">${esc(RELIC_BY_ID[s.relic.id].name)}</div>
      <div class="wtx">${esc(RELIC_BY_ID[s.relic.id].text)}</div>
      <span class="price ${G.gold < s.relic.price ? "cant" : ""}">🪙 ${s.relic.price}</span></div>` : "";
  const potion = s.potion ? `<div class="ware ${s.potion.sold ? "sold" : ""}" onclick="Act.buyPotion()">
      <div class="wic">${POTION_BY_ID[s.potion.id].icon}</div><div class="wnm">${esc(POTION_BY_ID[s.potion.id].name)}</div>
      <div class="wtx">${esc(POTION_BY_ID[s.potion.id].text)}</div>
      <span class="price ${G.gold < s.potion.price ? "cant" : ""}">🪙 ${s.potion.price}</span></div>` : "";
  const removal = `<div class="ware ${s.removalUsed ? "sold" : ""}" onclick="Act.buyRemoval()">
      <div class="wic">✂️</div><div class="wnm">Card Removal</div>
      <div class="wtx">Cut one card from your deck forever. A lean deck draws its best cards more often.</div>
      <span class="price ${G.gold < s.removalPrice ? "cant" : ""}">🪙 ${s.removalPrice}</span></div>`;
  return `<div class="panelwrap">
    <h2>🪙 The Drowned Merchant</h2>
    <div class="sub">"Charts, charms and bottled storms — everything must go, the tide is coming in."
      You carry <b>🪙 ${G.gold}</b>.</div>
    <div class="shopgrid">${cards}</div>
    <div class="wares">${relic}${potion}${removal}</div>
    <button class="bigbtn" onclick="Act.leaveRoom()">Leave shop → map</button>
  </div>`;
}

function restHtml() {
  const healAmt = Math.floor(G.maxHp * 0.3);
  return `<div class="panelwrap">
    <h2>🔥 A Dry Alcove</h2>
    <div class="sub">A brazier still burns above the waterline. Rest, or hone a card by lantern-light.
      You are at <b>❤️ ${G.hp}/${G.maxHp}</b>.</div>
    <div class="choicecol">
      <button class="choice" onclick="Act.restHeal()"><div class="ct">🛌 Rest — heal ${healAmt} HP</div>
        <div class="cd">Sleep while the tide is out. Wake at ${Math.min(G.maxHp, G.hp + healAmt)}/${G.maxHp} HP.</div></button>
      <button class="choice" onclick="Act.restUpgrade()"><div class="ct">🔨 Upgrade a card</div>
        <div class="cd">Pick a card from your deck; it gains its stronger "+" form for the rest of the run.</div></button>
    </div>
  </div>`;
}

function eventHtml() {
  const ev = G.event;
  const choices = ev.choices.map((ch, i) =>
    `<button class="choice" onclick="Act.eventChoice(${i})"><div class="ct">${ch.icon} ${esc(ch.title)}</div>
     <div class="cd">${esc(ch.desc)}</div></button>`).join("");
  return `<div class="panelwrap">
    <h2>${ev.icon} ${esc(ev.title)}</h2>
    <div class="panel" style="max-width:900px"><div class="sub" style="font-size:21px">${esc(ev.text)}</div></div>
    <div class="choicecol">${choices}</div>
  </div>`;
}

function treasureHtml() {
  const t = G.treasure;
  return `<div class="panelwrap">
    <h2>🧰 A Sealed Chart-Chest</h2>
    <div class="panel" style="text-align:center;max-width:820px">
      <div style="font-size:84px">${t.relic ? RELIC_BY_ID[t.relic].icon : "🪙"}</div>
      <div class="sub" style="font-size:23px">${t.relic
        ? `Inside: <b>${esc(RELIC_BY_ID[t.relic].name)}</b> — ${esc(RELIC_BY_ID[t.relic].text)}`
        : `Inside: a hoard of <b>🪙 ${t.gold} gold</b>.`}</div>
    </div>
    <button class="bigbtn" onclick="Act.leaveRoom()">Take it → map</button>
  </div>`;
}

function endHtml() {
  const s = G.stats;
  const stats = [
    [G.floor, "floors climbed"], [s.kills, "enemies sunk"], [s.elites, "elites beaten"],
    [G.deck.length, "cards in deck"], [s.cardsPlayed, "cards played"], [s.goldEarned, "gold earned"],
  ].map(([v, k]) => `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`).join("");
  return `<div class="title-wrap">
    <div class="game-title" style="font-size:64px">${G.won ? "👑 THE MAP IS YOURS" : "🌊 THE TIDE TAKES YOU"}</div>
    <div class="title-card">${G.won
      ? "The Drowned Cartographer folds his chart, bows, and lets the water take him. Every stair is dry, every coast is true, and the last page of the atlas is yours to draw."
      : "The lantern gutters out on floor " + G.floor + ". Somewhere above, a pen scratches your name onto a fresh chart. The tide will redraw the stairs — climb again."}
      <br><b>Seed ${esc(G.seed)}</b> · ${G.relics.length} relics · ❤️ ${Math.max(0, G.hp)}/${G.maxHp}</div>
    <div class="endstats">${stats}</div>
    <div style="display:flex;gap:16px">
      <button class="bigbtn" onclick="Act.startRun()">⚓ New run</button>
      <button class="ghostbtn" onclick="Act.startRun('${esc(G.seed)}')">↻ Retry seed ${esc(G.seed)}</button>
    </div>
  </div>`;
}

function showOverlay(html) {
  $("#overlay").innerHTML = `<div class="dim" onclick="if(event.target===this)Act.closeOverlay()">${html}</div>`;
}
function deckOverlay(title, cards, clickMode) {
  const grid = cards.map(inst => cardHtml(inst, {
    onclick: clickMode ? `Act.deckPick(${inst.uid})` : "",
  })).join("");
  showOverlay(`<div class="panel" style="width:1120px;max-height:640px">
    <h2 style="color:#f5e3a8;font-size:32px;text-align:center;margin-bottom:6px">${esc(title)} (${cards.length})</h2>
    <div class="deckgrid">${grid || "<div style='font-size:20px;color:#a8d8d2'>Empty.</div>"}</div>
    <div style="text-align:center;margin-top:10px"><button class="ghostbtn" onclick="Act.closeOverlay()">Close (Esc)</button></div>
  </div>`);
}
