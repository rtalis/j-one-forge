import { useMemo, useRef, useState, type ReactNode } from "react";
import { SettersTopoContext, TopoContext, type InfoTopo } from "@/lib/topo";

/** Liga o <PageHeader> de cada tela à faixa verde do topo (BarraSuperior). */
export function TopoProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<InfoTopo | null>(null);
  const [acoes, setAcoes] = useState<ReactNode>(null);
  const exportarRef = useRef<(() => void) | undefined>(undefined);
  const setters = useMemo(() => ({ setInfo, setAcoes, exportarRef }), []);
  const valor = useMemo(() => ({ ...setters, info, acoes }), [setters, info, acoes]);
  return (
    <SettersTopoContext.Provider value={setters}>
      <TopoContext.Provider value={valor}>{children}</TopoContext.Provider>
    </SettersTopoContext.Provider>
  );
}
