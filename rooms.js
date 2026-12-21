// 標題、設定、金幣、室內場景（圖書館、花店＋彩蛋）。商店與小屋下次更新。
let inTown = false, toast = null, coins = 0, vol = 0.5, gain = 0, heroCol = '#3b6fd8', room = '', curB = null, book = -1, pots = [], mg = null, lastTap = 0;
let ownedPets = [], activePet = null;
let ownedFurniture = [], placedFurniture = [];
let selectedFurniture = -1, housePlayer = { x: 0, z: 7 };
const SHOP_FURNITURE = [
  { name: '沙發', price: 280, icon: '🛋️' },
  { name: '書桌', price: 220, icon: '🪑' },
  { name: '雙人床', price: 360, icon: '🛏️' },
  { name: '盆栽', price: 120, icon: '🪴' },
  { name: '書架', price: 300, icon: '📚' },
  { name: '地毯', price: 150, icon: '🟫' }
];
const SHOP_PETS = [
  { name: '貓', price: 180, icon: '🐱' },
  { name: '狗', price: 220, icon: '🐶' },
  { name: '鳥', price: 150, icon: '🐦' },
  { name: '老鼠', price: 120, icon: '🐭' }
];
const HC = ['#3b6fd8', '#e53935', '#43a047', '#8e24aa', '#fb8c00'], BC = ['#e57373', '#64b5f6', '#81c784', '#ba68c8', '#ffb74d', '#4db6ac'];
const BOOKS = [
  ['💧 水循環的旅行', '太陽把海水曬成水蒸氣，升到天空遇冷凝結成雲，雲變重後以雨或雪降下，再流回河與海，一圈又一圈。'],
  ['🦖 恐龍時代', '恐龍生活在約兩億三千萬年前到六千六百萬年前，有的吃草有的吃肉，我們靠化石認識牠們。'],
  ['🪐 太陽系', '太陽系有八大行星，地球是離太陽第三近的行星，也是目前已知有生命的地方。'],
  ['🌱 光合作用', '植物用陽光、水和二氧化碳做出養分，同時放出氧氣，所以樹木讓空氣更清新。'],
  ['🌋 火山與地震', '地球表面由許多板塊組成，板塊碰撞或摩擦會造成地震，岩漿衝出地表就形成火山。'],
  ['🐋 神奇的海洋', '海洋約占地球表面七成，住著從小魚到藍鯨的各種生物，也是水循環的重要起點。']];
const coinHUD = () => { noStroke(); fill(0, 110); rect(670, 10, 120, 30, 8); fill(255); textSize(18); textAlign(CENTER, CENTER); text('🪙 ' + coins, 730, 25); if (toast && toast.t > 0) { toast.t--; fill(255, 255, 255, 240); rect(250, 380, 300, 40, 12); fill(30); text(toast.msg, 400, 400); } };
function startTownQuiz(i) { score = 0; A[i] = { qs: shuffle(Q.filter(q => q.d == OWN[i].d)).slice(0, 2), n: 0 }; inTown = true; newQ(i); }

function titleScr() {
  camYaw += .004; render3D(); noStroke(); fill(0, 70); rect(0, 0, W, H);
  fill(255); stroke('#1b4f72'); strokeWeight(6); textAlign(CENTER, CENTER); textSize(64); text('💧 小水滴大冒險', 400, 110); noStroke();
  btn(300, 230, 200, 56, '開始遊戲', '#e8833a'); btn(300, 300, 200, 56, '設定', '#2f7dd1');
}
function setScr() {
  render3D(); noStroke(); fill(0, 120); rect(0, 0, W, H); fill(255, 255, 255, 240); rect(160, 40, 480, 370, 20);
  fill(40); textAlign(CENTER, CENTER); textSize(32); text('設定', 400, 80); textSize(22); text('音量', 230, 160);
  btn(280, 138, 50, 44, '－', '#78909c'); fill(220); rect(345, 152, 160, 16, 8); fill('#e8833a'); rect(345, 152, 160 * vol, 16, 8); btn(520, 138, 50, 44, '＋', '#78909c');
  fill(40); textSize(22); text('人物顏色', 250, 250);
  HC.forEach((c, i) => { fill(c); stroke(c == heroCol ? 0 : 255); strokeWeight(4); circle(340 + i * 60, 250, 44); noStroke(); });
  btn(300, 330, 200, 56, '返回', '#e8833a');
}
function setClick() {
  const v = d => {
    vol = constrain(round((vol + d) * 10) / 10, 0, 1);
    if (vol > 0 && !musicPlaying) startMusic();
    beep(660, .15);
  };
  if (inR(280, 138, 50, 44)) v(-.1); else if (inR(520, 138, 50, 44)) v(.1);
  HC.forEach((c, i) => { if (dist(mx(), my(), 340 + i * 60, 250) < 26) { heroCol = c; mkSprites(); if (bodyM) bodyM.material.color.set(c); } });
  if (inR(300, 330, 200, 56)) state = 'title';
}

