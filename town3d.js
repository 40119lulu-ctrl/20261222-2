// 3D 城鎮（three.js）。位置與碰撞由 sketch.js 的 town() 計算，這裡只負責畫面。
// 畫面風格：柔和粉彩低多邊形＋即時陰影，參考「河岸小島」式的玩具城鎮質感。
let camYaw = 0, camPit = .62, camD = 12.8, bodyM, r3, sc3, cam3, pl3, on3 = null, lx = null, lz = null, tk = 0, askM = [], cars = [];
let houseScene = null, houseCam = null, houseOn = false, housePlayerMesh = null, houseActivePetMesh = null, housePetMeshes = [], houseFurnitureMeshes = [];
let townHemisphere = null, townSun = null, townNightLights = [], streetLampMeshes = [];
let skyDome = null, clouds = [], walkers = [], rings = [], windowMats = [], waterMats = [], sunMesh = null, townPlayerParts = null;
const K3 = 0.05, PI_ = Math.PI;
// ---------- 材質：共用快取，色彩一致又省記憶體 ----------
const _mc = {};
const mat = (c, o) => {
  const k = c + (o ? JSON.stringify(o) : '');
  return _mc[k] || (_mc[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .86, metalness: 0, flatShading: true }, o || {})));
};
const smooth = c => mat(c, { flatShading: false });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), plane = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-PI_ / 2);
const glass = (c, o) => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: o, roughness: .15, metalness: .1, side: THREE.DoubleSide });
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

// ---------- 小工具 ----------
function lbl(t, w, h, fs, tint) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 112; const g = c.getContext('2d');
  const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
  g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
  g.fillStyle = 'rgba(255,255,255,.96)'; rr(10, 8, 364, 84, 42); g.fill(); g.shadowColor = 'transparent';
  if (tint) { g.fillStyle = tint; g.beginPath(); g.arc(52, 50, 22, 0, 7); g.fill(); }
  g.fillStyle = '#2b2b2b'; g.font = '700 ' + Math.round(fs * 1.15) + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, tint ? 210 : 192, 52, 300);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false })); s.scale.set(w * 1.05, h * 1.05 * (112 / 84) * .75, 1); return s;
}
function add(geo, col, x, y, z, parent, shadow) {
  const m = new THREE.Mesh(geo, typeof col == 'string' ? mat(col) : col); m.position.set(x, y, z); (parent || sc3).add(m);
  if (shadow !== false) { m.castShadow = true; m.receiveShadow = true; } return m;
}
function sign(t, w, h, fs, x, y, z) { const s = lbl(t, w, h, fs); s.position.set(x, y, z); sc3.add(s); return s; }
function rbox(w, h, d, r) { // 圓角方塊
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * r) / 2); return g;
}
function stripeTex(a, b, n) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 8; const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 128 / n, 0, 128 / n, 8); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
}
function groundTex(base, dots, size, rep) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) { g.fillStyle = dots[i % dots.length]; g.globalAlpha = .22; g.beginPath(); g.arc(rnd() * size, rnd() * size, 6 + rnd() * 22, 0, 7); g.fill(); }
  g.globalAlpha = 1; const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t;
}
function tileTex(a, b, line) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, 128, 128); g.fillStyle = b; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// 窗戶：玻璃＋窗框＋窗台，黃昏自動亮燈
function addWindow(x, y, z, w, h, facing, parent) {
  const g = new THREE.Group(), glassM = new THREE.MeshStandardMaterial({ color: '#a9d6ea', roughness: .2, metalness: .05, emissive: '#ffcf70', emissiveIntensity: 0 });
  windowMats.push(glassM);
  const pane = new THREE.Mesh(box(w, h, .08), glassM); g.add(pane);
  const fm = mat('#fffaf0');
  [[0, h / 2 + .05, w + .16, .1], [0, -h / 2 - .05, w + .16, .1]].forEach(([a, b, ww, hh]) => { const m = new THREE.Mesh(box(ww, hh, .16), fm); m.position.set(a, b, .03); g.add(m); });
  [[-w / 2 - .05], [w / 2 + .05]].forEach(([a]) => { const m = new THREE.Mesh(box(.1, h + .2, .16), fm); m.position.set(a, 0, .03); g.add(m); });
  const bar = new THREE.Mesh(box(.06, h, .12), fm); g.add(bar); const bar2 = new THREE.Mesh(box(w, .06, .12), fm); g.add(bar2);
  const sill = new THREE.Mesh(box(w + .35, .1, .3), mat('#d9cdb8')); sill.position.set(0, -h / 2 - .15, .12); g.add(sill);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  g.position.set(x, y, z); g.rotation.y = facing || 0; (parent || sc3).add(g); return g;
}
function addDoor(x, z, dw, dh, col, facing) {
  const g = new THREE.Group();
  const fr = new THREE.Mesh(box(dw + .35, dh + .25, .12), mat('#fffaf0')); fr.position.set(0, dh / 2 + .1, 0); g.add(fr);
  const d = new THREE.Mesh(box(dw, dh, .16), mat(col || '#7a4a35')); d.position.set(0, dh / 2, .04); g.add(d);
  const pn = new THREE.Mesh(box(dw * .7, dh * .38, .06), mat('#8c5a42')); pn.position.set(0, dh * .72, .14); g.add(pn);
  const kn = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), mat('#ffd54f', { metalness: .6, roughness: .3 })); kn.position.set(dw * .32, dh * .48, .15); g.add(kn);
  const step = new THREE.Mesh(box(dw + 1, .18, .9), mat('#d8cfc0')); step.position.set(0, .09, .45); g.add(step);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(x, 0, z); g.rotation.y = facing || 0; sc3.add(g); return g;
}
function planter(x, z, n) { // 花圃（河岸小島常見的花箱）
  const g = new THREE.Group();
  const b = new THREE.Mesh(box(1.5, .55, .8), mat('#d9774d')); b.position.y = .28; g.add(b);
  const soil = new THREE.Mesh(box(1.34, .1, .64), mat('#5d4037')); soil.position.y = .56; g.add(soil);
  const cols = ['#ff7b8b', '#ffd166', '#c77dff', '#ffffff', '#ff9f43'];
  for (let i = 0; i < (n || 5); i++) {
    const fx = -.55 + i * (1.1 / ((n || 5) - 1)), fz = (i % 2 ? .12 : -.12);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .35, 4), mat('#4caf50')); st.position.set(fx, .75, fz); g.add(st);
    const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 0), mat(cols[(i + (x | 0)) % cols.length])); fl.position.set(fx, .98, fz); g.add(fl);
    const ct = new THREE.Mesh(new THREE.SphereGeometry(.07, 6, 5), mat('#ffeb3b')); ct.position.set(fx, 1.02, fz + .12); g.add(ct);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(x, 0, z); sc3.add(g); return g;
}
function bench(x, z, ry) {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(box(1.7, .12, .5), mat('#a1764a')); seat.position.y = .55; g.add(seat);
  const back = new THREE.Mesh(box(1.7, .5, .09), mat('#a1764a')); back.position.set(0, .92, -.22); back.rotation.x = -.12; g.add(back);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(box(.1, .55, .45), mat('#455a64')); l.position.set(s * .75, .28, 0); g.add(l); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(x, 0, z); g.rotation.y = ry || 0; sc3.add(g); return g;
}
function bush(x, z, s) {
  const g = new THREE.Group();
  [[0, .4, 0, .55], [.4, .32, .1, .4], [-.38, .3, -.05, .38]].forEach(([a, b, c, r]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), mat('#58a85a')); m.position.set(a * s, b * s, c * s); g.add(m); m.castShadow = true; m.receiveShadow = true; });
  g.position.set(x, 0, z); sc3.add(g); return g;
}
function makeLamp(x, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.22, .28, .3, 8), mat('#37474f')); base.position.y = .15; g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 3.4, 8), mat('#455a64')); pole.position.y = 1.85; g.add(pole);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(.42, .3, 8), mat('#37474f')); cap.position.y = 3.95; g.add(cap);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff7c8', emissive: '#ffad56', emissiveIntensity: 0, roughness: .4 }));
  head.position.y = 3.6; g.add(head); g.position.set(x, 0, z);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  sc3.add(g); streetLampMeshes.push(head);
  const light = new THREE.PointLight('#ffd54f', 0, 16, 2); light.position.set(x, 3.6, z); sc3.add(light); townNightLights.push(light);
}

