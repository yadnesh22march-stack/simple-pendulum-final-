/**
 * Experiment Manager, Guided Learning Stages & Gamification
 * Manages guided stages 1 through 6, experiment notebook records,
 * multi-question interactive quiz bank, achievement badges, and certificate generation.
 */

export class ExperimentManager {
  constructor(physics, stopwatch, graphManager, voice) {
    this.physics = physics;
    this.stopwatch = stopwatch;
    this.graphManager = graphManager;
    this.voice = voice;

    // Current guided stage (1 to 6)
    this.currentStage = 1;
    this.maxStages = 6;
    this.stageProgress = [0, 0, 0, 0, 0, 0];

    // Experiment Notebook Records
    this.notebookRecords = [];

    // Comprehensive 8-Question Physics Quiz Bank
    this.quizQuestions = [
      {
        id: 'q1',
        title: 'Question 1: Period vs Length Relationship',
        question: 'How does quadrupling the pendulum length (from 0.5m to 2.0m) affect its oscillation period T?',
        options: [
          'T is quadrupled (4×)',
          'T is doubled (2×)',
          'T increases by 16×',
          'T remains unchanged'
        ],
        correctIndex: 1,
        explanation: 'Because T = 2π√(L/g), period scales with the square root of length: √(4L) = 2√L. Doubling length quadruples period.'
      },
      {
        id: 'q2',
        title: 'Question 2: Invariance of Bob Mass',
        question: 'If you replace a 0.50 kg brass bob with a 2.00 kg lead bob while keeping length constant, the ideal period will:',
        options: [
          'Increase proportionally with mass',
          'Remain exactly the same',
          'Decrease because inertia resists acceleration',
          'Vary with the release angle only'
        ],
        correctIndex: 1,
        explanation: 'In α = -(g/L)sin(θ), inertial mass cancels gravitational mass completely. Mass has zero effect on the ideal period.'
      },
      {
        id: 'q3',
        title: 'Question 3: Planetary Gravity Comparison',
        question: 'On the Moon (g ≈ 1.62 m/s²), how does the pendulum period compare to Earth (g ≈ 9.81 m/s²)?',
        options: [
          'It is approximately 2.46× longer',
          'It is approximately 2.46× shorter',
          'It oscillates at identical speed',
          'It cannot oscillate due to absence of atmosphere'
        ],
        correctIndex: 0,
        explanation: 'Because g is in the denominator (T ∝ 1/√g), √(9.81 / 1.62) ≈ 2.46. The Moon pendulum swings 2.46 times slower!'
      },
      {
        id: 'q4',
        title: 'Question 4: Mechanical Energy Conservation',
        question: 'At which point in the swing cycle does the pendulum achieve its MAXIMUM kinetic energy?',
        options: [
          'At the extreme turning points (θ = ±θ₀)',
          'At the lowest equilibrium position (θ = 0°)',
          'Midway between turning point and equilibrium',
          'Kinetic energy is constant throughout the swing'
        ],
        correctIndex: 1,
        explanation: 'All potential energy (mgh) converts to kinetic energy (½mv²) at the lowest point, maximizing velocity and kinetic energy.'
      },
      {
        id: 'q5',
        title: 'Question 5: Damping & Dissipation',
        question: 'When air resistance (damping) is present in the experiment, what happens over time?',
        options: [
          'The amplitude decays exponentially while period stays nearly constant',
          'The period increases rapidly to infinity in 2 cycles',
          'The pendulum gains kinetic energy',
          'The string becomes slack'
        ],
        correctIndex: 0,
        explanation: 'Under light damping, mechanical energy dissipates as heat. Amplitude θ decays exponentially while frequency/period remains nearly unchanged.'
      },
      {
        id: 'q6',
        title: 'Question 6: Small-Angle Approximation Limit',
        question: 'Why does releasing a pendulum at 60° produce a measurably LONGER period than T₀ = 2π√(L/g)?',
        options: [
          'Because sin(θ) < θ for large angles, providing less restoring force',
          'Because string friction increases with angle',
          'Because gravity decreases with altitude',
          'Because air drag is higher at high positions'
        ],
        correctIndex: 0,
        explanation: 'The small-angle formula assumes sin(θ) ≈ θ. At 60°, sin(60°) = 0.866 while 60° = 1.047 rad, causing the restoring torque to be smaller than linear.'
      },
      {
        id: 'q7',
        title: 'Question 7: Determining Gravity from Graph Slope',
        question: 'In a plot of T² versus L, the fitted line has slope m = 4.024 s²/m. What is the derived value of g?',
        options: [
          'g = 4.024 m/s²',
          'g = 4π² / 4.024 ≈ 9.81 m/s²',
          'g = 4.024 / 4π² ≈ 0.10 m/s²',
          'g = 2π · 4.024 ≈ 25.28 m/s²'
        ],
        correctIndex: 1,
        explanation: 'Since T² = (4π²/g)·L, slope = 4π²/g, therefore g = 4π² / slope = 39.4784 / 4.0243 = 9.81 m/s².'
      },
      {
        id: 'q8',
        title: 'Question 8: String Tension Dynamics',
        question: 'Where along the trajectory does the suspension string experience MAXIMUM tension force?',
        options: [
          'At the highest release points',
          'At the bottom equilibrium position where tension = mg + mv²/L',
          'Tension is constant and equal to mg everywhere',
          'When angular velocity is zero'
        ],
        correctIndex: 1,
        explanation: 'At the bottom, the string must support the full weight (mg) PLUS provide the centripetal force (mv²/L) to turn the bob upward.'
      }
    ];

    this.currentQuizIndex = 0;
    this.quizAnswers = {};
    this.quizScore = 0;

    // Achievement Badges
    this.badges = [
      { id: 'galileo', name: 'Galileo Observer', desc: 'Completed Stage 1 component orientation', unlocked: false, icon: '🔭' },
      { id: 'precision_timer', name: 'Precision Timer', desc: 'Recorded 10 oscillations with < 1.0% error', unlocked: false, icon: '⏱️' },
      { id: 'harmonic_explorer', name: 'Harmonic Explorer', desc: 'Compared periods across 3 distinct lengths', unlocked: false, icon: '📐' },
      { id: 'mass_invariance', name: 'Mass Invariance Proof', desc: 'Verified period invariance across different masses', unlocked: false, icon: '⚖️' },
      { id: 'space_pioneer', name: 'Gravitational Pioneer', desc: 'Tested pendulum under Moon and Mars gravity', unlocked: false, icon: '🚀' },
      { id: 'master_physicist', name: 'Master Physicist', desc: 'Answered quiz questions & verified g with > 90% accuracy', unlocked: false, icon: '🏆' }
    ];

    this.overallScore = 0;

    // Listen to stopwatch target completion (10 oscillations)
    this.stopwatch.onTargetReached(() => {
      this.handleTargetOscillationsReached();
    });

    this.stageDefinitions = this.getStageDefinitions();
  }

