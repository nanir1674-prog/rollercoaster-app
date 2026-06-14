// ============================================================
//  GEOMETRY DASH — app.js
// ============================================================

const canvas = document.getElementById('canvas');
const ctx    = canvas.getContext('2d');
const W = canvas.width;   // 900
const H = canvas.height;  // 500

// ---- Layout constants ----
const GROUND_Y   = 400;   // y of the top surface of the ground
const PLAYER_SIZE = 40;
const GRAVITY    = 2800;  // px/s²
const JUMP_VEL   = -820;  // initial jump velocity
const RUN_SPEED  = 340;   // px/s (world scroll speed)

// ---- Level design ----
// Each obstacle: { type, x, w, h }
// type: 'spike' | 'block' | 'tall'
// All x values are in world coordinates.
// The level is 14000px wide (camera scrolls right).

const LEVEL_LENGTH = 14000;

const RAW_OBSTACLES = [
  // --- easy warm-up ---
  { type:'spike', x:900  },
  { type:'spike', x:1060 },
  { type:'spike', x:1220 },
  { type:'block', x:1450, w:80,  h:60  },
  { type:'spike', x:1620 },
  { type:'spike', x:1780 },
  { type:'block', x:2000, w:80,  h:80  },
  { type:'spike', x:2180 },
  // --- getting harder ---
  { type:'spike', x:2420 },
  { type:'spike', x:2560 },
  { type:'spike', x:2700 },
  { type:'block', x:2900, w:100, h:100 },
  { type:'spike', x:3110 },
  { type:'spike', x:3250 },
  { type:'spike', x:3390 },
  { type:'block', x:3600, w:80,  h:120 },
  { type:'spike', x:3790 },
  { type:'spike', x:3930 },
  // --- mid section ---
  { type:'spike', x:4200 },
  { type:'spike', x:4340 },
  { type:'spike', x:4480 },
  { type:'spike', x:4620 },
  { type:'block', x:4800, w:120, h:80  },
  { type:'spike', x:5040 },
  { type:'spike', x:5180 },
  { type:'block', x:5380, w:80,  h:100 },
  { type:'spike', x:5570 },
  { type:'spike', x:5710 },
  { type:'spike', x:5850 },
  { type:'block', x:6000, w:160, h:80  },
  { type:'spike', x:6260 },
  { type:'spike', x:6400 },
  // --- harder section ---
  { type:'spike', x:6600 },
  { type:'spike', x:6720 },
  { type:'spike', x:6840 },
  { type:'spike', x:6960 },
  { type:'block', x:7120, w:80,  h:120 },
  { type:'spike', x:7310 },
  { type:'spike', x:7450 },
  { type:'spike', x:7590 },
  { type:'block', x:7780, w:100, h:100 },
  { type:'spike', x:7990 },
  { type:'spike', x:8130 },
  { type:'spike', x:8270 },
  { type:'spike', x:8410 },
  // --- intense ---
  { type:'block', x:8600, w:80,  h:80  },
  { type:'spike', x:8790 },
  { type:'block', x:8960, w:80,  h:80  },
  { type:'spike', x:9150 },
  { type:'spike', x:9290 },
  { type:'spike', x:9430 },
  { type:'block', x:9600, w:80,  h:100 },
  { type:'spike', x:9790 },
  { type:'spike', x:9930 },
  { type:'spike', x:10070},
  { type:'spike', x:10210},
  { type:'block', x:10400,w:120, h:80  },
  { type:'spike', x:10630},
  { type:'spike', x:10770},
  { type:'spike', x:10910},
  { type:'spike', x:11050},
  { type:'spike', x:11190},
  // --- final stretch ---
  { type:'block', x:11400,w:80,  h:120 },
  { type:'spike', x:11590},
  { type:'spike', x:11730},
  { type:'block', x:11920,w:100, h:100 },
  { type:'spike', x:12120},
  { type:'spike', x:12260},
  { type:'spike', x:12400},
  { type:'spike', x:12540},
  { type:'block', x:12700,w:80,  h:80  },
  { type:'spike', x:12890},
  { type:'spike', x:13030},
  { type:'spike', x:13170},
  { type:'spike', x:13310},
  { type:'spike', x:13450},
  { type:'block', x:13600,w:100, h:80  },
];

