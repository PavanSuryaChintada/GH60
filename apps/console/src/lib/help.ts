// Plain-language help for every panel and the tour. No figures here: every
// number on screen comes from the API (a test checks there are no digits).

export type Help = { title: string; body: string; screen?: string }

export const HELP = {
  home: {
    title: 'GH60',
    body: 'GH60 answers one question for the emergency dispatcher: which hospital should this ambulance drive to. This tour walks through every screen.',
  },
  newCall: {
    title: 'New call',
    body: 'Enter what the caller reports: where on the corridor, the hour, what they describe, rain and entrapment. Rank destinations asks the decision service to rank every facility for this call.',
  },
  incidents: {
    title: 'Seeded incidents',
    body: 'The modelled incident set. Choose one to see its ranking. The arrow keys move through the list.',
  },
  caseDetail: {
    title: 'Required capability',
    body: 'The required capability set: what the injury the caller describes needs, such as CT, neurosurgery, blood bank or a ventilated ICU bed, with a confidence. It is derived from the call. GH60 does not diagnose.',
  },
  answer: {
    title: 'Send the ambulance to',
    body: "The facility GH60 ranks first. For a severe case, the shortest expected time to definitive care, counting the chance of a secondary transfer; for a stable case, the nearest facility adequate for it. The verdict line compares it with current practice: the nearest facility that will admit, excluding primary health centres. GH60 ranks and explains. The dispatcher decides.",
    screen: 'Rank destinations for a call and send the ambulance',
  },
  map: {
    title: 'Map',
    body: "The corridor, the crash point and every facility. Solid blue: the route to GH60's choice. Dashed grey: the route under current practice, when it differs. Dashed red: the onward secondary transfer, when one is likely. Squares are filled green if a facility covers the required capability set, amber if it covers part, and left hollow if none. If map tiles fail, a plain corridor diagram takes its place.",
  },
  destinations: {
    title: 'All destinations',
    body: "Top row: GH60's choice; the rest are ranked by expected time to definitive care. Arrive is minutes from the call to handover at that facility. Match shows each capability in the required capability set, filled if the facility has it, hollow if not. P(xfer) is the chance the patient must be moved on. Definitive is the expected time to definitive care.",
  },
  timeline: {
    title: 'Timeline',
    body: 'Minutes from the call to definitive care, current practice above and GH60 below, against the golden hour line.',
  },
  compare: {
    title: 'Compare',
    body: 'The same case under current practice and under GH60, minute by minute: the drive, any stabilise and transfer, and the time definitive care begins.',
    screen: 'The two timelines for one case',
  },
  capabilityGap: {
    title: 'Capability gap',
    body: 'What the facility chosen by current practice lacks from the required capability set.',
  },
  pTransfer: {
    title: 'P(secondary transfer)',
    body: 'The chance the patient is stabilised and moved on from each destination. A secondary transfer costs a second journey and the wait before it.',
  },
  corridorBand: {
    title: 'The corridor',
    body: 'Grey where some facility gives definitive care inside the golden hour, red and thicker where none does, under any routing.',
    screen: 'Where the corridor has no definitive care inside the golden hour',
  },
  condition: {
    title: 'Clear or rain',
    body: 'Rain slows every drive, so gaps open and widen.',
  },
  whatIf: {
    title: 'CT out of service',
    body: "A what-if: the decision service recomputes coverage with that facility's CT switched off. Nothing is stored. It shows that single facilities hold whole stretches of this road.",
  },
  coverageProfile: {
    title: 'Coverage profile',
    body: 'Minutes to definitive care from every kilometre, in clear weather and in rain, against the golden hour.',
  },
  facilities: {
    title: 'Facilities',
    body: 'Every facility on the corridor, its capability and how long since it was last verified. Older checks look less trustworthy on purpose. Capability values are illustrative.',
  },
  capabilityControl: {
    title: 'Capability is a parameter',
    body: 'Choose Change on a facility, switch a capability off and apply. The decision service re-decides every seeded incident and lists the ones that reroute. Restore seeded values puts them back. Changes need the live API.',
  },
  ghcr: {
    title: 'Golden Hour Compliance Rate',
    body: 'The share of severe cases reaching definitive care within the golden hour. It is always shown with the figure for stale capability data, because an out-of-date record sends an ambulance to the wrong place.',
    screen: 'Both policies over the seeded incidents',
  },
  meanTime: {
    title: 'Mean time to definitive care',
    body: 'The average minutes from the call to definitive care over the severe cases, for both policies.',
  },
  outcomes: {
    title: 'Outcome distribution',
    body: 'How the severe cases spread across minutes to definitive care, for both policies.',
  },
  sensitivity: {
    title: 'Stale capability data',
    body: 'What happens to GHCR as a growing share of capability records is wrong. The honest claim is a range, not a single figure.',
  },
  landing: {
    title: 'Where the severe cases land',
    body: 'Which facility receives the severe cases under each policy.',
  },
  method: {
    title: 'Method',
    body: 'The model, every constant and why it was chosen, rendered unedited from the method document.',
  },
  limits: {
    title: 'Where this fails',
    body: 'Night, rain, rural roads, stale capability data: where GH60 is wrong or cannot help. Rendered unedited from the limits document.',
    screen: 'The model and where it fails',
  },
  prearrival: {
    title: 'Pre-arrival notification',
    body: 'What the receiving trauma team sees before the ambulance arrives: the patient profile, the ETA and what to have ready. Not a diagnosis.',
    screen: 'What the receiving hospital sees',
  },
  provenance: {
    title: 'Provenance',
    body: 'Facility capability values in this proof of concept are illustrative. This notice stays on every screen.',
  },
  architecture: {
    title: 'Architecture',
    body: 'One model in Python, a decision service around it, and this console on top. The console does no routing arithmetic of its own.',
  },
} satisfies Record<string, Help>

export type HelpKey = keyof typeof HELP
