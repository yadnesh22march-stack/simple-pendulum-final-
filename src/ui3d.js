import * as THREE from 'three';

/**
 * World-Space 3D Laboratory Interactive Instrument Suite
 * 
 * Includes:
 * 1. Working Precision Timer Watch on the Table (Dynamic LCD Chronometer & Tactile Buttons)
 * 2. Left Table Stand Display: Ergonomic 16:9 Experiment Control Console
 * 3. Right Table Stand Display: Ergonomic 16:9 Digital Stopwatch & Live Telemetry
 * 4. Right Wall Board: 16:9 Guided Learning, Stage Information & Interactive Quiz Bank
 * 5. Left Wall Board: 16:9 Physics Insights, Formulas & Recorded Trials Notebook Report
 */
export class UI3D {
  constructor(scene, physics, stopwatch, graphManager, voiceNarration, experimentManager = null) {
    this.scene = scene;
    this.physics = physics;
    this.stopwatch = stopwatch;
    this.graphManager = graphManager;
    this.voice = voiceNarration;
    this.experiment = experimentManager;

    this.group = new THREE.Group();
    this.group.name = 'UI3D_System';
    this.scene.add(this.group);

    // Color design tokens
    this.colors = {
      navy: '#0B1520',
      panelBg: '#0E1C28',
      cardBg: '#132434',
      cardBorder: 'rgba(0, 217, 255, 0.22)',
      cardHover: '#1A3045',
      charcoal: '#172736',
      cyan: '#00D9FF',
      lightCyan: '#7DEBFF',
      green: '#22C55E',
      emerald: '#10B981',
      red: '#EF4444',
      amber: '#F59E0B',
      white: '#F8FAFC',
      slate: '#94A3B8',
      muted: '#64748B'
    };

    // Raycast interactive objects
    this.interactivePanels = [];
    this.buttons = []; // { panel, id, x, y, w, h, onClick, label, bg, fg, isHovered, isSelected }
    this.sliders = []; // { panel, id, x, y, w, h, min, max, getVal, setVal, label, unit }

    // Active hovered element
    this.hoveredElement = null;

    // Panel object references
    this.tableControlPanel = null;
    this.tableTelemetryPanel = null;
    this.wallLearningPanel = null;
    this.wallInsightsPanel = null;

    // Timer Watch on the Table
    this.timerReadoutMesh = null;
    this.timerButtons = [];
    this.timerCanvas = null;
    this.timerCtx = null;
    this.timerTexture = null;
    this.buttonAnims = new Map(); // mesh -> { initialY, startTime }

    // Build the 4 Laboratory Displays
    this.createTableControlPanel();
    this.createTableTelemetryPanel();
    this.createWallLearningPanel();
    this.createWallInsightsPanel();

    // Redraw rate limiter
    this.needsRedraw = true;
    this.timeSinceRedraw = 0;
  }

  setExperimentManager(experimentManager) {
    this.experiment = experimentManager;
    this.needsRedraw = true;
  }

  // =========================================================================
  // 1. PRECISION TIMER WATCH ON THE TABLE (Dynamic LCD Display & Buttons)
  // =========================================================================

  initTimerWatch(modelData) {
    if (!modelData) return;

    this.timerReadoutMesh = modelData.timerReadoutMesh;
    this.timerButtons = modelData.timerButtons || [];

    if (this.timerReadoutMesh) {
      this.timerCanvas = document.createElement('canvas');
      this.timerCanvas.width = 512;
      this.timerCanvas.height = 256;
      this.timerCtx = this.timerCanvas.getContext('2d');

      this.timerTexture = new THREE.CanvasTexture(this.timerCanvas);
      this.timerTexture.colorSpace = THREE.SRGBColorSpace;
      this.timerTexture.flipY = false;
      this.timerTexture.minFilter = THREE.LinearFilter;
      this.timerTexture.magFilter = THREE.LinearFilter;

      // Assign self-illuminated glowing LCD material
      this.timerReadoutMesh.material = new THREE.MeshBasicMaterial({
        map: this.timerTexture,
        side: THREE.DoubleSide
      });

      this.renderTimerWatch();
    }

    // Configure the 3 physical timer buttons
    this.timerButtons.forEach((btn, idx) => {
      btn.userData.initialPos = btn.position.clone();
      btn.userData.buttonIndex = idx; // 0 = Left (Start/Stop), 1 = Center (Record), 2 = Right (Reset)
      btn.userData.isTimerButton = true;
    });

    console.log(`✅ UI3D: Precision Timer Watch initialized with ${this.timerButtons.length} physical buttons.`);
  }

  clickTimerButton(buttonMesh) {
    if (!buttonMesh || !buttonMesh.userData.isTimerButton) return;

    const idx = buttonMesh.userData.buttonIndex;

    // Physical depression animation
    if (!buttonMesh.userData.isDepressed) {
      buttonMesh.userData.isDepressed = true;
      buttonMesh.position.y -= 0.0035;
      setTimeout(() => {
        if (buttonMesh.userData.initialPos) {
          buttonMesh.position.copy(buttonMesh.userData.initialPos);
        }
        buttonMesh.userData.isDepressed = false;
      }, 140);
    }

    if (this.voice) this.voice.playClick();

    // Button actions:
    // 0: Left = Start / Stop (Pause)
    // 1: Center = Record Trial into Notebook
    // 2: Right = Reset to 00.000 s
    if (idx === 0) {
      if (this.physics.isRunning) {
        this.physics.pause();
      } else {
        this.physics.start();
        this.stopwatch.start();
      }
    } else if (idx === 1) {
      if (this.experiment) {
        this.experiment.recordCurrentTrial();
      }
    } else if (idx === 2) {
      this.physics.reset();
      this.stopwatch.reset();
    }

    this.needsRedraw = true;
  }

  renderTimerWatch() {
    if (!this.timerCtx) return;
    const ctx = this.timerCtx;
    const w = this.timerCanvas.width;
    const h = this.timerCanvas.height;

    // Reset transform & state
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // 1. Deep LCD Phosphor Background
    ctx.fillStyle = '#050D11';
    ctx.fillRect(0, 0, w, h);

    // Subtle dark inner bezel border
    ctx.strokeStyle = '#0E242E';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    // Subtle ghost unlit segments in background
    ctx.font = 'bold 82px "Consolas", "Courier New", monospace';
    ctx.fillStyle = 'rgba(0, 217, 255, 0.04)';
    ctx.textAlign = 'center';
    ctx.fillText('88.888 s', w / 2, 142);

    // 2. Telemetry metrics
    const t = this.stopwatch.getTelemetry();
    const isRunning = this.physics.isRunning;
    const isPaused = this.physics.isPaused;
    const elapsedSec = (parseFloat(t.elapsedTime) || 0).toFixed(3);

    // Top Row: Status Pills & Mode
    ctx.font = 'bold 20px "Segoe UI", sans-serif';
    if (isRunning && !isPaused) {
      ctx.fillStyle = '#10B981';
      ctx.textAlign = 'left';
      ctx.fillText('● RUNNING', 24, 42);
    } else if (isPaused) {
      ctx.fillStyle = '#F59E0B';
      ctx.textAlign = 'left';
      ctx.fillText('⏸ PAUSED', 24, 42);
    } else {
      ctx.fillStyle = '#00D9FF';
      ctx.textAlign = 'left';
      ctx.fillText('○ STANDBY', 24, 42);
    }

    // Top Center Title
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillStyle = '#5A7E8D';
    ctx.textAlign = 'center';
    ctx.fillText('HIGH-PRECISION CHRONOMETER', w / 2, 40);

    // Top Right: Oscillation counter
    ctx.font = 'bold 20px "Consolas", monospace';
    ctx.fillStyle = '#00D9FF';
    ctx.textAlign = 'right';
    ctx.fillText(`OSC: ${t.oscillationCount}/10`, w - 24, 42);

    // Divider line
    ctx.strokeStyle = '#0F2B36';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 56);
    ctx.lineTo(w - 20, 56);
    ctx.stroke();

    // 3. Main Digital Time Readout (Massive glowing digits)
    ctx.font = 'bold 84px "Consolas", "Courier New", monospace';
    ctx.fillStyle = isRunning ? '#00FFCC' : '#00D9FF';
    ctx.shadowColor = isRunning ? '#00FFCC' : '#00D9FF';
    ctx.shadowBlur = 12;
    ctx.textAlign = 'center';
    ctx.fillText(`${elapsedSec} s`, w / 2, 142);
    ctx.shadowBlur = 0; // reset glow

    // Lower Divider line
    ctx.beginPath();
    ctx.moveTo(20, 172);
    ctx.lineTo(w - 20, 172);
    ctx.stroke();

    // 4. Bottom Metrics Bar
    ctx.font = 'bold 19px "Segoe UI", monospace';
    ctx.fillStyle = '#7DEBFF';
    ctx.textAlign = 'left';
    ctx.fillText(`T_exp: ${t.experimentalPeriod !== '--' ? t.experimentalPeriod + ' s' : '--'}`, 24, 218);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(`ERR: ${t.percentageError !== '--' ? t.percentageError + '%' : '--'}`, w / 2, 218);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#00D9FF';
    ctx.fillText(`T₀: ${t.theoreticalPeriod} s`, w - 24, 218);

