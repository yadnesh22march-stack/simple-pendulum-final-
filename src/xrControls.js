import * as THREE from 'three';

/**
 * Meta Quest 3S WebXR Integration
 * Handles Quest Touch controllers, raycasting, grip bob grabbing,
 * haptic pulses, thumbstick smooth locomotion, snap turning, and 3D UI selection.
 */
export class XRControls {
  constructor(renderer, scene, cameraRig, camera, pendulumController, physics, stopwatch, ui3d, collisionSystem, voice) {
    this.renderer = renderer;
    this.scene = scene;
    this.cameraRig = cameraRig;
    this.camera = camera;
    this.pendulumController = pendulumController;
    this.physics = physics;
    this.stopwatch = stopwatch;
    this.ui3d = ui3d;
    this.collision = collisionSystem;
    this.voice = voice;

    this.controllers = [];
    this.controllerGrips = [];
    this.raycaster = new THREE.Raycaster();

    // Interaction states
    this.grabbingController = null;
    this.activeSlider = null;
    this.activeSliderController = null;

    // Snap turn state
    this.canSnapTurn = true;
    this.snapAngle = Math.PI / 4; // 45 degrees

    // Swing plane for VR grabbing projection
    this.swingPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -this.pendulumController.pivotWorldPos.z);
    this.planeIntersection = new THREE.Vector3();

