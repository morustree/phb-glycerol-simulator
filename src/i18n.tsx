import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Lang = "pt" | "en";

const pt = {
  langName: "Português (Brasil)",
  title: "Simulador de PHB a partir de glicerol",
  subtitle: "Modelo de Pérez Rivero {etal} (2016) — eqs. 5, 7 e 11 a 14",
  language: "Idioma",
  toggleTheme: "Alternar tema claro/escuro",
  initialConditions: "Condições iniciais",
  simulation: "Simulação",
  modelParams: "Parâmetros do modelo (Tabela 1)",
  groupGrowth: "Crescimento",
  groupPhb: "Produção de PHB",
  groupYields: "Rendimentos",
  glycerol0: "Glicerol",
  sulphate0: "Sulfato de amônio",
  xR0: "Resíduo celular inicial (xR0)",
  phb0: "PHB inicial (PHB0)",
  n0: "Nitrogênio inicial N0",
  tEnd: "Tempo final (gráfico 1)",
  tEval: "Tempo de avaliação (gráfico 2)",
  tEvalHelp: "O artigo não informa o tempo de 'final da fermentação'; 72 h é o padrão",
  restore: "Restaurar padrões",
  errPositive: "Informe um número maior que 0",
  errNonNeg: "Informe um número maior ou igual a 0",
  errTime: "Informe um valor entre 1 e 500 h",
  invalidNote: "Há campos inválidos; os gráficos mostram o último resultado válido.",
  statNExhausted: "Nitrogênio esgotado",
  statGlyExhausted: "Glicerol esgotado",
  statPhbFinal: "PHB final",
  statBiomassFinal: "Biomassa total final",
  statPhbContent: "Teor de PHB",
  statPhbContentUnit: "% da biomassa total",
  chart1Title: "Perfis de concentração",
  chart2Title: "Efeito do sulfato de amônio inicial (razão C:N)",
  time: "Tempo (h)",
  concentration: "Concentração (g/L)",
  nitrogenAxis: "Nitrogênio (g/L)",
  sweepX: "Sulfato de amônio inicial (g/L)",
  sweepY: "Concentração em t = {tEval} h (g/L)",
  currentSulphate: "atual",
  vGlycerol: "Glicerol",
  vPhb: "PHB",
  vXR: "Resíduo celular (xR)",
  vTotal: "Biomassa total",
  vNitrogen: "Nitrogênio",
  vSulphate: "Sulfato de amônio",
  pMuMax: "Velocidade específica máxima de crescimento",
  pKN: "Constante de saturação para o nitrogênio",
  pKIN: "Constante de inibição pelo nitrogênio",
  pKG: "Constante de saturação para o glicerol",
  pKIG: "Constante de inibição pelo glicerol",
  pKx: "Capacidade de suporte",
  pBeta: "Constante de produção de PHB não associada ao crescimento",
  pKP: "Constante de saturação para a produção de PHB",
  pKINP: "Constante de inibição da produção de PHB pelo nitrogênio",
  pYxG: "Rendimento de resíduo celular em glicerol",
  pYpG: "Rendimento de PHB em glicerol",
  pYxN: "Rendimento de resíduo celular em nitrogênio",
  footerModel: "Modelo: ",
  footerDev: "Desenvolvido por Rafael Moreira para o PEQ/COPPE/UFRJ",
  timeAt: "t = {t} h",
  expData: "Dados experimentais",
  template: "Modelo",
  importData: "Importar CSV/XLSX",
  clearData: "Remover dados",
  imported: "{n} pontos de {file}",
  skipped: "{k} linha(s) ignorada(s) sem valor na 1ª coluna",
  expHint: "Baixe o modelo, preencha uma linha por ponto e importe.",
  expNotesTitle: "Observações",
  expNote1: "O CSV pode usar \";\" ou \",\" como separador, e a vírgula decimal é aceita.",
  expNote2: "Células vazias podem ficar em branco.",
  errEmpty: "O arquivo não tem linhas de dados abaixo do cabeçalho.",
  errColumns: "O arquivo não tem as colunas do modelo.",
  errFormat: "Nenhum valor numérico encontrado. Confira o separador e a ordem das colunas do modelo.",
  errRead: "Não foi possível ler o arquivo. Use .csv ou .xlsx no formato do modelo.",
};

export type Dict = typeof pt;

