// Sample mode for the meeting notes summarizer: answers in place of the Claude API when no API key
// is set. respond(body) gets the exact request the app would send and returns:
//   - { json } meeting_notes for "Summarize" (hand-written notes for the two built-in samples,
//     rule-based notes for any other transcript),
//   - { json } follow_up_email for "Draft email" (built from the meeting's notes),
//   - { text } for "Ask about this meeting" (answers from the transcript).
// See lib/claude.js (useDemo).

// ---------- Hand-written notes for the built-in samples ----------
const WEEKLY_OPS = {
  title: "Kingston Bloom: Valentine's planning",
  summary:
    "Simone's team started Valentine's planning nine weeks out so they aren't still delivering at 9 PM like last year. They agreed to rent a third van for the 13th and 14th if it costs under $40,000, to close online pre-orders on February 10th at midnight, and to run Spanish Town deliveries in the morning. The 1,500-stem rose order waits until cold storage is sorted, and extra staff will be decided once end-of-January pre-order numbers are in.",
  attendees: ['Simone', 'Dwayne', 'Keisha', 'Andre'],
  key_points: [
    "Last year two vans were still out delivering at nine at night on Valentine's Day.",
    "Dwayne's cousin rents a van for about $35,000 for the two days.",
    'Last year people kept ordering until the 13th and the shop ran out of red roses.',
    'The St. Ann rose supplier says prices go up 20% in February; ordering 1,500 stems now locks in the January price.',
    "The shop's cooler only holds about 1,000 stems, so a 1,500-stem order needs extra cold storage.",
    'Students asked for a cheaper bouquet last year; Keisha suggested one at around $4,000.',
    'The card machine keeps dropping its connection, which would hurt on a busy day.',
  ],
  decisions: [
    { decision: 'Rent a third van for February 13th and 14th if it costs under $40,000.', owner: 'Simone' },
    { decision: 'Close online pre-orders on February 10th at midnight.', owner: 'Simone' },
    { decision: "Don't commit to 1,500 rose stems until cold storage is confirmed.", owner: 'Simone' },
    { decision: 'Plan Spanish Town deliveries for the morning in case the road floods.', owner: 'Simone' },
    { decision: 'Put the bank transfer details on the counter sign as a backup to the card machine.', owner: 'Simone' },
  ],
  action_items: [
    {
      task: 'Confirm the van rental with his cousin (about $35,000 for two days).',
      owner: 'Dwayne',
      due: 'Friday',
      priority: 'high',
    },
    {
      task: 'Update the website banner and Instagram bio with the February 10th pre-order cutoff.',
      owner: 'Keisha',
      due: 'Next Monday',
      priority: 'high',
    },
    {
      task: 'Call Mr. Barrett about renting the walk-in cooler next door.',
      owner: 'Simone',
      due: '',
      priority: 'high',
    },
    {
      task: 'Prepare two cheaper bouquet options (around $4,000) with prices and photos.',
      owner: 'Keisha',
      due: "Next week's meeting",
      priority: 'medium',
    },
    { task: 'Call the bank about a backup card terminal.', owner: 'Andre', due: '', priority: 'medium' },
    {
      task: "Plan the Valentine's delivery routes with Spanish Town in the morning.",
      owner: 'Dwayne',
      due: '',
      priority: 'medium',
    },
    { task: 'Add the bank transfer details to the counter sign.', owner: 'Unassigned', due: '', priority: 'low' },
  ],
  open_questions: [
    'Can the walk-in cooler next door be rented, so the 1,500-stem rose order can go ahead at the January price?',
    'Will extra hands be hired for the 13th and 14th? To be decided once pre-order numbers are in at the end of January.',
  ],
  risks: [
    "Rose prices go up 20% in February if the order isn't placed in time.",
    'The card machine keeps dropping its connection and could stall sales on a busy day.',
    'If it rains on the 14th the Spanish Town road floods; two hours were lost there last year.',
    "Running out of red roses again if late orders aren't cut off.",
  ],
  next_meeting: 'Next Tuesday, 9 AM',
};

