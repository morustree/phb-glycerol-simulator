/**
 * Final model of Pérez Rivero et al. (2016) for PHB production from glycerol
 * by Cupriavidus necator DSM 545 in batch culture.
 *
 *   PÉREZ RIVERO, C.; SUN, C.; THEODOROPOULOS, C.; WEBB, C.
 *   Building a predictive model for PHB production from glycerol.
 *   Biochemical Engineering Journal, v. 116, p. 113-121, 2016.
 *   https://doi.org/10.1016/j.bej.2016.04.016
 *
 * Equations used (numbering of the article):
 *   (5)  mu_xR = muMax * N/(kN + N) * 1/(1 + N/kIN) * Gly/(Gly*(1 + Gly/kIG) + kG)
 *   (7)  mu_p  = beta * Gly/(Gly + kP + N^2/kINP)
 *   (11) dxR/dt   =  mu_xR * xR * L
 *   (12) dPHB/dt  =  mu_p  * xR * L
 *   (13) dGly/dt  = -(mu_xR/YxG + mu_p/YpG) * xR * L
 *   (14) dN/dt    = -(mu_xR/YxN) * xR * L
 *   with the logistic factor L = 1 - (xR + PHB)/Kx.
 *
 * Units: concentrations in g/L, time in h.
 * This module has no dependencies and runs in the browser or in Node.
 */

export interface ModelParams {
  /** maximum specific growth rate [1/h] */
  muMax: number;
  /** saturation constant for nitrogen [g/L] */
  kN: number;
  /** inhibition constant for nitrogen [g/L] */
  kIN: number;
  /** inhibition constant for glycerol [g/L] */
  kIG: number;
  /** saturation constant for glycerol [g/L] */
  kG: number;
  /** system capacity (maximum total biomass) [g/L] */
  Kx: number;
  /** maximum specific PHB production rate [1/h] */
  beta: number;
  /** saturation constant for PHB production [g/L] */
  kP: number;
  /** inhibition constant of PHB production by nitrogen [(g/L)^2] */
  kINP: number;
  /** yield of residual biomass on glycerol [g/g] */
  YxG: number;
  /** yield of PHB on glycerol [g/g] */
  YpG: number;
  /** yield of residual biomass on nitrogen [g/g] */
  YxN: number;
}

/** Table 1 of the article, column "Updated Model Value". */
export const DEFAULT_PARAMS: ModelParams = {
  muMax: 0.35,
  kN: 0.01,
  kIN: 0.27,
  kIG: 86.31,
  kG: 1.05,
  Kx: 9.0,
  beta: 0.14,
  kP: 0.01,
  kINP: 1e-3,
  YxG: 0.35,
  YpG: 0.29,
  YxN: 6.0,
};

export interface InitialConditions {
  /** initial glycerol [g/L] */
  glycerol0: number;
  /** initial ammonium sulphate [g/L]; converted to nitrogen internally */
  sulphate0: number;
  /** initial residual biomass [g/L] */
  xR0: number;
  /** initial PHB [g/L] */
  phb0: number;
}

/** 20 g/L glycerol and 1 g/L ammonium sulphate (Fig. 4 of the article). */
export const DEFAULT_INITIAL: InitialConditions = {
  glycerol0: 20,
  sulphate0: 1,
  xR0: 0.08,
  phb0: 0.076,
};

export const DEFAULT_T_END = 120; // h
export const DEFAULT_T_EVAL = 72; // h, time at which the sulphate sweep reads the "final" values

/** Mass of N in (NH4)2SO4: 2 x 14.005 / 132.14. */
export const N_PER_SULPHATE = 28.01 / 132.14;

export function sulphateToNitrogen(sulphate: number): number {
  return sulphate * N_PER_SULPHATE;
}

// ---------------------------------------------------------------- kinetics

