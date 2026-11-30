// Marca del entorno de demostración (D-35): visible en la barra superior y en el login cuando /salud dice demo: true.
// Accesible: es texto (no solo color) y el ícono es decorativo. El texto queda en text-foreground para el contraste AA.
import { FlaskConicalIcon } from 'lucide-react'
import { cn } from 'cn'
import { useEsDemo } from '@/api/salud'

export const TEXTO_ETIQUETA_DEMO = 'DEMOSTRACIÓN · datos ficticios'

export function EtiquetaDemo({ className }: { className?: string }) {
  const esDemo = useEsDemo()
  if (!esDemo) return null
  return (
    <span
      role="status"
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-warning bg-warning/10 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-foreground',
        className,
      )}
    >
      <FlaskConicalIcon aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
      {TEXTO_ETIQUETA_DEMO}
    </span>
  )
}
