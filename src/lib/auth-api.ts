import { APP_ID, apiPost } from "./api-client";
import { comSessaoUnica } from "./sessao-unica";

export { APP_ID };

/** Um login, uma pessoa: lança SessaoEmUso se o login está aberto em outro aparelho; com `assumirSessao`, entra aqui e o outro
 * aparelho é desconectado. */
export const loginClient = (data: {
  username: string;
  password: string;
  assumirSessao?: boolean;
}) =>
  comSessaoUnica(data.assumirSessao, async (sessao) => {
    const json = await apiPost<{ token?: string; message?: string }>("/api/v1/auth/login", {
      username: data.username,
      password: data.password,
      ...sessao,
    });
    if (!json.token) throw new Error("Resposta de login sem token");
    return { token: json.token };
  });

export interface PortalAuthPayload {
  portalToken?: string;
  userId?: number;
  appId?: number;
  ticket?: string;
  ssoTicket?: string;
}

export interface ExchangeTokenResponse {
  internalToken: string;
  user: {
    id: number;
    name: string;
    role: string;
    permissions: string[];
  };
}

/** POST /api/v1/auth/sso — autentica o ticket de uso único emitido pelo Portal J-One. */
export async function authenticateSsoTicket(
  ticket: string,
  appId: number = APP_ID,
): Promise<ExchangeTokenResponse> {
  return apiPost<ExchangeTokenResponse>("/api/v1/auth/sso", { ticket, appId });
}

/** POST /api/v1/auth/exchange-token — troca o token do Portal pelo JWT interno da API. */
export async function exchangePortalToken(
  payload: PortalAuthPayload,
): Promise<ExchangeTokenResponse> {
  const body = { appId: payload.appId ?? APP_ID, ...payload };
  return apiPost<ExchangeTokenResponse>("/api/v1/auth/exchange-token", body);
}
