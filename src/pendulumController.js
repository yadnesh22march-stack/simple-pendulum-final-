import * as THREE from 'three';

/**
 * Connects the physical simulation state to the 3D visual pendulum components.
 * Manages pivot rotation, string length scaling, bob positioning, and angle indicator arcs.
 */
export class PendulumController {
  constructor(scene, modelData, physics) {
    this.scene = scene;
    this.physics = physics;
    this.modelData = modelData;

    this.pivot = modelData.pivot;
    this.bob = modelData.bob;
    this.string = modelData.string;
    this.bobComponents = modelData.bobComponents || [];
    this.defaultLength = modelData.defaultLength || 0.80;

    // Fixed world suspension coordinates
    this.pivotWorldPos = new THREE.Vector3();
    if (this.pivot) {
      this.pivot.getWorldPosition(this.pivotWorldPos);
    } else {
      this.pivotWorldPos.set(-0.01, 1.9975, 0.685);
    }

    // Reference bob offset relative to pivot at equilibrium
    this.bobInitialLocalPositions = new Map();
    this.bobComponents.forEach(comp => {
      this.bobInitialLocalPositions.set(comp, comp.position.clone());
    });

    // Baseline string local scale & position
    this.stringInitialPos = this.string ? this.string.position.clone() : new THREE.Vector3();
    this.stringInitialScale = this.string ? this.string.scale.clone() : new THREE.Vector3(1, 1, 1);

    // Procedural fallback / auxiliary string line ensuring 100% visual continuity at extreme lengths
    this.createAuxiliaryString();

    // Visual angle arc helper
    this.createAngleIndicator();

    // Highlighting for grabbing / hover
    this.isHighlighted = false;
    this.originalBobMaterials = new Map();
    this.setupBobHighlighting();

    // Initialize to current physics state
    this.syncLength();
    this.syncAngle();
  }

  /**
   * Create a taut procedural string that seamlessly bridges the pivot and bob
   */
  createAuxiliaryString() {
    const stringGeo = new THREE.CylinderGeometry(0.0015, 0.0015, 1.0, 16);
    // Center cylinder origin at its top
    stringGeo.translate(0, -0.5, 0);

    const stringMat = new THREE.MeshStandardMaterial({
      color: 0xE8EDF2,
      roughness: 0.6,
      metalness: 0.1
    });

    this.auxString = new THREE.Mesh(stringGeo, stringMat);
    this.auxString.name = 'Auxiliary_Pendulum_String';
    this.auxString.castShadow = true;

    // Attach auxiliary string directly to pivot
    if (this.pivot) {
      this.pivot.add(this.auxString);
    }
  }

  /**
   * Setup subtle glow / highlight material for VR and mouse hover
   */
  setupBobHighlighting() {
    this.bobComponents.forEach(comp => {
      if (comp.material) {
        this.originalBobMaterials.set(comp, comp.material);
      }
    });

    this.highlightMaterial = new THREE.MeshStandardMaterial({
      color: 0x00D9FF,
      emissive: 0x004B6E,
      roughness: 0.2,
      metalness: 0.8
    });
  }

  setHighlight(active) {
    if (this.isHighlighted === active) return;
    this.isHighlighted = active;

    this.bobComponents.forEach(comp => {
      if (active) {
        comp.material = this.highlightMaterial;
      } else {
        const orig = this.originalBobMaterials.get(comp);
        if (orig) comp.material = orig;
      }
    });
  }

  /**
   * Create visual angle arc and equilibrium indicator
   */
  createAngleIndicator() {
    this.angleGroup = new THREE.Group();
    this.angleGroup.position.copy(this.pivotWorldPos);
    this.scene.add(this.angleGroup);

    // Dotted vertical equilibrium line
    const eqGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -1.5, 0)
    ]);
    const eqMat = new THREE.LineDashedMaterial({
      color: 0x7DEBFF,
      dashSize: 0.04,
      gapSize: 0.03,
      opacity: 0.45,
      transparent: true
    });
    this.equilibriumLine = new THREE.Line(eqGeo, eqMat);
    this.equilibriumLine.computeLineDistances();
    this.angleGroup.add(this.equilibriumLine);

    // Dynamic Arc Line
    const arcGeo = new THREE.BufferGeometry();
    const arcMat = new THREE.LineBasicMaterial({
      color: 0x00D9FF,
      linewidth: 2,
      transparent: true,
      opacity: 0.75
    });
    this.arcLine = new THREE.Line(arcGeo, arcMat);
    this.angleGroup.add(this.arcLine);

    this.updateAngleArc(this.physics.theta);
  }

  /**
   * Update visual arc to show current displacement angle
   */
  updateAngleArc(theta) {
    const radius = 0.45; // arc radius in meters
    const segments = 32;
    const points = [];

    const startAngle = -Math.PI / 2; // Straight down along -Y
    const endAngle = startAngle + theta;
    const step = (endAngle - startAngle) / segments;

    for (let i = 0; i <= segments; i++) {
      const a = startAngle + i * step;
      // In X-Y plane
      points.push(new THREE.Vector3(radius * Math.cos(a), radius * Math.sin(a), 0.01));
    }

    this.arcLine.geometry.setFromPoints(points);
    this.arcLine.visible = Math.abs(theta) > 0.01;
  }

  /**
   * Sync visual components to pendulum length
   */
  syncLength() {
    const L = this.physics.length;
    const ratio = L / this.defaultLength;

    // Reposition bob components along pendulum local axis (-Y)
    this.bobComponents.forEach(comp => {
      const initPos = this.bobInitialLocalPositions.get(comp);
      if (initPos) {
        // Distance along local length vector
        comp.position.y = initPos.y * ratio;
      }
    });

    // Scale original string mesh
    if (this.string) {
      this.string.scale.y = this.stringInitialScale.y * ratio;
      this.string.position.y = this.stringInitialPos.y * ratio;
    }

    // Scale auxiliary string
    if (this.auxString) {
      this.auxString.scale.set(1, L, 1);
    }
  }

  /**
   * Sync visual components to pendulum displacement angle
   */
  syncAngle() {
    const theta = this.physics.theta;

    if (this.pivot) {
      // Rotate pendulum pivot around local/world Z axis
      // In our coordinates, positive theta swings toward +X
      this.pivot.rotation.z = theta;
    }

    this.updateAngleArc(theta);
  }

  /**
   * Get world position of the bob center
   */
  getBobWorldPosition(target = new THREE.Vector3()) {
    if (this.bob) {
      this.bob.getWorldPosition(target);
      return target;
    }
    // Fallback: calculate from pivot + angle + length
    const theta = this.physics.theta;
    const L = this.physics.length;
    target.set(
      this.pivotWorldPos.x + L * Math.sin(theta),
      this.pivotWorldPos.y - L * Math.cos(theta),
      this.pivotWorldPos.z
    );
    return target;
  }

  /**
   * Calculate angle θ from a target world position (e.g. mouse cursor or VR hand)
   * Constrains movement to the swing plane (X-Y plane passing through pivot).
   */
  calculateAngleFromWorldPos(targetPos) {
    const dx = targetPos.x - this.pivotWorldPos.x;
    const dy = targetPos.y - this.pivotWorldPos.y;

    // θ is measured from straight down (-Y)
    // When dx > 0, θ > 0. When dx < 0, θ < 0.
    const angle = Math.atan2(dx, -dy);
    return angle;
  }

  /**
   * Main render update called each frame
   */
  update() {
    this.syncAngle();
  }
}
