// Um login, uma pessoa (contrato sessao-unica-assumir.md): o login leva o id deste navegador; se o login já está aberto em outro
// aparelho, a API responde 409 SESSAO_EM_USO e a tela pergunta se a pessoa quer continuar aqui (o outro aparelho é desconectado).

/** Chave comum ao Portal e às ferramentas do mesmo endereço: assim a API reconhece que é o mesmo computador. */
const CHAVE_DISPOSITIVO = "jone_dispositivo";

/** Motivo da última saída forçada, lido (e apagado) pela tela de login. */
export const MOTIVO_SAIDA = "jone_motivo_saida";

function novoId(): string {
  // randomUUID só existe em https/localhost; getRandomValues existe sempre.
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** undefined quando o navegador não deixa guardar: um id novo a cada carga faria o próprio usuário ser barrado. */
export function dispositivoId(): string | undefined {
  try {
    let id = localStorage.getItem(CHAVE_DISPOSITIVO);
    if (!id) {
      id = novoId();
      localStorage.setItem(CHAVE_DISPOSITIVO, id);
    }
    return id;
  } catch {
    return undefined;
  }
}

/** O login (com a senha certa) está aberto em outro aparelho. */
export class SessaoEmUso extends Error {
  /** Último uso da outra sessão (horário de Brasília, AAAA-MM-DDTHH:MM:SS) ou null. */
  ultimoUso: string | null;
  constructor(ultimoUso: string | null) {
    super("Este login já está em uso em outro aparelho.");
    this.name = "SessaoEmUso";
    this.ultimoUso = ultimoUso;
  }
}

/** Resposta do login: lança SessaoEmUso quando é 409 SESSAO_EM_USO. */
export async function lancarSeSessaoEmUso(r: Response): Promise<void> {
  if (r.status !== 409) return;
  const b = (await r
    .clone()
    .json()
    .catch(() => null)) as { codigo?: unknown; ultimoUso?: unknown } | null;
  if (b?.codigo === "SESSAO_EM_USO") {
    throw new SessaoEmUso(typeof b.ultimoUso === "string" ? b.ultimoUso : null);
  }
}

/** 401 de uma chamada comum: se a sessão foi tomada por outro aparelho, guarda o motivo para a tela de login explicar a saída. */
export async function guardarMotivoSaida(r: Response): Promise<void> {
  const b = (await r
    .clone()
    .json()
    .catch(() => null)) as { codigo?: unknown; message?: unknown } | null;
  const msg = typeof b?.message === "string" ? b.message : "";
  if (b?.codigo === "TOKEN_REVOGADO" && /outro dispositivo/i.test(msg)) {
    try {
      sessionStorage.setItem(MOTIVO_SAIDA, "outro-aparelho");
    } catch {
      /* sem armazenamento: só não mostra o aviso */
    }
  }
}

/** Lê e apaga o motivo: true = esta pessoa saiu porque o login entrou em outro aparelho. */
export function saiuPorOutroAparelho(): boolean {
  try {
    const v = sessionStorage.getItem(MOTIVO_SAIDA) === "outro-aparelho";
    sessionStorage.removeItem(MOTIVO_SAIDA);
    return v;
  } catch {
    return false;
  }
}

/**
 * Faz o login com os campos da sessão única (`dispositivoId` e, quando a pessoa confirmou, `assumirSessao`). Servidor que ainda não
 * conhece `assumirSessao` responde 409 de novo: entra como antes desta regra, sem o dispositivo.
 */
export async function comSessaoUnica<T>(
  assumirSessao: boolean | undefined,
  login: (campos: Record<string, unknown>) => Promise<T>,
): Promise<T> {
  const id = dispositivoId();
  try {
    return await login({
      ...(id ? { dispositivoId: id } : {}),
      ...(assumirSessao ? { assumirSessao: true } : {}),
    });
  } catch (err) {
    if (err instanceof SessaoEmUso && assumirSessao) return login({});
    throw err;
  }
}
