import { useMemo, useRef, useState, type MutableRefObject } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Filter, Search, TriangleAlert } from "lucide-react";
import { APP_CONFIG } from "@/app.config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { BotaoBarra } from "@/components/barra-superior";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { TableSkeletonRows } from "@/components/loading-skeletons";
import { FiltroColuna, FiltroExcel } from "@/components/filtros/filtro-excel";
import { opcoesDe, passa, type Opcao, type Selecao } from "@/components/filtros/filtros";
import { FiltrosAtivos, type FiltroAtivo } from "@/components/filtros/filtros-ativos";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { downloadCsv, formatNumberBr } from "@/utils/export-csv";

export const Route = createFileRoute("/exemplo-tabela")({
  head: () => ({ meta: [{ title: `Exemplo de Tabela | ${APP_CONFIG.name}` }] }),
  component: ExemploTabelaPage,
});

type Item = {
  id: number;
  descricao: string;
  categoria: string;
  loja: string;
  mes: number;
  status: "Ativo" | "Inativo";
  valor: number;
};

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const LOJAS = ["Centro", "Shopping Norte", "Shopping Sul", "Aeroporto"];

// Mock — troque por: const { token } = useAuth(); apiGet<Item[]>("/api/v1/...", token!)
async function fetchItens(falhar: boolean): Promise<Item[]> {
  await new Promise((r) => setTimeout(r, 1200)); // simula a latência da API
  // "Simular erro": o mesmo erro que o apiGet lança quando a API responde 500.
  if (falhar)
    throw new ApiError("Erro interno no servidor (500). Tente novamente mais tarde.", 500);
  return Array.from({ length: 60 }, (_, i) => ({
    id: i + 1,
    descricao: `Item de exemplo ${i + 1}`,
    categoria: ["Alpha", "Beta", "Gamma"][i % 3]!,
    loja: LOJAS[(i * 7) % LOJAS.length]!,
    mes: (i % 12) + 1,
    status: i % 5 === 0 ? "Inativo" : "Ativo",
    valor: ((i * 37) % 50) * 1234.56 + 99.9,
  }));
}

// ---------------------------------------------------------------------------
// Colunas: título, como mostrar, valor para ordenar e (opcional) filtro no cabeçalho.
// ---------------------------------------------------------------------------
type Coluna = {
  titulo: string;
  celula: (r: Item) => React.ReactNode;
  valor: (r: Item) => string | number;
  /** Mostra o filtro do Excel no cabeçalho (bom para colunas de texto). */
  filtro?: boolean;
};

const COLUNAS: Coluna[] = [
  { titulo: "ID", celula: (r) => r.id, valor: (r) => r.id },
  { titulo: "Descrição", celula: (r) => r.descricao, valor: (r) => r.descricao, filtro: true },
  { titulo: "Categoria", celula: (r) => r.categoria, valor: (r) => r.categoria, filtro: true },
  { titulo: "Loja", celula: (r) => r.loja, valor: (r) => r.loja, filtro: true },
  { titulo: "Mês", celula: (r) => MESES[r.mes - 1], valor: (r) => r.mes },
  { titulo: "Status", celula: (r) => r.status, valor: (r) => r.status, filtro: true },
  {
    titulo: "Valor (R$)",
    celula: (r) => formatNumberBr(r.valor),
    valor: (r) => r.valor,
  },
];

/** Filtros avançados (painel do botão "Filtros avançados" da faixa verde). Vazio = todos. */
type Filtros = { mes: Selecao; loja: Selecao; categoria: Selecao; status: Selecao };
const FILTROS_VAZIOS: Filtros = { mes: [], loja: [], categoria: [], status: [] };

const OPCOES_MES: Opcao[] = MESES.map((m, i) => ({ valor: i + 1, rotulo: m }));

/** Resumo de uma seleção para a chip: o item, ou "3 selecionadas". */
const resumo = (sel: Selecao, opcoes: Opcao[], plural: string) =>
  sel.length === 1
    ? (opcoes.find((o) => o.valor === sel[0])?.rotulo ?? String(sel[0]))
    : `${sel.length} ${plural}`;

/** Um item por filtro fora do padrão: vira chip "Rótulo: valor ×" na tela. */
function filtrosAtivos(f: Filtros): FiltroAtivo<Filtros>[] {
  const itens: FiltroAtivo<Filtros>[] = [];
  const lista = (sel: Selecao) => sel.map((v) => ({ valor: v, rotulo: String(v) }));
  if (f.mes.length)
    itens.push({
      chave: "mes",
      label: "Mês",
      value: resumo(f.mes, OPCOES_MES, "meses"),
      limpar: { mes: [] },
    });
  if (f.loja.length)
    itens.push({
      chave: "loja",
      label: "Loja",
      value: resumo(f.loja, lista(f.loja), "lojas"),
      limpar: { loja: [] },
    });
  if (f.categoria.length)
    itens.push({
      chave: "categoria",
      label: "Categoria",
      value: resumo(f.categoria, lista(f.categoria), "categorias"),
      limpar: { categoria: [] },
    });
  if (f.status.length)
    itens.push({
      chave: "status",
      label: "Status",
      value: resumo(f.status, lista(f.status), "status"),
      limpar: { status: [] },
    });
  return itens;
}

