export type TrainType =
  | "full"
  | "sun-planet"
  | "ring-planet"
  | "vernier"
  | "dual-sun";

export type OperatingMode =
  | "fix-ring"
  | "fix-carrier"
  | "fix-sun"
  | "fix-sun2"
  | "lock-planet"
  | "differential";

export type MemberId = "sun" | "sun2" | "carrier" | "ring" | "ring2" | "planet";

export interface MechanismConfig {
  trainType: TrainType;
  mode: OperatingMode;
  zSun: number;
  /** Second coaxial sun gear teeth (used in Dual-Sun mode) */
  zSun2: number;
  zPlanet: number;
  /** Direct ring gear teeth (used in Ring & Planet Only mode) */
  zRing: number;
  nPlanets: number;
  /** Tooth offset ΔZ for Vernier Split-Ring mode */
  vernierDelta: number;
  /** Primary input RPM */
  inputRpm: number;
  /** Secondary input RPM (used only in Differential mode for Carrier) */
  secondaryRpm: number;
  /** Swap input and output members in 1-DOF modes */
  swapInputOutput: boolean;
}

export interface KinematicState {
  trainType: TrainType;
  zSun: number;
  zSun2: number;
  zPlanet: number;
  zRing: number;
  zPlanet2: number;
  zRing2: number;
  fixedMember: MemberId | null;
  inputMember: MemberId;
  secondaryInputMember: MemberId | null;
  outputMember: MemberId;
  sunRpm: number;
  /** Secondary output/differential Sun 2 angular velocity (RPM) in dual-sun mode */
  sun2Rpm: number;
  carrierRpm: number;
  ringRpm: number;
  /** Output Vernier Ring 2 angular velocity (RPM) when trainType === 'vernier' */
  ring2Rpm: number;
  /** Absolute angular velocity of each planet around its own center (RPM) */
  planetRpm: number;
  /** Planet angular velocity relative to the carrier frame (RPM) */
  planetRelCarrierRpm: number;
  /** Exact analytical 1-DOF gear ratio: ω_in / ω_out (null in 2-DOF or locked) */
  transmissionRatio: number | null;
  /** Live instantaneous speed ratio ω_in / ω_out (also computed in 2-DOF when output ≠ 0) */
  effectiveSpeedRatio: number | null;
  /** Ideal mechanical advantage |T_out / T_in| (|transmissionRatio| in 1-DOF; Willis torque split in 2-DOF) */
  mechanicalAdvantage: number | null;
  /** Signed ideal torque ratio: outputTorque / inputTorque (null in 2-DOF or locked) */
  torqueRatio: number | null;
  /** Exact reduced integer fraction speed ratio ω_out / ω_in (e.g. "1/4", "−2/19", "4/3") */
  exactRatioLabel: string;
  /** Active input-to-output power path label (e.g. "Sun → Carrier") */
  powerFlowLabel: string;
  /** True when 1-DOF output is kinematically locked relative to input */
  isLocked: boolean;
  modeLabel: string;
  kinematicFormula: string;
  directionDescription: string;
}

export interface MechanismPreset {
  id: string;
  name: string;
  subtitle: string;
  config: MechanismConfig;
}

