import * as THREE from 'three';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Shared neckline rim evaluator so the torso top edge and the ribbed crewneck
 * collar band align identically with zero gap or offset.
 */
function evalNeckRimPoint(u: number): { x: number; y: number; z: number } {
  const angle = (u - 0.5) * Math.PI * 2;
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const sideMask = Math.pow(Math.abs(sinA), 1.4);

  const squaring = 2.02;
  const sx = Math.sign(sinA) * Math.pow(Math.abs(sinA), 2 / squaring);
  const sz = Math.sign(cosA) * Math.pow(Math.abs(cosA), 2 / squaring);

  return {
    x: sx * 0.068,
    y: 0.492 - 0.028 * cosA + 0.011 * sideMask,
    z: sz * 0.064,
  };
}

/**
 * Builds a single continuous, tailored anatomical T-shirt torso shell
 * from bottom hem (y = -0.055) up through chest/shoulders to the sculpted crewneck rim.
 * UV convention: u = 0.5 faces +Z (front chest), u = 0.25/0.75 are side seams, u = 0/1 is back center;
 * v = 0 at hem, v = 1 at collar rim.
 */
export function createTailoredShirtTorsoGeometry(): THREE.BufferGeometry {
  const rows = 30;
  const cols = 56;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rows; i++) {
    const v = i / rows;
    const isShoulderZone = v > 0.72;
    const k = isShoulderZone ? (v - 0.72) / 0.28 : 0; // 0..1 from chest-top to collar rim

    // Lateral half-width (rx): broad athletic shoulder shelf with convex deltoid-to-collar drape
    let rx: number;
    if (v <= 0.28) {
      rx = lerp(0.184, 0.170, smoothstep(0, 0.28, v));
    } else if (v <= 0.72) {
      rx = lerp(0.170, 0.204, smoothstep(0.28, 0.72, v));
    } else {
      // Convex shoulder shelf keeps acromion/clavicle draped cleanly all the way to sleeve seam
      const neckEase = Math.pow(k, 2.05);
      rx = lerp(0.204, 0.068, neckEase);
    }

    // Front-to-back depth (rz)
    let rz: number;
    if (v <= 0.28) {
      rz = lerp(0.128, 0.117, smoothstep(0, 0.28, v));
    } else if (v <= 0.72) {
      rz = lerp(0.117, 0.135, smoothstep(0.28, 0.72, v));
    } else {
      rz = lerp(0.135, 0.064, Math.pow(k, 1.38));
    }

    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      const angle = (u - 0.5) * Math.PI * 2;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);

      const squaring = lerp(2.22, 2.02, k);
      const sx = Math.sign(sinA) * Math.pow(Math.abs(sinA), 2 / squaring);
      const sz = Math.sign(cosA) * Math.pow(Math.abs(cosA), 2 / squaring);

      const frontMask = Math.max(0, cosA);
      const backMask = Math.max(0, -cosA);
      const sideMask = Math.pow(Math.abs(sinA), 1.4);

      const torsoDome = Math.sin(Math.min(1, v / 0.82) * Math.PI) * (1 - Math.pow(k, 1.4));
      const chestLift = torsoDome * 0.012 * frontMask;
      const backContoured = torsoDome * 0.005 * backMask;

      const drapeAmp = (1 - smoothstep(0.1, 0.72, v)) * 0.002;
      const drape = Math.sin(angle * 7 + v * 3.1) * drapeAmp;

      const x = sx * (rx + drape);
      const z = sz * (rz + drape * 0.75) + chestLift - backContoured;

      let y: number;
      if (!isShoulderZone) {
        y = lerp(-0.055, 0.375, v / 0.72);
      } else {
        const rimHeightAtAngle = 0.492 - 0.028 * cosA + 0.011 * sideMask;
        const shoulderDome = Math.sin(k * Math.PI) * 0.027 * (0.45 + 0.55 * sideMask);
        y = lerp(0.375, rimHeightAtAngle, k) + shoulderDome;
      }

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + 1;
      const c = a + (cols + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeTangents();
  return geo;
}

/**
 * Builds the ribbed crewneck collar band locked directly onto evalNeckRimPoint()
 * so it wraps snugly around the neckline with zero gap or skin poke-through.
 */
