import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  SCHEDULE_DAY_NAMES,
  type AiSettingsFieldErrors,
} from '@/features/ai-settings/ai-settings-utils'
import type { BusinessSchedule, DaySchedule } from '@/types/api'

interface ScheduleEditorProps {
  schedule: BusinessSchedule
  errors: AiSettingsFieldErrors
  onChange: (schedule: BusinessSchedule) => void
}

/** Horario del equipo humano: define cuándo un cliente que pide una persona se pasa a un asesor. */
export function ScheduleEditor({ schedule, errors, onChange }: ScheduleEditorProps) {
  function updateDay(index: number, patch: Partial<DaySchedule>) {
    onChange({
      ...schedule,
      days: schedule.days.map((day, position) => (position === index ? { ...day, ...patch } : day)),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg bg-raised p-3">
        <Switch
          id="schedule-enabled"
          checked={schedule.enabled}
          onCheckedChange={(enabled) => onChange({ ...schedule, enabled })}
          aria-describedby="schedule-enabled-hint"
        />
        <div>
          <label htmlFor="schedule-enabled" className="text-body font-medium text-foreground">
            Pasar a un asesor solo dentro de este horario
          </label>
          <p id="schedule-enabled-hint" className="mt-0.5 text-small leading-5 text-muted-foreground">
            Dentro del horario, cuando un cliente pide una persona, el bot se pausa y el chat pasa al
            equipo. Fuera del horario el bot sigue atendiendo, le explica el horario al cliente y te
            llega un aviso para que decidas si tomas el chat. Apagado: siempre se pasa a un asesor.
          </p>
        </div>
      </div>

      <div
        className="space-y-2"
        role="group"
        aria-label="Horario por día"
        aria-disabled={!schedule.enabled}
      >
        {schedule.days.map((day, index) => {
          const name = SCHEDULE_DAY_NAMES[index]
          const error = errors[`schedule.${index}`]
          const idBase = `schedule-day-${index}`
          return (
            <div key={name}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex w-36 items-center gap-2">
                  <Switch
                    id={idBase}
                    checked={day.open}
                    disabled={!schedule.enabled}
                    onCheckedChange={(open) => updateDay(index, { open })}
                    aria-label={`${name}: atiende`}
                  />
                  <label htmlFor={idBase} className="text-body text-foreground">
                    {name}
                  </label>
                </div>
                {day.open ? (
                  <div className="flex items-center gap-2 text-small text-muted-foreground">
                    <Input
                      type="time"
                      value={day.from}
                      disabled={!schedule.enabled}
                      onChange={(event) => updateDay(index, { from: event.target.value })}
                      aria-label={`${name}: desde`}
                      aria-invalid={Boolean(error)}
                      className="w-32"
                    />
                    <span>a</span>
                    <Input
                      type="time"
                      value={day.to}
                      disabled={!schedule.enabled}
                      onChange={(event) => updateDay(index, { to: event.target.value })}
                      aria-label={`${name}: hasta`}
                      aria-invalid={Boolean(error)}
                      className="w-32"
                    />
                  </div>
                ) : (
                  <span className="text-small text-muted-foreground">Cerrado</span>
                )}
              </div>
              {error ? <p className="mt-1 text-small text-destructive">{error}</p> : null}
            </div>
          )
        })}
      </div>

      {errors.schedule ? <p className="text-small text-destructive">{errors.schedule}</p> : null}
      <p className="text-small text-muted-foreground">Hora de Bogotá.</p>
    </div>
  )
}
