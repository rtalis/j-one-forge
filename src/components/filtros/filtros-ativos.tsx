import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Um filtro avançado que está fora do padrão: vira uma chip "Rótulo: valor ×" ao lado das
 * opções da tela (padrão do j-compras). `limpar` é o pedaço do estado que devolve o filtro
 * ao padrão; a tela aplica `{ ...filtros, ...limpar }`.
 */
export type FiltroAtivo<T> = {
  chave: string;
  label: string;
  value: string;
  limpar: Partial<T>;
};

/**
 * Chips dos filtros avançados ativos, ou o link "Filtros avançados" quando não há nenhum.
 * Clicar numa chip abre o painel de filtros; o × tira só aquele filtro; com duas ou mais,
 * aparece "Limpar todos".
 */
export function FiltrosAtivos<T>({
  itens,
  onAbrir,
  onRemover,
  className,
}: {
  itens: FiltroAtivo<T>[];
  /** Abre o painel de filtros avançados (o botão da faixa verde). */
  onAbrir: () => void;
  onRemover: (limpar: Partial<T>) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-1.5", className)}>
      <span className="hidden h-4 w-px bg-border sm:block" aria-hidden />
      {itens.map((f) => (
        <span
          key={f.chave}
          className="inline-flex max-w-[220px] items-center gap-0.5 rounded-full border border-primary/30 bg-primary/10 py-px pl-2 pr-0.5 text-[10px] leading-4 text-foreground"
        >
          <button
            type="button"
            title="Alterar nos filtros avançados"
            onClick={onAbrir}
            className="min-w-0 cursor-pointer truncate"
          >
            <span className="text-muted-foreground">{f.label}:</span>{" "}
            <strong className="font-semibold">{f.value}</strong>
          </button>
          <button
            type="button"
            title="Remover filtro"
            aria-label={`Remover filtro ${f.label}`}
            onClick={() => onRemover(f.limpar)}
            className="shrink-0 cursor-pointer rounded-full p-0.5 text-muted-foreground hover:bg-primary/20 hover:text-foreground"
          >
            <X className="size-2.5" />
          </button>
        </span>
      ))}
      {itens.length === 0 && (
        <button
          type="button"
          onClick={onAbrir}
          className="cursor-pointer whitespace-nowrap text-[11px] font-semibold text-primary hover:underline"
        >
          Filtros avançados
        </button>
      )}
      {itens.length > 1 && (
        <button
          type="button"
          onClick={() => onRemover(Object.assign({}, ...itens.map((f) => f.limpar)))}
          className="cursor-pointer whitespace-nowrap text-[11px] text-muted-foreground hover:text-foreground hover:underline"
        >
          Limpar todos
        </button>
      )}
    </div>
  );
}
