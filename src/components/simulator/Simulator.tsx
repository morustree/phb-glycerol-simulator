import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, Download, HelpCircle, Moon, Plus, RotateCcw, Sun, Trash2, Upload, X } from "lucide-react";
import {
  CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, Tooltip as RTooltip, XAxis, YAxis,
} from "recharts";
import {
  DEFAULT_INITIAL, DEFAULT_PARAMS, DEFAULT_T_END, DEFAULT_T_EVAL, simulate, sulphateSweep, sulphateToNitrogen,
  type InitialConditions, type ModelParams, type SimulationResult, type SweepResult,
} from "@/lib/model";
import { fill, useI18n, type Dict, type Lang } from "@/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { ExpDataError, TEMPLATE_FILES, readExpFile, type ExpData, type ExpKind, type ExpRow } from "@/lib/expData";

type Rule = "pos" | "nonneg" | "time";
type FieldKey = keyof ModelParams | keyof InitialConditions | "tEnd" | "tEval";

interface ParamDef { key: keyof ModelParams; sym: string; sub?: string; sup?: string; unit: ReactNode; name: keyof Dict }
const PARAM_GROUPS: { title: keyof Dict; items: ParamDef[] }[] = [
  { title: "groupGrowth", items: [
    { key: "muMax", sym: "μ", sub: "m", unit: "1/h", name: "pMuMax" },
    { key: "kN", sym: "k", sub: "N", unit: "g/L", name: "pKN" },
    { key: "kIN", sym: "k", sub: "IN", unit: "g/L", name: "pKIN" },
    { key: "kG", sym: "k", sub: "G", unit: "g/L", name: "pKG" },
    { key: "kIG", sym: "k", sub: "IG", unit: "g/L", name: "pKIG" },
    { key: "Kx", sym: "K", sub: "x", unit: "g/L", name: "pKx" },
  ]},
  { title: "groupPhb", items: [
    { key: "beta", sym: "β", unit: "1/h", name: "pBeta" },
    { key: "kP", sym: "k", sub: "P", unit: "g/L", name: "pKP" },
    { key: "kINP", sym: "k", sub: "INP", unit: <>(g/L)<sup>2</sup></>, name: "pKINP" },
  ]},
  { title: "groupYields", items: [
    { key: "YxG", sym: "Y", sub: "xR/Gly", unit: "g/g", name: "pYxG" },
    { key: "YpG", sym: "Y", sub: "PHB/Gly", unit: "g/g", name: "pYpG" },
    { key: "YxN", sym: "Y", sub: "xR/N", unit: "g/g", name: "pYxN" },
  ]},
];

const RULES: Record<FieldKey, Rule> = {
  muMax: "pos", kN: "pos", kIN: "pos", kIG: "pos", kG: "pos", Kx: "pos", beta: "pos", kP: "pos", kINP: "pos",
  YxG: "pos", YpG: "pos", YxN: "pos", glycerol0: "pos", sulphate0: "pos", xR0: "nonneg", phb0: "nonneg",
  tEnd: "time", tEval: "time",
};

function defaults(): Record<FieldKey, string> {
  const o = {} as Record<FieldKey, string>;
  for (const [k, v] of Object.entries({ ...DEFAULT_PARAMS, ...DEFAULT_INITIAL, tEnd: DEFAULT_T_END, tEval: DEFAULT_T_EVAL }))
    o[k as FieldKey] = String(v);
  return o;
}

function parse(s: string): number {
  const t = s.trim().replace(",", ".");
  return t === "" ? NaN : Number(t);
}
function validate(rule: Rule, v: number): keyof Dict | null {
  if (!Number.isFinite(v)) return rule === "time" ? "errTime" : rule === "pos" ? "errPositive" : "errNonNeg";
  if (rule === "pos" && v <= 0) return "errPositive";
  if (rule === "nonneg" && v < 0) return "errNonNeg";
  if (rule === "time" && (v < 1 || v > 500)) return "errTime";
  return null;
}

