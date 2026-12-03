import React from "react";
import { ArrowLeftRight, Sparkles } from "lucide-react";
import {
  KinematicState,
  MECHANISM_PRESETS,
  MechanismConfig,
  OperatingMode,
  normalizeDeg,
} from "../kinematics/epicyclicPhysics";
import {
  computePlanetPlacements,
  findNearestSymmetricSun,
  getMaxPhysicalPlanets,
  getMaxPhysicalPlanetsRingOnly,
} from "../kinematics/gearGeometry";

interface ControlDeckProps {
  config: MechanismConfig;
  kinematics: KinematicState;
  sunAngleRad: number;
  sun2AngleRad: number;
  carrierAngleRad: number;
  ringAngleRad: number;
  ring2AngleRad: number;
  onChangeConfig: (updater: (prev: MechanismConfig) => MechanismConfig) => void;
  onSelectPreset: (presetId: string) => void;
}

const FULL_MODE_OPTIONS: { id: OperatingMode; label: string }[] = [
  { id: "fix-ring", label: "Fix Ring" },
  { id: "fix-carrier", label: "Fix Carrier" },
  { id: "fix-sun", label: "Fix Sun" },
  { id: "differential", label: "Differential" },
];

const SUN_PLANET_MODE_OPTIONS: { id: OperatingMode; label: string }[] = [
  { id: "fix-sun", label: "Fix Sun" },
  { id: "fix-carrier", label: "Fix Carrier" },
  { id: "lock-planet", label: "Lock Planet" },
  { id: "differential", label: "Dual Input" },
];

const DUAL_SUN_MODE_OPTIONS: { id: OperatingMode; label: string }[] = [
  { id: "fix-sun", label: "Fix Sun 1" },
  { id: "fix-sun2", label: "Fix Sun 2" },
  { id: "fix-carrier", label: "Fix Carrier" },
  { id: "differential", label: "Dual Input" },
];

const RING_PLANET_MODE_OPTIONS: { id: OperatingMode; label: string }[] = [
  { id: "fix-ring", label: "Fix Ring" },
  { id: "fix-carrier", label: "Fix Carrier" },
  { id: "lock-planet", label: "Lock Planet" },
  { id: "differential", label: "Dual Input" },
];

const VERNIER_DELTAS = [-3, -2, -1, 1, 2, 3];

function formatSigned(val: number, decimals = 1): string {
  const fixed = Math.abs(val) < 0.005 ? (0).toFixed(decimals) : val.toFixed(decimals);
  return val > 0.005 ? `+${fixed}` : fixed;
}

