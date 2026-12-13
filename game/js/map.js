/* Tideglass Descent — the branching chart of rooms.
   12 rows climb to the boss. Each node links to 1-2 nodes in the next row,
   so every run is a route-planning problem: elites for relics, shops and
   rests to recover, events for gambles. */
"use strict";
const NODE_INFO = {
  combat:  {icon:"⚔️", label:"FIGHT"},
  elite:   {icon:"💀", label:"ELITE"},
  shop:    {icon:"🪙", label:"SHOP"},
  rest:    {icon:"🔥", label:"REST"},
  event:   {icon:"❓", label:"EVENT"},
  treasure:{icon:"🧰", label:"CHEST"},
  boss:    {icon:"👑", label:"BOSS"},
};
const MAP_ROWS = 12;

function nodeTypeFor(row, col, cols) {
  if (row === 0) return "combat";
  if (row === MAP_ROWS - 1) return "rest";
  if (row === 6) return col === Math.floor(cols / 2) ? "treasure" : (R.chance(0.5) ? "combat" : "event");
  const roll = R.next();
  if (row >= 3 && roll < 0.13) return "elite";
  if (roll < 0.24) return "shop";
  if (roll < 0.38) return "rest";
  if (roll < 0.58) return "event";
  return "combat";
}

function generateMap() {
  const rows = [];
  const slots = [0.16, 0.38, 0.62, 0.84];
  for (let r = 0; r < MAP_ROWS; r++) {
    const cols = r === 0 ? 3 : R.int(2, 4);
    const chosen = R.sample(slots, cols).sort((p, q) => p - q);
    const row = [];
    for (let c = 0; c < cols; c++) {
      row.push({
        id: r + "-" + c, row: r, col: c, cols,
        type: nodeTypeFor(r, c, cols),
        x: chosen[c] + (R.next() - 0.5) * 0.03,
        y: 0.955 - (0.845 * r) / MAP_ROWS,
        next: [],
      });
    }
    rows.push(row);
  }
  const boss = { id: "boss", row: MAP_ROWS, col: 0, cols: 1, type: "boss", x: 0.5, y: 0.055, next: [] };
  for (let r = 0; r < MAP_ROWS; r++) {
    const targets = r === MAP_ROWS - 1 ? [boss] : rows[r + 1];
    for (const node of rows[r]) {
      const sorted = targets.slice().sort((p, q) => Math.abs(p.x - node.x) - Math.abs(q.x - node.x));
      node.next.push(sorted[0].id);
      if (sorted.length > 1 && R.chance(0.55)) node.next.push(sorted[1].id);
    }
    // make sure every node above is reachable from somewhere below
    for (const t of targets) {
      if (!rows[r].some(n => n.next.includes(t.id))) {
        const nearest = rows[r].slice().sort((p, q) => Math.abs(p.x - t.x) - Math.abs(q.x - t.x))[0];
        nearest.next.push(t.id);
      }
    }
  }
  const byId = {};
  for (const row of rows) for (const n of row) byId[n.id] = n;
  byId[boss.id] = boss;
  return { rows, boss, byId };
}

function reachableNodes() {
  if (!G.currentNode) return G.map.rows[0];
  const cur = G.map.byId[G.currentNode];
  return cur.next.map(id => G.map.byId[id]);
}
function enterNode(node) {
  G.currentNode = node.id;
  G.visited.push(node.id);
  G.floor = node.row + 1;
  return node.type;
}
