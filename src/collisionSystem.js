import * as THREE from 'three';

/**
 * Collision System for Laboratory Walkthrough
 * Constrains player position inside the laboratory room boundaries
 * and prevents walking through the central island table and walls,
 * while allowing smooth sliding along obstacles.
 */
export class CollisionSystem {
  constructor() {
    // Room boundaries [minX, maxX, minZ, maxZ] (World coordinates)
    // Laboratory walls are at X = ±4.0m, Z = ±3.5m.
    this.roomBounds = {
      minX: -3.65,
      maxX: 3.65,
      minZ: -3.30,
      maxZ: 3.35
    };

    // Obstacle bounding boxes (axis-aligned boxes in X-Z space)
    this.obstacles = [
      // Central Demonstration Island Table (where the pendulum apparatus sits)
      // Table is centered at Z ≈ 0.685, width ~2.4m, depth ~0.9m
      new THREE.Box2(
        new THREE.Vector2(-1.20, 0.25),
        new THREE.Vector2(1.20, 1.15)
      )
    ];

    this.playerRadius = 0.22; // meters (player collision hull)
  }

  /**
   * Validate and resolve potential position against boundaries and obstacles with sliding
   * @param {THREE.Vector3} currentPos - Current cameraRig world position
   * @param {THREE.Vector3} desiredPos - Target desired world position
   * @returns {THREE.Vector3} - Corrected, non-penetrating position
   */
  resolvePosition(currentPos, desiredPos) {
    const result = desiredPos.clone();
    const r = this.playerRadius;

    // 1. Clamp to room boundaries so player CANNOT walk out of the laboratory
    result.x = Math.max(this.roomBounds.minX + r, Math.min(this.roomBounds.maxX - r, result.x));
    result.z = Math.max(this.roomBounds.minZ + r, Math.min(this.roomBounds.maxZ - r, result.z));

    // 2. Check collision against obstacles with smooth non-locking push-out sliding
    for (let i = 0; i < this.obstacles.length; i++) {
      const box = this.obstacles[i];
      const minX = box.min.x - r;
      const maxX = box.max.x + r;
      const minZ = box.min.y - r;
      const maxZ = box.max.y + r;

      if (result.x >= minX && result.x <= maxX && result.z >= minZ && result.z <= maxZ) {
        const distLeft = Math.abs(result.x - minX);
        const distRight = Math.abs(result.x - maxX);
        const distBack = Math.abs(result.z - minZ);
        const distFront = Math.abs(result.z - maxZ);

        const minDist = Math.min(distLeft, distRight, distBack, distFront);

        if (minDist === distFront) {
          result.z = maxZ + 0.001;
        } else if (minDist === distBack) {
          result.z = minZ - 0.001;
        } else if (minDist === distLeft) {
          result.x = minX - 0.001;
        } else {
          result.x = maxX + 0.001;
        }
      }
    }

    return result;
  }
}
