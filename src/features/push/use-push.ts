import { useCallback, useEffect, useState } from 'react'

import { pushApi } from '@/lib/api'

import { disablePush, enablePush, getDeviceSubscription } from './push-client'
import { detectPushSupport, readPushEnvironment } from './push-utils'

export type PushState =
  'loading' | 'unsupported' | 'needs-install' | 'server-off' | 'blocked' | 'off' | 'on'

export interface PushControls {
  state: PushState
  busy: boolean
  enable: () => Promise<void>
  disable: () => Promise<void>
  sendTest: () => Promise<number>
}

/** Estado de los avisos push en ESTE dispositivo y cómo activarlos o apagarlos. */
export function usePush(): PushControls {
  const [state, setState] = useState<PushState>('loading')
  const [busy, setBusy] = useState(false)
  const [publicKey, setPublicKey] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      const support = detectPushSupport(readPushEnvironment())
      if (support !== 'supported') {
        if (!cancelled) setState(support)
        return
      }
      let key: { enabled: boolean; publicKey: string }
      try {
        key = await pushApi.key()
      } catch {
        if (!cancelled) setState('server-off')
        return
      }
      if (cancelled) return
      if (!key.enabled || !key.publicKey) {
        setState('server-off')
        return
      }
      setPublicKey(key.publicKey)
      if (Notification.permission === 'denied') {
        setState('blocked')
        return
      }
      const subscription = await getDeviceSubscription()
      if (cancelled) return
      if (subscription) {
        // Reasigna el dispositivo a la cuenta actual (p. ej. si otra persona inició sesión aquí).
        void pushApi.subscribe(subscription.toJSON()).catch(() => undefined)
      }
      setState(subscription && Notification.permission === 'granted' ? 'on' : 'off')
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const enable = useCallback(async () => {
    setBusy(true)
    try {
      setState(await enablePush(publicKey))
    } finally {
      setBusy(false)
    }
  }, [publicKey])

  const disable = useCallback(async () => {
    setBusy(true)
    try {
      await disablePush()
      setState('off')
    } finally {
      setBusy(false)
    }
  }, [])

  const sendTest = useCallback(async () => (await pushApi.test()).sent, [])

  return { state, busy, enable, disable, sendTest }
}
