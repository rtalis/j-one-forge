import { createContext, useContext, type MutableRefObject, type ReactNode } from "react";

/**
 * O que a tela aberta mostra na faixa verde do topo (BarraSuperior).
 * As telas não usam isto direto: o <PageHeader> preenche sozinho.
 */
export type InfoTopo = {
  titulo: string;
  subtitulo?: string | undefined;
  /** A tela tem exportação: mostra o botão Exportar (⤓) na faixa verde. */
  temExportar: boolean;
  exportarDesabilitado: boolean;
};

/** Só os setters (referências estáveis): o <PageHeader> usa isto para não re-renderizar a cada mudança da faixa. */
export type SettersTopo = {
  setInfo: (i: InfoTopo | null) => void;
  /** Controles da tela aberta na faixa verde (ex.: Filtros), antes do Atualizar. */
  setAcoes: (a: ReactNode) => void;
  /** Função de exportação da tela aberta (ref para não re-renderizar a barra a cada render). */
  exportarRef: MutableRefObject<(() => void) | undefined>;
};

export type ContextoTopo = SettersTopo & {
  info: InfoTopo | null;
  acoes: ReactNode;
};

export const TopoContext = createContext<ContextoTopo | null>(null);
export const SettersTopoContext = createContext<SettersTopo | null>(null);

export function useTopo(): ContextoTopo {
  const ctx = useContext(TopoContext);
  if (!ctx) throw new Error("useTopo precisa estar dentro de <TopoProvider>.");
  return ctx;
}

export function useSettersTopo(): SettersTopo {
  const ctx = useContext(SettersTopoContext);
  if (!ctx) throw new Error("useSettersTopo precisa estar dentro de <TopoProvider>.");
  return ctx;
}