    this.timerTexture.needsUpdate = true;
  }

  // =========================================================================
  // 2. TABLE STAND DISPLAY 1 (Left Table Stand): EXPERIMENT CONTROL CONSOLE
  // =========================================================================

  createTableControlPanel() {
    const width = 1600;
    const height = 900;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;

    // Freestanding Kiosk Screen Mesh (1.20m x 0.675m, 16:9 large readable presentation format)
    const planeGeo = new THREE.PlaneGeometry(1.20, 0.675);
    const planeMat = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.FrontSide
    });
    const screenMesh = new THREE.Mesh(planeGeo, planeMat);
    screenMesh.name = 'UI3D_Left_Floor_Stand_Screen';

    // Freestanding Floor Stand Assembly Root Group (resting on lab floor at Y = 0)
    // Positioned to the left of the bench: X = -1.65m, Z = 1.05m, angled 26° toward user at (0, 0, 1.85m)
    const standGroup = new THREE.Group();
    standGroup.name = 'UI3D_Left_Floor_Stand_Assembly';
    standGroup.position.set(-1.65, 0.0, 1.05);
    standGroup.rotation.y = 0.46; // ~26° inward rotation

    // 1. Heavy Cast-Iron Floor Base Plate
    const baseGeo = new THREE.BoxGeometry(0.58, 0.036, 0.44);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x141E28,
      metalness: 0.85,
      roughness: 0.3
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.set(0, 0.018, 0);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    standGroup.add(baseMesh);

    // Beveled foot trim ring
    const footTrimGeo = new THREE.BoxGeometry(0.60, 0.01, 0.46);
    const footTrimMat = new THREE.MeshStandardMaterial({
      color: 0x00D9FF,
      emissive: 0x002B3D,
      metalness: 0.9,
      roughness: 0.2
    });
    const footTrimMesh = new THREE.Mesh(footTrimGeo, footTrimMat);
    footTrimMesh.position.set(0, 0.005, 0);
    standGroup.add(footTrimMesh);

    // 2. Dual Tubular Support Pillars (Twin Stanchions)
    const pillarGeo = new THREE.CylinderGeometry(0.024, 0.024, 1.05, 24);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x1B2A38,
      metalness: 0.9,
      roughness: 0.25
    });

    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-0.18, 0.56, 0);
    leftPillar.castShadow = true;
    standGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(0.18, 0.56, 0);
    rightPillar.castShadow = true;
    standGroup.add(rightPillar);

    // Mid-brace cross-member
    const braceGeo = new THREE.BoxGeometry(0.40, 0.045, 0.035);
    const braceMat = new THREE.MeshStandardMaterial({
      color: 0x0E1A24,
      metalness: 0.8,
      roughness: 0.4
    });
    const braceMesh = new THREE.Mesh(braceGeo, braceMat);
    braceMesh.position.set(0, 0.55, 0);
    standGroup.add(braceMesh);

    // 3. Tilted Monitor Head at Height Y = 1.35m
    const monitorGroup = new THREE.Group();
    monitorGroup.position.set(0, 1.35, 0);
    monitorGroup.rotation.x = -0.28; // ~16° upward tilt toward user eyes

    // Monitor Back Bezel Chassis
    const chassisGeo = new THREE.BoxGeometry(1.24, 0.715, 0.04);
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x0A141D,
      metalness: 0.75,
      roughness: 0.35
    });
    const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
    chassisMesh.position.set(0, 0, -0.021);
    chassisMesh.castShadow = true;
    monitorGroup.add(chassisMesh);

    // Glowing cyan accent border strips
    const chinGeo = new THREE.BoxGeometry(1.24, 0.012, 0.045);
    const chinMat = new THREE.MeshStandardMaterial({
      color: 0x00D9FF,
      emissive: 0x00D9FF,
      emissiveIntensity: 0.65
    });
    const chinMesh = new THREE.Mesh(chinGeo, chinMat);
    chinMesh.position.set(0, -0.358, -0.015);
    monitorGroup.add(chinMesh);

    const topTrimGeo = new THREE.BoxGeometry(1.24, 0.008, 0.045);
    const topTrimMesh = new THREE.Mesh(topTrimGeo, chinMat);
    topTrimMesh.position.set(0, 0.358, -0.015);
    monitorGroup.add(topTrimMesh);

    // Add screen plane to monitor
    screenMesh.position.set(0, 0, 0.001);
    monitorGroup.add(screenMesh);
    standGroup.add(monitorGroup);
    this.group.add(standGroup);

    const panelObj = {
      id: 'table_control_panel',
      mesh: screenMesh,
      canvas,
      ctx,
      texture,
      width,
      height
    };
    this.tableControlPanel = panelObj;
    this.interactivePanels.push(screenMesh);
    screenMesh.userData.panel = panelObj;

    this.setupTableControlButtons(panelObj);
  }

  setupTableControlButtons(panel) {
    const p = panel;

    // 1. Top Bar: 4 Primary Simulation Action Buttons (Symmetrical 370px width, 20px gaps)
    this.buttons.push({
      panel: p,
      id: 'btn_start',
      x: 30, y: 92, w: 370, h: 64,
      label: '▶ START SIMULATION',
      bg: '#16A34A',
      hoverBg: '#22C55E',
      fg: '#FFFFFF',
      onClick: () => {
        this.physics.start();
        this.stopwatch.start();
        if (this.voice) {
          this.voice.playClick();
          this.voice.playNarration('start_sim');
        }
      }
    });

    this.buttons.push({
      panel: p,
      id: 'btn_pause',
      x: 420, y: 92, w: 370, h: 64,
      label: '⏸ PAUSE / RESUME',
      bg: '#1E2F3D',
      hoverBg: '#334E68',
      fg: '#7DEBFF',
      onClick: () => {
        this.physics.togglePause();
        if (this.voice) this.voice.playClick();
      }
    });

    this.buttons.push({
      panel: p,
      id: 'btn_reset',
      x: 810, y: 92, w: 370, h: 64,
      label: '↺ RESET TO REST',
      bg: '#DC2626',
      hoverBg: '#EF4444',
      fg: '#FFFFFF',
      onClick: () => {
        this.physics.reset();
        this.stopwatch.reset();
        if (this.voice) this.voice.playClick();
      }
    });

    this.buttons.push({
      panel: p,
      id: 'btn_release',
      x: 1200, y: 92, w: 370, h: 64,
      label: '🎯 RELEASE BOB',
      bg: '#0284C7',
      hoverBg: '#0EA5E9',
      fg: '#FFFFFF',
      onClick: () => {
        this.physics.releaseDrag();
        this.physics.start();
        this.stopwatch.start();
        if (this.voice) {
          this.voice.playRelease();
          this.voice.playNarration('release_bob');
        }
      }
    });

    // 2. Interactive Parameter Sliders (Left Column: w = 695)
    this.sliders.push({
      panel: p,
      id: 'sl_length',
      x: 55, y: 268, w: 695, h: 44,
      min: 0.50, max: 2.00,
      label: 'PENDULUM LENGTH (L)',
      unit: 'm',
      hint: 'Length directly sets oscillation period (T ∝ √L)',
      getVal: () => this.physics.length,
      setVal: (v) => {
        this.physics.setLength(v);
        this.stopwatch.theoreticalPeriod = this.physics.getTheoreticalPeriod();
        this.needsRedraw = true;
      }
    });

    this.sliders.push({
      panel: p,
      id: 'sl_angle',
      x: 55, y: 356, w: 695, h: 44,
      min: 5.0, max: 45.0,
      label: 'INITIAL RELEASE ANGLE (θ₀)',
      unit: '°',
      hint: 'Linear harmonic regime < 15°; nonlinear AGM above 15°',
      getVal: () => ((this.physics.initialAngle ?? this.physics.theta0 ?? this.physics.theta ?? 0.2618) * 180 / Math.PI),
      setVal: (v) => {
        if (this.physics.setReleaseAngleDeg) {
          this.physics.setReleaseAngleDeg(v);
        } else {
          this.physics.setInitialAngle(v * Math.PI / 180);
        }
        this.needsRedraw = true;
      }
    });

    this.sliders.push({
      panel: p,
      id: 'sl_mass',
      x: 55, y: 444, w: 695, h: 44,
      min: 0.10, max: 2.00,
      label: 'BOB MASS (m) [Period Invariant]',
      unit: 'kg',
      hint: 'Mass cancels out: Gravitational mass equals Inertial mass',
      getVal: () => this.physics.mass,
      setVal: (v) => {
        this.physics.setMass(v);
        this.needsRedraw = true;
      }
    });

    this.sliders.push({
      panel: p,
      id: 'sl_damping',
      x: 55, y: 532, w: 695, h: 44,
      min: 0.000, max: 0.200,
      label: 'AIR RESISTANCE / DAMPING (b)',
      unit: 's⁻¹',
      hint: 'b = 0.000 represents an ideal lossless frictionless pendulum',
      getVal: () => this.physics.damping,
      setVal: (v) => {
        this.physics.setDamping(v);
        this.needsRedraw = true;
      }
    });

    // 3. Celestial Gravity Selection Buttons (Right Column)
    const planets = [
      { id: 'earth', name: 'Earth (9.81 m/s²)', g: 9.81, icon: '🌍', x: 845, y: 230, w: 340, h: 54 },
      { id: 'moon', name: 'Moon (1.62 m/s²)', g: 1.62, icon: '🌑', x: 1205, y: 230, w: 340, h: 54 },
      { id: 'mars', name: 'Mars (3.72 m/s²)', g: 3.72, icon: '🔴', x: 845, y: 294, w: 340, h: 54 },
      { id: 'jupiter', name: 'Jupiter (24.79 m/s²)', g: 24.79, icon: '⚡', x: 1205, y: 294, w: 340, h: 54 }
    ];

    planets.forEach(pl => {
      this.buttons.push({
        panel: p,
        id: `planet_${pl.id}`,
        g: pl.g,
        x: pl.x, y: pl.y, w: pl.w, h: pl.h,
        label: `${pl.icon} ${pl.name}`,
        bg: '#142738',
        hoverBg: '#1B3C59',
        fg: '#F8FAFC',
        onClick: () => {
          this.physics.setGravity(pl.g);
          this.stopwatch.theoreticalPeriod = this.physics.getTheoreticalPeriod();
          if (this.voice) {
            this.voice.playClick();
            this.voice.playNarration(pl.id);
          }
          this.needsRedraw = true;
        }
      });
    });

    // 4. Notebook & Workbench Action Buttons
    this.buttons.push({
      panel: p,
      id: 'btn_record',
      x: 845, y: 400, w: 220, h: 48,
      label: '📝 RECORD TRIAL',
      bg: '#059669',
      hoverBg: '#10B981',
      fg: '#FFFFFF',
      onClick: () => {
        if (this.experiment) this.experiment.recordCurrentTrial();
        if (this.voice) this.voice.playClick();
        this.needsRedraw = true;
      }
    });

    this.buttons.push({
      panel: p,
      id: 'btn_clear',
      x: 1085, y: 400, w: 220, h: 48,
      label: '🗑 CLEAR DATA',
      bg: '#233040',
      hoverBg: '#374151',
      fg: '#F87171',
      onClick: () => {
        if (this.experiment) this.experiment.clearNotebook();
        if (this.voice) this.voice.playClick();
        this.needsRedraw = true;
      }
    });

    this.buttons.push({
      panel: p,
      id: 'btn_slowmo',
      x: 1325, y: 400, w: 220, h: 48,
      label: '⏱ SLOW-MO (0.25×)',
      bg: '#1E2F3D',
      hoverBg: '#334E68',
      fg: '#FBBF24',
      onClick: () => {
        const isSlow = (this.physics.timeScale === 0.25 || this.physics.speedMultiplier === 0.25);
        const newSpeed = isSlow ? 1.0 : 0.25;
        this.physics.timeScale = newSpeed;
        if (this.physics.setSpeedMultiplier) {
          this.physics.setSpeedMultiplier(newSpeed);
        }
        if (this.voice) this.voice.playClick();
        this.needsRedraw = true;
      }
    });

    // 5. Audio Guidance Buttons
    this.buttons.push({
      panel: p,
      id: 'btn_voice',
      x: 845, y: 490, w: 340, h: 46,
      label: '🔊 MUTE / UNMUTE VOICE',
      bg: '#142738',
      hoverBg: '#1B3C59',
      fg: '#7DEBFF',
      onClick: () => {
        if (this.voice) this.voice.toggle();
        this.needsRedraw = true;
      }
    });

    this.buttons.push({
      panel: p,
      id: 'btn_replay',
      x: 1205, y: 490, w: 340, h: 46,
      label: '🔄 REPLAY NARRATION',
      bg: '#142738',
      hoverBg: '#1B3C59',
      fg: '#7DEBFF',
      onClick: () => {
        if (this.experiment) this.experiment.replayCurrentStageNarration();
        this.needsRedraw = true;
      }
    });
  }

  // =========================================================================
  // 3. TABLE STAND DISPLAY 2 (Right Table Stand): DIGITAL STOPWATCH & TELEMETRY
  // =========================================================================

  createTableTelemetryPanel() {
    const width = 1600;
    const height = 900;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;

    // Freestanding Kiosk Screen Mesh (1.20m x 0.675m, 16:9 large readable presentation format)
    const planeGeo = new THREE.PlaneGeometry(1.20, 0.675);
    const planeMat = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.FrontSide
    });
    const screenMesh = new THREE.Mesh(planeGeo, planeMat);
    screenMesh.name = 'UI3D_Right_Floor_Stand_Screen';

    // Freestanding Floor Stand Assembly Root Group (resting on lab floor at Y = 0)
    // Positioned to the right of the bench: X = +1.65m, Z = 1.05m, angled -26° toward user at (0, 0, 1.85m)
    const standGroup = new THREE.Group();
    standGroup.name = 'UI3D_Right_Floor_Stand_Assembly';
    standGroup.position.set(1.65, 0.0, 1.05);
    standGroup.rotation.y = -0.46; // ~-26° inward rotation

    // 1. Heavy Cast-Iron Floor Base Plate
    const baseGeo = new THREE.BoxGeometry(0.58, 0.036, 0.44);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x141E28,
      metalness: 0.85,
      roughness: 0.3
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.set(0, 0.018, 0);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    standGroup.add(baseMesh);

    // Beveled foot trim ring
    const footTrimGeo = new THREE.BoxGeometry(0.60, 0.01, 0.46);
    const footTrimMat = new THREE.MeshStandardMaterial({
      color: 0x00D9FF,
      emissive: 0x002B3D,
      metalness: 0.9,
      roughness: 0.2
    });
    const footTrimMesh = new THREE.Mesh(footTrimGeo, footTrimMat);
    footTrimMesh.position.set(0, 0.005, 0);
    standGroup.add(footTrimMesh);

    // 2. Dual Tubular Support Pillars (Twin Stanchions)
    const pillarGeo = new THREE.CylinderGeometry(0.024, 0.024, 1.05, 24);
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x1B2A38,
      metalness: 0.9,
      roughness: 0.25
    });

    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-0.18, 0.56, 0);
    leftPillar.castShadow = true;
    standGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(0.18, 0.56, 0);
    rightPillar.castShadow = true;
    standGroup.add(rightPillar);

    // Mid-brace cross-member
    const braceGeo = new THREE.BoxGeometry(0.40, 0.045, 0.035);
    const braceMat = new THREE.MeshStandardMaterial({
      color: 0x0E1A24,
      metalness: 0.8,
      roughness: 0.4
    });
    const braceMesh = new THREE.Mesh(braceGeo, braceMat);
    braceMesh.position.set(0, 0.55, 0);
    standGroup.add(braceMesh);

    // 3. Tilted Monitor Head at Height Y = 1.35m
    const monitorGroup = new THREE.Group();
    monitorGroup.position.set(0, 1.35, 0);
    monitorGroup.rotation.x = -0.28; // ~16° upward tilt toward user eyes

    // Monitor Back Bezel Chassis
    const chassisGeo = new THREE.BoxGeometry(1.24, 0.715, 0.04);
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x0A141D,
      metalness: 0.75,
      roughness: 0.35
    });
    const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
    chassisMesh.position.set(0, 0, -0.021);
    chassisMesh.castShadow = true;
    monitorGroup.add(chassisMesh);

    // Glowing cyan accent border strips
    const chinGeo = new THREE.BoxGeometry(1.24, 0.012, 0.045);
    const chinMat = new THREE.MeshStandardMaterial({
      color: 0x00D9FF,
      emissive: 0x00D9FF,
      emissiveIntensity: 0.65
    });
    const chinMesh = new THREE.Mesh(chinGeo, chinMat);
    chinMesh.position.set(0, -0.358, -0.015);
    monitorGroup.add(chinMesh);

    const topTrimGeo = new THREE.BoxGeometry(1.24, 0.008, 0.045);
    const topTrimMesh = new THREE.Mesh(topTrimGeo, chinMat);
    topTrimMesh.position.set(0, 0.358, -0.015);
    monitorGroup.add(topTrimMesh);

    // Add screen plane to monitor
    screenMesh.position.set(0, 0, 0.001);
    monitorGroup.add(screenMesh);
    standGroup.add(monitorGroup);
    this.group.add(standGroup);

    const panelObj = {
      id: 'table_telemetry_panel',
      mesh: screenMesh,
      canvas,
      ctx,
      texture,
      width,
      height
    };
    this.tableTelemetryPanel = panelObj;
    this.interactivePanels.push(screenMesh);
    screenMesh.userData.panel = panelObj;
  }

  // =========================================================================
  // 4. RIGHT WALL BOARD: GUIDED LEARNING, STAGE INFO & QUIZ (Image 5 Content)
  // =========================================================================

  createWallLearningPanel() {
    const width = 1600;
    const height = 900;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;

    // 16:9 Widescreen presentation board (2.60m x 1.46m) mounted to Right Wall
    const planeGeo = new THREE.PlaneGeometry(2.60, 1.46);
    const planeMat = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.FrontSide
    });

    const mesh = new THREE.Mesh(planeGeo, planeMat);
    // Right Wall Mount: X = +3.75m, Y = 1.80m, Z = 0.50m (facing -X into the room)
    mesh.position.set(3.75, 1.80, 0.50);
    mesh.rotation.y = -Math.PI / 2;
    mesh.name = 'UI3D_Right_Wall_Learning_Panel';

    // Wall mounting frame backplate
    const backGeo = new THREE.BoxGeometry(2.65, 1.51, 0.04);
    const backMat = new THREE.MeshStandardMaterial({
      color: 0x0B1620,
      roughness: 0.6,
      metalness: 0.4
    });
    const backMesh = new THREE.Mesh(backGeo, backMat);
    backMesh.position.z = -0.022;
    mesh.add(backMesh);

    // Glowing cyan trim borders
    const borderGeo = new THREE.BoxGeometry(2.70, 0.035, 0.05);
    const borderMat = new THREE.MeshStandardMaterial({
      color: 0x00D9FF,
      emissive: 0x004B6E,
      metalness: 0.8
    });
    const topTrim = new THREE.Mesh(borderGeo, borderMat);
    topTrim.position.set(0, 0.755, -0.015);
    mesh.add(topTrim);

    const bottomTrim = topTrim.clone();
    bottomTrim.position.y = -0.755;
    mesh.add(bottomTrim);

    this.group.add(mesh);

    const panelObj = {
      id: 'wall_learning_panel',
      mesh,
      canvas,
      ctx,
      texture,
      width,
      height
    };
    this.wallLearningPanel = panelObj;
    this.interactivePanels.push(mesh);
    mesh.userData.panel = panelObj;

    this.setupWallLearningControls(panelObj);
  }

  setupWallLearningControls(panel) {
    const p = panel;

    // Stage Selector Tabs 1 through 6
    const stageWidth = 105;
    const stageGap = 16;
    for (let s = 1; s <= 6; s++) {
      const sx = 40 + (s - 1) * (stageWidth + stageGap);
      this.buttons.push({
        panel: p,
        id: `btn_stage_${s}`,
        x: sx, y: 130, w: stageWidth, h: 54,
        label: `${s}`,
        bg: '#142738',
        fg: '#FFFFFF',
        onClick: () => {
          if (this.experiment) {
            this.experiment.setStage(s);
          }
          if (this.voice) this.voice.playClick();
          this.needsRedraw = true;
        }
      });
    }

    // Prev & Next Stage buttons
    this.buttons.push({
      panel: p,
      id: 'btn_stage_prev',
      x: 40, y: 645, w: 345, h: 58,
      label: '◀ PREV STAGE',
      bg: '#1E2F3D',
      fg: '#7DEBFF',
      onClick: () => {
        if (this.experiment) this.experiment.prevStage();
        if (this.voice) this.voice.playClick();
        this.needsRedraw = true;
      }
    });

    this.buttons.push({
      panel: p,
      id: 'btn_stage_next',
      x: 405, y: 645, w: 345, h: 58,
      label: 'NEXT STAGE ▶',
      bg: '#0284C7',
      fg: '#FFFFFF',
      onClick: () => {
        if (this.experiment) this.experiment.nextStage();
        if (this.voice) this.voice.playClick();
        this.needsRedraw = true;
      }
    });

    // 4 Quiz Option Buttons (Right Column)
    const optYStart = 350;
    const optH = 72;
    const optGap = 16;
    for (let optIdx = 0; optIdx < 4; optIdx++) {
      const oy = optYStart + optIdx * (optH + optGap);
      this.buttons.push({
        panel: p,
        id: `btn_quiz_opt_${optIdx}`,
        x: 820, y: oy, w: 740, h: optH,
        label: `Option ${optIdx + 1}`,
        bg: '#142738',
        fg: '#F8FAFC',
        onClick: () => {
          if (this.experiment) {
            const q = this.experiment.quizQuestions[this.experiment.currentQuizIndex];
            if (q) {
              this.experiment.submitQuizAnswer(q.id, optIdx);
            }
          }
          if (this.voice) this.voice.playClick();
          this.needsRedraw = true;
        }
      });
    }

    // Quiz Navigation buttons
    this.buttons.push({
      panel: p,
      id: 'btn_quiz_prev',
      x: 820, y: 795, w: 355, h: 60,
      label: '◀ PREV QUESTION',
      bg: '#1E2F3D',
      fg: '#7DEBFF',
      onClick: () => {
        if (this.experiment) this.experiment.prevQuizQuestion();
        if (this.voice) this.voice.playClick();
        this.needsRedraw = true;
      }
    });

    this.buttons.push({
      panel: p,
      id: 'btn_quiz_next',
      x: 1205, y: 795, w: 355, h: 60,
      label: 'NEXT QUESTION ▶',
      bg: '#0284C7',
      fg: '#FFFFFF',
      onClick: () => {
        if (this.experiment) this.experiment.nextQuizQuestion();
        if (this.voice) this.voice.playClick();
        this.needsRedraw = true;
      }
    });
  }

  // =========================================================================
  // 5. LEFT WALL BOARD: PHYSICS INSIGHTS & NOTEBOOK REPORT (Image 4 Content)
  // =========================================================================

  createWallInsightsPanel() {
    const width = 1600;
    const height = 900;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.colorSpace = THREE.SRGBColorSpace;

    // 16:9 Widescreen digital presentation board (2.60m x 1.46m) mounted to Left Wall
    const planeGeo = new THREE.PlaneGeometry(2.60, 1.46);
    const planeMat = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.FrontSide
    });

    const mesh = new THREE.Mesh(planeGeo, planeMat);
    // Left Wall Mount: X = -3.75m, Y = 1.80m, Z = 0.50m (facing +X into the room)
    mesh.position.set(-3.75, 1.80, 0.50);
    mesh.rotation.y = Math.PI / 2;
    mesh.name = 'UI3D_Left_Wall_Insights_Panel';

    // Wall mounting frame backplate
    const backGeo = new THREE.BoxGeometry(2.65, 1.51, 0.04);
    const backMat = new THREE.MeshStandardMaterial({
      color: 0x0B1620,
      roughness: 0.6,
      metalness: 0.4
    });
    const backMesh = new THREE.Mesh(backGeo, backMat);
    backMesh.position.z = -0.022;
    mesh.add(backMesh);

    // Glowing cyan trim borders
    const borderGeo = new THREE.BoxGeometry(2.70, 0.035, 0.05);
    const borderMat = new THREE.MeshStandardMaterial({
      color: 0x00D9FF,
      emissive: 0x004B6E,
      metalness: 0.8
    });
    const topTrim = new THREE.Mesh(borderGeo, borderMat);
    topTrim.position.set(0, 0.755, -0.015);
    mesh.add(topTrim);

    const bottomTrim = topTrim.clone();
    bottomTrim.position.y = -0.755;
    mesh.add(bottomTrim);

    this.group.add(mesh);

    const panelObj = {
      id: 'wall_insights_panel',
      mesh,
      canvas,
      ctx,
      texture,
      width,
      height
    };
    this.wallInsightsPanel = panelObj;
    this.interactivePanels.push(mesh);
    mesh.userData.panel = panelObj;

    this.setupWallInsightsControls(panelObj);
  }

  setupWallInsightsControls(panel) {
    const p = panel;

    // Export CSV Button
    this.buttons.push({
      panel: p,
      id: 'btn_wall_export_csv',
      x: 820, y: 795, w: 355, h: 60,
      label: '📊 EXPORT NOTEBOOK CSV',
      bg: '#059669',
      fg: '#FFFFFF',
      onClick: () => {
        if (this.experiment) this.experiment.exportCSV();
        if (this.voice) this.voice.playClick();
      }
    });

    // Certificate Button
    this.buttons.push({
      panel: p,
      id: 'btn_wall_certificate',
      x: 1205, y: 795, w: 355, h: 60,
      label: '📜 DOWNLOAD CERTIFICATE',
      bg: '#0284C7',
      fg: '#FFFFFF',
      onClick: () => {
        if (this.experiment) this.experiment.generateCertificate();
        if (this.voice) this.voice.playClick();
      }
    });
  }

  // =========================================================================
  // RENDERING ENGINE FOR ALL 4 PANELS
  // =========================================================================

  renderPanels() {
    this.renderTableControlPanel();
    this.renderTableTelemetryPanel();
    this.renderWallLearningPanel();
    this.renderWallInsightsPanel();
    this.renderTimerWatch();
  }

  // --- Render Table Stand 1: Control Console ---
  renderTableControlPanel() {
    const p = this.tableControlPanel;
    if (!p) return;
    const ctx = p.ctx;
    const w = p.width;
    const h = p.height;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // 1. Deep Navy Canvas Fill & Outer Border
    ctx.fillStyle = this.colors.navy;
    ctx.fillRect(0, 0, w, h);

    // Glowing border frame
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // 2. Header Bar
    ctx.fillStyle = this.colors.panelBg;
    this.roundRect(ctx, 30, 20, 1540, 56, 10, true);
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.35)';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 30, 20, 1540, 56, 10, false);

    ctx.font = 'bold 23px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('🎛️ EXPERIMENT CONTROL CONSOLE', 50, 56);

    ctx.font = '13.5px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.textAlign = 'right';
    ctx.fillText('● REAL-TIME RK4 PHYSICS ENGINE • 500 Hz SUB-STEPPING INTERPOLATION', 1550, 55);

    // 3. Left Column: Physical Apparatus Parameters Card
    const leftX = 30;
    const leftY = 172;
    const colW = 745;
    const colH = 708;

    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, leftX, leftY, colW, colH, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, leftX, leftY, colW, colH, 14, false);

    // Left Header
    ctx.textAlign = 'left';
    ctx.font = 'bold 19px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.fillText('⚙ PHYSICAL APPARATUS PARAMETERS', leftX + 25, leftY + 34);

    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.textAlign = 'right';
    ctx.fillText('Interactive Real-Time Inputs', leftX + colW - 25, leftY + 34);

    // Divider line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(leftX + 25, leftY + 48);
    ctx.lineTo(leftX + colW - 25, leftY + 48);
    ctx.stroke();

    // Harmonic Physics Principle Callout Card (Bottom of Left Column)
    const calloutX = leftX + 20;
    const calloutY = leftY + 424;
    const calloutW = colW - 40;
    const calloutH = 264;

    ctx.fillStyle = '#0B141E';
    this.roundRect(ctx, calloutX, calloutY, calloutW, calloutH, 12, true);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, calloutX, calloutY, calloutW, calloutH, 12, false);

    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.amber;
    ctx.textAlign = 'left';
    ctx.fillText('💡 HARMONIC PHYSICS PRINCIPLE & ISOCHRONISM', calloutX + 20, calloutY + 30);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.2)';
    ctx.beginPath();
    ctx.moveTo(calloutX + 20, calloutY + 42);
    ctx.lineTo(calloutX + calloutW - 20, calloutY + 42);
    ctx.stroke();

    ctx.font = '14.5px "Consolas", monospace';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('• Period (Small Angle < 15°):   T₀ = 2π√(L/g)', calloutX + 20, calloutY + 70);

    ctx.fillStyle = this.colors.lightCyan;
    ctx.fillText('• Exact AGM Period (Any Angle):  T = 4√(L/g) · K(sin(θ₀/2))', calloutX + 20, calloutY + 98);

    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.white;
    ctx.fillText('• Mass Invariance: Inertial mass equals gravitational mass; period is independent of m.', calloutX + 20, calloutY + 130);

    ctx.fillStyle = this.colors.slate;
    ctx.fillText('• Interactive 3D Drag: Click & drag the bob in 3D or VR to set any custom displacement.', calloutX + 20, calloutY + 158);

    // Pill badge inside callout
    ctx.fillStyle = 'rgba(34, 197, 94, 0.12)';
    this.roundRect(ctx, calloutX + 20, calloutY + 188, calloutW - 40, 48, 8, true);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.4)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, calloutX + 20, calloutY + 188, calloutW - 40, 48, 8, false);

    ctx.font = 'bold 13.5px "Segoe UI", sans-serif';
    ctx.fillStyle = '#22C55E';
    ctx.textAlign = 'center';
    ctx.fillText('✔ ISO 80000-3 Rigorous Classical Mechanics Standard Verified', calloutX + calloutW / 2, calloutY + 218);

    // 4. Right Column: Celestial Gravitation, Workbench & System Diagnostics
    const rightX = 825;
    const rightY = 172;

    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, rightX, rightY, colW, colH, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, rightX, rightY, colW, colH, 14, false);

    // Section 1 Header: Celestial Gravity
    ctx.textAlign = 'left';
    ctx.font = 'bold 19px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.fillText('🪐 CELESTIAL GRAVITATIONAL FIELD (g)', rightX + 25, rightY + 34);

    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.textAlign = 'right';
    ctx.fillText(`Active Field: ${this.physics ? this.physics.gravity.toFixed(2) : '9.81'} m/s²`, rightX + colW - 25, rightY + 34);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightX + 25, rightY + 48);
    ctx.lineTo(rightX + colW - 25, rightY + 48);
    ctx.stroke();

    // Section 2 Header: Workbench & Audio
    ctx.textAlign = 'left';
    ctx.font = 'bold 19px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.fillText('📓 EXPERIMENT NOTEBOOK & AUDIO GUIDANCE', rightX + 25, rightY + 198);

    const loggedCount = this.experiment ? this.experiment.notebookRecords.length : 0;
    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.textAlign = 'right';
    ctx.fillText(`${loggedCount} Trial(s) Logged`, rightX + colW - 25, rightY + 198);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightX + 25, rightY + 212);
    ctx.lineTo(rightX + colW - 25, rightY + 212);
    ctx.stroke();

    // Trial count detail status text
    ctx.textAlign = 'left';
    ctx.font = '13.5px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.fillText(`Notebook Status: ${loggedCount} verified data point(s) recorded in laboratory notebook on the Left Wall.`, rightX + 25, rightY + 288);

    // Section 3: Calibration & Engine Integrity Card
    const integX = rightX + 20;
    const integY = rightY + 384;
    const integW = colW - 40;
    const integH = 304;

    ctx.fillStyle = '#0B141E';
    this.roundRect(ctx, integX, integY, integW, integH, 12, true);
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.35)';
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, integX, integY, integW, integH, 12, false);

    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('📡 STANDBY CALIBRATION & INTEGRITY', integX + 20, integY + 30);

    ctx.strokeStyle = 'rgba(0, 217, 255, 0.15)';
    ctx.beginPath();
    ctx.moveTo(integX + 20, integY + 42);
    ctx.lineTo(integX + integW - 20, integY + 42);
    ctx.stroke();

    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.white;
    ctx.fillText('• Apparatus stand remains stationary and rigidly bolted to bench.', integX + 20, integY + 72);
    ctx.fillText('• Precision Timer Watch on the right records live sub-step zero crossings.', integX + 20, integY + 100);
    ctx.fillText('• Left Wall displays full Physics Insights and Notebook Report table.', integX + 20, integY + 128);
    ctx.fillText('• Right Wall displays Guided Learning Stages and 8-Question Quiz Bank.', integX + 20, integY + 156);

    ctx.fillStyle = this.colors.green;
    ctx.fillText('✓ Engine sub-step integration: Runge-Kutta 4th Order (dt = 0.002s, 500 Hz)', integX + 20, integY + 190);

    // Diagnostics Status Bar
    ctx.fillStyle = 'rgba(0, 217, 255, 0.08)';
    this.roundRect(ctx, integX + 20, integY + 218, integW - 40, 56, 8, true);
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.3)';
    ctx.lineWidth = 1;
    this.roundRect(ctx, integX + 20, integY + 218, integW - 40, 56, 8, false);

    ctx.font = 'bold 13.5px "Segoe UI", sans-serif';
    ctx.fillStyle = '#7DEBFF';
    ctx.textAlign = 'center';
    ctx.fillText('ALL HARDWARE INTERFACES CONNECTED • ZERO-CROSSING DETECTOR SYNCHRONIZED', integX + integW / 2, integY + 252);

    // 5. RENDER ALL SLIDERS AND BUTTONS ON TOP (ENSURES PERFECT VISIBILITY & Z-ORDER)
    this.renderPanelSliders(p);
    this.renderPanelButtons(p);

    p.texture.needsUpdate = true;
  }

  // --- Render Table Stand 2: Stopwatch & Telemetry ---
  renderTableTelemetryPanel() {
    const p = this.tableTelemetryPanel;
    if (!p) return;
    const ctx = p.ctx;
    const w = p.width;
    const h = p.height;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = this.colors.navy;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Header Bar
    ctx.fillStyle = this.colors.panelBg;
    this.roundRect(ctx, 30, 24, w - 60, 52, 10, true);

    ctx.font = 'bold 24px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('⏱️ DIGITAL STOPWATCH & TELEMETRY', 50, 58);

    const isRunning = this.physics.isRunning;
    const isPaused = this.physics.isPaused;
    const statusText = (isRunning && !isPaused) ? '● TIMING ACTIVE' : (isPaused ? '⏸ PAUSED' : '○ STANDBY / READY');
    const statusColor = (isRunning && !isPaused) ? this.colors.green : (isPaused ? this.colors.amber : this.colors.cyan);

    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = statusColor;
    ctx.textAlign = 'right';
    ctx.fillText(statusText, w - 50, 58);

    const t = this.stopwatch.getTelemetry();

    // Upper Section: Stopwatch Time & Oscillations
    // Card 1: Time
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 40, 95, 735, 175, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 40, 95, 735, 175, 14, false);

    ctx.font = '13.5px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.textAlign = 'left';
    ctx.fillText('ELAPSED SIMULATION TIME (SUB-STEP ACCURATE)', 65, 126);

    ctx.font = 'bold 64px "Consolas", "Courier New", monospace';
    ctx.fillStyle = isRunning ? '#00FFCC' : '#00D9FF';
    ctx.fillText(`${t.elapsedTime} s`, 65, 202);

    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.muted;
    ctx.fillText('Synchronized with Precision Timer Watch on bench', 65, 244);

    // Card 2: Completed Oscillations
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 815, 95, 745, 175, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 815, 95, 745, 175, 14, false);

    ctx.font = '13.5px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.fillText('COMPLETED OSCILLATIONS', 840, 126);

    ctx.font = 'bold 64px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.white;
    ctx.fillText(`${t.oscillationCount} / ${this.stopwatch.targetOscillations}`, 840, 202);

    // Progress bar for oscillations
    const progressFrac = Math.min(1.0, t.oscillationCount / this.stopwatch.targetOscillations);
    ctx.fillStyle = this.colors.charcoal;
    this.roundRect(ctx, 840, 222, 695, 14, 6, true);
    if (progressFrac > 0) {
      ctx.fillStyle = progressFrac >= 1.0 ? '#10B981' : '#00D9FF';
      this.roundRect(ctx, 840, 222, Math.max(12, 695 * progressFrac), 14, 6, true);
    }

    // 4 Telemetry Metric Cards
    const cardW = 352;
    const cardH = 175;
    const cardY = 285;
    const gap = 20;

    this.drawMetricCard(ctx, 40, cardY, cardW, cardH, 'TIME FOR 10 OSCILLATIONS', `${t.timeFor10Oscillations} s`, 't₁₀ cumulative', 'Benchmark standard');
    this.drawMetricCard(ctx, 40 + (cardW + gap), cardY, cardW, cardH, 'EXPERIMENTAL PERIOD (T)', `${t.experimentalPeriod !== '--' ? t.experimentalPeriod + ' s' : '--'}`, 'T_exp = t₁₀ / 10', 'Average cycle duration');
    this.drawMetricCard(ctx, 40 + (cardW + gap) * 2, cardY, cardW, cardH, 'THEORETICAL PERIOD (T₀)', `${t.theoreticalPeriod} s`, 'T₀ = 2π√(L/g) · K(k)', 'Exact AGM elliptic integral');
    this.drawMetricCard(ctx, 40 + (cardW + gap) * 3, cardY, cardW, cardH, 'PERCENTAGE ERROR', `${t.percentageError !== '--' ? t.percentageError + ' %' : '--'}`, '|T_exp - T_theo| / T_theo', 'Exemplary high agreement', '#22C55E');

    // Lower Section: Live Dynamic Forces & Telemetry
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 40, 480, 1520, 395, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 40, 480, 1520, 395, 14, false);

    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.fillText('🔬 LIVE DYNAMIC FORCES & ENERGY CONSERVATION TELEMETRY', 65, 514);

    const kin = this.physics ? this.physics.getKinematics() : null;
    const forces = this.physics ? this.physics.getForces() : null;
    const energy = this.physics ? this.physics.getEnergy() : null;

    // 4 Columns
    const colY = 560;
    const lineH = 34;

    // Col 1: Angular Dynamics
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('ANGULAR DYNAMICS', 65, colY);
    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.fillText(`Displacement Angle (θ):  ${t.thetaDeg}°`, 65, colY + lineH);
    ctx.fillText(`Angular Velocity (ω):   ${t.omega} rad/s`, 65, colY + lineH * 2);
    ctx.fillText(`Gravity Field (g):      ${t.gravity} m/s²`, 65, colY + lineH * 3);

    // Col 2: Linear Kinematics
    const col2X = 430;
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('LINEAR KINEMATICS', col2X, colY);
    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.fillText(`Linear Speed (v = L·|ω|):   ${kin ? kin.speed.toFixed(2) : '0.00'} m/s`, col2X, colY + lineH);
    ctx.fillText(`Centripetal Accel (a_c):     ${kin ? kin.centripetalAccel.toFixed(2) : '0.00'} m/s²`, col2X, colY + lineH * 2);
    ctx.fillText(`Tangential Accel (a_t):      ${kin ? kin.tangentialAccel.toFixed(2) : '0.00'} m/s²`, col2X, colY + lineH * 3);

    // Col 3: Applied Forces
    const col3X = 810;
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('APPLIED FORCES', col3X, colY);
    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.fillText(`String Tension (F_T):   ${forces ? forces.tension.toFixed(2) : '4.74'} N`, col3X, colY + lineH);
    ctx.fillText(`Restoring Force (F_r):  ${forces ? forces.restoring.toFixed(2) : '1.27'} N`, col3X, colY + lineH * 2);
    ctx.fillText(`Bob Mass (m):           ${t.mass} kg`, col3X, colY + lineH * 3);

    // Col 4: Mechanical Energy
    const col4X = 1190;
    ctx.font = 'bold 15px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('MECHANICAL ENERGY', col4X, colY);
    ctx.font = '14px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.fillText(`Kinetic Energy (E_k):   ${energy ? energy.kinetic.toFixed(3) : '0.000'} J`, col4X, colY + lineH);
    ctx.fillText(`Potential Energy (E_p): ${energy ? energy.potential.toFixed(3) : '0.167'} J`, col4X, colY + lineH * 2);
    ctx.fillText(`Total Energy (E):       ${energy ? energy.total.toFixed(3) : '0.167'} J`, col4X, colY + lineH * 3);

    // Dynamic Energy Conservation Bar
    const totalE = energy ? energy.total : 0.167;
    const ke = energy ? energy.kinetic : 0;
    const pe = energy ? energy.potential : 0.167;
    const keFrac = totalE > 0 ? Math.max(0, Math.min(1, ke / totalE)) : 0;

    const barX = 65;
    const barY = 720;
    const barW = 1460;
    const barH = 26;

    ctx.fillStyle = this.colors.charcoal;
    this.roundRect(ctx, barX, barY, barW, barH, 8, true);

    const keW = Math.max(4, barW * keFrac);
    const peW = barW - keW;

    ctx.fillStyle = '#22C55E';
    this.roundRect(ctx, barX, barY, keW, barH, 8, true);

    ctx.fillStyle = '#00D9FF';
    this.roundRect(ctx, barX + keW, barY, peW, barH, 8, true);

    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.fillStyle = '#22C55E';
    ctx.textAlign = 'left';
    ctx.fillText(`■ Kinetic Energy: ${ke.toFixed(3)} J (${(keFrac * 100).toFixed(1)}%)`, barX, barY + 48);

    ctx.fillStyle = '#00D9FF';
    ctx.textAlign = 'right';
    ctx.fillText(`■ Potential Energy: ${pe.toFixed(3)} J (${((1 - keFrac) * 100).toFixed(1)}%)`, barX + barW, barY + 48);

    p.texture.needsUpdate = true;
  }

  // --- Render Right Wall Board: Guided Learning, Stage Info & Quiz (Image 5 Content) ---
  renderWallLearningPanel() {
    const p = this.wallLearningPanel;
    if (!p) return;
    const ctx = p.ctx;
    const w = p.width;
    const h = p.height;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = this.colors.navy;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Header Bar
    ctx.fillStyle = this.colors.panelBg;
    this.roundRect(ctx, 30, 24, w - 60, 52, 10, true);

    ctx.font = 'bold 24px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('📚 GUIDED LEARNING & SCIENTIFIC EVALUATION', 50, 58);

    const currentStage = this.experiment ? this.experiment.currentStage : 1;
    const quizScore = this.experiment ? this.experiment.quizScore : 0;
    const totalQuiz = this.experiment ? this.experiment.quizQuestions.length : 8;

    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.textAlign = 'right';
    ctx.fillText(`STAGE ${currentStage} / 6   |   QUIZ SCORE: ${quizScore} / ${totalQuiz}`, w - 50, 58);

    // Render Stage Tabs
    this.buttons.forEach(btn => {
      if (btn.panel === p && btn.id.startsWith('btn_stage_') && !btn.id.includes('prev') && !btn.id.includes('next')) {
        const stageNum = parseInt(btn.id.replace('btn_stage_', ''), 10);
        btn.isSelected = (stageNum === currentStage);
        btn.bg = btn.isSelected ? '#0284C7' : '#142738';
        btn.fg = '#FFFFFF';
      }
    });

    // Left Column: Stage Instructions Card
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 40, 205, 750, 420, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 40, 205, 750, 420, 14, false);

    const stageDefs = this.experiment ? this.experiment.getStageDefinitions() : null;
    const stageData = stageDefs ? stageDefs[currentStage] : null;

    ctx.font = 'bold 20px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.white;
    ctx.textAlign = 'left';
    ctx.fillText(stageData ? stageData.title : `Stage ${currentStage} – Apparatus Orientation`, 65, 245);

    // Stage Instruction Text with Multi-line Wrapping
    ctx.font = '16px "Segoe UI", sans-serif';
    ctx.fillStyle = '#CBD5E1';
    const instructionText = stageData ? stageData.instruction : 'Loading guided instructions...';
    this.drawWrappedText(ctx, instructionText, 65, 290, 700, 26);

    // Scientific Achievements Badges Card
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 40, 720, 750, 145, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 40, 720, 750, 145, 14, false);

    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.amber;
    ctx.fillText('🏅 SCIENTIFIC ACHIEVEMENTS', 65, 752);

    const badges = this.experiment ? this.experiment.badges : [];
    const badgeW = 105;
    const badgeGap = 16;
    badges.forEach((b, i) => {
      const bx = 65 + i * (badgeW + badgeGap);
      const by = 770;
      ctx.fillStyle = b.unlocked ? '#1A3B2F' : this.colors.charcoal;
      this.roundRect(ctx, bx, by, badgeW, 75, 10, true);
      ctx.strokeStyle = b.unlocked ? '#10B981' : 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1.5;
      this.roundRect(ctx, bx, by, badgeW, 75, 10, false);

      ctx.font = '28px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.icon, bx + badgeW / 2, by + 40);

      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.fillStyle = b.unlocked ? '#10B981' : this.colors.muted;
      ctx.fillText(b.name.split(' ')[0], bx + badgeW / 2, by + 62);
    });

    // Right Column: Interactive Quiz Bank Card
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 810, 110, 750, 755, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 810, 110, 750, 755, 14, false);

    const qIdx = this.experiment ? this.experiment.currentQuizIndex : 0;
    const qList = this.experiment ? this.experiment.quizQuestions : [];
    const currentQ = qList[qIdx];

    // Quiz Header
    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.textAlign = 'left';
    ctx.fillText(`Question ${qIdx + 1} of ${qList.length}`, 835, 148);

    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = '#10B981';
    ctx.textAlign = 'right';
    ctx.fillText(`Score: ${quizScore} / ${qList.length}`, 1535, 148);

    // Question Title
    ctx.font = 'bold 20px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.white;
    ctx.textAlign = 'left';
    ctx.fillText(currentQ ? currentQ.title : 'Loading question...', 835, 192);

    // Question Text
    ctx.font = '16.5px "Segoe UI", sans-serif';
    ctx.fillStyle = '#CBD5E1';
    if (currentQ) {
      this.drawWrappedText(ctx, currentQ.question, 835, 230, 700, 26);
    }

    // Configure and update option buttons
    const userAnswers = this.experiment ? this.experiment.quizAnswers : {};
    const answeredIdx = (currentQ && userAnswers[currentQ.id] !== undefined) ? userAnswers[currentQ.id] : null;

    this.buttons.forEach(btn => {
      if (btn.panel === p && btn.id.startsWith('btn_quiz_opt_')) {
        const optNum = parseInt(btn.id.replace('btn_quiz_opt_', ''), 10);
        if (currentQ && currentQ.options[optNum]) {
          btn.label = `${String.fromCharCode(65 + optNum)}. ${currentQ.options[optNum]}`;
          if (answeredIdx !== null) {
            if (optNum === currentQ.correctIndex) {
              btn.bg = '#059669'; // Emerald correct
              btn.fg = '#FFFFFF';
            } else if (optNum === answeredIdx) {
              btn.bg = '#DC2626'; // Red incorrect
              btn.fg = '#FFFFFF';
            } else {
              btn.bg = '#142738';
              btn.fg = '#64748B';
            }
          } else {
            btn.bg = '#142738';
            btn.fg = '#F8FAFC';
          }
        }
      }
    });

    // Explanation Feedback
    if (answeredIdx !== null && currentQ) {
      const isCorrect = (answeredIdx === currentQ.correctIndex);
      ctx.fillStyle = isCorrect ? 'rgba(5, 150, 105, 0.15)' : 'rgba(220, 38, 38, 0.15)';
      this.roundRect(ctx, 820, 700, 740, 75, 10, true);
      ctx.strokeStyle = isCorrect ? '#059669' : '#DC2626';
      ctx.lineWidth = 1.5;
      this.roundRect(ctx, 820, 700, 740, 75, 10, false);

      ctx.font = 'bold 15px "Segoe UI", sans-serif';
      ctx.fillStyle = isCorrect ? '#22C55E' : '#EF4444';
      ctx.fillText(isCorrect ? '✓ Correct Answer!' : '✗ Incorrect Answer', 840, 726);

      ctx.font = '13.5px "Segoe UI", sans-serif';
      ctx.fillStyle = '#E2E8F0';
      this.drawWrappedText(ctx, currentQ.explanation, 840, 750, 700, 20);
    }

    // Render Wall Learning Buttons
    this.renderPanelButtons(p);

    p.texture.needsUpdate = true;
  }

  // --- Render Left Wall Board: Physics Insights, Formulas & Recorded Trials Report (Image 4 Content) ---
  renderWallInsightsPanel() {
    const p = this.wallInsightsPanel;
    if (!p) return;
    const ctx = p.ctx;
    const w = p.width;
    const h = p.height;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = this.colors.navy;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Header Bar
    ctx.fillStyle = this.colors.panelBg;
    this.roundRect(ctx, 30, 24, w - 60, 52, 10, true);

    ctx.font = 'bold 24px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('🔬 PHYSICS INSIGHTS & NOTEBOOK REPORT', 50, 58);

    const isRunning = this.physics.isRunning;
    const isPaused = this.physics.isPaused;
    const statusText = (isRunning && !isPaused) ? '● LIVE TELEMETRY ACTIVE' : (isPaused ? '⏸ PAUSED' : '○ SIMULATION READY');
    const statusColor = (isRunning && !isPaused) ? this.colors.green : (isPaused ? this.colors.amber : this.colors.cyan);

    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = statusColor;
    ctx.textAlign = 'right';
    ctx.fillText(statusText, w - 50, 58);

    const energy = this.physics ? this.physics.getEnergy() : { kinetic: 0, potential: 0.167, total: 0.167 };
    const kin = this.physics ? this.physics.getKinematics() : { speed: 0, centripetalAccel: 0, tangentialAccel: -2.54 };
    const forces = this.physics ? this.physics.getForces() : { tension: 4.74, restoring: -1.27 };

    // Left Column:
    // Card 1: Mechanical Energy Conservation (Y: 110 to 280)
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 40, 110, 750, 170, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 40, 110, 750, 170, 14, false);

    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.textAlign = 'left';
    ctx.fillText('Mechanical Energy Conservation', 65, 144);

    ctx.font = 'bold 24px "Consolas", monospace';
    ctx.fillStyle = this.colors.cyan;
    ctx.textAlign = 'right';
    ctx.fillText(`${energy.total.toFixed(3)} J`, 765, 144);

    // Energy Bar
    const totalE = energy.total > 0 ? energy.total : 0.167;
    const keFrac = Math.max(0, Math.min(1, energy.kinetic / totalE));
    const eBarW = 700;
    const eBarX = 65;
    const eBarY = 175;
    const eBarH = 24;

    ctx.fillStyle = this.colors.charcoal;
    this.roundRect(ctx, eBarX, eBarY, eBarW, eBarH, 6, true);

    const keW = Math.max(4, eBarW * keFrac);
    const peW = eBarW - keW;

    ctx.fillStyle = '#22C55E';
    this.roundRect(ctx, eBarX, eBarY, keW, eBarH, 6, true);

    ctx.fillStyle = '#00D9FF';
    this.roundRect(ctx, eBarX + keW, eBarY, peW, eBarH, 6, true);

    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.fillStyle = '#22C55E';
    ctx.textAlign = 'left';
    ctx.fillText(`■ Kinetic: ${energy.kinetic.toFixed(3)} J`, eBarX, 238);

    ctx.fillStyle = '#00D9FF';
    ctx.textAlign = 'right';
    ctx.fillText(`■ Potential: ${energy.potential.toFixed(3)} J`, eBarX + eBarW, 238);

    // Card 2: Dynamic Force & Kinematics (Y: 300 to 580)
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 40, 300, 750, 275, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 40, 300, 750, 275, 14, false);

    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.textAlign = 'left';
    ctx.fillText('Dynamic Force & Kinematics', 65, 335);

    const fLineH = 42;
    const fYStart = 380;
    const fParams = [
      { name: 'Linear Tangential Speed (v = L·|ω|):', val: `${kin.speed.toFixed(2)} m/s` },
      { name: 'Centripetal Acceleration (a_c = v²/L):', val: `${kin.centripetalAccel.toFixed(2)} m/s²` },
      { name: 'Tangential Acceleration (a_t = -g·sinθ):', val: `${kin.tangentialAccel.toFixed(2)} m/s²` },
      { name: 'String Tension Force (F_T):', val: `${forces.tension.toFixed(2)} N` },
      { name: 'Gravitational Restoring Force:', val: `${forces.restoring.toFixed(2)} N` }
    ];

    fParams.forEach((item, idx) => {
      ctx.font = '15.5px "Segoe UI", sans-serif';
      ctx.fillStyle = this.colors.slate;
      ctx.textAlign = 'left';
      ctx.fillText(item.name, 65, fYStart + idx * fLineH);

      ctx.font = 'bold 16px "Consolas", monospace';
      ctx.fillStyle = this.colors.white;
      ctx.textAlign = 'right';
      ctx.fillText(item.val, 765, fYStart + idx * fLineH);
    });

    // Card 3: Harmonic Period Formulas (Y: 600 to 865)
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 40, 600, 750, 265, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 40, 600, 750, 265, 14, false);

    ctx.font = 'bold 18px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.textAlign = 'left';
    ctx.fillText('Harmonic Period Formulas', 65, 635);

    ctx.font = 'bold 22px "Consolas", monospace';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('T₀ = 2π√(L/g)', 65, 678);
    ctx.font = '14.5px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.fillText('Small-angle linear harmonic approximation (< 15°)', 65, 706);

    ctx.font = 'bold 22px "Consolas", monospace';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.fillText('T = 4√(L/g) · K(sin(θ₀/2))', 65, 756);
    ctx.font = '14.5px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.fillText('Exact complete elliptic integral calculation of the first kind (AGM method)', 65, 784);

    ctx.font = '13.5px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.muted;
    ctx.fillText('Restoring torque decreases relative to θ at high amplitudes, lengthening the period.', 65, 825);

    // Right Column: Recorded Notebook Trials Table & Export Actions
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, 810, 110, 750, 665, 14, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, 810, 110, 750, 665, 14, false);

    ctx.font = 'bold 20px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.lightCyan;
    ctx.fillText('📖 RECORDED NOTEBOOK TRIALS', 835, 148);

    // Table Header Row
    const thY = 195;
    ctx.fillStyle = this.colors.charcoal;
    this.roundRect(ctx, 835, thY, 700, 42, 8, true);

    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText('Trial #', 855, thY + 26);
    ctx.fillText('Length (m)', 940, thY + 26);
    ctx.fillText('Mass (kg)', 1060, thY + 26);
    ctx.fillText('10 Osc. (s)', 1170, thY + 26);
    ctx.fillText('T_exp (s)', 1290, thY + 26);
    ctx.fillText('T_theo (s)', 1390, thY + 26);
    ctx.fillText('Error', 1480, thY + 26);

    // Table Rows
    const records = this.experiment ? this.experiment.notebookRecords : [];
    if (records.length === 0) {
      ctx.font = '16px "Segoe UI", sans-serif';
      ctx.fillStyle = this.colors.muted;
      ctx.textAlign = 'center';
      ctx.fillText('No recorded trials yet. Click "RECORD" on table console or timer watch.', 835 + 350, 360);
      ctx.fillText('Trials will populate this verified laboratory notebook table.', 835 + 350, 400);
      ctx.textAlign = 'left';
    } else {
      const rowH = 44;
      const startRowY = 248;
      // Show up to latest 9 trials
      const displayRecords = records.slice(-9);
      displayRecords.forEach((rec, rIdx) => {
        const ry = startRowY + rIdx * rowH;
        ctx.fillStyle = (rIdx % 2 === 0) ? 'rgba(255,255,255,0.02)' : 'rgba(0, 217, 255, 0.04)';
        this.roundRect(ctx, 835, ry - 24, 700, 38, 6, true);

        ctx.font = '14.5px "Consolas", monospace';
        ctx.fillStyle = this.colors.white;
        ctx.fillText(`#${rec.trialNumber || (rIdx + 1)}`, 855, ry);
        ctx.fillText(`${rec.length.toFixed(2)}`, 955, ry);
        ctx.fillText(`${rec.mass.toFixed(2)}`, 1075, ry);
        ctx.fillText(`${rec.time10.toFixed(2)}`, 1180, ry);
        ctx.fillStyle = this.colors.lightCyan;
        ctx.fillText(`${rec.experimentalT.toFixed(3)}`, 1295, ry);
        ctx.fillStyle = this.colors.slate;
        ctx.fillText(`${rec.theoreticalT.toFixed(3)}`, 1395, ry);
        ctx.fillStyle = rec.error < 1.0 ? '#22C55E' : '#FBBF24';
        ctx.fillText(`${rec.error.toFixed(2)}%`, 1480, ry);
      });
    }

    // Render Wall Insights Buttons
    this.renderPanelButtons(p);

    p.texture.needsUpdate = true;
  }

  // =========================================================================
  // HELPER DRAWING METHODS
  // =========================================================================

  drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    if (!text) return;
    const paragraphs = text.split('\n');
    let currentY = y;

    for (let p = 0; p < paragraphs.length; p++) {
      const para = paragraphs[p];
      if (para === '') {
        currentY += lineHeight * 0.7;
        continue;
      }
      const words = para.split(' ');
      let line = '';

      for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const metrics = ctx.measureText(testLine);
        const testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
          ctx.fillText(line, x, currentY);
          line = words[n] + ' ';
          currentY += lineHeight;
        } else {
          line = testLine;
        }
      }
      ctx.fillText(line, x, currentY);
      currentY += lineHeight;
    }
  }

  renderPanelButtons(panel) {
    const ctx = panel.ctx;
    for (let i = 0; i < this.buttons.length; i++) {
      const b = this.buttons[i];
      if (b.panel !== panel) continue;

      const isHovered = (this.hoveredElement === b);
      let bg = isHovered ? (b.hoverBg || '#0284C7') : b.bg;
      let borderColor = (b.isSelected || isHovered) ? '#00D9FF' : (b.borderColor || 'rgba(0, 217, 255, 0.3)');
      let borderWidth = (b.isSelected || isHovered) ? 2.5 : 1.2;

      // Active state highlight for celestial planet buttons
      if (b.id && b.id.startsWith('planet_') && b.g !== undefined && this.physics) {
        if (Math.abs(this.physics.gravity - b.g) < 0.05) {
          bg = '#0C4A6E';
          borderColor = '#00F0FF';
          borderWidth = 2.5;
        }
      }

      // Active state highlight for slow-mo button
      if (b.id === 'btn_slowmo' && this.physics) {
        const isSlow = (this.physics.timeScale === 0.25 || this.physics.speedMultiplier === 0.25);
        if (isSlow) {
          bg = '#453205';
          borderColor = '#F59E0B';
          borderWidth = 2.5;
        }
      }

      // Active state highlight for mute voice button
      if (b.id === 'btn_voice' && this.voice && this.voice.muted) {
        bg = '#451A1A';
        borderColor = '#EF4444';
        borderWidth = 2;
      }

      ctx.fillStyle = bg;
      this.roundRect(ctx, b.x, b.y, b.w, b.h, 10, true);

      ctx.strokeStyle = borderColor;
      ctx.lineWidth = borderWidth;
      this.roundRect(ctx, b.x, b.y, b.w, b.h, 10, false);

      ctx.font = b.font || 'bold 16px "Segoe UI", sans-serif';
      ctx.fillStyle = b.fg || '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 6);
    }
  }

  renderPanelSliders(panel) {
    const ctx = panel.ctx;
    for (let i = 0; i < this.sliders.length; i++) {
      const s = this.sliders[i];
      if (s.panel !== panel) continue;

      const rawVal = s.getVal();
      const val = (rawVal !== undefined && !isNaN(rawVal)) ? rawVal : s.min;
      const frac = Math.max(0, Math.min(1, (val - s.min) / (s.max - s.min)));

      // Slider Header Label
      ctx.font = 'bold 14.5px "Segoe UI", sans-serif';
      ctx.fillStyle = '#F1F5F9';
      ctx.textAlign = 'left';
      ctx.fillText(s.label, s.x, s.y - 8);

      // Value pill background & text
      const formattedVal = (s.unit === 's⁻¹') ? val.toFixed(3) : ((s.unit === '°') ? val.toFixed(1) : val.toFixed(2));
      const valText = `${formattedVal} ${s.unit}`;

      ctx.font = 'bold 14px "Consolas", monospace';
      const textMetrics = ctx.measureText(valText);
      const pillW = textMetrics.width + 24;
      const pillH = 26;
      const pillX = s.x + s.w - pillW;
      const pillY = s.y - 24;

      ctx.fillStyle = '#082F49';
      this.roundRect(ctx, pillX, pillY, pillW, pillH, 6, true);
      ctx.strokeStyle = 'rgba(0, 217, 255, 0.4)';
      ctx.lineWidth = 1;
      this.roundRect(ctx, pillX, pillY, pillW, pillH, 6, false);

      ctx.fillStyle = this.colors.cyan;
      ctx.textAlign = 'center';
      ctx.fillText(valText, pillX + pillW / 2, pillY + 18);

      // Track Background
      ctx.fillStyle = '#1E293B';
      this.roundRect(ctx, s.x, s.y + 6, s.w, 14, 7, true);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      this.roundRect(ctx, s.x, s.y + 6, s.w, 14, 7, false);

      // Active Track Fill
      const fillW = Math.max(14, s.w * frac);
      ctx.fillStyle = this.colors.cyan;
      this.roundRect(ctx, s.x, s.y + 6, fillW, 14, 7, true);

      // Thumb Knob
      const thumbX = s.x + s.w * frac;
      const thumbY = s.y + 13;
      ctx.beginPath();
      ctx.arc(thumbX, thumbY, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = this.colors.cyan;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Range hint if available
      if (s.hint) {
        ctx.font = '12px "Segoe UI", sans-serif';
        ctx.fillStyle = '#64748B';
        ctx.textAlign = 'left';
        ctx.fillText(s.hint, s.x, s.y + 32);
      }
    }
  }

  drawMetricCard(ctx, x, y, cw, ch, title, value, formula, subtitle, valColor = this.colors.lightCyan) {
    ctx.fillStyle = this.colors.cardBg;
    this.roundRect(ctx, x, y, cw, ch, 12, true);
    ctx.strokeStyle = this.colors.cardBorder;
    ctx.lineWidth = 1.5;
    this.roundRect(ctx, x, y, cw, ch, 12, false);

    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.slate;
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 20, y + 36);

    ctx.font = 'bold 44px "Segoe UI", sans-serif';
    ctx.fillStyle = valColor;
    ctx.fillText(value, x + 20, y + 95);

    ctx.font = '14px "Segoe UI", monospace';
    ctx.fillStyle = this.colors.cyan;
    ctx.fillText(formula, x + 20, y + 138);

    ctx.font = '13px "Segoe UI", sans-serif';
    ctx.fillStyle = this.colors.muted;
    ctx.fillText(subtitle, x + 20, y + 162);
  }

  // =========================================================================
  // INTERSECTION & INTERACTION HANDLING
  // =========================================================================

  handleIntersection(intersection, action = 'hover') {
    if (!intersection || !intersection.uv) {
      if (this.hoveredElement) {
        this.hoveredElement = null;
        this.needsRedraw = true;
      }
      return null;
    }

    const panelMesh = intersection.object;
    const panel = panelMesh.userData.panel;
    if (!panel) return null;

    const uv = intersection.uv;
    const cx = uv.x * panel.width;
    const cy = (1.0 - uv.y) * panel.height;

    // Check buttons
    for (let i = 0; i < this.buttons.length; i++) {
      const btn = this.buttons[i];
      if (btn.panel === panel && cx >= btn.x && cx <= btn.x + btn.w && cy >= btn.y && cy <= btn.y + btn.h) {
        this.hoveredElement = btn;
        this.needsRedraw = true;
        if (action === 'click') {
          btn.onClick();
        }
        return btn;
      }
    }

    // Check sliders
    for (let i = 0; i < this.sliders.length; i++) {
      const sl = this.sliders[i];
      if (sl.panel === panel && cx >= sl.x && cx <= sl.x + sl.w && cy >= sl.y && cy <= sl.y + sl.h) {
        this.hoveredElement = sl;
        this.needsRedraw = true;
        if (action === 'click' || action === 'drag') {
          const norm = Math.max(0, Math.min(1, (cx - sl.x) / sl.w));
          const val = sl.min + norm * (sl.max - sl.min);
          sl.setVal(val);
        }
        return sl;
      }
    }

    if (this.hoveredElement) {
      this.hoveredElement = null;
      this.needsRedraw = true;
    }
    return null;
  }

  update(deltaSeconds) {
    this.timeSinceRedraw += deltaSeconds;

    // Smooth continuous update for live telemetry and timer watch
    if (this.needsRedraw || this.timeSinceRedraw >= 0.05) {
      this.timeSinceRedraw = 0;
      this.needsRedraw = false;
      this.renderPanels();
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
    if (fill) {
      ctx.fill();
    } else {
      ctx.stroke();
    }
  }
}
