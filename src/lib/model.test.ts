import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS, simulate, sulphateSweep, sulphateToNitrogen } from "./model";

// Reference values produced by the Scilab implementation (ode/lsoda) of the
// same equations, used as an independent check.
// Rows: [t (h), xR, PHB, glycerol, N] in g/L.
const SCILAB_20 = [
  [20, 1.35173516, 0.88802500, 13.56638476, 0.0000163],
  [40, 1.35183291, 3.20682654, 5.57023811, 0],
  [60, 1.35183291, 4.72450737, 0.33685595, 0],
  [120, 1.35183291, 4.82219559, 0, 0],
];
const SCILAB_30 = [
  [20, 1.37173732, 0.98418775, 23.07616220, 0.0000159],
  [60, 1.37183291, 4.79694836, 9.92843873, 0],
  [120, 1.37183291, 6.83926848, 2.88595555, 0],
];
// Sulphate sweep at 72 h, 30 g/L glycerol: [sulphate, xR, PHB, total biomass]
const SCILAB_SWEEP_72 = [
  [0.5, 0.73591645, 4.33829535, 5.07421180],
  [1.4, 1.88056607, 5.60951160, 7.49007767],
  [3.0, 3.91549871, 4.25916653, 8.17466524],
  [4.0, 5.18733162, 2.56969554, 7.75702716],
];

const TOL = 1e-4; // g/L

describe("Pérez Rivero et al. (2016) final model", () => {
  it("converts ammonium sulphate to nitrogen", () => {
    expect(sulphateToNitrogen(1)).toBeCloseTo(0.2119722, 6);
  });

  it("reproduces the 20 g/L glycerol batch (Fig. 4)", () => {
    const r = simulate(DEFAULT_PARAMS, { glycerol0: 20, sulphate0: 1, xR0: 0.08, phb0: 0.076 }, 120, 0.5);
    for (const [t, xR, phb, gly, n] of SCILAB_20) {
      const i = Math.round(t / 0.5);
      expect(Math.abs(r.xR[i] - xR)).toBeLessThan(TOL);
      expect(Math.abs(r.phb[i] - phb)).toBeLessThan(TOL);
      expect(Math.abs(r.glycerol[i] - gly)).toBeLessThan(TOL);
      expect(Math.abs(r.nitrogen[i] - n)).toBeLessThan(TOL);
    }
  });

  it("reproduces the 30 g/L glycerol batch (Fig. 5)", () => {
    const r = simulate(DEFAULT_PARAMS, { glycerol0: 30, sulphate0: 1, xR0: 0.1, phb0: 0.03 }, 120, 0.5);
    for (const [t, xR, phb, gly, n] of SCILAB_30) {
      const i = Math.round(t / 0.5);
      expect(Math.abs(r.xR[i] - xR)).toBeLessThan(TOL);
      expect(Math.abs(r.phb[i] - phb)).toBeLessThan(TOL);
      expect(Math.abs(r.glycerol[i] - gly)).toBeLessThan(TOL);
      expect(Math.abs(r.nitrogen[i] - n)).toBeLessThan(TOL);
    }
  });

  it("reproduces the sulphate sweep at 72 h (Fig. 6)", () => {
    const s = sulphateSweep(DEFAULT_PARAMS, { glycerol0: 30, sulphate0: 1, xR0: 0.1, phb0: 0.03 }, 72);
    for (const [sul, xR, phb, cdm] of SCILAB_SWEEP_72) {
      const i = s.sulphate.findIndex((v) => Math.abs(v - sul) < 1e-9);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(Math.abs(s.xR[i] - xR)).toBeLessThan(TOL);
      expect(Math.abs(s.phb[i] - phb)).toBeLessThan(TOL);
      expect(Math.abs(s.totalBiomass[i] - cdm)).toBeLessThan(TOL);
    }
  });

  it("never returns negative concentrations", () => {
    const r = simulate(DEFAULT_PARAMS, { glycerol0: 5, sulphate0: 4, xR0: 0.08, phb0: 0.076 }, 200, 1);
    for (const arr of [r.xR, r.phb, r.glycerol, r.nitrogen]) {
      expect(Math.min(...arr)).toBeGreaterThanOrEqual(0);
    }
  });
});
