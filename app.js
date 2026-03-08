// ============================================================
//  ROLLER COASTER BUILDER — app.js
//  Vanilla JS + HTML Canvas, no dependencies.
// ============================================================

// --- Canvas & context ---
const canvas  = document.getElementById('canvas');
const ctx     = canvas.getContext('2d');
const W       = canvas.width;   // 900
const H       = canvas.height;  // 520
const GROUND  = H - 70;         // y-coordinate of the ground surface

// --- Physics constants ---
const GRAVITY       = 420;   // px/s² (tuned for canvas scale)
const FRICTION      = 0.06;  // fractional speed loss per second
const INITIAL_SPEED = 40;    // small push so the cart gets going
const MIN_SPEED     = 0;

// --- Node hit-test radius ---
const NODE_R = 11;

// --- Cart dimensions ---
const CART_W = 44;
const CART_H = 22;

// ============================================================
//  STATE
// ============================================================
let mode        = 'build';  // 'build' | 'test'
let nodes       = [];       // [{x, y}, …] — user-placed control points
let trackPts    = [];       // Dense array of {x,y} sampled along the spline
let arcLens     = [];       // Cumulative arc-length for each trackPts[i]
let totalLen    = 0;

// Cart
let cartPos     = 0;        // Arc-length position of the cart
let cartSpeed   = 0;        // px/s
let rideOver    = false;

// Animation
let animFrame   = null;
let lastTime    = null;

// Drag
let dragIdx     = -1;
let dragging    = false;

// ============================================================
//  CATMULL-ROM SPLINE
//  Produces a smooth curve through all nodes.
// ============================================================

/**
 * Interpolate a single point on a Catmull-Rom segment.
 * p0, p3 are the outer control points; p1→p2 is the actual segment.
 * t ∈ [0, 1)
 */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * (
        2 * p1.x
      + (-p0.x + p2.x) * t
      + ( 2*p0.x - 5*p1.x + 4*p2.x - p3.x) * t2
      + (-p0.x + 3*p1.x - 3*p2.x + p3.x) * t3
    ),
    y: 0.5 * (
        2 * p1.y
      + (-p0.y + p2.y) * t
      + ( 2*p0.y - 5*p1.y + 4*p2.y - p3.y) * t2
      + (-p0.y + 3*p1.y - 3*p2.y + p3.y) * t3
    )
  };
}

/**
 * Walk all node segments and densely sample the spline.
 * Builds trackPts[] and arcLens[] used by the physics engine.
 */
function sampleTrack() {
  trackPts = [];
  arcLens  = [];
  totalLen = 0;

  if (nodes.length < 2) return;

  // Pad the node list with phantom endpoints so the spline
  // starts exactly at nodes[0] and ends exactly at nodes[last].
  const pts = [nodes[0], ...nodes, nodes[nodes.length - 1]];
  const STEPS = 60; // subdivisions per node-to-node segment

  for (let i = 0; i < pts.length - 3; i++) {
    for (let s = 0; s < STEPS; s++) {
      trackPts.push(catmullRom(pts[i], pts[i+1], pts[i+2], pts[i+3], s / STEPS));
    }
  }
  // Append the final node exactly
  trackPts.push({ x: nodes[nodes.length-1].x, y: nodes[nodes.length-1].y });

  // Build cumulative arc-length table
  arcLens.push(0);
  for (let i = 1; i < trackPts.length; i++) {
    const dx = trackPts[i].x - trackPts[i-1].x;
    const dy = trackPts[i].y - trackPts[i-1].y;
    arcLens.push(arcLens[i-1] + Math.sqrt(dx*dx + dy*dy));
  }
  totalLen = arcLens[arcLens.length - 1];
}

/**
 * Given an arc-length s, return the interpolated {x, y, angle}
 * on the track. Uses binary search for O(log n) lookup.
 */
function getPointAtArc(s) {
  if (!trackPts.length) return { x: 0, y: 0, angle: 0 };

  // Clamp to track bounds
  if (s <= 0)         return { ...trackPts[0], angle: angleAt(0) };
  if (s >= totalLen)  return { ...trackPts[trackPts.length-1], angle: angleAt(trackPts.length-2) };

  // Binary search for the surrounding segment
  let lo = 0, hi = arcLens.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (arcLens[mid] <= s) lo = mid; else hi = mid;
  }

  const frac = (s - arcLens[lo]) / (arcLens[hi] - arcLens[lo]);
  return {
    x:     trackPts[lo].x + frac * (trackPts[hi].x - trackPts[lo].x),
    y:     trackPts[lo].y + frac * (trackPts[hi].y - trackPts[lo].y),
    angle: angleAt(lo)
  };
}

