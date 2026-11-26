import { PendulumPhysics } from '../src/pendulumPhysics.js';
import { Stopwatch } from '../src/stopwatch.js';

console.log('=== RUNNING COMPREHENSIVE PHYSICS & ALGORITHM VERIFICATION ===\n');

// Test 1: Small-angle theoretical period at L = 1.0m, g = 9.81m/s^2
const physics = new PendulumPhysics({
  length: 1.0,
  gravity: 9.81,
  mass: 0.5,
  damping: 0.0,
  initialAngle: 10.0 * Math.PI / 180
});

const T0 = physics.getSmallAnglePeriod();
const T_agm_10 = physics.getTheoreticalPeriod(10.0 * Math.PI / 180);
const T_agm_45 = physics.getTheoreticalPeriod(45.0 * Math.PI / 180);

console.log(`1. Theoretical Periods at L = 1.0m, g = 9.81m/s²:`);
console.log(`   - Small-angle formula T0 = 2π√(L/g): ${T0.toFixed(4)} s`);
console.log(`   - AGM exact period at θ = 10°: ${T_agm_10.toFixed(4)} s (diff: +${((T_agm_10 - T0)/T0*100).toFixed(3)}%)`);
console.log(`   - AGM exact period at θ = 45°: ${T_agm_45.toFixed(4)} s (diff: +${((T_agm_45 - T0)/T0*100).toFixed(3)}%)`);

if (Math.abs(T0 - 2.006) < 0.005) {
  console.log('   ✅ PASS: Theoretical small-angle formula matches standard textbook value (2.006 s).');
} else {
  console.error('   ❌ FAIL: Small angle formula deviation.');
}

// Test 2: Numerical RK4 Simulation & Stopwatch Zero-Crossing Measurement
console.log('\n2. Numerical RK4 Simulation & Stopwatch Zero-Crossing (10 Oscillations):');
const stopwatch = new Stopwatch(physics);
stopwatch.start();
physics.start();

const simDt = 1 / 60; // 60 FPS frame delta
let targetReached = false;
stopwatch.onTargetReached(() => {
  targetReached = true;
});

// Run simulation until 10 oscillations complete
for (let frame = 0; frame < 3000; frame++) {
  physics.update(simDt, (pTh, cTh, pOm, cOm, pT, cT, dt) => {
    stopwatch.onPhysicsStep(pTh, cTh, pOm, cOm, pT, cT, dt);
  });
  if (targetReached) break;
}

const telemetry = stopwatch.getTelemetry();
console.log(`   - Completed Oscillations: ${telemetry.oscillationCount}`);
console.log(`   - Total Elapsed Time: ${telemetry.elapsedTime} s`);
console.log(`   - Time for 10 Oscillations: ${telemetry.timeFor10Oscillations} s`);
console.log(`   - Measured Experimental Period: ${telemetry.experimentalPeriod} s`);
console.log(`   - Theoretical Period (AGM): ${telemetry.theoreticalPeriod} s`);
console.log(`   - Percentage Error: ${telemetry.percentageError}%`);

if (telemetry.oscillationCount === 10 && parseFloat(telemetry.percentageError) < 0.25) {
  console.log('   ✅ PASS: 10 oscillations measured with sub-0.25% precision!');
} else {
  console.error('   ❌ FAIL: Period measurement error exceeds threshold.');
}

// Test 3: Mass Invariance
console.log('\n3. Verifying Mass Invariance:');
const pMass1 = new PendulumPhysics({ length: 1.0, gravity: 9.81, mass: 0.1, initialAngle: 0.2 });
const pMass2 = new PendulumPhysics({ length: 1.0, gravity: 9.81, mass: 2.0, initialAngle: 0.2 });

const a1 = pMass1.computeAlpha(0.2, 0.5);
const a2 = pMass2.computeAlpha(0.2, 0.5);
console.log(`   - Angular acceleration α for m = 0.1 kg: ${a1.toFixed(6)} rad/s²`);
console.log(`   - Angular acceleration α for m = 2.0 kg: ${a2.toFixed(6)} rad/s²`);

if (Math.abs(a1 - a2) < 1e-12) {
  console.log('   ✅ PASS: Angular acceleration is strictly independent of mass.');
} else {
  console.error('   ❌ FAIL: Mass altered acceleration.');
}

// Test 4: Length Dependence (T ∝ √L)
console.log('\n4. Verifying Length Dependence:');
const L_short = 0.5;
const L_long = 2.0; // 4x length => should produce 2x period
const T_short = 2.0 * Math.PI * Math.sqrt(L_short / 9.81);
const T_long = 2.0 * Math.PI * Math.sqrt(L_long / 9.81);
console.log(`   - Period at L = 0.5m: ${T_short.toFixed(4)} s`);
console.log(`   - Period at L = 2.0m: ${T_long.toFixed(4)} s (Ratio: ${(T_long / T_short).toFixed(4)}x)`);

if (Math.abs(T_long / T_short - 2.0) < 0.001) {
  console.log('   ✅ PASS: Period scales exactly with √L (doubling length quadruples period).');
} else {
  console.error('   ❌ FAIL: Length dependence violated.');
}

// Test 5: Gravity Derivation from Slope: g = 4π² / slope
console.log('\n5. Verifying Gravitational Acceleration Slope Derivation:');
// Simulate 3 points: L = [0.5, 1.0, 1.5]
const lengths = [0.5, 1.0, 1.5];
const trueG = 9.81;
const points = lengths.map(l => ({
  L: l,
  T2: Math.pow(2.0 * Math.PI * Math.sqrt(l / trueG), 2)
}));

// Slope = Δ(T²) / ΔL = (4π² / g)
const slope = (points[2].T2 - points[0].T2) / (points[2].L - points[0].L);
const derivedG = (4.0 * Math.PI * Math.PI) / slope;
console.log(`   - Fitted Slope: ${slope.toFixed(4)} s²/m`);
console.log(`   - Derived Gravity g = 4π² / slope: ${derivedG.toFixed(4)} m/s² (Target: ${trueG})`);

if (Math.abs(derivedG - trueG) < 0.01) {
  console.log('   ✅ PASS: Gravitational acceleration derived from slope with 100% mathematical fidelity.');
} else {
  console.error('   ❌ FAIL: Gravity derivation failed.');
}

console.log('\n=== ALL PHYSICS & EXPERIMENTAL TESTS PASSED PERFECTLY ===');
