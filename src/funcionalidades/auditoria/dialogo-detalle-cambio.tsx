// Detalle de un registro de la bitácora de cambios (docs/UI-UX.md §5.21): quién, cuándo, desde dónde y el antes/después
// campo por campo. Los campos que cambiaron se marcan con ícono y el texto "Cambió" (nada solo por color). La API ya
// guardó antes/después sin contraseñas, hashes ni tokens. Solo lectura.
import type { RefObject } from 'react'
import { PencilIcon } from 'lucide-react'
import { compararCambios } from './utilidades'
import type { RegistroAuditoria } from '@/api/auditoria'
import { Button } from '@/componentes/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/componentes/ui/dialog'
import { formatearEntero, formatearFechaHora } from '@/lib/formato'

type Props = {
  registro: RegistroAuditoria | undefined
  abierto: boolean
  alCambiarAbierto: (abierto: boolean) => void
  focoAlCerrar: RefObject<HTMLElement | null>
}

export function DialogoDetalleCambio({ registro, abierto, alCambiarAbierto, focoAlCerrar }: Props) {
  const campos = registro ? compararCambios(registro.antes, registro.despues) : []
  const cambiados = campos.filter((c) => c.cambio).length
  return (
    <Dialog open={abierto && !!registro} onOpenChange={alCambiarAbierto}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"
        onCloseAutoFocus={(evento) => {
          if (!focoAlCerrar.current) return
          evento.preventDefault()
          focoAlCerrar.current.focus()
        }}
      >
        {registro && (
          <>
            <DialogHeader>
              <DialogTitle>{registro.accion} · {registro.entidad}</DialogTitle>
              <DialogDescription>
                {formatearFechaHora(registro.creadoEn)} · {registro.usuario ?? 'Sistema'}
              </DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Registro afectado</dt>
              <dd className="font-mono text-xs break-all">{registro.entidadId ?? '—'}</dd>
              {registro.motivo && (<><dt className="text-muted-foreground">Motivo</dt><dd>{registro.motivo}</dd></>)}
              <dt className="text-muted-foreground">IP</dt>
              <dd className="font-mono text-xs">{registro.ip ?? '—'}</dd>
              <dt className="text-muted-foreground">Navegador</dt>
              <dd className="text-xs break-all">{registro.userAgent ?? '—'}</dd>
              <dt className="text-muted-foreground">Código de solicitud</dt>
              <dd className="font-mono text-xs break-all">{registro.requestId ?? '—'}</dd>
            </dl>
            {campos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Este registro no guardó el estado anterior ni el nuevo.</p>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-sm">
                  <caption className="px-3 py-2 text-left text-xs text-muted-foreground">
                    Antes y después: {formatearEntero(cambiados)} de {formatearEntero(campos.length)} campos cambiaron
                  </caption>
                  <thead className="bg-muted text-left">
                    <tr>
                      <th scope="col" className="px-3 py-2">Campo</th>
                      <th scope="col" className="px-3 py-2">Antes</th>
                      <th scope="col" className="px-3 py-2">Después</th>
                      <th scope="col" className="px-3 py-2"><span className="sr-only">¿Cambió?</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {campos.map((c) => (
                      <tr key={c.campo} className={c.cambio ? 'border-t bg-warning/10 align-top' : 'border-t align-top'}>
                        <th scope="row" className="px-3 py-2 text-left font-mono text-xs font-normal">{c.campo}</th>
                        <td className="px-3 py-2 font-mono text-xs break-all">{c.antes}</td>
                        <td className="px-3 py-2 font-mono text-xs break-all">{c.despues}</td>
                        <td className="px-3 py-2 text-xs whitespace-nowrap">
                          {c.cambio && (
                            <span className="inline-flex items-center gap-1 font-medium">
                              <PencilIcon aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
                              Cambió
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => alCambiarAbierto(false)}>Cerrar</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
