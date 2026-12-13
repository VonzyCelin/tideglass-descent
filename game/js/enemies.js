/* Tideglass Descent — the drowned automatons of the sunken chart-house.
   Each enemy telegraphs its next move (its intent); patterns are data here
   and the combat engine walks them. Sprites are SVG drawn from shapes. */
"use strict";
const ENEMIES = [
  {id:"brine-rat",name:"Brine Rat",hp:[16,20],gold:[8,14],shape:"rat",c1:"#5b8c7a",c2:"#2f5748",
   moves:[{k:"attack",dmg:5},{k:"attack",dmg:7},{k:"debuff",status:"sapped",amt:1,label:"Saps you"}]},
  {id:"rust-crab",name:"Rust Crab",hp:[24,30],gold:[10,16],shape:"crab",c1:"#c96f4a",c2:"#7c3a21",
   moves:[{k:"attack",dmg:8},{k:"block",amt:9},{k:"attack",dmg:6,hits:2}]},
  {id:"lantern-eel",name:"Lantern Eel",hp:[20,26],gold:[10,17],shape:"eel",c1:"#3aa6a0",c2:"#175e63",
   moves:[{k:"attack",dmg:6},{k:"debuff",status:"exposed",amt:1,label:"Exposes you"},{k:"attack",dmg:9}]},
  {id:"kelp-wraith",name:"Kelp Wraith",hp:[22,28],gold:[12,18],shape:"wraith",c1:"#6ab04c",c2:"#2d5a27",
   moves:[{k:"debuff",status:"venom",amt:3,label:"Venom 3"},{k:"attack",dmg:7},{k:"buff",might:1,label:"Grows"}]},
  {id:"bell-golem",name:"Bell Golem",hp:[34,42],gold:[14,20],shape:"golem",c1:"#b08d57",c2:"#6e5227",
   moves:[{k:"attack",dmg:11},{k:"block",amt:12},{k:"attack",dmg:8},{k:"buff",might:2,label:"Rings louder"}]},
  {id:"chart-thief",name:"Chart Thief",hp:[18,24],gold:[16,26],shape:"thief",c1:"#8e6cc8",c2:"#4c2d7a",
   moves:[{k:"attack",dmg:5,hits:2},{k:"debuff",status:"sapped",amt:2,label:"Saps you"},{k:"attack",dmg:10}]},
  {id:"mirror-jelly",name:"Mirror Jelly",hp:[26,32],gold:[13,19],shape:"jelly",c1:"#e08ac2",c2:"#8a3d6e",
   moves:[{k:"block",amt:10},{k:"attack",dmg:9},{k:"debuff",status:"exposed",amt:2,label:"Exposes you"}]},
  {id:"anchor-knight",name:"Anchor Knight",hp:[40,48],gold:[16,24],shape:"knight",c1:"#7d94b8",c2:"#3c4f6e",
   moves:[{k:"attack",dmg:12},{k:"attack",dmg:7,hits:2},{k:"block",amt:14}]},
  {id:"siren-automaton",name:"Siren Automaton",hp:[30,38],gold:[15,22],shape:"siren",c1:"#d9a441",c2:"#8a5f14",
   moves:[{k:"debuff",status:"sapped",amt:2,label:"Dulls you"},{k:"attack",dmg:10},{k:"buff",might:2,label:"Tunes up"}]},
  {id:"abyss-urchin",name:"Abyss Urchin",hp:[28,36],gold:[13,20],shape:"urchin",c1:"#4a4e8c",c2:"#23264d",
   moves:[{k:"attack",dmg:4,hits:3},{k:"block",amt:8},{k:"attack",dmg:13}]},
  // ---- elites ----
  {id:"harbor-warden",name:"Harbor Warden",hp:[72,84],gold:[38,52],shape:"warden",c1:"#c0392b",c2:"#641e16",elite:true,
   moves:[{k:"attack",dmg:13},{k:"buff",might:2,label:"Sounds the alarm"},{k:"attack",dmg:8,hits:2},{k:"block",amt:16}]},
  {id:"glass-leviathan",name:"Glass Leviathan",hp:[88,100],gold:[42,58],shape:"leviathan",c1:"#38bdf8",c2:"#075985",elite:true,
   moves:[{k:"attack",dmg:16},{k:"debuff",status:"exposed",amt:2,label:"Exposes you"},{k:"attack",dmg:9,hits:2}]},
  {id:"tide-oracle",name:"Tide Oracle",hp:[64,76],gold:[40,55],shape:"oracle",c1:"#a78bfa",c2:"#4c1d95",elite:true,
   moves:[{k:"debuff",status:"venom",amt:5,label:"Venom 5"},{k:"attack",dmg:12},{k:"buff",might:3,label:"Foresees"}]},
  // ---- boss ----
  {id:"drowned-cartographer",name:"The Drowned Cartographer",hp:[165,180],gold:[120,150],shape:"boss",c1:"#f0c75e",c2:"#7c5a16",boss:true,
   moves:[{k:"attack",dmg:15},{k:"debuff",status:"exposed",amt:2,label:"Marks you"},{k:"attack",dmg:9,hits:3},
          {k:"block",amt:20},{k:"buff",might:2,label:"Redraws the coast"},{k:"attack",dmg:22}]},
];
const ENEMY_BY_ID = {};
for (const e of ENEMIES) ENEMY_BY_ID[e.id] = e;

