import * as THREE from 'three';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';

import { SceneManager } from './scene.js';
import { ModelLoader } from './modelLoader.js';
import { PendulumPhysics } from './pendulumPhysics.js';
import { Stopwatch } from './stopwatch.js';
import { PendulumController } from './pendulumController.js';
import { GraphManager } from './graphManager.js';
import { UI3D } from './ui3d.js';
import { CollisionSystem } from './collisionSystem.js';
import { Navigation } from './navigation.js';
import { Interactions } from './interactions.js';
import { XRControls } from './xrControls.js';
import { VoiceNarration } from './voiceNarration.js';
import { ExperimentManager } from './experimentManager.js';

/**
 * Main Application Orchestrator
 * Simple Pendulum – Study of Time Period and Gravity (WebXR Laboratory)
 */
class App {
  constructor() {
    this.clock = new THREE.Clock();
    this.hudUpdateTimer = 0;

    this.init();
  }

  async init() {
    window.app = this;
    console.log('🚀 Initializing Simple Pendulum WebXR Physics Laboratory...');

    // 1. Scene & Renderer Setup
    this.sceneManager = new SceneManager(document.getElementById('canvas-container'));
    const { scene, camera, cameraRig, renderer } = this.sceneManager;

    // 2. Setup VR Button for Meta Quest 3S & WebXR
    this.setupVRButton(renderer);

    // 3. Audio & Voice Narration
    this.voice = new VoiceNarration();

    // 4. Physics Engine & Digital Stopwatch
    this.physics = new PendulumPhysics({
      length: 1.0,
      gravity: 9.81,
      mass: 0.5,
      damping: 0.0,
      initialAngle: 15.0 * Math.PI / 180
    });
    this.stopwatch = new Stopwatch(this.physics);

    // 5. Load and Inspect 3D Laboratory Model
    this.modelLoader = new ModelLoader(scene);
    let modelData = null;

    try {
      this.showDiagnosticToast('Loading 3D Laboratory model...');
      modelData = await this.modelLoader.loadModel(
        '/models/Simple_Pendulum_Modern_Lab(1).glb',
        '/models/Simple_Pendulum_Modern_Lab.glb'
      );
      this.showDiagnosticToast(`Laboratory loaded: ${modelData.diagnostics.meshCount} meshes inspected.`);
    } catch (err) {
      console.error('Fatal: Failed to load laboratory model:', err);
      this.showDiagnosticToast('⚠️ Error loading model. Check console.');
      return;
    }

    // 6. Pendulum Controller (transforms & geometry)
    this.pendulumController = new PendulumController(scene, modelData, this.physics);

    // 7. Live Scientific Graphs (mapped to laboratory wall screen)
    this.graphManager = new GraphManager(this.physics, this.stopwatch, modelData.screenMesh);

    // 8. Experiment Manager & Guided Learning
    this.experimentManager = new ExperimentManager(
      this.physics,
      this.stopwatch,
      this.graphManager,
      this.voice
    );

    // 9. World-Space 3D UI Panels (Table Stands & Wall Boards) + Table Precision Timer
    this.ui3d = new UI3D(
      scene,
      this.physics,
      this.stopwatch,
      this.graphManager,
      this.voice,
      this.experimentManager
    );
    this.ui3d.app = this;
    this.ui3d.initTimerWatch(modelData);

    // 10. Collision System & First-Person Navigation (controlling cameraRig)
    this.collision = new CollisionSystem();
    this.navigation = new Navigation(cameraRig, camera, renderer.domElement, this.collision);

    // 11. PC Mouse & Keyboard Interactions
    this.interactions = new Interactions(
      camera,
      renderer.domElement,
      this.pendulumController,
      this.physics,
      this.stopwatch,
      this.ui3d,
      this.voice
    );

    // 12. Meta Quest 3S WebXR Controllers
    this.xrControls = new XRControls(
      renderer,
      scene,
      cameraRig,
      camera,
      this.pendulumController,
      this.physics,
      this.stopwatch,
      this.ui3d,
      this.collision,
      this.voice
    );

    // 13. Synchronize Desktop HUD
    this.setupDesktopHUD();

    // 14. Start Animation Loop driven by WebXR renderer
    renderer.setAnimationLoop((timestamp, frame) => this.renderLoop(timestamp, frame));

    console.log('✅ Simple Pendulum Laboratory fully operational and ready!');
  }