// ---------- 角色（玩家／路人共用）----------
function makeChar(o) {
  o = o || {};
  const g = new THREE.Group(), parts = {};
  const skin = o.skin || '#ffd7b0', shirt = o.shirt || '#3b6fd8', pants = o.pants || '#37474f', hair = o.hair || '#4e342e';
  const mk = (geo, c, x, y, z, p) => { const m = new THREE.Mesh(geo, typeof c == 'string' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (p || g).add(m); return m; };
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirt, roughness: .85, flatShading: true });
  parts.body = mk(rbox(.82, .9, .5, .18), shirtMat, 0, 1.15, 0);
  // 腿
  parts.legL = new THREE.Group(); parts.legR = new THREE.Group(); parts.legL.position.set(-.2, .72, 0); parts.legR.position.set(.2, .72, 0);
  for (const l of [parts.legL, parts.legR]) { mk(box(.28, .5, .3), pants, 0, -.25, 0, l); mk(rbox(.32, .18, .46, .07), '#3a2a22', 0, -.55, .06, l); g.add(l); }
  // 手臂
  parts.armL = new THREE.Group(); parts.armR = new THREE.Group(); parts.armL.position.set(-.53, 1.5, 0); parts.armR.position.set(.53, 1.5, 0);
  for (const a of [parts.armL, parts.armR]) { mk(box(.2, .62, .22), shirtMat, 0, -.28, 0, a); mk(new THREE.SphereGeometry(.12, 8, 6), skin, 0, -.64, 0, a); g.add(a); }
  // 頭
  parts.head = new THREE.Group(); parts.head.position.y = 1.95; g.add(parts.head);
  mk(rbox(.7, .68, .66, .24), skin, 0, 0, 0, parts.head);
  mk(new THREE.SphereGeometry(.07, 8, 6), '#2a2a2a', -.16, .02, .34, parts.head); mk(new THREE.SphereGeometry(.07, 8, 6), '#2a2a2a', .16, .02, .34, parts.head);
  mk(new THREE.SphereGeometry(.07, 8, 6), '#ff9d9d', -.27, -.1, .3, parts.head).scale.set(1, .6, .3); mk(new THREE.SphereGeometry(.07, 8, 6), '#ff9d9d', .27, -.1, .3, parts.head).scale.set(1, .6, .3);
  mk(box(.14, .035, .03), '#c0504d', 0, -.14, .34, parts.head);
  mk(new THREE.SphereGeometry(.47, 12, 9, 0, PI_ * 2, 0, PI_ / 1.55), hair, 0, .03, -.07, parts.head);
  if (o.cap) { // 紅色棒球帽
    mk(new THREE.SphereGeometry(.5, 14, 8, 0, PI_ * 2, 0, PI_ / 2.3), o.cap, 0, .16, -.02, parts.head);
    mk(new THREE.CylinderGeometry(.42, .42, .06, 14, 1, false, 0, PI_).rotateY(-PI_ / 2), o.cap, 0, .2, .3, parts.head).scale.set(1, 1, 1.15);
  } else { mk(box(.7, .12, .1), hair, 0, .3, .3, parts.head); }
  if (o.back) mk(rbox(.5, .6, .2, .08), o.back, 0, 1.2, -.34);
  g.userData.parts = parts; g.userData.shirtMat = shirtMat; return g;
}
function animChar(g, moving, t) {
  const p = g.userData.parts; if (!p) return;
  const s = moving ? Math.sin(t * .42) * .7 : 0;
  p.legL.rotation.x = s; p.legR.rotation.x = -s; p.armL.rotation.x = -s * .8; p.armR.rotation.x = s * .8;
  p.head.rotation.z = moving ? Math.sin(t * .42) * .03 : Math.sin(t * .05) * .02;
  p.body.position.y = 1.15 + (moving ? Math.abs(Math.sin(t * .42)) * .05 : Math.sin(t * .06) * .01);
}