  getStageDefinitions() {
    return {
      1: {
        title: 'Stage 1 – Apparatus Orientation & Galileo Discovery',
        objective: 'Identify key components: fixed suspension axle, taut flexible string, brass bob, equilibrium mark, and angle scale.',
        instruction: 'In 1583, Galileo Galilei timed a swinging chandelier in Pisa Cathedral using his pulse, discovering isochronism: for small swings, the period is independent of amplitude!\n\n• Central Bench: apparatus with Left & Right Table Stand Displays, plus working Precision Timer Watch.\n• Left Wall: live Physics Insights & Notebook Report.\n• Right Wall: Guided Learning Stages & Quiz Bank.\n• Click "RELEASE BOB" or drag the brass bob to begin.',
        voiceKey: 'intro'
      },
      2: {
        title: 'Stage 2 – First Benchmark Experiment (L = 1.00 m)',
        objective: 'Conduct a standard trial at length L = 1.00 m and release angle θ₀ = 10° for 10 complete oscillations.',
        instruction: '1. Set Pendulum Length to 1.00 m on the Table Control Console.\n2. Set Release Angle to 10.0°.\n3. Release the pendulum and allow it to complete 10 oscillations.\n4. Click "Record" on console or center button on the Timer Watch.\nTheoretical Period T₀ = 2π√(1.0/9.81) ≈ 2.006 s.',
        voiceKey: 'release_bob'
      },
      3: {
        title: 'Stage 3 – Effect of Length (T ∝ √L)',
        objective: 'Investigate how time period depends on length by recording trials at 0.50 m, 1.00 m, and 1.50 m.',
        instruction: 'Test 3 distinct lengths (e.g. 0.50 m, 1.00 m, 1.50 m).\n\nNotice:\n• L = 0.50 m ⇒ T ≈ 1.42 s\n• L = 1.00 m ⇒ T ≈ 2.01 s\n• L = 1.50 m ⇒ T ≈ 2.46 s\n\nCheck Graph 3 on the front display: T² vs L forms an exact straight line with slope = 4π²/g!',
        voiceKey: 'length_change'
      },
      4: {
        title: 'Stage 4 – Invariance of Bob Mass',
        objective: 'Demonstrate that altering bob mass does not affect the period of an ideal simple pendulum.',
        instruction: 'Adjust the Bob Mass slider (try 0.20 kg, 0.50 kg, and 1.50 kg) while keeping Length at 1.00 m.\n\nRelease the pendulum and observe that the measured period remains identical!\nIn Newton’s 2nd Law, mass cancels: m·α = -(m·g/L)sin(θ) ⇒ α = -(g/L)sin(θ).',
        voiceKey: 'mass_experiment'
      },
      5: {
        title: 'Stage 5 – Gravitational Acceleration Field',
        objective: 'Compare pendulum behavior under Earth (9.81 m/s²), Moon (1.62 m/s²), and Mars (3.72 m/s²).',
        instruction: 'Select Moon (1.62 m/s²) on the Table Control Console.\n\nBecause g is in the denominator (T ∝ 1/√g), lower gravity produces a much weaker restoring force, resulting in a slow 4.94 s oscillation!\nCompare this with Mars (3.72 m/s²) and Earth.',
        voiceKey: 'gravity_experiment'
      },
      6: {
        title: 'Stage 6 – Final Laboratory Challenge & Derivation',
        objective: 'Derive gravitational acceleration g from your experimental data and complete the laboratory quiz.',
        instruction: 'Look at the front wall graph display. The linear regression calculates:\n\ng = 4π² / slope\n\nVerify that the derived g matches 9.81 m/s² within 1% error. Answer the 8 quiz questions below to achieve your Master Physicist Badge and download your official Certificate!',
        voiceKey: 'challenge_complete'
      }
    };
  }

