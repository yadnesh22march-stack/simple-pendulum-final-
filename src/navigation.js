import * as THREE from 'three';

/**
 * PC and VR Navigation System
 * Handles keyboard WASD, mouse-look, collision constraints,
 * and teleportation stations, operating directly on the cameraRig.
 */
export class Navigation {
  constructor(cameraRig, camera, domElement, collisionSystem) {
    this.cameraRig = cameraRig;
    this.camera = camera;
    this.domElement = domElement;
    this.collision = collisionSystem;

    // Movement parameters
    this.moveSpeed = 2.8;  // m/s
    this.sprintMultiplier = 1.6;

    // Movement state
    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false
    };

    // Mouse look state
    this.isDraggingMouse = false;
    this.previousMousePos = { x: 0, y: 0 };
    this.pitch = -0.15; // slightly downward towards bench
    this.yaw = 0;       // facing forward (Z decreases towards lab)
    this.lookSensitivity = 0.0024;

    // Teleport Stations in world coordinates (cameraRig floor position)
    this.stations = {
      bench: { pos: new THREE.Vector3(0, 0, 1.85), yaw: 0, pitch: -0.15 },
      leftKiosk: { pos: new THREE.Vector3(-1.10, 0, 1.99), yaw: 0.39, pitch: -0.32 },
      rightKiosk: { pos: new THREE.Vector3(1.10, 0, 1.99), yaw: -0.39, pitch: -0.32 },
      leftWall: { pos: new THREE.Vector3(-2.0, 0, 0.50), yaw: Math.PI / 2, pitch: 0.05 },
      rightWall: { pos: new THREE.Vector3(2.0, 0, 0.50), yaw: -Math.PI / 2, pitch: 0.05 },
      graphWall: { pos: new THREE.Vector3(0, 0, -1.80), yaw: Math.PI, pitch: 0.12 },
      overview: { pos: new THREE.Vector3(1.80, 0, 2.40), yaw: -0.5, pitch: -0.1 }
    };

    // Math temporary objects
    this._moveDirection = new THREE.Vector3();
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();

    this.setupEventListeners();
    this.updateCameraRotation();
  }

  setupEventListeners() {
    // Keyboard handlers
    window.addEventListener('keydown', (e) => {
      // Don't capture keys if typing in an input field (like student name)
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      switch (e.code) {
        case 'KeyW': case 'ArrowUp': this.keys.forward = true; break;
        case 'KeyS': case 'ArrowDown': this.keys.backward = true; break;
        case 'KeyA': case 'ArrowLeft': this.keys.left = true; break;
        case 'KeyD': case 'ArrowRight': this.keys.right = true; break;
        case 'ShiftLeft': case 'ShiftRight': this.keys.sprint = true; break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': this.keys.forward = false; break;
        case 'KeyS': case 'ArrowDown': this.keys.backward = false; break;
        case 'KeyA': case 'ArrowLeft': this.keys.left = false; break;
        case 'KeyD': case 'ArrowRight': this.keys.right = false; break;
        case 'ShiftLeft': case 'ShiftRight': this.keys.sprint = false; break;
      }
    });

    // Mouse Look (Right-click drag or Middle-click drag)
    this.domElement.addEventListener('mousedown', (e) => {
      if (e.button === 2 || e.button === 1) {
        this.isDraggingMouse = true;
        this.previousMousePos = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.domElement) {
        this.applyMouseDelta(e.movementX, e.movementY);
      } else if (this.isDraggingMouse) {
        const dx = e.clientX - this.previousMousePos.x;
        const dy = e.clientY - this.previousMousePos.y;
        this.applyMouseDelta(dx, dy);
        this.previousMousePos = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2 || e.button === 1) {
        this.isDraggingMouse = false;
      }
    });

    // Prevent context menu on right click drag
    this.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  applyMouseDelta(deltaX, deltaY) {
    this.yaw -= deltaX * this.lookSensitivity;
    this.pitch -= deltaY * this.lookSensitivity;

    // Clamp pitch to ±85 degrees
    const maxPitch = 85 * Math.PI / 180;
    this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));

    this.updateCameraRotation();
  }

  updateCameraRotation() {
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.y = this.yaw;
  }

  /**
   * Teleport player to a designated laboratory station
   */
  teleportTo(stationName) {
    const station = this.stations[stationName];
    if (station) {
      this.cameraRig.position.copy(station.pos);
      this.yaw = station.yaw;
      this.pitch = station.pitch;
      this.updateCameraRotation();
    }
  }

  /**
   * Update position using WASD and resolve collisions
   */
  update(deltaSeconds) {
    const isMoving = this.keys.forward || this.keys.backward || this.keys.left || this.keys.right;
    if (!isMoving) return;

    const speed = this.moveSpeed * (this.keys.sprint ? this.sprintMultiplier : 1.0) * deltaSeconds;

    // Camera forward and right projected onto horizontal ground plane
    this.camera.getWorldDirection(this._forward);
    this._forward.y = 0;
    this._forward.normalize();

    this._right.crossVectors(this._forward, new THREE.Vector3(0, 1, 0)).normalize();

    this._moveDirection.set(0, 0, 0);

    if (this.keys.forward) this._moveDirection.add(this._forward);
    if (this.keys.backward) this._moveDirection.sub(this._forward);
    if (this.keys.right) this._moveDirection.add(this._right);
    if (this.keys.left) this._moveDirection.sub(this._right);

    if (this._moveDirection.lengthSq() > 0) {
      this._moveDirection.normalize().multiplyScalar(speed);

      // Compute desired new world position for cameraRig
      const desiredPos = this.cameraRig.position.clone().add(this._moveDirection);
      desiredPos.y = 0; // Rig stays on ground plane

      // Apply collision resolution
      const correctedPos = this.collision.resolvePosition(this.cameraRig.position, desiredPos);
      this.cameraRig.position.copy(correctedPos);
      this.cameraRig.position.y = 0;
    }
  }
}
