// The meeting notes summarizer's records (server.js and demo.js). Global names for the JSDoc
// comments; only used by the type check (npm run typecheck).

/** The meeting_notes tool's answer as Claude (or sample mode) sent it: any field may be missing. */
interface RawMeetingNotes {
  title?: unknown;
  summary?: unknown;
  attendees?: unknown;
  key_points?: unknown;
  decisions?: unknown;
  action_items?: unknown;
  open_questions?: unknown;
  risks?: unknown;
  next_meeting?: unknown;
}

/** One agreed decision and who made or owns it ("" when nobody was named). */
interface MeetingDecision {
  decision: string;
  owner: string;
}

/** One action item from the meeting. */
interface MeetingAction {
  task: string;
  /** The person responsible, or "Unassigned". */
  owner: string;
  /** The deadline as said in the meeting, or "". */
  due: string;
  /** "high", "medium" or "low". */
  priority: string;
  done: boolean;
}

/** The notes the app keeps for a meeting (toNotes() in server.js). */
interface MeetingNotes {
  title: string;
  summary: string;
  attendees: string[];
  keyPoints: string[];
  decisions: MeetingDecision[];
  actions: MeetingAction[];
  openQuestions: string[];
  risks: string[];
  nextMeeting: string;
}

/** A summarized meeting under "Past meetings". */
interface Meeting {
  id: string;
  title: string;
  /** ISO time. */
  createdAt: string;
  /** The uploaded file's name, the sample's file, or "Pasted". */
  source: string;
  words: number;
  transcript: string;
  /** The transcript's hash (rows saved before it was added have none). */
  hash?: string;
  notes: MeetingNotes;
  model: string;
  /** Set on the two built-in sample meetings. */
  sample?: boolean;
  /** A removed sample stays hidden until this ISO time. */
  hiddenUntil?: string;
}

/** The meeting notes store (createStore('meetings') in server.js). */
interface MeetingStoreData {
  meetings: Meeting[];
  seeded: boolean;
}

/** One line of a transcript in sample mode (parseLines() in sample-mode/transcript.js). */
interface TranscriptLine {
  speaker: string;
  role: string;
  text: string;
}
