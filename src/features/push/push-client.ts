import { pushApi } from '@/lib/api'

import { urlBase64ToUint8Array } from './push-utils'

export const SERVICE_WORKER_URL = '/sw.js'

/** Registra el service worker (necesario para recibir avisos). No hace nada si el navegador no lo soporta. */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null
  try {
    return await navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: '/' })
  } catch {
    return null
  }
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await registerServiceWorker()
  if (!registration) return null
  const ready = await navigator.serviceWorker.ready
  return ready.pushManager.getSubscription()
}

export async function getDeviceSubscription(): Promise<PushSubscription | null> {
  try {
    return await currentSubscription()
  } catch {
    return null
  }
}

/** Pide permiso, suscribe este dispositivo y lo registra en el servidor. */
export async function enablePush(publicKey: string): Promise<'on' | 'off' | 'blocked'> {
  const permission = await Notification.requestPermission()
  // «default» = cerró el aviso sin decidir: puede intentarlo de nuevo.
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off'
  const registration = await registerServiceWorker()
  if (!registration) throw new Error('No se pudo activar el service worker')
  const ready = await navigator.serviceWorker.ready
  const subscription =
    (await ready.pushManager.getSubscription()) ??
    (await ready.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }))
  await pushApi.subscribe(subscription.toJSON())
  return 'on'
}

export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription()
  if (!subscription) return
  const endpoint = subscription.endpoint
  await pushApi.unsubscribe(endpoint)
  await subscription.unsubscribe()
}

/**
 * Al cerrar sesión este dispositivo deja de recibir avisos de la cuenta. Nunca lanza:
 * cerrar sesión no debe fallar por esto.
 */
export async function releasePushOnThisDevice(): Promise<void> {
  try {
    await disablePush()
  } catch {
    /* sin suscripción o sin red: no importa */
  }
}
