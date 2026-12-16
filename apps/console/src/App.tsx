import { Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { Compare } from './screens/Compare'
import { CorridorScreen } from './screens/Corridor'
import { Dispatch } from './screens/Dispatch'
import { Home } from './screens/Home'
import { ImpactScreen } from './screens/Impact'
import { MethodScreen } from './screens/Method'
import { LogScreen } from './screens/Log'
import { Prearrival, PrearrivalCall, PrearrivalIndex } from './screens/Prearrival'
import { QuestionsScreen } from './screens/Questions'
import { DEMO_SEARCH, lastCase } from './lib/case'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        {/* the console opens on the answer: Dispatch, with the demo call decided */}
        <Route index element={<Navigate to={`/call?${DEMO_SEARCH}`} replace />} />
        <Route path="home" element={<Home />} />
        <Route path="call" element={<Dispatch />} />
        <Route path="incident/:id" element={<Dispatch />} />
        <Route path="compare" element={<Navigate to={lastCase.compare} replace />} />
        <Route path="compare/call" element={<Compare />} />
        <Route path="compare/:id" element={<Compare />} />
        <Route path="corridor" element={<CorridorScreen />} />
        <Route path="impact" element={<ImpactScreen />} />
        <Route path="method" element={<MethodScreen />} />
        <Route path="prearrival" element={<PrearrivalIndex />} />
        <Route path="prearrival/call" element={<PrearrivalCall />} />
        <Route path="prearrival/:id" element={<Prearrival />} />
        <Route path="log" element={<LogScreen />} />
        <Route path="questions" element={<QuestionsScreen />} />
        <Route path="*" element={<p className="p-6 text-[13px]">No such screen.</p>} />
      </Route>
    </Routes>
  )
}
