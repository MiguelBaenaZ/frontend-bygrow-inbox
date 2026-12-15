import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'

import { LiveConnectedContext } from '@/features/live/live-updates-context'
import { API_BASE } from '@/lib/api'
import { queryKeys } from '@/lib/query-keys'

/** Sin latido ni versión en este tiempo se da el canal por perdido (p. ej. un proxy que retiene el flujo). */
const SILENCE_MS = 60_000
const RETRY_MS = 60_000
const CLOSED = 2

/**
 * Escucha `/api/events`: el servidor avisa de cada cambio con una versión, sin datos. Solo si la
 * versión es distinta de la última vista se vuelve a pedir la lista y el chat abierto.
 * Mientras esté conectado no hay sondeo, así la base de datos puede dormir.
 */
export function LiveUpdatesProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (typeof EventSource === 'undefined') return

    let source: EventSource | null = null
    let silence: ReturnType<typeof setTimeout> | undefined
    let retry: ReturnType<typeof setTimeout> | undefined
    let lastVersion: string | null = null
    /** Tras un silencio, un proxy puede entregar la primera versión y retener el resto: solo un latido prueba que fluye. */
    let degraded = false

    function stop() {
      clearTimeout(silence)
      clearTimeout(retry)
      source?.close()
      source = null
      setConnected(false)
    }

    function armSilence() {
      clearTimeout(silence)
      silence = setTimeout(() => {
        degraded = true
        stop()
        connect()
      }, SILENCE_MS)
    }

    function connect() {
      if (source || document.visibilityState !== 'visible') return
      const current = new EventSource(`${API_BASE}/api/events`, { withCredentials: true })
      source = current
      armSilence()

      current.addEventListener('version', (event) => {
        if (!degraded) setConnected(true)
        armSilence()
        const version = (event as MessageEvent<string>).data
        if (version === lastVersion) return
        lastVersion = version
        void queryClient.invalidateQueries({ queryKey: queryKeys.chats })
        void queryClient.invalidateQueries({ queryKey: ['chat'] })
      })
      current.addEventListener('ping', () => {
        degraded = false
        setConnected(true)
        armSilence()
      })
      current.onerror = () => {
        setConnected(false)
        // El navegador reintenta solo salvo que se rinda (p. ej. 401): entonces esperar antes de volver.
        if (current.readyState === CLOSED) {
          stop()
          retry = setTimeout(connect, RETRY_MS)
        }
      }
    }

    function onVisibility() {
      if (document.visibilityState === 'visible') connect()
      else stop()
    }

    document.addEventListener('visibilitychange', onVisibility)
    connect()
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      stop()
    }
  }, [queryClient])

  return <LiveConnectedContext.Provider value={connected}>{children}</LiveConnectedContext.Provider>
}
