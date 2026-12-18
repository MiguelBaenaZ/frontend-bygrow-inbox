/* Service worker de ByGrow Inbox: solo muestra avisos push y abre el chat al tocarlos. */

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {}
  }
  const url = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/inbox'
  // Safari exige mostrar siempre una notificación por cada push.
  event.waitUntil(
    self.registration.showNotification(data.title || 'ByGrow Inbox', {
      body: data.body || 'Tienes una novedad en la bandeja.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: data.tag || 'bygrow-inbox',
      renotify: true,
      data: { url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL((event.notification.data && event.notification.data.url) || '/inbox', self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin)
      if (open) {
        await open.focus()
        // Un SPA ya abierto cambia de chat sin recargar: se le pide navegar.
        open.postMessage({ type: 'bygrow:navigate', url: target })
        return
      }
      await self.clients.openWindow(target)
    })(),
  )
})
