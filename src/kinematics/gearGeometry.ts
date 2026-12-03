export interface GearDimensions {
  module: number;
  zSun: number;
  zPlanet: number;
  zRing: number;
  rSun: number;
  rPlanet: number;
  rRing: number;
  carrierRadius: number;
  ringOuterRadius: number;
}

export interface PlanetPlacement {
  index: number;
  carrierAngleRad: number;
  initialPlanetOffsetRad: number;
}

const PRESSURE_ANGLE_RAD = (20 * Math.PI) / 180;
const INV_ALPHA_0 = Math.tan(PRESSURE_ANGLE_RAD) - PRESSURE_ANGLE_RAD;

function polarToXY(r: number, angle: number): [number, number] {
  return [r * Math.cos(angle), r * Math.sin(angle)];
}

function fmt(n: number): string {
  return n.toFixed(2);
}

/**
 * Compute dynamically scaled module & pitch radii so any tooth configuration
 * fits comfortably inside the 760x760 SVG coordinate space (-380..380).
 */
export function computeGearDimensions(
  zSun: number,
  zPlanet: number,
  targetOuterRadius = 296,
  includeRing = true,
  maxZPlanet = zPlanet,
  overrideZRing?: number
): GearDimensions {
  const zRing = overrideZRing ?? zSun + 2 * zPlanet;
  const effectivePlanetTeeth = Math.max(zPlanet, maxZPlanet);
  const outerHalfTeeth =
    overrideZRing !== undefined
      ? zRing / 2
      : (zSun + zPlanet + effectivePlanetTeeth) / 2;
  // When ring is present, ring outer housing extends ~4.6 * module beyond ring pitch radius.
  // When sun-and-planet only, planet outer tips extend to outerHalfTeeth + 1.0 * module; leave room for trace.
  const divisor = includeRing ? zRing / 2 + 4.6 : outerHalfTeeth + 2.2;
  const module = targetOuterRadius / divisor;
  const rSun = (zSun * module) / 2;
  const rPlanet = (zPlanet * module) / 2;
  const rRing = (zRing * module) / 2;
  const carrierRadius =
    overrideZRing !== undefined ? rRing - rPlanet : rSun + rPlanet;
  const ringOuterRadius = rRing + 4.4 * module;

  return {
    module,
    zSun,
    zPlanet,
    zRing,
    rSun,
    rPlanet,
    rRing,
    carrierRadius,
    ringOuterRadius,
  };
}

/**
 * Maximum number of planets that physically fit around the sun without
 * adjacent planet outer tips colliding.
 */
export function getMaxPhysicalPlanets(zSun: number, zPlanet: number): number {
  const carrierTeethRadius = (zSun + zPlanet) / 2;
  const planetOuterTeethRadius = zPlanet / 2 + 1.05;
  const ratio = planetOuterTeethRadius / carrierTeethRadius;
  if (ratio >= 1) return 2;
  const minHalfAngle = Math.asin(ratio);
  const maxN = Math.floor(Math.PI / minHalfAngle);
  return Math.max(2, Math.min(6, maxN));
}

/**
 * Maximum number of planets that physically fit inside an internal ring gear
 * without adjacent planets overlapping (supports N = 1 for Cardan / Tusi couples).
 */
export function getMaxPhysicalPlanetsRingOnly(
  zRing: number,
  zPlanet: number
): number {
  const carrierTeethRadius = (zRing - zPlanet) / 2;
  const planetOuterTeethRadius = zPlanet / 2 + 1.05;
  if (carrierTeethRadius <= 0) return 1;
  const ratio = planetOuterTeethRadius / carrierTeethRadius;
  if (ratio >= 1) return 1;
  const minHalfAngle = Math.asin(ratio);
  const maxN = Math.floor(Math.PI / minHalfAngle);
  return Math.max(1, Math.min(6, maxN));
}

/**
 * Compute phase-locked angular placements and initial tooth offsets for N planets.
 * When both Sun and Ring are present, planets are locked to (Zs + Zr) meshing slots.
 * When Sun or Ring is omitted, any symmetric angle 2πk/N meshes cleanly.
 */