interface Result { sim: SimulationResult; sweep: SweepResult; sulphate: number; tEval: number }
function compute(vals: Record<FieldKey, number>): Result {
  const p: ModelParams = {
    muMax: vals.muMax, kN: vals.kN, kIN: vals.kIN, kIG: vals.kIG, kG: vals.kG, Kx: vals.Kx, beta: vals.beta,
    kP: vals.kP, kINP: vals.kINP, YxG: vals.YxG, YpG: vals.YpG, YxN: vals.YxN,
  };
  const ic: InitialConditions = { glycerol0: vals.glycerol0, sulphate0: vals.sulphate0, xR0: vals.xR0, phb0: vals.phb0 };
  return {
    // Output grid: 1000 intervals over the time axis (the integrator step itself is adaptive).
    sim: simulate(p, ic, vals.tEnd, vals.tEnd / 1000),
    // 200 intervals over 0-4 g/L: each point is a full simulation, so 1000 would cost ~10x more.
    sweep: sulphateSweep(p, ic, vals.tEval, 0, 4, 4 / 200),
    sulphate: vals.sulphate0,
    tEval: vals.tEval,
  };
}

const SERIES = {
  glycerol: { color: "var(--color-series-glycerol)", label: "vGlycerol" },
  phb: { color: "var(--color-series-phb)", label: "vPhb" },
  xR: { color: "var(--color-series-xr)", label: "vXR" },
  totalBiomass: { color: "var(--color-series-total)", label: "vTotal" },
  nitrogen: { color: "var(--color-series-nitrogen)", label: "vNitrogen" },
} as const satisfies Record<string, { color: string; label: keyof Dict }>;
type SeriesKey = keyof typeof SERIES;

function useTheme() {
  const [dark, setDark] = useState(true);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("phb-sim-theme", next ? "dark" : "light");
  };
  return { dark, toggle };
}