/**
 * Botão "Filtros avançados" da faixa verde (via PageHeader.barActions) e o painel dele.
 * `abrirRef` deixa as chips e o link da tela abrirem o mesmo painel.
 */
function FiltrosAvancados({
  dados,
  filtros,
  onChange,
  abrirRef,
}: {
  dados: Item[];
  filtros: Filtros;
  onChange: (f: Filtros) => void;
  abrirRef: MutableRefObject<(() => void) | undefined>;
}) {
  const [aberto, setAberto] = useState(false);
  abrirRef.current = () => setAberto(true);
  const set = (k: keyof Filtros) => (v: Selecao) => onChange({ ...filtros, [k]: v });
  const ativos = filtrosAtivos(filtros).length;
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <BotaoBarra
          title="Filtros avançados"
          rotulo="Filtros"
          ativo={aberto}
          indicador={ativos > 0}
        >
          <Filter />
        </BotaoBarra>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[400px] max-w-[95vw] rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Filtros avançados</h2>
          {ativos > 0 && (
            <button
              type="button"
              onClick={() => onChange(FILTROS_VAZIOS)}
              className="cursor-pointer text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              Limpar todos
            </button>
          )}
        </div>
        {/* Opções vêm dos próprios dados. */}
        <div className="grid grid-cols-2 gap-3 [&_button]:w-full">
          <FiltroExcel
            rotulo="Mês"
            opcoes={OPCOES_MES}
            selecionados={filtros.mes}
            onAplicar={set("mes")}
          />
          <FiltroExcel
            rotulo="Loja"
            todos="Todas"
            opcoes={opcoesDe(dados, (r) => r.loja)}
            selecionados={filtros.loja}
            onAplicar={set("loja")}
          />
          <FiltroExcel
            rotulo="Categoria"
            todos="Todas"
            opcoes={opcoesDe(dados, (r) => r.categoria)}
            selecionados={filtros.categoria}
            onAplicar={set("categoria")}
          />
          <FiltroExcel
            rotulo="Status"
            opcoes={opcoesDe(dados, (r) => r.status)}
            selecionados={filtros.status}
            onAplicar={set("status")}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}

type Ordem = { i: number; d: 1 | -1 } | null;

