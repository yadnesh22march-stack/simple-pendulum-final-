import * as THREE from 'three';

/**
 * 3D Scene, Camera, Lighting & WebGL/WebXR Renderer Setup
 * Tuned for visual excellence on desktop and 72-90 FPS on Meta Quest 3S.
 */
export class SceneManager {
  constructor(container = document.body) {
    this.container = container;

    // 1. Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0E1B26); // Deep laboratory ambient tone

    // 2. Camera Rig & Camera (Rig enables VR locomotion and snap turning)
    this.cameraRig = new THREE.Group();
    this.cameraRig.name = 'CameraRig';
    this.cameraRig.position.set(0, 0, 1.85); // Standing right in front of the demonstration table
    this.scene.add(this.cameraRig);

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.05, 60);
    this.camera.position.set(0, 1.65, 0); // Natural standing eye height
    this.cameraRig.add(this.camera);

    // 3. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    // Shadow configuration
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Enable WebXR
    this.renderer.xr.enabled = true;
    if (this.renderer.xr.setReferenceSpaceType) {
      this.renderer.xr.setReferenceSpaceType('local-floor');
    }
    // Conservative framebuffer scale for locked 72/90 FPS in Quest Browser
    if (this.renderer.xr.setFramebufferScaleFactor) {
      this.renderer.xr.setFramebufferScaleFactor(1.0);
    }

    this.container.appendChild(this.renderer.domElement);

    // 4. Laboratory Lighting
    this.setupLighting();

    // 5. Window Resize Handler
    window.addEventListener('resize', () => this.onWindowResize());
  }

  setupLighting() {
    // Ambient Fill Light
    const ambientLight = new THREE.AmbientLight(0xD8E8F5, 1.1);
    this.scene.add(ambientLight);

    // Key Directional Light (Overhead front right for crisp contact shadows on bench)
    const keyLight = new THREE.DirectionalLight(0xFFFFFF, 1.8);
    keyLight.position.set(2.0, 4.5, 2.5);
    keyLight.castShadow = true;

    // Shadow map parameters optimized for table apparatus
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -2.0;
    keyLight.shadow.camera.right = 2.0;
    keyLight.shadow.camera.top = 2.0;
    keyLight.shadow.camera.bottom = -2.0;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.radius = 2.5; // soft shadow edges
    this.scene.add(keyLight);

    // Secondary Soft Fill Light (Left side cool laboratory fill)
    const fillLight = new THREE.DirectionalLight(0x7DEBFF, 0.7);
    fillLight.position.set(-3.0, 3.5, 1.5);
    this.scene.add(fillLight);

    // Subtle overhead ceiling panel lights
    const ceilingLight1 = new THREE.PointLight(0xF5F9FC, 1.2, 8);
    ceilingLight1.position.set(0, 3.2, 0.5);
    this.scene.add(ceilingLight1);

    const ceilingLight2 = new THREE.PointLight(0x00D9FF, 0.6, 6);
    ceilingLight2.position.set(0, 2.8, -2.5); // illuminates educational wall display
    this.scene.add(ceilingLight2);
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
