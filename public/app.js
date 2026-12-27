/**
 * Looks up an element of this page by id (every id used here is in the page).
 * @param {string} id
 * @returns {HTMLElement}
 */
const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
/** The same for an <input>. @param {string} id */
const $input = (id) => /** @type {HTMLInputElement} */ ($(id));
/** The same for a <textarea>. @param {string} id */
const $area = (id) => /** @type {HTMLTextAreaElement} */ ($(id));
/** The same for a <button>. @param {string} id */
const $button = (id) => /** @type {HTMLButtonElement} */ ($(id));
/** @param {unknown} s */
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
/** @param {string} iso */
const ago = (iso) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 1
    ? 'just now'
    : m < 60
      ? `${m}m ago`
      : m < 1440
        ? `${Math.round(m / 60)}h ago`
        : `${Math.round(m / 1440)}d ago`;
};
/** @param {string} n */
const initials = (n) =>
  n
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
/** The element an event happened on. @param {Event} e */
const targetOf = (e) => /** @type {HTMLElement} */ (e.target);
/**
 * The nearest element matching `selector` from where an event happened, or null.
 * @param {Event} e
 * @param {string} selector
 */
const closestTo = (e, selector) => /** @type {HTMLElement | null} */ (targetOf(e).closest(selector));

/**
 * One row of "Past meetings" (/api/meetings).
 * @typedef {{ id: string, title: string, createdAt: string, actions: number, open: number, source: string }} MeetingRow
 */

let maxChars = 60000;
/** @type {string | undefined} */
let tab = 'paste';
/** @type {Meeting | null} */
let current = null;
let busy = false;

/**
 * @template T  the answer's shape (from the type on the variable it is saved in)
 * @param {string} url
 * @param {RequestInit} [o]
 * @returns {Promise<T>}
 */
async function api(url, o = {}) {
  const res = await fetch(
    url,
    o.body instanceof FormData ? o : { ...o, headers: { 'Content-Type': 'application/json' } },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// ---------- Input ----------
$('tabs').addEventListener('click', (e) => {
  const b = closestTo(e, 'button');
  if (!b) return;
  tab = b.dataset.t;
  $('tabs')
    .querySelectorAll('button')
    .forEach((x) => x.classList.toggle('active', x === b));
  document.querySelectorAll('.tab-body').forEach((node) => {
    const el = /** @type {HTMLElement} */ (node);
    el.hidden = el.dataset.t !== tab && !(tab === 'dictate' && el.dataset.t === 'paste');
  });
  $button('go').hidden = tab === 'upload';
});
const meter = () => {
  const n = $area('transcript').value.length;
  $('chars').textContent = n.toLocaleString();
  // The counter sits inside its label.
  /** @type {HTMLElement} */ ($('chars').parentElement).classList.toggle('over', n > maxChars);
};
$area('transcript').addEventListener('input', meter);

$button('go').addEventListener('click', () => {
  const transcript = $area('transcript').value.trim();
  if (transcript.length < 80) return showError('Paste a transcript first (or try a sample).');
  summarize(
    { body: JSON.stringify({ transcript, title: $input('title').value }) },
    $input('title').value || 'your meeting',
  );
});

const drop = $('drop');
['dragenter', 'dragover'].forEach((t) =>
  drop.addEventListener(t, (e) => {
    e.preventDefault();
    drop.classList.add('over');
  }),
);
['dragleave', 'drop'].forEach((t) =>
  drop.addEventListener(t, (e) => {
    e.preventDefault();
    drop.classList.remove('over');
  }),
);
drop.addEventListener('drop', (e) => {
  const f = e.dataTransfer?.files[0];
  if (f) sendFile(f);
});
drop.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $input('file').click();
});
$input('file').addEventListener('change', () => {
  const f = $input('file').files?.[0];
  if (f) sendFile(f);
  $input('file').value = '';
});
/** @param {File} f */
function sendFile(f) {
  const fd = new FormData();
  fd.append('title', $input('title').value);
  fd.append('file', f);
  summarize({ body: fd }, f.name);
}

