// Inline SVG icons. Pictures before words.
const svg = (body, vb = '0 0 64 64') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  play: svg('<path d="M22 14 L50 32 L22 50 Z" fill="currentColor" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>'),
  stop: svg('<rect x="17" y="17" width="30" height="30" rx="6" fill="currentColor"/>'),
  // mode: tap (a finger on a lily pad)
  tap: svg('<ellipse cx="32" cy="46" rx="22" ry="9" fill="#6fd27a"/><path d="M28 44 V18 a4 4 0 0 1 8 0 V32 l8 2 a5 5 0 0 1 4 6 l-2 8 H30 Z" fill="#fff" stroke="#1f3b4d" stroke-width="3" stroke-linejoin="round"/>'),
  // mode: mute (a sleeping lily pad)
  mute: svg('<ellipse cx="30" cy="44" rx="22" ry="10" fill="#9aa5ad"/><text x="38" y="30" font-size="20" font-weight="800" fill="#fff" font-family="ui-rounded,system-ui">z</text><text x="48" y="18" font-size="13" font-weight="800" fill="#fff" font-family="ui-rounded,system-ui">z</text>'),
  // mode: choose sequence (four little pads)
  seq: svg('<g fill="#fff"><rect x="10" y="10" width="19" height="19" rx="6" opacity=".55"/><rect x="35" y="10" width="19" height="19" rx="6" opacity=".55"/><rect x="10" y="35" width="19" height="19" rx="6"/><rect x="35" y="35" width="19" height="19" rx="6" opacity=".55"/></g>'),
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
