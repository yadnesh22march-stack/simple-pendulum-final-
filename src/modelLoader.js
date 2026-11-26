import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Loads and inspects the Simple Pendulum Modern Laboratory GLB model.
 * Isolates moving components (bob, string, eyelet) while ensuring the stand
 * and entire laboratory remain strictly stationary.
 */
export class ModelLoader {
  constructor(scene) {
    this.scene = scene;
    this.loader = new GLTFLoader();

    // Key identified components
    this.labRoot = null;
    this.pendulumPivot = null;
    this.pendulumBob = null;
    this.pendulumString = null;
    this.bobComponents = [];
    this.standComponents = [];
    this.screenMesh = null;
    this.screenFrame = null;
    this.timerReadoutMesh = null;
    this.timerButtons = [];
    this.timerEnclosure = null;

    // Diagnostic information
    this.diagnostics = {
      modelLoaded: false,
      modelPath: '',
      meshCount: 0,
      materialCount: 0,
      pivotFound: false,
      bobFound: false,
      stringFound: false,
      screenFound: false,
      standMeshesCount: 0,
      errors: []
    };

    // World suspension pivot coordinates (fallback if pivot node needs centering)
    this.pivotWorldPos = new THREE.Vector3(-0.01, 1.9975, 0.685);
    this.defaultLength = 0.80; // Baseline length between pivot and bob center in model
  }

  /**
   * Load laboratory model with automatic fallback
   */
  async loadModel(primaryPath = '/models/Simple_Pendulum_Modern_Lab(1).glb', fallbackPath = '/models/Simple_Pendulum_Modern_Lab.glb') {
    let gltf = null;
    let loadedPath = primaryPath;

    try {
      gltf = await this.loadGLTF(primaryPath);
      this.diagnostics.modelPath = primaryPath;
    } catch (err1) {
      console.warn(`Primary model path "${primaryPath}" failed, attempting fallback "${fallbackPath}"...`, err1);
      try {
        gltf = await this.loadGLTF(fallbackPath);
        loadedPath = fallbackPath;
        this.diagnostics.modelPath = fallbackPath;
      } catch (err2) {
        console.error('All model loading paths failed:', err2);
        this.diagnostics.errors.push(`Failed to load GLB model from ${primaryPath} and ${fallbackPath}`);
        throw err2;
      }
    }

    this.diagnostics.modelLoaded = true;
    this.labRoot = gltf.scene;
    this.scene.add(this.labRoot);

    // Inspect hierarchy and configure components
    this.inspectAndConfigureHierarchy();

    return {
      scene: this.labRoot,
      pivot: this.pendulumPivot,
      bob: this.pendulumBob,
      string: this.pendulumString,
      bobComponents: this.bobComponents,
      screenMesh: this.screenMesh,
      timerReadoutMesh: this.timerReadoutMesh,
      timerButtons: this.timerButtons,
      timerEnclosure: this.timerEnclosure,
      diagnostics: this.diagnostics,
      pivotWorldPos: this.pivotWorldPos,
      defaultLength: this.defaultLength
    };
  }

  loadGLTF(url) {
    return new Promise((resolve, reject) => {
      this.loader.load(url, resolve, undefined, reject);
    });
  }

