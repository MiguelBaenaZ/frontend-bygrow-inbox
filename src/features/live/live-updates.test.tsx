import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LiveUpdatesProvider } from '@/features/live/live-updates-provider'
import { useLiveConnected } from '@/features/live/live-updates-context'
import { useChatQuery, useChatsQuery } from '@/features/inbox/queries'

class FakeEventSource {
  static instances: FakeEventSource[] = []
  readyState = 0
  closed = false
  onerror: (() => void) | null = null
  private listeners = new Map<string, Array<(event: { data: string }) => void>>()

  url: string
  init?: { withCredentials?: boolean }

  constructor(url: string, init?: { withCredentials?: boolean }) {
    this.url = url
    this.init = init
    FakeEventSource.instances.push(this)
  }

  addEventListener(type: string, listener: (event: { data: string }) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  close() {
    this.closed = true
    this.readyState = 2
  }

  emit(type: string, data = '') {
    this.readyState = 1
    this.listeners.get(type)?.forEach((listener) => listener({ data }))
  }

  /** El navegador reintenta solo (readyState 0) o se rinde (2, p. ej. respuesta 401). */
  fail(giveUp: boolean) {
    this.readyState = giveUp ? 2 : 0
    this.onerror?.()
  }
}

let fetchMock: ReturnType<typeof vi.fn>
let visibility: 'visible' | 'hidden' = 'visible'
const MIN = 60_000

const calls = (path: string) =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith(path)).length

function Probe() {
  useChatsQuery()
  useChatQuery('c1')
  return <span data-testid="connected">{String(useLiveConnected())}</span>
}

function renderLive() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <LiveUpdatesProvider>
        <Probe />
      </LiveUpdatesProvider>
    </QueryClientProvider>,
  )
}

const source = () => FakeEventSource.instances[FakeEventSource.instances.length - 1]!
const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const emit = (type: string, data?: string) => act(async () => void source().emit(type, data))
const setVisibility = (value: 'visible' | 'hidden') =>
  act(async () => {
    visibility = value
    document.dispatchEvent(new Event('visibilitychange'))
  })

beforeEach(() => {
  vi.useFakeTimers()
  FakeEventSource.instances = []
  visibility = 'visible'
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })
  vi.stubGlobal('EventSource', FakeEventSource)
  fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify({ ok: true, chats: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  )
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('avisos en tiempo real', () => {
  it('abre el canal con la cookie de sesión', async () => {
    renderLive()
    await advance(0)
    expect(source().url).toBe('/api/events')
    expect(source().init?.withCredentials).toBe(true)
  })

  it('una versión nueva recarga la lista y el chat abierto', async () => {
    renderLive()
    await advance(0)
    await emit('version', 'a:1')
    await advance(0)
    const chats = calls('/api/chats')
    const chat = calls('/api/chats/c1')

    await emit('version', 'a:2')
    await advance(0)
    expect(calls('/api/chats')).toBe(chats + 1)
    expect(calls('/api/chats/c1')).toBe(chat + 1)
  })

  it('la misma versión tras reconectar no recarga', async () => {
    renderLive()
    await advance(0)
    await emit('version', 'a:1')
    await advance(0)
    const before = fetchMock.mock.calls.length

    await act(async () => source().fail(false))
    await emit('version', 'a:1')
    await advance(0)
    expect(fetchMock.mock.calls.length).toBe(before)
  })

  it('conectado no sondea durante 10 minutos', async () => {
    const { getByTestId } = renderLive()
    await advance(0)
    await emit('version', 'a:1')
    await advance(0)
    expect(getByTestId('connected').textContent).toBe('true')
    const before = fetchMock.mock.calls.length

    for (let elapsed = 0; elapsed < 10 * MIN; elapsed += 25_000) {
      await advance(25_000)
      await emit('ping', '1')
    }
    expect(fetchMock.mock.calls.length).toBe(before)
  })

  it('60 s sin latido: deja de estar conectado, vuelve a sondear y reabre el canal', async () => {
    const { getByTestId } = renderLive()
    await advance(0)
    await emit('version', 'a:1')
    await advance(0)
    const before = calls('/api/chats')

    await advance(61_000)
    expect(getByTestId('connected').textContent).toBe('false')
    expect(FakeEventSource.instances.length).toBe(2)
    await advance(16_000)
    expect(calls('/api/chats')).toBeGreaterThan(before)
  })

  it('un proxy que entrega la versión pero retiene los latidos no engaña al panel: sigue sondeando', async () => {
    const { getByTestId } = renderLive()
    await advance(0)
    await emit('version', 'a:1')
    await advance(61_000)
    expect(FakeEventSource.instances.length).toBe(2)

    // La conexión nueva vuelve a entregar la primera versión, pero ningún latido.
    await emit('version', 'a:1')
    expect(getByTestId('connected').textContent).toBe('false')
    const before = calls('/api/chats')
    await advance(16_000)
    expect(calls('/api/chats')).toBeGreaterThan(before)

    // Cuando por fin llega un latido, el canal se da por sano y se deja de sondear.
    await emit('ping', '1')
    expect(getByTestId('connected').textContent).toBe('true')
  })

  it('con la conexión rechazada no reintenta antes de 60 s', async () => {
    renderLive()
    await advance(0)
    await act(async () => source().fail(true))
    await advance(59_000)
    expect(FakeEventSource.instances.length).toBe(1)
    await advance(2_000)
    expect(FakeEventSource.instances.length).toBe(2)
  })

  it('al ocultar la pestaña cierra el canal y al volver lo reabre', async () => {
    renderLive()
    await advance(0)
    const first = source()
    await setVisibility('hidden')
    expect(first.closed).toBe(true)
    await advance(5 * MIN)
    expect(FakeEventSource.instances.length).toBe(1)

    await setVisibility('visible')
    expect(FakeEventSource.instances.length).toBe(2)
  })
})
