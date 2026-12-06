import { createFileRoute } from "@tanstack/react-router";
import { I18nProvider } from "@/i18n";
import { Simulator } from "@/components/simulator/Simulator";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Simulador de PHB a partir de glicerol" },
      { name: "description", content: "Simulador do modelo final de Pérez Rivero et al. (2016) para PHB a partir de glicerol." },
      { property: "og:title", content: "Simulador de PHB a partir de glicerol" },
      { property: "og:description", content: "Modelo cinético de Pérez Rivero et al. (2016) — PHB por Cupriavidus necator." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <I18nProvider>
      <Simulator />
    </I18nProvider>
  );
}