    // Setup WebXR Controllers
    this.setupControllers();
  }

  setupControllers() {
    for (let i = 0; i < 2; i++) {
      const controller = this.renderer.xr.getController(i);
      controller.userData.index = i;
      this.cameraRig.add(controller);
      this.controllers.push(controller);

      // Visual ray line
      const rayGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -3.0)
      ]);
      const rayMat = new THREE.LineBasicMaterial({
        color: 0x00D9FF,
        transparent: true,
        opacity: 0.6
      });
      const rayLine = new THREE.Line(rayGeo, rayMat);
      rayLine.name = 'controller_ray';
      controller.add(rayLine);
      controller.userData.rayLine = rayLine;

      // Reticle point at tip
      const reticleGeo = new THREE.SphereGeometry(0.012, 16, 16);
      const reticleMat = new THREE.MeshBasicMaterial({ color: 0x7DEBFF });
      const reticle = new THREE.Mesh(reticleGeo, reticleMat);
      reticle.position.set(0, 0, -3.0);
      controller.add(reticle);
      controller.userData.reticle = reticle;

      // Grip controller model representation
      const grip = this.renderer.xr.getControllerGrip(i);
      const gripGeo = new THREE.BoxGeometry(0.04, 0.05, 0.12);
      const gripMat = new THREE.MeshStandardMaterial({ color: 0x263746, roughness: 0.5, metalness: 0.5 });
      const gripMesh = new THREE.Mesh(gripGeo, gripMat);
      grip.add(gripMesh);
      this.cameraRig.add(grip);
      this.controllerGrips.push(grip);

      // Event listeners: Trigger (Select) for UI
      controller.addEventListener('selectstart', (e) => this.onSelectStart(e.target));
      controller.addEventListener('selectend', (e) => this.onSelectEnd(e.target));

      // Event listeners: Grip (Squeeze) for Bob Grabbing
      controller.addEventListener('squeezestart', (e) => this.onSqueezeStart(e.target));
      controller.addEventListener('squeezeend', (e) => this.onSqueezeEnd(e.target));
    }
  }

  /**
   * Trigger Haptic Feedback on Quest Touch Controller
   */
  triggerHaptic(controller, intensity = 0.5, durationMs = 50) {
    const session = this.renderer.xr.getSession();
    if (!session) return;

    const source = session.inputSources[controller.userData.index];
    if (source && source.gamepad && source.gamepad.hapticActuators && source.gamepad.hapticActuators[0]) {
      try {
        source.gamepad.hapticActuators[0].pulse(intensity, durationMs);
      } catch (e) { }
    }
  }

  /**
   * Controller Trigger Pressed: Click 3D UI
   */
  onSelectStart(controller) {
    this.updateRaycaster(controller);

    // 1. Check Timer Buttons on table
    if (this.ui3d && this.ui3d.timerButtons && this.ui3d.timerButtons.length > 0) {
      const timerHits = this.raycaster.intersectObjects(this.ui3d.timerButtons, true);
      if (timerHits.length > 0) {
        this.ui3d.clickTimerButton(timerHits[0].object);
        this.triggerHaptic(controller, 0.7, 50);
        return;
      }
    }

    // 2. Check 3D UI Panels (Table Stands & Wall Boards)
    if (this.ui3d && this.ui3d.interactivePanels) {
      const hits = this.raycaster.intersectObjects(this.ui3d.interactivePanels, true);
      if (hits.length > 0) {
        const item = this.ui3d.handleIntersection(hits[0], 'click');
        if (item) {
          this.triggerHaptic(controller, 0.6, 60);
          if (item.min !== undefined) {
            // Slider active
            this.activeSlider = item;
            this.activeSliderController = controller;
          }
        }
      }
    }
  }

  onSelectEnd(controller) {
    if (this.activeSliderController === controller) {
      this.activeSlider = null;
      this.activeSliderController = null;
    }
  }

  /**
   * Controller Grip Pressed: Grab Pendulum Bob
   */
  onSqueezeStart(controller) {
    // Check if controller ray or controller tip is near the bob
    const bobWorldPos = this.pendulumController.getBobWorldPosition();
    const controllerWorldPos = new THREE.Vector3();
    controller.getWorldPosition(controllerWorldPos);

    const dist = controllerWorldPos.distanceTo(bobWorldPos);

    // Also check raycast intersection
    this.updateRaycaster(controller);
    const hits = this.raycaster.intersectObjects(this.pendulumController.bobComponents, true);

    if (dist < 0.45 || hits.length > 0) {
      this.grabbingController = controller;
      this.physics.beginDrag();
      this.pendulumController.setHighlight(true);
      this.triggerHaptic(controller, 0.7, 70);
      if (this.voice) {
        this.voice.playGrab();
        this.voice.playNarration('grab_bob');
      }
    }
  }

  /**
   * Controller Grip Released: Release Pendulum Bob
   */
  onSqueezeEnd(controller) {
    if (this.grabbingController === controller) {
      this.grabbingController = null;
      this.physics.releaseDrag();
      this.stopwatch.start();
      this.pendulumController.setHighlight(false);
      this.triggerHaptic(controller, 0.9, 90);
      if (this.voice) {
        this.voice.playRelease();
        this.voice.playNarration('release_bob');
      }
    }
  }

  updateRaycaster(controller) {
    const tempMatrix = new THREE.Matrix4();
    tempMatrix.identity().extractRotation(controller.matrixWorld);

    this.raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
    this.raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
  }

  /**
   * Per-frame XR update: handles thumbstick movement, snapping, and dragging
   */
  update(deltaSeconds) {
    const session = this.renderer.xr.getSession();
    if (!session) return;

    // Camera forward & right projected onto the horizontal floor plane (XZ)
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    camDir.y = 0;
    if (camDir.lengthSq() > 0.001) {
      camDir.normalize();
    } else {
      camDir.set(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.cameraRig.rotation.y);
    }
    const camRight = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();

    // Walking speed: 2.5 m/s (fluid, comfortable, VR nausea-free)
    const moveSpeed = 2.5 * deltaSeconds;

    // Check controllers
    for (let i = 0; i < session.inputSources.length; i++) {
      const source = session.inputSources[i];
      if (!source || !source.gamepad) continue;

      const gamepad = source.gamepad;
      const handedness = source.handedness; // 'left' | 'right' | 'none'
      const axes = gamepad.axes;

      // Robust thumbstick axis extraction:
      // In WebXR, thumbstick can map to axes [2, 3] or [0, 1] depending on browser/hardware
      let thumbX = 0;
      let thumbY = 0;

      if (axes.length >= 4) {
        if (Math.abs(axes[2]) > 0.08 || Math.abs(axes[3]) > 0.08) {
          thumbX = axes[2];
          thumbY = axes[3];
        } else if (Math.abs(axes[0]) > 0.08 || Math.abs(axes[1]) > 0.08) {
          thumbX = axes[0];
          thumbY = axes[1];
        }
      } else if (axes.length >= 2) {
        thumbX = axes[0];
        thumbY = axes[1];
      }

      // Deadzone filter
      if (Math.abs(thumbX) < 0.12) thumbX = 0;
      if (Math.abs(thumbY) < 0.12) thumbY = 0;

      // 1. LEFT HAND (or unrecognized handedness): Full smooth locomotion (Forward/Back + Strafe)
      if (handedness === 'left' || handedness === 'none') {
        if (thumbX !== 0 || thumbY !== 0) {
          const deltaMove = new THREE.Vector3();
          deltaMove.addScaledVector(camDir, -thumbY * moveSpeed);
          deltaMove.addScaledVector(camRight, thumbX * moveSpeed);

          const desiredPos = this.cameraRig.position.clone().add(deltaMove);
          const resolvedPos = this.collision.resolvePosition(this.cameraRig.position, desiredPos);
          this.cameraRig.position.copy(resolvedPos);
        }
      }

      // 2. RIGHT HAND: Snap Turning (horizontal) + Forward/Backward Movement (vertical)
      if (handedness === 'right') {
        // Snap turning on horizontal flick
        if (Math.abs(thumbX) > 0.60) {
          if (this.canSnapTurn) {
            this.canSnapTurn = false;
            const turnDir = thumbX > 0 ? -1 : 1;
            this.cameraRig.rotation.y += turnDir * this.snapAngle;
            if (this.controllers[i]) {
              this.triggerHaptic(this.controllers[i], 0.3, 30);
            }
          }
        } else if (Math.abs(thumbX) < 0.30) {
          this.canSnapTurn = true;
        }

        // Forward and backward movement supported on right thumbstick as well
        if (thumbY !== 0) {
          const deltaMove = new THREE.Vector3();
          deltaMove.addScaledVector(camDir, -thumbY * moveSpeed);

          const desiredPos = this.cameraRig.position.clone().add(deltaMove);
          const resolvedPos = this.collision.resolvePosition(this.cameraRig.position, desiredPos);
          this.cameraRig.position.copy(resolvedPos);
        }
      }
    }

    // Handle Bob Dragging with active VR controller
    if (this.grabbingController) {
      const controllerWorldPos = new THREE.Vector3();
      this.grabbingController.getWorldPosition(controllerWorldPos);

      // Project onto swing plane
      this.swingPlane.setComponents(0, 0, 1, -this.pendulumController.pivotWorldPos.z);
      const projPoint = new THREE.Vector3();
      this.swingPlane.projectPoint(controllerWorldPos, projPoint);

      const angle = this.pendulumController.calculateAngleFromWorldPos(projPoint);
      this.physics.updateDrag(angle);
      this.pendulumController.syncAngle();
    }

    // Handle Active Slider dragging
    if (this.activeSlider && this.activeSliderController) {
      this.updateRaycaster(this.activeSliderController);
      if (this.ui3d && this.ui3d.interactivePanels) {
        const hits = this.raycaster.intersectObjects(this.ui3d.interactivePanels, true);
        if (hits.length > 0) {
          this.ui3d.handleIntersection(hits[0], 'drag');
        }
      }
    }

    // Raycast hover checks for both controllers
    this.controllers.forEach(ctrl => {
      this.updateRaycaster(ctrl);

      // Check UI hover
      if (this.ui3d && this.ui3d.interactivePanels) {
        const hits = this.raycaster.intersectObjects(this.ui3d.interactivePanels, true);
        if (hits.length > 0) {
          this.ui3d.handleIntersection(hits[0], 'hover');
          if (ctrl.userData.reticle) {
            ctrl.userData.reticle.position.set(0, 0, -hits[0].distance);
          }
        } else {
          if (ctrl.userData.reticle) {
            ctrl.userData.reticle.position.set(0, 0, -3.0);
          }
        }
      }

      // Check bob hover for highlight
      const bobHits = this.raycaster.intersectObjects(this.pendulumController.bobComponents, true);
      if (bobHits.length > 0 && !this.grabbingController) {
        this.pendulumController.setHighlight(true);
      }
    });
  }
}
