import React, { useMemo, useRef, useState } from "react";
import {
  buildExternalGearPath,
  buildInternalRingGearPath,
  computeDualSunStagePlacements,
  computeGearDimensions,
  computePlanetPlacements,
  computeVernierStagePlacements,
} from "../kinematics/gearGeometry";
import { KinematicState, MemberId } from "../kinematics/epicyclicPhysics";

export interface TracePoint {
  x: number;
  y: number;
}

export interface ViewportOverlays {
  showTrace: boolean;
}

interface GearViewportProps {
  zSun: number;
  zPlanet: number;
  nPlanets: number;
  kinematics: KinematicState;
  sunAngleRad: number;
  sun2AngleRad: number;
  carrierAngleRad: number;
  ringAngleRad: number;
  ring2AngleRad: number;
  tracePoints: TracePoint[];
  overlays: ViewportOverlays;
  onManualCrank: (deltaRad: number) => void;
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Computes an SVG arc path for curved rotation direction indicators.
 */
function buildArcArrowPath(
  radius: number,
  startDeg: number,
  sweepDeg: number
): string {
  const startRad = (startDeg * Math.PI) / 180;
  const endRad = ((startDeg + sweepDeg) * Math.PI) / 180;
  const x1 = radius * Math.cos(startRad);
  const y1 = radius * Math.sin(startRad);
  const x2 = radius * Math.cos(endRad);
  const y2 = radius * Math.sin(endRad);
  const largeArc = Math.abs(sweepDeg) > 180 ? 1 : 0;
  const sweepFlag = sweepDeg >= 0 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} ${sweepFlag} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export const GearViewport: React.FC<GearViewportProps> = ({
  zSun,
  zPlanet,
  nPlanets,
  kinematics,
  sunAngleRad,
  sun2AngleRad,
  carrierAngleRad,
  ringAngleRad,
  ring2AngleRad,
  tracePoints,
  overlays,
  onManualCrank,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const lastDragAngleRef = useRef<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const isVernier = kinematics.trainType === "vernier";
  const isDualSun = kinematics.trainType === "dual-sun";
  const isRingPlanet = kinematics.trainType === "ring-planet";
  const includeSun = !isRingPlanet;
  const includeRing =
    kinematics.trainType === "full" || isVernier || isRingPlanet;
  const hasStage2Planets = isVernier || isDualSun;

  const maxZPlanet = isDualSun
    ? Math.max(zPlanet, kinematics.zPlanet2)
    : zPlanet;

  const dims = useMemo(
    () =>
      computeGearDimensions(
        zSun,
        zPlanet,
        isVernier ? 278 : includeRing ? 292 : 246,
        includeRing,
        maxZPlanet,
        isRingPlanet ? kinematics.zRing : undefined
      ),
    [
      zSun,
      zPlanet,
      includeRing,
      isVernier,
      maxZPlanet,
      isRingPlanet,
      kinematics.zRing,
    ]
  );

  const { placements, ringPhaseOffsetRad } = useMemo(
    () =>
      computePlanetPlacements(
        zSun,
        zPlanet,
        nPlanets,
        includeRing,
        includeSun,
        isRingPlanet ? kinematics.zRing : undefined
      ),
    [
      zSun,
      zPlanet,
      nPlanets,
      includeRing,
      includeSun,
      isRingPlanet,
      kinematics.zRing,
    ]
  );

  const vernierStage = useMemo(() => {
    if (!isVernier) return null;
    return computeVernierStagePlacements(
      kinematics.zPlanet2,
      kinematics.zRing2,
      placements.map((p) => p.carrierAngleRad)
    );
  }, [isVernier, kinematics.zPlanet2, kinematics.zRing2, placements]);

  const dualSunStage = useMemo(() => {
    if (!isDualSun) return null;
    return computeDualSunStagePlacements(
      kinematics.zSun2,
      kinematics.zPlanet2,
      placements.map((p) => p.carrierAngleRad)
    );
  }, [isDualSun, kinematics.zSun2, kinematics.zPlanet2, placements]);

  const sunBoreR = Math.max(
    4,
    Math.min(dims.rSun * 0.34, Math.max(4, dims.rSun - 2 * dims.module))
  );
  const rSun2 = (kinematics.zSun2 * dims.module) / 2;
  const sun2BoreR = Math.max(
    2.8,
    Math.min(sunBoreR * 0.68, Math.max(2.8, rSun2 - 2 * dims.module), rSun2 * 0.36)
  );
  const planetBoreR = Math.max(
    3.5,
    Math.min(dims.rPlanet * 0.32, Math.max(3.5, dims.rPlanet - 2 * dims.module))
  );
  const rPlanet2 = (kinematics.zPlanet2 * dims.module) / 2;
  const planet2BoreR = Math.max(
    2.5,
    Math.min(planetBoreR, Math.max(2.5, rPlanet2 - 2 * dims.module), rPlanet2 * 0.36)
  );
  const gearStrokeWidth = Math.max(0.45, Math.min(1.2, dims.module * 0.22));

  const sunPath = useMemo(
    () =>
      includeSun
        ? buildExternalGearPath(zSun, dims.module, sunBoreR, zSun >= 24)
        : "",
    [includeSun, zSun, dims.module, sunBoreR]
  );

  const sun2Path = useMemo(
    () =>
      isDualSun
        ? buildExternalGearPath(
            kinematics.zSun2,
            dims.module,
            sun2BoreR,
            kinematics.zSun2 >= 24
          )
        : "",
    [isDualSun, kinematics.zSun2, dims.module, sun2BoreR]
  );

  const planetPath = useMemo(
    () => buildExternalGearPath(zPlanet, dims.module, planetBoreR, false),
    [zPlanet, dims.module, planetBoreR]
  );

  const planet2Path = useMemo(
    () =>
      hasStage2Planets
        ? buildExternalGearPath(
            kinematics.zPlanet2,
            dims.module,
            planet2BoreR,
            false
          )
        : "",
    [hasStage2Planets, kinematics.zPlanet2, dims.module, planet2BoreR]
  );

  const ringPath = useMemo(
    () =>
      includeRing
        ? buildInternalRingGearPath(
            dims.zRing,
            dims.module,
            dims.ringOuterRadius
          )
        : "",
    [includeRing, dims.zRing, dims.module, dims.ringOuterRadius]
  );

  const ring2Path = useMemo(
    () =>
      isVernier
        ? buildInternalRingGearPath(
            kinematics.zRing2,
            dims.module,
            dims.ringOuterRadius + 10
          )
        : "",
    [isVernier, kinematics.zRing2, dims.module, dims.ringOuterRadius]
  );

  // Carrier spider arms connecting center hub to each planet axle
  const carrierHubR = includeSun
    ? Math.max(14, sunBoreR + 6)
    : Math.max(12, Math.min(20, dims.carrierRadius * 0.25));
  const planetPinR = Math.max(4, planetBoreR * 0.72);

  // Compute global angle of each planet around its own center
  const planetTransforms = useMemo(() => {
    return placements.map((p, idx) => {
      const globalOrbitalAngle = p.carrierAngleRad + carrierAngleRad;
      const cx = dims.carrierRadius * Math.cos(globalOrbitalAngle);
      const cy = dims.carrierRadius * Math.sin(globalOrbitalAngle);
      const planetGlobalRotRad = isRingPlanet
        ? p.initialPlanetOffsetRad +
          carrierAngleRad +
          (kinematics.zRing / zPlanet) * (ringAngleRad - carrierAngleRad)
        : p.initialPlanetOffsetRad +
          carrierAngleRad -
          (zSun / zPlanet) * (sunAngleRad - carrierAngleRad);
      const p2Offset = vernierStage
        ? vernierStage.planet2OffsetsRad[idx]
        : dualSunStage
          ? dualSunStage.planet2OffsetsRad[idx]
          : 0;
      const planet2GlobalRotRad =
        p2Offset +
        carrierAngleRad -
        (zSun / zPlanet) * (sunAngleRad - carrierAngleRad);
      return {
        index: p.index,
        cx,
        cy,
        globalOrbitalAngle,
        planetGlobalRotDeg: radToDeg(planetGlobalRotRad),
        planetGlobalRotRad,
        planet2GlobalRotDeg: radToDeg(planet2GlobalRotRad),
      };
    });
  }, [
    placements,
    carrierAngleRad,
    sunAngleRad,
    ringAngleRad,
    dims.carrierRadius,
    zSun,
    zPlanet,
    isRingPlanet,
    kinematics.zRing,
    vernierStage,
    dualSunStage,
  ]);

  // Trace polyline points string
  const tracePolyline = useMemo(() => {
    if (!overlays.showTrace || tracePoints.length < 2) return "";
    return tracePoints.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ");
  }, [overlays.showTrace, tracePoints]);

  // Pointer drag handlers for manual hand-cranking
  const getPointerAngle = (e: React.PointerEvent<SVGSVGElement>): number => {
    const svg = svgRef.current;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return Math.atan2(e.clientY - cy, e.clientX - cx);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lastDragAngleRef.current = getPointerAngle(e);
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (lastDragAngleRef.current === null) return;
    const angle = getPointerAngle(e);
    let delta = angle - lastDragAngleRef.current;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    lastDragAngleRef.current = angle;
    onManualCrank(delta);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (lastDragAngleRef.current !== null) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      lastDragAngleRef.current = null;
      setIsDragging(false);
    }
  };

  const renderMemberRoleBadge = (member: MemberId) => {
    if (kinematics.fixedMember === member) return "FIXED";
    if (kinematics.inputMember === member) return "INPUT";
    if (kinematics.secondaryInputMember === member) return "INPUT 2";
    if (kinematics.outputMember === member) return "OUTPUT";
    return null;
  };

  const sunRole = includeSun ? renderMemberRoleBadge("sun") : null;
  const sun2Role = isDualSun ? renderMemberRoleBadge("sun2") : null;
  const carrierRole = renderMemberRoleBadge("carrier");
  const ringRole = includeRing ? renderMemberRoleBadge("ring") : null;
  const ring2Role = isVernier ? renderMemberRoleBadge("ring2") : null;
  const planetRole =
    !includeRing && !isDualSun
      ? renderMemberRoleBadge("planet")
      : isRingPlanet
        ? renderMemberRoleBadge("planet")
        : null;

  const legendRoles = [
    sunRole
      ? {
          text: isDualSun ? `SUN 1: ${sunRole}` : `SUN: ${sunRole}`,
          color: "#B45309",
        }
      : null,
    sun2Role ? { text: `SUN 2: ${sun2Role}`, color: "#0F766E" } : null,
    carrierRole ? { text: `CARRIER: ${carrierRole}`, color: "#0284C7" } : null,
    ringRole
      ? {
          text: isVernier ? `RING 1: ${ringRole}` : `RING: ${ringRole}`,
          color: "#334155",
        }
      : null,
    ring2Role ? { text: `RING 2: ${ring2Role}`, color: "#0F766E" } : null,
    planetRole
      ? {
          text: `PLANET: ${planetRole === "FIXED" ? "NON-ROTATING" : planetRole}`,
          color: "#0369A1",
        }
      : null,
  ].filter((item): item is { text: string; color: string } => item !== null);

  const ringTotalRotDeg = radToDeg(ringAngleRad + ringPhaseOffsetRad);
  const ring2TotalRotDeg = vernierStage
    ? radToDeg(ring2AngleRad + vernierStage.ring2PhaseOffsetRad)
    : 0;
  const sunTotalRotDeg = radToDeg(sunAngleRad);
  const sun2TotalRotDeg = radToDeg(sun2AngleRad);

  // Marked tooth tip on Planet 0 for visual cue of the trace origin
  const p0 = planetTransforms[0];
  const traceTipR = dims.rPlanet + 0.85 * dims.module;
  const p0TipX = p0 ? p0.cx + traceTipR * Math.cos(p0.planetGlobalRotRad) : 0;
  const p0TipY = p0 ? p0.cy + traceTipR * Math.sin(p0.planetGlobalRotRad) : 0;

  return (
    <div className="relative w-full aspect-square max-h-[640px] flex items-center justify-center select-none">
      <svg
        ref={svgRef}
        viewBox="-375 -375 750 750"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label="Interactive epicyclic planetary gear mechanism animation"
        className={`w-full h-full touch-none ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
      >
        <defs>
          {/* Drafting Grid Pattern */}
          <pattern id="draftingGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="0.7"
              strokeOpacity="0.65"
            />
          </pattern>

          {/* Machined Brushed Brass (Sun Gear) */}
          <linearGradient id="sunBrassGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="50%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>

          {/* Anodized Cerulean Tool Steel (Planet Gears) */}
          <linearGradient id="planetSteelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#0369A1" />
          </linearGradient>

          {/* Hardened Graphite Steel (Ring Gear) */}
          <linearGradient id="ringGraphiteGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="50%" stopColor="#334155" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>

          {/* Aluminum Carrier Arm */}
          <linearGradient id="carrierArmGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>

          {/* Arrowhead markers */}
          <marker id="arrowInput" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 1 2 L 9 5 L 1 8 z" fill="#0F172A" />
          </marker>
        </defs>

        {/* Drafting Background */}
        <rect x="-375" y="-375" width="750" height="750" fill="#FAFBFD" />
        <rect x="-375" y="-375" width="750" height="750" fill="url(#draftingGrid)" />

        {/* Live Epicycloid / Hypocycloid Tooth Trace (drawn behind gears so gears remain legible, or over gears with crisp opacity) */}
        {overlays.showTrace && tracePolyline && (
          <polyline
            points={tracePolyline}
            fill="none"
            stroke="#0EA5E9"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.65"
          />
        )}

        {/* RING GEAR (Outer Annulus - omitted in Sun & Planet Only mode) */}
        {includeRing && (
          <g transform={`rotate(${ringTotalRotDeg.toFixed(3)})`}>
            <path
              d={ringPath}
              fill="url(#ringGraphiteGrad)"
              fillRule="evenodd"
              stroke="#0F172A"
              strokeWidth={gearStrokeWidth}
            />
            {/* Subtle machined chamfer ring */}
            <circle
              cx="0"
              cy="0"
              r={dims.ringOuterRadius - 3.5}
              fill="none"
              stroke="#64748B"
              strokeWidth="0.9"
              strokeOpacity="0.5"
            />
          </g>
        )}

        {/* VERNIER OUTPUT RING 2 (Upper coaxial stepped annulus with translucent moiré meshing) */}
        {isVernier && (
          <g transform={`rotate(${ring2TotalRotDeg.toFixed(3)})`}>
            <path
              d={ring2Path}
              fill="#0D9488"
              fillOpacity="0.28"
              fillRule="evenodd"
              stroke="#0F766E"
              strokeWidth="1.4"
            />
            <line
              x1={(kinematics.zRing2 * dims.module) / 2 + 1.5 * dims.module}
              y1="0"
              x2={dims.ringOuterRadius + 8}
              y2="0"
              stroke="#14B8A6"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <circle
              cx={dims.ringOuterRadius + 2}
              cy="0"
              r="3.2"
              fill="#0F766E"
              stroke="#FFFFFF"
              strokeWidth="1"
            />
          </g>
        )}

        {/* SUN GEAR (Center - Primary Sun 1) */}
        {includeSun && (
          <g transform={`rotate(${sunTotalRotDeg.toFixed(3)})`}>
            <path
              d={sunPath}
              fill="url(#sunBrassGrad)"
              fillRule="evenodd"
              stroke="#78350F"
              strokeWidth={gearStrokeWidth}
            />
            {/* Inner hub & keyway notch */}
            <circle
              cx="0"
              cy="0"
              r={sunBoreR + 2.5}
              fill="none"
              stroke="#FEF3C7"
              strokeWidth="0.9"
              strokeOpacity="0.6"
            />
            {/* Sun reference index marker on tooth #0 */}
            <line
              x1={sunBoreR + 3}
              y1="0"
              x2={dims.rSun + 0.3 * dims.module}
              y2="0"
              stroke="#451A03"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx={(sunBoreR + dims.rSun) * 0.55} cy="0" r="2.2" fill="#FFFBEB" />
          </g>
        )}

        {/* DUAL SUN 2 (Upper coaxial stage when trainType === 'dual-sun') */}
        {isDualSun && (
          <g transform={`rotate(${sun2TotalRotDeg.toFixed(3)})`}>
            <path
              d={sun2Path}
              fill="#0D9488"
              fillOpacity="0.34"
              fillRule="evenodd"
              stroke="#0F766E"
              strokeWidth="1.35"
            />
            <line
              x1={sun2BoreR + 2}
              y1="0"
              x2={(kinematics.zSun2 * dims.module) / 2 + 0.3 * dims.module}
              y2="0"
              stroke="#14B8A6"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle
              cx={((kinematics.zSun2 * dims.module) / 2 + sun2BoreR) * 0.52}
              cy="0"
              r="2.4"
              fill="#0F766E"
              stroke="#FFFFFF"
              strokeWidth="0.9"
            />
          </g>
        )}

        {/* PLANET GEARS */}
        {planetTransforms.map((p) => (
          <g key={p.index} transform={`translate(${p.cx.toFixed(3)}, ${p.cy.toFixed(3)})`}>
            <g transform={`rotate(${p.planetGlobalRotDeg.toFixed(3)})`}>
              <path
                d={planetPath}
                fill="url(#planetSteelGrad)"
                fillRule="evenodd"
                stroke="#0C4A6E"
                strokeWidth={gearStrokeWidth}
              />
              {/* Planet rotation index line along tooth #0 */}
              <line
                x1={planetBoreR + 2}
                y1="0"
                x2={dims.rPlanet + 0.3 * dims.module}
                y2="0"
                stroke="#F0F9FF"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {p.index === 0 && overlays.showTrace && (
                <circle
                  cx={dims.rPlanet + 0.85 * dims.module}
                  cy="0"
                  r="3.2"
                  fill="#0EA5E9"
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
              )}
            </g>
            {/* Stepped Stage-2 Planet 2 cap (Vernier Ring OR Dual Sun) */}
            {hasStage2Planets && (
              <g transform={`rotate(${p.planet2GlobalRotDeg.toFixed(3)})`}>
                <path
                  d={planet2Path}
                  fill="#14B8A6"
                  fillOpacity="0.34"
                  fillRule="evenodd"
                  stroke="#0F766E"
                  strokeWidth="1.2"
                />
                {isDualSun && (
                  <line
                    x1={planet2BoreR + 1.5}
                    y1="0"
                    x2={(kinematics.zPlanet2 * dims.module) / 2 + 0.25 * dims.module}
                    y2="0"
                    stroke="#0F766E"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                )}
              </g>
            )}
            {/* Stationary-in-planet-frame needle bearing pin */}
            <circle cx="0" cy="0" r={planetPinR} fill="#F8FAFC" stroke="#475569" strokeWidth="1.3" />
            <circle cx="0" cy="0" r={Math.max(1.8, planetPinR * 0.38)} fill="#334155" />
          </g>
        ))}

        {/* CARRIER SPIDER / YOKE (Rendered ghosted) */}
        <g opacity={0.32} pointerEvents="none">
          {planetTransforms.map((p) => (
            <g key={`arm-${p.index}`}>
              {/* Carrier Arm */}
              <line
                x1="0"
                y1="0"
                x2={p.cx}
                y2={p.cy}
                stroke="#475569"
                strokeWidth={Math.max(9, planetPinR * 2.1)}
                strokeLinecap="round"
                strokeOpacity={0.45}
              />
              <line
                x1="0"
                y1="0"
                x2={p.cx}
                y2={p.cy}
                stroke="#1E293B"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              {/* Planet pin cap */}
              <circle
                cx={p.cx}
                cy={p.cy}
                r={planetPinR + 1.8}
                fill="none"
                stroke="#0284C7"
                strokeWidth="1.4"
              />
            </g>
          ))}
          {/* Center Carrier Hub Ring */}
          <circle
            cx="0"
            cy="0"
            r={carrierHubR}
            fill="none"
            stroke="#334155"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          <circle cx="0" cy="0" r={Math.max(4, sunBoreR * 0.45)} fill="#0F172A" />
        </g>

        {kinematics.fixedMember === "planet" && p0 && (
          <g transform={`translate(${p0.cx.toFixed(2)}, ${(p0.cy - dims.rPlanet - 16).toFixed(2)})`} pointerEvents="none">
            <rect x="-34" y="-8" width="68" height="15" rx="3" fill="#FFFFFF" stroke="#DC2626" strokeWidth="1" />
            <text
              x="0"
              y="-0.5"
              textAnchor="middle"
              dominantBaseline="central"
              fill="#DC2626"
              fontSize="9"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              ω_p = 0
            </text>
          </g>
        )}

        {/* Active Trace Tooth Tip Highlight */}
        {overlays.showTrace && p0 && (
          <circle
            cx={p0TipX}
            cy={p0TipY}
            r="4"
            fill="#0EA5E9"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            pointerEvents="none"
          />
        )}

        {/* Motion Direction Arcs on Ring when Ring is present and rotating */}
        {includeRing && !isVernier && Math.abs(kinematics.ringRpm) > 0.05 && (
          <path
            d={buildArcArrowPath(
              dims.ringOuterRadius + 14,
              -115,
              kinematics.ringRpm > 0 ? -42 : 42
            )}
            fill="none"
            stroke="#0F172A"
            strokeWidth="1.8"
            markerEnd="url(#arrowInput)"
            pointerEvents="none"
          />
        )}

        {/* Corner Legend Callouts inside SVG Frame (clean unboxed drafting notes) */}
        <g transform="translate(-355, -350)" pointerEvents="none">
          <text x="0" y="0" fill="#0F172A" fontSize="11" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">
            {kinematics.modeLabel}
          </text>
          <text x="0" y="16" fill="#64748B" fontSize="10" fontFamily="IBM Plex Mono, monospace">
            {isDualSun
              ? `Zs=${zSun}/${kinematics.zSun2} · Zp=${zPlanet}/${kinematics.zPlanet2} · No Ring`
              : isRingPlanet
                ? `No Sun · Zp=${zPlanet} · Zr=${dims.zRing}`
                : isVernier
                  ? `Zs=${zSun} · Zp=${zPlanet}/${kinematics.zPlanet2} · Zr=${dims.zRing}/${kinematics.zRing2}`
                  : includeRing
                    ? `Zs=${zSun} · Zp=${zPlanet} · Zr=${dims.zRing}`
                    : `Zs=${zSun} · Zp=${zPlanet} · No Ring`}
          </text>
        </g>

        <g transform="translate(355, -350)" textAnchor="end" pointerEvents="none">
          {legendRoles.map((item, idx) => (
            <text
              key={item.text}
              x="0"
              y={idx * 14}
              fill={item.color}
              fontSize="10"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              {item.text}
            </text>
          ))}
        </g>

        {/* Bottom-left Live Ratio Callout */}
        {(() => {
          const is2Dof = kinematics.secondaryInputMember !== null;
          const headline = kinematics.isLocked
            ? "RATIO 0/1"
            : is2Dof
              ? `LIVE RATIO ${kinematics.exactRatioLabel}`
              : `RATIO ${kinematics.exactRatioLabel}`;

          return (
            <g transform="translate(-355, 348)" pointerEvents="none">
              <text
                x="0"
                y="0"
                fill="#0284C7"
                fontSize="21"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
                letterSpacing="-0.02em"
              >
                {headline}
              </text>
            </g>
          );
        })()}
      </svg>
    </div>
  );
};