export function createTailoredNeckCollarGeometry(): THREE.BufferGeometry {
  const segsU = 56;
  const segsV = 14;
  const tubeRadius = 0.0085;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= segsU; j++) {
    const u = j / segsU;
    const angle = (u - 0.5) * Math.PI * 2;
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    const rim = evalNeckRimPoint(u);

    const lenXZ = Math.hypot(sinA, cosA) || 1;
    const radX = sinA / lenXZ;
    const radZ = cosA / lenXZ;

    for (let i = 0; i <= segsV; i++) {
      const tv = (i / segsV) * Math.PI * 2;
      const radialOffset = Math.cos(tv) * tubeRadius * 0.82;
      const verticalOffset = Math.sin(tv) * tubeRadius * 1.38;

      positions.push(
        rim.x + radX * radialOffset,
        rim.y + 0.004 + verticalOffset,
        rim.z + radZ * radialOffset
      );
      uvs.push(u, i / segsV);
    }
  }

  for (let j = 0; j < segsU; j++) {
    for (let i = 0; i < segsV; i++) {
      const a = j * (segsV + 1) + i;
      const b = a + 1;
      const c = a + (segsV + 1);
      const d = c + 1;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomical set-in T-shirt sleeve that tucks smoothly inside the
 * torso shoulder slope (eliminating pointy shoulder horns) and drapes over the
 * deltoid cap down to a clean athletic mid-bicep cuff.
 */
export function createTailoredShirtSleeveGeometry(
  side: 'left' | 'right'
): THREE.BufferGeometry {
  const sign = side === 'left' ? -1 : 1;
  const rows = 20;
  const cols = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rows; i++) {
    const v = i / rows; // 0 = recessed armhole inside torso shoulder, 1 = sleeve cuff
    const capExpand = smoothstep(0, 0.22, v);
    const rx = lerp(0.044, 0.058, capExpand) - smoothstep(0.45, 1.0, v) * 0.003;
    const rz = lerp(0.048, 0.058, capExpand) - smoothstep(0.45, 1.0, v) * 0.003;

    // Armhole starts inside torso shoulder slope (-sign * 0.054) and wraps over deltoid
    const centerShiftX = lerp(-sign * 0.054, 0.0, smoothstep(0, 0.42, v));

    // Sleeve crown arches high over the deltoid (+0.045 -> +0.036 at v=0.18) before descending to cuff (-0.170)
    const centerY =
      v <= 0.22
        ? lerp(0.046, 0.032, smoothstep(0, 0.22, v))
        : lerp(0.032, -0.170, (v - 0.22) / 0.78);

    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      const angle = (u - 0.5) * Math.PI * 2;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);

      const x = centerShiftX + sinA * rx;
      const z = cosA * rz;

      // Subtle anatomical seam slant without drooping below the deltoid top
      const isInnerTop = -sign * sinA;
      const armholeTilt = (1 - smoothstep(0, 0.35, v)) * (isInnerTop * 0.008);
      const y = centerY + armholeTilt;

      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + 1;
      const c = a + (cols + 1);
      const d = c + 1;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeTangents();
  return geo;
}

/**
 * Builds a tailored Bermuda shorts waist-to-hip-to-crotch shell
 * eliminating flat box attachments and matching the thigh openings seamlessly.
 */
export function createTailoredShortsPelvisGeometry(): THREE.BufferGeometry {
  const rows = 14;
  const cols = 44;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= rows; i++) {
    const v = i / rows; // 0 = bottom hip/crotch line (y=0.775), 1 = top waistband (y=0.945)
    const y = lerp(0.775, 0.945, v);
    const rx = lerp(0.180, 0.156, smoothstep(0.05, 0.95, v));
    const rz = lerp(0.122, 0.106, smoothstep(0.05, 0.95, v));

    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      const angle = (u - 0.5) * Math.PI * 2;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);

      const squaring = 2.25;
      const sx = Math.sign(sinA) * Math.pow(Math.abs(sinA), 2 / squaring);
      const sz = Math.sign(cosA) * Math.pow(Math.abs(cosA), 2 / squaring);

      const backLift = Math.max(0, -cosA) * Math.sin((1 - v) * Math.PI * 0.85) * 0.011;
      const x = sx * rx;
      const z = sz * rz - backLift;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j;
      const b = a + 1;
      const c = a + (cols + 1);
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeTangents();
  return geo;
}
