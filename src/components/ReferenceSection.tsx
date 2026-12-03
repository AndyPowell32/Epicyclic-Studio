import React from "react";

export const ReferenceSection: React.FC = () => {
  return (
    <div className="border-t border-slate-200 bg-white mt-12">
      <div className="max-w-[1360px] mx-auto px-6 py-16 flex flex-col gap-16">
        {/* Willis Equation Section */}
        <section id="willis-equation" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <h2
              className="text-2xl font-semibold text-slate-900 tracking-tight"
              style={{ fontFamily: "var(--font-display)", textWrap: "balance" }}
            >
              01. The Willis Fundamental Equation
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mt-3">
              Unlike simple fixed-axis gear trains, an epicyclic gearset allows the planet carrier itself to rotate. By transforming into the carrier's rotating frame of reference, Robert Willis derived a single linear law governing all three coaxial shafts.
            </p>
          </div>
          <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-6">
            <div className="font-mono text-base sm:text-lg font-medium text-slate-900 tabular-nums">
              Zs · ω_s + Zr · ω_r = (Zs + Zr) · ω_c
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5 pt-5 border-t border-slate-200 text-xs text-slate-600 leading-relaxed">
              <div>
                <div className="font-semibold text-slate-900 mb-1">
                  Coaxial Pitch Constraint
                </div>
                <p>
                  Because the planets must bridge the radial gap between the Sun and the Ring, their tooth counts are strictly coupled: <span className="font-mono text-slate-900">Zr = Zs + 2·Zp</span>.
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">
                  Symmetric Assembly Law
                </div>
                <p>
                  For <span className="font-mono text-slate-900">N</span> equally spaced planets to simultaneously mesh with both Sun and Ring teeth, <span className="font-mono text-slate-900">(Zs + Zr) / N</span> must be an integer.
                </p>
              </div>
            </div>
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* Operating Modes Section */}
        <section id="gear-ratios">
          <div className="max-w-2xl mb-8">
            <h2
              className="text-2xl font-semibold text-slate-900 tracking-tight"
              style={{ fontFamily: "var(--font-display)", textWrap: "balance" }}
            >
              02. Four Modes From One Mechanism
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mt-2">
              Holding a different member stationary—or driving two shafts independently—produces completely distinct transmission behaviors without shifting any gears out of mesh.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="border border-slate-200 rounded-xl p-5 bg-white">
              <div className="text-xs font-mono text-slate-500">Ring Fixed · ω_r = 0</div>
              <h3 className="text-base font-semibold text-slate-900 mt-1">
                High-Torque Reduction
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-2">
                Sun drives Carrier in the same direction with ratio <span className="font-mono text-slate-900">1 + Zr/Zs</span>. Ideal for wheel hubs and compact reducers.
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-5 bg-white">
              <div className="text-xs font-mono text-slate-500">Carrier Fixed · ω_c = 0</div>
              <h3 className="text-base font-semibold text-slate-900 mt-1">
                Reverse Star Drive
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-2">
                Planets act as stationary idlers, reversing Ring output relative to Sun with ratio <span className="font-mono text-slate-900">−Zr/Zs</span>.
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-5 bg-white">
              <div className="text-xs font-mono text-slate-500">Sun Fixed · ω_s = 0</div>
              <h3 className="text-base font-semibold text-slate-900 mt-1">
                Compact Overdrive
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-2">
                Carrier drives Ring faster than input speed with ratio <span className="font-mono text-slate-900">Zr / (Zs + Zr)</span>, boosting output RPM.
              </p>
            </div>

            <div className="border border-slate-200 rounded-xl p-5 bg-white">
              <div className="text-xs font-mono text-slate-500">Free · 2-DOF</div>
              <h3 className="text-base font-semibold text-slate-900 mt-1">
                Power-Split Differential
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-2">
                Two independent inputs combine continuously at the third shaft—the core principle behind hybrid vehicle e-CVT transaxles.
              </p>
            </div>
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* Real-World Applications */}
        <section id="applications" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4">
            <h2
              className="text-2xl font-semibold text-slate-900 tracking-tight"
              style={{ fontFamily: "var(--font-display)", textWrap: "balance" }}
            >
              03. Why Engineers Choose Epicyclic Trains
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mt-3">
              Because load is shared across multiple parallel planet meshes, epicyclic gearsets transmit far more torque per kilogram than single-mesh parallel-shaft gearboxes.
            </p>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Geared Turbofan Engines
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-1.5">
                Star-configuration epicyclic gearboxes decouple high-speed turbine stages from slower, quieter wide-chord bypass fans.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Robotic Joint Actuators
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-1.5">
                Coaxial input and output shafts with low backlash fit directly inside humanoid and quadruped leg joints.
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Hybrid e-CVT Power Splits
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-1.5">
                Engine, motor-generator, and wheels meet at Sun, Carrier, and Ring to blend mechanical and electric power seamlessly.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