/** Returns the track angle (radians) at sample index i. */
function angleAt(i) {
  const a = Math.max(0, i);
  const b = Math.min(trackPts.length - 1, i + 1);
  return Math.atan2(trackPts[b].y - trackPts[a].y, trackPts[b].x - trackPts[a].x);
}

// ============================================================
//  RENDERING
// ============================================================

/** Master render — called every frame and on every state change. */
function render() {
  ctx.clearRect(0, 0, W, H);
  drawBackground();
  if (nodes.length > 0) drawStartMarker();
  if (nodes.length > 0) drawEndMarker();
  drawTrack();
  drawNodes();
  drawCart();
}

// --- Background ---
function drawBackground() {
  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0,   '#4fc3f7');
  sky.addColorStop(0.6, '#b3e5fc');
  sky.addColorStop(1,   '#e1f5fe');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND);

  // Decorative clouds
  drawCloud( 80, 65, 55);
  drawCloud(260, 45, 70);
  drawCloud(500, 75, 50);
  drawCloud(710, 50, 65);
  drawCloud(860, 80, 40);

  // Sun
  ctx.beginPath();
  ctx.arc(W - 60, 55, 32, 0, Math.PI * 2);
  const sunGrad = ctx.createRadialGradient(W-60, 55, 5, W-60, 55, 32);
  sunGrad.addColorStop(0,   '#FFF176');
  sunGrad.addColorStop(0.6, '#FFD700');
  sunGrad.addColorStop(1,   '#FFA000');
  ctx.fillStyle = sunGrad;
  ctx.fill();

  // Ground — green hill silhouette
  ctx.beginPath();
  ctx.moveTo(0, GROUND + 10);
  ctx.bezierCurveTo(W * 0.15, GROUND - 18, W * 0.35, GROUND + 5, W * 0.5, GROUND - 8);
  ctx.bezierCurveTo(W * 0.65, GROUND - 20, W * 0.85, GROUND + 4, W, GROUND + 10);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  const groundGrad = ctx.createLinearGradient(0, GROUND, 0, H);
  groundGrad.addColorStop(0,   '#66BB6A');
  groundGrad.addColorStop(0.25,'#43A047');
  groundGrad.addColorStop(1,   '#2E7D32');
  ctx.fillStyle = groundGrad;
  ctx.fill();

  // Ground line
  ctx.strokeStyle = '#388E3C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, GROUND);
  ctx.lineTo(W, GROUND);
  ctx.stroke();
}

function drawCloud(cx, cy, r) {
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.arc(cx,       cy,       r * 0.50, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.42, cy - r * 0.10, r * 0.37, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.78, cy,       r * 0.43, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.38, cy + r * 0.22, r * 0.33, 0, Math.PI * 2);
  ctx.fill();
}

// --- Track ---
function drawTrack() {
  if (trackPts.length < 2) return;

  // Vertical support struts every ~30 samples
  ctx.strokeStyle = 'rgba(90, 55, 20, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  for (let i = 0; i < trackPts.length; i += 30) {
    const p = trackPts[i];
    if (p.y < GROUND - 4) {
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + 4);
      ctx.lineTo(p.x, GROUND);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);

  // Drop shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(trackPts[0].x + 3, trackPts[0].y + 4);
  for (let i = 1; i < trackPts.length; i++) {
    ctx.lineTo(trackPts[i].x + 3, trackPts[i].y + 4);
  }
  ctx.stroke();

  // Main track body (brown wooden beam)
  ctx.strokeStyle = '#8B4513';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(trackPts[0].x, trackPts[0].y);
  for (let i = 1; i < trackPts.length; i++) {
    ctx.lineTo(trackPts[i].x, trackPts[i].y);
  }
  ctx.stroke();

  // Top highlight stripe
  ctx.strokeStyle = '#CD853F';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(trackPts[0].x, trackPts[0].y - 3);
  for (let i = 1; i < trackPts.length; i++) {
    ctx.lineTo(trackPts[i].x, trackPts[i].y - 3);
  }
  ctx.stroke();

  // Cross-tie planks perpendicular to the track direction
  ctx.strokeStyle = '#5D3A1A';
  ctx.lineWidth = 4;
  for (let i = 4; i < trackPts.length; i += 18) {
    const p = trackPts[i];
    const j = Math.min(i + 1, trackPts.length - 1);
    const ang = Math.atan2(trackPts[j].y - trackPts[i-1].y, trackPts[j].x - trackPts[i-1].x);
    const px = Math.sin(ang) * 9;
    const py = -Math.cos(ang) * 9;
    ctx.beginPath();
    ctx.moveTo(p.x - px, p.y - py);
    ctx.lineTo(p.x + px, p.y + py);
    ctx.stroke();
  }
}

