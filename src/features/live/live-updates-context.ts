import { createContext, useContext } from 'react'

export const LiveConnectedContext = createContext(false)

/** `true` mientras el canal de avisos del servidor está activo; entonces no hace falta sondear. */
export function useLiveConnected(): boolean {
  return useContext(LiveConnectedContext)
}