/** Specific growth rate of residual biomass, eq. (5) [1/h]. */
export function muXR(gly: number, n: number, p: ModelParams): number {
  return (
    ((p.muMax * n) / (p.kN + n)) *
    (1 / (1 + n / p.kIN)) *
    (gly / (gly * (1 + gly / p.kIG) + p.kG))
  );
}

/** Specific PHB production rate, eq. (7) [g PHB/(g xR h)]. */
export function muP(gly: number, n: number, p: ModelParams): number {
  return (p.beta * gly) / (gly + p.kP + (n * n) / p.kINP);
}

/** Logistic factor shared by eqs. (11)-(14). */
export function logisticFactor(xR: number, phb: number, p: ModelParams): number {
  return 1 - (xR + phb) / p.Kx;
}

/** State vector: [xR, PHB, Gly, N]. Negative values are clipped to 0 before use. */
export function derivatives(y: number[], p: ModelParams): number[] {
  const xR = Math.max(y[0], 0);
  const phb = Math.max(y[1], 0);
  const gly = Math.max(y[2], 0);
  const n = Math.max(y[3], 0);
  const mu = muXR(gly, n, p);
  const mup = muP(gly, n, p);
  const L = logisticFactor(xR, phb, p);
  return [
    mu * xR * L, // eq. (11)
    mup * xR * L, // eq. (12)
    -(mu / p.YxG + mup / p.YpG) * xR * L, // eq. (13)
    -(mu / p.YxN) * xR * L, // eq. (14)
  ];
}

// ---------------------------------------------------------------- integrator

/**
 * Adaptive Runge-Kutta Dormand-Prince 5(4) integration from t0 to each
 * output time in `tOut` (increasing). Returns one state per output time.
 */
export function integrate(
  y0: number[],
  tOut: number[],
  p: ModelParams,
  rtol = 1e-7,
  atol = 1e-10,
): number[][] {
  // Dormand-Prince coefficients
  const c2 = 1 / 5, c3 = 3 / 10, c4 = 4 / 5, c5 = 8 / 9;
  const a21 = 1 / 5;
  const a31 = 3 / 40, a32 = 9 / 40;
  const a41 = 44 / 45, a42 = -56 / 15, a43 = 32 / 9;
  const a51 = 19372 / 6561, a52 = -25360 / 2187, a53 = 64448 / 6561, a54 = -212 / 729;
  const a61 = 9017 / 3168, a62 = -355 / 33, a63 = 46732 / 5247, a64 = 49 / 176, a65 = -5103 / 18656;
  const b1 = 35 / 384, b3 = 500 / 1113, b4 = 125 / 192, b5 = -2187 / 6784, b6 = 11 / 84;
  const e1 = 71 / 57600, e3 = -71 / 16695, e4 = 71 / 1920, e5 = -17253 / 339200, e6 = 22 / 525, e7 = -1 / 40;
  void c2; void c3; void c4; void c5; // autonomous system: stage times are not needed

  const dim = y0.length;
  const f = (y: number[]) => derivatives(y, p);
  const comb = (y: number[], h: number, ks: number[][], cs: number[]) => {
    const r = y.slice();
    for (let i = 0; i < dim; i++) {
      let s = 0;
      for (let j = 0; j < ks.length; j++) s += cs[j] * ks[j][i];
      r[i] += h * s;
    }
    return r;
  };

  const out: number[][] = [];
  let t = tOut[0];
  let y = y0.slice();
  let k1 = f(y);
  let h = 1e-3;
  out.push(y.map((v) => Math.max(v, 0)));

  for (let o = 1; o < tOut.length; o++) {
    const tTarget = tOut[o];
    let guard = 0;
    while (t < tTarget - 1e-12) {
      if (++guard > 1e6) throw new Error("integration did not converge");
      if (t + h > tTarget) h = tTarget - t;
      const k2 = f(comb(y, h, [k1], [a21]));
      const k3 = f(comb(y, h, [k1, k2], [a31, a32]));
      const k4 = f(comb(y, h, [k1, k2, k3], [a41, a42, a43]));
      const k5 = f(comb(y, h, [k1, k2, k3, k4], [a51, a52, a53, a54]));
      const k6 = f(comb(y, h, [k1, k2, k3, k4, k5], [a61, a62, a63, a64, a65]));
      const yNew = comb(y, h, [k1, k3, k4, k5, k6], [b1, b3, b4, b5, b6]);
      const k7 = f(yNew);
      // error estimate (difference between 5th and 4th order solutions)
      let err = 0;
      for (let i = 0; i < dim; i++) {
        const ei = h * (e1 * k1[i] + e3 * k3[i] + e4 * k4[i] + e5 * k5[i] + e6 * k6[i] + e7 * k7[i]);
        const sc = atol + rtol * Math.max(Math.abs(y[i]), Math.abs(yNew[i]));
        err = Math.max(err, Math.abs(ei) / sc);
      }
      if (err <= 1) {
        t += h;
        y = yNew;
        k1 = k7; // FSAL
      }
      const factor = err === 0 ? 5 : Math.min(5, Math.max(0.2, 0.9 * Math.pow(err, -0.2)));
      h = Math.max(h * factor, 1e-9);
    }
    out.push(y.map((v) => Math.max(v, 0)));
  }
  return out;
}

