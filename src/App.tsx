import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  MECHANISM_PRESETS,
  MechanismConfig,
  rpmToRadPerSec,
  solveKinematics,
} from "./kinematics/epicyclicPhysics";
import {
  computeGearDimensions,
  computePlanetPlacements,
} from "./kinematics/gearGeometry";
import {
  GearViewport,
  TracePoint,
  ViewportOverlays,
} from "./components/GearViewport";
import { ControlDeck } from "./components/ControlDeck";
import { ReferenceSection } from "./components/ReferenceSection";

const DEFAULT_CONFIG: MechanismConfig = MECHANISM_PRESETS[0].config;

const DEFAULT_OVERLAYS: ViewportOverlays = {
  showTrace: false,
};

export default function App() {
  const [config, setConfig] = useState<MechanismConfig>(DEFAULT_CONFIG);
  const [overlays, setOverlays] = useState<ViewportOverlays>(DEFAULT_OVERLAYS);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    return true;
  });

  // Shaft angles in screen-space radians (positive = CW in SVG, negative = CCW)
  const [angles, setAngles] = useState({
    sun: 0,
    sun2: 0,
    carrier: 0,
    ring: 0,
    ring2: 0,
  });
  const [tracePoints, setTracePoints] = useState<TracePoint[]>([]);

  const isVernier = config.trainType === "vernier";
  const isDualSun = config.trainType === "dual-sun";
  const isRingPlanet = config.trainType === "ring-planet";
  const includeSun = !isRingPlanet;
  const includeRing =
    config.trainType === "full" || isVernier || isRingPlanet;
  const kinematics = useMemo(() => solveKinematics(config), [config]);
  const maxZPlanet = isDualSun
    ? Math.max(config.zPlanet, kinematics.zPlanet2)
    : config.zPlanet;
  const dims = useMemo(
    () =>
      computeGearDimensions(
        config.zSun,
        config.zPlanet,
        isVernier ? 278 : includeRing ? 292 : 246,
        includeRing,
        maxZPlanet,
        isRingPlanet ? kinematics.zRing : undefined
      ),
    [
      config.zSun,
      config.zPlanet,
      includeRing,
      isVernier,
      maxZPlanet,
      isRingPlanet,
      kinematics.zRing,
    ]
  );
  const { placements } = useMemo(
    () =>
      computePlanetPlacements(
        config.zSun,
        config.zPlanet,
        config.nPlanets,
        includeRing,
        includeSun,
        isRingPlanet ? kinematics.zRing : undefined
      ),
    [
      config.zSun,
      config.zPlanet,
      config.nPlanets,
      includeRing,
      includeSun,
      isRingPlanet,
      kinematics.zRing,
    ]
  );

  const appendTracePoint = useCallback(
    (sunRad: number, carrierRad: number, ringRad: number) => {
      if (!overlays.showTrace || placements.length === 0) return;
      const p0 = placements[0];
      const globalOrbit = p0.carrierAngleRad + carrierRad;
      const cx = dims.carrierRadius * Math.cos(globalOrbit);
      const cy = dims.carrierRadius * Math.sin(globalOrbit);
      const planetRot = isRingPlanet
        ? p0.initialPlanetOffsetRad +
          carrierRad +
          (kinematics.zRing / config.zPlanet) * (ringRad - carrierRad)
        : p0.initialPlanetOffsetRad +
          carrierRad -
          (config.zSun / config.zPlanet) * (sunRad - carrierRad);
      const tipR = dims.rPlanet + 0.85 * dims.module;
      const nx = cx + tipR * Math.cos(planetRot);
      const ny = cy + tipR * Math.sin(planetRot);

      setTracePoints((prev) => {
        if (prev.length > 0) {
          const last = prev[prev.length - 1];
          if (Math.hypot(nx - last.x, ny - last.y) < 1.8) {
            return prev;
          }
        }
        const next = [...prev, { x: nx, y: ny }];
        return next.length > 900 ? next.slice(next.length - 900) : next;
      });
    },
    [
      overlays.showTrace,
      placements,
      dims,
      config.zSun,
      config.zPlanet,
      isRingPlanet,
      kinematics.zRing,
    ]
  );

  // Refs to read latest values smoothly inside requestAnimationFrame
  const kinematicsRef = useRef(kinematics);
  kinematicsRef.current = kinematics;
  const appendTraceRef = useRef(appendTracePoint);
  appendTraceRef.current = appendTracePoint;

  // Animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const k = kinematicsRef.current;
      // Positive RPM rotates CCW on screen (decreasing screen angle)
      const dSun = -rpmToRadPerSec(k.sunRpm) * dt;
      const dSun2 = -rpmToRadPerSec(k.sun2Rpm) * dt;
      const dCarrier = -rpmToRadPerSec(k.carrierRpm) * dt;
      const dRing = -rpmToRadPerSec(k.ringRpm) * dt;
      const dRing2 = -rpmToRadPerSec(k.ring2Rpm) * dt;

      if (dSun !== 0 || dSun2 !== 0 || dCarrier !== 0 || dRing !== 0 || dRing2 !== 0) {
        setAngles((prev) => {
          const next = {
            sun: prev.sun + dSun,
            sun2: prev.sun2 + dSun2,
            carrier: prev.carrier + dCarrier,
            ring: prev.ring + dRing,
            ring2: prev.ring2 + dRing2,
          };
          appendTraceRef.current(next.sun, next.carrier, next.ring);
          return next;
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  // Step angles cleanly using exact Willis geometry regardless of current RPM
  const applyInputDelta = useCallback(
    (deltaInputRad: number) => {
      const { trainType, mode, swapInputOutput, zSun, zPlanet } = config;
      const zRing = zSun + 2 * zPlanet;
      let dSun = 0;
      let dSun2 = 0;
      let dCarrier = 0;
      let dRing = 0;
      let dRing2 = 0;

      if (trainType === "dual-sun") {
        const dualFactor =
          (zSun * kinematics.zPlanet2) / (kinematics.zSun2 * zPlanet);
        const paradoxNum = kinematics.zSun2 * zPlanet - zSun * kinematics.zPlanet2;
        const paradoxDen = kinematics.zSun2 * zPlanet;
        if (mode === "fix-carrier") {
          if (!swapInputOutput) {
            dSun = deltaInputRad;
            dSun2 = dualFactor * dSun;
          } else {
            dSun2 = deltaInputRad;
            dSun = dSun2 / dualFactor;
          }
        } else if (mode === "fix-sun2") {
          const paradox2Num = zSun * kinematics.zPlanet2 - kinematics.zSun2 * zPlanet;
          const paradox2Den = zSun * kinematics.zPlanet2;
          if (!swapInputOutput) {
            dCarrier = deltaInputRad;
            dSun = (paradox2Num / paradox2Den) * dCarrier;
          } else {
            dSun = deltaInputRad;
            dCarrier =
              Math.abs(paradox2Num) > 1e-6
                ? (paradox2Den / paradox2Num) * dSun
                : 0;
          }
        } else if (mode === "differential") {
          dSun = deltaInputRad;
          dSun2 = dualFactor * dSun;
        } else {
          // fix-sun
          if (!swapInputOutput) {
            dCarrier = deltaInputRad;
            dSun2 = (paradoxNum / paradoxDen) * dCarrier;
          } else {
            dSun2 = deltaInputRad;
            dCarrier =
              Math.abs(paradoxNum) > 1e-6
                ? (paradoxDen / paradoxNum) * dSun2
                : 0;
          }
        }
      } else if (trainType === "vernier") {
        if (!swapInputOutput) {
          dSun = deltaInputRad;
          dCarrier = (zSun / (zSun + zRing)) * dSun;
        } else {
          dCarrier = deltaInputRad;
          dSun = ((zSun + zRing) / zSun) * dCarrier;
        }
        dRing2 =
          ((zPlanet * kinematics.zRing2 - kinematics.zPlanet2 * zRing) /
            (zPlanet * kinematics.zRing2)) *
          dCarrier;
      } else if (trainType === "sun-planet") {
        if (mode === "fix-sun") {
          dCarrier = deltaInputRad;
        } else if (mode === "fix-carrier") {
          dSun = !swapInputOutput
            ? deltaInputRad
            : -(zPlanet / zSun) * deltaInputRad;
        } else if (mode === "lock-planet") {
          if (!swapInputOutput) {
            dCarrier = deltaInputRad;
            dSun = ((zSun + zPlanet) / zSun) * dCarrier;
          } else {
            dSun = deltaInputRad;
            dCarrier = (zSun / (zSun + zPlanet)) * dSun;
          }
        } else {
          dSun = deltaInputRad;
        }
      } else if (trainType === "ring-planet") {
        const effRing = kinematics.zRing;
        if (mode === "fix-ring") {
          dCarrier = deltaInputRad;
        } else if (mode === "fix-carrier") {
          dRing = !swapInputOutput
            ? deltaInputRad
            : (zPlanet / effRing) * deltaInputRad;
        } else if (mode === "lock-planet") {
          if (!swapInputOutput) {
            dCarrier = deltaInputRad;
            dRing = ((effRing - zPlanet) / effRing) * dCarrier;
          } else {
            dRing = deltaInputRad;
            dCarrier = (effRing / (effRing - zPlanet)) * dRing;
          }
        } else {
          dRing = deltaInputRad;
        }
      } else if (mode === "fix-ring") {
        if (!swapInputOutput) {
          dSun = deltaInputRad;
          dCarrier = (zSun / (zSun + zRing)) * dSun;
        } else {
          dCarrier = deltaInputRad;
          dSun = ((zSun + zRing) / zSun) * dCarrier;
        }
      } else if (mode === "fix-carrier") {
        if (!swapInputOutput) {
          dSun = deltaInputRad;
          dRing = -(zSun / zRing) * dSun;
        } else {
          dRing = deltaInputRad;
          dSun = -(zRing / zSun) * dRing;
        }
      } else if (mode === "fix-sun") {
        if (!swapInputOutput) {
          dCarrier = deltaInputRad;
          dRing = ((zSun + zRing) / zRing) * dCarrier;
        } else {
          dRing = deltaInputRad;
          dCarrier = (zRing / (zSun + zRing)) * dRing;
        }
      } else {
        // Differential: cranking rotates Sun while holding Carrier steady
        dSun = deltaInputRad;
        dRing = -(zSun / zRing) * dSun;
      }

      setAngles((prev) => {
        const next = {
          sun: prev.sun + dSun,
          sun2: prev.sun2 + dSun2,
          carrier: prev.carrier + dCarrier,
          ring: prev.ring + dRing,
          ring2: prev.ring2 + dRing2,
        };
        appendTracePoint(next.sun, next.carrier, next.ring);
        return next;
      });
    },
    [
      config,
      kinematics.zSun2,
      kinematics.zPlanet2,
      kinematics.zRing,
      kinematics.zRing2,
      appendTracePoint,
    ]
  );

  const handleManualCrank = useCallback(
    (deltaRad: number) => {
      setIsPlaying(false);
      applyInputDelta(deltaRad);
    },
    [applyInputDelta]
  );

  const handleStepDeg = (deg: number) => {
    setIsPlaying(false);
    applyInputDelta((-deg * Math.PI) / 180);
  };

  const handleResetAngles = () => {
    setAngles({ sun: 0, sun2: 0, carrier: 0, ring: 0, ring2: 0 });
    setTracePoints([]);
  };

  const handleChangeConfig = (
    updater: (prev: MechanismConfig) => MechanismConfig
  ) => {
    setConfig((prev) => {
      const next = updater(prev);
      if (
        next.trainType !== prev.trainType ||
        next.zSun !== prev.zSun ||
        next.zSun2 !== prev.zSun2 ||
        next.zPlanet !== prev.zPlanet ||
        next.zRing !== prev.zRing ||
        next.nPlanets !== prev.nPlanets ||
        next.vernierDelta !== prev.vernierDelta ||
        next.mode !== prev.mode
      ) {
        setTracePoints([]);
      }
      return next;
    });
  };

  const handleSelectPreset = (presetId: string) => {
    const found = MECHANISM_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setConfig(found.config);
    setAngles({ sun: 0, sun2: 0, carrier: 0, ring: 0, ring2: 0 });
    setTracePoints([]);
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_CONFIG);
    setOverlays(DEFAULT_OVERLAYS);
    setAngles({ sun: 0, sun2: 0, carrier: 0, ring: 0, ring2: 0 });
    setTracePoints([]);
    setIsPlaying(true);
  };

  const toggleOverlay = (key: keyof ViewportOverlays) => {
    setOverlays((prev) => {
      const nextVal = !prev[key];
      if (key === "showTrace" && !nextVal) {
        setTracePoints([]);
      }
      return { ...prev, [key]: nextVal };
    });
  };

  const handleExportTraceSvg = useCallback(() => {
    if (tracePoints.length < 2) return;
    const escapeXml = (str: string) =>
      str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const pathData = tracePoints
      .map(
        (pt, idx) =>
          `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(3)} ${pt.y.toFixed(3)}`
      )
      .join(" ");
    const summaryText = isDualSun
      ? `Dual Sun & Planet | Zs1=${config.zSun}, Zs2=${kinematics.zSun2}, Zp1=${config.zPlanet}, Zp2=${kinematics.zPlanet2}`
      : isRingPlanet
        ? `Ring & Planet | Zr=${kinematics.zRing}, Zp=${config.zPlanet}`
        : isVernier
          ? `Vernier Split-Ring | Zs=${config.zSun}, Zp=${config.zPlanet}/${kinematics.zPlanet2}, Zr=${kinematics.zRing}/${kinematics.zRing2}`
          : includeRing
            ? `Full Planetary | Zs=${config.zSun}, Zp=${config.zPlanet}, Zr=${kinematics.zRing}`
            : `Sun & Planet | Zs=${config.zSun}, Zp=${config.zPlanet}`;

    const svgContent = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-375 -375 750 750" width="750" height="750">`,
      `  <title>${escapeXml(kinematics.modeLabel)} — Gear Tooth Trace</title>`,
      `  <desc>${escapeXml(summaryText)} | ${tracePoints.length} samples | Module ${dims.module.toFixed(4)} | Origin (0,0) at mechanism center</desc>`,
      `  <path id="tooth-trace-path" d="${pathData}" fill="none" stroke="#0284C7" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />`,
      `</svg>`,
    ].join("\n");

    const blob = new Blob([svgContent], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `epicyclic-tooth-trace-${config.trainType}-${config.mode}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [
    tracePoints,
    config.trainType,
    config.mode,
    config.zSun,
    config.zPlanet,
    kinematics.modeLabel,
    kinematics.zSun2,
    kinematics.zPlanet2,
    kinematics.zRing,
    kinematics.zRing2,
    dims.module,
    isDualSun,
    isRingPlanet,
    isVernier,
    includeRing,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#simulator"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Epicyclic Studio
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#simulator"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Simulator
            </a>
            <a
              href="#willis-equation"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Willis Equation
            </a>
            <a
              href="#gear-ratios"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Operating Modes
            </a>
            <a
              href="#applications"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Applications
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset Defaults
            </button>
          </div>
        </div>
      </header>

      {/* Main Interactive Two-Zone Sandbox */}
      <main id="simulator" className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1
              className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight"
              style={{ fontFamily: "var(--font-display)", textWrap: "balance" }}
            >
              Epicyclic Planetary Gear Mechanism
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Phase-locked 20° involute gear teeth · Drag anywhere on the dial to hand-crank or adjust tooth counts live.
            </p>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
            {isDualSun
              ? "Pressure angle 20° · Dual Sun + Dual Planet (No Ring)"
              : isVernier
                ? "Pressure angle 20° · Split-Ring Vernier Differential"
                : includeRing
                  ? "Pressure angle 20° · Coaxial Zr = Zs + 2Zp"
                  : "Pressure angle 20° · Open Sun & Planet mesh"}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Stage: Interactive Mechanism Viewport (7 cols ~58%) */}
          <section
            aria-label="Interactive Gear Canvas"
            className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl overflow-hidden flex flex-col"
          >
            <div className="p-3 sm:p-4 flex-1 flex items-center justify-center bg-[#FAFBFD]">
              <GearViewport
                zSun={config.zSun}
                zPlanet={config.zPlanet}
                nPlanets={config.nPlanets}
                kinematics={kinematics}
                sunAngleRad={angles.sun}
                sun2AngleRad={angles.sun2}
                carrierAngleRad={angles.carrier}
                ringAngleRad={angles.ring}
                ring2AngleRad={angles.ring2}
                tracePoints={tracePoints}
                overlays={overlays}
                onManualCrank={handleManualCrank}
              />
            </div>

            {/* Playback & Overlay Toolbar */}
            <div className="border-t border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              {/* Playback Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Play
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleStepDeg(-10)}
                  aria-label="Step backward 10 degrees"
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  10°
                </button>

                <button
                  type="button"
                  onClick={() => handleStepDeg(10)}
                  aria-label="Step forward 10 degrees"
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  10°
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleResetAngles}
                  aria-label="Reset shaft angles to zero"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Zero
                </button>
              </div>

              {/* Visual Overlay Toggles */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={overlays.showTrace}
                  onClick={() => toggleOverlay("showTrace")}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    overlays.showTrace
                      ? "bg-sky-50 border-sky-200 text-sky-800"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  Tooth Trace
                </button>

                {overlays.showTrace && tracePoints.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTracePoints([])}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                    Clear
                  </button>
                )}

                <button
                  type="button"
                  disabled={tracePoints.length < 2}
                  onClick={handleExportTraceSvg}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export SVG
                </button>
              </div>
            </div>
          </section>

          {/* Right Deck: Parameters & Telemetry (5 cols ~42%) */}
          <aside className="lg:col-span-5">
            <ControlDeck
              config={config}
              kinematics={kinematics}
              sunAngleRad={angles.sun}
              sun2AngleRad={angles.sun2}
              carrierAngleRad={angles.carrier}
              ringAngleRad={angles.ring}
              ring2AngleRad={angles.ring2}
              onChangeConfig={handleChangeConfig}
              onSelectPreset={handleSelectPreset}
            />
          </aside>
        </div>
      </main>

      {/* Educational Reference Section */}
      <ReferenceSection />

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>Epicyclic Studio · Interactive Planetary Gear Kinematics</span>
          <a
            href="#simulator"
            className="text-slate-600 hover:text-slate-900 transition-colors"
          >
            Back to simulator
          </a>
        </div>
      </footer>
    </div>
  );
}