  /**
   * Inspect all scene meshes, classify components, configure shadows and materials
   */
  inspectAndConfigureHierarchy() {
    let meshCount = 0;
    const materialsSet = new Set();

    // Traverse all nodes
    this.labRoot.traverse((child) => {
      if (child.isMesh) {
        meshCount++;
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach(m => materialsSet.add(m));
          } else {
            materialsSet.add(child.material);
          }
        }

        const nameLower = (child.name || '').toLowerCase();

        // 1. Check for Educational Display Screen Mesh on wall
        if (nameLower.includes('educational display static texture') || nameLower.includes('screen') || nameLower.includes('display static')) {
          this.screenMesh = child;
          this.diagnostics.screenFound = true;
        } else if (nameLower.includes('large educational display frame')) {
          this.screenFrame = child;
        }

        // 2. Identify pendulum moving parts vs stand parts
        if (nameLower.includes('pendulum_bob') || nameLower.includes('bob_283')) {
          this.pendulumBob = child;
          this.bobComponents.push(child);
          this.diagnostics.bobFound = true;
          child.castShadow = true;
        } else if (
          nameLower.includes('bob bottom screw') ||
          nameLower.includes('bob threaded neck') ||
          nameLower.includes('bob eyelet') ||
          nameLower.includes('bob_')
        ) {
          this.bobComponents.push(child);
          child.castShadow = true;
        } else if (nameLower.includes('pendulum_string') || nameLower.includes('string_280')) {
          this.pendulumString = child;
          this.diagnostics.stringFound = true;
          child.castShadow = true;
        } else if (
          nameLower.includes('stand') ||
          nameLower.includes('base') ||
          nameLower.includes('clamp') ||
          nameLower.includes('bracket') ||
          nameLower.includes('axle') ||
          nameLower.includes('bearing') ||
          nameLower.includes('ruler') ||
          nameLower.includes('engraving') ||
          nameLower.includes('photogate')
        ) {
          this.standComponents.push(child);
          this.diagnostics.standMeshesCount++;
          child.castShadow = true;
        } else if (nameLower.includes('readout') || nameLower.includes('1345')) {
          this.timerReadoutMesh = child;
          child.castShadow = true;
        } else if ((nameLower.includes('timer') && nameLower.includes('button')) || nameLower.includes('1305') || nameLower.includes('1306') || nameLower.includes('1307')) {
          this.timerButtons.push(child);
          child.castShadow = true;
        } else if (nameLower.includes('timer') && nameLower.includes('enclosure')) {
          this.timerEnclosure = child;
          child.castShadow = true;
          child.receiveShadow = true;
        } else {
          // General room / furniture / walls
          child.receiveShadow = true;
          // Only cast shadows for small furniture / stools to maintain 90fps VR optimization
          if (nameLower.includes('stool') || nameLower.includes('bottle') || nameLower.includes('weight')) {
            child.castShadow = true;
          }
        }
      }
    });

    // Sort timer buttons left to right (X ascending)
    if (this.timerButtons.length > 1) {
      this.timerButtons.sort((a, b) => {
        const posA = new THREE.Vector3();
        const posB = new THREE.Vector3();
        a.getWorldPosition(posA);
        b.getWorldPosition(posB);
        return posA.x - posB.x;
      });
    }

    this.diagnostics.meshCount = meshCount;
    this.diagnostics.materialCount = materialsSet.size;

    // Locate or verify Pendulum_Pivot
    const pivotNode = this.labRoot.getObjectByName('Pendulum_Pivot');
    if (pivotNode) {
      this.pendulumPivot = pivotNode;
      this.diagnostics.pivotFound = true;

      // Extract accurate world position of the suspension point
      this.pendulumPivot.getWorldPosition(this.pivotWorldPos);
    } else {
      console.warn('Node "Pendulum_Pivot" not found by name. Constructing procedural pivot hierarchy...');
      this.constructProceduralPivot();
    }

    // Measure baseline length from pivot to bob center
    if (this.pendulumBob && this.pendulumPivot) {
      const bobWorld = new THREE.Vector3();
      this.pendulumBob.getWorldPosition(bobWorld);
      const measuredDist = this.pivotWorldPos.distanceTo(bobWorld);
      if (measuredDist > 0.1) {
        this.defaultLength = measuredDist;
      }
    }

    // Enhance materials for realism without sacrificing VR performance
    this.enhanceMaterials(materialsSet);

    console.log('✅ ModelLoader Inspection Complete:', this.diagnostics);
  }

  /**
   * If pivot node is absent, group moving components under a new pivot Object3D
   */
  constructProceduralPivot() {
    this.pendulumPivot = new THREE.Group();
    this.pendulumPivot.name = 'Pendulum_Pivot_Constructed';
    this.pendulumPivot.position.copy(this.pivotWorldPos);
    this.labRoot.add(this.pendulumPivot);
    this.diagnostics.pivotFound = true;

    // Attach moving bob components
    this.bobComponents.forEach(comp => {
      const worldPos = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      const worldScale = new THREE.Vector3();
      comp.getWorldPosition(worldPos);
      comp.getWorldQuaternion(worldQuat);
      comp.getWorldScale(worldScale);

      this.pendulumPivot.attach(comp);
    });

    if (this.pendulumString) {
      this.pendulumPivot.attach(this.pendulumString);
    }
  }

  /**
   * Enhance standard PBR materials for realistic laboratory appearance
   */
  enhanceMaterials(materialsSet) {
    materialsSet.forEach(mat => {
      if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
        mat.envMapIntensity = 1.2;
        // Make metal brackets and rods gleam realistically
        const nameLower = (mat.name || '').toLowerCase();
        if (nameLower.includes('brass') || nameLower.includes('metal') || nameLower.includes('chrome') || nameLower.includes('steel')) {
          mat.roughness = Math.min(mat.roughness, 0.35);
          mat.metalness = Math.max(mat.metalness, 0.7);
        }
      }
    });
  }
}
