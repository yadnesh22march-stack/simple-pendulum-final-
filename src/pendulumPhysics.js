/**
 * Simple Pendulum Physics Engine
 * High-precision RK4 numerical integrator with sub-stepping,
 * large-angle period calculation via Arithmetic-Geometric Mean (AGM),
 * and energy tracking.
 */

export class PendulumPhysics {
  constructor(options = {}) {
    // Physical parameters
    this.length = options.length !== undefined ? options.length : 1.0;     // meters (pivot to bob center)
    this.gravity = options.gravity !== undefined ? options.gravity : 9.81;  // m/s^2
    this.mass = options.mass !== undefined ? options.mass : 0.5;          // kg
    this.damping = options.damping !== undefined ? options.damping : 0.0;   // angular damping coeff (s^-1)

    // Initial / configuration states
    this.initialAngle = options.initialAngle !== undefined ? options.initialAngle : (15 * Math.PI / 180); // radians
    this.initialOmega = 0.0;

    // Dynamic state
    this.theta = this.initialAngle; // angular displacement in radians
    this.omega = 0.0;               // angular velocity in rad/s
    this.alpha = 0.0;               // angular acceleration in rad/s^2
    this.time = 0.0;                // elapsed simulation time (s)

    // Execution state
    this.isRunning = false;
    this.isPaused = false;
    this.isDragging = false;
    this.speedMultiplier = 1.0;

    // Fixed-step simulation sub-stepping
    this.fixedDt = 1 / 240; // 240 Hz physics simulation frequency for rock-solid stability
    this.timeAccumulator = 0;

    // Listeners for state changes
    this.onStateChangeCallbacks = [];
  }

  /**
   * Register a state change listener
   */
  onStateChange(cb) {
    this.onStateChangeCallbacks.push(cb);
  }

  notifyStateChange() {
    for (let i = 0; i < this.onStateChangeCallbacks.length; i++) {
      this.onStateChangeCallbacks[i](this);
    }
  }

  /**
   * Reset simulation to configured release angle and zero velocity
   */
  reset() {
    this.theta = this.initialAngle;
    this.omega = 0.0;
    this.alpha = this.computeAlpha(this.theta, this.omega);
    this.time = 0.0;
    this.isRunning = false;
    this.isPaused = false;
    this.isDragging = false;
    this.timeAccumulator = 0;
    this.notifyStateChange();
  }

  /**
   * Start or resume swinging
   */
  start() {
    if (this.isDragging) return;
    this.isRunning = true;
    this.isPaused = false;
    this.notifyStateChange();
  }

  /**
   * Pause simulation
   */
  pause() {
    if (!this.isRunning) return;
    this.isPaused = true;
    this.notifyStateChange();
  }

  /**
   * Resume paused simulation
   */
  resume() {
    if (!this.isRunning) return;
    this.isPaused = false;
    this.notifyStateChange();
  }

  /**
   * Toggle pause/resume
   */
  togglePause() {
    if (this.isPaused) {
      this.resume();
    } else {
      this.pause();
    }
  }

  /**
   * Set release angle in radians or degrees
   */
  setInitialAngle(angleRad) {
    // Clamp to ±80 degrees for realistic lab safety
    const maxAngle = 80 * Math.PI / 180;
    this.initialAngle = Math.max(-maxAngle, Math.min(maxAngle, angleRad));
    if (!this.isRunning || this.isDragging) {
      this.theta = this.initialAngle;
      this.omega = 0.0;
      this.alpha = this.computeAlpha(this.theta, this.omega);
      this.notifyStateChange();
    }
  }

  get theta0() {
    return this.initialAngle;
  }

  set theta0(angleRad) {
    this.setInitialAngle(angleRad);
  }

  setReleaseAngleDeg(deg) {
    this.setInitialAngle(deg * Math.PI / 180);
  }

  /**
   * Set pendulum length (0.3m to 2.0m)
   */
  setLength(len) {
    this.length = Math.max(0.3, Math.min(2.0, len));
    this.notifyStateChange();
  }

  /**
   * Set gravitational acceleration
   */
  setGravity(g) {
    this.gravity = Math.max(1.0, Math.min(30.0, g));
    this.notifyStateChange();
  }

  /**
   * Set bob mass
   */
  setMass(m) {
    this.mass = Math.max(0.05, Math.min(5.0, m));
    this.notifyStateChange();
  }

  /**
   * Set damping coefficient (0 for ideal)
   */
  setDamping(d) {
    this.damping = Math.max(0.0, Math.min(1.0, d));
    this.notifyStateChange();
  }

  /**
   * Set simulation speed multiplier (e.g. 0.25x to 2x)
   */
  setSpeedMultiplier(speed) {
    this.speedMultiplier = Math.max(0.1, Math.min(4.0, speed));
  }

  /**
   * Begin interactive drag (pauses physics updates)
   */
  beginDrag() {
    this.isDragging = true;
    this.omega = 0.0;
    this.alpha = 0.0;
  }

  /**
   * Update angle during interactive drag
   */
  updateDrag(angleRad) {
    const maxAngle = 80 * Math.PI / 180;
    this.theta = Math.max(-maxAngle, Math.min(maxAngle, angleRad));
    this.initialAngle = this.theta;
    this.omega = 0.0;
    this.alpha = this.computeAlpha(this.theta, this.omega);
  }

  /**
   * Release bob from drag and commence oscillation
   */
  releaseDrag() {
    this.isDragging = false;
    this.omega = 0.0;
    this.isRunning = true;
    this.isPaused = false;
    this.notifyStateChange();
  }

  /**
   * Calculate angular acceleration α = -(g / L) * sin(θ) - damping * ω
   */
  computeAlpha(theta, omega) {
    return -(this.gravity / this.length) * Math.sin(theta) - this.damping * omega;
  }

