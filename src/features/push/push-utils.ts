export type PushSupport = 'supported' | 'needs-install' | 'unsupported'

export interface PushEnvironment {
  hasServiceWorker: boolean
  hasPushManager: boolean
  hasNotification: boolean
  userAgent: string
  platform: string
  maxTouchPoints: number
  /** true si el panel está instalado en la pantalla de inicio. */
  standalone: boolean
}

/** La clave pública VAPID viene en base64 "url-safe"; el navegador la pide como bytes. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))
  for (let index = 0; index < raw.length; index++) bytes[index] = raw.charCodeAt(index)
  return bytes
}

function isIos(env: PushEnvironment): boolean {
  // iPadOS se presenta como Mac con pantalla táctil.
  return (
    /iPhone|iPad|iPod/.test(env.userAgent) ||
    (env.platform === 'MacIntel' && env.maxTouchPoints > 1)
  )
}

/**
 * En iPhone/iPad los avisos solo funcionan con el panel instalado en la pantalla de inicio
 * (iOS 16.4 o más); en una pestaña de Safari ni siquiera existe PushManager.
 */
export function detectPushSupport(env: PushEnvironment): PushSupport {
  if (isIos(env) && !env.standalone) return 'needs-install'
  if (!env.hasServiceWorker || !env.hasPushManager || !env.hasNotification) return 'unsupported'
  return 'supported'
}

export function readPushEnvironment(): PushEnvironment {
  const nav = typeof navigator === 'undefined' ? undefined : navigator
  return {
    hasServiceWorker: Boolean(nav && 'serviceWorker' in nav),
    hasPushManager: typeof window !== 'undefined' && 'PushManager' in window,
    hasNotification: typeof Notification !== 'undefined',
    userAgent: nav?.userAgent ?? '',
    platform: nav?.platform ?? '',
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
    standalone:
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(display-mode: standalone)').matches) ||
      (nav as (Navigator & { standalone?: boolean }) | undefined)?.standalone === true,
  }
}

/**
 * Texto del error al activar o probar los avisos. Los fallos del navegador (permiso, servicio de
 * push de Google/Apple) llegan como excepciones sin mensaje útil: se muestra su nombre para poder
 * diagnosticarlos en vez de un genérico.
 */
export function describePushError(error: unknown, fallback: string): string {
  const { name, message } = (error ?? {}) as { name?: unknown; message?: unknown }
  if (typeof name !== 'string' || name === 'Error') return fallback
  // Los errores de la API ya traen un mensaje pensado para la persona.
  if (name === 'ApiError') return typeof message === 'string' && message ? message : fallback
  return `${fallback} (${name}${typeof message === 'string' && message ? `: ${message}` : ''})`
}
