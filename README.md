# PHB Glycerol Simulator

**App:** https://morustree.github.io/phb-glycerol-simulator/

---

[English](#english) · [Português](#português)

---

## English

Web simulator of the final model of Pérez Rivero et al. (2016) for PHB production from glycerol by *Cupriavidus necator* DSM 545.

### The article

Poly-3-hydroxybutyrate (PHB) is a biodegradable polyester that the bacterium accumulates as a carbon reserve when growth is limited. In batch culture, nitrogen (ammonium sulphate) drives growth; once it is exhausted with glycerol in excess, the cells switch to PHB accumulation. The authors built a low-structured model that splits biomass into non-PHB biomass (x<sub>R</sub>) and PHB, with:

- growth on two substrates: Andrews kinetics for nitrogen and Haldane kinetics for glycerol;
- PHB production hindered by excess nitrogen;
- a common logistic term, because growth and PHB accumulation share the same system capacity (K<sub>x</sub>, maximum total biomass).

The parameters were fitted to one experiment and kept constant to predict other conditions, including the optimum C:N ratio.

### Equations (5, 7 and 11 to 14 of the article)

Concentrations in g/L, time in h.

```
μxR = μm · N/(kN + N) · 1/(1 + N/kIN) · Gly/(Gly·(1 + Gly/kIG) + kG)    (5)
μp  = β · Gly/(Gly + kP + N²/kINP)                                      (7)

dxR/dt  =  μxR · xR · (1 − (xR + PHB)/Kx)                               (11)
dPHB/dt =  μp  · xR · (1 − (xR + PHB)/Kx)                               (12)
dGly/dt = −(μxR/YxR/Gly + μp/YPHB/Gly) · xR · (1 − (xR + PHB)/Kx)       (13)
dN/dt   = −(μxR/YxR/N) · xR · (1 − (xR + PHB)/Kx)                       (14)
```

### Parameters (Table 1 of the article, *Updated Model Value*)

| Parameter | Description | Value |
|---|---|---|
| μm | Maximum specific growth rate | 0.35 h⁻¹ |
| kN | Half saturation constant for nitrogen | 0.01 g/L |
| kIN | Nitrogen inhibition constant | 0.27 g/L |
| kG | Half saturation constant for glycerol | 1.05 g/L |
| kIG | Glycerol inhibition constant | 86.31 g/L |
| Kx | Carrying capacity | 9.00 g/L |
| β | Non growth associated specific rate constant | 0.14 h⁻¹ |
| kP | Half saturation constant for PHB | 0.01 g/L |
| kINP | Inhibition constant for PHB production | 1×10⁻³ (g/L)² |
| YxR/Gly | Yield of non-PHB biomass based on glycerol | 0.35 g/g |
| YPHB/Gly | Yield of PHB based on glycerol | 0.29 g/g |
| YxR/N | Yield of non-PHB biomass based on nitrogen | 6.0 g/g |

### Other values

| Item | Value |
|---|---|
| Cultivation | Batch, 500 mL Erlenmeyer flasks with 50 mL medium, 30 °C, 220 rpm, 5% (v/v) inoculum |
| Carbon and nitrogen sources | Glycerol and ammonium sulphate (sole sources) |
| Parameter estimation | 20 g/L glycerol and 1 g/L ammonium sulphate (Fig. 4) |
| Validation | 30 g/L glycerol and 1 g/L ammonium sulphate (Fig. 5) |
| Effect of sulphate (C:N ratio) | 0 to 4 g/L ammonium sulphate with 30 g/L glycerol (Fig. 6) |
| Initial nitrogen | N₀ = sulphate × 28.01/132.14 (1 g/L sulphate → 0.212 g/L N) |
| App defaults | x<sub>R0</sub> = 0.080 g/L and PHB<sub>0</sub> = 0.076 g/L (read from t = 0 in Fig. 4); 120 h simulation; chart 2 evaluated at 72 h, since the article does not state the "end of fermentation" time |

Experimental data can be imported (CSV or XLSX, using the templates available in the app) and are plotted as points in the colour of each curve.

The numerical core ([`src/lib/model.ts`](src/lib/model.ts)) uses an adaptive Dormand-Prince 5(4) Runge-Kutta method. [`src/lib/model.test.ts`](src/lib/model.test.ts) checks it against an independent Scilab implementation; the difference is about 10⁻⁶ g/L.

---

## Português

Simulador web do modelo final de Pérez Rivero et al. (2016) para a produção de PHB a partir de glicerol por *Cupriavidus necator* DSM 545.

### O artigo

O poli(3-hidroxibutirato) (PHB) é um poliéster biodegradável que a bactéria acumula como reserva de carbono quando o crescimento é limitado. Na batelada, o nitrogênio (sulfato de amônio) controla o crescimento e, quando se esgota com glicerol em excesso, a célula passa a acumular PHB. Os autores construíram um modelo de baixa estrutura que separa a biomassa em resíduo celular (x<sub>R</sub>) e PHB, com:

- crescimento com dois substratos: Andrews para o nitrogênio e Haldane para o glicerol;
- produção de PHB freada pelo excesso de nitrogênio;
- um termo logístico comum, porque crescimento e acúmulo de PHB disputam a mesma capacidade do sistema (K<sub>x</sub>, biomassa total máxima).

Os parâmetros foram ajustados a um experimento e mantidos fixos para prever outras condições, inclusive a razão C:N ótima.

### Equações (5, 7 e 11 a 14 do artigo)

As equações são as mesmas da seção em inglês, com concentrações em g/L e tempo em h.

### Parâmetros (Tabela 1 do artigo, *Updated Model Value*)

| Parâmetro | Descrição | Valor |
|---|---|---|
| μm | Velocidade específica máxima de crescimento | 0,35 h⁻¹ |
| kN | Constante de saturação para o nitrogênio | 0,01 g/L |
| kIN | Constante de inibição pelo nitrogênio | 0,27 g/L |
| kG | Constante de saturação para o glicerol | 1,05 g/L |
| kIG | Constante de inibição pelo glicerol | 86,31 g/L |
| Kx | Capacidade de suporte | 9,00 g/L |
| β | Constante de produção de PHB não associada ao crescimento | 0,14 h⁻¹ |
| kP | Constante de saturação para a produção de PHB | 0,01 g/L |
| kINP | Constante de inibição da produção de PHB pelo nitrogênio | 1×10⁻³ (g/L)² |
| YxR/Gly | Rendimento de resíduo celular em glicerol | 0,35 g/g |
| YPHB/Gly | Rendimento de PHB em glicerol | 0,29 g/g |
| YxR/N | Rendimento de resíduo celular em nitrogênio | 6,0 g/g |

### Demais valores

| Item | Valor |
|---|---|
| Cultivo | Batelada em erlenmeyer de 500 mL com 50 mL de meio, 30 °C, 220 rpm, inóculo de 5% (v/v) |
| Fontes de carbono e nitrogênio | Glicerol e sulfato de amônio (únicas) |
| Estimação dos parâmetros | 20 g/L de glicerol e 1 g/L de sulfato de amônio (Fig. 4) |
| Validação | 30 g/L de glicerol e 1 g/L de sulfato de amônio (Fig. 5) |
| Efeito do sulfato (razão C:N) | 0 a 4 g/L de sulfato com 30 g/L de glicerol (Fig. 6) |
| Nitrogênio inicial | N₀ = sulfato × 28,01/132,14 (1 g/L de sulfato → 0,212 g/L de N) |
| Padrões do app | x<sub>R0</sub> = 0,080 g/L e PHB<sub>0</sub> = 0,076 g/L (lidos do ponto em t = 0 da Fig. 4); 120 h de simulação; gráfico 2 avaliado em 72 h, porque o artigo não informa o tempo de "final da fermentação" |

Dados experimentais podem ser importados (CSV ou XLSX, nos modelos disponíveis no app) e aparecem como pontos na cor de cada curva.

O núcleo numérico ([`src/lib/model.ts`](src/lib/model.ts)) usa Runge-Kutta Dormand-Prince 5(4) com passo adaptativo. [`src/lib/model.test.ts`](src/lib/model.test.ts) compara o resultado com uma implementação independente em Scilab; a diferença é da ordem de 10⁻⁶ g/L.

---

## Reference / Referência

PÉREZ RIVERO, C.; SUN, C.; THEODOROPOULOS, C.; WEBB, C. Building a predictive model for PHB production from glycerol. **Biochemical Engineering Journal**, v. 116, p. 113–121, 2016. DOI: [10.1016/j.bej.2016.04.016](https://doi.org/10.1016/j.bej.2016.04.016).

---
