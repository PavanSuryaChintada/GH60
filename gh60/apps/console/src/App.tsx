import { Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { DEMO_SEARCH } from './lib/case'
import { Compare } from './screens/Compare'
import { CorridorScreen } from './screens/Corridor'
import { Dispatch } from './screens/Dispatch'
import { ImpactScreen } from './screens/Impact'
import { MethodScreen } from './screens/Method'
import { Prearrival, PrearrivalIndex } from './screens/Prearrival'
import { lastCase } from './lib/case'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        {/* the demo opens on the demo call: km 48, 02:00, head injury */}
        <Route index element={<Navigate to={`/call?${DEMO_SEARCH}`} replace />} />
        <Route path="call" element={<Dispatch />} />
        <Route path="incident/:id" element={<Dispatch />} />
        <Route path="compare" element={<Navigate to={lastCase.compare} replace />} />
        <Route path="compare/call" element={<Compare />} />
        <Route path="compare/:id" element={<Compare />} />
        <Route path="corridor" element={<CorridorScreen />} />
        <Route path="impact" element={<ImpactScreen />} />
        <Route path="method" element={<MethodScreen />} />
        <Route path="prearrival" element={<PrearrivalIndex />} />
        <Route path="prearrival/:id" element={<Prearrival />} />
        <Route path="*" element={<p className="p-6 text-[13px]">No such screen.</p>} />
      </Route>
    </Routes>
  )
}