function intentText(move, might) {
  if (!move) return {icon:"…",text:"",cls:""};
  if (move.k === "attack") {
    const d = move.dmg + (might || 0);
    return {icon:"⚔️", text: move.hits > 1 ? d + "×" + move.hits : "" + d, cls:""};
  }
  if (move.k === "block") return {icon:"🛡️", text:"" + move.amt, cls:"guard"};
  if (move.k === "buff") return {icon:"⬆️", text:"+" + move.might + " Might", cls:"buff"};
  return {icon:"🌀", text:move.label || "Debuff", cls:"debuff"};
}

/* Original SVG sprites: one silhouette family per shape, palette per enemy. */
function enemySprite(def) {
  const a = def.c1, b = def.c2;
  const eye = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff7d6"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="#12212e"/>`;
  const bodies = {
    rat:`<ellipse cx="110" cy="150" rx="72" ry="46" fill="${a}"/><circle cx="52" cy="122" r="34" fill="${a}"/>
      <circle cx="34" cy="94" r="15" fill="${b}"/><circle cx="66" cy="90" r="13" fill="${b}"/>
      <path d="M178 158 Q226 140 214 96" stroke="${b}" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M22 132 L-6 126 M24 142 L-4 146" stroke="#e8f4f1" stroke-width="3"/>${eye(44,118,8)}
      <path d="M70 196 l-8 18 M150 196 l8 18" stroke="${b}" stroke-width="10" stroke-linecap="round"/>`,
    crab:`<ellipse cx="110" cy="142" rx="66" ry="48" fill="${a}"/><path d="M44 120 Q4 84 22 44 Q58 40 62 84" fill="${b}"/>
      <path d="M176 120 Q216 84 198 44 Q162 40 158 84" fill="${b}"/>
      <path d="M52 182 L18 210 M84 190 L66 216 M136 190 L154 216 M168 182 L202 210" stroke="${b}" stroke-width="10" stroke-linecap="round"/>
      ${eye(88,104,9)}${eye(132,104,9)}<path d="M84 156 Q110 170 136 156" stroke="${b}" stroke-width="6" fill="none"/>`,
    eel:`<path d="M30 196 Q60 110 118 128 Q180 146 168 66 Q164 34 138 30" stroke="${a}" stroke-width="34" fill="none" stroke-linecap="round"/>
      <circle cx="140" cy="34" r="17" fill="#fef08a"/><circle cx="140" cy="34" r="26" fill="#fef08a" opacity="0.3"/>
      ${eye(158,72,8)}<path d="M168 92 q14 6 22 0" stroke="${b}" stroke-width="5" fill="none"/>
      <path d="M70 150 q-26 18 -44 8 M112 140 q-8 30 -30 36" stroke="${b}" stroke-width="8" fill="none" stroke-linecap="round"/>`,
    wraith:`<path d="M110 26 Q168 26 168 108 L168 196 L142 168 L118 200 L96 168 L72 200 L52 168 L52 108 Q52 26 110 26Z" fill="${a}" opacity="0.92"/>
      <path d="M66 60 Q50 130 62 190 M154 60 Q170 130 158 190" stroke="${b}" stroke-width="9" fill="none" opacity="0.7"/>
      ${eye(88,92,10)}${eye(132,92,10)}<ellipse cx="110" cy="132" rx="13" ry="19" fill="${b}"/>`,
    golem:`<path d="M62 70 Q110 18 158 70 L168 168 Q110 196 52 168Z" fill="${a}"/>
      <rect x="96" y="10" width="28" height="26" rx="7" fill="${b}"/><circle cx="110" cy="178" r="17" fill="${b}"/>
      <path d="M52 108 Q14 132 22 182 M168 108 Q206 132 198 182" stroke="${b}" stroke-width="17" fill="none" stroke-linecap="round"/>
      ${eye(88,96,9)}${eye(132,96,9)}<path d="M78 140 Q110 126 142 140" stroke="${b}" stroke-width="7" fill="none"/>`,
    thief:`<circle cx="110" cy="72" r="40" fill="${a}"/><path d="M66 58 Q110 6 154 58 L146 34 Q110 52 74 34Z" fill="${b}"/>
      <path d="M72 112 Q110 96 148 112 L162 206 L58 206Z" fill="${b}"/>
      <rect x="76" y="66" width="68" height="17" rx="8" fill="#12212e"/>${eye(92,74,6)}${eye(128,74,6)}
      <circle cx="172" cy="150" r="24" fill="#f0c75e"/><text x="172" y="159" font-size="24" text-anchor="middle">?</text>`,
    jelly:`<path d="M36 118 Q36 30 110 30 Q184 30 184 118 Q148 96 110 118 Q72 96 36 118Z" fill="${a}" opacity="0.9"/>
      <path d="M58 118 q-12 44 4 84 M92 118 q-6 50 6 88 M128 118 q6 50 -6 88 M162 118 q12 44 -4 84" stroke="${b}" stroke-width="9" fill="none" stroke-linecap="round"/>
      ${eye(86,84,9)}${eye(134,84,9)}<circle cx="110" cy="58" r="13" fill="#fff" opacity="0.55"/>`,
    knight:`<path d="M66 44 h88 l10 66 h-108Z" fill="${a}"/><rect x="80" y="72" width="60" height="13" rx="6" fill="#12212e"/>
      <path d="M110 44 Q110 6 148 2 Q128 26 126 44Z" fill="#e05252"/>
      <path d="M60 118 h100 l14 92 h-128Z" fill="${b}"/><path d="M110 128 v66 M84 152 h52" stroke="#f0c75e" stroke-width="9"/>
      <path d="M172 96 l34 96 M188 84 l18 14" stroke="#cbd5e1" stroke-width="10" stroke-linecap="round"/>`,
    siren:`<circle cx="110" cy="62" r="36" fill="${a}"/><path d="M74 52 Q110 4 146 52 L158 118 Q110 92 62 118Z" fill="${b}"/>
      <path d="M78 116 Q110 104 142 116 L156 208 Q110 188 64 208Z" fill="${a}"/>
      ${eye(94,62,7)}${eye(126,62,7)}<path d="M96 84 Q110 94 124 84" stroke="${b}" stroke-width="5" fill="none"/>
      <path d="M40 140 q-22 10 -30 -8 M180 140 q22 10 30 -8" stroke="${b}" stroke-width="9" fill="none" stroke-linecap="round"/>`,
    urchin:`<circle cx="110" cy="132" r="52" fill="${a}"/>
      ${Array.from({length:14},(_,i)=>{const t=i/14*Math.PI*2;const x1=110+Math.cos(t)*46,y1=132+Math.sin(t)*46,x2=110+Math.cos(t)*86,y2=132+Math.sin(t)*86;return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${b}" stroke-width="8" stroke-linecap="round"/>`;}).join("")}
      ${eye(92,124,9)}${eye(128,124,9)}<path d="M92 156 Q110 166 128 156" stroke="#e8f4f1" stroke-width="5" fill="none"/>`,
    warden:`<path d="M58 60 h104 l12 150 h-128Z" fill="${a}"/><circle cx="110" cy="46" r="34" fill="${b}"/>
      <path d="M76 34 h68 l-8 -24 h-52Z" fill="#f0c75e"/>${eye(94,46,8)}${eye(126,46,8)}
      <circle cx="110" cy="128" r="30" fill="#f5e3a8"/><path d="M110 104 v48 M86 128 h48" stroke="${b}" stroke-width="8"/>
      <path d="M46 96 Q8 130 20 186 M174 96 Q212 130 200 186" stroke="${b}" stroke-width="18" fill="none" stroke-linecap="round"/>`,
    leviathan:`<path d="M14 158 Q60 66 150 60 Q216 58 210 118 Q206 162 148 164 L60 178 Q22 180 14 158Z" fill="${a}" opacity="0.88"/>
      <path d="M196 84 l30 -34 M204 112 l34 -12" stroke="${b}" stroke-width="11" stroke-linecap="round"/>
      ${eye(178,104,10)}<path d="M150 146 q34 14 56 -4" stroke="${b}" stroke-width="7" fill="none"/>
      <path d="M70 176 q-14 26 -40 30 M126 172 q0 30 -22 42" stroke="${b}" stroke-width="11" fill="none" stroke-linecap="round"/>
      <circle cx="92" cy="104" r="16" fill="#fff" opacity="0.4"/><circle cx="128" cy="88" r="10" fill="#fff" opacity="0.4"/>`,
    oracle:`<circle cx="110" cy="86" r="58" fill="${a}"/><circle cx="110" cy="86" r="34" fill="#f5f3ff"/>
      <circle cx="110" cy="86" r="17" fill="#2e1065"/><circle cx="116" cy="79" r="6" fill="#fff"/>
      <path d="M52 70 Q18 96 34 140 M168 70 Q202 96 186 140" stroke="${b}" stroke-width="13" fill="none" stroke-linecap="round"/>
      <path d="M78 146 Q110 196 142 146 L132 214 L110 188 L88 214Z" fill="${b}"/>
      <path d="M66 34 l-16 -24 M110 28 V0 M154 34 l16 -24" stroke="${a}" stroke-width="9" stroke-linecap="round"/>`,
    boss:`<path d="M110 8 L150 52 L196 34 L178 92 L214 120 L172 140 L186 198 L128 176 L110 222 L92 176 L34 198 L48 140 L6 120 L42 92 L24 34 L70 52Z" fill="${b}"/>
      <circle cx="110" cy="112" r="66" fill="${a}"/>
      <path d="M62 62 Q110 30 158 62 L146 40 Q110 56 74 40Z" fill="#7c5a16"/>
      ${eye(86,104,11)}${eye(134,104,11)}
      <path d="M78 148 Q110 128 142 148" stroke="#7c5a16" stroke-width="8" fill="none"/>
      <path d="M58 176 Q110 200 162 176" stroke="#7c5a16" stroke-width="6" fill="none" stroke-dasharray="10 8"/>`,
  };
  return `<svg viewBox="0 0 220 224" role="img" aria-label="${def.name}">${bodies[def.shape] || bodies.golem}</svg>`;
}

function heroSprite() {
  return `<svg viewBox="0 0 220 248" role="img" aria-label="The Tide Cartographer">
    <path d="M70 108 Q110 92 150 108 L168 238 L52 238Z" fill="#0f766e"/>
    <path d="M70 108 Q110 92 150 108 L158 170 Q110 150 62 170Z" fill="#115e59"/>
    <circle cx="110" cy="66" r="38" fill="#f2c99a"/>
    <path d="M66 62 Q72 16 110 14 Q148 16 154 62 L138 44 Q110 58 82 44Z" fill="#134e4a"/>
    <circle cx="96" cy="68" r="5.5" fill="#12212e"/><circle cx="124" cy="68" r="5.5" fill="#12212e"/>
    <path d="M98 88 Q110 96 122 88" stroke="#9a3412" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M64 128 Q30 150 34 190" stroke="#0f766e" stroke-width="19" fill="none" stroke-linecap="round"/>
    <path d="M156 128 Q188 142 190 108" stroke="#0f766e" stroke-width="19" fill="none" stroke-linecap="round"/>
    <line x1="190" y1="108" x2="190" y2="84" stroke="#7c5a16" stroke-width="6"/>
    <rect x="172" y="46" width="36" height="42" rx="8" fill="#f59e0b" stroke="#7c5a16" stroke-width="5"/>
    <circle cx="190" cy="67" r="11" fill="#fef08a"/>
    <rect x="82" y="150" width="56" height="42" rx="6" fill="#f5e3a8" stroke="#7c5a16" stroke-width="4" transform="rotate(-5 110 171)"/>
    <path d="M92 178 Q104 160 118 172 T134 160" stroke="#0f766e" stroke-width="4" fill="none"/>
    <circle cx="96" cy="164" r="4" fill="#c0392b"/><circle cx="128" cy="182" r="4" fill="#c0392b"/>
  </svg>`;
}