// --- Nodes (build mode only) ---
function drawNodes() {
  if (mode !== 'build') return;

  nodes.forEach((n, i) => {
    const isFirst = i === 0;
    const isLast  = i === nodes.length - 1;
    const color   = isFirst ? '#27ae60' : isLast ? '#e74c3c' : '#3498db';

    // Glow ring
    ctx.beginPath();
    ctx.arc(n.x, n.y, NODE_R + 5, 0, Math.PI * 2);
    ctx.fillStyle = color + '44';
    ctx.fill();

    // Node circle
    ctx.beginPath();
    ctx.arc(n.x, n.y, NODE_R, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Index label
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(i + 1, n.x, n.y);
  });
}

// --- Start / End markers ---
function drawStartMarker() {
  if (nodes.length === 0) return;
  const n = nodes[0];
  // Flag pole
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(n.x, n.y - 2);
  ctx.lineTo(n.x, n.y - 44);
  ctx.stroke();
  // Flag
  ctx.fillStyle = '#27ae60';
  ctx.beginPath();
  ctx.moveTo(n.x,      n.y - 44);
  ctx.lineTo(n.x + 22, n.y - 36);
  ctx.lineTo(n.x,      n.y - 28);
  ctx.closePath();
  ctx.fill();
  // "GO" label
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 8px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GO', n.x + 11, n.y - 36);
}

function drawEndMarker() {
  if (nodes.length < 2) return;
  const n = nodes[nodes.length - 1];
  // Checkered flag pole
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(n.x, n.y - 2);
  ctx.lineTo(n.x, n.y - 44);
  ctx.stroke();
  // Draw checkered pattern manually (4 squares)
  const fw = 22, fh = 16;
  const fx = n.x, fy = n.y - 44;
  [[0,0,1],[1,0,0],[0,1,0],[1,1,1]].forEach(([col, row, white]) => {
    ctx.fillStyle = white ? '#fff' : '#222';
    ctx.fillRect(fx + col * fw/2, fy + row * fh/2, fw/2, fh/2);
  });
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 1;
  ctx.strokeRect(fx, fy, fw, fh);
}

// --- Cart ---
function drawCart() {
  if (mode !== 'test') return;
  if (!trackPts.length) return;

  const pos = getPointAtArc(cartPos);
  const angle = pos.angle;

  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);

  // Cart body gradient
  const cw = CART_W, ch = CART_H;
  const grad = ctx.createLinearGradient(-cw/2, -ch, cw/2, 0);
  grad.addColorStop(0, '#FF7043');
  grad.addColorStop(1, '#BF360C');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-cw/2, -ch, cw, ch * 0.78, 6);
  ctx.fill();
  ctx.strokeStyle = '#7F2800';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Seat backrest stripe
  ctx.fillStyle = '#FFB300';
  ctx.fillRect(-cw/2 + 4, -ch + 2, cw - 8, 4);

  // Windows
  const winColor = '#80DEEA';
  ctx.fillStyle = winColor;
  ctx.strokeStyle = '#00838F';
  ctx.lineWidth = 1;
  [-14, 2].forEach(wx => {
    ctx.beginPath();
    ctx.roundRect(wx, -ch + 8, 12, 8, 2);
    ctx.fill();
    ctx.stroke();
  });

  // Wheels (two axle positions)
  [-(cw/2 - 9), (cw/2 - 9)].forEach(wx => {
    // Outer tyre
    ctx.beginPath();
    ctx.arc(wx, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1a1a';
    ctx.fill();
    // Inner hub
    ctx.beginPath();
    ctx.arc(wx, 0, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#9E9E9E';
    ctx.fill();
  });

  ctx.restore();
}

// ============================================================
//  PHYSICS UPDATE
// ============================================================

/**
 * Advance the simulation by dt seconds.
 * Gravity acts along the slope; friction damps speed.
 */
function updatePhysics(dt) {
  if (rideOver) return;

  const pos   = getPointAtArc(cartPos);
  const angle = pos.angle;

  // Gravitational component along the slope (positive = downhill to the right)
  // sin(angle) > 0 when going down, < 0 when going up
  const slopeAccel = GRAVITY * Math.sin(angle);

  // Update speed
  cartSpeed += slopeAccel * dt;
  cartSpeed *= (1 - FRICTION * dt);   // velocity-proportional friction
  if (cartSpeed < MIN_SPEED) cartSpeed = MIN_SPEED;

  // Advance position along the track arc
  cartPos += cartSpeed * dt;

  // Check for end of track
  if (cartPos >= totalLen) {
    cartPos   = totalLen;
    cartSpeed = 0;
    rideOver  = true;
    setStatus('Woohoo! Ride complete! Hit "Reset Ride" to go again.');
  }

  // Check for stall (no speed and stuck on upward slope)
  if (cartSpeed === 0 && !rideOver) {
    rideOver = true;
    setStatus('The cart ran out of momentum! Try a steeper starting hill.');
  }
}

// ============================================================
//  ANIMATION LOOP
// ============================================================

function loop(timestamp) {
  if (!lastTime) lastTime = timestamp;

  // Cap delta-time to avoid spiral-of-death on tab visibility change
  const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
  lastTime = timestamp;

  updatePhysics(dt);
  render();
  updateInfoBar();

  if (!rideOver) {
    animFrame = requestAnimationFrame(loop);
  } else {
    render(); // final frame
    updateInfoBar();
  }
}

function updateInfoBar() {
  document.getElementById('speedVal').textContent  = Math.round(cartSpeed);
  document.getElementById('nodeCount').textContent = nodes.length;
  document.getElementById('modeLabel').textContent = mode === 'build' ? 'Build' : 'Ride';
}

// ============================================================
//  MOUSE EVENTS
// ============================================================

/** Convert a mouse event to canvas-local coordinates. */
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/** Return the index of the node nearest to (x,y), or -1. */
function nearNode(x, y) {
  for (let i = 0; i < nodes.length; i++) {
    const dx = nodes[i].x - x, dy = nodes[i].y - y;
    if (Math.sqrt(dx*dx + dy*dy) <= NODE_R + 5) return i;
  }
  return -1;
}

canvas.addEventListener('mousedown', e => {
  if (mode !== 'build') return;
  const { x, y } = canvasPos(e);
  const idx = nearNode(x, y);
  if (idx !== -1) {
    // Begin dragging an existing node
    dragIdx  = idx;
    dragging = true;
  } else {
    // Place a new node
    nodes.push({ x, y });
    sampleTrack();
    render();
    updateInfoBar();
  }
});

canvas.addEventListener('mousemove', e => {
  if (mode !== 'build') return;
  const { x, y } = canvasPos(e);

  if (dragging && dragIdx !== -1) {
    nodes[dragIdx] = { x, y };
    sampleTrack();
    render();
    return;
  }

  // Update cursor: grab when hovering a node
  canvas.style.cursor = nearNode(x, y) !== -1 ? 'grab' : 'crosshair';
});

canvas.addEventListener('mouseup', () => {
  dragging = false;
  dragIdx  = -1;
});

canvas.addEventListener('mouseleave', () => {
  dragging = false;
  dragIdx  = -1;
});

// ============================================================
//  BUTTON HANDLERS
// ============================================================

function setStatus(msg) {
  document.getElementById('status').textContent = msg;
}

function stopAnimation() {
  if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
}

function setMode(m) {
  mode = m;
  document.getElementById('btnBuild').classList.toggle('active', m === 'build');
  document.getElementById('btnTest').classList.toggle('active',  m === 'test');
  updateInfoBar();
}

// Build Track — return to editing
document.getElementById('btnBuild').addEventListener('click', () => {
  stopAnimation();
  setMode('build');
  canvas.style.cursor = 'crosshair';
  setStatus('Click to place nodes. Drag nodes to reshape the track.');
  render();
});

// Test Ride — launch the cart
document.getElementById('btnTest').addEventListener('click', () => {
  if (nodes.length < 2) {
    setStatus('Place at least 2 nodes first!');
    return;
  }
  stopAnimation();
  sampleTrack();
  setMode('test');
  cartPos   = 0;
  cartSpeed = INITIAL_SPEED;
  rideOver  = false;
  lastTime  = null;
  canvas.style.cursor = 'default';
  setStatus('Hang on tight!');
  animFrame = requestAnimationFrame(loop);
});

// Reset Ride — go back to the start without changing the track
document.getElementById('btnReset').addEventListener('click', () => {
  stopAnimation();
  cartPos   = 0;
  cartSpeed = INITIAL_SPEED;
  rideOver  = false;
  lastTime  = null;
  setMode('build');
  setStatus('Track ready. Hit "Test Ride!" to launch again.');
  render();
  updateInfoBar();
});

// Clear Track — wipe everything
document.getElementById('btnClear').addEventListener('click', () => {
  stopAnimation();
  nodes     = [];
  trackPts  = [];
  arcLens   = [];
  totalLen  = 0;
  cartPos   = 0;
  cartSpeed = 0;
  rideOver  = false;
  setMode('build');
  canvas.style.cursor = 'crosshair';
  setStatus('Track cleared. Click the canvas to place new nodes. Start high!');
  render();
  updateInfoBar();
});

// ============================================================
//  INIT
// ============================================================
setStatus('Click the canvas to place track nodes. Start high up for speed!');
updateInfoBar();
render();
