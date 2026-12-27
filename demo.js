// Sample mode for the meeting notes summarizer: answers in place of the Claude API when no API key
// is set. respond(body) gets the exact request the app would send and returns:
//   - { json } meeting_notes for "Summarize" (hand-written notes for the two built-in samples,
//     rule-based notes for any other transcript),
//   - { json } follow_up_email for "Draft email" (built from the meeting's notes),
//   - { text } for "Ask about this meeting" (answers from the transcript).
// See lib/claude.js (useDemo).

// The hand-written notes for the two built-in samples are data in sample-mode/answers.json.
const { WEEKLY_OPS, KICKOFF } = require('./sample-mode/answers.json');
const { parseLines, whichSample } = require('./sample-mode/transcript');
const { ask } = require('./sample-mode/ask');

const SAMPLE_NOTES = { 'weekly-ops': WEEKLY_OPS, 'client-kickoff': KICKOFF };
/** @template T @param {T} o @returns {T} */
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- Rule-based notes for any other transcript ----------
const DAYS = '(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)';
const MONTHS =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DUE_RE = new RegExp(
  `\\b(?:by |before |on |until )?((?:next |this )?${DAYS}(?: morning| afternoon| evening)?|tomorrow|tonight|today|end of (?:the )?(?:day|week|month)|next week|next month|${MONTHS} \\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTHS}|in (?:two|three|\\d+) (?:days|weeks))\\b`,
  'i',
);
/** @param {string} s */
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** @param {string} s */
const trimEnd = (s) =>
  s
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[,;:\s]+$/, '')
    .replace(/\s+(and|or|but|so|then)$/i, '');
/** @param {string} s */
const endDot = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);

/**
 * @param {TranscriptLine[]} lines
 * @returns {{ speaker: string, text: string }[]}
 */
function sentencesOf(lines) {
  /** @type {{ speaker: string, text: string }[]} */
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

/** @param {string} text */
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
/** @param {string} t */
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

/**
 * Rule-based notes in the meeting_notes tool's shape.
 * @param {string} transcript
 * @param {string} givenTitle
 */
function genericNotes(transcript, givenTitle) {
  const lines = parseLines(transcript);
  const sents = sentencesOf(lines);
  const people = [...new Set(lines.map((l) => l.speaker).filter(Boolean))].slice(0, 30);
  const used = new Set();
  /** @type {{ decision: string, owner: string }[]} */
  const decisions = [];
  /** @type {{ task: string, owner: string, due: string, priority: string, _i: number }[]} */
  const actions = [];
  /** @type {string[]} */
  const questions = [];
  /** @type {string[]} */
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
/** @param {string} md */
function parseMarkdown(md) {
  const lines = String(md || '').split('\n');
  const title = (lines.find((l) => l.startsWith('# ')) || '# Our meeting').slice(2).trim();
  const meta = lines.find((l) => /^_.*_$/.test(l)) || '';
  const attendees = meta.includes(' · ')
    ? meta.replace(/^_|_$/g, '').split(' · ').slice(1).join(' · ').split(/,\s*/).filter(Boolean)
    : [];
  /** @type {Record<string, string[]>} */
  const sections = {};
  /** @type {string | null} */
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

/**
 * @param {string} md  the meeting's notes as Markdown
 * @param {string} sender
 */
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
  /** @param {string[]} acts @param {string[]} decs */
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

// ---------- Entry point ----------
/**
 * @param {ClaudeRequest} body
 * @returns {SampleOutput}
 */
function respond(body) {
  const schema = /** @type {{ properties?: { action_items?: unknown, subject?: unknown } } | undefined} */ (
    body.output_config?.format?.schema
  );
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