// ---------- 貓頭鷹老師（NPC）----------
function makeOwl(a) {
  const g = new THREE.Group(), mk = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, typeof c == 'string' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const body = mk(new THREE.SphereGeometry(.85, 16, 12), smooth(a.c), 0, 1.15, 0); body.scale.set(.95, 1.12, .85);
  mk(new THREE.SphereGeometry(.6, 14, 10), smooth('#fff4dc'), 0, .95, .32).scale.set(.95, 1.05, .6);
  for (const s of [-1, 1]) {
    mk(new THREE.SphereGeometry(.3, 12, 10), '#ffffff', .31 * s, 1.68, .58);
    mk(new THREE.SphereGeometry(.14, 10, 8), '#1a1a1a', .31 * s, 1.68, .83);
    mk(new THREE.SphereGeometry(.05, 6, 6), '#ffffff', .35 * s, 1.74, .94);
    mk(new THREE.ConeGeometry(.2, .55, 6), smooth(a.c), .52 * s, 2.3, .02).rotation.z = -s * .35;
    const w = mk(new THREE.SphereGeometry(.4, 10, 8), smooth(a.c), .82 * s, 1.1, 0); w.scale.set(.35, .95, .6); w.rotation.z = s * .2;
    mk(box(.28, .1, .38), '#ffb703', .24 * s, .1, .3);
  }
  mk(new THREE.ConeGeometry(.15, .38, 8).rotateX(PI_ / 2), '#ffb703', 0, 1.45, .92);
  // 畢業帽：老師的識別
  mk(box(.95, .08, .95), '#2b2b3a', 0, 2.12, .05); mk(new THREE.CylinderGeometry(.3, .38, .2, 10), '#2b2b3a', 0, 2.0, .05);
  mk(new THREE.SphereGeometry(.07, 6, 6), '#ffd54f', .45, 2.0, .45);
  const t = lbl(a.n + ' ❓', 3.4, .85, 34); t.position.set(0, 3.7, 0); g.add(t); return g;
}
function groundRing(x, z, r, col) { // 門口／NPC 腳下的橘色互動圈
  const m = new THREE.Mesh(new THREE.RingGeometry(r * .82, r, 40).rotateX(-PI_ / 2), new THREE.MeshBasicMaterial({ color: col || '#ff8a3d', transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
  m.position.set(x, .09, z); sc3.add(m); rings.push(m); return m;
}

// ---------- 建築 ----------
function build(b) {
  const w = b.w * K3, d = b.h * K3, cx = (b.x + b.w / 2) * K3, cz = (b.y + b.h / 2) * K3, fz = cz + d / 2, N = b.n;
  // 每棟建築先鋪一塊米色地台（和參考圖的小島地面一致），並在門前延伸出步道
  const padM = mat('#eadfc6'), pad = add(box(w + 3.2, .3, d + 4.2), padM, cx, .15, cz + .9); pad.receiveShadow = true; pad.castShadow = false;
  const rim = add(box(w + 3.5, .12, d + 4.5), mat('#cdbf9f'), cx, .06, cz + .9); rim.castShadow = false;
  const path = add(box(2.6, .08, 5.6), mat('#d9cba8'), cx, .33, fz + 2.5); path.castShadow = false;
  groundRing(cx, fz + 1.45, 1.15);
  const wall = (c) => mat(c, { flatShading: false });
  if (!N) {
    const h = b.hg * .6; add(box(w, h, d), wall(b.c), cx, h / 2, cz); add(box(w * .5, 1, d * .5), '#37474f', cx, h + .5, cz); return;
  }
  if (N == '教學樓') {
    const h = 5.2, g = new THREE.Group(); sc3.add(g);
    add(box(w, h, d), wall('#c44d3c'), cx, h / 2 + .3, cz);                         // 主體（紅磚）
    add(box(w * 1.06, .3, d * 1.06), mat('#7d2a22'), cx, .45, cz);                   // 基座
    add(box(w * 1.08, .5, d * 1.08), mat('#e2e0d8'), cx, h + .55, cz);               // 簷口
    add(box(w * .96, .25, d * .96), mat('#a63a2c'), cx, h + .95, cz);                 // 女兒牆
    // 中央鐘樓
    add(box(2.8, 3.6, 2.8), wall('#d4604b'), cx, h + 2.75, cz); add(box(3.1, .3, 3.1), mat('#e2e0d8'), cx, h + 4.7, cz);
    add(new THREE.ConeGeometry(2.1, 2.3, 4).rotateY(PI_ / 4), mat('#5a2d27'), cx, h + 5.95, cz);
    const clock = add(new THREE.CylinderGeometry(.9, .9, .12, 28).rotateX(PI_ / 2), '#fffdf5', cx, h + 3, cz + 1.45);
    add(box(.07, .5, .04), '#222', cx, h + 3.18, cz + 1.53); add(box(.4, .07, .04), '#222', cx + .15, h + 3, cz + 1.53);
    add(new THREE.CylinderGeometry(.05, .05, 2.6, 6), '#9e9e9e', cx, h + 8.3, cz); add(plane(1.3, .8).rotateX(PI_ / 2), mat('#e53935'), cx + .68, h + 9.2, cz);
    // 門廊
    add(box(5.2, .3, 2.2), mat('#e2e0d8'), cx, 3.3, fz + 1.1); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.2, .22, 3, 10), '#f5f1e6', cx + s * 2.3, 1.8, fz + 1.9);
    add(new THREE.CylinderGeometry(1.4, 1.4, 5.2, 3, 1, false, PI_ / 6 * 0, PI_ * 2).rotateZ(PI_ / 2).rotateX(PI_), mat('#e2e0d8'), cx, 3.75, fz + 1.1).scale.set(1, .35, .8);
    addDoor(cx, fz + .02, 2.2, 2.9, '#5a3a2c');
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { if (i == 2 || i == 3) { if (r == 0) continue; } addWindow(cx - w / 2 + (i + .5) * w / 6, 1.95 + r * 2.3 + .3, fz + .05, .95, 1.2, 0); }
    // 側窗
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { addWindow(cx + s * (w / 2 + .03), 3.2, cz - d / 2 + (i + .5) * d / 3, .95, 1.4, s * PI_ / 2); }
    sign('教學樓', 5.4, 1.35, 42, cx, h + 11.2, cz);
  } else if (N == '小屋') {
    const h = 3.4; add(box(w, h, d), wall('#f7d9b0'), cx, h / 2 + .3, cz); add(box(w * 1.05, .4, d * 1.05), mat('#c9a77a'), cx, .5, cz);
    const roof = add(new THREE.ConeGeometry(.7071, 1, 4).rotateY(PI_ / 4), mat('#d9573f'), cx, h + 1.8, cz); roof.scale.set(w * 1.28, 3, d * 1.28);
    add(box(.85, 2.2, .85), mat('#9c6b55'), cx + w * .28, h + 2.4, cz - d * .15); add(box(1.1, .22, 1.1), mat('#6d4a3a'), cx + w * .28, h + 3.6, cz - d * .15);
    addDoor(cx - w * .15, fz + .02, 1.3, 2.3, '#5aa0c8'); addWindow(cx + w * .26, 2.4, fz + .05, 1.3, 1.2, 0);
    for (const s of [-1, 1]) addWindow(cx + s * (w / 2 + .03), 2.4, cz, 1.2, 1.2, s * PI_ / 2);
    planter(cx + w * .26, fz + 1, 5); bush(cx - w * .42, fz + .7, 1); sign('小屋', 3, .8, 36, cx, h + 5.6, cz);
  } else if (N == '商店') {
    const h = 4.2; add(box(w, h, d), wall('#bfe3f7'), cx, h / 2 + .3, cz); add(box(w * 1.04, .45, d * 1.04), mat('#1565c0'), cx, h + .5, cz);
    add(box(w * 1.0, .3, d * 1.0), mat('#e3f2fd'), cx, h + .85, cz);
    // 條紋遮陽篷
    const aw = new THREE.Mesh(new THREE.BoxGeometry(w * 1.0, .12, 2.0), new THREE.MeshStandardMaterial({ map: stripeTex('#e53935', '#fff6e6', 8), roughness: .8 }));
    aw.position.set(cx, 3.5, fz + 1.0); aw.rotation.x = .3; aw.castShadow = true; sc3.add(aw);
    const fr = new THREE.Mesh(box(w, .35, .08), new THREE.MeshStandardMaterial({ map: stripeTex('#fff6e6', '#e53935', 16), roughness: .8 })); fr.position.set(cx, 3.05, fz + 1.95); sc3.add(fr);
    add(box(w * .32, 1.7, .1), glass('#b3e5fc', .7), cx - w * .3, 1.55, fz + .04); add(box(w * .32, 1.7, .1), glass('#b3e5fc', .7), cx + w * .3, 1.55, fz + .04);
    addDoor(cx, fz + .02, 1.5, 2.4, '#1976d2');
    // 展示攤位：水果箱
    [['#ff8a65', -w * .22], ['#ffd54f', -w * .08], ['#81c784', w * .08], ['#ba68c8', w * .22]].forEach(([c, x]) => { add(box(.9, .5, .7), mat('#b0824f'), cx + x, .55, fz + 1.4); for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(.2, 8, 6), mat(c), cx + x - .3 + i * .2, .9, fz + 1.4 + (i % 2) * .15 - .05); });
    sign('商店', 3.4, .85, 38, cx, h + 2.1, fz + .4);
  } else if (N == '圖書館') {
    const h = 4; add(box(w, h, d), wall('#f3ead2'), cx, h / 2 + .3, cz); add(box(w * 1.08, .4, d * 1.08), mat('#c8bb9c'), cx, .5, cz);
    add(box(w * 1.06, .5, d * 1.08), mat('#d9ccae'), cx, h + .55, cz);
    // 古典門廊＋三角山牆
    add(box(w * 1.04, .35, 2.6), mat('#e8dcbd'), cx, h + .15, fz + 1.2);
    for (let i = 0; i < 6; i++) { const x = cx - w / 2 + .7 + i * (w - 1.4) / 5; add(new THREE.CylinderGeometry(.24, .28, h - .2, 12), '#fffaf0', x, h / 2 + .2, fz + 2); add(box(.7, .18, .7), mat('#e8dcbd'), x, h + .0, fz + 2); }
    const ped = add(new THREE.CylinderGeometry(1, 1, w * 1.04, 3).rotateZ(PI_ / 2).rotateX(-PI_ / 2), mat('#e8dcbd'), cx, h + .55 + 1, fz + 1.2); ped.scale.set(1, 1.7, 2.6 / 1.73);
    add(new THREE.CylinderGeometry(.5, .5, .1, 20).rotateX(PI_ / 2), '#7b5a3a', cx, h + 1.6, fz + 2.5);
    addDoor(cx, fz + .02, 2, 2.8, '#5d4037'); for (const s of [-1, 1]) for (const k of [1, 2]) addWindow(cx + s * (w * .15 + k * 1.6), 2.5, fz + .05, 1.0, 1.7, 0);
    sign('圖書館', 4.4, 1.1, 38, cx, h + 4.8, fz + 1.5);
  } else if (N == '花店') {
    add(box(w, 1.1, d), wall('#f8c5d6'), cx, .85, cz); add(box(w, 2.6, d), glass('#c9eefc', .42), cx, 3.1, cz);
    for (let i = 0; i <= 5; i++) add(box(.1, 2.6, .1), '#fffdf7', cx - w / 2 + i * w / 5, 3.1, fz); add(box(w, .12, .1), '#fffdf7', cx, 4.35, fz); add(box(w, .12, .1), '#fffdf7', cx, 1.85, fz);
    add(new THREE.CylinderGeometry(d / 2, d / 2, w, 16, 1, false, 0, PI_).rotateZ(PI_ / 2), glass('#c9eefc', .5), cx, 4.4, cz);
    add(box(w * 1.02, .2, d * 1.02), mat('#ffffff'), cx, 1.45, cz);
    // 屋內花架
    for (let i = 0; i < 4; i++) { add(box(.9, .5, .8), mat('#d9774d'), cx - w / 2 + 1.3 + i * (w - 2.6) / 3, 1.75, cz); add(new THREE.IcosahedronGeometry(.45, 0), mat(['#ff7b8b', '#ffd166', '#c77dff', '#ff9f43'][i]), cx - w / 2 + 1.3 + i * (w - 2.6) / 3, 2.3, cz); }
    for (let i = 0; i < 8; i++) {
      const fx = cx - w / 2 + .45 + i * (w - .9) / 7, flowerZ = cz + d / 2 + 1.1 + (i % 2) * .6, pc = ['#ff6b81', '#ffd166', '#c77dff', '#ff9f43'], c = pc[i % 4];
      add(new THREE.CylinderGeometry(.04, .04, .6, 5), mat('#4caf50'), fx, .35, flowerZ);
      for (let p = 0; p < 6; p++) { const an = p * PI_ / 3; add(new THREE.SphereGeometry(.2, 8, 6), mat(c), fx + Math.cos(an) * .3, .72, flowerZ + Math.sin(an) * .3); }
      add(new THREE.SphereGeometry(.2, 8, 6), '#ffd600', fx, .75, flowerZ);
    }
    addDoor(cx, fz + .02, 1.4, 2.3, '#ec7fa1'); sign('花店', 3.4, .85, 38, cx, 7.2, cz);
  }
}

