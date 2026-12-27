// The HUD's drawn icon set: small duotone SVGs, ink outline over flat colour.
//
// Game text keeps writing emoji ("🪿 HONK!") because they read well in code;
// ico() swaps every one this file knows for its drawing on the way into the
// page. Players' own quick-chat reactions skip ico() and stay emoji.

const C = { paper: '#fff6e0', coral: '#e8674d', brass: '#e9b44c', leaf: '#5fa56b', sky: '#8fcbe0', plum: '#8a6bb0', stone: '#bdb7c9', wood: '#b07a4a', white: '#ffffff', ghost: '#d3f1f0', ink: '#2b1d45' };
const p = (d, fill = 'none', extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const dot = (x, y, r = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#2b1d45" stroke="none"/>`;
const circ = (x, y, r, fill = 'none', extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;

// a ball is a face: googly eyes on a coloured ball, plus the thing that makes it that ball
const INK = 'stroke="#2b1d45"';
const eyes = (dy = 0, look = 0.6) => [8.6, 15.4].map(x => `<circle cx="${x}" cy="${10.8 + dy}" r="3" fill="#fff" ${INK} stroke-width="1.1"/><circle cx="${x + look}" cy="${11.4 + dy}" r="1.35" fill="#2b1d45" stroke="none"/>`).join('');
const ball = (fill, extra, dy, look) => `<circle cx="12" cy="12" r="9.6" fill="${fill}" ${INK}/>${eyes(dy, look)}${extra}`;
const mouth = d => `<path d="${d}" ${INK} fill="none"/>`;

const ICONS = {
  // clubs
  driver: p('M20 2.5 11.5 15') + p('M12.4 14.4C8 12.6 2.6 14.4 2.6 18c0 2.3 1.9 3 4.6 3h3.9c2.4 0 3.3-2.6 1.3-6.6z', C.coral) + p('M5.4 17.2c.9-1 2.2-1.4 3.6-1.3'),
  wood: p('M20 2.5 11.8 15.4') + p('M12.6 15c-3.6-1.3-8.4-.2-8.4 2.9 0 2 1.7 2.7 4 2.7h3.2c2.1 0 2.8-2.2 1.2-5.6z', C.wood) + p('M9 18h.01M11 18h.01'),
  iron: p('M20 2.5 12.8 15') + p('M13.4 14.6 5 16.2c-1.8.5-2.2 4 .1 4.4l7 .4c1.5 0 2.2-1 2.2-2.6z', C.stone) + p('M7 18.2l4.6.2'),
  wedge: p('M20 2.5 13.6 13.6') + p('M14.4 13.2 5.6 14c-2.6.8-2.6 6.4.4 7l5.8.2c1.8 0 2.8-1.2 3-3.2z', C.brass) + p('M7 16.6l5 .1M7 18.8l4.6.1'),
  putter: p('M18.5 2.5 13 16.5') + p('M3 16.6h11.6v4H3z', C.leaf) + p('M8.8 16.8v1.6'),
  // the course
  flag: p('M7 21V3') + p('M7 4c4-1.9 6.4 1.9 11.5 0v7.4c-5 1.9-7.5-1.9-11.5 0z', C.coral) + p('M3.6 21h8.4'),
  holed: p('M10 16V2.8') + p('M10 3.5c3-1.3 4.7 1.3 8.5 0v5.4c-3.8 1.3-5.5-1.3-8.5 0z', C.coral) + `<ellipse cx="12" cy="17.8" rx="8.5" ry="3.2" fill="${C.leaf}"/>` + circ(14, 17, 2, C.white),
  wind: p('M2.5 9h11a3 3 0 1 0-2.8-4M2.5 13h16a2.8 2.8 0 1 1-2.7 3.6M2.5 17h8.5'),
  arrow: p('M21.5 12 3.5 4.3 7.5 12l-4 7.700z', C.coral),   // points right: the HUD turns it
  map: p('M3 6.5 9 4.3l6 2.2 6-2.2v13.2l-6 2.2-6-2.2-6 2.2z', C.paper) + p('M9 4.5v12.8M15 6.7v12.8') + p('M11 13.5l2.2-2.6', 'none', `stroke="${C.coral}" stroke-width="2"`) + dot(18, 9.5, 1.3),
  scope: circ(12, 12, 7.2, C.sky) + p('M12 2.5v6M12 15.5v6M2.5 12h6M15.5 12h6') + `<circle cx="12" cy="12" r="1.5" fill="${C.coral}" stroke="none"/>`,
  tree: p('M12 2.5 6 10h2.5L4.5 16.5h15L15.5 10H18z', C.leaf) + p('M12 16.5V21.5'),
  sand: p('M2.5 18c3-5.5 7-7 10-4.5 2.6-2 6.5-1 9 4.5z', '#f0d394') + circ(12.5, 9, 3, C.white) + p('M6.5 16.2h.01M16.5 15.8h.01M11.5 16h.01'),
  tomb: p('M6 20.5V10a6 6 0 0 1 12 0v10.5z', C.stone) + p('M12 8.3v6.4M9.6 10.7h4.8M3.5 20.5h17'),
  // the locals
  goose: p('M5.8 6.2C5.8 4 7.4 2.5 9.4 2.5s3.4 1.5 3.4 3.6c0 2.6-1.4 3.9-1.2 7 1.6-1 3.4-1.2 5.2-1 1.8.1 3.1-.6 4.7-1.9.4 6.2-2.8 11.1-8.7 11.1-4.7 0-7-2.5-7-6.1 0-3.3 2-4.7 1.7-6.9z', C.white) + p('M6 5 1.8 7.2l5 1.6', C.brass) + dot(8.9, 5.7, 1.1) + p('M11.5 15.3c1.7 1.5 4 1.5 5.7 0'),
  ghost: p('M5 20.5V11a7 7 0 0 1 14 0v9.5l-2.4-1.9-2.3 1.9-2.3-1.9-2.3 1.9-2.3-1.9z', C.ghost) + dot(9.6, 10.8, 1.3) + dot(14.4, 10.8, 1.3) + p('M10.5 14.3h3'),
  crown: p('M4 18.5 2.8 7.8l5 3.6L12 4.5l4.2 6.9 5-3.6L20 18.5z', C.brass) + p('M4.5 21h15'),
  foot: p('M8 20.5c-3 0-4-2.4-3.2-5C5.7 12.8 7 9.5 11 9c4-.5 6.5 1.5 6.3 4.3-.2 2.6-2.6 2.7-4 4.2-1.2 1.3-2.5 3-5.3 3z', C.wood) + circ(7.3, 7, 1.5, C.wood) + circ(11, 5, 1.6, C.wood) + circ(15, 5.2, 1.6, C.wood) + circ(18.5, 7.6, 1.5, C.wood),
  chick: circ(12, 13.5, 7, '#ffd766') + dot(9.7, 12, 1.1) + dot(14.3, 12, 1.1) + p('M10.8 14.6h2.4L12 16.3z', C.coral) + p('M12 6.5c-.5-1.7.3-3 1.5-3.5'),
  // buttons
  sound: p('M3.5 9.3h3.7L12 5.2v13.6l-4.8-4.1H3.5z', C.brass) + p('M15.3 9a4.2 4.2 0 0 1 0 6M18 6.3a8 8 0 0 1 0 11.4'),
  muted: p('M3.5 9.3h3.7L12 5.2v13.6l-4.8-4.1H3.5z', C.stone) + p('M15.5 9.5l5 5M20.5 9.5l-5 5'),
  mic: `<rect x="8.7" y="2.8" width="6.6" height="11.4" rx="3.3" fill="${C.coral}"/>` + p('M5.3 11.5a6.7 6.7 0 0 0 13.4 0M12 18.2v3M8.5 21.2h7'),
  micoff: `<rect x="8.7" y="2.8" width="6.6" height="11.4" rx="3.3" fill="${C.stone}"/>` + p('M5.3 11.5a6.7 6.7 0 0 0 13.4 0M12 18.2v3M8.5 21.2h7M4 3.5l16 17'),
  menu: p('M5 7h14M5 12h14M5 17h14', 'none', 'stroke-width="2.3"'),
  help: p('M8.3 8.7a3.8 3.8 0 1 1 5.7 3.3c-1.4.8-2 1.5-2 3M12 19.2v.1', 'none', 'stroke-width="2.3"'),
  chat: p('M3 5h18v12h-9.5L7 21v-4H3z', C.paper) + dot(8, 11, 1.2) + dot(12, 11, 1.2) + dot(16, 11, 1.2),
  play: p('M7 4.5 19 12 7 19.5z', 'currentColor'),
  pause: p('M8 5v14M16 5v14', 'none', 'stroke-width="3.2"'),
  aim: p('M2.5 12h19M6.5 7.8 2.5 12l4 4.2M17.5 7.8l4 4.2-4 4.2', 'none', 'stroke-width="2"'),
  swing: p('M7.5 4v15M3.8 15.3 7.5 19l3.7-3.7M16.5 20V5M12.8 8.7 16.5 5l3.7 3.7', 'none', 'stroke-width="2"'),
  hand: p('M7.5 13V6.2a1.5 1.5 0 0 1 3 0V11 4.5a1.5 1.5 0 0 1 3 0V11 5.7a1.5 1.5 0 0 1 3 0v6.6V8.8a1.4 1.4 0 0 1 2.8 0v5.4c0 4.2-2.7 7-6.5 7-3 0-4.7-1.4-6.2-4l-2.4-4.1c-.9-1.6 1.1-3 2.3-1.6z', '#f4c9a0'),
  mouse: `<rect x="6" y="2.8" width="12" height="18.4" rx="6" fill="${C.paper}"/>` + p('M12 6.5v3.5', 'none', `stroke="${C.coral}" stroke-width="2.4"`),
  pad: p('M7.5 7h9c3 0 5 3.5 5 8 0 2.5-1.3 4-3 4-1.9 0-2.6-3-4.5-3h-4c-1.9 0-2.6 3-4.5 3-1.7 0-3-1.5-3-4 0-4.5 2-8 5-8z', C.plum) + p('M8.5 9.8v3.4M6.8 11.5h3.4') + dot(15.3, 10.6) + dot(17.2, 12.8),
  people: circ(8.5, 8, 3.3, C.brass) + p('M2.5 20c0-4 2.5-6.3 6-6.3s6 2.3 6 6.3z', C.brass) + circ(16.5, 9, 2.7, C.coral) + p('M16.3 13.8c3.2 0 5.2 2.2 5.2 6.2h-4.3'),
  golfer: p('M19.5 3 10.5 15.5') + p('M11.3 15c-3.4-1.3-7.8 0-7.8 3 0 1.9 1.5 2.5 3.6 2.5h2.9c2.1 0 2.9-2.2 1.3-5.5z', C.coral) + circ(18, 18.5, 2.5, C.white),
  // things that happen
  burst: p('M12 2.5l2.2 5 4.8-2.3-1.5 5 4.3 2.3-4.6 1.9 1.3 5.1-4.6-2.2L12 21.5l-1.9-4.2-4.6 2.2 1.3-5.1-4.6-1.9 4.3-2.3-1.5-5 4.8 2.3z', C.brass) + circ(12, 12.3, 2.3, C.coral, 'stroke="none"'),
  sparkle: p('M10 3.5c.8 4.7 2.3 6.2 7 7-4.7.8-6.2 2.3-7 7-.8-4.7-2.3-6.2-7-7 4.7-.8 6.2-2.3 7-7z', C.brass) + p('M18.5 14.5c.4 2.1 1 2.7 3 3-2 .4-2.6 1-3 3-.4-2-1-2.6-3-3 2-.3 2.6-.9 3-3z', C.paper),
  swirl: p('M12 12.5a1.7 1.7 0 0 1 1.7-1.7c2 0 3 1.7 3 3.2 0 2.8-2.3 4.5-4.9 4.5C8.3 18.5 6 15.8 6 12.5 6 8.5 9.2 5.5 13 5.5c4.5 0 7.8 3.5 7.8 8', 'none', `stroke="${C.plum}" stroke-width="2.6"`),
  lock: p('M7.5 11V8a4.5 4.5 0 0 1 9 0v3') + `<rect x="5" y="11" width="14" height="9.8" rx="2" fill="${C.brass}"/>` + p('M12 14.5v2.8'),
  pin: p('M9.8 3.6a2.2 2.2 0 0 1 4.4 0c0 2.6-.7 3.3-.2 5.4.6 2.4 2.2 3.9 2.2 7.3 0 2.4-.7 4-1.4 5.2H9.2c-.7-1.2-1.4-2.8-1.4-5.2 0-3.4 1.6-4.9 2.2-7.3.5-2.1-.2-2.8-.2-5.4z', C.white) + p('M9.9 7.3h4.2', 'none', `stroke="${C.coral}" stroke-width="2.2"`),
  scales: p('M12 3.5v17M7.5 20.5h9M4.5 7h15M4.5 7 2 13h5zM19.5 7 17 13h5z', C.brass),
  sleep: p('M4 7h6l-6 7h6M13 4h7l-7 8h7', 'none', 'stroke-width="2"'),
  away: p('M6.5 18.5a4 4 0 0 1-.4-8A6 6 0 0 1 17.5 9.5a4.5 4.5 0 0 1 .3 9z', C.stone) + p('M4 4l16 17'),
  hourglass: p('M6 3h12M6 21h12M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9') + p('M9 21c.5-2.5 1.8-3.6 3-4.3 1.2.7 2.5 1.8 3 4.3z', C.brass),
  horn: p('M3 9.5h4L17.5 4.5v14L7 13.5H3z', C.coral) + p('M7 13.7l1.5 6h3l-1.3-4.8M20.5 9v5'),
  coin: circ(12, 12, 9, C.brass) + circ(12, 12, 5.8) + p('M12 9.3v5.4'),
  tooth: p('M6 4.5c2.5-1.5 4 .3 6 .3s3.5-1.8 6-.3c3 2 1.5 6.5.5 9-.8 2.2-.7 7-2.7 7-2.2 0-1.5-5.5-3.8-5.5S10.4 20.5 8.2 20.5c-2 0-1.9-4.8-2.7-7-1-2.5-2.5-7 .5-9z', C.white),
  brolly: p('M2.5 12.5a9.5 9.5 0 0 1 19 0c-2-1.7-4.3-1.7-6.3 0-2-1.7-4.4-1.7-6.4 0-2-1.7-4.3-1.7-6.3 0z', C.coral) + p('M12 3V2M12 11.5v7.3a2 2 0 0 0 4 0'),
  radio: `<rect x="3" y="8.5" width="18" height="12" rx="2" fill="${C.wood}"/>` + p('M6 8.5 17 3.5') + circ(8.8, 14.5, 2.8, C.paper) + p('M14.5 12.5h3.5M14.5 16.3h3.5'),
  chute: p('M3 11a9 8 0 0 1 18 0c-1.5-1.2-3-1.2-4.5 0-1.5-1.2-3-1.2-4.5 0-1.5-1.2-3-1.2-4.5 0-1.5-1.2-3-1.2-4.5 0z', C.paper) + p('M3 11l7.5 7M21 11l-7.5 7') + circ(12, 19, 2.3, C.brass),
  shades: p('M2.5 9h19M3.5 9c0 4.5 1.2 7 4 7s3.7-2.5 3.9-5M20.5 9c0 4.5-1.2 7-4 7s-3.7-2.5-3.9-5') + p('M3.5 9h7.9c0 4.5-1.2 7-3.9 7s-4-2.5-4-7zM12.6 9h7.9c0 4.5-1.2 7-4 7s-3.9-2.5-3.9-7z', C.plum),
  crate: p('M3.5 8 12 4l8.5 4v9L12 21l-8.5-4z', C.wood) + p('M3.5 8 12 12l8.5-4M12 12v9'),
  dice: `<rect x="4" y="4" width="16" height="16" rx="3.5" fill="${C.white}"/>` + dot(8.5, 8.5, 1.4) + dot(15.5, 15.5, 1.4) + dot(12, 12, 1.4),
  star: p('M12 3l2.7 5.9 6.3.7-4.7 4.3 1.3 6.3L12 17l-5.6 3.2 1.3-6.3L3 9.6l6.3-.7z', C.brass),
  trophy: p('M7 4h10v6a5 5 0 0 1-10 0z', C.brass) + p('M7 5.5H3.5c0 3.5 1.5 5 4 5M17 5.5h3.5c0 3.5-1.5 5-4 5M12 15v3M8 21h8c0-2-1.5-3-4-3s-4 1-4 3z'),
  shake: p('M2.5 8.5 7 6.5l5 1.5 5-1.5 4.5 2v7.5l-3 1-5 3.5-7-3.5-4-1z', '#f4c9a0') + p('M12 8l-3 4c1.5 1 3 .5 4-1l5 5'),
  rugby: `<ellipse cx="12" cy="12" rx="10" ry="6" fill="${C.wood}" transform="rotate(-35 12 12)"/>` + p('M8.5 14.5l7-5M10 11.3l1.5 2.2M12.5 9.6l1.5 2.2'),
  egg: p('M12 2.8c3.8 0 6.8 5.6 6.8 10.2a6.8 6.8 0 0 1-13.6 0C5.2 8.4 8.2 2.8 12 2.8z', '#fff3d6') + p('M9 8.5c-.8 1.2-1.3 2.7-1.3 4'),
  potato: p('M5 9c2-4.5 7.5-6 11.5-4s5 7 3 10.5-7 5.5-11.5 4S3 13.5 5 9z', '#c79a5e') + p('M9 9.5h.01M14 8h.01M15.5 13.5h.01M10 15h.01', 'none', 'stroke-width="2.2"'),
  wash: p('M5 21V8a4.5 4.5 0 0 1 9 0') + p('M9.5 11.5a4.5 4 0 0 1 9 0z', C.sky) + p('M10.5 14.5v2M14 14.5v4M17.5 14.5v2', 'none', `stroke="${C.sky}" stroke-width="2"`),
  knife: p('M4 20 14.5 9.5c3-3 5.5-5 6-6 .5 3-1 8-4.5 10.5L12.5 16.5z', C.stone) + p('M4 20l5-5', 'none', `stroke="${C.wood}" stroke-width="3.6"`),
  fish: p('M2.5 12.5c3-5.3 9.5-6.3 13.5-1.3l5-3.7c-.6 3.5-.6 6.5 0 10l-5-3.7c-4 5-10.5 4-13.5-1.3z', C.sky) + dot(7, 11.5, 1.1) + p('M11 9.8c1 1.7 1 3.7 0 5.4'),
  grip: p('M2.5 12h4M17.5 12h4', 'none', 'stroke-width="3"') + `<rect x="6.5" y="7" width="11" height="10" rx="3.5" fill="#f4c9a0"/>` + p('M9.5 7v5M12.3 7v5M15 7v5'),
  skull: p('M12 3a7.7 7.7 0 0 0-7.7 7.5c0 2.7 1.3 4.3 3.2 5.3V20h9v-4.2c1.9-1 3.2-2.6 3.2-5.3A7.7 7.7 0 0 0 12 3z', C.white) + dot(9, 10.8, 1.9) + dot(15, 10.8, 1.9) + p('M10.5 20v-2.5M13.5 20v-2.5'),
  // power-ups
  bucket: p('M4.5 8h15L17.8 20.5H6.2z', C.leaf) + `<ellipse cx="12" cy="8" rx="7.5" ry="2.3" fill="${C.paper}"/>` + p('M4.5 8C5 1.5 19 1.5 19.5 8'),
  ring: circ(12, 12, 9.3, C.white) + p('M5.4 5.4l3.8 3.8M18.6 5.4l-3.8 3.8M5.4 18.6l3.8-3.8M18.6 18.6l-3.8-3.8', 'none', `stroke="${C.coral}" stroke-width="4" stroke-linecap="butt"`) + circ(12, 12, 9.3) + circ(12, 12, 3.9, C.sky),
  moon: p('M19.5 14.5A8.7 8.7 0 1 1 10 3.5a7 7 0 0 0 9.5 11z', '#f7dd8b') + p('M17.5 4.5v3M16 6h3'),
  spring: p('M6 4h12M6 20.5h12M7 4l10 4.1L7 12.2l10 4.2-10 4.1', 'none', 'stroke-width="2.1"'),
  banana: p('M5 4.5c.5 7 4.5 11.5 14.5 11.3.8 1.4.3 2.4-1 2.9C10 21.5 3 15 3 6z', '#ffd84f') + p('M5 4.5 3 6'),
  bread: p('M5.5 11.3A3.7 3.7 0 0 1 6.5 4.3h11a3.7 3.7 0 0 1 1 7V19.5h-13z', '#e3b06a') + p('M9.5 8.5v3M14.5 8.5v3'),
  // the balls
  'ball-bouncy': ball('#f0826b', mouth('M8 16c1.6 2.5 6.4 2.5 8 0') + p('M7.5 6.3 9.8 5.5M16.5 6.3l-2.3-.8', 'none', INK)),
  'ball-heavy': ball('#93a1b8', mouth('M9 17h6') + p('M5 7.3h14', 'none', `${INK} stroke-width="2.4"`), .6),
  'ball-slippery': ball('#f8d25e', mouth('M9 16.5c1.5 1.2 4 1 6-.5') + p('M12 2.4c1.7 0 2 2 2 3.6 0 1.5-2.6 1.5-2.6 0', '#fff3c4', INK), 0, -.6),
  'ball-lucky': ball('#79c27d', mouth('M8.5 16.2c1.6 2 5.4 2 7 0') + `<g fill="#2f7d46" ${INK} stroke-width=".9"><circle cx="10.5" cy="4.4" r="1.9"/><circle cx="13.5" cy="4.4" r="1.9"/><circle cx="12" cy="2.4" r="1.9"/></g>`),
  'ball-feather': ball('#cdb7ea', mouth('M9.5 16.5c1.5.9 3.5.9 5 0') + `<circle cx="15.4" cy="10.8" r="3.9" fill="none" stroke="${C.brass}" stroke-width="1.5"/>` + p('M17 14.2c.8 1.6.8 3 .2 4.3', 'none', `stroke="${C.brass}"`)),
  'ball-nervous': ball('#aadcee', mouth('M8.5 17c1-1.3 2-1.3 3 0s2 1.3 3 0') + p('M20 3.2c1.5 2 1.9 3.7 0 3.9-1.9-.2-1.5-1.9 0-3.9z', C.white, INK), 0, 0),
  'ball-range': ball('#f6efe0', mouth('M9.5 17h5') + p('M3.2 8.3c1-2.4 2.5-4 4.5-5', 'none', `stroke="${C.coral}" stroke-width="2.4"`), .4),
};

// the emoji the game's text uses, and the drawing each one becomes
const EMOJI = {
  '⛳': 'flag', '🪿': 'goose', '👻': 'ghost', '👀': 'ball-lucky', '✝': 'tomb', '⚰': 'tomb', '☠': 'skull', '↔': 'aim', '✋': 'hand', '👋': 'hand', '✊': 'grip', '💪': 'grip',
  '👆': 'hand', '🖱': 'mouse', '🎮': 'pad', '🔭': 'scope', '🛰': 'map', '🔊': 'sound', '🔇': 'muted', '🎙': 'mic', '💬': 'chat', '▶': 'play', '⏸': 'pause',
  '🍞': 'bread', '🛟': 'ring', '🪣': 'bucket', '🌙': 'moon', '🦘': 'spring', '🍌': 'banana', '🏉': 'rugby', '🥚': 'egg', '🥔': 'potato', '🚿': 'wash', '🔪': 'knife', '🏖': 'sand', '✨': 'sparkle', '🐣': 'chick', '🎣': 'fish',
  '💥': 'burst', '🎆': 'burst', '🌀': 'swirl', '🔒': 'lock', '🎱': 'holed', '🎳': 'pin', '⚖': 'scales', '👑': 'crown', '💤': 'sleep', '📴': 'away', '🐢': 'hourglass', '📣': 'horn', '📢': 'horn', '📯': 'horn',
  '💰': 'coin', '🌲': 'tree', '🤝': 'shake', '🦷': 'tooth', '☂': 'brolly', '🏌': 'golfer', '📻': 'radio', '🪂': 'chute', '😎': 'shades', '🦶': 'foot', '🎁': 'crate', '🎲': 'dice', '⭐': 'star', '👥': 'people', '🏆': 'trophy',
};
export const icon = (name, cls = '') => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] ?? ''}</svg>`;
// a ball's own face, by trait; a dead ball is its tombstone
export const ballIcon = (b, cls) => icon(b.alive === false ? 'tomb' : ICONS[`ball-${b.trait?.id ?? b.trait}`] ? `ball-${b.trait?.id ?? b.trait}` : 'ball-range', cls);

const RE = new RegExp(`<[^>]*>|↓↑|(?:${Object.keys(EMOJI).join('|')})\\uFE0F?`, 'gu');
// markup in, markup out: tags and their attributes pass through untouched
export const ico = html => String(html ?? '').replace(RE, m => m[0] === '<' ? m : m === '↓↑' ? icon('swing') : icon(EMOJI[m.replace('\uFE0F', '')]));
export const ICON_NAMES = Object.keys(ICONS);
