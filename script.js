// ===== BIOLOGY PORTFOLIO — LIVING MICROSCOPY BACKGROUND =====

document.addEventListener('DOMContentLoaded', () => {
  initLivingMicroscope();
  initNavigation();
  initScrollReveal();
  initProjectFilter();
});

// ===== LIVING FLUORESCENCE MICROSCOPY BACKGROUND =====
// Simulates looking through a fluorescence microscope: drifting cells at
// multiple depths, visible nuclei, mitochondria, ER traces, vesicle trafficking,
// and occasional cell division events.
function initLivingMicroscope() {
  const canvas = document.getElementById('mol-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W, H;

  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  // ---- Biological color palette (fluorescence staining) ----
  const COLORS = {
    gfp:       { r: 74,  g: 222, b: 128 },  // GFP — green fluorescent protein
    dapi:      { r: 100, g: 150, b: 255 },  // DAPI — nuclear stain (blue)
    mcherry:   { r: 235, g: 100, b: 160 },  // mCherry — red fluorescent
    cyan:      { r: 60,  g: 210, b: 200 },  // CFP — cyan fluorescent
    alexa:     { r: 255, g: 180, b: 60  },  // Alexa Fluor — amber
  };

  // ---- Utility ----
  function rgba(c, a) { return `rgba(${c.r},${c.g},${c.b},${a})`; }
  function rand(min, max) { return Math.random() * (max - min) + min; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // ---- Mouse tracking ----
  const mouse = { x: -999, y: -999, active: false };
  const trail = []; // cursor trail points
  const TRAIL_MAX = 18;
  const REPEL_RADIUS = 120;
  const REPEL_FORCE = 1.8;

  window.addEventListener('mousemove', e => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
    trail.push({ x: e.clientX, y: e.clientY, age: 0 });
    if (trail.length > TRAIL_MAX) trail.shift();
  });
  window.addEventListener('mouseleave', () => { mouse.active = false; });

  // ============================================================
  //  LAYER 1: Drifting Cells (large, blurred — out-of-focus)
  // ============================================================
  class BackgroundCell {
    constructor() {
      this.reset(true);
    }
    reset(initial) {
      this.x = initial ? rand(0, W) : rand(-100, W + 100);
      this.y = initial ? rand(0, H) : rand(-100, H + 100);
      this.size = rand(60, 140);
      this.vx = rand(-0.12, 0.12);
      this.vy = rand(-0.08, 0.08);
      this.alpha = rand(0.015, 0.04);
      this.color = [COLORS.gfp, COLORS.dapi, COLORS.cyan][Math.floor(rand(0, 3))];
      // Organic blob shape — multiple radius offsets
      this.blobPoints = 8;
      this.radii = [];
      for (let i = 0; i < this.blobPoints; i++) {
        this.radii.push(rand(0.75, 1.2));
      }
      this.rotation = rand(0, Math.PI * 2);
      this.rotSpeed = rand(-0.001, 0.001);
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.rotation += this.rotSpeed;
      if (this.x < -200 || this.x > W + 200 || this.y < -200 || this.y > H + 200) {
        this.reset(false);
      }
    }
    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);

      // Outer membrane glow
      ctx.beginPath();
      for (let i = 0; i <= this.blobPoints; i++) {
        const idx = i % this.blobPoints;
        const angle = (idx / this.blobPoints) * Math.PI * 2;
        const r = this.size * this.radii[idx];
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else {
          const prevIdx = (idx - 1 + this.blobPoints) % this.blobPoints;
          const prevAngle = (prevIdx / this.blobPoints) * Math.PI * 2;
          const prevR = this.size * this.radii[prevIdx];
          const cpAngle = (prevAngle + angle) / 2;
          const cpR = (prevR + r) / 2 * 1.1;
          ctx.quadraticCurveTo(
            Math.cos(cpAngle) * cpR, Math.sin(cpAngle) * cpR,
            px, py
          );
        }
      }
      ctx.closePath();

      // Soft fill
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, this.size);
      gradient.addColorStop(0, rgba(this.color, this.alpha * 1.5));
      gradient.addColorStop(0.6, rgba(this.color, this.alpha * 0.8));
      gradient.addColorStop(1, rgba(this.color, 0));
      ctx.fillStyle = gradient;
      ctx.fill();

      // Membrane outline
      ctx.strokeStyle = rgba(this.color, this.alpha * 2.5);
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    }
  }

  // ============================================================
  //  LAYER 2: Mid-focus Cells (with visible nuclei & organelles)
  // ============================================================
  class FocusedCell {
    constructor() {
      this.reset(true);
    }
    reset(initial) {
      this.x = initial ? rand(0, W) : rand(-80, W + 80);
      this.y = initial ? rand(0, H) : rand(-80, H + 80);
      this.size = rand(30, 55);
      this.vx = rand(-0.18, 0.18);
      this.vy = rand(-0.12, 0.12);
      this.alpha = rand(0.04, 0.09);
      this.membraneColor = [COLORS.gfp, COLORS.cyan][Math.floor(rand(0, 2))];
      this.nucleusColor = COLORS.dapi;
      this.nucleusSize = rand(0.3, 0.45);
      this.nucleusOffset = { x: rand(-0.1, 0.1), y: rand(-0.1, 0.1) };
      // Mitochondria inside cell
      this.mitos = [];
      const mitoCount = Math.floor(rand(2, 5));
      for (let i = 0; i < mitoCount; i++) {
        this.mitos.push({
          angle: rand(0, Math.PI * 2),
          dist: rand(0.35, 0.7),
          len: rand(6, 14),
          rot: rand(0, Math.PI * 2),
          color: COLORS.mcherry,
          phase: rand(0, Math.PI * 2),
        });
      }
      this.blobPoints = 7;
      this.radii = [];
      for (let i = 0; i < this.blobPoints; i++) {
        this.radii.push(rand(0.85, 1.12));
      }
      this.rotation = rand(0, Math.PI * 2);
      this.rotSpeed = rand(-0.002, 0.002);
      this.time = rand(0, 100);
    }
    update() {
      // Repel from cursor
      if (mouse.active) {
        const dx = this.x - mouse.x;
        const dy = this.y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < REPEL_RADIUS * 1.5 && dist > 0) {
          const force = (1 - dist / (REPEL_RADIUS * 1.5)) * REPEL_FORCE * 0.5;
          this.vx += (dx / dist) * force * 0.08;
          this.vy += (dy / dist) * force * 0.08;
        }
      }
      this.vx *= 0.99;
      this.vy *= 0.99;
      this.x += this.vx;
      this.y += this.vy;
      this.rotation += this.rotSpeed;
      this.time += 0.01;
      if (this.x < -150 || this.x > W + 150 || this.y < -150 || this.y > H + 150) {
        this.reset(false);
      }
    }
    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);

      // Cell membrane (organic blob)
      ctx.beginPath();
      for (let i = 0; i <= this.blobPoints; i++) {
        const idx = i % this.blobPoints;
        const angle = (idx / this.blobPoints) * Math.PI * 2;
        const wobble = Math.sin(this.time * 2 + idx) * 0.03;
        const r = this.size * (this.radii[idx] + wobble);
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else {
          const prevIdx = (idx - 1 + this.blobPoints) % this.blobPoints;
          const prevAngle = (prevIdx / this.blobPoints) * Math.PI * 2;
          const prevWobble = Math.sin(this.time * 2 + prevIdx) * 0.03;
          const prevR = this.size * (this.radii[prevIdx] + prevWobble);
          const cpAngle = (prevAngle + angle) / 2;
          const cpR = (prevR + r) / 2 * 1.08;
          ctx.quadraticCurveTo(
            Math.cos(cpAngle) * cpR, Math.sin(cpAngle) * cpR,
            px, py
          );
        }
      }
      ctx.closePath();

      // Cytoplasm fill
      const cytoGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, this.size);
      cytoGrad.addColorStop(0, rgba(this.membraneColor, this.alpha * 0.6));
      cytoGrad.addColorStop(1, rgba(this.membraneColor, this.alpha * 0.15));
      ctx.fillStyle = cytoGrad;
      ctx.fill();

      // Membrane stroke
      ctx.strokeStyle = rgba(this.membraneColor, this.alpha * 3);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Nucleus — DAPI stain
      const nx = this.nucleusOffset.x * this.size;
      const ny = this.nucleusOffset.y * this.size;
      const nr = this.size * this.nucleusSize;
      const nucGrad = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
      nucGrad.addColorStop(0, rgba(this.nucleusColor, this.alpha * 2.5));
      nucGrad.addColorStop(0.7, rgba(this.nucleusColor, this.alpha * 1.2));
      nucGrad.addColorStop(1, rgba(this.nucleusColor, 0));
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fillStyle = nucGrad;
      ctx.fill();

      // Nucleolus
      ctx.beginPath();
      ctx.arc(nx + 2, ny - 1, nr * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = rgba(this.nucleusColor, this.alpha * 3);
      ctx.fill();

      // Mitochondria — mCherry (small elongated shapes)
      this.mitos.forEach(m => {
        const mx = Math.cos(m.angle + this.time * 0.3) * this.size * m.dist;
        const my = Math.sin(m.angle + this.time * 0.3) * this.size * m.dist;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(m.rot + this.time * 0.5);
        ctx.beginPath();
        ctx.ellipse(0, 0, m.len / 2, m.len / 5, 0, 0, Math.PI * 2);
        ctx.fillStyle = rgba(m.color, this.alpha * 2);
        ctx.fill();
        // Inner membrane (cristae hint)
        ctx.strokeStyle = rgba(m.color, this.alpha * 3);
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(-m.len * 0.2, 0);
        ctx.lineTo(m.len * 0.2, 0);
        ctx.stroke();
        ctx.restore();
      });

      ctx.restore();
    }
  }

  // ============================================================
  //  LAYER 3: Vesicles & Small Particles (foreground)
  // ============================================================
  class Vesicle {
    constructor() {
      this.reset(true);
    }
    reset(initial) {
      this.x = initial ? rand(0, W) : rand(-20, W + 20);
      this.y = initial ? rand(0, H) : rand(-20, H + 20);
      this.size = rand(1.5, 4);
      this.vx = rand(-0.3, 0.3);
      this.vy = rand(-0.3, 0.3);
      this.alpha = rand(0.08, 0.25);
      const palette = [COLORS.gfp, COLORS.dapi, COLORS.mcherry, COLORS.cyan, COLORS.alexa];
      this.color = palette[Math.floor(rand(0, palette.length))];
      this.pulsePhase = rand(0, Math.PI * 2);
      this.pulseSpeed = rand(0.01, 0.03);
    }
    update() {
      // Repel from cursor
      if (mouse.active) {
        const dx = this.x - mouse.x;
        const dy = this.y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < REPEL_RADIUS && dist > 0) {
          const force = (1 - dist / REPEL_RADIUS) * REPEL_FORCE;
          this.vx += (dx / dist) * force * 0.15;
          this.vy += (dy / dist) * force * 0.15;
        }
      }
      // Dampen velocity
      this.vx *= 0.98;
      this.vy *= 0.98;
      this.x += this.vx;
      this.y += this.vy;
      this.pulsePhase += this.pulseSpeed;
      if (this.x < -30 || this.x > W + 30 || this.y < -30 || this.y > H + 30) {
        this.reset(false);
      }
    }
    draw(ctx) {
      const pulse = 1 + Math.sin(this.pulsePhase) * 0.2;
      const r = this.size * pulse;
      // Glow halo
      const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r * 3);
      g.addColorStop(0, rgba(this.color, this.alpha * 0.5));
      g.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.arc(this.x, this.y, r * 3, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();

      // Core
      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      ctx.fillStyle = rgba(this.color, this.alpha);
      ctx.fill();
    }
  }

  // ============================================================
  //  LAYER 4: ER Network Traces (endoplasmic reticulum)
  // ============================================================
  class ERTrace {
    constructor() {
      this.reset();
    }
    reset() {
      // Generate a flowing path with control points
      const startX = rand(0, W);
      const startY = rand(0, H);
      this.points = [{ x: startX, y: startY }];
      const segments = Math.floor(rand(4, 8));
      for (let i = 0; i < segments; i++) {
        this.points.push({
          x: this.points[i].x + rand(-120, 120),
          y: this.points[i].y + rand(-80, 80),
        });
      }
      this.alpha = rand(0.015, 0.04);
      this.color = [COLORS.gfp, COLORS.cyan][Math.floor(rand(0, 2))];
      this.phase = rand(0, Math.PI * 2);
      this.speed = rand(0.003, 0.008);
      this.drift = { x: rand(-0.05, 0.05), y: rand(-0.03, 0.03) };
    }
    update() {
      this.phase += this.speed;
      this.points.forEach(p => {
        p.x += this.drift.x;
        p.y += this.drift.y;
      });
      // Reset if drifted too far
      if (this.points[0].x < -300 || this.points[0].x > W + 300) this.reset();
    }
    draw(ctx) {
      if (this.points.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(this.points[0].x, this.points[0].y);
      for (let i = 1; i < this.points.length - 1; i++) {
        const xc = (this.points[i].x + this.points[i + 1].x) / 2;
        const yc = (this.points[i].y + this.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(this.points[i].x, this.points[i].y, xc, yc);
      }
      const wave = Math.sin(this.phase) * 0.3 + 0.7;
      ctx.strokeStyle = rgba(this.color, this.alpha * wave);
      ctx.lineWidth = rand(0.5, 1.5);
      ctx.stroke();
    }
  }

  // ============================================================
  //  LAYER 5: Single-Stranded mRNA Fragments
  //  One backbone with nucleotide bases (A, U, G, C) branching out
  // ============================================================
  const BASE_COLORS = {
    A: { r: 74,  g: 222, b: 128 },  // Adenine — green
    U: { r: 235, g: 100, b: 160 },  // Uracil — magenta (RNA, not T)
    G: { r: 255, g: 180, b: 60  },  // Guanine — amber
    C: { r: 100, g: 150, b: 255 },  // Cytosine — blue
  };
  const BASES = ['A', 'U', 'G', 'C'];

  class RNAStrand {
    constructor() {
      this.reset(true);
    }
    reset(initial) {
      this.x = initial ? rand(0, W) : rand(-50, W + 50);
      this.y = initial ? rand(0, H) : rand(-50, H + 50);
      this.vx = rand(-0.12, 0.12);
      this.vy = rand(-0.15, 0.15);
      this.nucleotides = Math.floor(rand(6, 14));
      this.spacing = rand(5, 8);
      this.alpha = rand(0.06, 0.15);
      this.rotation = rand(0, Math.PI * 2);
      this.rotSpeed = rand(-0.004, 0.004);
      this.phase = rand(0, Math.PI * 2);
      this.phaseSpeed = rand(0.02, 0.04);
      // Assign random bases
      this.sequence = [];
      for (let i = 0; i < this.nucleotides; i++) {
        this.sequence.push(BASES[Math.floor(rand(0, 4))]);
      }
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.rotation += this.rotSpeed;
      this.phase += this.phaseSpeed;
      if (this.x < -100 || this.x > W + 100 || this.y < -100 || this.y > H + 100) {
        this.reset(false);
      }
    }
    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);

      const totalLen = this.nucleotides * this.spacing;

      // Draw single-strand backbone (wavy curve)
      ctx.beginPath();
      for (let i = 0; i < this.nucleotides; i++) {
        const py = -totalLen / 2 + i * this.spacing;
        const wave = Math.sin(this.phase + i * 0.6) * 5;
        if (i === 0) ctx.moveTo(wave, py);
        else ctx.lineTo(wave, py);
      }
      ctx.strokeStyle = rgba(COLORS.alexa, this.alpha * 0.8);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Draw nucleotide bases branching to the right
      for (let i = 0; i < this.nucleotides; i++) {
        const py = -totalLen / 2 + i * this.spacing;
        const wave = Math.sin(this.phase + i * 0.6) * 5;
        const base = this.sequence[i];
        const bColor = BASE_COLORS[base];
        const baseLen = 6 + Math.sin(this.phase + i) * 1.5;

        // Base stem
        ctx.beginPath();
        ctx.moveTo(wave, py);
        ctx.lineTo(wave + baseLen, py);
        ctx.strokeStyle = rgba(bColor, this.alpha * 0.7);
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Base head (circle)
        ctx.beginPath();
        ctx.arc(wave + baseLen + 2, py, 2, 0, Math.PI * 2);
        ctx.fillStyle = rgba(bColor, this.alpha * 1.2);
        ctx.fill();

        // Tiny base glow
        const glow = ctx.createRadialGradient(wave + baseLen + 2, py, 0, wave + baseLen + 2, py, 5);
        glow.addColorStop(0, rgba(bColor, this.alpha * 0.4));
        glow.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(wave + baseLen + 2, py, 5, 0, Math.PI * 2);
        ctx.fillStyle = glow;
        ctx.fill();

        // Backbone node
        ctx.beginPath();
        ctx.arc(wave, py, 1.2, 0, Math.PI * 2);
        ctx.fillStyle = rgba(COLORS.alexa, this.alpha);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // ============================================================
  //  LAYER 6: Cell Division (Mitosis) Events
  //  Cells periodically pinch, elongate, and split into two
  // ============================================================
  class DividingCell {
    constructor() {
      this.reset();
    }
    reset() {
      this.x = rand(W * 0.1, W * 0.9);
      this.y = rand(H * 0.1, H * 0.9);
      this.size = rand(25, 45);
      this.color = [COLORS.gfp, COLORS.cyan][Math.floor(rand(0, 2))];
      this.nucleusColor = COLORS.dapi;
      this.alpha = rand(0.06, 0.12);
      // Division animation
      this.progress = 0;          // 0 → 1 full cycle
      this.speed = rand(0.004, 0.008);  // Fast division
      this.stage = 'growing';     // growing → pinching → splitting → fading
      this.splitDist = 0;
      this.fadeAlpha = 1;
    }
    update() {
      this.progress += this.speed;

      if (this.progress < 0.3) {
        // Growing / preparing
        this.stage = 'growing';
      } else if (this.progress < 0.6) {
        // Pinching — cell elongates and pinches in middle
        this.stage = 'pinching';
      } else if (this.progress < 0.85) {
        // Splitting — two cells separate
        this.stage = 'splitting';
        this.splitDist = (this.progress - 0.6) / 0.25 * this.size * 1.2;
      } else {
        // Fading out
        this.stage = 'fading';
        this.fadeAlpha = 1 - (this.progress - 0.85) / 0.15;
      }

      if (this.progress >= 1) {
        this.reset();
      }
    }
    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      const a = this.alpha * (this.stage === 'fading' ? this.fadeAlpha : 1);

      if (this.stage === 'growing') {
        // Single cell growing slightly
        const scale = 0.8 + this.progress / 0.3 * 0.4;
        const r = this.size * scale;
        this._drawCell(ctx, 0, 0, r, a);
      } else if (this.stage === 'pinching') {
        // Cell elongates horizontally, pinches in middle
        const pinchProgress = (this.progress - 0.3) / 0.3;
        const elongation = 1 + pinchProgress * 0.5;
        const pinch = 1 - pinchProgress * 0.55;

        ctx.scale(elongation, 1);

        // Draw figure-8 shape using two overlapping circles
        const offset = this.size * 0.3 * pinchProgress;
        this._drawCell(ctx, -offset, 0, this.size * pinch * 1.1, a);
        this._drawCell(ctx, offset, 0, this.size * pinch * 1.1, a);

        // Pinch line (cleavage furrow)
        ctx.beginPath();
        const furrowH = this.size * (1 - pinchProgress * 0.7);
        ctx.moveTo(0, -furrowH);
        ctx.lineTo(0, furrowH);
        ctx.strokeStyle = rgba(this.color, a * 2);
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (this.stage === 'splitting' || this.stage === 'fading') {
        // Two daughter cells moving apart
        const d = this.splitDist || this.size * 1.2;
        const childSize = this.size * 0.75;
        this._drawCell(ctx, -d, 0, childSize, a);
        this._drawCell(ctx, d, 0, childSize, a);

        // Division flash at split point
        if (this.stage === 'splitting' && this.splitDist < this.size * 0.4) {
          const flashA = a * 3 * (1 - this.splitDist / (this.size * 0.4));
          const flash = ctx.createRadialGradient(0, 0, 0, 0, 0, this.size * 0.5);
          flash.addColorStop(0, rgba(this.color, flashA));
          flash.addColorStop(1, 'transparent');
          ctx.beginPath();
          ctx.arc(0, 0, this.size * 0.5, 0, Math.PI * 2);
          ctx.fillStyle = flash;
          ctx.fill();
        }
      }

      ctx.restore();
    }
    _drawCell(ctx, ox, oy, r, a) {
      // Simple cell with nucleus
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
      grad.addColorStop(0, rgba(this.color, a * 0.7));
      grad.addColorStop(0.7, rgba(this.color, a * 0.25));
      grad.addColorStop(1, rgba(this.color, 0));
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Membrane
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(this.color, a * 2.5);
      ctx.lineWidth = 1;
      ctx.stroke();

      // Nucleus
      const nr = r * 0.35;
      ctx.beginPath();
      ctx.arc(ox, oy, nr, 0, Math.PI * 2);
      const ng = ctx.createRadialGradient(ox, oy, 0, ox, oy, nr);
      ng.addColorStop(0, rgba(this.nucleusColor, a * 2));
      ng.addColorStop(1, rgba(this.nucleusColor, 0));
      ctx.fillStyle = ng;
      ctx.fill();
    }
  }

  // ============================================================
  //  Initialize all layers
  // ============================================================
  const scaleFactor = Math.min(W * H / (1920 * 1080), 1.5);

  const bgCells = Array.from({ length: Math.floor(6 * scaleFactor) }, () => new BackgroundCell());
  const focusedCells = Array.from({ length: Math.floor(8 * scaleFactor) }, () => new FocusedCell());
  const vesicles = Array.from({ length: Math.floor(40 * scaleFactor) }, () => new Vesicle());
  const erTraces = Array.from({ length: Math.floor(5 * scaleFactor) }, () => new ERTrace());
  const rnaStrands = Array.from({ length: Math.floor(8 * scaleFactor) }, () => new RNAStrand());
  const dividingCells = Array.from({ length: Math.floor(3 * scaleFactor) }, () => {
    const c = new DividingCell();
    c.progress = rand(0, 1); // stagger start times
    return c;
  });

  // ============================================================
  //  Animation Loop
  // ============================================================
  function drawCursorReticle(ctx) {
    if (!mouse.active) return;

    // Fluorescent trail
    trail.forEach((p, i) => {
      p.age++;
      const life = 1 - p.age / 30;
      if (life <= 0) return;
      const r = 3 * life;
      const trailColor = i % 2 === 0 ? COLORS.gfp : COLORS.cyan;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
      g.addColorStop(0, rgba(trailColor, 0.15 * life));
      g.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 3, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
    });
    // Remove dead trail points
    while (trail.length > 0 && trail[0].age > 30) trail.shift();

    const mx = mouse.x, my = mouse.y;

    // Outer reticle ring (microscope crosshair)
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(COLORS.gfp, 0.2);
    ctx.lineWidth = 1;
    ctx.stroke();

    // Inner glow
    const glow = ctx.createRadialGradient(mx, my, 0, mx, my, 35);
    glow.addColorStop(0, rgba(COLORS.gfp, 0.08));
    glow.addColorStop(0.5, rgba(COLORS.cyan, 0.03));
    glow.addColorStop(1, 'transparent');
    ctx.beginPath();
    ctx.arc(mx, my, 35, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();

    // Crosshair lines
    ctx.strokeStyle = rgba(COLORS.gfp, 0.15);
    ctx.lineWidth = 0.8;
    const gap = 8, arm = 16;
    // Top
    ctx.beginPath(); ctx.moveTo(mx, my - gap); ctx.lineTo(mx, my - gap - arm); ctx.stroke();
    // Bottom
    ctx.beginPath(); ctx.moveTo(mx, my + gap); ctx.lineTo(mx, my + gap + arm); ctx.stroke();
    // Left
    ctx.beginPath(); ctx.moveTo(mx - gap, my); ctx.lineTo(mx - gap - arm, my); ctx.stroke();
    // Right
    ctx.beginPath(); ctx.moveTo(mx + gap, my); ctx.lineTo(mx + gap + arm, my); ctx.stroke();

    // Center dot
    ctx.beginPath();
    ctx.arc(mx, my, 2, 0, Math.PI * 2);
    ctx.fillStyle = rgba(COLORS.gfp, 0.35);
    ctx.fill();
  }

  function animate() {
    ctx.clearRect(0, 0, W, H);

    // Layer 1: Background cells (large, blurred)
    bgCells.forEach(c => { c.update(); c.draw(ctx); });

    // Layer 2: ER network traces
    erTraces.forEach(t => { t.update(); t.draw(ctx); });

    // Layer 3: Focused cells with organelles
    focusedCells.forEach(c => { c.update(); c.draw(ctx); });

    // Layer 4: Cell division events
    dividingCells.forEach(d => { d.update(); d.draw(ctx); });

    // Layer 5: Single-stranded mRNA
    rnaStrands.forEach(r => { r.update(); r.draw(ctx); });

    // Layer 6: Vesicles (foreground particles)
    vesicles.forEach(v => { v.update(); v.draw(ctx); });

    // Layer 7: Interactive cursor reticle
    drawCursorReticle(ctx);

    requestAnimationFrame(animate);
  }

  animate();
}

// ===== NAVIGATION =====
function initNavigation() {
  const nav = document.getElementById('nav');
  const toggle = document.getElementById('nav-toggle');
  const menu = document.getElementById('nav-menu');

  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 60);
  });

  toggle.addEventListener('click', () => {
    toggle.classList.toggle('active');
    menu.classList.toggle('open');
  });

  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      toggle.classList.remove('active');
      menu.classList.remove('open');
    });
  });

  document.addEventListener('click', e => {
    if (!nav.contains(e.target)) {
      toggle.classList.remove('active');
      menu.classList.remove('open');
    }
  });
}