// ---------------------------------------------------------------- public API

export interface SimulationResult {
  t: number[];
  xR: number[];
  phb: number[];
  glycerol: number[];
  nitrogen: number[];
  totalBiomass: number[];
}

/** Time course of one batch, sampled every `dt` hours from 0 to tEnd. */
export function simulate(
  p: ModelParams = DEFAULT_PARAMS,
  ic: InitialConditions = DEFAULT_INITIAL,
  tEnd: number = DEFAULT_T_END,
  dt = 0.5,
): SimulationResult {
  const n = Math.max(1, Math.round(tEnd / dt));
  const tOut = Array.from({ length: n + 1 }, (_, i) => (i * tEnd) / n);
  const y0 = [ic.xR0, ic.phb0, ic.glycerol0, sulphateToNitrogen(ic.sulphate0)];
  const ys = integrate(y0, tOut, p);
  return {
    t: tOut,
    xR: ys.map((y) => y[0]),
    phb: ys.map((y) => y[1]),
    glycerol: ys.map((y) => y[2]),
    nitrogen: ys.map((y) => y[3]),
    totalBiomass: ys.map((y) => y[0] + y[1]),
  };
}

export interface SweepResult {
  sulphate: number[];
  xR: number[];
  phb: number[];
  totalBiomass: number[];
}

/**
 * Values of xR, PHB and total biomass at time `tEval` as a function of the
 * initial ammonium sulphate (Fig. 6 of the article). The other initial
 * conditions (glycerol, xR0, PHB0) come from `ic`.
 */
export function sulphateSweep(
  p: ModelParams = DEFAULT_PARAMS,
  ic: InitialConditions = DEFAULT_INITIAL,
  tEval: number = DEFAULT_T_EVAL,
  sMin = 0,
  sMax = 4,
  step = 0.1,
): SweepResult {
  const nS = Math.max(1, Math.round((sMax - sMin) / step));
  const sulphate = Array.from({ length: nS + 1 }, (_, i) => sMin + ((sMax - sMin) * i) / nS);
  const res: SweepResult = { sulphate, xR: [], phb: [], totalBiomass: [] };
  for (const s of sulphate) {
    const y0 = [ic.xR0, ic.phb0, ic.glycerol0, sulphateToNitrogen(s)];
    const [, yEnd] = integrate(y0, [0, tEval], p);
    res.xR.push(yEnd[0]);
    res.phb.push(yEnd[1]);
    res.totalBiomass.push(yEnd[0] + yEnd[1]);
  }
  return res;
}