const KICKOFF = {
  title: 'Blue Harbour Dive Centre: booking site kickoff',
  summary:
    'Taje met Rohan and Natalie from Blue Harbour Dive Centre to agree the scope of a booking site to replace WhatsApp bookings, which keep getting lost. They agreed on online booking for morning two-tank dives, the night dive and the Discover Scuba course, showing spaces left on the 12-diver boat, and a 25% card deposit: refunded in full if the centre cancels for weather, kept if a customer cancels within 48 hours. Taje will send a proposal by Thursday, with Spanish priced as an option.',
  attendees: ['Taje', 'Rohan', 'Natalie'],
  key_points: [
    'Bookings currently come in on WhatsApp and the team loses track of them.',
    'Certification courses stay on WhatsApp for now.',
    'The boat takes twelve divers, so the site needs to show how many spaces are left.',
    'Many summer guests come from Latin America, which raises the question of a Spanish version.',
  ],
  decisions: [
    {
      decision:
        'At launch, the morning two-tank dives, the night dive and the Discover Scuba course are bookable online.',
      owner: 'Rohan',
    },
    { decision: 'Show the number of spaces left on each trip (12 divers per boat).', owner: 'Natalie' },
    { decision: 'Take a 25% deposit by card when people book.', owner: 'Rohan' },
    { decision: 'Refund the deposit in full if the dive centre cancels for weather.', owner: 'Rohan' },
    { decision: 'Keep the deposit when a customer cancels within 48 hours.', owner: 'Natalie' },
    { decision: 'Price Spanish as an optional extra in the proposal rather than decide now.', owner: 'Taje' },
  ],
  action_items: [
    { task: 'Send the proposal with timeline and price.', owner: 'Taje', due: 'Thursday', priority: 'high' },
    { task: 'Send Taje the trip photos and descriptions.', owner: 'Natalie', due: 'Tomorrow', priority: 'high' },
    {
      task: 'Include a Spanish version as a priced option in the proposal.',
      owner: 'Taje',
      due: 'Thursday',
      priority: 'medium',
    },
  ],
  open_questions: ['Does the booking site need Spanish for summer guests from Latin America?'],
  risks: [
    'Bookings keep getting lost on WhatsApp until the new site is live.',
    'Without Spanish, summer guests from Latin America may find it harder to book.',
  ],
  next_meeting: 'Next Wednesday, to go through the proposal',
};

const SAMPLE_NOTES = { 'weekly-ops': WEEKLY_OPS, 'client-kickoff': KICKOFF };
const clone = (o) => JSON.parse(JSON.stringify(o));

function whichSample(text) {
  const t = String(text || '');
  if (/third van/i.test(t) && /pre-orders?/i.test(t) && /Simone/.test(t) && /Mr\. Barrett/.test(t)) return 'weekly-ops';
  if (/Blue Harbour Dive Centre/i.test(t) && /Rohan/.test(t) && /Discover Scuba/i.test(t)) return 'client-kickoff';
  return null;
}

// ---------- Rule-based notes for any other transcript ----------
const DAYS = '(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)';
const MONTHS =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DUE_RE = new RegExp(
  `\\b(?:by |before |on |until )?((?:next |this )?${DAYS}(?: morning| afternoon| evening)?|tomorrow|tonight|today|end of (?:the )?(?:day|week|month)|next week|next month|${MONTHS} \\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTHS}|in (?:two|three|\\d+) (?:days|weeks))\\b`,
  'i',
);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const trimEnd = (s) =>
  s
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[,;:\s]+$/, '')
    .replace(/\s+(and|or|but|so|then)$/i, '');
const endDot = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);

