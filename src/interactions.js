import * as THREE from 'three';

/**
 * PC User Interaction System
 * Handles mouse grabbing of the pendulum bob, constrained circular dragging,
 * 3D UI raycasting, hover highlights, and keyboard shortcuts.
 */
export class Interactions {
  constructor(camera, domElement, pendulumController, physics, stopwatch, ui3d, voice) {
    this.camera = camera;
    this.domElement = domElement;
    this.controller = pendulumController;
    this.physics = physics;
    this.stopwatch = stopwatch;
    this.ui3d = ui3d;
    this.voice = voice;

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(-999, -999);

    // Interaction states
    this.isDraggingBob = false;
    this.isDraggingUI = false;
    this.activeUIElement = null;

    // Swing plane for bob drag projection (passes through pivot, normal = +Z)
    this.swingPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -this.controller.pivotWorldPos.z);
    this.planeIntersection = new THREE.Vector3();

    this.setupEventListeners();
  }

  setupEventListeners() {
    // Pointer move
    window.addEventListener('pointermove', (e) => {
      // Calculate normalized device coordinates (-1 to +1)
      const rect = this.domElement.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (this.isDraggingBob) {
        this.handleBobDrag();
      } else if (this.isDraggingUI && this.activeUIElement) {
        this.handleUIDrag();
      } else {
        this.handleHover();
      }
    });

    // Pointer down
    this.domElement.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return; // Left click only

      this.raycaster.setFromCamera(this.mouse, this.camera);

      // 1. Test bob intersection
      const bobTargets = this.controller.bobComponents;
      const bobHits = this.raycaster.intersectObjects(bobTargets, true);

      if (bobHits.length > 0) {
        this.isDraggingBob = true;
        this.physics.beginDrag();
        this.controller.setHighlight(true);
        if (this.voice) {
          this.voice.playGrab();
          this.voice.playNarration('grab_bob');
        }
        return;
      }

      // 2. Test Timer Button intersection on Table
      if (this.ui3d && this.ui3d.timerButtons && this.ui3d.timerButtons.length > 0) {
        const timerHits = this.raycaster.intersectObjects(this.ui3d.timerButtons, true);
        if (timerHits.length > 0) {
          this.ui3d.clickTimerButton(timerHits[0].object);
          return;
        }
      }

      // 3. Test 3D UI Panel intersection (Table Stands & Wall Boards)
      if (this.ui3d && this.ui3d.interactivePanels) {
        const uiHits = this.raycaster.intersectObjects(this.ui3d.interactivePanels, true);
        if (uiHits.length > 0) {
          const clicked = this.ui3d.handleIntersection(uiHits[0], 'click');
          if (clicked) {
            this.isDraggingUI = true;
            this.activeUIElement = clicked;
          }
        }
      }
    });

    // Pointer up
    window.addEventListener('pointerup', (e) => {
      if (e.button !== 0) return;

      if (this.isDraggingBob) {
        this.isDraggingBob = false;
        this.physics.releaseDrag();
        this.stopwatch.start();
        this.controller.setHighlight(false);
        if (this.voice) {
          this.voice.playRelease();
          this.voice.playNarration('release_bob');
        }
      }

      if (this.isDraggingUI) {
        this.isDraggingUI = false;
        this.activeUIElement = null;
      }
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        this.physics.togglePause();
        if (this.voice) this.voice.playClick();
      } else if (e.code === 'KeyR') {
        this.physics.reset();
        this.stopwatch.reset();
        if (this.voice) this.voice.playClick();
      } else if (e.code === 'KeyE') {
        // Quick release or toggle
        if (this.physics.isRunning) {
          this.physics.reset();
        } else {
          this.physics.start();
          this.stopwatch.start();
        }
      }
    });
  }

  /**
   * Handle hovering over bob or UI elements
   */
  handleHover() {
    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Bob hover
    const bobHits = this.raycaster.intersectObjects(this.controller.bobComponents, true);
    if (bobHits.length > 0) {
      this.controller.setHighlight(true);
      this.domElement.style.cursor = 'grab';
      return;
    } else {
      this.controller.setHighlight(false);
      this.domElement.style.cursor = 'default';
    }

    // Timer buttons hover
    if (this.ui3d && this.ui3d.timerButtons && this.ui3d.timerButtons.length > 0) {
      const timerHits = this.raycaster.intersectObjects(this.ui3d.timerButtons, true);
      if (timerHits.length > 0) {
        this.domElement.style.cursor = 'pointer';
        return;
      }
    }

    // UI Panel hover
    if (this.ui3d && this.ui3d.interactivePanels) {
      const uiHits = this.raycaster.intersectObjects(this.ui3d.interactivePanels, true);
      if (uiHits.length > 0) {
        const hovered = this.ui3d.handleIntersection(uiHits[0], 'hover');
        if (hovered) {
          this.domElement.style.cursor = 'pointer';
          return;
        }
      } else {
        this.ui3d.handleIntersection(null, 'hover');
      }
    }
  }

  /**
   * Handle dragging the bob along its constrained swing plane
   */
  handleBobDrag() {
    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Update swing plane to pass through current pivot Z
    this.swingPlane.setComponents(0, 0, 1, -this.controller.pivotWorldPos.z);

    if (this.raycaster.ray.intersectPlane(this.swingPlane, this.planeIntersection)) {
      const angle = this.controller.calculateAngleFromWorldPos(this.planeIntersection);
      this.physics.updateDrag(angle);
      this.controller.syncAngle();
      this.domElement.style.cursor = 'grabbing';
    }
  }

  /**
   * Handle continuous slider drag on 3D UI
   */
  handleUIDrag() {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    if (this.ui3d && this.ui3d.interactivePanels) {
      const uiHits = this.raycaster.intersectObjects(this.ui3d.interactivePanels, true);
      if (uiHits.length > 0) {
        this.ui3d.handleIntersection(uiHits[0], 'drag');
      }
    }
  }

  update() {
    // Real-time raycast refresh if needed
  }
}