  setupVRButton(renderer) {
    const vrBtnContainer = document.getElementById('vr-button-container');
    const vrButton = VRButton.createButton(renderer);
    vrBtnContainer.appendChild(vrButton);

    renderer.xr.addEventListener('sessionstart', () => {
      console.log('🕶️ WebXR session started (Meta Quest / Headset mode)');
      document.body.classList.add('in-vr');
    });

    renderer.xr.addEventListener('sessionend', () => {
      console.log('🖥️ WebXR session ended (Desktop mode)');
      document.body.classList.remove('in-vr');
    });
  }

  renderLoop(timestamp, frame) {
    const deltaSeconds = Math.min(0.1, this.clock.getDelta());

    try {
      // 1. Fixed-step Physics Update with Stopwatch step callback
      if (this.physics && this.stopwatch) {
        this.physics.update(deltaSeconds, (pTh, cTh, pOm, cOm, pT, cT, dt) => {
          this.stopwatch.onPhysicsStep(pTh, cTh, pOm, cOm, pT, cT, dt);
        });
      }

      // 2. Synchronize 3D Visual Pendulum
      if (this.pendulumController) {
        this.pendulumController.update();
      }

      // 3. Update Real-time Scientific Graphs
      if (this.graphManager) {
        this.graphManager.update(deltaSeconds);
      }

      // 4. Update 3D World-Space UI Panels (Table Stands & Wall Boards)
      if (this.ui3d) {
        this.ui3d.update(deltaSeconds);
      }

      // 5. Update Navigation & Controls
      if (!this.sceneManager.renderer.xr.isPresenting) {
        if (this.navigation) this.navigation.update(deltaSeconds);
        if (this.interactions) this.interactions.update();
      } else {
        if (this.xrControls) this.xrControls.update(deltaSeconds);
      }

      // 6. Update Desktop HUD telemetry at 20 Hz
      this.hudUpdateTimer += deltaSeconds;
      if (this.hudUpdateTimer >= 0.05) {
        this.hudUpdateTimer = 0;
        this.updateHUDTelemetry();
      }
    } catch (loopErr) {
      console.error('Error in renderLoop sub-update:', loopErr);
    }

    // 7. Render 3D Scene (Always renders, even if a UI calculation errored)
    this.sceneManager.renderer.render(this.sceneManager.scene, this.sceneManager.camera);
  }

