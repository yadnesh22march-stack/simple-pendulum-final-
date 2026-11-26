import * as THREE from 'three';

/**
 * Live Scientific Graphs Manager
 * Generates real-time scrolling waveforms and linear regression plots
 * on an offscreen HTML5 canvas rendered directly to the laboratory wall screen
 * and interactive 3D monitors.
 */
export class GraphManager {
  constructor(physics, stopwatch, screenMesh = null) {
    this.physics = physics;
    this.stopwatch = stopwatch;
    this.screenMesh = screenMesh;

    // Canvas setup
    this.width = 1536;
    this.height = 768;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext('2d');

    // CanvasTexture for Three.js
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.colorSpace = THREE.SRGBColorSpace;

    // Apply texture to laboratory wall screen if available
    this.applyToScreenMesh();

    // Data buffers (rolling history)
    this.maxPoints = 250;
    this.timeHistory = [];
    this.angleHistory = [];     // degrees
    this.velocityHistory = [];  // rad/s

    // Scatter data for Length vs Period Squared (L vs T^2)
    // Array of { length: number, period: number, periodSq: number }
    this.scatterData = [
      // Pre-seed with sample benchmark points or empty
    ];

    // Regression results
    this.fittedSlope = 0;
    this.fittedIntercept = 0;
    this.derivedGravity = 0;
    this.gravityError = 0;

    // Throttled rendering for smooth VR performance
    this.updateInterval = 1 / 30; // 30 Hz canvas update rate
    this.timeSinceLastRender = 0;

    // Active tab / display mode
    this.activeMode = 'ALL'; // 'ALL', 'WAVEFORMS', 'REGRESSION'
  }