export function Simulator() {
  const { t, lang, setLang, fmt } = useI18n();
  const theme = useTheme();
  const [raw, setRaw] = useState<Record<FieldKey, string>>(defaults);

  const parsed = useMemo(() => {
    const vals = {} as Record<FieldKey, number>;
    const errors: Partial<Record<FieldKey, keyof Dict>> = {};
    for (const k of Object.keys(RULES) as FieldKey[]) {
      vals[k] = parse(raw[k]);
      const e = validate(RULES[k], vals[k]);
      if (e) errors[k] = e;
    }
    return { vals, errors, ok: Object.keys(errors).length === 0 };
  }, [raw]);

  const [result, setResult] = useState<Result>(() => compute(parsed.vals));
  useEffect(() => {
    if (!parsed.ok) return;
    const id = setTimeout(() => {
      try { setResult(compute(parsed.vals)); } catch { /* keep last valid */ }
    }, 200);
    return () => clearTimeout(id);
  }, [parsed]);

  const set = (k: FieldKey) => (e: React.ChangeEvent<HTMLInputElement>) => setRaw((r) => ({ ...r, [k]: e.target.value }));

  const field = (k: FieldKey, label: ReactNode, unit: ReactNode, tip?: string) => {
    const err = parsed.errors[k];
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={k} className="flex min-w-0 items-center gap-1.5 text-sm">
            <span className="min-w-0">{label}</span>
            {tip && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" aria-label={tip} className="shrink-0 text-muted-foreground hover:text-foreground">
                    <HelpCircle className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-64">{tip}</TooltipContent>
              </Tooltip>
            )}
          </Label>
          <span className="shrink-0 text-xs text-muted-foreground">{unit}</span>
        </div>
        <Input id={k} inputMode="decimal" value={raw[k]} onChange={set(k)} aria-invalid={!!err}
          className={cn("font-mono", err && "border-destructive focus-visible:ring-destructive")} />
        {err && <p className="text-xs text-destructive">{t[err]}</p>}
      </div>
    );
  };

  const n0 = Number.isFinite(parsed.vals.sulphate0) ? sulphateToNitrogen(parsed.vals.sulphate0) : NaN;

  // summary
  const { sim } = result;
  const last = sim.t.length - 1;
  const tN = sim.t.find((_, i) => sim.nitrogen[i] < 0.005);
  const tG = sim.t.find((_, i) => sim.glycerol[i] < 0.05);
  const phbF = sim.phb[last];
  const totF = sim.totalBiomass[last];
  const pct = totF > 0 ? (100 * phbF) / totF : 0;

  return (
    <TooltipProvider delayDuration={150}>
      <div className="min-h-screen bg-background text-foreground">
        <header className="border-b border-border">
          <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-4 sm:grid-cols-[minmax(0,1fr)_auto] px-4 py-5 sm:px-6">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
                {t.title}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {t.subtitle.split("{etal}")[0]}<em>et al.</em>{t.subtitle.split("{etal}")[1]}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{t.footerDev}</p>
            </div>
            <div className="flex items-center gap-2">
              <Select value={lang} onValueChange={(v) => setLang(v as Lang)}>
                <SelectTrigger aria-label={t.language} className="w-[170px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pt">Português (Brasil)</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="icon" onClick={theme.toggle} aria-label={t.toggleTheme} title={t.toggleTheme}>
                {theme.dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto grid max-w-[1400px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[380px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <Section title={t.initialConditions}>
              {field("glycerol0", t.glycerol0, "g/L")}
              {field("sulphate0", t.sulphate0, "g/L")}
              <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2 text-sm">
                <span className="text-muted-foreground">{t.n0}</span>
                <span className="font-mono">{Number.isFinite(n0) ? fmt(n0, 3) : "—"} g/L</span>
              </div>
              {field("xR0", t.xR0, "g/L")}
              {field("phb0", t.phb0, "g/L")}
            </Section>
            <Section title={t.simulation}>
              {field("tEnd", t.tEnd, "h")}
              {field("tEval", t.tEval, "h", t.tEvalHelp)}
            </Section>
            <Section title={t.modelParams}>
              {PARAM_GROUPS.map((g) => (
                <div key={g.title} className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-primary">{t[g.title]}</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {g.items.map((p) => (
                      <div key={p.key}>
                        {field(p.key, <span className="font-serif text-base">{p.sym}{p.sub && <sub>{p.sub}</sub>}</span>, p.unit, t[p.name])}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </Section>
            <Button variant="outline" className="w-full" onClick={() => setRaw(defaults())}>
              <RotateCcw className="mr-2 h-4 w-4" /> {t.restore}
            </Button>
          </aside>

          <section className="min-w-0 space-y-6">
            {!parsed.ok && (
              <p className="rounded-md border border-destructive/50 px-3 py-2 text-sm text-destructive">{t.invalidNote}</p>
            )}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              <Stat label={t.statNExhausted} value={tN !== undefined ? `${fmt(tN, 1)} h` : "—"} />
              <Stat label={t.statGlyExhausted} value={tG !== undefined ? `${fmt(tG, 1)} h` : "—"} />
              <Stat label={t.statPhbFinal} value={`${fmt(phbF, 3)} g/L`} />
              <Stat label={t.statBiomassFinal} value={`${fmt(totF, 3)} g/L`} />
              <Stat label={t.statPhbContent} value={`${fmt(pct, 1)} %`} hint={t.statPhbContentUnit} />
            </div>
            <ProfilesChart sim={sim} />
            <SweepChart sweep={result.sweep} sulphate={result.sulphate} tEval={result.tEval} />
          </section>
        </main>

        <footer className="border-t border-border">
          <div className="mx-auto max-w-[1400px] space-y-1 px-4 py-6 text-sm text-muted-foreground sm:px-6">
            <p>
              <span className="font-medium text-foreground">{t.footerModel}</span>
              Pérez Rivero, C.; Sun, C.; Theodoropoulos, C.; Webb, C. Building a predictive model for PHB production from
              glycerol. <i>Biochemical Engineering Journal</i>, v. 116, p. 113–121, 2016.{" "}
              <a className="text-primary underline-offset-4 hover:underline" href="https://doi.org/10.1016/j.bej.2016.04.016" target="_blank" rel="noreferrer">
                https://doi.org/10.1016/j.bej.2016.04.016
              </a>
            </p>
          </div>
        </footer>
      </div>
    </TooltipProvider>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-xl border border-border bg-card">
      <CollapsibleTrigger className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold">
        {title}
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-4 border-t border-border px-4 py-4">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3" title={hint}>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-lg font-semibold">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Chips({ keys, on, toggle }: { keys: SeriesKey[]; on: Record<SeriesKey, boolean>; toggle: (k: SeriesKey) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap gap-2">
      {keys.map((k) => (
        <button key={k} type="button" aria-pressed={on[k]} onClick={() => toggle(k)}
          className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-colors",
            on[k] ? "border-border bg-muted text-foreground" : "border-border text-muted-foreground opacity-60")}>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES[k].color }} />
          {t[SERIES[k].label]}
          {on[k]
            ? <X aria-hidden className="-mr-1 h-3 w-3 opacity-60" />
            : <Plus aria-hidden className="-mr-1 h-3 w-3 opacity-60" />}
        </button>
      ))}
    </div>
  );
}

function useToggles() {
  const [on, setOn] = useState<Record<SeriesKey, boolean>>({ glycerol: true, phb: true, xR: true, totalBiomass: true, nitrogen: true });
  return { on, toggle: (k: SeriesKey) => setOn((o) => ({ ...o, [k]: !o[k] })) };
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-base font-semibold">{title}</h2>
      {children}
    </div>
  );
}