  setupDesktopHUD() {
    // Teleport Stations
    document.getElementById('btn-station-bench')?.addEventListener('click', () => {
      this.navigation.teleportTo('bench');
    });
    document.getElementById('btn-station-leftkiosk')?.addEventListener('click', () => {
      this.navigation.teleportTo('leftKiosk');
    });
    document.getElementById('btn-station-rightkiosk')?.addEventListener('click', () => {
      this.navigation.teleportTo('rightKiosk');
    });
    document.getElementById('btn-station-leftwall')?.addEventListener('click', () => {
      this.navigation.teleportTo('leftWall');
    });
    document.getElementById('btn-station-rightwall')?.addEventListener('click', () => {
      this.navigation.teleportTo('rightWall');
    });
    document.getElementById('btn-station-graph')?.addEventListener('click', () => {
      this.navigation.teleportTo('graphWall');
    });
    document.getElementById('btn-station-overview')?.addEventListener('click', () => {
      this.navigation.teleportTo('overview');
    });

    // Audio & Fullscreen
    document.getElementById('btn-audio-toggle')?.addEventListener('click', () => {
      const muted = this.voice.toggleMute();
      const el = document.getElementById('btn-audio-toggle');
      if (el) el.textContent = muted ? '🔇 Unmute' : '🔊 Voice';
    });

    document.getElementById('btn-replay-narration')?.addEventListener('click', () => {
      this.voice.replayLast();
    });

    document.getElementById('btn-fullscreen')?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });

    // CSV & Certificate Modal handlers
    const certModal = document.getElementById('certificate-modal');
    document.getElementById('btn-open-certificate')?.addEventListener('click', () => {
      if (certModal) certModal.style.display = 'flex';
    });

    document.getElementById('btn-cancel-certificate')?.addEventListener('click', () => {
      if (certModal) certModal.style.display = 'none';
    });

    document.getElementById('btn-download-certificate')?.addEventListener('click', () => {
      const name = document.getElementById('student-name-input')?.value.trim() || 'Physics Researcher';
      this.experimentManager.generateCertificate(name);
      if (certModal) certModal.style.display = 'none';
    });
  }

  setupGuidedStagesUI() {
    const stageTabs = document.querySelectorAll('.stage-tab');
    stageTabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        const stageNum = parseInt(e.currentTarget.dataset.stage);
        this.selectStage(stageNum);
      });
    });

    document.getElementById('btn-prev-stage')?.addEventListener('click', () => {
      this.experimentManager.prevStage();
      this.selectStage(this.experimentManager.currentStage);
    });

    document.getElementById('btn-next-stage')?.addEventListener('click', () => {
      this.experimentManager.nextStage();
      this.selectStage(this.experimentManager.currentStage);
    });

    // Quiz Question Navigation
    document.getElementById('btn-quiz-prev')?.addEventListener('click', () => {
      if (this.experimentManager.currentQuizIndex > 0) {
        this.experimentManager.currentQuizIndex--;
        this.renderQuizUI(this.experimentManager.currentQuizIndex);
      }
    });

    document.getElementById('btn-quiz-next')?.addEventListener('click', () => {
      if (this.experimentManager.currentQuizIndex < this.experimentManager.quizQuestions.length - 1) {
        this.experimentManager.currentQuizIndex++;
        this.renderQuizUI(this.experimentManager.currentQuizIndex);
      }
    });

    this.selectStage(1);
    this.renderQuizUI(0);
  }

  selectStage(stageNum) {
    this.experimentManager.setStage(stageNum);

    document.querySelectorAll('.stage-tab').forEach(tab => {
      tab.classList.toggle('active', parseInt(tab.dataset.stage) === stageNum);
    });

    const def = this.experimentManager.stageDefinitions[stageNum];
    if (def) {
      const elInd = document.getElementById('stage-indicator');
      if (elInd) elInd.textContent = `Stage ${stageNum} / 6`;
      const elTitle = document.getElementById('stage-title');
      if (elTitle) elTitle.textContent = def.title;
      const elInst = document.getElementById('stage-instruction');
      if (elInst) elInst.textContent = def.instruction;
    }

    if (this.ui3d) {
      this.ui3d.needsRedraw = true;
    }
  }

  renderQuizUI(qIndex) {
    if (this.ui3d) {
      this.ui3d.needsRedraw = true;
    }

    const q = this.experimentManager.quizQuestions[qIndex];
    if (!q) return;

    const counter = document.getElementById('quiz-question-counter');
    if (counter) counter.textContent = `Question ${qIndex + 1} of ${this.experimentManager.quizQuestions.length}`;

    // Calculate score
    let correct = 0;
    this.experimentManager.quizQuestions.forEach(item => {
      if (this.experimentManager.quizAnswers[item.id] === item.correctIndex) correct++;
    });
    const scoreEl = document.getElementById('quiz-score-badge');
    if (scoreEl) scoreEl.textContent = `Score: ${correct} / ${this.experimentManager.quizQuestions.length}`;

    const titleEl = document.getElementById('quiz-question-title');
    if (titleEl) titleEl.textContent = q.title;
    const textEl = document.getElementById('quiz-question-text');
    if (textEl) textEl.textContent = q.question;

    const container = document.getElementById('quiz-options-container');
    if (!container) return;
    container.innerHTML = '';
    const feedback = document.getElementById('quiz-feedback');

    const previouslyAnswered = this.experimentManager.quizAnswers[q.id];
    if (previouslyAnswered !== undefined && feedback) {
      feedback.style.display = 'block';
      const isCorrect = previouslyAnswered === q.correctIndex;
      feedback.style.color = isCorrect ? 'var(--color-green)' : 'var(--color-amber)';
      feedback.textContent = (isCorrect ? '✓ Correct! ' : '✗ Note: ') + q.explanation;
    } else if (feedback) {
      feedback.style.display = 'none';
    }

    q.options.forEach((opt, idx) => {
      const btn = document.createElement('div');
      btn.className = 'quiz-option';
      if (previouslyAnswered !== undefined) {
        if (idx === q.correctIndex) btn.classList.add('correct');
        else if (idx === previouslyAnswered) btn.classList.add('incorrect');
      }
      btn.textContent = opt;

      btn.addEventListener('click', () => {
        const result = this.experimentManager.submitQuizAnswer(q.id, idx);
        Array.from(container.children).forEach((child, cIdx) => {
          child.classList.remove('correct', 'incorrect');
          if (cIdx === q.correctIndex) child.classList.add('correct');
          else if (cIdx === idx) child.classList.add('incorrect');
        });

        if (feedback) {
          feedback.style.display = 'block';
          feedback.style.color = result.isCorrect ? 'var(--color-green)' : 'var(--color-amber)';
          feedback.textContent = (result.isCorrect ? '✓ Correct! ' : '✗ Note: ') + result.explanation;
        }

        // Update score badge
        let curCorrect = 0;
        this.experimentManager.quizQuestions.forEach(item => {
          if (this.experimentManager.quizAnswers[item.id] === item.correctIndex) curCorrect++;
        });
        const badge = document.getElementById('quiz-score-badge');
        if (badge) badge.textContent = `Score: ${curCorrect} / ${this.experimentManager.quizQuestions.length}`;

        this.renderBadgesUI();
        if (this.ui3d) {
          this.ui3d.needsRedraw = true;
        }
      });
      container.appendChild(btn);
    });
  }

  renderBadgesUI() {
    const container = document.getElementById('badges-container');
    if (!container) return;
    container.innerHTML = '';

    this.experimentManager.badges.forEach(b => {
      const div = document.createElement('div');
      div.className = `badge-item ${b.unlocked ? 'unlocked' : ''}`;
      div.textContent = b.icon;
      div.title = `${b.name}: ${b.desc} (${b.unlocked ? 'Unlocked' : 'Locked'})`;
      container.appendChild(div);
    });
  }

  updateNotebookTable() {
    const tbody = document.getElementById('notebook-tbody');
    if (!tbody) return;
    const records = this.experimentManager.notebookRecords;

    if (records.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="color: var(--color-muted); padding: 8px;">No recorded trials yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = '';
    records.slice(-6).forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${r.length.toFixed(2)}</td>
        <td>${r.time10.toFixed(2)}s</td>
        <td style="color: var(--color-light-cyan); font-weight: bold;">${r.experimentalT.toFixed(3)}s</td>
        <td>${r.theoreticalT.toFixed(3)}s</td>
        <td style="color: ${r.error < 1.0 ? 'var(--color-green)' : 'var(--color-amber)'}">${r.error.toFixed(2)}%</td>
      `;
      tbody.appendChild(tr);
    });

    this.renderBadgesUI();
  }

  updateHUDTelemetry() {
    const telemetry = this.stopwatch.getTelemetry();

    // Bottom HUD Bar (Always active and visible)
    const elElapsed = document.getElementById('hud-elapsed');
    if (elElapsed) elElapsed.textContent = `${telemetry.elapsedTime} s`;
    const elOsc = document.getElementById('hud-oscillations');
    if (elOsc) elOsc.textContent = `${telemetry.oscillationCount} / 10`;
    const elTime10 = document.getElementById('hud-time10');
    if (elTime10) elTime10.textContent = `${telemetry.timeFor10Oscillations} s`;
    const elTexp = document.getElementById('hud-texp');
    if (elTexp) elTexp.textContent = `${telemetry.experimentalPeriod} s`;
    const elTtheo = document.getElementById('hud-ttheo');
    if (elTtheo) elTtheo.textContent = `${telemetry.theoreticalPeriod} s`;
    const elErr = document.getElementById('hud-error');
    if (elErr) elErr.textContent = `${telemetry.percentageError} %`;
    const elAngle = document.getElementById('hud-angle');
    if (elAngle) elAngle.textContent = `${telemetry.thetaDeg}°`;

    const statusEl = document.getElementById('sim-status');
    if (statusEl) {
      if (this.physics.isDragging) {
        statusEl.textContent = 'DRAGGING';
        statusEl.style.color = 'var(--color-cyan)';
      } else if (this.physics.isRunning) {
        statusEl.textContent = this.physics.isPaused ? 'PAUSED' : 'RUNNING';
        statusEl.style.color = this.physics.isPaused ? 'var(--color-amber)' : 'var(--color-green)';
      } else {
        statusEl.textContent = 'READY';
        statusEl.style.color = 'var(--color-cyan)';
      }
    }

    // Dynamic Kinematics & Energy calculation
    const ke = this.physics.getKineticEnergy();
    const pe = this.physics.getPotentialEnergy();
    const totalE = ke + pe;

    const elTotalE = document.getElementById('card-energy-total');
    if (elTotalE) elTotalE.textContent = `${totalE.toFixed(3)} J`;
    const elValKe = document.getElementById('val-energy-ke');
    if (elValKe) elValKe.textContent = `${ke.toFixed(3)} J`;
    const elValPe = document.getElementById('val-energy-pe');
    if (elValPe) elValPe.textContent = `${pe.toFixed(3)} J`;

    const keRatio = totalE > 1e-4 ? Math.max(0, Math.min(100, (ke / totalE) * 100)) : 0;
    const peRatio = 100 - keRatio;

    const barKe = document.getElementById('bar-energy-ke');
    if (barKe) barKe.style.width = `${keRatio.toFixed(1)}%`;
    const barPe = document.getElementById('bar-energy-pe');
    if (barPe) barPe.style.width = `${peRatio.toFixed(1)}%`;

    const L = this.physics.length;
    const g = this.physics.gravity;
    const m = this.physics.mass;
    const theta = this.physics.theta;
    const omega = this.physics.omega;

    const speed = L * Math.abs(omega);
    const ac = (speed * speed) / L;
    const at = -g * Math.sin(theta);
    const tension = m * (g * Math.cos(theta) + L * omega * omega);
    const restoring = -m * g * Math.sin(theta);

    const dynSpeed = document.getElementById('dyn-speed');
    if (dynSpeed) dynSpeed.textContent = `${speed.toFixed(2)} m/s`;
    const dynAc = document.getElementById('dyn-ac');
    if (dynAc) dynAc.textContent = `${ac.toFixed(2)} m/s²`;
    const dynAt = document.getElementById('dyn-at');
    if (dynAt) dynAt.textContent = `${at.toFixed(2)} m/s²`;
    const dynTension = document.getElementById('dyn-tension');
    if (dynTension) dynTension.textContent = `${Math.max(0, tension).toFixed(2)} N`;
    const dynRestoring = document.getElementById('dyn-restoring');
    if (dynRestoring) dynRestoring.textContent = `${restoring.toFixed(2)} N`;

    this.updateNotebookTable();
  }

  showDiagnosticToast(msg) {
    const toast = document.getElementById('diagnostic-toast');
    const text = document.getElementById('diagnostic-text');
    if (toast && text) {
      toast.style.display = 'block';
      text.textContent = msg;
      setTimeout(() => {
        toast.style.display = 'none';
      }, 5000);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__labApp = new App();
});