  /**
   * Bind canvas texture to the educational display screen mesh on the wall
   */
  applyToScreenMesh() {
    if (this.screenMesh && this.screenMesh.material) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.texture,
        side: THREE.DoubleSide
      });
      this.screenMesh.material = mat;
      console.log('✅ GraphManager: Canvas texture bound to educational wall display screen');
    }
  }

  /**
   * Add a recorded experiment data point to the Length vs Period² graph
   */
  recordExperimentPoint(length, period) {
    const periodSq = period * period;
    this.scatterData.push({ length, period, periodSq });
    this.calculateRegression();
  }

  /**
   * Clear recorded experiment points
   */
  clearExperimentPoints() {
    this.scatterData = [];
    this.fittedSlope = 0;
    this.fittedIntercept = 0;
    this.derivedGravity = 0;
    this.gravityError = 0;
  }

  /**
   * Calculate linear regression for T^2 = (4 * π^2 / g) * L + c
   * and derive gravitational acceleration: g = 4 * π^2 / slope
   */
  calculateRegression() {
    const n = this.scatterData.length;
    if (n < 2) {
      this.fittedSlope = 0;
      this.derivedGravity = 0;
      this.gravityError = 0;
      return;
    }

    let sumX = 0;  // length
    let sumY = 0;  // periodSq
    let sumXY = 0;
    let sumX2 = 0;

    for (let i = 0; i < n; i++) {
      const x = this.scatterData[i].length;
      const y = this.scatterData[i].periodSq;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
    }

    const denominator = (n * sumX2 - sumX * sumX);
    if (Math.abs(denominator) > 1e-6) {
      this.fittedSlope = (n * sumXY - sumX * sumY) / denominator;
      this.fittedIntercept = (sumY - this.fittedSlope * sumX) / n;

      if (this.fittedSlope > 0.05) {
        this.derivedGravity = (4.0 * Math.PI * Math.PI) / this.fittedSlope;
        const actualG = this.physics ? this.physics.gravity : 9.81;
        this.gravityError = Math.abs((this.derivedGravity - actualG) / actualG) * 100.0;
      }
    }
  }

  /**
   * Update graph data and render canvas at controlled framerate
   */
  update(deltaSeconds) {
    this.timeSinceLastRender += deltaSeconds;

    // Append current physics sample
    if (this.physics && (this.physics.isRunning || this.physics.isDragging)) {
      const t = this.physics.time;
      const deg = this.physics.theta * 180 / Math.PI;
      const omega = this.physics.omega;

      this.timeHistory.push(t);
      this.angleHistory.push(deg);
      this.velocityHistory.push(omega);

      if (this.timeHistory.length > this.maxPoints) {
        this.timeHistory.shift();
        this.angleHistory.shift();
        this.velocityHistory.shift();
      }
    }

    // Render canvas texture only at 30Hz to preserve VR headset GPU
    if (this.timeSinceLastRender >= this.updateInterval) {
      this.timeSinceLastRender = 0;
      this.renderCanvas();
      this.texture.needsUpdate = true;
    }
  }

  /**
   * Draw complete dashboard to canvas
   */
  renderCanvas() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    // 1. Background
    ctx.fillStyle = '#172B3A'; // Deep Navy
    ctx.fillRect(0, 0, w, h);

    // Top Header Banner
    ctx.fillStyle = '#111F2B';
    ctx.fillRect(0, 0, w, 70);

    ctx.font = 'bold 26px "Outfit", "Segoe UI", sans-serif';
    ctx.fillStyle = '#F5F9FC';
    ctx.fillText('SIMPLE PENDULUM – REAL-TIME EXPERIMENTAL TELEMETRY & ANALYSIS', 30, 44);

    // Live indicators on header
    ctx.font = '16px "Segoe UI", sans-serif';
    ctx.fillStyle = '#00D9FF';
    const statusText = this.physics.isDragging ? 'DRAGGING' : (this.physics.isRunning ? (this.physics.isPaused ? 'PAUSED' : 'LIVE RECORDING') : 'READY');
    ctx.fillText(`STATUS: ${statusText}  |  L = ${this.physics.length.toFixed(2)}m  |  g = ${this.physics.gravity.toFixed(2)}m/s²  |  m = ${this.physics.mass.toFixed(2)}kg`, w - 600, 44);

    // Layout: 3 panels
    // Left top: Graph 1 (Displacement vs Time) [x: 20, y: 85, w: 730, h: 320]
    // Left bottom: Graph 2 (Angular Velocity vs Time) [x: 20, y: 420, w: 730, h: 320]
    // Right: Graph 3 (Length vs Period Squared & Derived Gravity) [x: 775, y: 85, w: 740, h: 655]

    this.drawGraph1(ctx, 25, 85, 725, 315);
    this.drawGraph2(ctx, 25, 420, 725, 320);
    this.drawGraph3(ctx, 775, 85, 735, 655);
  }

  /**
   * Graph 1: Angular Displacement vs Time
   */
  drawGraph1(ctx, x, y, gw, gh) {
    // Panel container
    ctx.fillStyle = '#263746'; // Charcoal
    this.roundRect(ctx, x, y, gw, gh, 8, true);

    // Title
    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.fillStyle = '#00D9FF';
    ctx.fillText('GRAPH 1: Angular Displacement vs Time (θ vs t)', x + 15, y + 28);

    // Graph viewport inside panel
    const vx = x + 65;
    const vy = y + 45;
    const vw = gw - 85;
    const vh = gh - 75;

    ctx.fillStyle = '#0E1B26';
    ctx.fillRect(vx, vy, vw, vh);

    // Gridlines & Labels
    const maxAngle = 60; // +/- 60 deg
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;

    // Horizontal gridlines: +45, 0, -45
    [-45, -30, 0, 30, 45].forEach(val => {
      const py = vy + vh / 2 - (val / maxAngle) * (vh / 2);
      ctx.beginPath();
      ctx.moveTo(vx, py);
      ctx.lineTo(vx + vw, py);
      ctx.stroke();

      ctx.font = '12px "Segoe UI", sans-serif';
      ctx.fillStyle = val === 0 ? '#7DEBFF' : '#94A3B8';
      ctx.textAlign = 'right';
      ctx.fillText(`${val}°`, vx - 8, py + 4);
    });

    // Zero-axis center line
    const zeroY = vy + vh / 2;
    ctx.strokeStyle = 'rgba(125, 235, 255, 0.3)';
    ctx.beginPath();
    ctx.moveTo(vx, zeroY);
    ctx.lineTo(vx + vw, zeroY);
    ctx.stroke();

    // Plot waveform
    if (this.angleHistory.length > 1) {
      ctx.strokeStyle = '#00D9FF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();

      for (let i = 0; i < this.angleHistory.length; i++) {
        const px = vx + (i / (this.maxPoints - 1)) * vw;
        const py = zeroY - (this.angleHistory[i] / maxAngle) * (vh / 2);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Current point highlight
      const lastX = vx + ((this.angleHistory.length - 1) / (this.maxPoints - 1)) * vw;
      const lastY = zeroY - (this.angleHistory[this.angleHistory.length - 1] / maxAngle) * (vh / 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
      ctx.fill();

      // Current numeric readout
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      ctx.fillStyle = '#7DEBFF';
      ctx.fillText(`θ = ${this.angleHistory[this.angleHistory.length - 1].toFixed(1)}°`, vx + 15, vy + 25);
    }
    ctx.textAlign = 'left';
  }

  /**
   * Graph 2: Angular Velocity vs Time
   */
  drawGraph2(ctx, x, y, gw, gh) {
    ctx.fillStyle = '#263746';
    this.roundRect(ctx, x, y, gw, gh, 8, true);

    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.fillStyle = '#FBBF24'; // Amber
    ctx.fillText('GRAPH 2: Angular Velocity vs Time (ω vs t)', x + 15, y + 28);

    const vx = x + 65;
    const vy = y + 45;
    const vw = gw - 85;
    const vh = gh - 75;

    ctx.fillStyle = '#0E1B26';
    ctx.fillRect(vx, vy, vw, vh);

    const maxOmega = 6.0; // +/- 6 rad/s
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;

    [-4, -2, 0, 2, 4].forEach(val => {
      const py = vy + vh / 2 - (val / maxOmega) * (vh / 2);
      ctx.beginPath();
      ctx.moveTo(vx, py);
      ctx.lineTo(vx + vw, py);
      ctx.stroke();

      ctx.font = '12px "Segoe UI", sans-serif';
      ctx.fillStyle = val === 0 ? '#FBBF24' : '#94A3B8';
      ctx.textAlign = 'right';
      ctx.fillText(`${val}`, vx - 8, py + 4);
    });

    const zeroY = vy + vh / 2;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.3)';
    ctx.beginPath();
    ctx.moveTo(vx, zeroY);
    ctx.lineTo(vx + vw, zeroY);
    ctx.stroke();

    if (this.velocityHistory.length > 1) {
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();

      for (let i = 0; i < this.velocityHistory.length; i++) {
        const px = vx + (i / (this.maxPoints - 1)) * vw;
        const py = zeroY - (this.velocityHistory[i] / maxOmega) * (vh / 2);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Readout
      ctx.textAlign = 'left';
      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      ctx.fillStyle = '#FDE68A';
      ctx.fillText(`ω = ${this.velocityHistory[this.velocityHistory.length - 1].toFixed(2)} rad/s`, vx + 15, vy + 25);
    }
    ctx.textAlign = 'left';
  }

  /**
   * Graph 3: Length vs Period Squared (L vs T^2) & Derived Gravity Calculation
   */
  drawGraph3(ctx, x, y, gw, gh) {
    ctx.fillStyle = '#263746';
    this.roundRect(ctx, x, y, gw, gh, 8, true);

    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.fillStyle = '#22C55E'; // Emerald
    ctx.fillText('GRAPH 3: Length vs Period Squared (L vs T²) & g Derivation', x + 15, y + 28);

    // Analysis badge at top
    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('Theoretical Relation: T² = (4π² / g) · L  =>  g = 4π² / slope', x + 15, y + 54);

    const vx = x + 75;
    const vy = y + 80;
    const vw = gw - 105;
    const vh = gh - 220; // Room for physics result cards below

    ctx.fillStyle = '#0E1B26';
    ctx.fillRect(vx, vy, vw, vh);

    // Coordinate ranges: Length [0 to 2.2 m], T^2 [0 to 9.0 s^2]
    const maxL = 2.2;
    const maxT2 = 9.0;

    // Gridlines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;

    // Y gridlines (T^2)
    [0, 2, 4, 6, 8].forEach(val => {
      const py = vy + vh - (val / maxT2) * vh;
      ctx.beginPath();
      ctx.moveTo(vx, py);
      ctx.lineTo(vx + vw, py);
      ctx.stroke();

      ctx.font = '12px "Segoe UI", sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'right';
      ctx.fillText(`${val} s²`, vx - 8, py + 4);
    });

    // X gridlines (L)
    [0.5, 1.0, 1.5, 2.0].forEach(val => {
      const px = vx + (val / maxL) * vw;
      ctx.beginPath();
      ctx.moveTo(px, vy);
      ctx.lineTo(px, vy + vh);
      ctx.stroke();

      ctx.font = '12px "Segoe UI", sans-serif';
      ctx.fillStyle = '#94A3B8';
      ctx.textAlign = 'center';
      ctx.fillText(`${val} m`, px, vy + vh + 18);
    });

    // Fitted regression line
    if (this.scatterData.length >= 2 && this.fittedSlope > 0) {
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = 3;
      ctx.beginPath();

      const yStart = this.fittedIntercept;
      const yEnd = this.fittedSlope * maxL + this.fittedIntercept;

      const px0 = vx;
      const py0 = vy + vh - (Math.max(0, yStart) / maxT2) * vh;
      const px1 = vx + vw;
      const py1 = vy + vh - (Math.min(maxT2, yEnd) / maxT2) * vh;

      ctx.moveTo(px0, py0);
      ctx.lineTo(px1, py1);
      ctx.stroke();
    }

    // Scatter data points
    this.scatterData.forEach((pt, idx) => {
      const px = vx + (pt.length / maxL) * vw;
      const py = vy + vh - (pt.periodSq / maxT2) * vh;

      ctx.fillStyle = '#00D9FF';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Label
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(`P${idx + 1}`, px, py - 10);
    });

    // Bottom telemetry card: Derived Gravity & Accuracy
    const cardY = y + gh - 120;
    ctx.fillStyle = '#172B3A';
    this.roundRect(ctx, x + 20, cardY, gw - 40, 105, 8, true);

    ctx.textAlign = 'left';
    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = '#7DEBFF';
    ctx.fillText('EXPERIMENTAL GRAVITATIONAL ACCELERATION ESTIMATION', x + 35, cardY + 28);

    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillStyle = '#E2E8F0';

    if (this.scatterData.length >= 2 && this.derivedGravity > 0) {
      ctx.fillText(`Fitted Slope (4π²/g): ${this.fittedSlope.toFixed(3)} s²/m`, x + 35, cardY + 58);
      ctx.fillText(`Calculated g: ${this.derivedGravity.toFixed(2)} m/s²`, x + 35, cardY + 84);

      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      const actualG = this.physics ? this.physics.gravity : 9.81;
      ctx.fillStyle = this.gravityError < 3.0 ? '#22C55E' : '#FBBF24';
      ctx.fillText(`Theoretical g: ${actualG.toFixed(2)} m/s²  |  Error: ${this.gravityError.toFixed(2)}%`, x + 330, cardY + 84);
    } else {
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(`Record at least 2 trials at different pendulum lengths (e.g. 0.5m, 1.0m, 1.5m)`, x + 35, cardY + 58);
      ctx.fillText(`Current recorded points: ${this.scatterData.length} / 3 minimum recommended`, x + 35, cardY + 84);
    }
  }

  roundRect(ctx, x, y, width, height, radius, fill) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    if (fill) ctx.fill();
  }
}
