// 水滴大冒險：p5.js 2D 圖片精靈（精靈圖由程式繪製在 createGraphics 上）
const W = 800, H = 450, GX = [600, 1200, 1800], EX = 2400, LEN = 2600, PASS = 8;
const OWN = [{ c: '#8e5bd1', n: '雲朵老師', d: '易' }, { c: '#e8833a', n: '太陽伯伯', d: '中' }, { c: '#2f7dd1', n: '海洋姊姊', d: '難' }];
let rows, Q = [], A = [], parts = [], wrongs = [];
let tx = 1600, ty = 1200, tr = null;
let state = 'title', px = 80, score = 0, ai = 0, cur, hintOn = false, usedH = false, fbAt = 0, fbOk = false, pick = -1, flash = 0;
let S = 1, ox = 0, oy = 0, hero, owls, drop, AC;
let timeOfDay = 'day';
let musicPlaying = false, musicStep = 0, musicNextAt = 0;

const mx = () => (mouseX - ox) / S, my = () => (mouseY - oy) / S;
const inR = (x, y, w, h) => mx() > x && mx() < x + w && my() > y && my() < y + h;

function beep(f, d, t = 'sine', s = 0) {
  try {
    if (vol <= 0) return;
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), T = AC.currentTime + s;
    o.type = t; o.frequency.setValueAtTime(f, T); g.gain.setValueAtTime(0.4 * vol, T);
    g.gain.exponentialRampToValueAtTime(0.001, T + d);
    o.connect(g); g.connect(AC.destination); o.start(T); o.stop(T + d);
  } catch (e) {}
}

function startMusic() {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state == 'suspended') AC.resume();
    if (vol <= 0) return;
    musicPlaying = true;
    musicNextAt = 0;
  } catch (e) {}
}

function stopMusic() {
  musicPlaying = false;
  musicNextAt = 0;
}

function updateMusic() {
  if (!musicPlaying || vol <= 0) return;
  if (millis() < musicNextAt) return;
  const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 783.99, 698.46];
  beep(melody[musicStep % melody.length], .34, 'triangle', 0);
  if (musicStep % 4 == 0) beep(melody[musicStep % melody.length] / 2, .42, 'sine', 0);
  musicStep++;
  musicNextAt = millis() + 420;
}

function preload() { rows = loadStrings('data/questions.csv'); }

function setup() {
  createCanvas(windowWidth, windowHeight);
  textFont('sans-serif');
  Q = rows.slice(1).filter(r => r.trim()).map(r => {
    const c = r.trim().split(',');
    return { q: c[1], o: [c[2], c[3], c[4], c[5]], a: +c[6] - 1, d: c[7], h: c[8] };
  });
  mkSprites();
}
function windowResized() { resizeCanvas(windowWidth, windowHeight); }

function mkSprites() {
  let g = hero = createGraphics(64, 64); g.noStroke();
  g.fill(heroCol); g.rect(18, 30, 28, 26, 6); g.fill('#ffd7a8'); g.circle(32, 24, 24);
  g.fill('#d62f2f'); g.arc(32, 20, 28, 22, PI, TWO_PI); g.rect(14, 19, 36, 5, 2);
  g.fill(0); g.circle(27, 26, 3); g.circle(37, 26, 3);
  owls = OWN.map(o => {
    const g = createGraphics(64, 64); g.noStroke(); g.fill(o.c); g.ellipse(32, 36, 44, 48);
    g.triangle(14, 16, 24, 18, 16, 28); g.triangle(50, 16, 40, 18, 48, 28);
    g.fill(255); g.circle(24, 30, 16); g.circle(40, 30, 16); g.fill(0); g.circle(24, 31, 7); g.circle(40, 31, 7);
    g.fill('#ffb703'); g.triangle(28, 38, 36, 38, 32, 46); return g;
  });
  g = drop = createGraphics(64, 64); g.noStroke(); g.fill('#4fc3f7');
  g.triangle(32, 4, 14, 36, 50, 36); g.ellipse(32, 42, 38, 32);
  g.fill(255); g.circle(25, 40, 8); g.circle(39, 40, 8); g.fill(0); g.circle(25, 41, 4); g.circle(39, 41, 4);
}