// ---------- 場景初始化 ----------
function init3D() {
  r3 = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r3.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r3.setSize(innerWidth, innerHeight);
  r3.shadowMap.enabled = true; r3.shadowMap.type = THREE.PCFSoftShadowMap;
  r3.domElement.style.cssText = 'position:fixed;left:0;top:0;z-index:1;display:none'; document.body.appendChild(r3.domElement);
  sc3 = new THREE.Scene(); sc3.background = new THREE.Color('#bfe6df'); sc3.fog = new THREE.Fog('#c8e8e0', 60, 190);
  cam3 = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .1, 500);
  townHemisphere = new THREE.HemisphereLight(0xffffff, 0x8fae8f, .5); sc3.add(townHemisphere);
  townSun = new THREE.DirectionalLight(0xfff4e0, .72); townSun.position.set(30, 60, 40); townSun.castShadow = true;
  townSun.shadow.mapSize.set(2048, 2048); townSun.shadow.bias = -.0004; townSun.shadow.normalBias = .04; townSun.shadow.radius = 3; sc3.add(townSun, townSun.target);
  const sc = townSun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 220;

  // 天空穹頂（漸層，日夜切換時換色）
  skyDome = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#8fd0f0') }, mid: { value: new THREE.Color('#d6f1ea') }, bot: { value: new THREE.Color('#fff4d9') } },
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,mid,bot;varying vec3 p;void main(){float h=p.y;vec3 c=h>0.?mix(mid,top,smoothstep(0.,.8,h)):mix(mid,bot,smoothstep(0.,-.25,h));gl_FragColor=vec4(c,1.);}'
  }));
  sc3.add(skyDome);
  sunMesh = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff6c9', fog: false })); sc3.add(sunMesh);
  const cloudM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, transparent: true, opacity: .95 });
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group(); const n = 3 + (i % 3);
    for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2 + rnd() * 1.6, 1), cloudM); s.position.set(k * 3 - n * 1.5, rnd() * .8, rnd() * 1.5); s.scale.y = .62; g.add(s); }
    g.position.set(rnd() * 190 - 15, 30 + rnd() * 16, rnd() * 150 - 20); g.userData.v = .01 + rnd() * .018; sc3.add(g); clouds.push(g);
  }

  const gw = TW * K3, gd = TH * K3;
  // 外圍草地（無限遠）＋鎮內草地（有質感與格紋）
  const outer = add(plane(900, 900), mat('#8cc57d', { flatShading: false }), gw / 2, -.12, gd / 2, null, false); outer.receiveShadow = true;
  const gt = groundTex('#86c97a', ['#9bd78c', '#74b86a', '#a8e09a'], 256, 28);
  const town = add(plane(gw, gd), new THREE.MeshStandardMaterial({ map: gt, roughness: 1 }), gw / 2, 0, gd / 2, null, false); town.receiveShadow = true;
  // 鎮邊緣：像玩具島的厚度與黃黑警示邊，呼應參考圖
  const edgeT = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 16; const g = c.getContext('2d'); g.fillStyle = '#2c2a28'; g.fillRect(0, 0, 128, 16); g.fillStyle = '#f2c14e'; for (let i = -2; i < 10; i++) { g.beginPath(); g.moveTo(i * 16 + 8, 0); g.lineTo(i * 16 + 20, 0); g.lineTo(i * 16 + 12, 16); g.lineTo(i * 16, 16); g.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  [[gw / 2, -.6, gw, 1.2, 0], [gw / 2, gd + .6, gw, 1.2, 0], [-.6, gd / 2, gd, 1.2, 1], [gw + .6, gd / 2, gd, 1.2, 1]].forEach(([x, z, L, T, v]) => {
    const t = edgeT.clone(); t.needsUpdate = true; t.repeat.set(L / 3, 1);
    const m = add(box(v ? T : L, .5, v ? L : T), new THREE.MeshStandardMaterial({ map: t, roughness: .8 }), x, .22, z, null, false); m.castShadow = false;
  });

  // 道路：路緣石＋人行道磚＋瀝青＋標線
  const tileT = tileTex('#d9c9a6', '#cfbe99', '#bba983');
  let ri = 0;
  for (const r of ROADS) {
    ri++;
    const rw = r.w * K3, rh = r.h * K3, rx = (r.x + r.w / 2) * K3, rz = (r.y + r.h / 2) * K3;
    const curb = r.level == 'arterial' ? 3.6 : r.level == 'secondary' ? 2.6 : 1.6, horiz = r.w > r.h;
    const walkT = tileT.clone(); walkT.needsUpdate = true; walkT.repeat.set((rw + curb) / 2, (rh + curb) / 2);
    const walk = add(box(rw + curb, .14, rh + curb), new THREE.MeshStandardMaterial({ map: walkT, roughness: .9 }), rx, .07 + ri * .002, rz, null, false); walk.receiveShadow = true;
    const roadColor = r.level == 'arterial' ? '#4a5560' : r.level == 'secondary' ? '#586169' : '#6a6f73';
    const asphalt = add(plane(rw, rh), mat(roadColor, { flatShading: false }), rx, .17 + ri * .002, rz, null, false); asphalt.receiveShadow = true;
    if (r.level != 'local') {
      const n = Math.floor((horiz ? rw : rh) / 2.2);
      for (let i = 0; i < n; i++) { const p = ((i + .5) / n - .5) * (horiz ? rw : rh); const dash = add(horiz ? plane(1.1, .14) : plane(.14, 1.1), mat('#ffe58a'), horiz ? rx + p : rx, .17, horiz ? rz : rz + p, null, false); dash.castShadow = false; }
    }
  }
  // 斑馬線（路口）
  const zebra = (x, z, horiz) => { for (let i = -3; i <= 3; i++) add(horiz ? plane(.55, 2.4) : plane(2.4, .55), mat('#f6f6f0'), horiz ? x + i * 1.0 : x, .18, horiz ? z : z + i * 1.0, null, false).castShadow = false; };
  for (const h of ROADS.filter(r => r.w > r.h)) for (const v of ROADS.filter(r => r.h > r.w)) {
    const hz = (h.y + h.h / 2) * K3, vx = (v.x + v.w / 2) * K3, hw = h.h * K3 / 2, vw = v.w * K3 / 2;
    zebra(vx - vw - 2.0, hz, false); zebra(vx + vw + 2.0, hz, false); zebra(vx, hz - hw - 2.0, true); zebra(vx, hz + hw + 2.0, true);
  }
  // 燈柱
  streetLampMeshes = []; townNightLights = [];
  const lampPositions = [[8, 41], [32, 41], [56, 41], [8, 76], [32, 76], [56, 76], [26, 16], [26, 52], [26, 88], [79, 16], [79, 52], [79, 88], [135, 16], [135, 52], [135, 88]];
  for (const [lxp, lzp] of lampPositions) makeLamp(lxp, lzp);

  windowMats = [];
  BLD.forEach(build);
  // 沿街的花圃、長椅、灌木
  const lampsNear = BLD.filter(b => b.n);
  lampsNear.forEach(b => { const cx = (b.x + b.w / 2) * K3, fz = (b.y + b.h) * K3; planter(cx - b.w * K3 * .38, fz + 1.6, 5); planter(cx + b.w * K3 * .38, fz + 1.6, 5); bench(cx - b.w * K3 * .46, (b.y + b.h / 2) * K3 + b.h * K3 * .3, PI_ / 2); });

  // 樹木：實例化（低面數，兩種樹型）
  const trunkG = new THREE.CylinderGeometry(.16, .26, 1.4, 6), crownG = new THREE.IcosahedronGeometry(1.2, 1), pineG = new THREE.ConeGeometry(1.1, 2.6, 7);
  const roundTrees = TREES.filter((_, i) => i % 3 != 0), pines = TREES.filter((_, i) => i % 3 == 0);
  const trunkIM = new THREE.InstancedMesh(trunkG, mat('#7a5438'), TREES.length), crownIM = new THREE.InstancedMesh(crownG, mat('#68b25f'), roundTrees.length), crown2 = new THREE.InstancedMesh(crownG, mat('#7cc66d'), roundTrees.length), pineIM = new THREE.InstancedMesh(pineG, mat('#3f8f5a'), pines.length);
  [trunkIM, crownIM, crown2, pineIM].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
  const D = new THREE.Object3D(); let ti = 0, ci = 0, pi = 0;
  const colT = new THREE.Color();
  for (let n = 0; n < TREES.length; n++) {
    const [x, y] = TREES[n];
    const px = x * K3, pz = y * K3, s = .85 + ((x * 7 + y * 3) % 10) / 22, isPine = n % 3 == 0;
    D.position.set(px, .7 * s, pz); D.rotation.set(0, x, 0); D.scale.set(s, s, s); D.updateMatrix(); trunkIM.setMatrixAt(ti++, D.matrix);
    if (isPine) { D.position.set(px, 2.5 * s, pz); D.scale.set(s, s * 1.15, s); D.updateMatrix(); pineIM.setMatrixAt(pi++, D.matrix); }
    else {
      D.position.set(px, 2.35 * s, pz); D.scale.set(s, s * .95, s); D.updateMatrix(); crown2.setMatrixAt(ci, D.matrix);
      D.position.set(px + .5 * s, 1.85 * s, pz + .2 * s); D.scale.set(s * .7, s * .7, s * .7); D.updateMatrix(); crownIM.setMatrixAt(ci++, D.matrix);
    }
  }
  trunkIM.count = ti; crownIM.count = ci; crown2.count = ci; pineIM.count = pi;
  sc3.add(trunkIM, crownIM, crown2, pineIM);

  // 汽車
  const carCols = ['#e8584f', '#f6c445', '#4a90d9', '#6cc17b'];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group(), horizontal = i % 2 == 0, forward = i % 4 < 2, cc = carCols[i % 4];
    add(rbox(2.5, .7, 1.2, .2), mat(cc), 0, .62, 0, g); add(rbox(1.3, .6, 1.05, .22), mat(cc), -.1, 1.15, 0, g);
    add(box(1.1, .38, 1.07), glass('#bfe6f5', .85), -.1, 1.17, 0, g);
    for (const x of [-.85, .85]) for (const z of [-.58, .58]) add(new THREE.CylinderGeometry(.3, .3, .22, 12).rotateX(PI_ / 2), '#263238', x, .32, z, g);
    add(box(.06, .18, .3), '#fff6b0', 1.26, .72, .38, g); add(box(.06, .18, .3), '#fff6b0', 1.26, .72, -.38, g);
    sc3.add(g);
    if (horizontal) { g.position.set((i * 25 + 8) % 160, 0, [44.5, 79.5, 112][i % 3] + (forward ? 1.7 : -1.7)); g.rotation.y = forward ? 0 : PI_; }
    else { g.position.set([28.25, 82, 135.75][i % 3] + (forward ? -(i % 3 == 1 ? 1.8 : 1.0) : (i % 3 == 1 ? 1.8 : 1.0)), 0, (i * 21 + 5) % 120); g.rotation.y = forward ? PI_ / 2 : -PI_ / 2; }
    cars.push({ g, horizontal, forward, v: (forward ? 1 : -1) * .12 });
  }

  // 貓頭鷹老師
  askM = [];
  ASK.forEach(a => { const g = makeOwl(a); g.position.set(a.x * K3, 0, a.y * K3); sc3.add(g); askM.push(g); groundRing(a.x * K3, a.y * K3, 1.6, '#ffd24a'); });

  // 路人：沿人行道來回走動，讓小鎮有生活感
  walkers = [];
  const wc = [['#ef6f6c', '#455a64'], ['#6cc3a4', '#5d4a3a'], ['#f2b84b', '#37474f'], ['#8e7cc3', '#4a4a4a'], ['#4aa3df', '#6d4c41'], ['#f48fb1', '#455a64']];
  for (let i = 0; i < 8; i++) {
    const c = makeChar({ shirt: wc[i % 6][0], pants: wc[i % 6][1], hair: ['#2b1d16', '#6b4423', '#222', '#8d5524'][i % 4], skin: ['#ffd7b0', '#f1c27d', '#e0ac69'][i % 3], cap: i % 3 == 2 ? '#fff' : null });
    c.scale.setScalar(.85);
    const horiz = i % 2 == 0, side = i % 4 < 2 ? 1 : -1, line = horiz ? [44.5, 79.5, 112][i % 3] + side * ([4.6, 4.6, 4.1][i % 3]) : [28.25, 82, 135.75][i % 3] + side * ([3.4, 5.1, 3.4][i % 3]);
    sc3.add(c); walkers.push({ g: c, horiz, line, p: rnd() * 120, dir: i % 4 < 2 ? 1 : -1, v: .035 + rnd() * .02, o: rnd() * 9 });
  }

  // 玩家
  pl3 = new THREE.Group(); sc3.add(pl3);
  const hero = makeChar({ shirt: heroCol, cap: '#d62f2f', pants: '#33415c', back: '#8e5bd1' }); pl3.add(hero); pl3.userData.hero = hero;
  bodyM = hero.userData.parts.body; // sketch.js 以 bodyM.material.color 換人物顏色
  const blob = new THREE.Mesh(new THREE.CircleGeometry(.9, 20).rotateX(-PI_ / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .0 })); pl3.add(blob);

  addEventListener('resize', () => {
    r3.setSize(innerWidth, innerHeight);
    cam3.aspect = innerWidth / innerHeight; cam3.updateProjectionMatrix();
    if (houseCam) { houseCam.aspect = innerWidth / innerHeight; houseCam.updateProjectionMatrix(); }
  });
  setTownTimeOfDay(timeOfDay);
}

