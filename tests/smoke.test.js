// End-to-end smoke test for this app against a fake Claude API and a Postgres test database.
// Run: TEST_DATABASE_URL=postgres://user:pass@localhost:5432/aip_test npm test
// (skipped when TEST_DATABASE_URL is not set; CI provides a Postgres service).
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { SKIP, req, exportsVercelApp, setup } = require('./helpers');

test('exports its Express app and does not listen when VERCEL is set', () => {
  assert.equal(exportsVercelApp(), 'app');
});

describe('Meeting notes', { skip: SKIP }, () => {
  /** @type {Awaited<ReturnType<typeof setup>>} */
  let h;
  /** @type {number} */
  let P;
  before(async () => {
    h = await setup();
    ({ port: P } = await h.startApp());
  });
  after(() => h && h.stop());

  test('serves its page, base.css, app.js and /health', async () => {
    const page = await req(P, '/');
    assert.equal(page.status, 200);
    assert.match(page.data, /<!DOCTYPE html>/);
    assert.match(page.data, /Designed and Developed by <strong>Tajé Pierre André Thomas<\/strong>/);
    assert.equal((await req(P, '/base.css')).status, 200);
    assert.equal((await req(P, '/app.js')).status, 200);
  });

  test('a Zoom/Teams VTT upload is cleaned into speaker lines and summarized', async () => {
    const sample = await req(P, '/api/samples/client-kickoff');
    const fd = new FormData();
    fd.append('file', new Blob([sample.data.transcript]), 'kickoff.vtt');
    const r = await req(P, '/api/summarize', { method: 'POST', form: fd });
    assert.equal(r.status, 200);
    assert.doesNotMatch(r.data.meeting.transcript, /-->|WEBVTT/);
    assert.match(r.data.meeting.transcript.split('\n')[0], /^[^:]+: /);
  });

  test('action items cleaned, follow-up email, questions and markdown', async () => {
    const sample = await req(P, '/api/samples/weekly-ops');
    h.mock.overrides.push(() => ({
      action_items: [
        { task: 'Confirm van', owner: 'Dwayne', due: 'Friday', priority: 'urgent' },
        { task: '', owner: '', due: '', priority: 'low' },
      ],
    }));
    const r = await req(P, '/api/summarize', {
      method: 'POST',
      body: { transcript: sample.data.transcript, title: 'Ops' },
    });
    assert.equal(r.status, 200);
    const { id, notes } = r.data.meeting;
    assert.equal(notes.actions.length, 1);
    assert.equal(notes.actions[0].priority, 'medium');
    assert.equal((await req(P, '/api/summarize', { method: 'POST', body: { transcript: 'too short' } })).status, 400);
    const done = await req(P, `/api/meetings/${id}/actions/0`, { method: 'PATCH', body: { done: true } });
    assert.equal(done.data.action.done, true);
    const md = await req(P, `/api/meetings/${id}.md`);
    assert.equal(md.status, 200);
    assert.match(md.data, /Confirm van/);
    const f = await req(P, `/api/meetings/${id}/followup`, { method: 'POST', body: { sender: 'Simone' } });
    assert.ok(f.data.subject && f.data.body);
    const ask = await req(P, `/api/meetings/${id}/ask`, { method: 'POST', body: { question: 'Who has the van?' } });
    assert.ok(ask.data.answer);
  });

  test('the same transcript twice never makes a duplicate', async () => {
    const t = (await req(P, '/api/samples/weekly-ops')).data.transcript;
    const n = (await req(P, '/api/meetings')).data.meetings.length;
    const m = await req(P, '/api/summarize', { method: 'POST', body: { transcript: t, title: 'Ops' } });
    assert.equal(m.data.duplicate, true);
    assert.equal((await req(P, '/api/meetings')).data.meetings.length, n);
  });

  test('reports meetings to the dashboard (shared database)', async () => {
    const events = await h.dashboardEvents('meeting-notes', { min: 2 });
    assert.ok(events.filter((e) => e.type === 'meeting_summarized').length >= 2);
  });

  test('every Claude request used the configured model', () => {
    assert.ok(h.mock.calls.length >= 3);
    assert.ok(h.mock.calls.every((c) => c.body.model === 'claude-sonnet-5-5'));
  });
});
