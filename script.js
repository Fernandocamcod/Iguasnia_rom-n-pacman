// CANVAS
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// HUD
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
document.getElementById('restart').onclick = () => location.reload();

// GRID (celdas)
const TILE = 24;
const COLS = 19;
const ROWS = 21;
canvas.width = COLS * TILE;
canvas.height = ROWS * TILE;

// MAPA: 0 = pared, 1 = pellet, 2 = vacío, 3 = power pellet
const layout = [
"0000000000000000000",
"0111111110111111110",
"0100000010100000010",
"0101111010111011110",
"0101000010111000010",
"0101111010111011110",
"0101111010001011110",
"0111111110111111110",
"0100000000000000010",
"0110111111111111010",
"0111111111111111110",  // ← PUERTA TOTALMENTE ABIERTA (ANTES era cerrada)
"0110111111111111010",
"0100000000000000010",
"0111111110111111110",
"0101110010100111010",
"0101000010111000010",
"0111111110111111110",
"0100000000100000010",
"0111111110111111110",
"0111111111111111110",
"0000000000000000000"
];



// ❗ CONVERSIÓN CORREGIDA (NO AFECTA NADA MÁS)
let map = layout.map(row =>
  row.split('').map(ch => {
      if (ch === '0') return 0; // pared
      if (ch === '1') return 1; // pellet
      if (ch === '2') return 2; // vacío
      if (ch === '3') return 3; // power pellet
      return 1;
  })
);

// POWER UPS
const powerList = [[1,1],[1,17],[19,1],[19,17]];
powerList.forEach(([r,c]) => {
  if (map[r] && map[r][c] === 1) map[r][c] = 3;
});

// CONTAR PELLETS
let pelletsLeft = 0;
for (let r=0;r<ROWS;r++)
  for (let c=0;c<COLS;c++)
    if (map[r][c] === 1 || map[r][c] === 3) pelletsLeft++;

// ⭐ PAC-MAN – inicio corregido para no quedar atrapado
const player = {
  r: 1,
  c: 1,
  dir: {r:0,c:0},
  nextDir: {r:0,c:0},
  moveDelay: 120,
  moveTimer: 0
};

// FANTASMAS
function ghostFactory(r,c,color) {
  return { r, c, dir:{r:0,c:1}, color, moveDelay:280, moveTimer:0 };
}

let ghosts = [
  ghostFactory(9,9,'red'),
  ghostFactory(9,10,'cyan'),
  ghostFactory(11,9,'magenta'),
  ghostFactory(11,10,'orange')
];

// COLISION PAREDES
function isWall(r,c){
  if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return true;
  return map[r][c] === 0;
}

// TELETRANSPORTE
function wrapPosition(entity){
  if (entity.c < 0) entity.c = COLS - 1;
  if (entity.c >= COLS) entity.c = 0;
  if (entity.r < 0) entity.r = ROWS - 1;
  if (entity.r >= ROWS) entity.r = 0;
}

// CONTROLES
window.addEventListener('keydown', e => {
  if (e.key === 'ArrowUp') player.nextDir = {r:-1,c:0};
  if (e.key === 'ArrowDown') player.nextDir = {r:1,c:0};
  if (e.key === 'ArrowLeft') player.nextDir = {r:0,c:-1};
  if (e.key === 'ArrowRight') player.nextDir = {r:0,c:1};
});

function tryChangeDirection(){
  const nr = player.r + player.nextDir.r;
  const nc = player.c + player.nextDir.c;
  if (!isWall(nr,nc)){
    player.dir = {...player.nextDir};
  }
}

// MOVIMIENTO PAC-MAN
function updatePlayer(dt){
  player.moveTimer += dt;
  if (player.moveTimer >= player.moveDelay){
    player.moveTimer = 0;

    tryChangeDirection();

    const nr = player.r + player.dir.r;
    const nc = player.c + player.dir.c;

    if (!isWall(nr,nc)){
      player.r = nr;
      player.c = nc;
      wrapPosition(player);

      if (map[player.r][player.c] === 1){
        map[player.r][player.c] = 2;
        pelletsLeft--;
        score += 10;
        scoreEl.textContent = "Puntos: " + score;
      }
      else if (map[player.r][player.c] === 3){
        map[player.r][player.c] = 2;
        pelletsLeft--;
        score += 50;
        scoreEl.textContent = "Puntos: " + score;
      }
    }
  }
}