function startGame() {
  inTown = false;
  px = 80; score = 0; wrongs = []; parts = []; hintOn = false;
  const P = {};
  ['易', '中', '難'].forEach(d => P[d] = shuffle(Q.filter(q => q.d == d)));
  A = OWN.map(o => ({ qs: P[o.d].slice(0, 2), n: 0 }));
  state = 'play';
}
function newQ(i) { ai = i; cur = A[i].qs[A[i].n]; hintOn = usedH = false; pick = -1; fbAt = 0; state = inTown ? 'tq' : 'quiz'; }
function next() { fbAt = 0; pick = -1; A[ai].n++; if (A[ai].n < 2) newQ(ai); else if (inTown) { inTown = false; gain = score * 5; coins += gain; toast = { t: 240, msg: '挑戰完成！獲得 ' + gain + ' 枚金幣' }; state = 'town'; } else state = 'play'; }
function answer(i) {
  if (fbAt) return;
  pick = i; fbAt = millis(); fbOk = i == cur.a;
  if (fbOk) {
    score += usedH ? 1 : 2; beep(660, .15); beep(880, .25, 'sine', .15);
    for (let k = 0; k < 50; k++) parts.push({ x: 400, y: 200, vx: random(-5, 5), vy: random(-8, -1), c: color(random(255), random(255), random(255)), l: 70 });
  } else { wrongs.push(cur); flash = 1; beep(140, .5, 'sawtooth'); }
}
function finish() { state = 'end'; gain = score * 5; coins += gain; if (score >= PASS) { beep(523, .2); beep(659, .2, 'sine', .2); beep(784, .4, 'sine', .4); } else beep(200, .6, 'triangle'); }

function draw() {
  updateMusic();
  S = min(width / W, height / H); ox = (width - W * S) / 2; oy = (height - H * S) / 2;
  const t3 = ['town', 'title', 'settings', 'tq'].includes(state);
  town3dShow(t3);
  if (state == 'in' && room == '小屋') house3dShow(true);
  else house3dShow(false);
  t3 ? clear() : background(15);
  push(); translate(ox, oy); scale(S);
  if (state == 'town') town();
  else if (state == 'title') titleScr();
  else if (state == 'settings') setScr();
  else if (state == 'tq') { render3D(); quiz(); }
  else if (state == 'in') { if (room == '小屋') renderHouse3D(); roomScr(); }
  else if (state == 'bet') betScr();
  else if (state == 'end') endScr();
  else { world(); if (state == 'quiz') quiz(); }
  if (['town', 'in', 'bet'].includes(state)) coinHUD();
  if (tr) { tr.t++; if (tr.t == 20) tr.fn(); noStroke(); fill(0, 255 * (tr.t < 20 ? tr.t / 20 : (40 - tr.t) / 20)); rect(0, 0, W, H); if (tr.t >= 40) tr = null; }
  pop();
}

function btn(x, y, w, h, label, col) {
  noStroke(); fill(col); rect(x, y, w, h, 14); fill(255); textAlign(CENTER, CENTER); textSize(24); text(label, x + w / 2, y + h / 2);
}

function title() {
  noStroke(); fill('#8fd3ff'); rect(0, 0, W, H); fill(80, 170, 90); rect(0, 360, W, 90);
  image(hero, 360, 296, 80, 80); fill('#1b4f72'); textAlign(CENTER, CENTER);
  textSize(48); text('💧 水滴大冒險', 400, 70); textSize(20);
  text('水滴王國的雨停了！小勇者要通過三位老師的考驗，', 400, 135);
  text('才能找回雲朵，讓雨再次落下。', 400, 165);
  textSize(16); text('國小四年級自然　水的三態與水循環　｜　← → 或 A D 移動　1～4 作答　H 請水滴博士', 400, 215);
  btn(300, 250, 200, 56, '開始冒險', '#e8833a');
}

