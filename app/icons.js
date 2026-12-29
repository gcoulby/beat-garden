// Inline SVG icons. Pictures before words.
const svg = (body, vb = '0 0 64 64') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  // Game: Echo frogs (a frog singing a note on a lily pad)
  echo: svg('<circle cx="32" cy="32" r="30" fill="#1d5c6e"/><ellipse cx="30" cy="46" rx="22" ry="8" fill="#4f9d5a"/><path d="M30 46 L52 42" stroke="#1d5c6e" stroke-width="3"/>'
    + '<ellipse cx="30" cy="38" rx="14" ry="10" fill="#5cb85c"/><circle cx="23" cy="28" r="5" fill="#5cb85c"/><circle cx="37" cy="28" r="5" fill="#5cb85c"/>'
    + '<circle cx="23" cy="28" r="3.2" fill="#fff"/><circle cx="37" cy="28" r="3.2" fill="#fff"/><circle cx="23.5" cy="28.5" r="1.8" fill="#1b1418"/><circle cx="37.5" cy="28.5" r="1.8" fill="#1b1418"/>'
    + '<ellipse cx="30" cy="40" rx="6" ry="4.5" fill="#ffe9d2"/><ellipse cx="30" cy="35" rx="3" ry="2.2" fill="#7a2638"/>'
    + '<ellipse cx="48" cy="20" rx="3.6" ry="2.8" fill="#ffd23f" transform="rotate(-20 48 20)"/><rect x="50.6" y="9" width="1.8" height="11" fill="#ffd23f"/><path d="M52 9 Q57 11 55 15" stroke="#ffd23f" stroke-width="1.8" fill="none"/>'),
  // Game: Firefly catch (a glowing firefly by a jar under the moon)
  firefly: svg('<circle cx="32" cy="32" r="30" fill="#232760"/><circle cx="18" cy="16" r="5" fill="#fff3c4"/><circle cx="21" cy="14" r="4.5" fill="#232760"/>'
    + '<rect x="30" y="30" width="20" height="24" rx="5" fill="rgba(200,230,255,.25)" stroke="#dcefff" stroke-width="2"/><rect x="31" y="26" width="18" height="5" rx="2" fill="#d9a441"/>'
    + '<circle cx="40" cy="44" r="7" fill="#e9ff70" opacity=".45"/><circle cx="37" cy="46" r="2" fill="#f4ffb0"/><circle cx="43" cy="40" r="2" fill="#f4ffb0"/><circle cx="41" cy="49" r="1.6" fill="#f4ffb0"/>'
    + '<circle cx="18" cy="38" r="10" fill="#e9ff70" opacity=".35"/><ellipse cx="13" cy="33" rx="5" ry="3" fill="#dce9ff" opacity=".8" transform="rotate(-30 13 33)"/><ellipse cx="23" cy="33" rx="5" ry="3" fill="#dce9ff" opacity=".8" transform="rotate(30 23 33)"/>'
    + '<circle cx="18" cy="34" r="3" fill="#3a3040"/><ellipse cx="18" cy="40" rx="3.4" ry="4.4" fill="#e9ff70"/>'),
  // Keep my tune: a frog's note going into sequence D
  keep: svg('<circle cx="22" cy="34" r="16" fill="#5cb85c"/><circle cx="16" cy="22" r="5" fill="#5cb85c"/><circle cx="28" cy="22" r="5" fill="#5cb85c"/><circle cx="16" cy="22" r="2.6" fill="#fff"/><circle cx="28" cy="22" r="2.6" fill="#fff"/><circle cx="16.4" cy="22.4" r="1.4" fill="#1b1418"/><circle cx="28.4" cy="22.4" r="1.4" fill="#1b1418"/><path d="M16 38 Q22 42 28 38" stroke="#1f4a22" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
    + '<path d="M36 34 H44" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><path d="M41 29 L46 34 L41 39" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<circle cx="54" cy="34" r="9" fill="#fff"/><text x="54" y="38.5" font-family="system-ui,sans-serif" font-weight="800" font-size="13" text-anchor="middle" fill="#1d2a33">D</text>'),
  // Scene: space station (an alien waving from a porthole, with a ringed planet)
  space: svg('<circle cx="32" cy="32" r="30" fill="#1a1440"/><circle cx="12" cy="14" r="1.4" fill="#fff"/><circle cx="52" cy="10" r="1.2" fill="#fff"/><circle cx="56" cy="50" r="1.3" fill="#fff"/>'
    + '<circle cx="50" cy="20" r="7" fill="#ff9fb7"/><ellipse cx="50" cy="20" rx="12" ry="3" fill="none" stroke="#ffe0b0" stroke-width="1.6" transform="rotate(-20 50 20)"/>'
    + '<circle cx="28" cy="36" r="17" fill="#2b3150"/><circle cx="28" cy="36" r="14" fill="#7c8cff"/><circle cx="28" cy="36" r="14" fill="none" stroke="#c3cae6" stroke-width="3"/>'
    + '<path d="M24 30 Q22 24 20 22 M32 30 Q34 24 36 22" stroke="#80ffdb" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="28" cy="40" rx="8" ry="9" fill="#80ffdb"/>'
    + '<circle cx="28" cy="37" r="3.2" fill="#fff"/><circle cx="28" cy="37.5" r="1.6" fill="#1b1418"/><path d="M25 43 Q28 45 31 43" stroke="#5a2430" stroke-width="1.4" fill="none" stroke-linecap="round"/>'),
  // Scene: night bakery (a puffed loaf in a baker's hat, by moonlight)
  bakery: svg('<circle cx="32" cy="32" r="30" fill="#5a3b38"/><circle cx="48" cy="16" r="6" fill="#fff3c4"/>'
    + '<rect x="16" y="10" width="20" height="14" rx="4" fill="#fff"/><circle cx="18" cy="11" r="5" fill="#fff"/><circle cx="26" cy="9" r="6" fill="#fff"/><circle cx="34" cy="11" r="5" fill="#fff"/>'
    + '<path d="M8 50 C8 26 56 26 56 50 Z" fill="#d89a5a"/><path d="M8 50 C8 30 40 28 44 32" fill="none" stroke="#f0c48a" stroke-width="3" stroke-linecap="round"/>'
    + '<path d="M20 38 L24 33 M30 37 L34 32 M40 38 L44 33" stroke="#fff1d8" stroke-width="2.6" stroke-linecap="round"/><rect x="6" y="50" width="52" height="5" rx="2" fill="#8a5a3c"/>'),
  // Scene: polar lights (a polar bear on the ice under green and pink northern lights)
  polar: svg('<circle cx="32" cy="32" r="30" fill="#14204a"/>'
    + '<path d="M6 24 Q20 8 32 20 T58 16" stroke="#63e6be" stroke-width="7" fill="none" stroke-linecap="round" opacity="0.8"/><path d="M8 32 Q24 20 36 28 T58 26" stroke="#f783ac" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.6"/>'
    + '<path d="M2 46 Q32 38 62 46 L62 64 L2 64 Z" fill="#e7f5ff"/><ellipse cx="46" cy="50" rx="8" ry="2.5" fill="#1c3d6e"/>'
    + '<ellipse cx="26" cy="44" rx="13" ry="8" fill="#fff"/><circle cx="16" cy="38" r="7" fill="#fff"/><circle cx="12" cy="33" r="2.4" fill="#fff"/><circle cx="20" cy="32.5" r="2.4" fill="#fff"/>'
    + '<circle cx="14" cy="38" r="1.2" fill="#1b1418"/><circle cx="19" cy="38" r="1.2" fill="#1b1418"/><ellipse cx="16.5" cy="41" rx="1.8" ry="1.2" fill="#1b1418"/>'),
  // Scene: snake jungle (a friendly snake popping out of a basket among leaves)
  snake: svg('<circle cx="32" cy="32" r="30" fill="#2b8a3e"/><ellipse cx="12" cy="18" rx="10" ry="4" fill="#51cf66" transform="rotate(-30 12 18)"/><ellipse cx="52" cy="22" rx="10" ry="4" fill="#40c057" transform="rotate(30 52 22)"/>'
    + '<path d="M32 48 C22 40 40 32 32 22" stroke="#ff922b" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M32 48 C22 40 40 32 32 22" stroke="#ffd43b" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
    + '<ellipse cx="32" cy="19" rx="9" ry="8" fill="#ff922b"/><circle cx="28.5" cy="17" r="2.6" fill="#fff"/><circle cx="35.5" cy="17" r="2.6" fill="#fff"/><circle cx="28.8" cy="17.5" r="1.4" fill="#1b1418"/><circle cx="35.8" cy="17.5" r="1.4" fill="#1b1418"/>'
    + '<path d="M29 22 Q32 24.5 35 22" stroke="#5a2430" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="25" cy="21" r="1.4" fill="#ff8fab"/><circle cx="39" cy="21" r="1.4" fill="#ff8fab"/>'
    + '<path d="M18 44 L46 44 L42 60 L22 60 Z" fill="#c8955a"/><path d="M20 50 H44 M21 55 H43" stroke="#8a5a3c" stroke-width="1.6"/><rect x="17" y="42" width="30" height="4" rx="2" fill="#ffd43b"/>'),
  // Scene: city rooftops (lit windows, a pigeon on the ledge)
  roof: svg('<circle cx="32" cy="32" r="30" fill="#6b3f7a"/><circle cx="48" cy="14" r="5" fill="#fff3c4"/>'
    + '<rect x="8" y="26" width="22" height="36" fill="#7a4a52"/><rect x="32" y="32" width="24" height="30" fill="#4f5d75"/>'
    + '<rect x="12" y="32" width="6" height="6" fill="#ffd166"/><rect x="21" y="32" width="6" height="6" fill="#ff8fab"/><rect x="12" y="43" width="6" height="6" fill="#7bdff2"/><rect x="21" y="43" width="6" height="6" fill="#ffd166"/>'
    + '<rect x="36" y="38" width="7" height="6" fill="#c77dff"/><rect x="46" y="38" width="7" height="6" fill="#80ed99"/><rect x="36" y="48" width="7" height="6" fill="#ffd166"/>'
    + '<ellipse cx="20" cy="22" rx="6" ry="4" fill="#b7b9c6"/><circle cx="25" cy="18" r="2.8" fill="#b7b9c6"/><circle cx="26" cy="17.5" r="0.9" fill="#1b1418"/><path d="M27.5 18 L30 19 L27.5 19.8 Z" fill="#ff9f43"/><rect x="6" y="25" width="26" height="2.5" fill="#5a3640"/>'),
  // Scene: night garden (a flower opening under the moon, with fireflies)
  garden: svg('<circle cx="32" cy="32" r="30" fill="#23285a"/><circle cx="46" cy="16" r="7" fill="#fff6d8"/>'
    + '<path d="M32 60 Q32 46 32 38" stroke="#3d7a5a" stroke-width="3.5" fill="none" stroke-linecap="round"/><ellipse cx="25" cy="50" rx="7" ry="3" fill="#4f8f6a" transform="rotate(25 25 50)"/>'
    + '<g transform="translate(32 32)"><ellipse cx="0" cy="-9" rx="5" ry="9" fill="#ff8fab"/><ellipse cx="0" cy="-9" rx="5" ry="9" fill="#ffafcc" transform="rotate(72)"/><ellipse cx="0" cy="-9" rx="5" ry="9" fill="#ff8fab" transform="rotate(144)"/><ellipse cx="0" cy="-9" rx="5" ry="9" fill="#ffafcc" transform="rotate(216)"/><ellipse cx="0" cy="-9" rx="5" ry="9" fill="#ff8fab" transform="rotate(288)"/><circle r="5" fill="#fff3a0"/></g>'
    + '<circle cx="14" cy="22" r="2.5" fill="#fff6a0"/><circle cx="52" cy="40" r="2.2" fill="#fff6a0"/><circle cx="18" cy="40" r="1.8" fill="#fff6a0"/>'),
  // Scene: underwater band (a smiling fish singing among bubbles)
  sea: svg('<circle cx="32" cy="32" r="30" fill="#1e7fb8"/><path d="M4 50 Q32 44 60 50 L60 58 Q32 66 4 58 Z" fill="#d9c08f"/>'
    + '<path d="M14 32 L4 24 L4 40 Z" fill="#e07a52"/><ellipse cx="28" cy="32" rx="16" ry="12" fill="#ff9f6e"/><path d="M22 22 Q28 14 34 21" fill="#e07a52"/>'
    + '<circle cx="36" cy="28" r="4" fill="#fff"/><circle cx="37" cy="28" r="2.2" fill="#1b1418"/><ellipse cx="42" cy="35" rx="3" ry="4" fill="#5a2430"/>'
    + '<circle cx="50" cy="20" r="3.5" fill="none" stroke="#e6fbff" stroke-width="1.6"/><circle cx="54" cy="10" r="2.5" fill="none" stroke="#e6fbff" stroke-width="1.4"/><circle cx="46" cy="12" r="1.8" fill="none" stroke="#e6fbff" stroke-width="1.2"/>'),
  // Scene: dinosaur valley (a friendly green dinosaur in front of a little volcano)
  dino: svg('<circle cx="42" cy="42" r="38" fill="#ffd9a8"/><path d="M52 40 L62 18 L72 40 Z" fill="#a88b7a"/><circle cx="62" cy="14" r="5" fill="#fff" fill-opacity="0.85"/>'
    + '<path d="M8 62 Q4 54 14 50 Q22 56 26 58 Z" fill="#3f8f4a"/><ellipse cx="36" cy="58" rx="18" ry="13" fill="#5cb85c"/><ellipse cx="40" cy="62" rx="9" ry="6" fill="#d8f0c0"/>'
    + '<path d="M24 46 L28 38 L32 46 Z M33 44 L37 36 L41 44 Z M42 45 L46 38 L49 46 Z" fill="#a8e08a"/>'
    + '<path d="M46 54 Q52 40 58 36" stroke="#5cb85c" stroke-width="9" stroke-linecap="round" fill="none"/><ellipse cx="62" cy="34" rx="10" ry="8" fill="#5cb85c"/>'
    + '<circle cx="64" cy="31" r="2.6" fill="#1b1418"/><path d="M62 38 Q66 41 70 37" stroke="#5a2430" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
    + '<rect x="26" y="66" width="6" height="8" rx="2" fill="#3f8f4a"/><rect x="40" y="66" width="6" height="8" rx="2" fill="#3f8f4a"/>', '0 0 84 84'),
  // Game: Mole band (a mole in a woolly hat peeking out of its hill, singing a note)
  mole: svg('<circle cx="42" cy="42" r="38" fill="#7ccf5a"/>'
    + '<path d="M18 50 C18 34 28 22 42 22 C56 22 66 34 66 50 Z" fill="#6d5a63"/>'
    + '<path d="M27 30 C30 18 54 18 57 30 Z" fill="#ff5c8a"/><rect x="25" y="28" width="34" height="6" rx="3" fill="#d63d6c"/><circle cx="42" cy="16" r="4" fill="#ffd1dd"/>'
    + '<circle cx="35" cy="40" r="2.6" fill="#1b1418"/><circle cx="49" cy="40" r="2.6" fill="#1b1418"/><ellipse cx="42" cy="47" rx="5" ry="3.8" fill="#ff9fb4"/>'
    + '<ellipse cx="42" cy="62" rx="30" ry="12" fill="#8a5a35"/><ellipse cx="42" cy="56" rx="22" ry="5" fill="#2a1a12"/>'
    + '<path d="M18 50 C18 54 22 56 24 56 L60 56 C62 56 66 54 66 50 L60 56 Z" fill="#6d5a63"/>'
    + '<ellipse cx="42" cy="60" rx="24" ry="5" fill="#a56d43"/><ellipse cx="27" cy="58" rx="6" ry="3.5" fill="#ff9fb4"/><ellipse cx="57" cy="58" rx="6" ry="3.5" fill="#ff9fb4"/>'
    + '<ellipse cx="68" cy="26" rx="5" ry="4" fill="#ffd23f" transform="rotate(-20 68 26)"/><rect x="71" y="8" width="2.6" height="18" fill="#ffd23f"/><path d="M73.6 8 C79 10 80 14 77 18 L73.6 13 Z" fill="#ffd23f"/>', '0 0 84 84'),
  // Arrows for slower and faster
  left: svg('<path d="M40 14 L20 32 L40 50" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'),
  right: svg('<path d="M24 14 L44 32 L24 50" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'),
  // Scene: the koi pond (a white and red koi seen from above, in a ring of water)
  koi: svg('<circle cx="42" cy="42" r="38" fill="#2a4f6a"/><circle cx="42" cy="42" r="30" fill="none" stroke="#8fd3ff" stroke-opacity="0.35" stroke-width="2"/>'
    + '<path d="M26 22 C34 14 50 14 56 24 C62 34 58 48 50 58 L46 64 L54 76 L42 70 L32 76 L38 64 L34 58 C26 48 20 32 26 22 Z" fill="#fbf4ea"/>'
    + '<ellipse cx="40" cy="26" rx="10" ry="7" fill="#e8462e"/><ellipse cx="46" cy="44" rx="7" ry="9" fill="#e8462e"/><ellipse cx="36" cy="54" rx="5" ry="4" fill="#e8462e"/>'
    + '<ellipse cx="24" cy="38" rx="8" ry="3.5" fill="#fbf4ea" fill-opacity="0.7" transform="rotate(-35 24 38)"/><ellipse cx="58" cy="38" rx="8" ry="3.5" fill="#fbf4ea" fill-opacity="0.7" transform="rotate(35 58 38)"/>'
    + '<circle cx="34" cy="20" r="2" fill="#1b1b22"/><circle cx="48" cy="20" r="2" fill="#1b1b22"/>', '0 0 84 84'),
  // Scene: the fox den (a fox face under a little moon)
  fox: svg('<circle cx="70" cy="14" r="8" fill="#fff3d1"/>'
    + '<path d="M14 18 L22 50 L38 34 Z M70 18 L62 50 L46 34 Z" fill="#e8742c"/>'
    + '<path d="M18 24 L24 44 L33 35 Z M66 24 L60 44 L51 35 Z" fill="#fff1e0"/>'
    + '<path d="M14 18 L17 30 L21 22 Z M70 18 L67 30 L63 22 Z" fill="#2b1b1b"/>'
    + '<path d="M42 30 C56 30 64 40 72 54 C58 56 50 64 42 78 C34 64 26 56 12 54 C20 40 28 30 42 30 Z" fill="#e8742c"/>'
    + '<path d="M13 54 C24 50 32 52 38 56 L42 54 L46 56 C52 52 60 50 71 54 C58 56 50 64 42 78 C34 64 26 56 13 54 Z" fill="#fff1e0"/>'
    + '<ellipse cx="32" cy="50" rx="3.5" ry="4.5" fill="#2a1608"/><ellipse cx="52" cy="50" rx="3.5" ry="4.5" fill="#2a1608"/>'
    + '<ellipse cx="42" cy="70" rx="4" ry="3" fill="#1e1414"/>', '0 0 84 84'),
  // Scene: the record shop cat (ginger tabby with a record)
  cat: svg('<circle cx="66" cy="70" r="20" fill="#141218"/><circle cx="66" cy="70" r="6" fill="#ff9a4d"/><path d="M18 30 L22 8 L36 22 Z M66 30 L62 8 L48 22 Z" fill="#f0a04b"/><path d="M22 26 L24 14 L32 22 Z M62 26 L60 14 L52 22 Z" fill="#ff9fb2"/><ellipse cx="42" cy="40" rx="27" ry="23" fill="#f0a04b"/><path d="M36 19 l2 8 M42 18 v9 M48 19 l-2 8" stroke="#c9712a" stroke-width="3" stroke-linecap="round"/><ellipse cx="42" cy="50" rx="12" ry="8" fill="#fde7c8"/><ellipse cx="32" cy="38" rx="5" ry="6" fill="#6fcf7f"/><ellipse cx="52" cy="38" rx="5" ry="6" fill="#6fcf7f"/><ellipse cx="33" cy="38.5" rx="2" ry="4.5" fill="#16141c"/><ellipse cx="53" cy="38.5" rx="2" ry="4.5" fill="#16141c"/><path d="M39 46 h6 l-3 3 z" fill="#ff8fa3"/><path d="M42 49 q-3 4 -6 2 M42 49 q3 4 6 2" stroke="#7a4a2a" stroke-width="1.6" fill="none" stroke-linecap="round"/>', '0 0 90 90'),
  play: svg('<path d="M22 14 L50 32 L22 50 Z" fill="currentColor" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>'),
  stop: svg('<rect x="17" y="17" width="30" height="30" rx="6" fill="currentColor"/>'),
  // mode: tap (a finger on a lily pad)
  tap: svg('<ellipse cx="32" cy="46" rx="22" ry="9" fill="#6fd27a"/><path d="M28 44 V18 a4 4 0 0 1 8 0 V32 l8 2 a5 5 0 0 1 4 6 l-2 8 H30 Z" fill="#fff" stroke="#1f3b4d" stroke-width="3" stroke-linejoin="round"/>'),
  // mode: mute (a sleeping lily pad)
  mute: svg('<ellipse cx="30" cy="44" rx="22" ry="10" fill="#9aa5ad"/><text x="38" y="30" font-size="20" font-weight="800" fill="#fff" font-family="ui-rounded,system-ui">z</text><text x="48" y="18" font-size="13" font-weight="800" fill="#fff" font-family="ui-rounded,system-ui">z</text>'),
  // mode: choose sequence (four little pads)
  seq: svg('<g fill="#fff"><rect x="10" y="10" width="19" height="19" rx="6" opacity=".55"/><rect x="35" y="10" width="19" height="19" rx="6" opacity=".55"/><rect x="10" y="35" width="19" height="19" rx="6"/><rect x="35" y="35" width="19" height="19" rx="6" opacity=".55"/></g>'),
  // Projects
  moon: svg('<path d="M40 10a22 22 0 1 0 14 34A18 18 0 0 1 40 10z" fill="#ffe9a8"/><circle cx="48" cy="16" r="2" fill="#fff"/><circle cx="54" cy="26" r="1.5" fill="#fff"/>'),
  rain: svg('<path d="M18 36a10 10 0 0 1 2-20 14 14 0 0 1 26 2 9 9 0 0 1 2 18z" fill="#cfe3f2"/><g stroke="#6cc4ff" stroke-width="4" stroke-linecap="round"><path d="M22 44l-3 8"/><path d="M33 44l-3 8"/><path d="M44 44l-3 8"/></g>'),
  record: svg('<circle cx="32" cy="32" r="24" fill="#2b2d42"/><circle cx="32" cy="32" r="17" fill="none" stroke="#4a4e69" stroke-width="2"/><circle cx="32" cy="32" r="9" fill="#ff8a3d"/><circle cx="32" cy="32" r="2.5" fill="#2b2d42"/>'),
  sun: svg('<circle cx="32" cy="32" r="12" fill="#ffd166"/><g stroke="#ffb703" stroke-width="4" stroke-linecap="round"><path d="M32 8v7M32 49v7M8 32h7M49 32h7M15 15l5 5M44 44l5 5M49 15l-5 5M20 44l-5 5"/></g>'),
  // Characters
  boombox: svg('<rect x="8" y="20" width="48" height="30" rx="6" fill="#ff8a3d"/><path d="M18 20v-6h28v6" fill="none" stroke="#2b2d42" stroke-width="4" stroke-linecap="round"/><circle cx="21" cy="36" r="8" fill="#2b2d42"/><circle cx="43" cy="36" r="8" fill="#2b2d42"/><circle cx="21" cy="36" r="3" fill="#ffd166"/><circle cx="43" cy="36" r="3" fill="#ffd166"/>'),
  // Keys sets
  piano: svg('<rect x="8" y="14" width="48" height="36" rx="5" fill="#fff" stroke="#2b2d42" stroke-width="3"/><g fill="#2b2d42"><rect x="16" y="14" width="5" height="20" rx="1"/><rect x="27" y="14" width="5" height="20" rx="1"/><rect x="38" y="14" width="5" height="20" rx="1"/></g><g stroke="#2b2d42" stroke-width="2"><path d="M20 34v16M31 34v16M42 34v16"/></g>'),
  bass: svg('<path d="M24 54c-8 0-12-6-10-12 1-4 5-5 5-9s-3-6-1-10c2-5 8-6 12-3l16-16 4 4-16 16c3 4 2 10-3 12-4 2-6-1-10 0s-4 6-1 9c2 2 6 2 8 0" fill="#c97b3d" stroke="#5a3b22" stroke-width="2.5" stroke-linejoin="round"/><path d="M42 12l6 6" stroke="#2b2d42" stroke-width="4" stroke-linecap="round"/>'),
  lead: svg('<g stroke="#5a3b22" stroke-width="2"><rect x="8" y="30" width="10" height="22" rx="3" fill="#b8c4d6"/><rect x="21" y="26" width="10" height="26" rx="3" fill="#c9d3e2"/><rect x="34" y="22" width="10" height="30" rx="3" fill="#d8e0ec"/><rect x="47" y="18" width="10" height="34" rx="3" fill="#e6ecf5"/></g><path d="M14 6l14 16" stroke="#5a3b22" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="6" r="5" fill="#c77dff"/>'),
  sax: svg('<path d="M40 6l6 4-4 6v24c0 10-7 16-16 16S10 50 12 42l6-1c-1 5 3 9 8 9s10-4 10-10V16z" fill="#f2b84b" stroke="#8a5a12" stroke-width="2.5" stroke-linejoin="round"/><g fill="#8a5a12"><circle cx="38" cy="24" r="2"/><circle cx="38" cy="31" r="2"/><circle cx="38" cy="38" r="2"/></g>'),
  rec: svg('<circle cx="32" cy="32" r="15" fill="#ff4d6a"/>'),
  bin: svg('<path d="M14 20h36M26 20v-5h12v5M18 20l3 30h22l3-30" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
  undo: svg('<path d="M24 38L12 26l12-12" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 26h24a14 14 0 0 1 0 28h-8" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>'),
  star: svg('<path d="M32 8l6.5 15 16.5 1.3-12.6 10.6 4 16.1L32 42.3 17.6 51l4-16.1L9 24.3 25.5 23z" fill="#ffe066"/>'),
  mic: svg('<rect x="24" y="8" width="16" height="30" rx="8" fill="currentColor"/><path d="M16 30a16 16 0 0 0 32 0" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M32 46v10" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>'),
  headphones: svg('<path d="M12 38 V32 a20 20 0 0 1 40 0 V38" fill="none" stroke="#2b2d42" stroke-width="6" stroke-linecap="round"/><rect x="7" y="34" width="13" height="20" rx="6" fill="#ff6b9a"/><rect x="44" y="34" width="13" height="20" rx="6" fill="#ff6b9a"/>'),
  marimba: svg('<g stroke="#5a3b22" stroke-width="2"><rect x="8" y="14" width="8" height="38" rx="3" fill="#e0a96d"/><rect x="19" y="18" width="8" height="32" rx="3" fill="#e8b27a"/><rect x="30" y="22" width="8" height="26" rx="3" fill="#efbd88"/><rect x="41" y="26" width="8" height="20" rx="3" fill="#f5c897"/></g><line x1="54" y1="8" x2="40" y2="30" stroke="#5a3b22" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="31" r="5" fill="#ff6b5e"/>'),
  frog: svg(`<ellipse cx="50" cy="62" rx="34" ry="26" fill="#5fcf5a"/><ellipse cx="50" cy="70" rx="20" ry="13" fill="#d9f7b5"/>
    <circle cx="33" cy="36" r="13" fill="#5fcf5a"/><circle cx="67" cy="36" r="13" fill="#5fcf5a"/>
    <circle cx="33" cy="35" r="9" fill="#fff"/><circle cx="67" cy="35" r="9" fill="#fff"/>
    <circle cx="34" cy="36" r="5" fill="#1b1b24"/><circle cx="68" cy="36" r="5" fill="#1b1b24"/>
    <path d="M36 52 Q50 60 64 52" fill="none" stroke="#2e6b2c" stroke-width="3" stroke-linecap="round"/>
    <circle cx="28" cy="53" r="4" fill="#ff8296" opacity=".5"/><circle cx="72" cy="53" r="4" fill="#ff8296" opacity=".5"/>`, '0 0 100 100'),
};
