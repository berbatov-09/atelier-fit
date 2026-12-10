export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  scale: number;
}

export interface RotationAnglesDeg {
  x: number; // Pitch (-180..180)
  y: number; // Yaw (-180..180)
  z: number; // Roll (-180..180)
}

const DEG_TO_RAD = Math.PI / 180;

/**
 * Rotates a 3D point using Y (turntable yaw) -> X (pitch) -> Z (roll) order,
 * then applies perspective projection around (centerX, centerY).
 */
export function rotateAndProject(
  p: Vec3,
  rot: RotationAnglesDeg,
  centerX: number,
  centerY: number,
  cameraDistance = 560
): ProjectedPoint {
  const rx = rot.x * DEG_TO_RAD;
  const ry = rot.y * DEG_TO_RAD;
  const rz = rot.z * DEG_TO_RAD;

  // 1. Yaw around Y axis
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = p.x * cosY + p.z * sinY;
  const y1 = p.y;
  const z1 = -p.x * sinY + p.z * cosY;

  // 2. Pitch around X axis
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const x2 = x1;
  const y2 = y1 * cosX - z1 * sinX;
  const z2 = y1 * sinX + z1 * cosX;

  // 3. Roll around Z axis
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  const x3 = x2 * cosZ - y2 * sinZ;
  const y3 = x2 * sinZ + y2 * cosZ;
  const z3 = z2;

  const safeDenom = Math.max(120, cameraDistance - z3);
  const scale = cameraDistance / safeDenom;

  return {
    x: centerX + x3 * scale,
    y: centerY + y3 * scale,
    z: z3,
    scale,
  };
}

/**
 * Generates an elliptical cross-section ring in the XZ plane at height `y`.
 */
export function buildEllipseRing(
  centerX: number,
  y: number,
  centerZ: number,
  rx: number,
  rz: number,
  segments = 24
): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push({
      x: centerX + Math.cos(theta) * rx,
      y,
      z: centerZ + Math.sin(theta) * rz,
    });
  }
  return pts;
}