// ---------- 小屋室內 ----------
function initHouse3D() {
  houseScene = new THREE.Scene();
  houseScene.background = new THREE.Color('#e8d5bd');
  houseCam = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, .1, 100);
  houseScene.add(new THREE.HemisphereLight(0xfff3e0, 0x9c7a5a, .5));
  const light = new THREE.DirectionalLight(0xfff0d8, .55); light.position.set(7, 13, 9); light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024); light.shadow.camera.left = -12; light.shadow.camera.right = 12; light.shadow.camera.top = 12; light.shadow.camera.bottom = -12; light.shadow.bias = -.0005;
  houseScene.add(light);
  const warm = new THREE.PointLight('#ffd8a0', .35, 26, 2); warm.position.set(0, 4.4, 0); houseScene.add(warm);
  const hm = (c, o) => mat(c, o);
  const addHouse = (geo, c, x, y, z, parent, cast) => {
    const m = new THREE.Mesh(geo, typeof c == 'string' ? hm(c) : c); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = cast !== false; (parent || houseScene).add(m); return m;
  };
  // 木地板
  const ft = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = ['#c9a073', '#c29a6c', '#cfa97d', '#bf9568'][i % 4]; g.fillRect(0, i * 32, 256, 32); g.fillStyle = 'rgba(80,50,20,.35)'; g.fillRect(0, i * 32, 256, 2); for (let k = 0; k < 2; k++) g.fillRect(((i * 97 + k * 140) % 256), i * 32, 2, 32); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.anisotropy = 4; return t; })();
  addHouse(new THREE.PlaneGeometry(18, 18).rotateX(-PI_ / 2), new THREE.MeshStandardMaterial({ map: ft, roughness: .75 }), 0, 0, 0, null, false);
  // 牆（含踢腳板與牆腰）
  const wallM = '#f4e4cc';
  addHouse(new THREE.BoxGeometry(18, 5, .25), wallM, 0, 2.5, -9, null, false); addHouse(new THREE.BoxGeometry(.25, 5, 18), wallM, -9, 2.5, 0, null, false); addHouse(new THREE.BoxGeometry(.25, 5, 18), wallM, 9, 2.5, 0, null, false);
  addHouse(new THREE.BoxGeometry(18, 1.6, .3), '#d9b98e', 0, .8, -8.95, null, false); addHouse(new THREE.BoxGeometry(.3, 1.6, 18), '#d9b98e', -8.95, .8, 0, null, false); addHouse(new THREE.BoxGeometry(.3, 1.6, 18), '#d9b98e', 8.95, .8, 0, null, false);
  addHouse(new THREE.BoxGeometry(18, .3, .4), '#fffaf0', 0, .15, -8.85, null, false); addHouse(new THREE.BoxGeometry(18, .25, .4), '#fffaf0', 0, 4.9, -8.85, null, false);
  // 大窗
  const wf = '#fffaf0';
  addHouse(new THREE.BoxGeometry(3.8, 3.6, .1), new THREE.MeshStandardMaterial({ color: '#9fd8f1', emissive: '#bfe8ff', emissiveIntensity: .45, roughness: .2 }), 4.5, 2.7, -8.8, null, false);
  [[4.5, 4.55, 4.2, .2], [4.5, .85, 4.2, .25]].forEach(([x, y, w, h]) => addHouse(new THREE.BoxGeometry(w, h, .25), wf, x, y, -8.75, null, false));
  [[2.5], [6.5], [4.5]].forEach(([x]) => addHouse(new THREE.BoxGeometry(x == 4.5 ? .1 : .2, 3.6, .22), wf, x, 2.7, -8.75, null, false)); addHouse(new THREE.BoxGeometry(3.8, .1, .22), wf, 4.5, 2.7, -8.75, null, false);
  for (const s of [-1, 1]) addHouse(new THREE.BoxGeometry(.9, 3.9, .15), '#f0a8a8', 4.5 + s * 2.35, 2.7, -8.6, null, false);
  // 牆上畫與掛鐘
  addHouse(new THREE.BoxGeometry(2.4, 1.6, .1), '#8d6e63', -4, 3.2, -8.8, null, false); addHouse(new THREE.BoxGeometry(2.1, 1.3, .12), '#9ad1c4', -4, 3.2, -8.75, null, false); addHouse(new THREE.SphereGeometry(.35, 10, 8), '#ffd166', -3.4, 3.5, -8.68, null, false);
  addHouse(new THREE.CylinderGeometry(.55, .55, .1, 24).rotateX(PI_ / 2), '#fffdf5', -.5, 3.6, -8.8, null, false);
  // 玩家
  housePlayerMesh = new THREE.Group();
  const hh = makeChar({ shirt: heroCol, cap: '#d62f2f', pants: '#33415c' }); hh.scale.setScalar(.85); housePlayerMesh.add(hh); housePlayerMesh.userData.hero = hh;
  houseScene.add(housePlayerMesh);
  syncHouseScene();
}