export function computePlanetPlacements(
  zSun: number,
  zPlanet: number,
  nPlanets: number,
  includeRing = true,
  includeSun = true,
  overrideZRing?: number
): {
  placements: PlanetPlacement[];
  ringPhaseOffsetRad: number;
  isSymmetric: boolean;
} {
  const zRing = overrideZRing ?? zSun + 2 * zPlanet;
  const sumTeeth = zSun + zRing;
  const isSymmetric =
    includeRing && includeSun ? sumTeeth % nPlanets === 0 : true;

  // At alpha = 0: Sun tooth #0 is centered at 0.
  // Planet facing Sun is at local angle PI, where Planet must have a valley.
  const phiPlanet0 = zPlanet % 2 === 0 ? Math.PI / zPlanet : 0;

  // At alpha = 0: Ring faces Planet at local angle 0.
  const ringPhaseOffsetRad = zPlanet % 2 === 0 ? 0 : Math.PI / zRing;

  const usedSlots = new Set<number>();
  const placements: PlanetPlacement[] = [];

  for (let k = 0; k < nPlanets; k++) {
    let alphaK: number;
    if (!includeRing || !includeSun) {
      alphaK = (2 * Math.PI * k) / nPlanets;
    } else {
      let slot = Math.round((k * sumTeeth) / nPlanets);
      while (usedSlots.has(slot % sumTeeth)) {
        slot += 1;
      }
      usedSlots.add(slot % sumTeeth);
      alphaK = (2 * Math.PI * slot) / sumTeeth;
    }

    // Rolling without slipping from 0 to alphaK around fixed Sun (or fixed Ring if no Sun):
    const initialPlanetOffsetRad = includeSun
      ? phiPlanet0 + alphaK * (1 + zSun / zPlanet)
      : phiPlanet0 + alphaK * (1 - zRing / zPlanet);

    placements.push({
      index: k,
      carrierAngleRad: alphaK,
      initialPlanetOffsetRad,
    });
  }

  return {
    placements,
    ringPhaseOffsetRad,
    isSymmetric,
  };
}

/**
 * Compute phase-locked angular offsets for the stepped Vernier Planet 2 (Zp2)
 * and Vernier Output Ring 2 (Zr2) sharing the same carrier center distance.
 */
export function computeVernierStagePlacements(
  zPlanet2: number,
  zRing2: number,
  carrierAnglesRad: number[]
): {
  planet2OffsetsRad: number[];
  ring2PhaseOffsetRad: number;
} {
  // At alpha = 0: Planet 2 has a tooth centered at 0, Ring 2 has a valley at 0.
  const ring2PhaseOffsetRad = Math.PI / zRing2;
  const planet2OffsetsRad = carrierAnglesRad.map(
    (alphaK) => alphaK * (1 - zRing2 / zPlanet2)
  );
  return {
    planet2OffsetsRad,
    ring2PhaseOffsetRad,
  };
}

/**
 * Compute phase-locked angular offsets for Dual Sun 2 (Zs2) and Planet 2 (Zp2)
 * sharing the same carrier center distance (Zs2 + Zp2 === Zs1 + Zp1).
 */
export function computeDualSunStagePlacements(
  zSun2: number,
  zPlanet2: number,
  carrierAnglesRad: number[]
): {
  planet2OffsetsRad: number[];
} {
  // At alpha = 0: Sun 2 tooth #0 is centered at 0; Planet 2 needs a valley at local PI.
  const phiPlanet2_0 = zPlanet2 % 2 === 0 ? Math.PI / zPlanet2 : 0;
  const planet2OffsetsRad = carrierAnglesRad.map(
    (alphaK) => phiPlanet2_0 + alphaK * (1 + zSun2 / zPlanet2)
  );
  return { planet2OffsetsRad };
}

/**
 * Find the nearest valid Z_sun (within [10, 100]) that satisfies (Zs + Zr) % N === 0
 * for the given zPlanet and nPlanets.
 */