const en: Dict = {
  langName: "English",
  title: "PHB Glycerol Simulator",
  subtitle: "Model of Pérez Rivero {etal} (2016) — eqs. 5, 7 and 11 to 14",
  language: "Language",
  toggleTheme: "Toggle light/dark theme",
  initialConditions: "Initial conditions",
  simulation: "Simulation",
  modelParams: "Model parameters (Table 1)",
  groupGrowth: "Growth",
  groupPhb: "PHB production",
  groupYields: "Yields",
  glycerol0: "Glycerol",
  sulphate0: "Ammonium sulphate",
  xR0: "Initial non-PHB biomass (xR0)",
  phb0: "Initial PHB (PHB0)",
  n0: "Initial nitrogen N0",
  tEnd: "Final time (chart 1)",
  tEval: "Evaluation time (chart 2)",
  tEvalHelp: "The article does not state the 'end of fermentation' time; 72 h is the default",
  restore: "Restore defaults",
  errPositive: "Enter a number greater than 0",
  errNonNeg: "Enter a number greater than or equal to 0",
  errTime: "Enter a value between 1 and 500 h",
  invalidNote: "Some fields are invalid; charts show the last valid result.",
  statNExhausted: "Nitrogen exhausted",
  statGlyExhausted: "Glycerol exhausted",
  statPhbFinal: "Final PHB",
  statBiomassFinal: "Final total biomass",
  statPhbContent: "PHB content",
  statPhbContentUnit: "% of total biomass",
  chart1Title: "Concentration profiles",
  chart2Title: "Effect of the initial ammonium sulphate (C:N ratio)",
  time: "Time (h)",
  concentration: "Concentration (g/L)",
  nitrogenAxis: "Nitrogen (g/L)",
  sweepX: "Initial ammonium sulphate (g/L)",
  sweepY: "Concentration at t = {tEval} h (g/L)",
  currentSulphate: "current",
  vGlycerol: "Glycerol",
  vPhb: "PHB",
  vXR: "Non-PHB biomass (xR)",
  vTotal: "Total biomass",
  vNitrogen: "Nitrogen",
  vSulphate: "Ammonium sulphate",
  pMuMax: "Maximum specific growth rate",
  pKN: "Half saturation constant for nitrogen",
  pKIN: "Nitrogen inhibition constant",
  pKG: "Half saturation constant for glycerol",
  pKIG: "Glycerol inhibition constant",
  pKx: "Carrying capacity",
  pBeta: "Non growth associated specific rate constant",
  pKP: "Half saturation constant for PHB",
  pKINP: "Inhibition constant for PHB production",
  pYxG: "Yield of non-PHB biomass based on glycerol",
  pYpG: "Yield of PHB based on glycerol",
  pYxN: "Yield of non-PHB biomass based on nitrogen",
  footerModel: "Model: ",
  footerDev: "Developed by Rafael Moreira for PEQ/COPPE/UFRJ",
  timeAt: "t = {t} h",
  expData: "Experimental data",
  template: "Template",
  importData: "Import CSV/XLSX",
  clearData: "Remove data",
  imported: "{n} points from {file}",
  skipped: "{k} row(s) ignored with no value in the 1st column",
  expHint: "Download the template, fill in one row per point and import it.",
  expNotesTitle: "Notes",
  expNote1: "The CSV may use \";\" or \",\" as separator, and a decimal comma is accepted.",
  expNote2: "Empty cells may be left blank.",
  errEmpty: "The file has no data rows below the header.",
  errColumns: "The file does not have the template columns.",
  errFormat: "No numeric values found. Check the separator and the column order of the template.",
  errRead: "The file could not be read. Use .csv or .xlsx in the template format.",
};

export const dictionaries: Record<Lang, Dict> = { pt, en };

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
  fmt: (v: number, digits?: number) => string;
  locale: string;
}

const I18nContext = createContext<I18nValue | null>(null);
const KEY = "phb-sim-lang";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("pt");
  useEffect(() => {
    const s = localStorage.getItem(KEY);
    if (s === "pt" || s === "en") setLangState(s);
  }, []);
  const value = useMemo<I18nValue>(() => {
    const locale = lang === "pt" ? "pt-BR" : "en-US";
    return {
      lang,
      locale,
      t: dictionaries[lang],
      setLang: (l) => {
        localStorage.setItem(KEY, l);
        setLangState(l);
      },
      fmt: (v, digits = 3) =>
        new Intl.NumberFormat(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v),
    };
  }, [lang]);
  useEffect(() => {
    document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
    document.title = dictionaries[lang].title;
  }, [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const v = useContext(I18nContext);
  if (!v) throw new Error("useI18n outside provider");
  return v;
}

export function fill(s: string, vars: Record<string, string>) {
  return s.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
}