function parseLines(transcript) {
  const out = [];
  for (const raw of String(transcript || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^([A-Z][\w.'-]*(?: [A-Z][\w.'-]*){0,3})(?:\s*\(([^)]{1,40})\))?:\s+(.+)$/);
    if (m) out.push({ speaker: m[1], role: m[2] || '', text: m[3] });
    else out.push({ speaker: '', role: '', text: line });
  }
  return out;
}
function sentencesOf(lines) {
  const out = [];
  for (const l of lines) {
    let parts = l.text.split(/(?<=[.!?])\s+(?=[A-Z"'])/);
    if (parts.length === 1 && l.text.split(/\s+/).length > 25) {
      // Dictation without punctuation: split where a new thought usually starts.
      parts = l.text.split(
        /\s+(?=(?:[Ss]o|[Bb]ut|[Aa]lso|[Tt]hen|[Aa]nd (?:we|I|i|they|then)|I will|i will|I'll|i'll|[Ww]e (?:decided|agreed|need|will|should)|[Tt]here (?:is|was)|[Tt]he risk|[A-Z][a-z]+ (?:needs|will|should|has to|can))\b)/,
      );
    }
    for (const p of parts)
      if (p.trim()) out.push({ speaker: l.speaker, text: p.trim().replace(/^(so|and|but|also|then)\s+/i, '') });
  }
  return out.filter((s) => s.text);
}

function toTask(text) {
  const t = text
    .replace(/^(ok(ay)?|so|and|also|right|great|good|yes|sure)[,.]?\s+/i, '')
    .replace(
      /^(i'll|i will|i can|i'm going to|let me|we'll|we will|we need to|we should|someone needs to|someone should)\s+/i,
      '',
    )
    .replace(/^(can|could|would|will) you( please)?\s+/i, '')
    .replace(/^please\s+/i, '')
    .replace(/\?$/, '');
  return endDot(cap(trimEnd(t)));
}
const cleanDecision = (t) =>
  endDot(
    cap(
      trimEnd(
        t
          .replace(/^(agreed|okay|ok|right|good|great|yes)[,.!]?\s+/i, '')
          .replace(/^(i think|i'd say|maybe|how about|today)\s+/i, '')
          .replace(
            /^(we('ve)? (agreed|decided)( that| to)?|we should|we could|we can|we'll go with|let's (say |go with )?)\s*/i,
            '',
          )
          .replace(/\?$/, ''),
      ),
    ),
  );

function genericNotes(transcript, givenTitle) {
  const lines = parseLines(transcript);
  const sents = sentencesOf(lines);
  const people = [...new Set(lines.map((l) => l.speaker).filter(Boolean))].slice(0, 30);
  const used = new Set();
  const decisions = [];
  const actions = [];
  const questions = [];
  const risks = [];
  let lastQ = -2;

  sents.forEach((s, i) => {
    const t = s.text;
    const lower = t.toLowerCase();
    // Decisions: explicit agreement, or a proposal followed by "Agreed."
    if (/^(agreed|yes,? agreed|deal|done|sounds good|let's do (it|that))[.!]?$/i.test(t) && i > 0 && !used.has(i - 1)) {
      const prev = sents[i - 1];
      decisions.push({ decision: cleanDecision(prev.text), owner: prev.speaker || s.speaker || '' });
      used.add(i - 1);
      used.add(i);
      return;
    }
    if (
      /\b(we('ve)? (agreed|decided)|let's (go with|say|stick with|use|keep)|decision is|we'll go with|approved)\b/i.test(
        t,
      ) &&
      t.split(/\s+/).length > 3
    ) {
      decisions.push({
        decision: cleanDecision(t.replace(/^.*?\b(?=we('ve)? (agreed|decided))/i, '')),
        owner: s.speaker || '',
      });
      used.add(i);
    }
    // Action items: "Name, can you…", "I'll…", "Kevin needs to…".
    const ask = t.match(/^([A-Z][a-z]+),\s+((?:can|could|would|will|please)\b.*)$/);
    const addressed = ask && (people.includes(ask[1]) || people.length === 0);
    const named = !addressed && t.match(/^([A-Z][a-z]+) (?:needs to|has to|will|should|is going to) (.+)$/);
    const namedOk =
      named &&
      (people.includes(named[1]) || people.length === 0) &&
      !/^(we|it|this|that|there|they|i)$/i.test(named[1]);
    const selfie = /^(?:(?:ok(?:ay)?|sure|yes|great)[,.]?\s+)?(i'll|i will|i'm going to|let me)\b/i.test(t);
    if (addressed || namedOk || selfie || /\b(action item|follow up on|someone needs to)\b/i.test(t)) {
      const owner = addressed ? ask[1] : namedOk ? named[1] : selfie ? s.speaker || 'Unassigned' : 'Unassigned';
      const task = toTask(addressed ? ask[2] : namedOk ? named[2] : t);
      const dueM = t.match(DUE_RE);
      let due = dueM ? cap(dueM[1]) : '';
      const prev = actions[actions.length - 1];
      if (selfie && prev && prev._i === i - 1 && prev.owner === s.speaker) {
        // "I'll call them tomorrow" answers the request just before it: keep one item, add the date.
        if (due && !prev.due) {
          prev.due = due;
          prev.priority = /tomorrow|today|tonight|friday|monday|this week|end of (the )?(day|week)/i.test(due)
            ? 'high'
            : 'medium';
        }
        used.add(i);
      } else if (task.split(/\s+/).length >= 3) {
        if (!due && addressed && sents[i + 1] && sents[i + 1].speaker === ask[1]) {
          const d2 = sents[i + 1].text.match(DUE_RE);
          if (d2) due = cap(d2[1]);
        }
        const soon = /tomorrow|today|tonight|friday|monday|this week|end of (the )?(day|week)/i.test(due);
        actions.push({
          task,
          owner,
          due,
          priority: soon || /urgent|asap|blocking|first thing/i.test(lower) ? 'high' : due ? 'medium' : 'low',
          _i: i,
        });
        used.add(i);
      }
    }
    // Open questions and parked topics.
    const isQ =
      /\?$/.test(t) &&
      /\b(should|do we|are we|whether|what about|how (do|will|much)|when|who)\b/i.test(t) &&
      !addressed;
    const parked =
      /\b(not sure|don't know yet|open question|park (that|this)|tbd|decide (later|that once)|let's revisit)\b/i.test(
        t,
      );
    if (parked && lastQ >= i - 2 && questions.length) {
      questions[questions.length - 1] += ` ${endDot(cap(trimEnd(t)))}`;
      used.add(i);
    } else if ((isQ || parked) && questions.length < 6) {
      questions.push(isQ ? cap(trimEnd(t.replace(/^(one )?open question is\s+/i, ''))) : endDot(cap(trimEnd(t))));
      used.add(i);
      lastQ = i;
    }
    // Risks and concerns.
    if (
      /\b(risk|concern|worried|problem|issue|delay|might not|could fail|floods?|breaks? down|keeps dropping|run out|ran out|behind schedule|over budget)\b/i.test(
        t,
      ) &&
      risks.length < 6
    ) {
      risks.push(
        endDot(cap(trimEnd(t.replace(/^(one risk:?|there is a risk that|the risk is( that)?|my concern is)\s*/i, '')))),
      );
      used.add(i);
    }
  });

  const keyPoints = sents
    .map((s, i) => ({
      s,
      i,
      score:
        (/\d/.test(s.text) ? 2 : 0) +
        (/\$|percent|%|thousand|hundred|million/i.test(s.text) ? 2 : 0) +
        Math.min(s.text.split(/\s+/).length, 25) / 10,
    }))
    .filter(
      (x) =>
        !used.has(x.i) &&
        x.s.text.split(/\s+/).length >= 6 &&
        !/\?$/.test(x.s.text) &&
        !/\b(meet again|same time|see you|thanks (all|everyone))\b/i.test(x.s.text),
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .sort((a, b) => a.i - b.i)
    .map((x) => endDot(cap(trimEnd(x.s.text))));

  const nextM = String(transcript).match(/\b(?:same time|meet again|next meeting|catch up again|see you)\b[^.\n?!]*/i);
  let nextMeeting = '';
  if (nextM) {
    const d = nextM[0].match(DUE_RE);
    const time = nextM[0].match(/\b\d{1,2}(?::\d{2})?\s?(?:am|pm)\b/i);
    if (/same time/i.test(nextM[0]) && d) nextMeeting = `Same time ${d[1]}${time ? `, ${time[0].toUpperCase()}` : ''}`;
    else if (d) nextMeeting = `${cap(d[1])}${time ? `, ${time[0].toUpperCase()}` : ''}`;
  }

  const first = sents.find((s) => s.text.split(/\s+/).length >= 8) || sents[0] || { text: '' };
  const rawTopic =
    (sents
      .map((x) => x.text.match(/\b(?:about|discuss|agree on|talk about|plan|review)\s+([^.,;!?]{4,80})/i))
      .find(Boolean) || [])[1] || '';
  const topic =
    givenTitle ||
    rawTopic
      .split(/\s+(?:and (?:we|i|then)|so|because|but)\s+/i)[0]
      .split(/\s+/)
      .slice(0, 7)
      .join(' ')
      .replace(/^(the|our|a)\s+/i, '');
  const title =
    givenTitle ||
    (topic ? cap(topic.trim()) : people.length ? `Meeting with ${people.slice(0, 3).join(', ')}` : 'Meeting notes');
  const names =
    people.length > 1 ? `${people.slice(0, -1).join(', ')} and ${people[people.length - 1]}` : people[0] || 'The group';
  const parts = [
    `${names} met${topic ? ` about ${givenTitle ? topic.trim() : `the ${topic.trim()}`}`.replace(/[.]$/, '') : ''}.`,
  ];
  if (decisions.length)
    parts.push(
      `They agreed ${decisions.length === 1 ? 'one thing' : `${decisions.length} things`}, starting with: ${decisions[0].decision.replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase())}.`,
    );
  else parts.push('No firm decisions were recorded.');
  if (actions.length) {
    const owners = [...new Set(actions.map((a) => a.owner).filter((o) => o !== 'Unassigned'))];
    const who = owners.slice(0, 4);
    parts.push(
      `${actions.length} follow-up ${actions.length === 1 ? 'action was' : 'actions were'} noted${who.length ? ` for ${who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}` : who[0]}` : ''}.`,
    );
  }
  parts.push(
    '(Sample mode: drafted with simple text rules because this demo has no Claude API key, so check the details.)',
  );

  return {
    title: title.slice(0, 120),
    summary: parts.join(' '),
    attendees: people,
    key_points: keyPoints.length ? keyPoints : [endDot(cap(trimEnd(first.text || 'The transcript was short.')))],
    decisions: decisions.slice(0, 10),
    action_items: actions.slice(0, 15).map(({ _i, ...a }) => a),
    open_questions: questions,
    risks,
    next_meeting: nextMeeting,
  };
}

// ---------- Follow-up email from the notes (Markdown made by the server) ----------
function parseMarkdown(md) {
  const lines = String(md || '').split('\n');
  const title = (lines.find((l) => l.startsWith('# ')) || '# Our meeting').slice(2).trim();
  const meta = lines.find((l) => /^_.*_$/.test(l)) || '';
  const attendees = meta.includes(' · ')
    ? meta.replace(/^_|_$/g, '').split(' · ').slice(1).join(' · ').split(/,\s*/).filter(Boolean)
    : [];
  const sections = {};
  let cur = null;
  for (const l of lines) {
    if (l.startsWith('## ')) {
      cur = l.slice(3).trim();
      sections[cur] = [];
      continue;
    }
    if (cur && l.startsWith('- ')) sections[cur].push(l.slice(2).trim());
    else if (cur === 'Summary' && l.trim()) sections[cur].push(l.trim());
  }
  const next = (lines.find((l) => l.startsWith('**Next meeting:**')) || '').replace('**Next meeting:**', '').trim();
  return { title, attendees, sections, next };
}

function followUp(md, sender) {
  const { title, attendees, sections, next } = parseMarkdown(md);
  const org = sender || attendees[0] || '';
  const others = attendees.filter((a) => a.toLowerCase() !== org.toLowerCase());
  const greet = others.length
    ? `Hi ${others.length > 1 ? `${others.slice(0, -1).join(', ')} and ${others[others.length - 1]}` : others[0]},`
    : 'Hi everyone,';
  const decisions = (sections.Decisions || []).slice(0, 5).map((d) => `- ${d.replace(/\s*\([^)]*\)$/, '')}`);
  const actions = (sections['Action items'] || [])
    .filter((a) => !a.startsWith('[x]'))
    .slice(0, 7)
    .map((a) => {
      const m = a.replace(/^\[[ x]\]\s*/, '').match(/^(.*?): \*\*(.*?)\*\*(?:, due (.*?))?(?: \(high priority\))?$/);
      if (!m) return `- ${a.replace(/\*\*/g, '').replace(/^\[[ x]\]\s*/, '')}`;
      const task = m[1].replace(/\.$/, '');
      return `- ${m[2]}: ${task}${m[3] ? ` (${m[3]})` : ''}`;
    });
  const shortTitle = title.replace(/^[^:]+:\s*/, '') || title;
  const openQ = (sections['Open questions'] || []).slice(0, 2).map((q) => q.replace(/\s*To be decided.*$/, ''));
  const build = (acts, decs) => {
    const body = [
      greet,
      '',
      `Thanks for your time at ${/meeting|notes/i.test(shortTitle) ? 'the meeting' : `the ${shortTitle} meeting`}. Here's a quick recap so we're all on the same page.`,
    ];
    if (decs.length) body.push('', 'What we agreed:', ...decs);
    if (acts.length) body.push('', 'Next steps:', ...acts);
    if (openQ.length) body.push('', `Still open: ${openQ.join(' ')}`);
    body.push(
      '',
      next
        ? `We meet again ${next.charAt(0).toLowerCase() + next.slice(1)}. Shout if I've missed anything before then.`
        : "Shout if I've missed anything.",
    );
    body.push('', 'Thanks,', org || 'The organiser');
    return body.join('\n');
  };
  // Stay under 220 words: trim the longest lists first.
  let acts = actions;
  let decs = decisions;
  let text = build(acts, decs);
  while (text.split(/\s+/).length > 215 && (acts.length > 3 || decs.length > 3)) {
    if (decs.length >= acts.length && decs.length > 3) decs = decs.slice(0, -1);
    else acts = acts.slice(0, -1);
    text = build(acts, decs);
  }
  return { subject: `Recap and next steps: ${title}`.slice(0, 140), body: text };
}

// ---------- Ask about the meeting ----------
const KB = {
  'weekly-ops': [
    [
      /van|vehicle|cousin|forty|40,?000|thirty-five|35,?000/i,
      "Simone agreed to a third van for the 13th and 14th as long as it costs under forty thousand. Dwayne said his cousin rents one for about thirty-five thousand for two days, and he'll confirm with him by Friday.",
    ],
    [
      /pre-?order|cut-?off|close|deadline|february 10|feb 10|10th|banner|instagram/i,
      'Online pre-orders close on February 10th at midnight. Keisha suggested it because last year people kept ordering until the 13th and the shop ran out of red roses; Simone agreed, and Keisha will update the website banner and Instagram bio next Monday.',
    ],
    [
      /rose|stem|supplier|st\.? ann|1,?500|storage|cooler|walk-?in|barrett|lock/i,
      'Nothing is locked in yet. The St. Ann supplier says prices go up twenty percent in February and ordering 1,500 stems now gets the January price, but the cooler only holds about a thousand. Simone will call Mr. Barrett about renting the walk-in next door and said not to commit to 1,500 until storage is sorted.',
    ],
    [
      /bouquet|cheap|student|budget|four thousand|4,?000/i,
      "Keisha suggested a cheaper bouquet at around four thousand dollars, since a lot of students asked for one last year. Simone liked the idea and asked Keisha to bring two options with prices and photos to next week's meeting.",
    ],
    [
      /card|terminal|machine|bank|payment|transfer/i,
      'Andre raised that the card machine keeps dropping its connection, which would be a problem on a busy day. Simone asked him to call the bank about a backup terminal and said the bank transfer details should go on the counter sign too.',
    ],
    [
      /rain|flood|spanish town|route|road/i,
      'Dwayne warned that the Spanish Town road floods if it rains on the 14th; they lost two hours there last year. Simone decided to plan Spanish Town deliveries for the morning and asked Dwayne to sort the routes.',
    ],
    [
      /hir|staff|extra hands|help|people for/i,
      "That isn't decided yet. When Keisha asked about extra hands for the 13th and 14th, Simone said they'll decide once they see pre-order numbers at the end of January.",
    ],
    [/next meeting|meet again|when.*meet|tuesday/i, 'They meet again at the same time next Tuesday, 9 AM.'],
    [
      /deliver|last year/i,
      "Last year they had two vans and were still delivering at nine at night, according to Dwayne. This year they're adding a third van for the 13th and 14th and running Spanish Town deliveries in the morning.",
    ],
    [
      /who.*(do|doing|owner|responsible)|action|task|to-?do/i,
      "Dwayne confirms the van by Friday and sorts the routes; Keisha updates the website banner and Instagram bio next Monday and brings two cheaper bouquet options to next week's meeting; Simone calls Mr. Barrett about the walk-in; Andre calls the bank about a backup terminal.",
    ],
  ],
  'client-kickoff': [
    [
      /deposit|percent|25|card/i,
      'They agreed on a twenty-five percent deposit through card payments. Rohan said customers get a full refund if Blue Harbour cancels for weather, and deposits are kept if a customer cancels within forty-eight hours.',
    ],
    [
      /cancel|refund|48|forty-eight|weather/i,
      'If the dive centre cancels for weather, the customer gets a full refund. If a customer cancels within forty-eight hours, the deposit is kept: Natalie proposed it and Rohan agreed.',
    ],
    [
      /trip|dive|bookable|launch|scuba|course|certif/i,
      'Rohan said the morning two-tank dives, the night dive and the Discover Scuba course should be bookable online at launch. Certifications can stay on WhatsApp for now.',
    ],
    [
      /space|capacity|boat|twelve|12|full/i,
      "Natalie asked for the site to show how many spaces are left, since the boat takes twelve divers. Taje said that's doable.",
    ],
    [
      /proposal|price|cost|timeline|thursday|quote/i,
      "Taje will send a proposal with the timeline and price by Thursday, and they'll go through it together next Wednesday.",
    ],
    [
      /photo|description|natalie.*send|content/i,
      "Natalie said she'll send Taje the photos and trip descriptions tomorrow.",
    ],
    [
      /spanish|language|latin/i,
      "That's still open. Rohan asked whether they need Spanish because they get a lot of guests from Latin America in summer; Taje suggested parking it and pricing it as an option in the proposal.",
    ],
    [
      /whatsapp|problem|why|goal|current/i,
      'Right now people book on WhatsApp and the team loses track, so Rohan wants online booking with deposits.',
    ],
    [/next meeting|meet again|when.*meet|wednesday/i, 'They meet again next Wednesday to go through the proposal.'],
    [
      /who.*(do|doing|owner|responsible)|action|task|to-?do/i,
      'Taje sends the proposal with timeline and price by Thursday, including Spanish as a priced option, and Natalie sends the photos and trip descriptions tomorrow.',
    ],
  ],
};
const FALLBACK = {
  'weekly-ops':
    "That wasn't discussed in this meeting. The team covered the third van, the February 10th pre-order cutoff, the rose order and cold storage, a cheaper bouquet, the card machine, Spanish Town deliveries and extra staff.",
  'client-kickoff':
    "That wasn't discussed in this meeting. The kickoff covered which trips are bookable, spaces left on the boat, deposits and cancellations, the proposal and whether the site needs Spanish.",
};

const STOP = new Set(
  'a an and are as at be but by can did do does for from has have how i if in is it its me my no not of on or our so that the their them then there these they this to was we were what when where which who why will with you your about agree agreed said say discuss discussed meeting'.split(
    ' ',
  ),
);
const tok = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/(ing|ed)$/, '').replace(/(?<!s)s$/, ''));

function ask(body) {
  const content = String(body.messages?.[body.messages.length - 1]?.content || '');
  const transcript = (content.match(/<transcript>\n([\s\S]*?)\n<\/transcript>/) || [])[1] || '';
  const question = (content.match(/Question:\s*([\s\S]*)$/) || [])[1]?.trim() || '';
  const id = whichSample(transcript);
  if (id) {
    const hit = KB[id].find(([re]) => re.test(question));
    return hit ? hit[1] : FALLBACK[id];
  }
  const q = new Set(tok(question));
  if (!q.size)
    return 'Could you ask that a little more specifically? For example, what was decided about a topic, or who is doing what.';
  const lines = parseLines(transcript);
  const scored = lines
    .map((l, i) => ({ l, i, score: tok(l.text).filter((w) => q.has(w)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, 2)
    .sort((a, b) => a.i - b.i);
  if (!scored.length) return "That wasn't discussed in this meeting, as far as the transcript shows.";
  const quote = (x) => {
    const t = x.l.text.length > 220 ? `${x.l.text.slice(0, 217)}…` : x.l.text;
    return x.l.speaker ? `${x.l.speaker} said: "${t}"` : `The transcript says: "${t}"`;
  };
  return `${scored.map(quote).join(' Later, ').replace(' Later, The transcript says', ' It also says')} (Sample mode: this answer quotes the closest lines of the transcript.)`;
}

// ---------- Entry point ----------
function respond(body) {
  const schema = body.output_config?.format?.schema;
  const content = String(body.messages?.[0]?.content || '');
  if (schema?.properties?.action_items) {
    const transcript = (content.match(/<transcript>\n([\s\S]*?)\n<\/transcript>/) || [])[1] || content;
    const given = (content.match(/^Meeting title given by the user: (.*)$/m) || [])[1] || '';
    const id = whichSample(transcript);
    if (id) {
      const notes = clone(SAMPLE_NOTES[id]);
      if (given) notes.title = given;
      return { json: notes };
    }
    return { json: genericNotes(transcript, given.trim()) };
  }
  if (schema?.properties?.subject) {
    const md = (content.match(/<notes>\n([\s\S]*?)\n<\/notes>/) || [])[1] || content;
    const sender = (String(body.system || '').match(/after a meeting, from (.*?)\. Thank people/) || [])[1] || '';
    return { json: followUp(md, sender === 'the organiser' ? '' : sender) };
  }
  return { text: ask(body) };
}

module.exports = { respond, SAMPLE_NOTES };
