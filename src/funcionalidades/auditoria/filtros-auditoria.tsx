// Filtros de Auditoría (react-hook-form + zod, mensajes en español). Se aplican con «Filtrar» (o Enter) y quedan en la
// URL, que es la que consulta la API; «Limpiar» los quita. "Hasta" no puede ser anterior a "desde" (la API respondería
// 400 VALIDACION): se avisa junto al campo antes de enviar.
import { useId } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FilterIcon, XIcon } from 'lucide-react'
import { ACCIONES_SUGERIDAS, ENTIDADES_SUGERIDAS, TEXTO_EVENTO, type Pestana } from './utilidades'
import { useUsuarios } from '@/api/usuarios'
import { Campo } from '@/componentes/comunes/campo'
import { CampoFecha } from '@/componentes/comunes/campo-fecha'
import { CampoSelect } from '@/componentes/comunes/campo-select'
import { Button } from '@/componentes/ui/button'
import { Input } from '@/componentes/ui/input'

const esquemaFiltros = z.object({
  desde: z.string(),
  hasta: z.string(),
  usuarioId: z.string(),
  entidad: z.string().trim().max(60, 'Máximo 60 caracteres.'),
  accion: z.string().trim().max(40, 'Máximo 40 caracteres.'),
  tipo: z.string(),
  email: z.string().trim().max(254, 'Máximo 254 caracteres.'),
}).refine((f) => !f.desde || !f.hasta || f.desde <= f.hasta, {
  path: ['hasta'],
  message: '«Hasta» no puede ser anterior a «Desde».',
})

export type ValoresFiltros = z.infer<typeof esquemaFiltros>

const VACIOS: ValoresFiltros = { desde: '', hasta: '', usuarioId: '', entidad: '', accion: '', tipo: '', email: '' }

type Props = {
  pestana: Pestana
  valores: Record<string, string>
  alFiltrar: (valores: ValoresFiltros) => void
}

export function FiltrosAuditoria({ pestana, valores, alFiltrar }: Props) {
  const id = useId()
  // Supuesto: el módulo tiene pocos usuarios (hoy menos de 10). Con más de 100, el select mostraría solo los primeros
  // 100: habría que pedir todas las páginas o cambiar el select por una búsqueda.
  const usuarios = useUsuarios(1, 100)
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ValoresFiltros>({
    resolver: zodResolver(esquemaFiltros),
    defaultValues: { ...VACIOS, ...valores },
  })
  const opcionesUsuario = (usuarios.data?.datos ?? []).map((u) => ({ valor: u.id, texto: `${u.nombre} (${u.email})` }))

  return (
    <form noValidate aria-label={pestana === 'cambios' ? 'Filtros de cambios' : 'Filtros de accesos'}
      onSubmit={(e) => void handleSubmit(alFiltrar)(e)}
      className="grid items-start gap-3 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <Campo id={`${id}-desde`} etiqueta="Desde">{(a) => <CampoFecha {...a} {...register('desde')} />}</Campo>
      <Campo id={`${id}-hasta`} etiqueta="Hasta" error={errors.hasta?.message}>{(a) => <CampoFecha {...a} {...register('hasta')} />}</Campo>
      <Campo id={`${id}-usuario`} etiqueta="Usuario">
        {(a) => <CampoSelect {...a} vacio="Todos" opciones={opcionesUsuario} {...register('usuarioId')} />}
      </Campo>
      {pestana === 'cambios' ? (
        <>
          <Campo id={`${id}-entidad`} etiqueta="Entidad" error={errors.entidad?.message} ayuda="Nombre exacto, p. ej. Comprobante.">
            {(a) => <Input {...a} list={`${id}-entidades`} autoComplete="off" {...register('entidad')} />}
          </Campo>
          <datalist id={`${id}-entidades`}>{ENTIDADES_SUGERIDAS.map((e) => <option key={e} value={e} />)}</datalist>
          <Campo id={`${id}-accion`} etiqueta="Acción" error={errors.accion?.message} ayuda="Exacta, p. ej. ANULAR.">
            {(a) => <Input {...a} list={`${id}-acciones`} autoComplete="off" className="uppercase" {...register('accion', { setValueAs: (v: string) => v.toUpperCase() })} />}
          </Campo>
          <datalist id={`${id}-acciones`}>{ACCIONES_SUGERIDAS.map((e) => <option key={e} value={e} />)}</datalist>
        </>
      ) : (
        <>
          <Campo id={`${id}-tipo`} etiqueta="Tipo de evento">
            {(a) => (
              <CampoSelect {...a} vacio="Todos" {...register('tipo')}
                opciones={Object.entries(TEXTO_EVENTO).map(([valor, texto]) => ({ valor, texto }))} />
            )}
          </Campo>
          <Campo id={`${id}-email`} etiqueta="Correo" error={errors.email?.message} ayuda="Exacto, también los intentos fallidos.">
            {(a) => <Input {...a} type="email" autoComplete="off" {...register('email')} />}
          </Campo>
        </>
      )}
      <div className="flex flex-wrap items-end gap-2 self-end sm:col-span-2 lg:col-span-3 xl:col-span-1">
        <Button type="submit"><FilterIcon aria-hidden="true" />Filtrar</Button>
        <Button type="button" variant="ghost" onClick={() => { reset(VACIOS); alFiltrar(VACIOS) }}>
          <XIcon aria-hidden="true" />Limpiar
        </Button>
      </div>
    </form>
  )
}