function world() {
  const t = constrain(px / EX, 0, 1), m = color('#8fd3ff'), d = color('#ff9f5a'), n = color('#1c2a5a');
  noStroke(); fill(t < .5 ? lerpColor(m, d, t * 2) : lerpColor(d, n, t * 2 - 1)); rect(0, 0, W, H);
  if (t > .6) { fill(255, 255, 200, (t - .6) * 600); for (let i = 0; i < 30; i++) circle((i * 97) % W, (i * 53) % 200, 3); }
  const cam = constrain(px - 250, 0, LEN - W);
  fill(60, 150, 80); for (let i = 0; i < 6; i++) ellipse(i * 300 - cam * .5, 390, 400, 160);
  fill(80, 170, 90); rect(0, 360, W, 90); fill(120, 90, 60); rect(0, 400, W, 50);
  let v = 0;
  if (state == 'play') {
    if (keyIsDown(LEFT_ARROW) || keyIsDown(65) || (mouseIsPressed && inR(20, 365, 80, 70))) v = -4;
    if (keyIsDown(RIGHT_ARROW) || keyIsDown(68) || (mouseIsPressed && inR(110, 365, 80, 70))) v = 4;
    px = constrain(px + v, 40, EX);
    for (let i = 0; i < 3; i++) if (A[i].n < 2 && px > GX[i] - 130) { newQ(i); break; }
    if (px >= EX - 10) finish();
  }
  for (let i = 0; i < 3; i++) if (A[i].n < 2) {
    image(owls[i], GX[i] - cam - 32, 300, 64, 64); fill(255); textSize(14); textAlign(CENTER); text(OWN[i].n, GX[i] - cam, 290);
  }
  fill(255, 230, 120); rect(EX - cam, 290, 50, 70, 8); fill(60); textSize(14); textAlign(CENTER); text('出口', EX - cam + 25, 330);
  image(hero, px - cam - 32, 300 + (v ? sin(frameCount * .5) * 3 : 0), 64, 64);
  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += .3; p.l--; fill(p.c); rect(p.x, p.y, 8, 8); }
  parts = parts.filter(p => p.l > 0);
  if (flash > 0) {
    fill(255, 0, 0, flash * 110); rect(0, 0, W, H);
    if (flash > .5) { stroke(255, 240, 80); strokeWeight(5); let x = random(100, 700), y = 0; for (let k = 0; k < 6; k++) { const nx = x + random(-40, 40), ny = y + 70; line(x, y, nx, ny); x = nx; y = ny; } noStroke(); }
    flash -= .02;
  }
  fill(0, 90); rect(10, 10, 170, 34, 10); fill(255); textSize(20); textAlign(LEFT, CENTER); text('得分 ' + score + ' / 12', 22, 27);
  if (state == 'play') { fill(255, 255, 255, 120); rect(20, 365, 80, 70, 14); rect(110, 365, 80, 70, 14); fill(40); textSize(32); textAlign(CENTER, CENTER); text('◀', 60, 400); text('▶', 150, 400); }
}

function quiz() {
  stroke(0, 60); fill(255, 255, 255, 242); rect(40, 30, 720, 390, 20); noStroke();
  fill(40); textAlign(CENTER, CENTER); textSize(26); text(OWN[ai].n + '：' + cur.q, 60, 50, 680, 100);
  for (let i = 0; i < 4; i++) {
    const x = 60 + i % 2 * 350, y = 170 + floor(i / 2) * 75; let c = color(230, 240, 255);
    if (fbAt) { if (i == cur.a) c = color(120, 220, 130); else if (i == pick) c = color(250, 120, 120); } else if (inR(x, y, 330, 62)) c = color(200, 225, 255);
    fill(c); rect(x, y, 330, 62, 12); fill(30); textSize(22); text((i + 1) + '. ' + cur.o[i], x + 165, y + 31);
  }
  btn(60, 330, 200, 44, '💧 請水滴博士', '#4fc3f7');
  if (hintOn) { image(drop, 270, 326, 48, 48); fill(40); textAlign(LEFT, CENTER); textSize(18); text(cur.h, 325, 330, 420, 44); }
  if (fbAt) {
    fill(fbOk ? '#1b8a3a' : '#c62828'); textAlign(CENTER, CENTER); textSize(22);
    text(fbOk ? '答對了！' : '答錯了…正確答案是「' + cur.o[cur.a] + '」', 400, 396);
    if (millis() - fbAt > 1600) next();
  }
}

function endScr() {
  const ok = score >= PASS;
  noStroke(); fill(ok ? '#ffe9a8' : '#cfd8dc'); rect(0, 0, W, H); fill(40); textAlign(CENTER, CENTER);
  textSize(40); text(ok ? '🌧️ 雨回來了！全村歡呼！' : '雲朵還沒回來…', 400, 70);
  textSize(24); text('得分 ' + score + ' / 12　' + (ok ? '你是水循環小博士！' : '別灰心，再試一次！'), 400, 125);
  textSize(18); text(wrongs.length ? '答錯的題目：' : '全部答對，太厲害了！', 400, 175);
  wrongs.slice(0, 4).forEach((q, i) => text('・' + q.q + ' → ' + q.o[q.a], 400, 205 + i * 30));
  fill(40); textSize(18); text('🪙 獲得 ' + gain + ' 枚金幣（共 ' + coins + '）', 400, 328); btn(170, 350, 220, 56, '再玩一次', '#e8833a'); btn(410, 350, 220, 56, '走出教學樓', '#2f7dd1');
}

