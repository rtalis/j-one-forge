import { Loader2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/** "2026-12-21T10:15:00" (Brasília) → "21/12 às 10:15". */
function horaCurta(iso: string | null | undefined): string | null {
  const m = iso?.match(/^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  return m ? `${m[2]}/${m[1]} às ${m[3]}:${m[4]}` : null;
}

/**
 * Popup do login aberto em outro aparelho (sessao-unica-assumir.md), igual ao do Portal J-One: "Continuar" entra aqui e
 * desconecta o outro aparelho; "Cancelar" fecha sem entrar.
 */
export function SessaoEmUsoDialog({
  emUso,
  loading,
  onContinuar,
  onCancelar,
}: {
  /** null = fechado. */
  emUso: { ultimoUso: string | null } | null;
  loading: boolean;
  onContinuar: () => void;
  onCancelar: () => void;
}) {
  const quando = horaCurta(emUso?.ultimoUso);
  return (
    <AlertDialog open={!!emUso} onOpenChange={(aberto) => !aberto && !loading && onCancelar()}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Continuar neste dispositivo?</AlertDialogTitle>
          <AlertDialogDescription>
            Este login está conectado em outro dispositivo{quando ? ` (último uso: ${quando})` : ""}
            . Se continuar, a sessão no outro dispositivo será encerrada.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
          <Button autoFocus disabled={loading} onClick={onContinuar}>
            {loading && <Loader2 className="animate-spin" />}
            Continuar
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