function ExemploTabelaPage() {
  const [q, setQ] = useState("");
  const [falhar, setFalhar] = useState(false);
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VAZIOS);
  // Filtros do cabeçalho: índice da coluna → valores aceitos.
  const [filtrosCol, setFiltrosCol] = useState<Record<number, Selecao>>({});
  const [ordem, setOrdem] = useState<Ordem>(null);
  const abrirFiltros = useRef<(() => void) | undefined>(undefined);

  // Se falhar, o toast de erro (com "Copiar") aparece sozinho com esta mensagem.
  const query = useQuery({
    queryKey: ["exemplo-itens", falhar],
    queryFn: () => fetchItens(falhar),
    ...(falhar && { retry: false }), // no exemplo, mostra o erro sem esperar as novas tentativas
    meta: { erro: "Falha ao carregar os itens." },
  });
  const dados = useMemo(() => query.data ?? [], [query.data]);

  // 1) Filtros avançados + busca.
  const daBarra = useMemo(() => {
    const busca = q.trim().toLowerCase();
    return dados.filter(
      (r) =>
        passa(filtros.mes, r.mes) &&
        passa(filtros.loja, r.loja) &&
        passa(filtros.categoria, r.categoria) &&
        passa(filtros.status, r.status) &&
        (!busca || r.descricao.toLowerCase().includes(busca)),
    );
  }, [dados, filtros, q]);

  // 2) Filtros do cabeçalho, sobre o resultado dos filtros avançados.
  const filtradas = useMemo(() => {
    const ativos = Object.entries(filtrosCol).filter(([, v]) => v.length);
    if (!ativos.length) return daBarra;
    return daBarra.filter((r) =>
      ativos.every(([i, sel]) => passa(sel, COLUNAS[Number(i)]!.valor(r))),
    );
  }, [daBarra, filtrosCol]);

  // 3) Ordenação por clique no título (alterna ▼ / ▲).
  const rows = useMemo(() => {
    if (!ordem) return filtradas;
    const v = COLUNAS[ordem.i]!.valor;
    return filtradas.slice().sort((a, b) => {
      const x = v(a);
      const y = v(b);
      const c =
        typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), "pt-BR", { numeric: true });
      return c * ordem.d;
    });
  }, [filtradas, ordem]);

  const ativos = useMemo(() => filtrosAtivos(filtros), [filtros]);
  const total = rows.reduce((s, r) => s + r.valor, 0);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      {/* Título, subtítulo e Exportar (⤓) vão para a faixa verde; o Atualizar (↻) de lá
          já recarrega esta consulta. Aqui ficam só as ações próprias da tela. */}
      <PageHeader
        title="Exemplo de Tabela"
        subtitle="Filtros no padrão do Excel, ordenação, busca e exportação CSV"
        barActions={
          <FiltrosAvancados
            dados={dados}
            filtros={filtros}
            onChange={setFiltros}
            abrirRef={abrirFiltros}
          />
        }
        exportDisabled={rows.length === 0}
        onExport={() =>
          // Só as linhas filtradas, na ordem da tela.
          downloadCsv(
            ["ID", "Descrição", "Categoria", "Loja", "Mês", "Status", "Valor"],
            rows.map((r) => [
              r.id,
              r.descricao,
              r.categoria,
              r.loja,
              MESES[r.mes - 1]!,
              r.status,
              formatNumberBr(r.valor),
            ]),
            "exemplo",
          )
        }
        actions={
          <Button
            variant={falhar ? "destructive" : "outline"}
            size="sm"
            className="h-8 gap-1.5 text-xs cursor-pointer"
            onClick={() => setFalhar((v) => !v)}
            title="Liga/desliga uma falha simulada da API (toast de erro + estado de erro)"
          >
            <TriangleAlert className="h-3.5 w-3.5" />
            {falhar ? "Voltar ao normal" : "Simular erro"}
          </Button>
        }
      />
      <main className="flex min-h-0 flex-1 flex-col gap-3 px-6 py-4">
        {/* Busca e, na mesma linha, as chips dos filtros avançados ativos (ou o link que abre o painel). */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64 max-w-full">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar descrição..."
              className="h-8 rounded-lg bg-card pl-8 text-xs"
            />
          </div>
          <FiltrosAtivos
            itens={ativos}
            onAbrir={() => abrirFiltros.current?.()}
            onRemover={(limpar) => setFiltros((f) => ({ ...f, ...limpar }))}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-border/70 bg-card">
          <table className="w-full border-separate border-spacing-0 text-xs">
            <thead>
              <tr>
                {COLUNAS.map((c, i) => (
                  <th
                    key={c.titulo}
                    onClick={() =>
                      setOrdem((o) => (o?.i === i ? { i, d: o.d === 1 ? -1 : 1 } : { i, d: -1 }))
                    }
                    aria-sort={ordem?.i === i ? (ordem.d > 0 ? "ascending" : "descending") : "none"}
                    className={cn(
                      "sticky top-0 z-10 cursor-pointer select-none whitespace-nowrap border-b border-primary/20 bg-primary px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-primary-foreground hover:bg-primary/90",
                      "text-center",
                    )}
                  >
                    <span className="inline-flex items-center justify-center gap-1.5">
                      <span>
                        {c.titulo}
                        {ordem?.i === i && (
                          <span className="ml-1 opacity-70">{ordem.d > 0 ? "▲" : "▼"}</span>
                        )}
                      </span>
                      {c.filtro && (
                        <FiltroColuna
                          // Opções a partir do que os filtros avançados já deixaram passar.
                          opcoes={() => opcoesDe(daBarra, c.valor)}
                          selecionados={filtrosCol[i] ?? []}
                          onAplicar={(v) => setFiltrosCol((f) => ({ ...f, [i]: v }))}
                        />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Primeira carga: linhas em shimmer. Recarregar mantém os dados na tela. */}
              {query.isLoading && <TableSkeletonRows columns={COLUNAS.length} rows={12} centered />}
              {rows.map((r) => (
                <tr key={r.id} className="transition-colors even:bg-muted/40 hover:bg-muted">
                  {COLUNAS.map((c) => (
                    <td
                      key={c.titulo}
                      className={cn(
                        "whitespace-nowrap border-b px-3 py-2 text-center tabular-nums",
                        c.titulo === "ID" && "font-mono text-muted-foreground",
                      )}
                    >
                      {c.celula(r)}
                    </td>
                  ))}
                </tr>
              ))}
              {!query.isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={COLUNAS.length} className="py-10 text-center text-muted-foreground">
                    {query.isError
                      ? "Não foi possível carregar os dados."
                      : "Nenhum resultado para estes filtros."}
                  </td>
                </tr>
              )}
              {rows.length > 0 && (
                <tr className="bg-primary font-bold text-primary-foreground">
                  <td colSpan={COLUNAS.length - 1} className="px-3 py-2 text-center">
                    Total · {rows.length.toLocaleString("pt-BR")} de{" "}
                    {dados.length.toLocaleString("pt-BR")} itens
                  </td>
                  <td className="px-3 py-2 text-center tabular-nums">{formatNumberBr(total)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