let dragOK = false;
function mouseWheel(e) { if (['town', 'title', 'settings'].includes(state)) camD = constrain(camD + e.delta * .01, 4, 30); return false; }
function mouseDragged() { if (state == 'town' && dragOK && mouseButton == LEFT) { camYaw -= movedX * .008; camPit = constrain(camPit + movedY * .006, .15, 1.35); } return false; }
function mousePressed() {
  dragOK = state == 'town' && !(inR(20, 285, 195, 135) || inR(690, 355, 90, 70));
  if (tr) return false;
  if (state == 'title') {
    if (inR(300, 230, 200, 56)) { startMusic(); tr = null; tx = DOOR.x; ty = DOOR.y; camYaw = 0; state = 'town'; }
    else if (inR(300, 300, 200, 56)) { startMusic(); state = 'settings'; }
  }
  else if (state == 'settings') setClick();
  else if (state == 'in') roomClick();
  else if (state == 'bet') betClick();
  else if (state == 'town') {
    if (inR(690, 355, 90, 70)) tryEnter();
    else if (inR(440, 10, 130, 34)) toggleTimeOfDay();
  }
  else if (state == 'end' && inR(170, 350, 220, 56)) startGame();
  else if (state == 'end' && inR(410, 350, 220, 56)) go(() => { state = 'town'; tx = DOOR.x; ty = DOOR.y + 30; });
  else if (state == 'quiz' || state == 'tq') {
    for (let i = 0; i < 4; i++) if (inR(60 + i % 2 * 350, 170 + floor(i / 2) * 75, 330, 62)) answer(i);
    if (inR(60, 330, 200, 44) && !fbAt) { hintOn = usedH = true; }
  }
  return false;
}
function keyPressed() {
  if (state == 'end' && (key == ' ' || keyCode == ENTER)) startGame();
  else if (state == 'town' && (key == 'n' || key == 'N')) toggleTimeOfDay();
  else if (state == 'town' && (key == 'f' || key == 'F')) tryEnter();
  else if (state == 'in' && room == '小屋') {
    if (keyCode == LEFT_ARROW) housePlayer.x = constrain(housePlayer.x - .5, -7.5, 7.5);
    else if (keyCode == RIGHT_ARROW) housePlayer.x = constrain(housePlayer.x + .5, -7.5, 7.5);
    else if (keyCode == UP_ARROW) housePlayer.z = constrain(housePlayer.z - .5, -7.5, 7.5);
    else if (keyCode == DOWN_ARROW) housePlayer.z = constrain(housePlayer.z + .5, -7.5, 7.5);
    else if (key == 'a' || key == 'A') moveSelectedFurniture(-.5, 0);
    else if (key == 'd' || key == 'D') moveSelectedFurniture(.5, 0);
    else if (key == 'w' || key == 'W') moveSelectedFurniture(0, -.5);
    else if (key == 's' || key == 'S') moveSelectedFurniture(0, .5);
  }
  else if (state == 'town' && !tr) {
    let dx = 0, dy = 0;
    if (keyCode == LEFT_ARROW || key == 'a' || key == 'A') dx = -8;
    else if (keyCode == RIGHT_ARROW || key == 'd' || key == 'D') dx = 8;
    else if (keyCode == UP_ARROW || key == 'w' || key == 'W') dy = -8;
    else if (keyCode == DOWN_ARROW || key == 's' || key == 'S') dy = 8;
    if (dx && !hit(tx + dx, ty)) tx = constrain(tx + dx, 20, TW - 20);
    if (dy && !hit(tx, ty + dy)) ty = constrain(ty + dy, 60, TH - 10);
  }
  else if (state == 'quiz' || state == 'tq') { if ('1234'.includes(key)) answer(+key - 1); if ((key == 'h' || key == 'H') && !fbAt) hintOn = usedH = true; }
}

// ===== 小鎮（開場）=====
// 全新重做的小鎮：中央廣場為核心，四周分區只放可進入建築。
const TW = 3200, TH = 2400, DOOR = { x: 1600, y: 1200 };
const NAMED = [
  { x: 900, y: 300, w: 500, h: 300, c: '#b0463a', n: '教學樓' },
  { x: 700, y: 1120, w: 400, h: 260, c: '#e57373', n: '小屋' },
  { x: 2100, y: 1120, w: 400, h: 260, c: '#64b5f6', n: '商店' },
  { x: 700, y: 1820, w: 420, h: 280, c: '#ffd54f', n: '圖書館' },
  { x: 2100, y: 1820, w: 360, h: 280, c: '#81c784', n: '花店' }];

