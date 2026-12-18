import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

/** Al tocar un aviso con el panel ya abierto, el service worker pide abrir ese chat sin recargar. */
export function PushNavigation() {
  const navigate = useNavigate()

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    function onMessage(event: MessageEvent) {
      const data = event.data as { type?: unknown; url?: unknown } | null
      if (data?.type !== 'bygrow:navigate' || typeof data.url !== 'string') return
      try {
        const url = new URL(data.url, window.location.origin)
        if (url.origin === window.location.origin) navigate(`${url.pathname}${url.search}`)
      } catch {
        /* url inválida: se ignora */
      }
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [navigate])

  return null
}