export function findNearestSymmetricSun(
  zSun: number,
  zPlanet: number,
  nPlanets: number
): number {
  let best = zSun;
  let bestDist = Infinity;
  for (let candidate = 10; candidate <= 100; candidate++) {
    const zRing = candidate + 2 * zPlanet;
    if ((candidate + zRing) % nPlanets === 0) {
      const dist = Math.abs(candidate - zSun);
      if (dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    }
  }
  return best;
}

/**
 * Generates an accurate SVG path for an external involute spur gear
 * centered at (0,0), with tooth #0 centered along the +x axis (angle = 0).
 */
export function buildExternalGearPath(
  teeth: number,
  module: number,
  boreRadius: number,
  includeLighteningHoles = false
): string {
  const pitchR = (teeth * module) / 2;
  const baseR = pitchR * Math.cos(PRESSURE_ANGLE_RAD);
  const outerR = pitchR + 0.9 * module;
  const rootR = Math.max(boreRadius + 1.5, pitchR - 1.15 * module);

  const halfPitchAngle = (Math.PI / (2 * teeth)) * 0.965;
  const halfBaseAngle = halfPitchAngle + INV_ALPHA_0;

  const involuteSteps = 4;
  const startR = Math.max(baseR, rootR);

  const parts: string[] = [];

  for (let i = 0; i < teeth; i++) {
    const thetaC = (2 * Math.PI * i) / teeth;

    // Right flank (clockwise side of tooth: thetaC - psi)
    const rightStartAngle = thetaC - halfBaseAngle;
    if (i === 0) {
      const [sx, sy] = polarToXY(rootR, rightStartAngle);
      parts.push(`M ${fmt(sx)} ${fmt(sy)}`);
    } else {
      const [sx, sy] = polarToXY(rootR, rightStartAngle);
      parts.push(`A ${fmt(rootR)} ${fmt(rootR)} 0 0 1 ${fmt(sx)} ${fmt(sy)}`);
    }

    if (rootR < baseR) {
      const [bx, by] = polarToXY(baseR, rightStartAngle);
      parts.push(`L ${fmt(bx)} ${fmt(by)}`);
    }

    for (let s = 1; s <= involuteSteps; s++) {
      const r = startR + ((outerR - startR) * s) / involuteSteps;
      const alpha = Math.acos(Math.min(1, baseR / r));
      const psi = halfBaseAngle - (Math.tan(alpha) - alpha);
      const [px, py] = polarToXY(r, thetaC - psi);
      parts.push(`L ${fmt(px)} ${fmt(py)}`);
    }

    // Tip arc
    const tipAlpha = Math.acos(Math.min(1, baseR / outerR));
    const tipPsi = Math.max(0.002, halfBaseAngle - (Math.tan(tipAlpha) - tipAlpha));
    const [tx2, ty2] = polarToXY(outerR, thetaC + tipPsi);
    parts.push(`A ${fmt(outerR)} ${fmt(outerR)} 0 0 1 ${fmt(tx2)} ${fmt(ty2)}`);

    // Left flank (counter-clockwise side of tooth: thetaC + psi)
    for (let s = involuteSteps - 1; s >= 0; s--) {
      const r = startR + ((outerR - startR) * s) / involuteSteps;
      const alpha = Math.acos(Math.min(1, baseR / r));
      const psi = halfBaseAngle - (Math.tan(alpha) - alpha);
      const [px, py] = polarToXY(r, thetaC + psi);
      parts.push(`L ${fmt(px)} ${fmt(py)}`);
    }

    if (rootR < baseR) {
      const [rx, ry] = polarToXY(rootR, thetaC + halfBaseAngle);
      parts.push(`L ${fmt(rx)} ${fmt(ry)}`);
    }
  }

  parts.push("Z");

  // Inner center bore hole (drawn in reverse winding for evenodd)
  if (boreRadius > 0.5) {
    parts.push(
      `M ${fmt(boreRadius)} 0 A ${fmt(boreRadius)} ${fmt(boreRadius)} 0 1 0 ${fmt(-boreRadius)} 0 A ${fmt(boreRadius)} ${fmt(boreRadius)} 0 1 0 ${fmt(boreRadius)} 0 Z`
    );
  }

  // Optional machined web lightening holes for larger gears
  if (includeLighteningHoles && rootR - boreRadius > 26) {
    const holeRingR = (rootR + boreRadius) * 0.52;
    const holeR = Math.min(14, (rootR - boreRadius) * 0.24);
    const numHoles = 5;
    for (let h = 0; h < numHoles; h++) {
      const ha = (2 * Math.PI * h) / numHoles;
      const [cx, cy] = polarToXY(holeRingR, ha);
      parts.push(
        `M ${fmt(cx + holeR)} ${fmt(cy)} A ${fmt(holeR)} ${fmt(holeR)} 0 1 0 ${fmt(cx - holeR)} ${fmt(cy)} A ${fmt(holeR)} ${fmt(holeR)} 0 1 0 ${fmt(cx + holeR)} ${fmt(cy)} Z`
      );
    }
  }

  return parts.join(" ");
}

/**
 * Generates an accurate SVG path for an internal involute ring gear
 * centered at (0,0), with inward tooth #0 centered along the +x axis (angle = 0).
 */
export function buildInternalRingGearPath(
  teeth: number,
  module: number,
  outerRadius: number
): string {
  const pitchR = (teeth * module) / 2;
  const baseR = pitchR * Math.cos(PRESSURE_ANGLE_RAD);
  const tipR = pitchR - 0.9 * module; // Inward tooth tip
  const rootR = pitchR + 1.15 * module; // Outward root

  const halfPitchAngle = (Math.PI / (2 * teeth)) * 0.965;
  const halfBaseAngle = Math.max(0.003, halfPitchAngle - INV_ALPHA_0);

  const involuteSteps = 4;
  const startR = Math.max(baseR, tipR);

  const parts: string[] = [];

  // Outer housing circle with 6 subtle mounting bolt ears/scallops? Clean machined circle + 6 bolt holes!
  parts.push(
    `M ${fmt(outerRadius)} 0 A ${fmt(outerRadius)} ${fmt(outerRadius)} 0 1 1 ${fmt(-outerRadius)} 0 A ${fmt(outerRadius)} ${fmt(outerRadius)} 0 1 1 ${fmt(outerRadius)} 0 Z`
  );

  // Bolt holes on outer ring flange
  const flangeMidR = (rootR + outerRadius) * 0.52;
  const boltR = Math.min(5.5, (outerRadius - rootR) * 0.24);
  if (boltR >= 2.2) {
    for (let b = 0; b < 6; b++) {
      const ba = (2 * Math.PI * b) / 6;
      const [bx, by] = polarToXY(flangeMidR, ba);
      parts.push(
        `M ${fmt(bx + boltR)} ${fmt(by)} A ${fmt(boltR)} ${fmt(boltR)} 0 1 0 ${fmt(bx - boltR)} ${fmt(by)} A ${fmt(boltR)} ${fmt(boltR)} 0 1 0 ${fmt(bx + boltR)} ${fmt(by)} Z`
      );
    }
  }

  // Inner ring tooth contour
  for (let i = 0; i < teeth; i++) {
    const thetaC = (2 * Math.PI * i) / teeth;

    const psiAtStart = halfPitchAngle + (Math.tan(Math.acos(Math.min(1, baseR / startR))) - Math.acos(Math.min(1, baseR / startR)) - INV_ALPHA_0);
    const psiRoot = halfPitchAngle + (Math.tan(Math.acos(Math.min(1, baseR / rootR))) - Math.acos(Math.min(1, baseR / rootR)) - INV_ALPHA_0);

    // Move/arc along rootR to the right edge of inward tooth i
    const [rx1, ry1] = polarToXY(rootR, thetaC - psiRoot);
    if (i === 0) {
      parts.push(`M ${fmt(rx1)} ${fmt(ry1)}`);
    } else {
      parts.push(`A ${fmt(rootR)} ${fmt(rootR)} 0 0 1 ${fmt(rx1)} ${fmt(ry1)}`);
    }

    // Flank inward from rootR to startR
    for (let s = involuteSteps - 1; s >= 0; s--) {
      const r = startR + ((rootR - startR) * s) / involuteSteps;
      const alpha = Math.acos(Math.min(1, baseR / r));
      const psi = Math.max(0.002, halfPitchAngle + (Math.tan(alpha) - alpha - INV_ALPHA_0));
      const [px, py] = polarToXY(r, thetaC - psi);
      parts.push(`L ${fmt(px)} ${fmt(py)}`);
    }

    if (tipR < baseR) {
      const [tx1, ty1] = polarToXY(tipR, thetaC - Math.min(psiAtStart, halfBaseAngle));
      parts.push(`L ${fmt(tx1)} ${fmt(ty1)}`);
      const [tx2, ty2] = polarToXY(tipR, thetaC + Math.min(psiAtStart, halfBaseAngle));
      parts.push(`A ${fmt(tipR)} ${fmt(tipR)} 0 0 1 ${fmt(tx2)} ${fmt(ty2)}`);
    } else {
      const [tx2, ty2] = polarToXY(tipR, thetaC + psiAtStart);
      parts.push(`A ${fmt(tipR)} ${fmt(tipR)} 0 0 1 ${fmt(tx2)} ${fmt(ty2)}`);
    }

    // Flank outward from startR to rootR
    for (let s = 0; s <= involuteSteps; s++) {
      const r = startR + ((rootR - startR) * s) / involuteSteps;
      const alpha = Math.acos(Math.min(1, baseR / r));
      const psi = Math.max(0.002, halfPitchAngle + (Math.tan(alpha) - alpha - INV_ALPHA_0));
      const [px, py] = polarToXY(r, thetaC + psi);
      parts.push(`L ${fmt(px)} ${fmt(py)}`);
    }
  }

  parts.push("Z");
  return parts.join(" ");
}
