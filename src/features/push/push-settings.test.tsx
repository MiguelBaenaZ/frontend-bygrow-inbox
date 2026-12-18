import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { PushSettings } from './push-settings'
import type { PushControls, PushState } from './use-push'

const controls: PushControls = {
  state: 'off',
  busy: false,
  enable: vi.fn().mockResolvedValue(undefined),
  disable: vi.fn().mockResolvedValue(undefined),
  sendTest: vi.fn().mockResolvedValue(1),
}

vi.mock('./use-push', () => ({ usePush: () => controls }))

function show(state: PushState) {
  controls.state = state
  return render(<PushSettings />)
}

describe('PushSettings', () => {
  beforeEach(() => vi.clearAllMocks())

  it('apagado: ofrece activar los avisos', () => {
    show('off')
    fireEvent.click(screen.getByRole('button', { name: 'Activar avisos' }))
    expect(controls.enable).toHaveBeenCalledTimes(1)
  })

  it('activo: permite probar y apagar', () => {
    show('on')
    expect(screen.getByText('Activos')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    expect(controls.disable).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Probar' }))
    expect(controls.sendTest).toHaveBeenCalledTimes(1)
  })

  it('en iPhone sin instalar explica cómo instalar y no ofrece activar', () => {
    show('needs-install')
    expect(screen.getByText(/Añadir a pantalla de inicio/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Activar avisos' })).not.toBeInTheDocument()
  })

  it('bloqueado, sin servidor o sin soporte: solo informa', () => {
    for (const state of ['blocked', 'server-off', 'unsupported'] as const) {
      const { unmount } = show(state)
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      unmount()
    }
  })
})
