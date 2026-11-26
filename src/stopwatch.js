/**
 * Digital Laboratory Stopwatch and Oscillation Counter
 * Accurately tracks completed cycles using consistent-direction zero crossings
 * with linear sub-step interpolation.
 */

export class Stopwatch {
  constructor(physics) {
    this.physics = physics;

    // Measurement metrics
    this.oscillationCount = 0;
    this.elapsedTime = 0.0;
    this.timeFor10Oscillations = 0.0;
    this.experimentalPeriod = 0.0;
    this.theoreticalPeriod = 0.0;
    this.percentageError = 0.0;

    // Zero-crossing tracking
    this.isTimingActive = false;
    this.firstCrossingDetected = false;
    this.crossingTimeHistory = []; // Exact interpolated times of full-cycle crossings
    this.periodHistory = [];       // Individual cycle periods

    // Target oscillation count for automatic bench trial
    this.targetOscillations = 10;
    this.hasCompletedTarget = false;

    // Event callbacks
    this.onOscillationCallbacks = [];
    this.onTargetReachedCallbacks = [];
  }

  onOscillation(cb) {
    this.onOscillationCallbacks.push(cb);
  }

  onTargetReached(cb) {
    this.onTargetReachedCallbacks.push(cb);
  }

  /**
   * Reset stopwatch
   */
  reset() {
    this.oscillationCount = 0;
    this.elapsedTime = 0.0;
    this.timeFor10Oscillations = 0.0;
    this.experimentalPeriod = 0.0;
    this.theoreticalPeriod = this.physics ? this.physics.getTheoreticalPeriod() : 0.0;
    this.percentageError = 0.0;

    this.isTimingActive = false;
    this.firstCrossingDetected = false;
    this.crossingTimeHistory = [];
    this.periodHistory = [];
    this.hasCompletedTarget = false;
  }

  /**
   * Start stopwatch measurement
   */
  start() {
    this.reset();
    this.isTimingActive = true;
    this.theoreticalPeriod = this.physics.getTheoreticalPeriod();
  }

  /**
   * Stop measurement
   */
  stop() {
    this.isTimingActive = false;
  }

  /**
   * Step callback invoked by physics integrator at each sub-step
   */
  onPhysicsStep(prevTheta, currTheta, prevOmega, currOmega, prevTime, currTime, dt) {
    if (!this.isTimingActive) return;

    this.elapsedTime = currTime;

    // Detect zero-crossing in consistent direction (positive-going crossing: θ passes through 0 from negative to positive)
    // with positive angular velocity (ω > 0)
    const isPositiveCrossing = (prevTheta <= 0 && currTheta > 0) && (currOmega > 0);

    if (isPositiveCrossing) {
      // Linear interpolation to find the exact fractional crossing time
      // θ(t) = prevTheta + (currTheta - prevTheta) * ((t - prevTime) / dt) = 0
      const fraction = (currTheta !== prevTheta) ? (-prevTheta / (currTheta - prevTheta)) : 0.5;
      const exactCrossingTime = prevTime + fraction * dt;

      if (!this.firstCrossingDetected) {
        // First crossing establishes time baseline
        this.firstCrossingDetected = true;
        this.crossingTimeHistory.push(exactCrossingTime);
      } else {
        const lastCrossing = this.crossingTimeHistory[this.crossingTimeHistory.length - 1];
        const cyclePeriod = exactCrossingTime - lastCrossing;

        // Sanity check to avoid duplicate micro-crossings near zero
        if (cyclePeriod > 0.15) {
          this.crossingTimeHistory.push(exactCrossingTime);
          this.periodHistory.push(cyclePeriod);
          this.oscillationCount++;

          // Compute experimental period from total time between first and latest crossing
          const totalOscillationTime = exactCrossingTime - this.crossingTimeHistory[0];
          this.experimentalPeriod = totalOscillationTime / this.oscillationCount;

          // Recompute current theoretical period
          this.theoreticalPeriod = this.physics.getTheoreticalPeriod();

          // Percentage error
          if (this.theoreticalPeriod > 0) {
            this.percentageError = Math.abs((this.experimentalPeriod - this.theoreticalPeriod) / this.theoreticalPeriod) * 100.0;
          }

          // Check if reached target (e.g. 10 oscillations)
          if (this.oscillationCount === this.targetOscillations) {
            this.timeFor10Oscillations = totalOscillationTime;
            this.hasCompletedTarget = true;
            for (let i = 0; i < this.onTargetReachedCallbacks.length; i++) {
              this.onTargetReachedCallbacks[i](this);
            }
          }

          // Trigger oscillation listeners
          for (let i = 0; i < this.onOscillationCallbacks.length; i++) {
            this.onOscillationCallbacks[i](this.oscillationCount, cyclePeriod, this);
          }
        }
      }
    }
  }

  /**
   * Get formatted display metrics
   */
  getTelemetry() {
    return {
      elapsedTime: this.elapsedTime.toFixed(2),
      oscillationCount: this.oscillationCount,
      timeFor10Oscillations: this.timeFor10Oscillations > 0 ? this.timeFor10Oscillations.toFixed(2) : '--',
      experimentalPeriod: this.experimentalPeriod > 0 ? this.experimentalPeriod.toFixed(3) : '--',
      theoreticalPeriod: (this.theoreticalPeriod || (this.physics ? this.physics.getTheoreticalPeriod() : 0)).toFixed(3),
      percentageError: this.experimentalPeriod > 0 ? this.percentageError.toFixed(2) : '--',
      length: this.physics ? this.physics.length.toFixed(2) : '1.00',
      gravity: this.physics ? this.physics.gravity.toFixed(2) : '9.81',
      mass: this.physics ? this.physics.mass.toFixed(2) : '0.50',
      damping: this.physics ? this.physics.damping.toFixed(3) : '0.000',
      thetaDeg: this.physics ? (this.physics.theta * 180 / Math.PI).toFixed(1) : '0.0',
      omega: this.physics ? this.physics.omega.toFixed(2) : '0.00',
      energyTotal: this.physics ? this.physics.getTotalEnergy().toFixed(3) : '0.000'
    };
  }
}
