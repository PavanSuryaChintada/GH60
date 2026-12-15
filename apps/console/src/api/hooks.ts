import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type {
  Call, Constants, Corridor, Coverage, Decision, Facilities, FacilityDetail,
  Impact, Incident, InjuryProfiles, Prearrival, Sensitivity,
} from './types'

const get = <T,>(path: string) => ({ queryKey: [path], queryFn: () => api.get<T>(path) })

export const useConstants = () => useQuery(get<Constants>('/api/constants'))
export const useCorridor = () => useQuery(get<Corridor>('/api/corridor'))
export const useFacilities = () => useQuery(get<Facilities>('/api/facilities'))
export const useProfiles = () => useQuery(get<InjuryProfiles>('/api/injury-profiles'))
export const useIncidents = () => useQuery(get<Incident[]>('/api/incidents'))
export const useImpact = () => useQuery(get<Impact>('/api/impact'))
export const useSensitivity = () => useQuery(get<Sensitivity>('/api/sensitivity'))
export const useCoverage = (condition: 'clear' | 'rain', disable?: string) =>
  useQuery(get<Coverage>(`/api/coverage?condition=${condition}${disable ? `&disable=${disable}` : ''}`))
export const useFacility = (id: string | null) =>
  useQuery({ ...get<FacilityDetail>(`/api/facilities/${id}`), enabled: id !== null })
export const usePrearrival = (id: string) => useQuery(get<Prearrival>(`/api/prearrival/${id}`))

/** A seeded incident, or an ad-hoc call posted to /api/decide. */
export type Case = { kind: 'incident'; id: string } | { kind: 'call'; call: Call }

export function useDecision(c: Case) {
  return useQuery(c.kind === 'incident'
    ? get<Decision>(`/api/incidents/${c.id}/decision`)
    : { queryKey: ['decide', c.call], queryFn: () => api.decide<Decision>(c.call) })
}