// MOVIMIENTO FANTASMAS
function updateGhost(g, dt){
  g.moveTimer += dt;
  if (g.moveTimer < g.moveDelay) return;
  g.moveTimer = 0;

  const possible = [];
  const dirs = [{r:-1,c:0},{r:1,c:0},{r:0,c:-1},{r:0,c:1}];

  for (const d of dirs){
    const rr = g.r + d.r, cc = g.c + d.c;
    if (!isWall(rr,cc)) possible.push(d);
  }

  if (possible.length === 0) return;

  let valid = possible;
  if (g.dir && possible.length > 1){
    const back = {r: -g.dir.r, c: -g.dir.c};
    valid = possible.filter(d => !(d.r === back.r && d.c === back.c));
    if (valid.length === 0) valid = possible;
  }

  const manh = Math.abs(g.r - player.r) + Math.abs(g.c - player.c);
  if (manh <= 6){
    let best = valid[0], bestD = 9999;
    for (const d of valid){
      const rr = g.r + d.r;
      const cc = g.c + d.c;
      const dist = Math.abs(rr - player.r) + Math.abs(cc - player.c);
      if (dist < bestD){ bestD = dist; best = d; }
    }
    g.dir = best;
  } else {
    g.dir = valid[Math.floor(Math.random()*valid.length)];
  }

  g.r += g.dir.r;
  g.c += g.dir.c;
  wrapPosition(g);
}

// COLISIONES
let score = 0;
let lives = 3;

function checkCollisions(){
  for (const g of ghosts){
    if (g.r === player.r && g.c === player.c){
      lives--;
      livesEl.textContent = "Vidas: " + lives;

      if (lives <= 0){
        alert("GAME OVER\nPuntos: " + score);
        location.reload();
      } else {
        player.r = 1;
        player.c = 1;
        player.dir = {r:0,c:0};
        player.nextDir = {r:0,c:0};

        ghosts = [
          ghostFactory(9,9,'red'),
          ghostFactory(9,10,'cyan'),
          ghostFactory(11,9,'magenta'),
          ghostFactory(11,10,'orange')
        ];
      }
    }
  }
}

// DIBUJO
function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);

  for (let r=0;r<ROWS;r++){
    for (let c=0;c<COLS;c++){
      const x = c*TILE, y = r*TILE;

      if (map[r][c] === 0){
        ctx.fillStyle = "#0b2233";
        ctx.fillRect(x,y,TILE,TILE);
      }
      else if (map[r][c] === 1){
        ctx.fillStyle = "#ffd";
        ctx.beginPath();
        ctx.arc(x+TILE/2, y+TILE/2, 3, 0, Math.PI*2);
        ctx.fill();
      }
      else if (map[r][c] === 3){
        ctx.fillStyle = "#6fe";
        ctx.beginPath();
        ctx.arc(x+TILE/2, y+TILE/2, 6, 0, Math.PI*2);
        ctx.fill();
      }
    }
  }

  const px = player.c*TILE + TILE/2;
  const py = player.r*TILE + TILE/2;

  ctx.fillStyle = "yellow";
  ctx.beginPath();
  ctx.arc(px, py, TILE*0.4, 0, Math.PI*2);
  ctx.fill();

  for (const g of ghosts){
    const gx = g.c*TILE + TILE/2;
    const gy = g.r*TILE + TILE/2;

    ctx.fillStyle = g.color;
    ctx.beginPath();
    ctx.arc(gx, gy-2, TILE*0.35, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(gx - TILE*0.35, gy - 2, TILE*0.7, TILE*0.45);

    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(gx-6, gy-6, 3, 0, Math.PI*2);
    ctx.arc(gx+6, gy-6, 3, 0, Math.PI*2);
    ctx.fill();

    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(gx-6, gy-6, 1.4, 0, Math.PI*2);
    ctx.arc(gx+6, gy-6, 1.4, 0, Math.PI*2);
    ctx.fill();
  }
}

// LOOP DEL JUEGO
let last = performance.now();
function loop(now){
  const dt = now - last; last = now;

  updatePlayer(dt);
  for (const g of ghosts) updateGhost(g, dt);

  checkCollisions();
  draw();

  if (pelletsLeft <= 0){
    alert("¡Has ganado! Puntos: " + score);
    location.reload();
    return;
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