function enterRoom(n) {
  room = n; state = 'in'; book = -1;
  if (n == '花店') { pots = [0, 1, 2].map(() => [0, 1, 2].map(() => [0, 1].map(() => random(['#ff6b81', '#ffd166', '#c77dff', '#ff9f43', '#4dd0e1', '#ffffff'])))); pots[1][1][1] = null; }
}
function leave() { go(() => { state = 'town'; const d = curB ? doorOf(curB) : DOOR; tx = d.x; ty = d.y + 30; }); }
function pot(x, y, col) {
  noStroke(); fill('#c8693c'); quad(x - 18, y - 28, x + 18, y - 28, x + 13, y, x - 13, y);
  if (col) { fill('#388e3c'); rect(x - 2, y - 45, 4, 18); fill(col); circle(x, y - 50, 24); fill('#ffeb3b'); circle(x, y - 50, 8); }
}
function roomScr() {
  noStroke(); fill('#f3e5c8'); rect(0, 0, W, 330); fill('#a1764a'); rect(0, 330, W, 120);
  fill(40); textAlign(CENTER, CENTER); textSize(22); text(room, 400, 24); btn(690, 10, 100, 36, '離開', '#c0392b');
  if (room == '圖書館') lib();
  else if (room == '花店') flower();
  else if (room == '商店') shop();
  else if (room == '小屋') houseRoom();
  else { textSize(26); fill(40); text('🚧 施工中，下次更新開放', 400, 200); }
}
function wrapLibraryText(text, maxWidth) {
  const words = String(text).replace(/\s+/g, '').split(/(?=[，、。！？])/);
  const lines = [];
  let line = '';
  for (const char of Array.from(text)) {
    const next = line + char;
    if (textWidth(next) > maxWidth && line) { lines.push(line); line = char; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
function lib() {
  BOOKS.forEach((b, i) => {
    const x = 70 + (i % 3) * 230, y = 50 + floor(i / 3) * 130; fill(BC[i]); rect(x, y, 180, 80, 8); fill('#7b5a3a'); rect(x - 10, y + 80, 200, 10);
    fill(255); textAlign(CENTER, CENTER); textSize(16);
    const titleLines = wrapLibraryText(b[0], 150);
    titleLines.forEach((line, li) => text(line, x + 90, y + 38 + (li - (titleLines.length - 1) / 2) * 22));
  });
  if (book >= 0) {
    fill(255, 255, 255, 250); stroke(0, 60); rect(80, 60, 640, 300, 16); noStroke(); fill(40); textSize(28); text(BOOKS[book][0], 400, 100);
    textSize(22); textAlign(LEFT, TOP);
    const detailLines = wrapLibraryText(BOOKS[book][1], 540);
    detailLines.forEach((line, li) => text(line, 110, 140 + li * 30));
    btn(330, 300, 140, 44, '關上書', '#78909c');
  }
}
function flower() {
  for (let c = 0; c < 3; c++) {
    const x = 90 + c * 230; fill('#8d6e63'); rect(x, 45, 160, 255, 6);
    for (let t = 0; t < 3; t++) { const y = 55 + t * 80; fill('#6d4c41'); rect(x + 8, y + 70, 144, 6); for (let s = 0; s < 2; s++) pot(x + 40 + s * 80, y + 70, pots[c][t][s]); }
  }
  fill('#f8bbd0'); rect(370, 300, 60, 60, 10); fill('#ffd7a8'); circle(400, 290, 40); fill('#6d4c41'); arc(400, 285, 44, 36, PI, TWO_PI);
  fill(255); rect(470, 265, 150, 40, 10); fill(40); textSize(16); text('歡迎光臨～', 545, 285);
}

function shop() {
  fill('#fff8e1'); rect(20, 60, 760, 290, 16);
  fill(40); textSize(18); textAlign(LEFT, TOP); text('家具裝飾', 40, 78);
  SHOP_FURNITURE.forEach((item, i) => {
    const x = 40 + i % 3 * 240, y = 108 + floor(i / 3) * 105;
    const owned = ownedFurniture.includes(item.name);
    fill(255); stroke('#bdbdbd'); rect(x, y, 220, 86, 10);
    noStroke(); fill(40); textSize(28); textAlign(LEFT, CENTER); text(item.icon, x + 12, y + 43);
    textSize(17); text(item.name, x + 58, y + 25);
    textSize(15); fill(owned ? '#43a047' : '#8d6e63'); text(owned ? '已擁有' : item.price + ' 金幣', x + 58, y + 55);
  });
  fill(40); textSize(18); textAlign(LEFT, TOP); text('寵物夥伴', 40, 324);
  SHOP_PETS.forEach((item, i) => {
    const x = 40 + i * 180, y = 348;
    const owned = ownedPets.includes(item.name);
    fill(255); stroke('#bdbdbd'); rect(x, y, 160, 82, 10);
    noStroke(); fill(40); textSize(28); textAlign(LEFT, CENTER); text(item.icon, x + 10, y + 40);
    textSize(16); text(item.name, x + 52, y + 25);
    textSize(14); fill(owned ? '#43a047' : '#8d6e63'); text(owned ? (activePet == item.name ? '跟隨中' : '已擁有') : item.price + ' 金幣', x + 52, y + 55);
  });
  fill(40); textAlign(RIGHT, TOP); textSize(18); text('🪙 ' + coins, 760, 78);
}

function houseRoom() {
  clear();
  noStroke(); fill(0, 145); rect(20, 10, 760, 58, 12);
  fill(255); textAlign(CENTER, CENTER); textSize(22); text('小屋', 400, 38);
  btn(690, 20, 90, 36, '離開', '#c0392b');

  fill(0, 150); rect(20, 80, 210, 250, 12);
  fill(255); textAlign(LEFT, TOP); textSize(18); text('家具', 35, 95);
  if (!ownedFurniture.length) { textSize(14); text('商店尚未購買家具', 35, 125); }
  ownedFurniture.forEach((name, i) => {
    fill(selectedFurniture == i ? '#e8833a' : 255); rect(35, 120 + i * 34, 180, 28, 7);
    fill(selectedFurniture == i ? 255 : 40); textAlign(LEFT, CENTER); textSize(14); text(name, 43, 134 + i * 34);
  });
  if (ownedFurniture.length) {
    textAlign(CENTER, CENTER); textSize(15); fill(255); text('移動家具', 125, 218);
    btn(55, 235, 42, 42, '◀', '#78909c'); btn(105, 235, 42, 42, '▲', '#78909c');
    btn(155, 235, 42, 42, '▶', '#78909c'); btn(105, 285, 42, 42, '▼', '#78909c');
  }

  fill(0, 150); rect(570, 80, 210, 250, 12);
  fill(255); textAlign(LEFT, TOP); textSize(18); text('寵物', 585, 95);
  if (!ownedPets.length) { textSize(14); text('商店尚未購買寵物', 585, 125); }
  ownedPets.forEach((name, i) => {
    fill(activePet == name ? '#43a047' : 255); rect(585, 120 + i * 38, 180, 32, 7);
    fill(activePet == name ? 255 : 40); textAlign(LEFT, CENTER); textSize(15); text(name + (activePet == name ? '  跟隨中' : ''), 595, 136 + i * 38);
  });
}

function roomClick() {
  if (inR(690, 10, 100, 36)) return leave();
  if (room == '圖書館') { if (book >= 0) { if (inR(330, 300, 140, 44)) book = -1; } else BOOKS.forEach((b, i) => { if (inR(70 + (i % 3) * 230, 50 + floor(i / 3) * 130, 180, 80)) book = i; }); }
  else if (room == '花店') { if (inR(420, 175, 40, 32)) { if (millis() - lastTap < 450) { lastTap = 0; mg = { r: 1, ph: 'ask', bet: 0, win: false, pick: -1, coin: 0 }; state = 'bet'; } else lastTap = millis(); } else lastTap = 0; }
  else if (room == '商店') {
    SHOP_FURNITURE.forEach((item, i) => {
      const x = 40 + i % 3 * 240, y = 108 + floor(i / 3) * 105;
      if (inR(x, y, 220, 86) && !ownedFurniture.includes(item.name) && coins >= item.price) {
        coins -= item.price;
        ownedFurniture.push(item.name);
        placedFurniture.push({ name: item.name, x: (placedFurniture.length % 3 - 1) * 3, z: 1 + floor(placedFurniture.length / 3) * 3, r: 0 });
        syncHouseScene();
        beep(660, .12); beep(880, .18, 'sine', .12);
      }
    });
    SHOP_PETS.forEach((item, i) => {
      const x = 40 + i * 180, y = 348;
      if (inR(x, y, 160, 82)) {
        if (ownedPets.includes(item.name)) activePet = item.name;
        else if (coins >= item.price) {
          coins -= item.price;
          ownedPets.push(item.name);
          activePet = item.name;
          syncHouseScene();
          beep(660, .12); beep(880, .18, 'sine', .12);
        }
      }
    });
  }
  else if (room == '小屋') {
    ownedFurniture.forEach((name, i) => {
      if (inR(35, 120 + i * 34, 180, 28)) selectedFurniture = i;
    });
    if (selectedFurniture >= 0) {
      if (inR(55, 235, 42, 42)) moveSelectedFurniture(-.5, 0);
      else if (inR(155, 235, 42, 42)) moveSelectedFurniture(.5, 0);
      else if (inR(105, 235, 42, 42)) moveSelectedFurniture(0, -.5);
      else if (inR(105, 285, 42, 42)) moveSelectedFurniture(0, .5);
    }
    ownedPets.forEach((name, i) => {
      if (inR(585, 120 + i * 38, 180, 32)) { activePet = name; syncHouseScene(); }
    });
  }
}

function moveSelectedFurniture(dx, dz) {
  if (selectedFurniture < 0) return;
  const name = ownedFurniture[selectedFurniture];
  const item = placedFurniture.find(f => f.name == name);
  if (!item) return;
  item.x = constrain(item.x + dx, -7, 7);
  item.z = constrain(item.z + dz, -6, 7);
  syncHouseScene();
}

// ===== 彩蛋：花盆猜金幣 =====
function betScr() {
  const g = mg, m = 2 ** (g.r - 1); noStroke(); fill('#3d2a4a'); rect(0, 0, W, H); fill(255); textAlign(CENTER, CENTER);
  textSize(28); text('🌸 花盆猜金幣　第 ' + g.r + ' 局（猜對 ' + m + ' 倍）', 400, 45);
  if (g.ph == 'ask') {
    textSize(26); text(coins < 1 ? '金幣不足，先去挑戰賺金幣吧！' : '要進行第 ' + g.r + ' 局嗎？', 400, 180);
    if (coins < 1) btn(320, 300, 160, 56, '離開', '#78909c'); else { btn(220, 300, 160, 56, '開始', '#43a047'); btn(420, 300, 160, 56, '不玩了', '#78909c'); }
    return;
  }
  textSize(22); text(g.ph == 'bet' ? '投入 ' + g.bet + ' 枚（持有 ' + (coins) + '）　點選你認為有金幣的盆栽' : (g.win ? '猜對了！得到 ' + g.bet * m + ' 枚（連本金共 ' + g.bet * (1 + m) + '）' : '猜錯了，失去投入的 ' + g.bet + ' 枚'), 400, 110);
  for (let i = 0; i < 3; i++) {
    push(); translate(200 + i * 200, 290); scale(2); pot(0, 0, null); pop();
    if (g.ph == 'res') { textSize(40); text(i == g.coin ? '🪙' : (i == g.pick ? '❌' : ''), 200 + i * 200, 210); }
    else if (inR(160 + i * 200, 220, 80, 70) && g.bet > 0) { noFill(); stroke(255, 230, 120); strokeWeight(4); rect(160 + i * 200, 220, 80, 70, 10); noStroke(); }
  }
  if (g.ph == 'bet') { [1, 5, 10].forEach((n, i) => btn(150 + i * 130, 350, 110, 44, '＋' + n, '#e8833a')); btn(540, 350, 110, 44, '清除', '#78909c'); }
  else btn(320, 350, 160, 50, '繼續', '#43a047');
}
function betClick() {
  const g = mg;
  if (g.ph == 'ask') { if (coins < 1) { if (inR(320, 300, 160, 56)) state = 'in'; } else if (inR(220, 300, 160, 56)) { g.ph = 'bet'; g.bet = 0; } else if (inR(420, 300, 160, 56)) state = 'in'; }
  else if (g.ph == 'bet') {
    [1, 5, 10].forEach((n, i) => { if (inR(150 + i * 130, 350, 110, 44) && g.bet + n <= coins) g.bet += n; });
    if (inR(540, 350, 110, 44)) g.bet = 0;
    if (g.bet > 0) for (let i = 0; i < 3; i++) if (inR(160 + i * 200, 220, 80, 70)) {
      g.coin = floor(random(3)); g.pick = i; g.win = i == g.coin; coins -= g.bet;
      if (g.win) { coins += g.bet * (1 + 2 ** (g.r - 1)); beep(660, .15); beep(880, .25, 'sine', .15); } else beep(140, .5, 'sawtooth'); g.ph = 'res';
    }
  } else if (inR(320, 350, 160, 50)) { g.r = g.win ? g.r + 1 : 1; g.ph = 'ask'; }
}
