import { describe, expect, it } from 'vitest'

import {
  describePushError,
  detectPushSupport,
  urlBase64ToUint8Array,
  type PushEnvironment,
} from './push-utils'

const desktop: PushEnvironment = {
  hasServiceWorker: true,
  hasPushManager: true,
  hasNotification: true,
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130 Safari/537.36',
  platform: 'Win32',
  maxTouchPoints: 0,
  standalone: false,
}

describe('avisos push', () => {
  it('convierte la clave VAPID de base64 url-safe a bytes', () => {
    // "hola" en base64 url-safe sin relleno
    expect(Array.from(urlBase64ToUint8Array('aG9sYQ'))).toEqual([104, 111, 108, 97])
    // caracteres - y _ equivalen a + y /
    expect(Array.from(urlBase64ToUint8Array('-_8'))).toEqual([251, 255])
  })

  it('el computador y Android funcionan desde el navegador', () => {
    expect(detectPushSupport(desktop)).toBe('supported')
    expect(detectPushSupport({ ...desktop, userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile' })).toBe(
      'supported',
    )
  })

  it('iPhone y iPad piden instalar el panel antes; ya instalado funciona', () => {
    const iphone: PushEnvironment = {
      ...desktop,
      hasPushManager: false, // Safari no lo expone fuera de la app instalada
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Safari/604.1',
      platform: 'iPhone',
    }
    expect(detectPushSupport(iphone)).toBe('needs-install')
    expect(detectPushSupport({ ...iphone, standalone: true, hasPushManager: true })).toBe('supported')
    // iPadOS se presenta como Mac con pantalla táctil
    const ipad: PushEnvironment = { ...iphone, userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 }
    expect(detectPushSupport(ipad)).toBe('needs-install')
  })

  it('un navegador sin service worker, push o notificaciones no está soportado', () => {
    expect(detectPushSupport({ ...desktop, hasPushManager: false })).toBe('unsupported')
    expect(detectPushSupport({ ...desktop, hasServiceWorker: false })).toBe('unsupported')
    expect(detectPushSupport({ ...desktop, hasNotification: false })).toBe('unsupported')
  })
  it('muestra el nombre del error del navegador para poder diagnosticarlo', () => {
    const abort = new DOMException('Registration failed - push service error', 'AbortError')
    expect(describePushError(abort, 'No se pudo')).toBe(
      'No se pudo (AbortError: Registration failed - push service error)',
    )
    expect(describePushError('algo', 'No se pudo')).toBe('No se pudo')
  })
})