/**
 * @param {RequestInit} o  the request body (JSON text or a FormData upload)
 * @param {string} label  what the loading message says is being read
 */
async function summarize(o, label) {
  if (busy) return;
  busy = true;
  $button('go').disabled = true;
  $('result').innerHTML =
    `<div class="loading"><div class="msg"><span class="spinner dark"></span> Reading ${esc(label)}…</div>
    <div class="skeleton" style="height:32px;width:55%"></div><div class="skeleton" style="height:80px"></div>
    <div class="skeleton" style="height:60px"></div><div class="skeleton" style="height:160px"></div>
    <p class="muted small">An hour-long meeting takes around 20 seconds.</p></div>`;
  try {
    /** @type {{ meeting: Meeting, duplicate?: boolean }} */
    const { meeting, duplicate } = await api('/api/summarize', { method: 'POST', ...o });
    if (duplicate && window.uiToast) window.uiToast('Already summarized: showing the saved notes, no duplicate added.');
    current = meeting;
    render();
    loadHistory();
  } catch (e) {
    showError(/** @type {Error} */ (e).message);
  } finally {
    busy = false;
    $button('go').disabled = false;
  }
}
/** @param {string} msg */
function showError(msg) {
  $('result').innerHTML = `<div class="error-banner">⚠️ ${esc(msg)}</div>`;
}

// ---------- Dictation (Web Speech API) ----------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
/** @type {SpeechListener | null} */
let rec = null;
$button('mic').addEventListener('click', () => {
  if (!SR) {
    $('micHint').textContent = 'This browser cannot do dictation. Try Chrome or Edge, or paste a transcript.';
    return;
  }
  if (rec) {
    rec.stop();
    return;
  }
  rec = new SR();
  rec.continuous = true;
  rec.interimResults = false;
  rec.lang = navigator.language || 'en-US';
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++)
      if (e.results[i].isFinal) {
        const t = $area('transcript');
        t.value += (t.value && !t.value.endsWith('\n') ? ' ' : '') + e.results[i][0].transcript.trim();
        meter();
      }
  };
  rec.onend = () => {
    rec = null;
    $button('mic').classList.remove('live');
    $('micHint').textContent = 'Stopped. Tap again to keep going, then press Summarize.';
  };
  rec.onerror = (e) => {
    $('micHint').textContent =
      e.error === 'not-allowed' ? 'Microphone access was blocked.' : `Dictation stopped (${e.error}).`;
  };
  rec.start();
  $button('mic').classList.add('live');
  $('micHint').textContent = 'Listening… tap again to stop.';
});

