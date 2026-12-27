// Sample-mode answers for "Ask about this meeting": hand-written answers for the two built-in
// samples, and the closest transcript lines for any other meeting.
const { parseLines, whichSample } = require('./transcript');

// ---------- Ask about the meeting ----------
/** @type {Record<string, Array<[RegExp, string]>>} */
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

/** The words of a text that carry meaning, roughly stemmed. @param {unknown} s */
const tok = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => w.replace(/(ing|ed)$/, '').replace(/(?<!s)s$/, ''));

/**
 * @param {ClaudeRequest} body
 * @returns {string}
 */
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
  /** @param {{ l: TranscriptLine }} x */
  const quote = (x) => {
    const t = x.l.text.length > 220 ? `${x.l.text.slice(0, 217)}…` : x.l.text;
    return x.l.speaker ? `${x.l.speaker} said: "${t}"` : `The transcript says: "${t}"`;
  };
  return `${scored.map(quote).join(' Later, ').replace(' Later, The transcript says', ' It also says')} (Sample mode: this answer quotes the closest lines of the transcript.)`;
}

module.exports = { KB, FALLBACK, STOP, tok, ask };