  setStage(stageNum) {
    if (stageNum < 1 || stageNum > this.maxStages) return;
    this.currentStage = stageNum;
    const stage = this.stageDefinitions[stageNum];
    if (stage && stage.voiceKey && this.voice) {
      this.voice.playNarration(stage.voiceKey);
    }
  }

  nextStage() {
    if (this.currentStage < this.maxStages) {
      this.setStage(this.currentStage + 1);
    }
  }

  prevStage() {
    if (this.currentStage > 1) {
      this.setStage(this.currentStage - 1);
    }
  }

  handleTargetOscillationsReached() {
    if (this.voice) {
      this.voice.playNarration('ten_oscillations');
      this.voice.playSuccess();
    }

    if (this.stopwatch.percentageError < 1.0) {
      this.unlockBadge('precision_timer');
    }

    this.recordCurrentTrial();
  }

  recordCurrentTrial() {
    const p = this.physics;
    const s = this.stopwatch;

    const expT = s.experimentalPeriod > 0 ? s.experimentalPeriod : p.getTheoreticalPeriod();
    const theoT = p.getTheoreticalPeriod();
    const err = Math.abs((expT - theoT) / theoT) * 100.0;

    const record = {
      id: this.notebookRecords.length + 1,
      length: p.length,
      mass: p.mass,
      gravity: p.gravity,
      angle: p.initialAngle * 180 / Math.PI,
      time10: s.timeFor10Oscillations > 0 ? s.timeFor10Oscillations : expT * 10,
      experimentalT: expT,
      theoreticalT: theoT,
      error: err,
      timestamp: new Date().toLocaleTimeString()
    };

    this.notebookRecords.push(record);

    if (this.graphManager) {
      this.graphManager.recordExperimentPoint(record.length, record.experimentalT);
    }

    this.checkBadges();
    this.updateOverallScore();

    return record;
  }

  unlockBadge(badgeId) {
    const badge = this.badges.find(b => b.id === badgeId);
    if (badge && !badge.unlocked) {
      badge.unlocked = true;
      if (this.voice) this.voice.playSuccess();
    }
  }

  checkBadges() {
    this.unlockBadge('galileo');

    const uniqueLengths = new Set(this.notebookRecords.map(r => r.length.toFixed(1)));
    if (uniqueLengths.size >= 3) {
      this.unlockBadge('harmonic_explorer');
    }

    const uniqueMasses = new Set(this.notebookRecords.map(r => r.mass.toFixed(1)));
    if (uniqueMasses.size >= 2) {
      this.unlockBadge('mass_invariance');
    }

    const hasLowG = this.notebookRecords.some(r => r.gravity < 5.0);
    const hasEarthG = this.notebookRecords.some(r => r.gravity > 9.0 && r.gravity < 10.0);
    if (hasLowG && hasEarthG) {
      this.unlockBadge('space_pioneer');
    }

    const answeredCount = Object.keys(this.quizAnswers).length;
    if (this.notebookRecords.length >= 3 && answeredCount >= 5 && this.overallScore >= 85) {
      this.unlockBadge('master_physicist');
    }
  }

  updateOverallScore() {
    if (this.notebookRecords.length === 0 && Object.keys(this.quizAnswers).length === 0) {
      this.overallScore = 0;
      return;
    }

    let avgError = 0;
    if (this.notebookRecords.length > 0) {
      this.notebookRecords.forEach(r => avgError += Math.min(100, r.error));
      avgError /= this.notebookRecords.length;
    }

    const experimentAccuracy = Math.max(0, 100 - avgError * 2.0);

    let correctCount = 0;
    this.quizQuestions.forEach(q => {
      if (this.quizAnswers[q.id] === q.correctIndex) correctCount++;
    });

    const quizAccuracy = (correctCount / this.quizQuestions.length) * 100;
    this.overallScore = Math.min(100, Math.round(experimentAccuracy * 0.5 + quizAccuracy * 0.5));
  }