// Normalise obstacles — add default sizes
const obstacles = RAW_OBSTACLES.map(o => ({
  type: o.type,
  x:    o.x,
  w:    o.w ?? (o.type === 'spike' ? 44 : 80),
  h:    o.h ?? (o.type === 'spike' ? 50 : 80),
}));

// ---- State ----
let camX      = 0;    // world x that maps to canvas x=0
let playerX   = 120;  // fixed screen x for player
let playerY   = GROUND_Y - PLAYER_SIZE;
let velY      = 0;
let onGround  = false;
let jumping   = false; // space/click held
let rotation  = 0;    // cube spin angle (degrees)
let dead      = false;
let won       = false;
let attempts  = 1;
let worldX    = 0;    // leading edge of player in world coords

let lastTime  = null;
let animFrame = null;

// Death flash
let deathFlash = 0;  // countdown timer in seconds

// Stars (background parallax)
const STARS = Array.from({length: 80}, () => ({
  x: Math.random() * W,
  y: Math.random() * GROUND_Y * 0.9,
  r: Math.random() * 1.8 + 0.4,
  speed: Math.random() * 0.3 + 0.05,
}));

// Particles on death
let particles = [];

// ---- Colour palette ----
const COL = {
  sky1:     '#0d0d2b',
  sky2:     '#1a0a3d',
  ground:   '#1e1e3a',
  groundTop:'#3a3aff',
  player:   '#00e5ff',
  playerInner:'#7c4dff',
  spike:    '#ff4444',
  block:    '#ff9800',
  blockTop: '#ffcc02',
};

// ============================================================
//  HELPERS
// ============================================================

function reset() {
  camX     = 0;
  playerY  = GROUND_Y - PLAYER_SIZE;
  velY     = 0;
  onGround = false;
  jumping  = false;
  rotation = 0;
  dead     = false;
  won      = false;
  worldX   = playerX + camX;
  deathFlash = 0;
  particles  = [];
}

function spawnParticles(sx, sy) {
  for (let i = 0; i < 18; i++) {
    const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
    const speed = 120 + Math.random() * 200;
    particles.push({
      x: sx, y: sy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 80,
      life: 0.7 + Math.random() * 0.4,
      maxLife: 0.7 + Math.random() * 0.4,
      r: 3 + Math.random() * 5,
      color: ['#00e5ff','#7c4dff','#ff4444','#ffcc02','#fff'][Math.floor(Math.random()*5)],
    });
  }
}

// Axis-aligned box overlap (deflated by 4px for forgiveness)
function boxOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  const SHRINK = 4;
  return (
    ax + SHRINK < bx + bw &&
    ax + aw - SHRINK > bx &&
    ay + SHRINK < by + bh &&
    ay + ah - SHRINK > by
  );
}

// ============================================================
//  COLLISION — player vs obstacles
// ============================================================
function checkCollisions() {
  const pw = playerX;
  const py = playerY;

  for (const o of obstacles) {
    const ox = o.x - camX; // screen x of obstacle
    if (ox > W || ox + o.w < 0) continue; // off-screen, skip

    if (o.type === 'spike') {
      // Spike is a triangle — use a tighter AABB
      const spikeBox = { x: o.x + 6, y: GROUND_Y - o.h, w: o.w - 12, h: o.h };
      if (boxOverlap(pw, py, PLAYER_SIZE, PLAYER_SIZE,
                     spikeBox.x - camX, spikeBox.y, spikeBox.w, spikeBox.h)) {
        return true;
      }
    } else {
      // Block
      const bx = o.x - camX;
      const by = GROUND_Y - o.h;
      if (boxOverlap(pw, py, PLAYER_SIZE, PLAYER_SIZE, bx, by, o.w, o.h)) {
        // Land on top of block if coming from above
        if (velY >= 0 && py + PLAYER_SIZE <= by + 12 && py + PLAYER_SIZE >= by - 4) {
          playerY  = by - PLAYER_SIZE;
          velY     = 0;
          onGround = true;
          return false; // landed on block — not dead
        }
        return true; // hit the side or bottom
      }
    }
  }
  return false;
}

