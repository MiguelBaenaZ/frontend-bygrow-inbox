import { BellIcon, BellOffIcon, Loader2Icon } from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getErrorMessage } from '@/lib/errors'

import { describePushError } from './push-utils'
import { usePush, type PushState } from './use-push'

const MESSAGES: Record<Exclude<PushState, 'loading' | 'on' | 'off'>, string> = {
  unsupported:
    'Este navegador no permite recibir avisos. Prueba con Chrome, Edge, Firefox o Safari actualizado.',
  'needs-install':
    'En iPhone y iPad los avisos solo funcionan con el panel instalado: abre el menú Compartir de Safari, elige «Añadir a pantalla de inicio» y abre ByGrow desde allí.',
  'server-off': 'Los avisos todavía no están configurados en el servidor.',
  blocked:
    'El navegador tiene bloqueados los avisos de este sitio. Permítelos en los ajustes del sitio (el candado junto a la dirección) y recarga.',
}

/** Activar o apagar los avisos del equipo en este dispositivo. */
export function PushSettings() {
  const { state, busy, enable, disable, sendTest } = usePush()

  async function run(action: () => Promise<unknown>, failure: string) {
    try {
      await action()
    } catch (error) {
      console.error('[avisos]', error)
      toast.error(describePushError(error, getErrorMessage(error, failure)))
    }
  }

  async function handleTest() {
    await run(async () => {
      const sent = await sendTest()
      if (sent > 0) toast.success('Aviso de prueba enviado')
      else toast.error('No llegó el aviso de prueba. Apaga y vuelve a activar los avisos.')
    }, 'No se pudo enviar la prueba.')
  }

  if (state === 'loading') {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-raised p-4 text-body text-muted-foreground">
        <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
        Revisando los avisos de este dispositivo…
      </div>
    )
  }

  if (state !== 'on' && state !== 'off') {
    return (
      <div className="flex items-start gap-3 rounded-xl bg-raised p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground">
          <BellOffIcon className="size-4" aria-hidden="true" />
        </span>
        <p className="text-body leading-5 text-muted-foreground">{MESSAGES[state]}</p>
      </div>
    )
  }

  const on = state === 'on'
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-raised p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-secondary text-primary">
          <BellIcon className="size-4" aria-hidden="true" />
        </span>
        <div>
          <div className="flex items-center gap-2">
            <p className="text-body font-medium text-foreground">Avisos en este dispositivo</p>
            <Badge variant="neutral">{on ? 'Activos' : 'Apagados'}</Badge>
          </div>
          <p className="mt-1 max-w-[440px] text-body leading-5 text-muted-foreground">
            Te avisamos cuando un cliente pide una persona, espera respuesta o llega por primera
            vez, y cuando el sistema tiene un problema urgente. Los avisos no incluyen datos del
            cliente.
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        {on ? (
          <>
            <Button
              variant="outline"
              size="sm"
              className="bg-sheet"
              disabled={busy}
              onClick={() => void handleTest()}
            >
              Probar
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="bg-sheet"
              disabled={busy}
              onClick={() => void run(disable, 'No se pudieron apagar los avisos.')}
            >
              Apagar
            </Button>
          </>
        ) : (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => void run(enable, 'No se pudieron activar los avisos.')}
          >
            {busy ? <Loader2Icon className="size-3.5 animate-spin" aria-hidden="true" /> : null}
            Activar avisos
          </Button>
        )}
      </div>
    </div>
  )
}