  submitQuizAnswer(questionId, selectedOptionIndex) {
    this.quizAnswers[questionId] = selectedOptionIndex;
    const q = this.quizQuestions.find(item => item.id === questionId);
    const isCorrect = q && q.correctIndex === selectedOptionIndex;

    if (isCorrect && this.voice) {
      this.voice.playSuccess();
    } else if (this.voice) {
      this.voice.playClick();
    }

    this.updateOverallScore();
    this.checkBadges();

    return {
      isCorrect,
      explanation: q ? q.explanation : ''
    };
  }

  exportCSV() {
    if (this.notebookRecords.length === 0) {
      alert('Please conduct and record at least one experiment trial before exporting.');
      return;
    }

    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Trial,Length (m),Mass (kg),Gravity (m/s2),Release Angle (deg),Time for 10 Oscillations (s),Experimental Period T (s),Theoretical Period T0 (s),Percentage Error (%),Timestamp\n';

    this.notebookRecords.forEach(r => {
      const row = [
        r.id,
        r.length.toFixed(3),
        r.mass.toFixed(3),
        r.gravity.toFixed(2),
        r.angle.toFixed(1),
        r.time10.toFixed(3),
        r.experimentalT.toFixed(3),
        r.theoreticalT.toFixed(3),
        r.error.toFixed(2),
        `"${r.timestamp}"`
      ].join(',');
      csvContent += row + '\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Simple_Pendulum_Lab_Results_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  generateCertificate(studentName = 'Physics Student') {
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 1130;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0B1520';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#00D9FF';
    ctx.lineWidth = 14;
    ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 3;
    ctx.strokeRect(45, 45, canvas.width - 90, canvas.height - 90);

    ctx.textAlign = 'center';
    ctx.font = 'bold 50px "Outfit", "Segoe UI", sans-serif';
    ctx.fillStyle = '#00D9FF';
    ctx.fillText('CERTIFICATE OF SCIENTIFIC ACHIEVEMENT', canvas.width / 2, 170);

    ctx.font = '24px "Segoe UI", sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('IMMERSIVE WEBXR PHYSICS LABORATORY', canvas.width / 2, 220);

    ctx.font = '28px "Segoe UI", sans-serif';
    ctx.fillStyle = '#F5F9FC';
    ctx.fillText('This is proudly awarded to', canvas.width / 2, 330);

    ctx.font = 'bold 58px "Segoe UI", serif';
    ctx.fillStyle = '#7DEBFF';
    ctx.fillText(studentName || 'Physics Student', canvas.width / 2, 430);

    ctx.strokeStyle = '#00D9FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2 - 350, 460);
    ctx.lineTo(canvas.width / 2 + 350, 460);
    ctx.stroke();

    ctx.font = '26px "Segoe UI", sans-serif';
    ctx.fillStyle = '#E2E8F0';
    ctx.fillText('for successfully investigating Harmonic Motion, Period Dependence on Length (T ∝ √L),', canvas.width / 2, 530);
    ctx.fillText('verifying Mass Invariance, and accurately deriving Gravitational Acceleration (g).', canvas.width / 2, 575);

    ctx.fillStyle = '#172B3A';
    this.roundRect(ctx, 250, 640, 1100, 210, 16, true);

    ctx.font = 'bold 22px "Segoe UI", sans-serif';
    ctx.fillStyle = '#00D9FF';
    ctx.fillText('VERIFIED EXPERIMENTAL RECORD', canvas.width / 2, 685);

    ctx.font = '22px "Segoe UI", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`Trials Completed: ${this.notebookRecords.length}   |   Derived Gravity: ${this.graphManager ? this.graphManager.derivedGravity.toFixed(2) : '9.81'} m/s²   |   Overall Score: ${this.overallScore}%`, canvas.width / 2, 740);

    ctx.font = '18px "Segoe UI", sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(`Issued: ${new Date().toLocaleDateString()}   |   Platform: Three.js & WebXR`, canvas.width / 2, 795);

    ctx.textAlign = 'left';
    ctx.font = 'italic 24px serif';
    ctx.fillStyle = '#00D9FF';
    ctx.fillText('Virtual Physics Lab Director', 320, 970);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(320, 935);
    ctx.lineTo(600, 935);
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.fillText('Laboratory Certified Auditor', canvas.width - 320, 970);
    ctx.beginPath();
    ctx.moveTo(canvas.width - 600, 935);
    ctx.lineTo(canvas.width - 320, 935);
    ctx.stroke();

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `Pendulum_Laboratory_Certificate_${studentName.replace(/\s+/g, '_')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
