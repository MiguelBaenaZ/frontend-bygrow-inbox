import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import {
  createDefaultSchedule,
  normalizeSchedule,
  validateAiSettings,
  createEmptyAiSettings,
} from '@/features/ai-settings/ai-settings-utils'
import { ScheduleEditor } from '@/features/ai-settings/schedule-editor'

describe('horario de atención', () => {
  it('normaliza datos incompletos o inválidos a una semana de 7 días', () => {
    const schedule = normalizeSchedule({
      enabled: true,
      days: [{ open: true, from: '25:00', to: '12:30' }],
    })
    expect(schedule.enabled).toBe(true)
    expect(schedule.days).toHaveLength(7)
    expect(schedule.days[0]).toEqual({ open: true, from: '08:00', to: '12:30' })
    expect(normalizeSchedule(undefined).enabled).toBe(false)
  })

  it('exige al menos un día abierto y que el cierre sea posterior a la apertura', () => {
    const limits = { short: 200, medium: 1000, long: 6000, maxServices: 50, maxRules: 30, ruleLength: 300 }
    const settings = createEmptyAiSettings()
    settings.schedule = { ...createDefaultSchedule(), enabled: true }
    settings.schedule.days = settings.schedule.days.map((day) => ({ ...day, open: false }))
    expect(validateAiSettings(settings, limits).schedule).toBeDefined()

    settings.schedule.days[0] = { open: true, from: '18:00', to: '08:00' }
    expect(validateAiSettings(settings, limits)['schedule.0']).toBeDefined()

    settings.schedule.days[0] = { open: true, from: '08:00', to: '18:00' }
    const errors = validateAiSettings(settings, limits)
    expect(errors.schedule).toBeUndefined()
    expect(errors['schedule.0']).toBeUndefined()
  })

  it('el editor activa el límite de horario y cambia las horas de un día', () => {
    const onChange = vi.fn()
    render(<ScheduleEditor schedule={createDefaultSchedule()} errors={{}} onChange={onChange} />)

    fireEvent.click(screen.getByRole('switch', { name: /Pasar a un asesor solo dentro de este horario/ }))
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: true }))

    // Con el horario apagado, los días no se pueden editar.
    expect(screen.getByLabelText('Lunes: desde')).toBeDisabled()
  })

  it('con el horario activo permite cerrar un día y editar la apertura', () => {
    const onChange = vi.fn()
    const schedule = { ...createDefaultSchedule(), enabled: true }
    render(<ScheduleEditor schedule={schedule} errors={{ 'schedule.1': 'Cierre inválido' }} onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('Lunes: desde'), { target: { value: '09:30' } })
    expect(onChange.mock.lastCall![0].days[0]).toMatchObject({ from: '09:30', to: '18:00' })

    fireEvent.click(screen.getByRole('switch', { name: 'Martes: atiende' }))
    expect(onChange.mock.lastCall![0].days[1].open).toBe(false)

    expect(screen.getByText('Cierre inválido')).toBeInTheDocument()
    expect(screen.getAllByText('Cerrado')).toHaveLength(2) // sábado y domingo
  })
})