// ============================================================
//  UPDATE
// ============================================================
function update(dt) {
  if (dead || won) return;

  // Scroll world
  camX   += RUN_SPEED * dt;
  worldX  = playerX + camX;

  // Gravity & jump
  if (!onGround) {
    velY += GRAVITY * dt;
  }

  playerY += velY * dt;

  // Ground collision
  const groundTop = GROUND_Y - PLAYER_SIZE;
  onGround = false;
  if (playerY >= groundTop) {
    playerY  = groundTop;
    velY     = 0;
    onGround = true;
  }

  // Spin cube while in air
  if (!onGround) {
    rotation += 360 * dt * (RUN_SPEED / 340);
  } else {
    // Snap to nearest 90°
    rotation = Math.round(rotation / 90) * 90;
  }

  // Death by falling below screen
  if (playerY > H) {
    triggerDeath();
    return;
  }

  // Check obstacle collisions
  if (checkCollisions()) {
    triggerDeath();
    return;
  }

  // Win condition
  if (camX >= LEVEL_LENGTH - playerX) {
    won = true;
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x   += p.vx * dt;
    p.y   += p.vy * dt;
    p.vy  += 600 * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function triggerDeath() {
  dead = true;
  deathFlash = 0.25;
  spawnParticles(playerX + PLAYER_SIZE / 2, playerY + PLAYER_SIZE / 2);
}

// ============================================================
//  DRAW
// ============================================================
function drawBackground() {
  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  grad.addColorStop(0, COL.sky1);
  grad.addColorStop(1, COL.sky2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, GROUND_Y);

  // Scrolling stars (parallax)
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (const s of STARS) {
    const sx = ((s.x - camX * s.speed) % W + W) % W;
    ctx.beginPath();
    ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant mountain silhouette
  ctx.fillStyle = 'rgba(60,30,120,0.4)';
  ctx.beginPath();
  const mx = -((camX * 0.15) % (W + 400));
  for (let i = 0; i < 3; i++) {
    const bx = mx + i * 500;
    ctx.moveTo(bx, GROUND_Y);
    ctx.lineTo(bx + 100, GROUND_Y - 160);
    ctx.lineTo(bx + 200, GROUND_Y - 110);
    ctx.lineTo(bx + 300, GROUND_Y - 180);
    ctx.lineTo(bx + 500, GROUND_Y);
  }
  ctx.fill();
}

function drawGround() {
  // Ground body
  ctx.fillStyle = COL.ground;
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

  // Glowing top line
  const lineGrad = ctx.createLinearGradient(0, GROUND_Y - 2, 0, GROUND_Y + 4);
  lineGrad.addColorStop(0, '#6060ff');
  lineGrad.addColorStop(1, 'rgba(60,60,200,0)');
  ctx.fillStyle = lineGrad;
  ctx.fillRect(0, GROUND_Y - 2, W, 6);

  // Grid lines on ground (scrolling)
  ctx.strokeStyle = 'rgba(80,80,200,0.2)';
  ctx.lineWidth = 1;
  const gridSize = 60;
  const offsetX = camX % gridSize;
  for (let gx = -offsetX; gx < W; gx += gridSize) {
    ctx.beginPath();
    ctx.moveTo(gx, GROUND_Y);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = GROUND_Y; gy < H; gy += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }
}

function drawObstacles() {
  for (const o of obstacles) {
    const sx = o.x - camX; // screen x
    if (sx > W + 10 || sx + o.w < -10) continue;

    if (o.type === 'spike') {
      const sy = GROUND_Y - o.h;
      // Glow
      ctx.shadowColor = COL.spike;
      ctx.shadowBlur  = 14;
      ctx.fillStyle = COL.spike;
      ctx.beginPath();
      ctx.moveTo(sx + o.w / 2, sy);
      ctx.lineTo(sx + o.w, GROUND_Y);
      ctx.lineTo(sx, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      // Bright edge
      ctx.strokeStyle = '#ff9999';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.shadowBlur = 0;

    } else {
      // Block
      const sy = GROUND_Y - o.h;
      // Glow
      ctx.shadowColor = COL.block;
      ctx.shadowBlur  = 12;
      ctx.fillStyle = COL.block;
      ctx.fillRect(sx, sy, o.w, o.h);
      // Top face highlight
      ctx.fillStyle = COL.blockTop;
      ctx.fillRect(sx, sy, o.w, 8);
      // Grid lines on block face
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      for (let gx = sx + 20; gx < sx + o.w; gx += 20) {
        ctx.beginPath(); ctx.moveTo(gx, sy); ctx.lineTo(gx, GROUND_Y); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, sy, o.w, o.h);
      ctx.shadowBlur = 0;
    }
  }
  ctx.shadowBlur = 0;
}

function drawPlayer() {
  if (dead && deathFlash <= 0) return;

  const cx = playerX + PLAYER_SIZE / 2;
  const cy = playerY + PLAYER_SIZE / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotation * Math.PI) / 180);

  const s = PLAYER_SIZE / 2;

  // Glow
  ctx.shadowColor = COL.player;
  ctx.shadowBlur  = 20;

  // Outer cube
  ctx.fillStyle = COL.player;
  ctx.fillRect(-s, -s, PLAYER_SIZE, PLAYER_SIZE);

  // Inner design
  ctx.fillStyle = COL.playerInner;
  ctx.fillRect(-s + 8, -s + 8, PLAYER_SIZE - 16, PLAYER_SIZE - 16);

  // Corner dots
  ctx.fillStyle = '#fff';
  const d = s - 6;
  [[-d,-d],[d,-d],[-d,d],[d,d]].forEach(([px, py]) => {
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawParticles() {
  for (const p of particles) {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.shadowColor = p.color;
    ctx.shadowBlur  = 8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * alpha, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur  = 0;
}

function drawHUD() {
  // Progress
  const pct = Math.min(camX / (LEVEL_LENGTH - W), 1);
  document.getElementById('progress-fill').style.width = (pct * 100).toFixed(1) + '%';
  document.getElementById('progress-pct').textContent  = Math.floor(pct * 100) + '%';
  document.getElementById('attempt-count').textContent  = attempts;
}

function drawOverlay() {
  if (dead && deathFlash <= 0) {
    // Death screen
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff4444';
    ctx.shadowColor = '#ff4444';
    ctx.shadowBlur  = 24;
    ctx.font = 'bold 64px Arial';
    ctx.fillText('DEAD', W / 2, H / 2 - 20);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '20px Arial';
    ctx.fillText('SPACE / CLICK to retry', W / 2, H / 2 + 28);
    return;
  }

  if (won) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#00e5ff';
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur  = 28;
    ctx.font = 'bold 64px Arial';
    ctx.fillText('YOU WIN!', W / 2, H / 2 - 20);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '20px Arial';
    ctx.fillText(`Completed in ${attempts} attempt${attempts > 1 ? 's' : ''}`, W / 2, H / 2 + 28);
    ctx.fillText('SPACE / CLICK to play again', W / 2, H / 2 + 58);
    return;
  }

  // Death flash
  if (deathFlash > 0) {
    ctx.fillStyle = `rgba(255,50,50,${Math.min(deathFlash * 4, 0.6)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ============================================================
//  MAIN LOOP
// ============================================================
function loop(timestamp) {
  const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, 0.05) : 0;
  lastTime = timestamp;

  if (deathFlash > 0) deathFlash -= dt;

  update(dt);

  ctx.clearRect(0, 0, W, H);
  drawBackground();
  drawGround();
  drawObstacles();
  drawPlayer();
  drawParticles();
  drawOverlay();
  drawHUD();

  animFrame = requestAnimationFrame(loop);
}

// ============================================================
//  INPUT
// ============================================================
function doJump() {
  if (dead && deathFlash <= 0) {
    attempts++;
    reset();
    return;
  }
  if (won) {
    attempts = 1;
    reset();
    return;
  }
  if (onGround) {
    velY    = JUMP_VEL;
    onGround = false;
  }
}

document.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); doJump(); }
});

canvas.addEventListener('mousedown', e => { e.preventDefault(); doJump(); });
canvas.addEventListener('touchstart', e => { e.preventDefault(); doJump(); }, { passive: false });

// ============================================================
//  INIT
// ============================================================
reset();
animFrame = requestAnimationFrame(loop);