// ===== SCROLL REVEAL =====
function initScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}

// ===== PROJECT FILTER =====
function initProjectFilter() {
  const buttons = document.querySelectorAll('.filter-btn');
  const projects = document.querySelectorAll('.project');

  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.dataset.filter;

      projects.forEach(card => {
        const cats = card.dataset.category || '';
        const show = filter === 'all' || cats.includes(filter);

        if (show) {
          card.style.display = '';
          card.style.opacity = '0';
          card.style.transform = 'translateY(16px)';
          requestAnimationFrame(() => {
            card.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
            card.style.opacity = '1';
            card.style.transform = 'none';
          });
        } else {
          card.style.opacity = '0';
          card.style.transform = 'translateY(16px)';
          setTimeout(() => { card.style.display = 'none'; }, 350);
        }
      });
    });
  });

  // ===== MAGNETIC 3D TILT ON INTERACTIVE ELEMENTS =====
  const tiltTargets = document.querySelectorAll(
    '.project, .skill-group, .timeline-card, .metric, .contact-card'
  );

  tiltTargets.forEach(el => {
    el.style.transition = 'transform 0.15s ease, box-shadow 0.15s ease';
    el.style.willChange = 'transform';

    el.addEventListener('mousemove', e => {
      const rect = el.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const cx = rect.width / 2;
      const cy = rect.height / 2;

      const rotateX = ((y - cy) / cy) * -6;
      const rotateY = ((x - cx) / cx) * 6;

      el.style.transform = `perspective(600px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.02)`;
      el.style.boxShadow = `${rotateY * -1}px ${rotateX}px 20px rgba(74, 222, 128, 0.08)`;
    });

    el.addEventListener('mouseleave', () => {
      el.style.transform = 'perspective(600px) rotateX(0) rotateY(0) scale(1)';
      el.style.boxShadow = '';
    });
  });

  // ===== GLOW FOLLOW ON SECTIONS =====
  document.querySelectorAll('.section').forEach(section => {
    const glow = document.createElement('div');
    glow.classList.add('mouse-glow');
    section.style.position = 'relative';
    section.style.overflow = 'hidden';
    section.appendChild(glow);

    section.addEventListener('mousemove', e => {
      const rect = section.getBoundingClientRect();
      glow.style.left = (e.clientX - rect.left) + 'px';
      glow.style.top = (e.clientY - rect.top) + 'px';
      glow.style.opacity = '1';
    });
    section.addEventListener('mouseleave', () => {
      glow.style.opacity = '0';
    });
  });
}