export const MECHANISM_PRESETS: MechanismPreset[] = [
  {
    id: "reduction-4-1",
    name: "4:1 Planetary Hub",
    subtitle: "Full train · Ring fixed",
    config: {
      trainType: "full",
      mode: "fix-ring",
      zSun: 16,
      zSun2: 17,
      zPlanet: 16,
      zRing: 48,
      nPlanets: 4,
      vernierDelta: 1,
      inputRpm: 24,
      secondaryRpm: 8,
      swapInputOutput: false,
    },
  },
  {
    id: "reverse-star",
    name: "Reverse Star Drive",
    subtitle: "Full train · Carrier fixed",
    config: {
      trainType: "full",
      mode: "fix-carrier",
      zSun: 15,
      zSun2: 16,
      zPlanet: 15,
      zRing: 45,
      nPlanets: 3,
      vernierDelta: 1,
      inputRpm: 24,
      secondaryRpm: 0,
      swapInputOutput: false,
    },
  },
  {
    id: "vernier-split-ring",
    name: "Vernier Split-Ring (−98:1)",
    subtitle: "Dual ring · ΔZ = +1 tooth offset",
    config: {
      trainType: "vernier",
      mode: "fix-ring",
      zSun: 16,
      zSun2: 17,
      zPlanet: 16,
      zRing: 48,
      nPlanets: 4,
      vernierDelta: 1,
      inputRpm: 48,
      secondaryRpm: 0,
      swapInputOutput: false,
    },
  },
  {
    id: "sun-planet-epicycloid",
    name: "Sun & Planet Epicycloid",
    subtitle: "No ring · Cardioid tooth trace",
    config: {
      trainType: "sun-planet",
      mode: "fix-sun",
      zSun: 18,
      zSun2: 19,
      zPlanet: 18,
      zRing: 54,
      nPlanets: 1,
      vernierDelta: 1,
      inputRpm: 16,
      secondaryRpm: 0,
      swapInputOutput: false,
    },
  },
  {
    id: "ring-planet-hypocycloid",
    name: "Ring & Planet Hypocycloid",
    subtitle: "No sun · 2:1 Cardan Tusi couple",
    config: {
      trainType: "ring-planet",
      mode: "fix-ring",
      zSun: 18,
      zSun2: 19,
      zPlanet: 18,
      zRing: 36,
      nPlanets: 1,
      vernierDelta: 1,
      inputRpm: 16,
      secondaryRpm: 0,
      swapInputOutput: false,
    },
  },
  {
    id: "dual-sun-paradox",
    name: "Dual-Sun Paradox (9.5:1)",
    subtitle: "No ring · Zs1=18 / Zs2=19",
    config: {
      trainType: "dual-sun",
      mode: "fix-sun",
      zSun: 18,
      zSun2: 19,
      zPlanet: 18,
      zRing: 54,
      nPlanets: 3,
      vernierDelta: 1,
      inputRpm: 24,
      secondaryRpm: 8,
      swapInputOutput: false,
    },
  },
  {
    id: "watt-sun-planet",
    name: "Watt's Sun & Planet",
    subtitle: "No ring · Non-rotating planet (2×)",
    config: {
      trainType: "sun-planet",
      mode: "lock-planet",
      zSun: 18,
      zSun2: 19,
      zPlanet: 18,
      zRing: 54,
      nPlanets: 1,
      vernierDelta: 1,
      inputRpm: 14,
      secondaryRpm: 0,
      swapInputOutput: false,
    },
  },
  {
    id: "differential-split",
    name: "Differential Mixer",
    subtitle: "Full train · Dual independent inputs",
    config: {
      trainType: "full",
      mode: "differential",
      zSun: 20,
      zSun2: 21,
      zPlanet: 10,
      zRing: 40,
      nPlanets: 3,
      vernierDelta: 1,
      inputRpm: 24,
      secondaryRpm: 6,
      swapInputOutput: false,
    },
  },
];

