// Plain-language help for every panel and the tour, written for someone new: a
// dispatcher on day one, an ambulance crew, a judge. Short sentences; each official
// term is explained where it first appears. No figures here: every number on screen
// comes from the API (a test checks there are no digits).

export type Help = { title: string; body: string }

export const HELP = {
  home: {
    title: 'Welcome to GH60',
    body: 'After a road crash, GH60 helps the emergency dispatcher pick the hospital that can actually treat the patient, not just the closest one. This tour shows each part of the screen. The highlighted part is what each step explains.',
  },
  newCall: {
    title: 'Enter the crash',
    body: 'Fill in what the caller tells you: how far along the highway the crash is, the time, what they can see of the injury, and whether it is raining or someone is trapped. Then press Find hospital. Or pick a sample crash from the list.',
  },
  incidents: {
    title: 'Sample crashes',
    body: 'A set of example crashes along the highway. Pick one to see where GH60 would send it. The arrow keys move through the list.',
  },
  caseDetail: {
    title: 'What the injury needs',
    body: 'From what the caller describes, GH60 works out what the patient will need, such as a CT scanner, a brain surgeon, a blood bank or an intensive care bed with a ventilator, and how sure it is. This is the required capability set. GH60 does not diagnose.',
  },
  demoCall: {
    title: 'One example call',
    body: 'One example crash, worked out live. It shows where the ambulance usually goes today, where GH60 would send it, and how long until the patient gets full treatment in each case.',
  },
  answer: {
    title: 'Where to send the ambulance',
    body: "Send the ambulance here. For a serious injury, this is the hospital where full treatment can start soonest; we call full treatment definitive care. Treated at: when that is expected to begin, counted from the call. In time means inside the golden hour, the first hour after the crash. The chips show what the injury needs; a tick means this hospital has it. The line underneath compares it with the nearest hospital. GH60 suggests. You decide.",
  },
  why: {
    title: 'Why this hospital?',
    body: 'Press Why this hospital? to see the evidence: what the injury needs, which hospital has it, the chance the patient gets moved again, and where the minutes go. It stays closed until you ask.',
  },
  map: {
    title: 'The map',
    body: "The highway, the crash and every hospital. Solid blue line: GH60's route. Dashed grey line: today's usual route, when it is different. Dashed red line: the extra trip if the patient has to be moved again. Green square: can fully treat this injury. Amber: can treat part of it. Empty: cannot.",
  },
  destinations: {
    title: 'All hospitals, best first',
    body: "The best three hospitals first, GH60's pick on top. Treated at: when full treatment is expected to start. Gets there in: how long the drive takes. Moved again: the chance the patient has to go on to another hospital. A tick means the hospital has what the injury needs; a cross means it does not. Show all lists every hospital.",
  },
  timeline: {
    title: 'Time, step by step',
    body: "Each bar is the patient's journey, from the call until full treatment starts. Top: the nearest hospital. Bottom: GH60. The red line is the golden hour, the first hour after the crash, when treatment saves the most lives. Hover a block for its minutes.",
  },
  compare: {
    title: 'Two trips, side by side',
    body: 'The same crash, two journeys: to the nearest hospital, and to the GH60 pick. The red block is time stuck at a hospital that cannot treat the injury, before the patient is moved again. The closer hospital is often the slower way to get treated. Hover a block for its minutes; press See details for more.',
  },
  capabilityGap: {
    title: 'What is missing',
    body: "What today's usual hospital does not have, out of everything this injury needs.",
  },
  pTransfer: {
    title: 'Chance of being moved again',
    body: 'How likely it is that the patient is stabilised at this hospital and then has to go on to another. That is a secondary transfer: a second trip, and a wait before it.',
  },
  corridorBand: {
    title: 'The whole highway',
    body: 'Grey: from here, a hospital that can fully treat the patient is reachable within the golden hour. Thick red: none is, whichever hospital the ambulance picks. Better routing cannot fix red stretches. Only a new trauma centre can.',
  },
  condition: {
    title: 'Clear or rain',
    body: 'Rain slows every drive, so stretches with no hospital in reach appear and grow.',
  },
  whatIf: {
    title: 'What if a scanner breaks?',
    body: "Flip a hospital's switch to pretend its CT scanner is out of action, and see how much of the highway loses cover. Flip it back to undo. Nothing is saved. It shows how much rests on a single hospital.",
  },
  coverageProfile: {
    title: 'Minutes to treatment, all along the highway',
    body: 'From every point on the highway, the minutes until full treatment can start, in clear weather and in rain, against the golden hour.',
  },
  facilities: {
    title: 'Hospitals',
    body: 'Every hospital on the highway, what it has, and how long since someone checked. Older checks look less trustworthy on purpose. The equipment details here are examples.',
  },
  capabilityControl: {
    title: 'Switch equipment off',
    body: 'Press Edit on a hospital, switch something off, such as its CT scanner, and save. GH60 checks every sample crash again and counts the ones that now go somewhere else. Undo all edits puts everything back. This needs the live server.',
  },
  ghcr: {
    title: 'How often patients make it in time',
    body: 'Out of the serious cases, the share that reach full treatment within the golden hour: the Golden Hour Compliance Rate. It always sits next to the figure for out-of-date hospital records, because a wrong record sends the ambulance to the wrong place.',
  },
  meanTime: {
    title: 'Average time to treatment',
    body: 'For the serious cases, the average minutes from the call until full treatment starts, today and with GH60.',
  },
  outcomes: {
    title: 'How the cases spread',
    body: 'How the serious cases spread out by minutes until full treatment, today and with GH60.',
  },
  sensitivity: {
    title: 'Out-of-date records',
    body: 'What happens as more and more hospital records are wrong. That is why the honest result is a range, not one number.',
  },
  landing: {
    title: 'Where the serious cases go',
    body: 'Which hospital receives the serious cases, today and with GH60.',
  },
  method: {
    title: 'How it works',
    body: 'The model and every assumption behind it, with the reasons, shown exactly as written in the method document.',
  },
  limits: {
    title: 'Where GH60 falls short',
    body: 'Night, rain, rural roads and out-of-date hospital records. This page says plainly where GH60 gets it wrong or cannot help.',
  },
  prearrival: {
    title: 'Warning the hospital',
    body: 'What the receiving hospital team sees before the ambulance arrives: what is coming, when, and what to have ready. A tick means the hospital record lists it; a cross means it does not. It is not a diagnosis.',
  },
  provenance: {
    title: 'About the data',
    body: 'The hospital equipment details in this demo are examples. They have not been checked against the official state list. This notice stays on every screen.',
  },
  architecture: {
    title: 'How it is built',
    body: 'One model in Python, a decision service around it, and this console on top. The console does no routing maths of its own.',
  },
} satisfies Record<string, Help>

export type HelpKey = keyof typeof HELP