// 沒有沿用舊樓群；這座城市只有五棟可進入建築及中央廣場。
const BLD = [...NAMED];
const ROADS = [
  { x: 0, y: 820, w: 3200, h: 140, level: 'arterial' },
  { x: 0, y: 1520, w: 3200, h: 140, level: 'arterial' },
  { x: 0, y: 2180, w: 3200, h: 120, level: 'arterial' },
  { x: 1560, y: 0, w: 160, h: 2400, level: 'arterial' },
  { x: 520, y: 0, w: 90, h: 2400, level: 'secondary' },
  { x: 2670, y: 0, w: 90, h: 2400, level: 'secondary' }
];
const ASK = [
  { x: 1600, y: 1020, n: '雲朵老師', c: '#8e5bd1' },
  { x: 2700, y: 2060, n: '太陽伯伯', c: '#e8833a' },
  { x: 950, y: 2080, n: '海洋姊姊', c: '#2f7dd1' }
];
const onRoad = (x, y, m) => ROADS.some(r => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m);
const TREES = [];
for (let i = 0; i < 260; i++) { const x = (i * 397 + 123) % (TW - 100) + 50, y = (i * 613 + 71) % (TH - 100) + 50; if (!onRoad(x, y, 50) && !BLD.some(b => x > b.x - 60 && x < b.x + b.w + 60 && y > b.y - 60 && y < b.y + b.h + 60) && !ASK.some(a => Math.hypot(x - a.x, y - a.y) < 80)) TREES.push([x, y]); }
const doorOf = b => ({ x: b.x + b.w / 2, y: b.y + b.h + 15 });
const nearAsk = () => ASK.find(a => Math.hypot(tx - a.x, ty - a.y) < 80);
const nearB = () => BLD.find(b => b.n && Math.hypot(tx - doorOf(b).x, ty - doorOf(b).y) < 70);
const nearDoor = () => nearB() || nearAsk();
function go(fn) { if (!tr) tr = { t: 0, fn }; }
function tryEnter() { if (state != 'town' || tr) return; const b = nearB(), a = nearAsk(); if (b) go(() => { curB = b; if (b.n == '教學樓') startGame(); else enterRoom(b.n); }); else if (a) go(() => startTownQuiz(ASK.indexOf(a))); }
const hit = (x, y) => BLD.some(b => x > b.x - 8 && x < b.x + b.w + 8 && y > b.y && y < b.y + b.h);
function town() {
  const P = mouseIsPressed;
  if (!tr) {
    let f = 0, rr = 0;
    if (keyIsDown(LEFT_ARROW) || keyIsDown(65) || (P && inR(20, 355, 60, 60))) rr -= 1;
    if (keyIsDown(RIGHT_ARROW) || keyIsDown(68) || (P && inR(150, 355, 60, 60))) rr += 1;
    if (keyIsDown(UP_ARROW) || keyIsDown(87) || (P && inR(85, 290, 60, 60))) f += 1;
    if (keyIsDown(DOWN_ARROW) || keyIsDown(83) || (P && inR(85, 355, 60, 60))) f -= 1;
    const dx = 3 * (-f * Math.sin(camYaw) + rr * Math.cos(camYaw)), dy = 3 * (-f * Math.cos(camYaw) - rr * Math.sin(camYaw));
    if (!hit(tx + dx, ty)) tx = constrain(tx + dx, 20, TW - 20);
    if (!hit(tx, ty + dy)) ty = constrain(ty + dy, 60, TH - 10);
  }
  render3D();
  const hint = nearB() ? '按 F 進入' + nearB().n : nearAsk() ? '按 F 向' + nearAsk().n + '挑戰' : ''; if (hint) { fill(255, 255, 255, 235); rect(250, 60, 300, 36, 10); fill(30); textSize(18); textAlign(CENTER, CENTER); text(hint, 400, 78); }
  fill(0, 110); rect(10, 10, 420, 30, 8); fill(255); textSize(15); textAlign(LEFT, CENTER); text('WASD／方向鍵移動　滾輪縮放　按住左鍵轉視角　門口按 F', 20, 25);
  btn(440, 10, 130, 34, timeOfDay == 'day' ? '🌇 切換黃昏' : '🌞 切換早上', timeOfDay == 'day' ? '#e8833a' : '#78609c');
  fill(255, 255, 255, 120); rect(20, 355, 60, 60, 12); rect(150, 355, 60, 60, 12); rect(85, 290, 60, 60, 12); rect(85, 355, 60, 60, 12);
  fill(40); textSize(26); textAlign(CENTER, CENTER); text('◀', 50, 385); text('▶', 180, 385); text('▲', 115, 320); text('▼', 115, 385);
  if (nearDoor()) { fill('#e8833a'); rect(690, 355, 90, 70, 14); fill(255); textSize(22); text('F 進入', 735, 390); }
}