function gcdInt(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function formatExactRatio(num: number, den: number): string {
  const a = Math.abs(Math.round(num));
  const b = Math.abs(Math.round(den));
  if (a === 0 && b === 0) return "—";
  if (b === 0) return "∞";
  if (a === 0) return "0/1";
  const sign = (num < 0) !== (den < 0) ? "−" : "";
  const g = gcdInt(a, b);
  return `${sign}${a / g}/${b / g}`;
}

function getMemberDisplayName(member: MemberId, trainType: TrainType): string {
  switch (member) {
    case "sun":
      return trainType === "dual-sun" ? "Sun 1" : "Sun";
    case "sun2":
      return "Sun 2";
    case "carrier":
      return "Carrier";
    case "ring":
      return trainType === "vernier" ? "Ring 1" : "Ring";
    case "ring2":
      return "Ring 2";
    case "planet":
      return "Planet";
  }
}

/**
 * Solve epicyclic kinematics for Full Planetary (S+P+R), Sun & Planet Only (S+P),
 * Ring & Planet Only (P+R), Dual-Sun (S1+S2+P1+P2), or Vernier Split-Ring (S+P+R1+R2).
 */
export function solveKinematics(config: MechanismConfig): KinematicState {
  const {
    trainType,
    mode,
    zSun,
    zPlanet,
    vernierDelta,
    inputRpm,
    secondaryRpm,
    swapInputOutput,
  } = config;
  const zRing =
    trainType === "ring-planet"
      ? Math.max(zPlanet + 6, Math.min(200, config.zRing))
      : zSun + 2 * zPlanet;
  const effectiveDelta = vernierDelta === 0 ? 1 : vernierDelta;

  // For dual-sun: Zs2 is directly selectable while Zp2 = Zs1 + Zp1 - Zs2 (equal center distance)
  const maxDualSun2 = Math.max(6, zSun + zPlanet - 5);
  const zSun2 =
    trainType === "dual-sun"
      ? Math.max(6, Math.min(maxDualSun2, config.zSun2))
      : zSun;
  const zPlanet2 =
    trainType === "dual-sun"
      ? zSun + zPlanet - zSun2
      : Math.max(5, zPlanet + effectiveDelta);
  const zRing2 = zRing + (zPlanet2 - zPlanet);

  let sunRpm = 0;
  let sun2Rpm = 0;
  let carrierRpm = 0;
  let ringRpm = 0;
  let ring2Rpm = 0;
  let fixedMember: MemberId | null = null;
  let inputMember: MemberId = "sun";
  let secondaryInputMember: MemberId | null = null;
  let outputMember: MemberId = "carrier";
  let modeLabel = "";
  let kinematicFormula = "";

  let ratioNum = 1;
  let ratioDen = 1;
  let isLocked = false;
  let diffTorqueNum = 1;
  let diffTorqueDen = 1;
  let diffSpeedNum = 0;
  let diffSpeedDen = 1;

  if (trainType === "dual-sun") {
    const dualRatioFactor = (zSun * zPlanet2) / (zSun2 * zPlanet);
    const paradoxNum = zSun2 * zPlanet - zSun * zPlanet2;
    const paradoxDen = zSun2 * zPlanet;
    if (mode === "fix-carrier") {
      fixedMember = "carrier";
      carrierRpm = 0;
      if (!swapInputOutput) {
        inputMember = "sun";
        outputMember = "sun2";
        sunRpm = inputRpm;
        sun2Rpm = dualRatioFactor * sunRpm;
        ratioNum = zSun2 * zPlanet;
        ratioDen = zSun * zPlanet2;
        modeLabel = `Dual-Sun Compound (${zSun}→${zSun2})`;
        kinematicFormula = `ω_s2 = (Zs1·Zp2)/(Zs2·Zp1) · ω_s1 = (${zSun * zPlanet2}/${paradoxDen}) · ω_s1`;
      } else {
        inputMember = "sun2";
        outputMember = "sun";
        sun2Rpm = inputRpm;
        sunRpm = sun2Rpm / dualRatioFactor;
        ratioNum = zSun * zPlanet2;
        ratioDen = zSun2 * zPlanet;
        modeLabel = `Dual-Sun Compound (${zSun2}→${zSun})`;
        kinematicFormula = `ω_s1 = (Zs2·Zp1)/(Zs1·Zp2) · ω_s2 = (${paradoxDen}/${zSun * zPlanet2}) · ω_s2`;
      }
    } else if (mode === "fix-sun2") {
      const paradox2Num = zSun * zPlanet2 - zSun2 * zPlanet;
      const paradox2Den = zSun * zPlanet2;
      fixedMember = "sun2";
      sun2Rpm = 0;
      if (Math.abs(paradox2Num) <= 1e-6) {
        isLocked = true;
      }
      if (!swapInputOutput) {
        inputMember = "carrier";
        outputMember = "sun";
        carrierRpm = inputRpm;
        sunRpm = (paradox2Num / paradox2Den) * carrierRpm;
        ratioNum = paradox2Den;
        ratioDen = paradox2Num;
        modeLabel = `Dual-Sun Paradox · Sun 2 Fixed (Zs1=${zSun}, Zs2=${zSun2})`;
        kinematicFormula = `ω_s1 = [(Zs1·Zp2 − Zs2·Zp1)/(Zs1·Zp2)] · ω_c = (${paradox2Num}/${paradox2Den}) · ω_c`;
      } else {
        inputMember = "sun";
        outputMember = "carrier";
        sunRpm = inputRpm;
        carrierRpm =
          Math.abs(paradox2Num) > 1e-6 ? (paradox2Den / paradox2Num) * sunRpm : 0;
        ratioNum = paradox2Num;
        ratioDen = paradox2Den;
        modeLabel = `Dual-Sun Paradox · Sun 2 Fixed (Zs1=${zSun}, Zs2=${zSun2})`;
        kinematicFormula = `ω_c = [(Zs1·Zp2)/(Zs1·Zp2 − Zs2·Zp1)] · ω_s1 = (${paradox2Den}/${paradox2Num}) · ω_s1`;
      }
    } else if (mode === "differential") {
      fixedMember = null;
      inputMember = "sun";
      secondaryInputMember = "carrier";
      outputMember = "sun2";
      sunRpm = inputRpm;
      carrierRpm = secondaryRpm;
      sun2Rpm = carrierRpm + dualRatioFactor * (sunRpm - carrierRpm);
      diffTorqueNum = zSun2 * zPlanet;
      diffTorqueDen = zSun * zPlanet2;
      diffSpeedNum = zSun2 * zPlanet * sunRpm;
      diffSpeedDen =
        zSun2 * zPlanet * carrierRpm + zSun * zPlanet2 * (sunRpm - carrierRpm);
      modeLabel = `Dual-Sun 2-DOF Differential`;
      kinematicFormula = `ω_s2 = ω_c + [(Zs1·Zp2)/(Zs2·Zp1)]·(ω_s1 − ω_c)`;
    } else {
      // Default: fix-sun (Fergusson's Mechanical Paradox)
      fixedMember = "sun";
      sunRpm = 0;
      if (Math.abs(paradoxNum) <= 1e-6) {
        isLocked = true;
      }
      if (!swapInputOutput) {
        inputMember = "carrier";
        outputMember = "sun2";
        carrierRpm = inputRpm;
        sun2Rpm = (paradoxNum / paradoxDen) * carrierRpm;
        ratioNum = paradoxDen;
        ratioDen = paradoxNum;
        modeLabel = `Dual-Sun Paradox (Zs1=${zSun}, Zs2=${zSun2})`;
        kinematicFormula = `ω_s2 = [(Zs2·Zp1 − Zs1·Zp2)/(Zs2·Zp1)] · ω_c = (${paradoxNum}/${paradoxDen}) · ω_c`;
      } else {
        inputMember = "sun2";
        outputMember = "carrier";
        sun2Rpm = inputRpm;
        carrierRpm =
          Math.abs(paradoxNum) > 1e-6 ? (paradoxDen / paradoxNum) * sun2Rpm : 0;
        ratioNum = paradoxNum;
        ratioDen = paradoxDen;
        modeLabel = `Dual-Sun Paradox (Zs1=${zSun}, Zs2=${zSun2})`;
        kinematicFormula = `ω_c = [(Zs2·Zp1)/(Zs2·Zp1 − Zs1·Zp2)] · ω_s2 = (${paradoxDen}/${paradoxNum}) · ω_s2`;
      }
    }
  } else if (trainType === "vernier") {
    fixedMember = "ring";
    ringRpm = 0;
    outputMember = "ring2";
    const numR2 = zPlanet * zRing2 - zPlanet2 * zRing;
    const denR2 = zPlanet * zRing2;
    if (Math.abs(numR2) <= 1e-6) {
      isLocked = true;
    }
    if (!swapInputOutput) {
      inputMember = "sun";
      sunRpm = inputRpm;
      carrierRpm = (zSun / (zSun + zRing)) * sunRpm;
      ratioNum = (zSun + zRing) * denR2;
      ratioDen = zSun * numR2;
    } else {
      inputMember = "carrier";
      carrierRpm = inputRpm;
      sunRpm = ((zSun + zRing) / zSun) * carrierRpm;
      ratioNum = denR2;
      ratioDen = numR2;
    }
    ring2Rpm = (numR2 / denR2) * carrierRpm;
    modeLabel = `Vernier Split-Ring (ΔZ = ${effectiveDelta > 0 ? `+${effectiveDelta}` : effectiveDelta})`;
    kinematicFormula = `ω_r2 = [(Zp·Zr2 − Zp2·Zr1) / (Zp·Zr2)] · ω_c = (${numR2} / ${denR2}) · ω_c`;
  } else if (trainType === "sun-planet") {
    if (mode === "fix-sun") {
      fixedMember = "sun";
      sunRpm = 0;
      inputMember = "carrier";
      outputMember = "planet";
      carrierRpm = inputRpm;
      ratioNum = zPlanet;
      ratioDen = zSun + zPlanet;
      modeLabel = "Epicycloid Orbit (Sun Fixed)";
      kinematicFormula = `ω_p = (1 + Zs/Zp) · ω_c = (1 + ${zSun}/${zPlanet}) · ω_c`;
    } else if (mode === "fix-carrier") {
      fixedMember = "carrier";
      carrierRpm = 0;
      if (!swapInputOutput) {
        inputMember = "sun";
        outputMember = "planet";
        sunRpm = inputRpm;
        ratioNum = -zPlanet;
        ratioDen = zSun;
        modeLabel = "External Spur Mesh";
        kinematicFormula = `ω_p = -(Zs / Zp) · ω_s = -(${zSun} / ${zPlanet}) · ω_s`;
      } else {
        inputMember = "planet";
        outputMember = "sun";
        sunRpm = -(zPlanet / zSun) * inputRpm;
        ratioNum = -zSun;
        ratioDen = zPlanet;
        modeLabel = "External Spur Mesh";
        kinematicFormula = `ω_s = -(Zp / Zs) · ω_p = -(${zPlanet} / ${zSun}) · ω_p`;
      }
    } else if (mode === "lock-planet") {
      fixedMember = "planet";
      if (!swapInputOutput) {
        inputMember = "carrier";
        outputMember = "sun";
        carrierRpm = inputRpm;
        sunRpm = ((zSun + zPlanet) / zSun) * carrierRpm;
        ratioNum = zSun;
        ratioDen = zSun + zPlanet;
        modeLabel = "Watt's Sun & Planet (ω_p = 0)";
        kinematicFormula = `ω_s = [(Zs + Zp) / Zs] · ω_c = (${zSun + zPlanet} / ${zSun}) · ω_c`;
      } else {
        inputMember = "sun";
        outputMember = "carrier";
        sunRpm = inputRpm;
        carrierRpm = (zSun / (zSun + zPlanet)) * sunRpm;
        ratioNum = zSun + zPlanet;
        ratioDen = zSun;
        modeLabel = "Watt's Sun & Planet (ω_p = 0)";
        kinematicFormula = `ω_c = [Zs / (Zs + Zp)] · ω_s = (${zSun} / ${zSun + zPlanet}) · ω_s`;
      }
    } else {
      fixedMember = null;
      inputMember = "sun";
      secondaryInputMember = "carrier";
      outputMember = "planet";
      sunRpm = inputRpm;
      carrierRpm = secondaryRpm;
      diffTorqueNum = zPlanet;
      diffTorqueDen = zSun;
      diffSpeedNum = zPlanet * sunRpm;
      diffSpeedDen = (zPlanet + zSun) * carrierRpm - zSun * sunRpm;
      modeLabel = "Open 2-DOF Sun & Planet";
      kinematicFormula = `ω_p = ω_c − (Zs / Zp)·(ω_s − ω_c)`;
    }
  } else if (trainType === "ring-planet") {
    if (mode === "fix-ring") {
      fixedMember = "ring";
      ringRpm = 0;
      inputMember = "carrier";
      outputMember = "planet";
      carrierRpm = inputRpm;
      ratioNum = zPlanet;
      ratioDen = zPlanet - zRing;
      modeLabel =
        zRing === 2 * zPlanet
          ? "Cardan / Tusi Couple (Ring Fixed)"
          : "Hypocycloid Orbit (Ring Fixed)";
      kinematicFormula = `ω_p = (1 − Zr/Zp) · ω_c = (1 − ${zRing}/${zPlanet}) · ω_c`;
    } else if (mode === "fix-carrier") {
      fixedMember = "carrier";
      carrierRpm = 0;
      if (!swapInputOutput) {
        inputMember = "ring";
        outputMember = "planet";
        ringRpm = inputRpm;
        ratioNum = zPlanet;
        ratioDen = zRing;
        modeLabel = "Internal Spur Mesh";
        kinematicFormula = `ω_p = (Zr / Zp) · ω_r = (${zRing} / ${zPlanet}) · ω_r`;
      } else {
        inputMember = "planet";
        outputMember = "ring";
        ringRpm = (zPlanet / zRing) * inputRpm;
        ratioNum = zRing;
        ratioDen = zPlanet;
        modeLabel = "Internal Mesh Reduction";
        kinematicFormula = `ω_r = (Zp / Zr) · ω_p = (${zPlanet} / ${zRing}) · ω_p`;
      }
    } else if (mode === "lock-planet") {
      fixedMember = "planet";
      if (!swapInputOutput) {
        inputMember = "carrier";
        outputMember = "ring";
        carrierRpm = inputRpm;
        ringRpm = ((zRing - zPlanet) / zRing) * carrierRpm;
        ratioNum = zRing;
        ratioDen = zRing - zPlanet;
        modeLabel = "Non-Rotating Planet (ω_p = 0)";
        kinematicFormula = `ω_r = [(Zr − Zp) / Zr] · ω_c = (${zRing - zPlanet} / ${zRing}) · ω_c`;
      } else {
        inputMember = "ring";
        outputMember = "carrier";
        ringRpm = inputRpm;
        carrierRpm = (zRing / (zRing - zPlanet)) * ringRpm;
        ratioNum = zRing - zPlanet;
        ratioDen = zRing;
        modeLabel = "Non-Rotating Planet (ω_p = 0)";
        kinematicFormula = `ω_c = [Zr / (Zr − Zp)] · ω_r = (${zRing} / ${zRing - zPlanet}) · ω_r`;
      }
    } else {
      fixedMember = null;
      inputMember = "ring";
      secondaryInputMember = "carrier";
      outputMember = "planet";
      ringRpm = inputRpm;
      carrierRpm = secondaryRpm;
      diffTorqueNum = zPlanet;
      diffTorqueDen = zRing;
      diffSpeedNum = zPlanet * ringRpm;
      diffSpeedDen = (zPlanet - zRing) * carrierRpm + zRing * ringRpm;
      modeLabel = "Open 2-DOF Ring & Planet";
      kinematicFormula = `ω_p = ω_c + (Zr / Zp)·(ω_r − ω_c)`;
    }
  } else {
    if (mode === "fix-ring") {
      fixedMember = "ring";
      ringRpm = 0;
      if (!swapInputOutput) {
        inputMember = "sun";
        outputMember = "carrier";
        sunRpm = inputRpm;
        carrierRpm = (zSun / (zSun + zRing)) * sunRpm;
        ratioNum = zSun + zRing;
        ratioDen = zSun;
        modeLabel = "Planetary Reduction";
        kinematicFormula = `ω_c = [Zs / (Zs + Zr)] · ω_s = (${zSun} / ${zSun + zRing}) · ω_s`;
      } else {
        inputMember = "carrier";
        outputMember = "sun";
        carrierRpm = inputRpm;
        sunRpm = ((zSun + zRing) / zSun) * carrierRpm;
        ratioNum = zSun;
        ratioDen = zSun + zRing;
        modeLabel = "High-Ratio Overdrive";
        kinematicFormula = `ω_s = [(Zs + Zr) / Zs] · ω_c = (${zSun + zRing} / ${zSun}) · ω_c`;
      }
    } else if (mode === "fix-carrier") {
      fixedMember = "carrier";
      carrierRpm = 0;
      if (!swapInputOutput) {
        inputMember = "sun";
        outputMember = "ring";
        sunRpm = inputRpm;
        ringRpm = -(zSun / zRing) * sunRpm;
        ratioNum = -zRing;
        ratioDen = zSun;
        modeLabel = "Star / Reverse Drive";
        kinematicFormula = `ω_r = -(Zs / Zr) · ω_s = -(${zSun} / ${zRing}) · ω_s`;
      } else {
        inputMember = "ring";
        outputMember = "sun";
        ringRpm = inputRpm;
        sunRpm = -(zRing / zSun) * ringRpm;
        ratioNum = -zSun;
        ratioDen = zRing;
        modeLabel = "Reverse Overdrive";
        kinematicFormula = `ω_s = -(Zr / Zs) · ω_r = -(${zRing} / ${zSun}) · ω_r`;
      }
    } else if (mode === "fix-sun") {
      fixedMember = "sun";
      sunRpm = 0;
      if (!swapInputOutput) {
        inputMember = "carrier";
        outputMember = "ring";
        carrierRpm = inputRpm;
        ringRpm = ((zSun + zRing) / zRing) * carrierRpm;
        ratioNum = zRing;
        ratioDen = zSun + zRing;
        modeLabel = "Solar-Fixed Overdrive";
        kinematicFormula = `ω_r = [(Zs + Zr) / Zr] · ω_c = (${zSun + zRing} / ${zRing}) · ω_c`;
      } else {
        inputMember = "ring";
        outputMember = "carrier";
        ringRpm = inputRpm;
        carrierRpm = (zRing / (zSun + zRing)) * ringRpm;
        ratioNum = zSun + zRing;
        ratioDen = zRing;
        modeLabel = "Solar-Fixed Reduction";
        kinematicFormula = `ω_c = [Zr / (Zs + Zr)] · ω_r = (${zRing} / ${zSun + zRing}) · ω_r`;
      }
    } else {
      fixedMember = null;
      inputMember = "sun";
      secondaryInputMember = "carrier";
      outputMember = "ring";
      sunRpm = inputRpm;
      carrierRpm = secondaryRpm;
      ringRpm = ((zSun + zRing) * carrierRpm - zSun * sunRpm) / zRing;
      diffTorqueNum = zRing;
      diffTorqueDen = zSun;
      diffSpeedNum = zRing * sunRpm;
      diffSpeedDen = (zSun + zRing) * carrierRpm - zSun * sunRpm;
      modeLabel = "2-DOF Differential";
      kinematicFormula = `ω_r = [(Zs + Zr)·ω_c − Zs·ω_s] / Zr`;
    }
  }

  const planetRelCarrierRpm =
    trainType === "ring-planet"
      ? (zRing / zPlanet) * (ringRpm - carrierRpm)
      : -(zSun / zPlanet) * (sunRpm - carrierRpm);
  const planetRpm = carrierRpm + planetRelCarrierRpm;

  const getSpeed = (m: MemberId) =>
    m === "sun"
      ? sunRpm
      : m === "sun2"
        ? sun2Rpm
        : m === "carrier"
          ? carrierRpm
          : m === "ring"
            ? ringRpm
            : m === "ring2"
              ? ring2Rpm
              : planetRpm;

  const inSpeed = getSpeed(inputMember);
  const outSpeed = getSpeed(outputMember);
  const isDifferentialMode = trainType !== "vernier" && mode === "differential";

  const transmissionRatio =
    isDifferentialMode || isLocked || Math.abs(ratioDen) < 1e-6
      ? null
      : ratioNum / ratioDen;

  const effectiveSpeedRatio = isDifferentialMode
    ? Math.abs(outSpeed) > 1e-6
      ? inSpeed / outSpeed
      : null
    : transmissionRatio;

  const torqueRatio = transmissionRatio;

  const mechanicalAdvantage = isDifferentialMode
    ? Math.abs(diffTorqueDen) > 1e-6
      ? Math.abs(diffTorqueNum / diffTorqueDen)
      : null
    : transmissionRatio !== null
      ? Math.abs(transmissionRatio)
      : null;

  const exactRatioLabel = isDifferentialMode
    ? formatExactRatio(diffSpeedDen, diffSpeedNum)
    : isLocked || Math.abs(ratioNum) < 1e-6
      ? "0/1"
      : formatExactRatio(ratioDen, ratioNum);

  const powerFlowLabel =
    secondaryInputMember !== null
      ? `${getMemberDisplayName(inputMember, trainType)} + ${getMemberDisplayName(secondaryInputMember, trainType)} → ${getMemberDisplayName(outputMember, trainType)}`
      : `${getMemberDisplayName(inputMember, trainType)} → ${getMemberDisplayName(outputMember, trainType)}`;

  let directionDescription = "Stationary";
  if (trainType === "dual-sun") {
    if (mode === "differential") {
      directionDescription =
        "Dual-sun open differential · Independent Sun 1 & Carrier drive Sun 2";
    } else if (mode === "fix-carrier") {
      directionDescription =
        zSun2 === zSun
          ? "Equal sun teeth (Zs1 = Zs2) · Sun 1 and Sun 2 rotate at 1:1"
          : "Coaxial compound dual-sun train · Sun 1 drives Sun 2 in same direction";
    } else if (mode === "fix-sun2") {
      directionDescription =
        zSun2 === zSun
          ? "Equal sun teeth (Zs1 = Zs2) · Sun 1 stays locked with fixed Sun 2 (adjust Zs1 or Zs2)"
          : "Fergusson's mechanical paradox · Sun 2 fixed while Carrier drives Sun 1";
    } else if (zSun2 === zSun) {
      directionDescription =
        "Equal sun teeth (Zs1 = Zs2) · Sun 2 stays locked with fixed Sun 1 (adjust Zs1 or Zs2)";
    } else {
      directionDescription =
        "Fergusson's mechanical paradox · Sun 1 fixed while Carrier drives Sun 2";
    }
  } else if (trainType === "vernier") {
    directionDescription =
      "Split-ring differential vernier · Dual coaxial rings differ by ΔZ teeth for ultra-high reduction";
  } else if (mode === "differential") {
    directionDescription =
      trainType === "sun-planet"
        ? "Dual independent Sun & Carrier inputs driving Planet spin"
        : trainType === "ring-planet"
          ? "Dual independent Ring & Carrier inputs driving Planet spin"
          : "Dual independent inputs driving Ring output";
  } else if (Math.abs(inSpeed) < 1e-6) {
    directionDescription = "Input paused (0 RPM)";
  } else if (mode === "lock-planet") {
    directionDescription =
      "Planet held non-rotating (ω_p = 0) while orbiting";
  } else if (transmissionRatio !== null && transmissionRatio < 0) {
    directionDescription = "Output reverses direction relative to input";
  } else if (transmissionRatio !== null && Math.abs(transmissionRatio) > 1.001) {
    directionDescription = "Speed reduction · Torque multiplication";
  } else if (transmissionRatio !== null && Math.abs(transmissionRatio) < 0.999) {
    directionDescription = "Speed overdrive · Torque reduction";
  } else {
    directionDescription = "Direct 1:1 coupling";
  }

  return {
    trainType,
    zSun,
    zSun2,
    zPlanet,
    zRing,
    zPlanet2,
    zRing2,
    fixedMember,
    inputMember,
    secondaryInputMember,
    outputMember,
    sunRpm,
    sun2Rpm,
    carrierRpm,
    ringRpm,
    ring2Rpm,
    planetRpm,
    planetRelCarrierRpm,
    transmissionRatio,
    effectiveSpeedRatio,
    mechanicalAdvantage,
    torqueRatio,
    exactRatioLabel,
    powerFlowLabel,
    isLocked,
    modeLabel,
    kinematicFormula,
    directionDescription,
  };
}

export function rpmToRadPerSec(rpm: number): number {
  return (rpm * 2 * Math.PI) / 60;
}

export function normalizeDeg(rad: number): number {
  const deg = ((rad * 180) / Math.PI) % 360;
  return deg < 0 ? deg + 360 : deg;
}
