// Reading a meeting transcript in sample mode: spotting the two built-in samples and splitting the
// text into speaker lines.
/**
 * Which built-in sample a transcript is, or null.
 * @param {unknown} text
 * @returns {'weekly-ops' | 'client-kickoff' | null}
 */
function whichSample(text) {
  const t = String(text || '');
  if (/third van/i.test(t) && /pre-orders?/i.test(t) && /Simone/.test(t) && /Mr\. Barrett/.test(t)) return 'weekly-ops';
  if (/Blue Harbour Dive Centre/i.test(t) && /Rohan/.test(t) && /Discover Scuba/i.test(t)) return 'client-kickoff';
  return null;
}

/**
 * @param {unknown} transcript
 * @returns {TranscriptLine[]}
 */
function parseLines(transcript) {
  /** @type {TranscriptLine[]} */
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

module.exports = { whichSample, parseLines };