export const ControlDeck: React.FC<ControlDeckProps> = ({
  config,
  kinematics,
  sunAngleRad,
  sun2AngleRad,
  carrierAngleRad,
  ringAngleRad,
  ring2AngleRad,
  onChangeConfig,
  onSelectPreset,
}) => {
  const isVernier = config.trainType === "vernier";
  const isDualSun = config.trainType === "dual-sun";
  const isRingPlanet = config.trainType === "ring-planet";
  const includeSun = !isRingPlanet;
  const includeRing =
    config.trainType === "full" || isVernier || isRingPlanet;
  const maxPlanets = isDualSun
    ? Math.min(
        getMaxPhysicalPlanets(config.zSun, config.zPlanet),
        getMaxPhysicalPlanets(kinematics.zSun2, kinematics.zPlanet2)
      )
    : isRingPlanet
      ? getMaxPhysicalPlanetsRingOnly(kinematics.zRing, config.zPlanet)
      : getMaxPhysicalPlanets(config.zSun, config.zPlanet);
  const { isSymmetric } = computePlanetPlacements(
    config.zSun,
    config.zPlanet,
    config.nPlanets,
    includeRing,
    includeSun,
    isRingPlanet ? kinematics.zRing : undefined
  );
  const zRing = kinematics.zRing;
  const symmetricSunCandidate = findNearestSymmetricSun(
    config.zSun,
    config.zPlanet,
    config.nPlanets
  );

  // Live conservation terms
  const leftTerm =
    includeRing && includeSun
      ? config.zSun * kinematics.sunRpm + zRing * kinematics.ringRpm
      : kinematics.planetRpm - kinematics.carrierRpm;
  const rightTerm =
    includeRing && includeSun
      ? (config.zSun + zRing) * kinematics.carrierRpm
      : isRingPlanet
        ? (zRing / config.zPlanet) * (kinematics.ringRpm - kinematics.carrierRpm)
        : -(config.zSun / config.zPlanet) * (kinematics.sunRpm - kinematics.carrierRpm);

  const memberRows = [
    ...(includeSun
      ? [
          {
            name: isDualSun ? "Sun 1 (S1)" : "Sun (S)",
            dotColor: "#D97706",
            role:
              kinematics.fixedMember === "sun"
                ? "Fixed"
                : kinematics.inputMember === "sun"
                  ? "Input"
                  : "Output",
            teeth: `${config.zSun}`,
            rpm: formatSigned(kinematics.sunRpm, 2),
            deg: `${normalizeDeg(-sunAngleRad).toFixed(1)}°`,
          },
        ]
      : []),
    ...(isDualSun
      ? [
          {
            name: "Sun 2 (S2)",
            dotColor: "#0F766E",
            role:
              kinematics.fixedMember === "sun2"
                ? "Fixed"
                : kinematics.inputMember === "sun2"
                  ? "Input"
                  : kinematics.outputMember === "sun2"
                    ? "Output"
                    : "Free",
            teeth: `${kinematics.zSun2}`,
            rpm: formatSigned(kinematics.sun2Rpm, 2),
            deg: `${normalizeDeg(-sun2AngleRad).toFixed(1)}°`,
          },
        ]
      : []),
    {
      name: "Carrier (C)",
      dotColor: "#0284C7",
      role:
        kinematics.fixedMember === "carrier"
          ? "Fixed"
          : kinematics.inputMember === "carrier" ||
              kinematics.secondaryInputMember === "carrier"
            ? "Input"
            : isVernier
              ? "Transfer"
              : "Output",
      teeth:
        isVernier || isDualSun
          ? `${config.nPlanets}×(${config.zPlanet}/${kinematics.zPlanet2})`
          : `${config.nPlanets}×${config.zPlanet}`,
      rpm: formatSigned(kinematics.carrierRpm, 2),
      deg: `${normalizeDeg(-carrierAngleRad).toFixed(1)}°`,
    },
    ...(includeRing
      ? [
          {
            name: isVernier ? "Ring 1 (R1)" : "Ring (R)",
            dotColor: "#334155",
            role:
              kinematics.fixedMember === "ring"
                ? "Fixed"
                : kinematics.inputMember === "ring"
                  ? "Input"
                  : "Output",
            teeth: `${zRing}`,
            rpm: formatSigned(kinematics.ringRpm, 2),
            deg: `${normalizeDeg(-ringAngleRad).toFixed(1)}°`,
          },
        ]
      : []),
    ...(isVernier
      ? [
          {
            name: "Vernier (R2)",
            dotColor: "#0F766E",
            role: "Output",
            teeth: `${kinematics.zRing2}`,
            rpm: formatSigned(kinematics.ring2Rpm, 2),
            deg: `${normalizeDeg(-ring2AngleRad).toFixed(1)}°`,
          },
        ]
      : []),
  ];

  const primaryInputLabel =
    kinematics.inputMember === "sun"
      ? isDualSun
        ? "Sun 1 Input Speed"
        : "Sun Input Speed"
      : kinematics.inputMember === "sun2"
        ? "Sun 2 Input Speed"
        : kinematics.inputMember === "carrier"
          ? "Carrier Input Speed"
          : kinematics.inputMember === "planet"
            ? "Planet Input Speed"
            : "Ring Input Speed";

  const modeOptions =
    config.trainType === "full"
      ? FULL_MODE_OPTIONS
      : isDualSun
        ? DUAL_SUN_MODE_OPTIONS
        : isRingPlanet
          ? RING_PLANET_MODE_OPTIONS
          : SUN_PLANET_MODE_OPTIONS;
  const canSwap =
    config.mode !== "differential" &&
    !(config.trainType === "sun-planet" && config.mode === "fix-sun") &&
    !(config.trainType === "ring-planet" && config.mode === "fix-ring");

  return (
    <div className="flex flex-col gap-6">
      {/* Presets Strip */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Mechanism Presets
          </h2>
          <span className="text-xs text-slate-500">
            {MECHANISM_PRESETS.length} configurations
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {MECHANISM_PRESETS.map((preset) => {
            const isActive =
              config.trainType === preset.config.trainType &&
              config.mode === preset.config.mode &&
              (preset.config.trainType === "ring-planet" ||
                config.zSun === preset.config.zSun) &&
              (preset.config.trainType !== "dual-sun" ||
                config.zSun2 === preset.config.zSun2) &&
              (preset.config.trainType !== "ring-planet" ||
                config.zRing === preset.config.zRing) &&
              config.zPlanet === preset.config.zPlanet &&
              config.nPlanets === preset.config.nPlanets &&
              (preset.config.trainType !== "vernier" ||
                config.vernierDelta === preset.config.vernierDelta) &&
              config.swapInputOutput === preset.config.swapInputOutput;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                className={`text-left px-3 py-2.5 rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  isActive
                    ? "bg-slate-900 border-slate-900 text-white"
                    : "bg-slate-50/70 border-slate-200 text-slate-800 hover:bg-slate-100"
                }`}
              >
                <div className="text-xs font-semibold truncate">
                  {preset.name}
                </div>
                <div
                  className={`text-[11px] truncate mt-0.5 ${
                    isActive ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {preset.subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode & Geometry Controls */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-5 flex flex-col gap-5">
        {/* Train Configuration Toggle */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Train Architecture
            </h2>
            <span className="text-xs text-slate-500">
              {isDualSun
                ? "S1+S2 & P1+P2 · No Ring"
                : isRingPlanet
                  ? "Planets + Ring · No Sun"
                  : isVernier
                    ? "Dual Ring Vernier"
                    : includeRing
                      ? "Sun + Planets + Ring"
                      : "Sun + Planets only"}
            </span>
          </div>
          <div
            role="tablist"
            aria-label="Train Architecture"
            className="grid grid-cols-6 gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={config.trainType === "full"}
              onClick={() =>
                onChangeConfig((prev) => ({
                  ...prev,
                  trainType: "full",
                  mode:
                    prev.mode === "lock-planet" || prev.mode === "fix-sun2"
                      ? "fix-ring"
                      : prev.mode,
                  nPlanets: Math.max(2, prev.nPlanets),
                  swapInputOutput: false,
                }))
              }
              className={`col-span-2 px-2 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                config.trainType === "full"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Full Planetary
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={config.trainType === "sun-planet"}
              onClick={() =>
                onChangeConfig((prev) => ({
                  ...prev,
                  trainType: "sun-planet",
                  mode:
                    prev.mode === "fix-ring" || prev.mode === "fix-sun2"
                      ? "fix-sun"
                      : prev.mode,
                  swapInputOutput: false,
                }))
              }
              className={`col-span-2 px-2 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                config.trainType === "sun-planet"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sun & Planet
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRingPlanet}
              onClick={() =>
                onChangeConfig((prev) => {
                  const nextRing = Math.max(
                    prev.zPlanet + 6,
                    Math.min(
                      200,
                      prev.trainType === "ring-planet"
                        ? prev.zRing
                        : prev.zSun + 2 * prev.zPlanet
                    )
                  );
                  const nextMax = getMaxPhysicalPlanetsRingOnly(
                    nextRing,
                    prev.zPlanet
                  );
                  return {
                    ...prev,
                    trainType: "ring-planet",
                    zRing: nextRing,
                    nPlanets: Math.min(prev.nPlanets, nextMax),
                    mode:
                      prev.mode === "fix-sun" || prev.mode === "fix-sun2"
                        ? "fix-ring"
                        : prev.mode,
                    swapInputOutput: false,
                  };
                })
              }
              className={`col-span-2 px-2 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isRingPlanet
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Ring & Planet
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isVernier}
              onClick={() =>
                onChangeConfig((prev) => ({
                  ...prev,
                  trainType: "vernier",
                  mode: "fix-ring",
                  nPlanets: Math.max(2, prev.nPlanets),
                  swapInputOutput: false,
                }))
              }
              className={`col-span-3 px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isVernier
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Vernier Ring
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isDualSun}
              onClick={() =>
                onChangeConfig((prev) => {
                  const maxSun2 = Math.max(6, prev.zSun + prev.zPlanet - 5);
                  const fallbackSun2 =
                    prev.zSun + 1 <= maxSun2
                      ? prev.zSun + 1
                      : Math.max(6, prev.zSun - 1);
                  const nextSun2 =
                    prev.zSun2 >= 6 && prev.zSun2 <= maxSun2 && prev.zSun2 !== prev.zSun
                      ? prev.zSun2
                      : fallbackSun2;
                  const nextPlanet2 = prev.zSun + prev.zPlanet - nextSun2;
                  const nextMaxPlanets = Math.min(
                    getMaxPhysicalPlanets(prev.zSun, prev.zPlanet),
                    getMaxPhysicalPlanets(nextSun2, nextPlanet2)
                  );
                  return {
                    ...prev,
                    trainType: "dual-sun",
                    zSun2: nextSun2,
                    nPlanets: Math.min(prev.nPlanets, nextMaxPlanets),
                    mode:
                      prev.mode === "fix-ring" || prev.mode === "lock-planet"
                        ? "fix-sun"
                        : prev.mode,
                    swapInputOutput: false,
                  };
                })
              }
              className={`col-span-3 px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isDualSun
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Dual Sun & Planet
            </button>
          </div>
        </div>

        <hr className="border-slate-100" />

        <div>
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="text-sm font-semibold text-slate-900">
              {isVernier ? "Vernier Tooth Offset (ΔZ)" : "Kinematic Mode"}
            </h2>
            {canSwap && (
              <button
                type="button"
                onClick={() =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    swapInputOutput: !prev.swapInputOutput,
                  }))
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                {isVernier
                  ? config.swapInputOutput
                    ? "Drive: Carrier → R2"
                    : "Drive: Sun → R2"
                  : "Swap Input / Output"}
              </button>
            )}
          </div>

          {isVernier ? (
            <div className="flex items-center gap-1.5">
              {VERNIER_DELTAS.map((delta) => {
                const active = config.vernierDelta === delta;
                const invalid = config.zPlanet + delta < 5;
                return (
                  <button
                    key={delta}
                    type="button"
                    disabled={invalid}
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        vernierDelta: delta,
                      }))
                    }
                    className={`flex-1 py-2 text-xs font-mono font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      invalid
                        ? "bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed"
                        : active
                          ? "bg-teal-700 border-teal-700 text-white cursor-pointer"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    }`}
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              role="tablist"
              aria-label="Operating Mode"
              className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {modeOptions.map((opt) => {
                const active = config.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() =>
                      onChangeConfig((prev) => ({
                        ...prev,
                        mode: opt.id,
                        swapInputOutput: false,
                      }))
                    }
                    className={`px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
          <p className="text-xs text-slate-500 mt-2">
            {kinematics.directionDescription}
          </p>
        </div>

        <hr className="border-slate-100" />

        {/* Input Speed Sliders */}
        <div className="flex flex-col gap-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="slider-primary-rpm" className="font-medium text-slate-700">
                {primaryInputLabel}
              </label>
              <span className="font-mono font-medium text-slate-900 tabular-nums">
                {formatSigned(config.inputRpm, 0)} RPM
              </span>
            </div>
            <input
              id="slider-primary-rpm"
              type="range"
              min={-60}
              max={60}
              step={1}
              value={config.inputRpm}
              onChange={(e) => {
                const val = Number(e.target.value);
                onChangeConfig((prev) => ({ ...prev, inputRpm: val }));
              }}
              className="precision-slider"
            />
          </div>

          {config.mode === "differential" && (
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="slider-secondary-rpm" className="font-medium text-slate-700">
                  Carrier Speed (Input 2)
                </label>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatSigned(config.secondaryRpm, 0)} RPM
                </span>
              </div>
              <input
                id="slider-secondary-rpm"
                type="range"
                min={-40}
                max={40}
                step={1}
                value={config.secondaryRpm}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChangeConfig((prev) => ({ ...prev, secondaryRpm: val }));
                }}
                className="precision-slider"
              />
            </div>
          )}
        </div>

        <hr className="border-slate-100" />

        {/* Tooth Count Sliders */}
        <div className="flex flex-col gap-4">
          {includeSun ? (
            <div>
              <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                <label htmlFor="slider-z-sun" className="font-medium text-slate-700">
                  {isDualSun ? "Sun 1 Teeth (Zs1)" : "Sun Gear Teeth (Zs)"}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={isDualSun ? "Decrease Sun 1 teeth" : "Decrease Sun teeth"}
                    disabled={config.zSun <= 10}
                    onClick={() =>
                      onChangeConfig((prev) => {
                        const zSun = Math.max(10, prev.zSun - 1);
                        const nextMaxSun2 = Math.max(6, zSun + prev.zPlanet - 5);
                        const nextSun2 = Math.max(6, Math.min(nextMaxSun2, prev.zSun2));
                        const nextMax =
                          prev.trainType === "dual-sun"
                            ? Math.min(
                                getMaxPhysicalPlanets(zSun, prev.zPlanet),
                                getMaxPhysicalPlanets(nextSun2, zSun + prev.zPlanet - nextSun2)
                              )
                            : getMaxPhysicalPlanets(zSun, prev.zPlanet);
                        return {
                          ...prev,
                          zSun,
                          zSun2: nextSun2,
                          nPlanets: Math.min(prev.nPlanets, nextMax),
                        };
                      })
                    }
                    className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                  >
                    −
                  </button>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {config.zSun} teeth
                  </span>
                  <button
                    type="button"
                    aria-label={isDualSun ? "Increase Sun 1 teeth" : "Increase Sun teeth"}
                    disabled={config.zSun >= 100}
                    onClick={() =>
                      onChangeConfig((prev) => {
                        const zSun = Math.min(100, prev.zSun + 1);
                        const nextMaxSun2 = Math.max(6, zSun + prev.zPlanet - 5);
                        const nextSun2 = Math.max(6, Math.min(nextMaxSun2, prev.zSun2));
                        const nextMax =
                          prev.trainType === "dual-sun"
                            ? Math.min(
                                getMaxPhysicalPlanets(zSun, prev.zPlanet),
                                getMaxPhysicalPlanets(nextSun2, zSun + prev.zPlanet - nextSun2)
                              )
                            : getMaxPhysicalPlanets(zSun, prev.zPlanet);
                        return {
                          ...prev,
                          zSun,
                          zSun2: nextSun2,
                          nPlanets: Math.min(prev.nPlanets, nextMax),
                        };
                      })
                    }
                    className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                id="slider-z-sun"
                type="range"
                min={10}
                max={100}
                step={1}
                value={config.zSun}
                onChange={(e) => {
                  const zSun = Number(e.target.value);
                  onChangeConfig((prev) => {
                    const nextMaxSun2 = Math.max(6, zSun + prev.zPlanet - 5);
                    const nextSun2 = Math.max(6, Math.min(nextMaxSun2, prev.zSun2));
                    const nextMax =
                      prev.trainType === "dual-sun"
                        ? Math.min(
                            getMaxPhysicalPlanets(zSun, prev.zPlanet),
                            getMaxPhysicalPlanets(nextSun2, zSun + prev.zPlanet - nextSun2)
                          )
                        : getMaxPhysicalPlanets(zSun, prev.zPlanet);
                    return {
                      ...prev,
                      zSun,
                      zSun2: nextSun2,
                      nPlanets: Math.min(prev.nPlanets, nextMax),
                    };
                  });
                }}
                className="precision-slider"
              />
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                <label htmlFor="slider-z-ring" className="font-medium text-slate-700">
                  Ring Gear Teeth (Zr)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Decrease Ring teeth"
                    disabled={zRing <= config.zPlanet + 6}
                    onClick={() =>
                      onChangeConfig((prev) => {
                        const nextRing = Math.max(prev.zPlanet + 6, Math.min(200, prev.zRing - 1));
                        const nextMax = getMaxPhysicalPlanetsRingOnly(nextRing, prev.zPlanet);
                        return {
                          ...prev,
                          zRing: nextRing,
                          nPlanets: Math.min(prev.nPlanets, nextMax),
                        };
                      })
                    }
                    className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                  >
                    −
                  </button>
                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                    {zRing} teeth
                  </span>
                  <button
                    type="button"
                    aria-label="Increase Ring teeth"
                    disabled={zRing >= 200}
                    onClick={() =>
                      onChangeConfig((prev) => {
                        const nextRing = Math.max(prev.zPlanet + 6, Math.min(200, prev.zRing + 1));
                        const nextMax = getMaxPhysicalPlanetsRingOnly(nextRing, prev.zPlanet);
                        return {
                          ...prev,
                          zRing: nextRing,
                          nPlanets: Math.min(prev.nPlanets, nextMax),
                        };
                      })
                    }
                    className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                id="slider-z-ring"
                type="range"
                min={12}
                max={200}
                step={1}
                value={zRing}
                onChange={(e) => {
                  const rawRing = Number(e.target.value);
                  onChangeConfig((prev) => {
                    const nextRing = Math.max(prev.zPlanet + 6, Math.min(200, rawRing));
                    const nextMax = getMaxPhysicalPlanetsRingOnly(
                      nextRing,
                      prev.zPlanet
                    );
                    return {
                      ...prev,
                      zRing: nextRing,
                      nPlanets: Math.min(prev.nPlanets, nextMax),
                    };
                  });
                }}
                className="precision-slider"
              />
            </div>
          )}

          {isDualSun && (
            <div>
              <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                <label htmlFor="slider-z-sun2" className="font-medium text-slate-700">
                  Sun 2 Teeth (Zs2)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Decrease Sun 2 teeth"
                    disabled={kinematics.zSun2 <= 6}
                    onClick={() =>
                      onChangeConfig((prev) => {
                        const maxSun2 = Math.max(6, prev.zSun + prev.zPlanet - 5);
                        const zSun2 = Math.max(6, Math.min(maxSun2, prev.zSun2 - 1));
                        const nextMax = Math.min(
                          getMaxPhysicalPlanets(prev.zSun, prev.zPlanet),
                          getMaxPhysicalPlanets(zSun2, prev.zSun + prev.zPlanet - zSun2)
                        );
                        return {
                          ...prev,
                          zSun2,
                          nPlanets: Math.min(prev.nPlanets, nextMax),
                        };
                      })
                    }
                    className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                  >
                    −
                  </button>
                  <span className="font-mono font-medium text-teal-800 tabular-nums">
                    {kinematics.zSun2} teeth
                  </span>
                  <button
                    type="button"
                    aria-label="Increase Sun 2 teeth"
                    disabled={kinematics.zSun2 >= Math.max(6, config.zSun + config.zPlanet - 5)}
                    onClick={() =>
                      onChangeConfig((prev) => {
                        const maxSun2 = Math.max(6, prev.zSun + prev.zPlanet - 5);
                        const zSun2 = Math.max(6, Math.min(maxSun2, prev.zSun2 + 1));
                        const nextMax = Math.min(
                          getMaxPhysicalPlanets(prev.zSun, prev.zPlanet),
                          getMaxPhysicalPlanets(zSun2, prev.zSun + prev.zPlanet - zSun2)
                        );
                        return {
                          ...prev,
                          zSun2,
                          nPlanets: Math.min(prev.nPlanets, nextMax),
                        };
                      })
                    }
                    className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                  >
                    +
                  </button>
                </div>
              </div>
              <input
                id="slider-z-sun2"
                type="range"
                min={6}
                max={Math.max(6, config.zSun + config.zPlanet - 5)}
                step={1}
                value={kinematics.zSun2}
                onChange={(e) => {
                  const zSun2 = Number(e.target.value);
                  onChangeConfig((prev) => {
                    const maxSun2 = Math.max(6, prev.zSun + prev.zPlanet - 5);
                    const clampedSun2 = Math.max(6, Math.min(maxSun2, zSun2));
                    const nextMax = Math.min(
                      getMaxPhysicalPlanets(prev.zSun, prev.zPlanet),
                      getMaxPhysicalPlanets(
                        clampedSun2,
                        prev.zSun + prev.zPlanet - clampedSun2
                      )
                    );
                    return {
                      ...prev,
                      zSun2: clampedSun2,
                      nPlanets: Math.min(prev.nPlanets, nextMax),
                    };
                  });
                }}
                className="precision-slider"
              />
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                <span>Coupled Planet 2: Zp2 = {kinematics.zPlanet2} teeth</span>
                <span>
                  ΔZ = {kinematics.zSun2 - config.zSun >= 0 ? `+${kinematics.zSun2 - config.zSun}` : kinematics.zSun2 - config.zSun}
                </span>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
              <label htmlFor="slider-z-planet" className="font-medium text-slate-700">
                {isDualSun ? "Planet 1 Teeth (Zp1)" : "Planet Gear Teeth (Zp)"}
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease Planet teeth"
                  disabled={config.zPlanet <= 6}
                  onClick={() =>
                    onChangeConfig((prev) => {
                      const zPlanet = Math.max(6, prev.zPlanet - 1);
                      const nextMaxSun2 = Math.max(6, prev.zSun + zPlanet - 5);
                      const nextSun2 = Math.max(6, Math.min(nextMaxSun2, prev.zSun2));
                      const nextRing =
                        prev.trainType === "ring-planet"
                          ? Math.max(zPlanet + 6, Math.min(200, prev.zRing))
                          : prev.zRing;
                      const nextMax =
                        prev.trainType === "dual-sun"
                          ? Math.min(
                              getMaxPhysicalPlanets(prev.zSun, zPlanet),
                              getMaxPhysicalPlanets(nextSun2, prev.zSun + zPlanet - nextSun2)
                            )
                          : prev.trainType === "ring-planet"
                            ? getMaxPhysicalPlanetsRingOnly(nextRing, zPlanet)
                            : getMaxPhysicalPlanets(prev.zSun, zPlanet);
                      return {
                        ...prev,
                        zPlanet,
                        zSun2: nextSun2,
                        zRing: nextRing,
                        nPlanets: Math.min(prev.nPlanets, nextMax),
                      };
                    })
                  }
                  className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                >
                  −
                </button>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {config.zPlanet} teeth
                </span>
                <button
                  type="button"
                  aria-label="Increase Planet teeth"
                  disabled={config.zPlanet >= 100}
                  onClick={() =>
                    onChangeConfig((prev) => {
                      const zPlanet = Math.min(100, prev.zPlanet + 1);
                      const nextMaxSun2 = Math.max(6, prev.zSun + zPlanet - 5);
                      const nextSun2 = Math.max(6, Math.min(nextMaxSun2, prev.zSun2));
                      const nextRing =
                        prev.trainType === "ring-planet"
                          ? Math.max(zPlanet + 6, Math.min(200, prev.zRing))
                          : prev.zRing;
                      const nextMax =
                        prev.trainType === "dual-sun"
                          ? Math.min(
                              getMaxPhysicalPlanets(prev.zSun, zPlanet),
                              getMaxPhysicalPlanets(nextSun2, prev.zSun + zPlanet - nextSun2)
                            )
                          : prev.trainType === "ring-planet"
                            ? getMaxPhysicalPlanetsRingOnly(nextRing, zPlanet)
                            : getMaxPhysicalPlanets(prev.zSun, zPlanet);
                      return {
                        ...prev,
                        zPlanet,
                        zSun2: nextSun2,
                        zRing: nextRing,
                        nPlanets: Math.min(prev.nPlanets, nextMax),
                      };
                    })
                  }
                  className="w-5 h-5 inline-flex items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer font-mono"
                >
                  +
                </button>
              </div>
            </div>
            <input
              id="slider-z-planet"
              type="range"
              min={6}
              max={100}
              step={1}
              value={config.zPlanet}
              onChange={(e) => {
                const zPlanet = Number(e.target.value);
                onChangeConfig((prev) => {
                  const nextMaxSun2 = Math.max(6, prev.zSun + zPlanet - 5);
                  const nextSun2 = Math.max(6, Math.min(nextMaxSun2, prev.zSun2));
                  const nextRing =
                    prev.trainType === "ring-planet"
                      ? Math.max(zPlanet + 6, Math.min(200, prev.zRing))
                      : prev.zRing;
                  const nextMax =
                    prev.trainType === "dual-sun"
                      ? Math.min(
                          getMaxPhysicalPlanets(prev.zSun, zPlanet),
                          getMaxPhysicalPlanets(nextSun2, prev.zSun + zPlanet - nextSun2)
                        )
                      : prev.trainType === "ring-planet"
                        ? getMaxPhysicalPlanetsRingOnly(nextRing, zPlanet)
                        : getMaxPhysicalPlanets(prev.zSun, zPlanet);
                  return {
                    ...prev,
                    zPlanet,
                    zSun2: nextSun2,
                    zRing: nextRing,
                    nPlanets: Math.min(prev.nPlanets, nextMax),
                  };
                });
              }}
              className="precision-slider"
            />
          </div>

          {/* Planet Count Selector */}
          <div>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium text-slate-700">
                Planet Count (N)
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                {isVernier
                  ? `Rings R1=${zRing} · R2=${kinematics.zRing2}`
                  : isRingPlanet
                    ? `Internal mesh · No Sun (Zr=${zRing})`
                    : includeRing
                      ? `Ring Zr = Zs + 2Zp = ${zRing} teeth`
                      : "Open external mesh · No Ring"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {(includeRing && includeSun ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6]).map((n) => {
                const disabled = n > maxPlanets;
                const active = config.nPlanets === n;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onChangeConfig((prev) => ({ ...prev, nPlanets: n }))
                    }
                    className={`flex-1 py-2 text-xs font-mono font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      disabled
                        ? "bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed"
                        : active
                          ? "bg-slate-900 border-slate-900 text-white cursor-pointer"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
            </div>

            {/* Assembly & Symmetry Metadata (unboxed typography) */}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 text-xs text-slate-600">
              <span>
                {!includeRing
                  ? `Symmetric ${config.nPlanets}-planet spacing · Unrestricted tooth ratio`
                  : isRingPlanet
                    ? maxPlanets === 1
                      ? `Single-planet internal mesh · Cardan / close-ratio fit`
                      : `Symmetric ${config.nPlanets}-planet internal mesh · No Sun gear`
                    : isSymmetric
                      ? `Symmetric assembly verified · (${config.zSun}+${zRing})/${config.nPlanets} = ${(config.zSun + zRing) / config.nPlanets}`
                      : `Asymmetric phase-locked · (${config.zSun}+${zRing}) mod ${config.nPlanets} ≠ 0`}
              </span>
              {includeRing && includeSun && !isSymmetric && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      zSun: symmetricSunCandidate,
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  Snap Zs → {symmetricSunCandidate}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Kinematics Readout */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-5">
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Live Kinematics
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {kinematics.powerFlowLabel}
          </span>
        </div>

        {/* Real-Time Gear Ratio */}
        <div className="rounded-lg border border-sky-200/80 bg-sky-50/40 px-4 py-3 mb-4 flex items-center justify-between gap-4">
          <span className="text-xs font-medium text-slate-700">
            Total Gear Ratio (ω_out / ω_in)
          </span>
          <span className="text-2xl font-bold font-mono text-sky-600 tabular-nums tracking-tight">
            {kinematics.isLocked ? "0/1" : kinematics.exactRatioLabel}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500">
                <th className="py-2 pr-2">Member</th>
                <th className="py-2 px-2">Role</th>
                <th className="py-2 px-2 text-right">Teeth</th>
                <th className="py-2 px-2 text-right">Speed (RPM)</th>
                <th className="py-2 pl-2 text-right">Angle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {memberRows.map((row) => (
                <tr key={row.name}>
                  <td className="py-2.5 pr-2 font-medium text-slate-900 whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: row.dotColor }}
                        aria-hidden="true"
                      />
                      {row.name}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">
                    {row.role}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-slate-700 tabular-nums">
                    {row.teeth}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono font-medium text-slate-900 tabular-nums">
                    {row.rpm}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono text-slate-600 tabular-nums">
                    {row.deg}
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-2.5 pr-2 font-medium text-slate-700 whitespace-nowrap">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-xs shrink-0 bg-sky-400"
                      aria-hidden="true"
                    />
                    Planet Axis
                  </span>
                </td>
                <td className="py-2.5 px-2 text-slate-500 whitespace-nowrap">
                  {kinematics.fixedMember === "planet"
                    ? "Non-rotating"
                    : kinematics.inputMember === "planet"
                      ? "Input"
                      : kinematics.outputMember === "planet"
                        ? "Output"
                        : "Self-spin"}
                </td>
                <td className="py-2.5 px-2 text-right font-mono text-slate-700 tabular-nums">
                  {isVernier || isDualSun
                    ? `${config.zPlanet}/${kinematics.zPlanet2}`
                    : config.zPlanet}
                </td>
                <td className="py-2.5 px-2 text-right font-mono font-medium text-slate-900 tabular-nums">
                  {formatSigned(kinematics.planetRpm, 2)}
                </td>
                <td className="py-2.5 pl-2 text-right font-mono text-slate-500 tabular-nums">
                  —
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Live Willis Conservation Verification */}
        <div className="mt-4 pt-3.5 border-t border-slate-100">
          <div className="text-[11px] font-medium text-slate-500 mb-1">
            {isDualSun
              ? "Dual-Sun Compound Conservation"
              : isVernier
                ? "Vernier Dual-Stage Conservation"
                : isRingPlanet
                  ? "Ring & Planet Meshing Conservation"
                  : includeRing
                    ? "Willis Equation Conservation"
                    : "Sun & Planet Meshing Conservation"}
          </div>
          <div className="font-mono text-xs text-slate-800 tabular-nums leading-relaxed">
            <div>{kinematics.kinematicFormula}</div>
            {isDualSun ? (
              <div className="text-slate-500 mt-1">
                Zs2·Zp1·(ω_s2 − ω_c) ={" "}
                {(kinematics.zSun2 * config.zPlanet * (kinematics.sun2Rpm - kinematics.carrierRpm)).toFixed(1)}{" "}
                ≡ Zs1·Zp2·(ω_s1 − ω_c) ={" "}
                {(config.zSun * kinematics.zPlanet2 * (kinematics.sunRpm - kinematics.carrierRpm)).toFixed(1)}
              </div>
            ) : isVernier ? (
              <div className="text-slate-500 mt-1">
                Zr2·(ω_r2 − ω_c) ={" "}
                {(kinematics.zRing2 * (kinematics.ring2Rpm - kinematics.carrierRpm)).toFixed(2)} ≡ Zp2·(ω_p − ω_c) ={" "}
                {(kinematics.zPlanet2 * (kinematics.planetRpm - kinematics.carrierRpm)).toFixed(2)}
              </div>
            ) : isRingPlanet ? (
              <div className="text-slate-500 mt-1">
                ({kinematics.planetRpm.toFixed(1)} −{" "}
                {kinematics.carrierRpm.toFixed(1)}) = {leftTerm.toFixed(1)} ≡ (
                {zRing}/{config.zPlanet})·({kinematics.ringRpm.toFixed(1)} −{" "}
                {kinematics.carrierRpm.toFixed(1)}) = {rightTerm.toFixed(1)}
              </div>
            ) : includeRing ? (
              <div className="text-slate-500 mt-1">
                ({config.zSun}·{kinematics.sunRpm.toFixed(1)}) + ({zRing}·
                {kinematics.ringRpm.toFixed(1)}) = {leftTerm.toFixed(1)} ≡ (
                {config.zSun + zRing})·{kinematics.carrierRpm.toFixed(1)} ={" "}
                {rightTerm.toFixed(1)}
              </div>
            ) : (
              <div className="text-slate-500 mt-1">
                ({kinematics.planetRpm.toFixed(1)} −{" "}
                {kinematics.carrierRpm.toFixed(1)}) = {leftTerm.toFixed(1)} ≡ −(
                {config.zSun}/{config.zPlanet})·({kinematics.sunRpm.toFixed(1)}{" "}
                − {kinematics.carrierRpm.toFixed(1)}) = {rightTerm.toFixed(1)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