function createHousePet(name) {
  const g = new THREE.Group();
  const colors = { '貓': '#e8a867', '狗': '#b07f55', '鳥': '#63b3ed', '老鼠': '#a9a9ad' };
  const c = colors[name] || '#9e9e9e';
  const mk = (geo, col, x, y, z) => { const m = new THREE.Mesh(geo, mat(col)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const eye = (x, y, z) => mk(new THREE.SphereGeometry(.06, 8, 6), '#222', x, y, z);
  if (name == '鳥') {
    mk(new THREE.SphereGeometry(.4, 12, 10), c, 0, .55, 0).scale.set(1, 1.1, 1.15); mk(new THREE.SphereGeometry(.26, 12, 10), c, 0, 1, .22);
    mk(new THREE.ConeGeometry(.08, .22, 6).rotateX(PI_ / 2), '#ffb703', 0, .98, .5); eye(-.12, 1.06, .42); eye(.12, 1.06, .42);
    for (const s of [-1, 1]) { const w = mk(new THREE.SphereGeometry(.26, 8, 6), '#4f9ad6', .38 * s, .6, -.05); w.scale.set(.3, .9, .8); mk(box(.04, .3, .04), '#ffb703', .12 * s, .15, 0); }
    mk(new THREE.ConeGeometry(.12, .5, 5).rotateX(-PI_ / 2 - .4), '#4f9ad6', 0, .5, -.5);
  } else {
    const body = mk(new THREE.SphereGeometry(.5, 14, 10), c, 0, .5, 0); body.scale.set(.9, .8, 1.35);
    const head = mk(new THREE.SphereGeometry(.34, 14, 10), c, 0, .85, .6);
    eye(-.13, .92, .9); eye(.13, .92, .9); mk(new THREE.SphereGeometry(.07, 8, 6), '#3a2a22', 0, .84, .94);
    for (const s of [-1, 1]) { mk(box(.16, .1, .16), c, .2 * s, .12, .5); mk(box(.16, .1, .16), c, .2 * s, .12, -.5); }
    if (name == '貓') { for (const s of [-1, 1]) mk(new THREE.ConeGeometry(.12, .28, 4), c, s * .2, 1.15, .55); const t = mk(new THREE.CylinderGeometry(.05, .06, .8, 6), c, 0, .75, -.85); t.rotation.x = -.7; }
    if (name == '狗') { for (const s of [-1, 1]) { const e = mk(box(.1, .38, .2), '#8a5a35', s * .32, .85, .55); e.rotation.z = s * .3; } mk(new THREE.SphereGeometry(.14, 8, 6), '#f0d9bd', 0, .78, .9); const t = mk(new THREE.CylinderGeometry(.05, .06, .6, 6), c, 0, .8, -.8); t.rotation.x = -.9; }
    if (name == '老鼠') { for (const s of [-1, 1]) mk(new THREE.CylinderGeometry(.16, .16, .05, 10).rotateX(PI_ / 2), '#f3a6a6', s * .24, 1.1, .5); const t = mk(new THREE.CylinderGeometry(.03, .03, .9, 5), '#f3a6a6', 0, .3, -.95); t.rotation.x = PI_ / 2 - .2; head.scale.set(.85, .85, 1.2); }
  }
  g.scale.setScalar(1.1);
  return g;
}

function syncHouseScene() {
  if (!houseScene) return;
  houseFurnitureMeshes.forEach(m => houseScene.remove(m)); houseFurnitureMeshes = [];
  housePetMeshes.forEach(m => houseScene.remove(m)); housePetMeshes = [];
  for (const item of placedFurniture) {
    const g = new THREE.Group();
    const boxMesh = (w, h, d, c, x, y, z, r) => { const m = new THREE.Mesh(r ? rbox(w, h, d, r) : new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
    const cyl = (rt, rb, h, c, x, y, z, seg) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 8), mat(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    if (item.name == '沙發') {
      boxMesh(3, .55, 1.3, '#e57373', 0, .55, 0, .15); boxMesh(3, 1.2, .4, '#d96464', 0, 1.1, -.5, .15); boxMesh(.4, .95, 1.3, '#d96464', -1.5, .78, 0, .15); boxMesh(.4, .95, 1.3, '#d96464', 1.5, .78, 0, .15);
      boxMesh(1.15, .22, 1, '#f08c8c', -.6, .93, .08, .08); boxMesh(1.15, .22, 1, '#f08c8c', .6, .93, .08, .08); boxMesh(.7, .6, .2, '#ffd166', -1, 1.2, -.2, .08).rotation.z = .2;
      for (const s of [-1, 1]) cyl(.07, .05, .3, '#6d4c41', s * 1.3, .15, .5, 6);
    } else if (item.name == '書桌') {
      boxMesh(2.8, .15, 1.4, '#b07d4f', 0, 1.1, 0, .05); for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxMesh(.18, 1.05, .18, '#7a5438', sx * 1.2, .53, sz * .55); boxMesh(.9, .6, 1.2, '#a06f45', .8, .75, 0);
      const lamp = cyl(.04, .04, .7, '#455a64', -.9, 1.5, -.3, 6); const sh = new THREE.Mesh(new THREE.ConeGeometry(.35, .38, 10, 1, true), new THREE.MeshStandardMaterial({ color: '#ffd54f', emissive: '#ffb300', emissiveIntensity: .5, side: THREE.DoubleSide })); sh.position.set(-.9, 1.95, -.3); g.add(sh);
      boxMesh(.7, .06, .5, '#fffaf0', .2, 1.2, .1); boxMesh(.5, .06, .4, '#5aa0c8', .5, 1.26, .15);
    } else if (item.name == '雙人床') {
      boxMesh(3.2, .5, 4.2, '#8d6e63', 0, .35, 0, .08); boxMesh(3, .45, 3.9, '#fff7ec', 0, .8, 0, .15); boxMesh(3.05, .3, 2.6, '#8fc1e8', 0, 1.02, .6, .1); boxMesh(3.3, 1.8, .3, '#795548', 0, 1.1, -2, .08);
      boxMesh(1.2, .28, .8, '#ffffff', -.8, 1.15, -1.4, .12); boxMesh(1.2, .28, .8, '#ffffff', .8, 1.15, -1.4, .12);
    } else if (item.name == '盆栽') {
      const pot = cyl(.5, .38, .8, '#c8693c', 0, .4, 0, 10);
      for (let k = 0; k < 4; k++) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(.55 - k * .06, 1), mat(['#3f9f50', '#4caf50', '#5cbf63', '#6fcf75'][k])); l.position.set(Math.sin(k * 1.9) * .25, 1.15 + k * .3, Math.cos(k * 1.9) * .25); l.castShadow = true; g.add(l); }
    } else if (item.name == '書架') {
      boxMesh(2.8, 3.2, .6, '#8d6e63', 0, 1.6, 0); for (let r = 0; r < 4; r++) boxMesh(2.6, .08, .55, '#a1805f', 0, .3 + r * .8, .02);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const hgt = .5 + ((i * 7 + r * 3) % 4) * .06; boxMesh(.22, hgt, .4, ['#ef5350', '#42a5f5', '#66bb6a', '#ffca28', '#ab47bc'][(i + r) % 5], -1.1 + i * .36, .72 + r * .8 + hgt / 2 - .34, .08); }
    } else if (item.name == '地毯') {
      boxMesh(3.6, .06, 2.6, '#ba68c8', 0, .03, 0, .02); boxMesh(3.1, .08, 2.1, '#d6a4e0', 0, .05, 0, .02); boxMesh(2.2, .09, 1.2, '#ba68c8', 0, .06, 0, .02);
    }
    g.position.set(item.x, 0, item.z); g.rotation.y = item.r || 0;
    houseScene.add(g); houseFurnitureMeshes.push(g);
  }
  ownedPets.forEach((name, i) => {
    const pet = createHousePet(name);
    const fixed = i % 2 == 0 ? 6 : -6;
    pet.position.set(fixed + i * .8, 0, i % 2 ? -5 : 5);
    houseScene.add(pet); housePetMeshes.push(pet);
  });
  houseActivePetMesh = housePetMeshes[ownedPets.indexOf(activePet)] || null;
}

function house3dShow(v) {
  if (houseOn == v) return;
  if (!r3) init3D();
  if (!houseScene) initHouse3D();
  houseOn = v;
  r3.domElement.style.display = v ? 'block' : 'none';
  if (v) syncHouseScene();
  if (!v && on3) r3.domElement.style.display = 'block';
  else if (!v) r3.domElement.style.display = 'none';
}

let _hpx = null, _hpz = null;
function renderHouse3D() {
  if (!houseScene || !houseCam) return;
  if (housePlayerMesh) {
    const mv = _hpx !== null && (Math.abs(housePlayer.x - _hpx) + Math.abs(housePlayer.z - _hpz) > .001);
    if (mv) housePlayerMesh.rotation.y = Math.atan2(housePlayer.x - _hpx, housePlayer.z - _hpz);
    _hpx = housePlayer.x; _hpz = housePlayer.z;
    housePlayerMesh.position.set(housePlayer.x, 0, housePlayer.z); animChar(housePlayerMesh.userData.hero, mv, frameCount);
  }
  housePetMeshes.forEach((p, i) => { if (p != houseActivePetMesh) p.position.y = Math.abs(Math.sin(frameCount * .05 + i * 2)) * .06; });
  if (houseActivePetMesh) {
    const targetX = housePlayer.x - 1.2, targetZ = housePlayer.z + 1;
    houseActivePetMesh.position.x += (targetX - houseActivePetMesh.position.x) * .08;
    houseActivePetMesh.position.z += (targetZ - houseActivePetMesh.position.z) * .08;
    houseActivePetMesh.position.y = Math.abs(Math.sin(frameCount * .2)) * .12;
    houseActivePetMesh.rotation.y = Math.atan2(housePlayer.x - houseActivePetMesh.position.x, housePlayer.z - houseActivePetMesh.position.z);
  }
  houseCam.position.set(housePlayer.x * .6, 11, housePlayer.z + 13);
  houseCam.lookAt(housePlayer.x * .6, 1, housePlayer.z);
  r3.render(houseScene, houseCam);
}

function town3dShow(v) { if (v === on3) return; if (!r3) init3D(); on3 = v; r3.domElement.style.display = v ? 'block' : 'none'; lx = null; if (houseOn && v) house3dShow(false); }

// ---------- 日夜 ----------
function setTownTimeOfDay(period) {
  timeOfDay = period;
  if (!r3) init3D();
  const dusk = period == 'dusk', C = c => new THREE.Color(c);
  const fogC = dusk ? '#f0b48e' : '#c8e8e0';
  sc3.background = C(fogC); sc3.fog = new THREE.Fog(fogC, dusk ? 50 : 60, dusk ? 170 : 190);
  if (skyDome) { const u = skyDome.material.uniforms; u.top.value.set(dusk ? '#5b4b8a' : '#8fd0f0'); u.mid.value.set(dusk ? '#f08f6a' : '#d6f1ea'); u.bot.value.set(dusk ? '#ffd29a' : '#fff4d9'); }
  if (sunMesh) { sunMesh.material.color.set(dusk ? '#ffb15c' : '#fff6c9'); sunMesh.position.set(dusk ? -150 : 120, dusk ? 28 : 150, dusk ? 100 : -120); sunMesh.scale.setScalar(dusk ? 1.5 : 1); }
  clouds.forEach(c => c.children.forEach(m => m.material.color.set(dusk ? '#ffd2b5' : '#ffffff')));
  if (townHemisphere) { townHemisphere.color.set(dusk ? '#ffc9a0' : '#ffffff'); townHemisphere.groundColor.set(dusk ? '#9a6a78' : '#8fae8f'); townHemisphere.intensity = dusk ? .62 : .5; }
  if (townSun) { townSun.color.set(dusk ? '#ff9d54' : '#fff4e0'); townSun.intensity = dusk ? 1.05 : .72; townSun.position.set(dusk ? -40 : 30, dusk ? 22 : 60, dusk ? 22 : 40); }
  townNightLights.forEach(light => light.intensity = dusk ? 2.2 : 0);
  streetLampMeshes.forEach(head => { head.material.emissiveIntensity = dusk ? 1.6 : 0; head.material.color.set(dusk ? '#ffc46b' : '#fff7c8'); });
  windowMats.forEach(m => m.emissiveIntensity = dusk ? .9 : 0);
}

function toggleTimeOfDay() { setTownTimeOfDay(timeOfDay == 'day' ? 'dusk' : 'day'); }

// ---------- 每幀 ----------
function render3D() {
  const x = tx * K3, z = ty * K3, t = frameCount;
  const moving = lx !== null && (abs(x - lx) + abs(z - lz) > .001);
  if (moving) { pl3.rotation.y = Math.atan2(x - lx, z - lz); tk++; }
  animChar(pl3.userData.hero, moving, tk);
  pl3.position.set(x, 0, z); lx = x; lz = z;
  askM.forEach((g, i) => { g.position.y = abs(Math.sin(t * .06 + i)) * .18; g.rotation.y = Math.atan2(x - g.position.x, z - g.position.z); });
  rings.forEach((r, i) => { const s = 1 + Math.sin(t * .06 + i) * .08; r.scale.set(s, 1, s); r.material.opacity = .55 + Math.sin(t * .06 + i) * .3; });
  for (const c of cars) {
    if (c.horizontal) { c.g.position.x = (c.g.position.x + c.v + 160) % 160; c.g.rotation.y = c.v > 0 ? 0 : PI_; }
    else { c.g.position.z = (c.g.position.z + c.v + 120) % 120; c.g.rotation.y = c.v > 0 ? PI_ / 2 : -PI_ / 2; }
  }
  for (const w of walkers) {
    w.p += w.v * w.dir; if (w.p > 150 || w.p < 5) w.dir *= -1;
    if (w.horiz) { w.g.position.set(w.p, 0, w.line); w.g.rotation.y = w.dir > 0 ? PI_ / 2 : -PI_ / 2; } else { w.g.position.set(w.line, 0, w.p % 115 + 3); w.g.rotation.y = w.dir > 0 ? 0 : PI_; }
    animChar(w.g, true, t + w.o * 20);
  }
  clouds.forEach(c => { c.position.x += c.userData.v; if (c.position.x > 210) c.position.x = -50; });
  // 陰影跟著玩家，保持高解析
  townSun.target.position.set(x, 0, z); townSun.position.set(x + (timeOfDay == 'dusk' ? -40 : 30), timeOfDay == 'dusk' ? 22 : 60, z + (timeOfDay == 'dusk' ? 22 : 40)); townSun.target.updateMatrixWorld();
  skyDome.position.set(x, 0, z);
  const tgt = new THREE.Vector3(x + Math.sin(camYaw) * Math.cos(camPit) * camD, 1 + Math.sin(camPit) * camD, z + Math.cos(camYaw) * Math.cos(camPit) * camD);
  if (cam3.position.lengthSq() < 1) cam3.position.copy(tgt); else cam3.position.lerp(tgt, .12);
  cam3.lookAt(x, 1, z - 1); r3.render(sc3, cam3);
}
