import { Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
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
        {/* no parameters: the demo call (searchToCall falls back to it) */}
        <Route index element={<Dispatch />} />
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