// ---------- Notes ----------
function render() {
  // render() only runs with a meeting on screen.
  const m = /** @type {Meeting} */ (current);
  const n = m.notes;
  const open = n.actions.filter((a) => !a.done).length;
  /** @param {string[]} items @param {string} [cls] */
  const ul = (items, cls = '') => `<ul class="${cls}">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
  $('result').innerHTML = `
    <div class="notes-head">
      <div>
        <span class="lbl">${esc(new Date(m.createdAt).toLocaleString())} · ${esc(m.source)} · ${m.words.toLocaleString()} words</span>
        <h2>${esc(m.title)}</h2>
        <div class="people">${n.attendees.map((a) => `<span class="avatar"><i>${esc(initials(a))}</i>${esc(a)}</span>`).join('')}</div>
      </div>
      <div class="head-actions">
        <button class="btn small secondary" id="copyMd">Copy notes</button>
        <a class="btn small ghost" href="/api/meetings/${m.id}.md">⬇ Markdown</a>
        <button class="btn small ghost" id="del" title="Delete">🗑</button>
      </div>
    </div>
    <div class="summary">${esc(n.summary)}</div>
    <div class="stats">
      <div class="stat"><b>${n.decisions.length}</b><span>Decisions</span></div>
      <div class="stat"><b>${open}<small class="muted" style="font-size:14px"> / ${n.actions.length}</small></b><span>Open actions</span></div>
      <div class="stat"><b>${n.openQuestions.length}</b><span>Open questions</span></div>
    </div>
    ${
      n.actions.length
        ? `<div class="sec"><h3>✅ Action items</h3><ul class="actions">${n.actions
            .map(
              (a, i) => `
      <li class="action ${a.done ? 'done' : ''}">
        <input type="checkbox" data-i="${i}" ${a.done ? 'checked' : ''} aria-label="Done" />
        <div><div class="task">${esc(a.task)}</div><div class="meta"><span>👤 ${esc(a.owner)}</span>${a.due ? `<span>📅 ${esc(a.due)}</span>` : ''}</div></div>
        <span class="prio ${a.priority}">${a.priority}</span>
      </li>`,
            )
            .join('')}</ul></div>`
        : ''
    }
    ${n.decisions.length ? `<div class="sec"><h3>🤝 Decisions</h3><ul class="decisions">${n.decisions.map((d) => `<li>${esc(d.decision)}${d.owner ? ` <span class="muted">· ${esc(d.owner)}</span>` : ''}</li>`).join('')}</ul></div>` : ''}
    ${n.keyPoints.length ? `<div class="sec"><h3>💡 Key points</h3>${ul(n.keyPoints)}</div>` : ''}
    <div class="two">
      ${n.openQuestions.length ? `<div class="sec"><h3>❓ Open questions</h3>${ul(n.openQuestions)}</div>` : ''}
      ${n.risks.length ? `<div class="sec"><h3>⚠️ Risks</h3>${ul(n.risks)}</div>` : ''}
    </div>
    ${n.nextMeeting ? `<div class="next">🗓 Next meeting: ${esc(n.nextMeeting)}</div>` : ''}
    <div class="panel-box">
      <div class="lbl">Follow-up email</div>
      <div class="ask"><input class="field-input" id="sender" placeholder="Your name (for the sign-off)" maxlength="60" /><button class="btn small" id="follow">Draft email</button></div>
      <div id="email"></div>
    </div>
    <div class="panel-box">
      <div class="lbl">Ask about this meeting</div>
      <form class="ask" id="askForm"><input id="q" maxlength="500" placeholder="e.g. What did we agree about the third van?" /><button class="btn small" type="submit">Ask</button></form>
      <div id="answer"></div>
    </div>`;

  $('result')
    .querySelectorAll('.action input')
    .forEach((node) => {
      const cb = /** @type {HTMLInputElement} */ (node);
      cb.addEventListener('change', async () => {
        const i = Number(cb.dataset.i);
        try {
          await api(`/api/meetings/${m.id}/actions/${i}`, {
            method: 'PATCH',
            body: JSON.stringify({ done: cb.checked }),
          });
          m.notes.actions[i].done = cb.checked;
          render();
          loadHistory();
        } catch (e) {
          cb.checked = !cb.checked;
          alert(/** @type {Error} */ (e).message);
        }
      });
    });
  $('copyMd').onclick = async () => {
    /** @type {{ markdown: string }} */
    const { markdown } = await api(`/api/meetings/${m.id}`);
    await navigator.clipboard.writeText(markdown).catch(() => {});
    $('copyMd').textContent = 'Copied ✓';
    setTimeout(() => {
      if ($('copyMd')) $('copyMd').textContent = 'Copy notes';
    }, 1500);
  };
  $('del').onclick = async () => {
    if (!confirm('Delete these notes?')) return;
    await api(`/api/meetings/${m.id}`, { method: 'DELETE' });
    current = null;
    $('result').innerHTML =
      '<div class="empty-state big"><div class="icon">✦</div><strong>Notes deleted</strong></div>';
    loadHistory();
  };
  $('follow').onclick = async () => {
    const btn = $button('follow');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>';
    try {
      /** @type {{ subject: string, body: string }} */
      const e = await api(`/api/meetings/${m.id}/followup`, {
        method: 'POST',
        body: JSON.stringify({ sender: $input('sender').value }),
      });
      $('email').innerHTML =
        `<pre><b>Subject:</b> ${esc(e.subject)}\n\n${esc(e.body)}</pre><button class="btn small secondary" id="copyEmail">Copy email</button>`;
      $('copyEmail').onclick = () =>
        navigator.clipboard.writeText(`Subject: ${e.subject}\n\n${e.body}`).then(() => {
          $('copyEmail').textContent = 'Copied ✓';
        });
    } catch (err) {
      $('email').innerHTML = `<div class="error-banner">⚠️ ${esc(/** @type {Error} */ (err).message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Draft email';
    }
  };
  $('askForm').onsubmit = async (e) => {
    e.preventDefault();
    const q = $input('q').value.trim();
    if (!q) return;
    $('answer').innerHTML = '<div class="msg"><span class="spinner dark"></span></div>';
    try {
      /** @type {{ answer: string }} */
      const { answer } = await api(`/api/meetings/${m.id}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: q }),
      });
      $('answer').innerHTML = `<div class="answer">${esc(answer)}</div>`;
    } catch (err) {
      $('answer').innerHTML = `<div class="error-banner">⚠️ ${esc(/** @type {Error} */ (err).message)}</div>`;
    }
  };
}

// ---------- History & samples ----------
async function loadHistory() {
  try {
    /** @type {{ meetings: MeetingRow[] }} */
    const { meetings } = await api('/api/meetings');
    $('history').innerHTML = meetings.length
      ? meetings
          .map(
            (m) => `<li data-id="${m.id}" class="${current?.id === m.id ? 'active' : ''}">
      <span class="t">${esc(m.title)}</span>
      <span class="muted small">${ago(m.createdAt)} · ${m.open} of ${m.actions} actions open</span></li>`,
          )
          .join('')
      : '<li class="empty-state small"><span>Summaries you make show up here.</span></li>';
  } catch (e) {
    $('history').innerHTML = `<li class="error-banner">⚠️ ${esc(/** @type {Error} */ (e).message)}</li>`;
  }
}
$('history').addEventListener('click', async (e) => {
  const li = closestTo(e, 'li[data-id]');
  if (!li) return;
  try {
    /** @type {{ meeting: Meeting }} */
    const answer = await api(`/api/meetings/${li.dataset.id}`);
    current = answer.meeting;
    render();
    loadHistory();
  } catch (err) {
    showError(/** @type {Error} */ (err).message);
  }
});

async function init() {
  /** @type {{ maxChars?: number, model?: string, samples: { id: string, label: string, title: string }[] }} */
  const meta = await api('/api/meta').catch(() => ({ samples: [] }));
  if (meta.maxChars) {
    maxChars = meta.maxChars;
    $('max').textContent = maxChars.toLocaleString();
  }
  $('samples').innerHTML = meta.samples
    .map((s) => `<button class="chip" data-id="${s.id}">${esc(s.label)}</button>`)
    .join('');
  $('samples').addEventListener('click', async (e) => {
    const b = closestTo(e, '.chip');
    if (!b) return;
    /** @type {{ title: string, transcript: string, file: string }} */
    const s = await api(`/api/samples/${b.dataset.id}`);
    $input('title').value = s.title;
    $area('transcript').value = s.transcript;
    meter();
    /** @type {HTMLElement} */ ($('tabs').querySelector('[data-t=paste]')).click();
    summarize({ body: JSON.stringify({ transcript: s.transcript, title: s.title, source: s.file }) }, s.title);
  });
  loadHistory();
}
init();