  /**
   * Advance simulation by dt seconds using 4th Order Runge-Kutta (RK4)
   * with fixed-step sub-stepping.
   *
   * @param {number} deltaSeconds - Real frame time delta from renderer
   * @param {function} onStepCallback - Optional callback invoked at each fixed step (used by stopwatch)
   */
  update(deltaSeconds, onStepCallback = null) {
    if (!this.isRunning || this.isPaused || this.isDragging) {
      return;
    }

    // Clamp deltaSeconds to prevent spiral of death on tab switch or lag
    const effectiveDelta = Math.min(0.1, deltaSeconds) * this.speedMultiplier;
    this.timeAccumulator += effectiveDelta;

    const dt = this.fixedDt;
    while (this.timeAccumulator >= dt) {
      const prevTheta = this.theta;
      const prevOmega = this.omega;
      const prevTime = this.time;

      this.stepRK4(dt);
      this.time += dt;
      this.timeAccumulator -= dt;

      if (onStepCallback) {
        onStepCallback(prevTheta, this.theta, prevOmega, this.omega, prevTime, this.time, dt);
      }
    }
  }

  /**
   * Single RK4 step for system:
   * dθ/dt = ω
   * dω/dt = f(θ, ω) = -(g/L)sin(θ) - damping * ω
   */
  stepRK4(dt) {
    const th0 = this.theta;
    const w0 = this.omega;

    // k1
    const k1_th = w0;
    const k1_w = this.computeAlpha(th0, w0);

    // k2
    const th_k2 = th0 + 0.5 * dt * k1_th;
    const w_k2 = w0 + 0.5 * dt * k1_w;
    const k2_th = w_k2;
    const k2_w = this.computeAlpha(th_k2, w_k2);

    // k3
    const th_k3 = th0 + 0.5 * dt * k2_th;
    const w_k3 = w0 + 0.5 * dt * k2_w;
    const k3_th = w_k3;
    const k3_w = this.computeAlpha(th_k3, w_k3);

    // k4
    const th_k4 = th0 + dt * k3_th;
    const w_k4 = w0 + dt * k3_w;
    const k4_th = w_k4;
    const k4_w = this.computeAlpha(th_k4, w_k4);

    // Update state
    this.theta += (dt / 6.0) * (k1_th + 2.0 * k2_th + 2.0 * k3_th + k4_th);
    this.omega += (dt / 6.0) * (k1_w + 2.0 * k2_w + 2.0 * k3_w + k4_w);
    this.alpha = this.computeAlpha(this.theta, this.omega);
  }

  /**
   * Small-angle theoretical period: T0 = 2 * π * sqrt(L / g)
   */
  getSmallAnglePeriod() {
    if (this.gravity <= 0 || this.length <= 0) return 0;
    return 2.0 * Math.PI * Math.sqrt(this.length / this.gravity);
  }

  /**
   * Exact theoretical period for arbitrary release angle θ0 using
   * the complete elliptic integral of the first kind K(k) via
   * the Arithmetic-Geometric Mean (AGM) algorithm:
   * T = 4 * sqrt(L / g) * K(sin(θ0 / 2))
   */
  getTheoreticalPeriod(angleRad = null) {
    const theta0 = Math.abs(angleRad !== null ? angleRad : this.initialAngle);
    const T0 = this.getSmallAnglePeriod();
    if (theta0 < 1e-4) return T0;

    const k = Math.sin(theta0 / 2.0);
    const K_k = this.ellipticK(k);
    return (4.0 * Math.sqrt(this.length / this.gravity)) * K_k;
  }

  /**
   * Compute complete elliptic integral K(k) via Arithmetic-Geometric Mean (AGM)
   * Highly accurate (10+ digits within 4 iterations).
   */
  ellipticK(k) {
    if (k >= 1.0) return Infinity;
    let a = 1.0;
    let b = Math.sqrt(1.0 - k * k);
    let c = k;

    for (let iter = 0; iter < 10; iter++) {
      const aNext = 0.5 * (a + b);
      const bNext = Math.sqrt(a * b);
      c = 0.5 * (a - b);
      a = aNext;
      b = bNext;
      if (Math.abs(c) < 1e-12) break;
    }
    return Math.PI / (2.0 * a);
  }

  /**
   * Energy calculations
   */
  getKineticEnergy() {
    const v = this.length * this.omega; // linear velocity v = L * ω
    return 0.5 * this.mass * v * v;
  }

  getPotentialEnergy() {
    // Relative to lowest equilibrium point h = L * (1 - cos(θ))
    const h = this.length * (1.0 - Math.cos(this.theta));
    return this.mass * this.gravity * h;
  }

  getTotalEnergy() {
    return this.getKineticEnergy() + this.getPotentialEnergy();
  }

  getEnergy() {
    const kinetic = this.getKineticEnergy();
    const potential = this.getPotentialEnergy();
    return {
      kinetic,
      potential,
      total: kinetic + potential
    };
  }

  getKinematics() {
    const L = this.length;
    const speed = L * Math.abs(this.omega);
    const centripetalAccel = L > 0 ? (speed * speed) / L : 0;
    const tangentialAccel = -this.gravity * Math.sin(this.theta);
    return {
      speed,
      centripetalAccel,
      tangentialAccel
    };
  }

  getForces() {
    const L = this.length;
    const g = this.gravity;
    const m = this.mass;
    const theta = this.theta;
    const omega = this.omega;
    const tension = m * (g * Math.cos(theta) + L * omega * omega);
    const restoring = -m * g * Math.sin(theta);
    return {
      tension: Math.max(0, tension),
      restoring
    };
  }
}