const axisStyle = { fontSize: 12, fill: "var(--color-muted-foreground)" };
const tooltipStyle = { background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 8, color: "var(--color-popover-foreground)" };

function ProfilesChart({ sim }: { sim: SimulationResult }) {
  const { t, fmt } = useI18n();
  const { on, toggle } = useToggles();
  const data = useMemo(() => sim.t.map((tt, i) => ({
    t: tt, glycerol: sim.glycerol[i], phb: sim.phb[i], xR: sim.xR[i], totalBiomass: sim.totalBiomass[i], nitrogen: sim.nitrogen[i],
  })), [sim]);
  const left: SeriesKey[] = ["glycerol", "phb", "xR", "totalBiomass"];
  const [exp, setExp] = useState<ExpData | null>(null);
  const chartData = useMemo(() => withExp(data, exp, "t", [...left, "nitrogen"]), [data, exp]);
  const tMax = sim.t[sim.t.length - 1];
  return (
    <ChartCard title={t.chart1Title}>
      <Chips keys={[...left, "nitrogen"]} on={on} toggle={toggle} />
      <div className="mt-4 h-[360px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 8, right: 16, bottom: 24, left: 8 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
            <XAxis dataKey="t" type="number" domain={[0, tMax]} ticks={timeTicks(tMax)} allowDataOverflow tick={axisStyle} tickFormatter={(v: number) => fmt(v, 0)}
              label={{ value: t.time, position: "insideBottom", offset: -12, style: axisStyle }} />
            <YAxis yAxisId="left" tick={axisStyle} tickFormatter={(v: number) => fmt(v, 1)}
              label={{ value: t.concentration, angle: -90, position: "insideLeft", style: { ...axisStyle, textAnchor: "middle" } }} />
            <YAxis yAxisId="right" orientation="right" tick={axisStyle} tickFormatter={(v: number) => fmt(v, 2)} hide={!on.nitrogen}
              label={{ value: t.nitrogenAxis, angle: 90, position: "insideRight", style: { ...axisStyle, textAnchor: "middle" } }} />
            <RTooltip content={<ChartTooltip exp={exp} xKey="t" keys={[...left, "nitrogen"]} on={on} tol={tMax / 100}
              fmtLabel={(v) => fill(t.timeAt, { t: fmt(v, 1) })} />} />
            {left.map((k) => on[k] && (
              <Line key={k} yAxisId="left" dataKey={k} name={k} stroke={SERIES[k].color} strokeWidth={2} dot={false} isAnimationActive={false} />
            ))}
            {on.nitrogen && <Line yAxisId="right" dataKey="nitrogen" name="nitrogen" stroke={SERIES.nitrogen.color} strokeWidth={2} strokeDasharray="5 3" dot={false} isAnimationActive={false} />}
            {exp && [...left, "nitrogen" as SeriesKey].map((k) => on[k] && (
              <Scatter key={"exp-" + k} yAxisId={k === "nitrogen" ? "right" : "left"} dataKey={"exp_" + k} name={"exp_" + k}
                fill={SERIES[k].color} legendType="none" isAnimationActive={false} />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ExpPanel kind="time" data={exp} setData={setExp} />
    </ChartCard>
  );
}

function SweepChart({ sweep, sulphate, tEval }: { sweep: SweepResult; sulphate: number; tEval: number }) {
  const { t, fmt } = useI18n();
  const { on, toggle } = useToggles();
  const data = useMemo(() => sweep.sulphate.map((s, i) => ({ s, phb: sweep.phb[i], xR: sweep.xR[i], totalBiomass: sweep.totalBiomass[i] })), [sweep]);
  const keys: SeriesKey[] = ["phb", "xR", "totalBiomass"];
  const [exp, setExp] = useState<ExpData | null>(null);
  const chartData = useMemo(() => withExp(data, exp, "s", keys), [data, exp]);
  return (
    <ChartCard title={t.chart2Title}>
      <Chips keys={keys} on={on} toggle={toggle} />
      <div className="mt-4 h-[360px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 28, right: 16, bottom: 24, left: 8 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
            <XAxis dataKey="s" type="number" domain={[0, 4]} ticks={[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4]} tick={axisStyle}
              tickFormatter={(v: number) => fmt(v, 1)} label={{ value: t.sweepX, position: "insideBottom", offset: -12, style: axisStyle }} />
            <YAxis tick={axisStyle} tickFormatter={(v: number) => fmt(v, 1)}
              label={{ value: fill(t.sweepY, { tEval: fmt(tEval, 0) }), angle: -90, position: "insideLeft", style: { ...axisStyle, textAnchor: "middle" } }} />
            <RTooltip content={<ChartTooltip exp={exp} xKey="s" keys={keys} on={on} tol={0.04}
              fmtLabel={(v) => `${t.vSulphate}: ${fmt(v, 2)} g/L`} />} />
            {sulphate <= 4 && (
              <ReferenceLine x={sulphate} stroke="var(--color-muted-foreground)" strokeDasharray="6 4"
                label={{ value: `${t.currentSulphate}: ${fmt(sulphate, 2)}`, position: "top", style: axisStyle }} />
            )}
            {keys.map((k) => on[k] && (
              <Line key={k} dataKey={k} name={k} stroke={SERIES[k].color} strokeWidth={2} dot={false} isAnimationActive={false} />
            ))}
            {exp && keys.map((k) => on[k] && (
              <Scatter key={"exp-" + k} dataKey={"exp_" + k} name={"exp_" + k}
                fill={SERIES[k].color} legendType="none" isAnimationActive={false} />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ExpPanel kind="sulphate" data={exp} setData={setExp} />
    </ChartCard>
  );
}

type Row = Record<string, number | undefined>;

/**
 * Merges imported points into the model rows (one shared data array), so the
 * tooltip shows model and experimental values at the same x. Model values at an
 * experimental x that is not on the model grid are linearly interpolated.
 */
function withExp(model: Row[], exp: ExpData | null, xKey: "t" | "s", keys: SeriesKey[]): Row[] {
  if (!exp) return model;
  const rows: Row[] = model.map((r) => ({ ...r }));
  const xs = rows.map((r) => r[xKey] as number);
  for (const e of exp.rows) {
    const x = e[xKey];
    if (!Number.isFinite(x)) continue;
    let i = xs.findIndex((v) => Math.abs(v - x) < 1e-9);
    if (i < 0) {
      const j = xs.findIndex((v) => v > x);
      const row: Row = { [xKey]: x };
      if (j > 0) {
        const a = rows[j - 1], b = rows[j], w = (x - xs[j - 1]) / (xs[j] - xs[j - 1]);
        for (const k of keys) row[k] = (a[k] as number) + w * ((b[k] as number) - (a[k] as number));
      }
      i = j < 0 ? rows.length : j;
      rows.splice(i, 0, row);
      xs.splice(i, 0, x);
    }
    for (const k of keys) if (Number.isFinite(e[k])) rows[i]["exp_" + k] = e[k];
  }
  return rows;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: { payload?: Row }[];
  label?: number;
  exp: ExpData | null;
  xKey: "t" | "s";
  keys: SeriesKey[];
  on: Record<SeriesKey, boolean>;
  tol: number;
  fmtLabel: (v: number) => string;
}

/**
 * Model values at the cursor, plus the nearest experimental point when the
 * cursor is within `tol` of it (so the points are reachable on a dense grid).
 */
function ChartTooltip({ active, payload, label, exp, xKey, keys, on, tol, fmtLabel }: ChartTooltipProps) {
  const { t, fmt } = useI18n();
  const row = payload?.[0]?.payload;
  if (!active || !row || label === undefined) return null;
  const shown = keys.filter((k) => on[k]);
  let near: ExpRow | undefined;
  if (exp) {
    let best = tol;
    for (const r of exp.rows) {
      const d = Math.abs(r[xKey] - label);
      if (d <= best && shown.some((k) => Number.isFinite(r[k]))) { best = d; near = r; }
    }
  }
  const line = (k: SeriesKey, v: number | undefined, suffix = "") => Number.isFinite(v) && (
    <p key={k + suffix} style={{ color: SERIES[k].color }}>{t[SERIES[k].label]}: {fmt(v as number, 3)} g/L</p>
  );
  return (
    <div style={tooltipStyle} className="space-y-1 px-3 py-2 text-sm">
      <p className="mb-1">{fmtLabel(label)}</p>
      {shown.map((k) => line(k, row[k]))}
      {near && (
        <>
          <p className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">
            {t.expData} · {fmtLabel(near[xKey])}
          </p>
          {shown.map((k) => line(k, near![k], "*"))}
        </>
      )}
    </div>
  );
}

function ExpPanel({ kind, data, setData }: { kind: ExpKind; data: ExpData | null; setData: (d: ExpData | null) => void }) {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const base = import.meta.env.BASE_URL;
  const files = TEMPLATE_FILES[kind];
  const errMsg: Record<ExpDataError["code"], keyof Dict> = { empty: "errEmpty", columns: "errColumns", format: "errFormat", read: "errRead" };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      setData(await readExpFile(f, kind));
      setError(null);
    } catch (e) {
      setError(t[errMsg[e instanceof ExpDataError ? e.code : "read"]]);
    }
  };
  const btn = "inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted";
  return (
    <div className="mt-3 space-y-2 border-t border-border pt-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-foreground">{t.expData}</span>
        <Popover>
          <PopoverTrigger asChild>
            <button type="button" className="text-muted-foreground hover:text-foreground" aria-label={t.expNotesTitle}><HelpCircle className="h-3.5 w-3.5" /></button>
          </PopoverTrigger>
          <PopoverContent className="w-72 text-xs leading-relaxed">
            <p>{t.expHint}</p>
            <p className="mt-2 font-medium">{t.expNotesTitle}</p>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-muted-foreground">
              <li>{t.expNote1}</li>
              <li>{t.expNote2}</li>
            </ul>
          </PopoverContent>
        </Popover>
        <a className={btn} href={base + files.csv} download><Download className="h-3.5 w-3.5" />{t.template} CSV</a>
        <a className={btn} href={base + files.xlsx} download><Download className="h-3.5 w-3.5" />{t.template} XLSX</a>
        <label className={cn(btn, "cursor-pointer border-primary/50 text-primary")}>
          <Upload className="h-3.5 w-3.5" />{t.importData}
          <input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only"
            onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {data && (
          <button type="button" className={btn} onClick={() => setData(null)}><Trash2 className="h-3.5 w-3.5" />{t.clearData}</button>
        )}
      </div>
      {data && (
        <p className="text-muted-foreground">
          {fill(t.imported, { n: String(data.points), file: data.fileName })}
          {data.skipped > 0 && <> · {fill(t.skipped, { k: String(data.skipped) })}</>}
        </p>
      )}
      {error && <p className="text-destructive">{error}</p>}
    </div>
  );
}

/** Evenly spaced "nice" ticks from 0 to tMax (about 4-6 intervals). */
function timeTicks(tMax: number): number[] {
  const raw = tMax / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 1.5, 2, 2.5, 3, 5, 10].map((m) => m * mag).find((v) => v >= raw) ?? raw;
  const out: number[] = [];
  for (let v = 0; v <= tMax + 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}
