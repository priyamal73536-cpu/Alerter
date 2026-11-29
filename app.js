/* ALERTER — Pure Frontend AI Lifecycle Tracker (Zero-Server Client-Side BYOK) */
const $ = s => document.querySelector(s), DAY = 864e5;
const P = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const F = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diff = (a, b) => Math.round((b - a) / DAY);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = s => P(s).toLocaleDateString('en', { month: 'short', day: 'numeric' });

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

let S, C = { name: 'Piyush', dp: '', mode: 'hybrid', wa_number: '', wa_verified: false, ig_username: '', ig_verified: false }, idx = 0, ctx, lastText = '', pendingOTP = {};

/* ---------- Zero-Retention Volatile Key Vault (Never touches disk/localStorage) ---------- */
const getVault = () => { try { return JSON.parse(sessionStorage.getItem('alerter-vault') || '{}'); } catch (e) { return {}; } };
const setVault = v => { try { sessionStorage.setItem('alerter-vault', JSON.stringify(v)); } catch (e) {} };
const wipeVault = () => { try { sessionStorage.removeItem('alerter-vault'); } catch (e) {} };
window.addEventListener('pagehide', wipeVault);
window.addEventListener('beforeunload', wipeVault);

const today = () => S.settings.simDate ? P(S.settings.simDate) : P(F(new Date()));
const addDays = n => { const d = today(); d.setDate(d.getDate() + n); return F(d); };

/* ---------- Offline Smart Templates ---------- */
const TPL = {
  dl: { re: /licen|sarathi|\bdl\b|rto|driv/i, title: 'Driving License', url: 'https://sarathi.parivahan.gov.in', steps: [['LL Application & Test', 3], ['Learner License Issued', 5], ['Eligible for DL Test', 35], ['Fill DL Application Form', 37], ['Book RTO Slot', 40], ['Permanent DL Issued', 60]] },
  exam: { re: /exam|admit|hall|result/i, title: 'Exam', url: '', steps: [['Download admit card', 3], ['Exam day', 10], ['Result declared', 40], ['Document verification', 55]] },
  trip: { re: /train|ticket|pnr|flight|boarding|bus/i, title: 'Trip', url: 'https://www.irctc.co.in', steps: [['Chart preparation', 1], ['Boarding & travel day', 2], ['Destination arrival', 3]] },
  any: { re: /./, title: 'New goal', url: '', steps: [['Review document', 1], ['Take action', 7], ['Completed', 14]] }
};

function template(name) {
  const t = Object.values(TPL).find(t => t.re.test(name || '')) || TPL.any;
  return { title: t.title, start: F(today()), pre: '2,1', milestones: t.steps.map(([title, o]) => ({ title, date: addDays(o), url: t.url })) };
}

function sample() {
  const o = n => { const d = P(F(new Date())); d.setDate(d.getDate() + n); return F(d); }, L = TPL.dl.url;
  return {
    settings: { muted: false, simDate: '', grace: 1 }, fired: [], lifecycles: [
      { id: 'dl', title: 'Driving License', start: o(-35), pre: [2, 1], milestones: [
        { id: 'a', title: 'LL Application & Test', date: o(-25), url: L },
        { id: 'b', title: 'Learner License Issued', date: o(-18), url: L },
        { id: 'c', title: 'Eligible for DL Test', date: o(2), url: L },
        { id: 'd', title: 'Fill DL Application Form', date: o(5), url: L },
        { id: 'e', title: 'Book RTO Slot', date: o(9), url: L },
        { id: 'f', title: 'Permanent DL Issued', date: o(25), url: L }] },
      { id: 'pp', title: 'Passport Renewal', start: o(-5), pre: [2, 1], milestones: [
        { id: 'a', title: 'Submit application', date: o(4), url: 'https://passportindia.gov.in' },
        { id: 'b', title: 'Police verification', date: o(18), url: 'https://passportindia.gov.in' },
        { id: 'c', title: 'Passport dispatched', date: o(35), url: 'https://passportindia.gov.in' }] }
    ]
  };
}

/* ---------- Client-Side Persistence ---------- */
function load() {
  try { C = { ...C, ...JSON.parse(localStorage.getItem('alerter-cfg')) }; } catch (e) {}
  try { S = JSON.parse(localStorage.getItem('alerter')); } catch (e) {}
  if (!S || !S.lifecycles) S = sample();
  S.settings = { muted: false, simDate: '', grace: 1, ...S.settings };
}
function save() {
  try { localStorage.setItem('alerter', JSON.stringify(S)); } catch (e) {}
  try { localStorage.setItem('alerter-cfg', JSON.stringify(C)); } catch (e) {}
}

/* ---------- Lifecycle Progress Math ---------- */
function seg(lc, i) {
  const ms = lc.milestones, prev = P(i ? ms[i - 1].date : lc.start), due = P(ms[i].date);
  return Math.min(1, Math.max(0, diff(prev, today()) / Math.max(1, diff(prev, due))));
}
function info(lc) {
  const t = today(), g = S.settings.grace, ms = lc.milestones;
  ms.forEach(m => m.done = !!m.ack || diff(P(m.date), t) > g);
  const i = ms.findIndex(m => !m.done);
  if (i < 0) return { i: ms.length, complete: true, overall: 100 };
  const frac = seg(lc, i);
  return { i, m: ms[i], left: diff(t, P(ms[i].date)), frac, overall: Math.round((i + frac) / ms.length * 100) };
}

/* ---------- UI Rendering ---------- */
function paintAvatar() {
  const ini = (C.name || 'P').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'P';
  const h = C.dp ? `<img src="${esc(C.dp)}" alt="">` : esc(ini);
  $('#avatar').innerHTML = h; $('#d-av').innerHTML = h;
}
function render() {
  if (idx >= S.lifecycles.length) idx = Math.max(0, S.lifecycles.length - 1);
  const lc = S.lifecycles[idx], card = $('#card');
  $('#dots').innerHTML = S.lifecycles.length > 1 ? S.lifecycles.map((l, k) => `<button class="dot ${k === idx ? 'on' : ''}" data-k="${k}" title="${esc(l.title)}"></button>`).join('') : '';
  $('#lc-title').textContent = lc ? lc.title : 'No lifecycles yet';
  if (!lc) { $('#stepper').innerHTML = ''; $('#fill').style.width = 0; card.className = 'card'; card.innerHTML = '<h3>Nothing tracked yet</h3><p class="due">Upload a screenshot or create a lifecycle to start.</p>'; return; }
  const a = info(lc);
  $('#stepper').innerHTML = lc.milestones.map((m, k) => `<div class="step ${k < a.i ? 'done' : k === a.i ? 'active' : ''}">${esc(m.title)}</div>`).join('');
  $('#fill').style.width = a.overall + '%';
  if (a.complete) { card.className = 'card'; card.innerHTML = `<div class="top"><span class="mon">Complete</span><button class="icon" data-del title="Delete">✕</button></div><h3>${esc(lc.title)} is finished</h3><p class="due">Every step is done. Reset sample lifecycles in Settings to test again.</p>`; return; }
  const l = a.left, maxPre = Math.max(0, ...lc.pre);
  const [pc, pt] = l < 0 ? ['p-rd', `OVERDUE BY ${-l} DAY${l === -1 ? '' : 'S'}`] : l === 0 ? ['p-am', 'DUE TODAY'] : l <= maxPre ? ['p-am', `PRE-ALERT · ${l} DAY${l === 1 ? '' : 'S'}`] : ['p-ac', `IN ${l} DAYS`];
  const up = lc.milestones.slice(a.i + 1);
  card.className = 'card' + (l >= 0 && l <= maxPre && !a.m.ack ? ' pulse' : '');
  card.innerHTML = `<div class="top"><span class="mon">Active monitor</span><span><span class="pill ${pc}">${pt}</span>
    <button class="icon" data-mute title="${S.settings.muted ? 'Unmute alarm' : 'Mute alarm'}">${S.settings.muted ? '🔕' : '🔔'}</button><button class="icon" data-del title="Delete lifecycle">✕</button></span></div>
    <h3>${esc(a.m.title)}</h3>${a.m.url ? `<a href="${esc(a.m.url)}" target="_blank" rel="noopener">${esc(a.m.url)}</a>` : ''}
    <p class="due">Due: ${a.m.date} · step progress ${Math.round(a.frac * 100)}% · overall ${a.overall}%</p>
    ${up.length ? `<div class="cap">Upcoming sub-milestones</div><div class="strip">${up.map(u => `<div class="chip"><b>${esc(u.title)}</b><span>${fmt(u.date)}</span></div>`).join('')}</div>` : ''}
    <div class="acts"><button class="btn" data-ack>Mark step done</button></div>`;
}

/* ---------- Web Audio Chime & 4 Alert Cards ---------- */
function chime() {
  if (S.settings.muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    [880, 1175, 1568].forEach((f, k) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + k * .18;
      o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .7); o.start(t); o.stop(t + .75);
    });
  } catch (e) {}
}

function payload(lc, i, trigger) {
  const m = lc.milestones[i], nx = lc.milestones[i + 1], left = diff(today(), P(m.date)), sp = Math.round(seg(lc, i) * 100), ov = info(lc).overall;
  return {
    type: 'ALERTER_ALERT_CARD', trigger, generatedFor: F(today()), lifecycle: lc.title,
    stage: { index: i + 1, total: lc.milestones.length, title: m.title, due: m.date, daysLeft: left, link: m.url || null },
    stageProgressPercent: sp, lifecycleProgressPercent: ov, next: nx ? { title: nx.title, date: nx.date } : null,
    upcoming: lc.milestones.slice(i + 1).map(u => ({ title: u.title, date: u.date })),
    text: `▲ ALERTER · ${trigger}\nGoal: ${lc.title} (${ov}%)\nStep ${i + 1}/${lc.milestones.length}: ${m.title}\nDue: ${m.date} (${left >= 0 ? left + 'd left' : Math.abs(left) + 'd overdue'})\n${m.url ? 'Portal: ' + m.url + '\n' : ''}Next: ${nx ? nx.title + ' (' + nx.date + ')' : 'Final milestone'}`
  };
}

function showPreview(p) {
  lastText = p.text;
  const badgeCls = p.trigger === 'DEADLINE' ? 'p-rd' : p.trigger === 'PRE-ALERT' ? 'p-am' : 'p-ac';
  $('#pv').innerHTML = `<button class="icon" data-pvx>✕</button>
    <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px"><span class="pill ${badgeCls}">${esc(p.trigger)}</span><span style="font-size:11px;color:var(--mut)">${p.lifecycleProgressPercent}% complete</span></div>
    <h4>${esc(p.lifecycle)} · ${esc(p.stage.title)}</h4>
    <div class="mb"><i style="width:${p.lifecycleProgressPercent}%"></i></div>
    <p>${esc(p.text)}</p>
    <div style="display:flex;gap:6px;margin-top:10px">
      <button class="btn primary sm" data-copy-card>Copy Alert Card</button>
    </div>
    <details style="margin-top:8px"><summary>Alert Card JSON Schema</summary><pre>${esc(JSON.stringify(p, null, 2))}</pre></details>`;
  $('#pv').classList.add('show');
}

function openCardsGallery() {
  const lc = S.lifecycles[idx] || sample().lifecycles[0];
  const a = info(lc), stepIdx = a.complete ? 0 : a.i;
  const presets = [
    { key: 'PRE-ALERT', tag: 'p-am', title: 'Card 1 · Pre-Alert Warning', desc: 'Fires 1–2 days before due date with chime & amber pulse.' },
    { key: 'DEADLINE', tag: 'p-rd', title: 'Card 2 · Exact Deadline Hit', desc: 'Fires on exact due date with urgent action link & alarm.' },
    { key: 'AUTO-NEXT', tag: 'p-ac', title: 'Card 3 · Auto-Progression Handover', desc: 'Fires when previous step closes and next milestone activates.' },
    { key: 'MANUAL', tag: 'p-ac', title: 'Card 4 · Live Status Summary', desc: 'On-demand progress card formatted for quick sharing.' }
  ];
  $('#cards-gallery').innerHTML = presets.map(pr => `
    <div class="gc">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span class="pill ${pr.tag}">${pr.key}</span>
        <button class="btn sm" data-fire="${pr.key}">Preview Card</button>
      </div>
      <h4>${pr.title}</h4>
      <p>${pr.desc}</p>
    </div>`).join('');
  $('#cards-gallery').querySelectorAll('[data-fire]').forEach(btn => {
    btn.onclick = () => { closeAll(); chime(); dispatch(lc, stepIdx, btn.dataset.fire, true); };
  });
  $('#m-cards').classList.add('show');
}

async function dispatch(lc, i, trigger, preview) {
  let p = payload(lc, i, trigger);
  const v = getVault();
  if (C.mode === 'hybrid' && v.groq_key) {
    try {
      const r = await fetch(GROQ_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + v.groq_key },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: 'Write a crisp 3-line deadline alert card. Plain text with date, days left, and link.' },
            { role: 'user', content: JSON.stringify({ lifecycle: p.lifecycle, trigger: p.trigger, stage: p.stage, progress: p.lifecycleProgressPercent + '%' }) }
          ]
        })
      });
      if (r.ok) {
        const j = await r.json();
        p.text = j.choices[0].message.content.trim();
        p.draftedBy = 'Groq BYOK (Client-Side)';
      }
    } catch (e) {}
  }
  toast(`${trigger} alert card generated`);
  if (preview) showPreview(p);
}

function check() {
  const t = today();
  S.lifecycles.forEach(lc => {
    info(lc); lc.milestones.forEach((m, i) => {
      if (m.done) return; const l = diff(t, P(m.date)); if (l < 0 || !(l === 0 || lc.pre.includes(l))) return;
      const k = `${lc.id}|${m.id}|${m.date}|${l}`; if (S.fired.includes(k)) return;
      S.fired.push(k); chime(); dispatch(lc, i, l === 0 ? 'DEADLINE' : 'PRE-ALERT', false);
    });
  });
  save();
}
let tt; function toast(msg, ms = 3500) { const e = $('#toast'); e.textContent = msg; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), ms); }
const tick = () => { render(); check(); render(); };

/* ---------- Client-Side 6-Digit OTP Verification Demo ---------- */
function requestOTP(channel) {
  const target = (channel === 'whatsapp' ? $('#d-wa').value : $('#d-ig').value).trim();
  if (!target) return toast(`Enter your ${channel === 'whatsapp' ? 'WhatsApp number' : 'Instagram ID'} first`);
  const code = String(Math.floor(100000 + Math.random() * 900000));
  pendingOTP[channel] = { target, code, exp: Date.now() + 300000 };
  $(channel === 'whatsapp' ? '#wa-otp-box' : '#ig-otp-box').style.display = 'flex';
  toast(`Verification Code: ${code} (enter below to verify)`, 9000);
}

function verifyOTP(channel) {
  const target = (channel === 'whatsapp' ? $('#d-wa').value : $('#d-ig').value).trim();
  const code = (channel === 'whatsapp' ? $('#wa-code').value : $('#ig-code').value).trim();
  const rec = pendingOTP[channel];
  if (!rec || rec.target !== target) return toast('Request a new code first');
  if (Date.now() > rec.exp) return toast('Code expired. Request a new one.');
  if (rec.code !== code) return toast('Invalid 6-digit code');
  delete pendingOTP[channel];
  if (channel === 'whatsapp') { C.wa_number = target; C.wa_verified = true; }
  else { C.ig_username = target; C.ig_verified = true; }
  save();
  $(channel === 'whatsapp' ? '#wa-otp-box' : '#ig-otp-box').style.display = 'none';
  paintChannelBadges();
  toast(`${channel === 'whatsapp' ? 'WhatsApp' : 'Instagram'} verified ✓`);
}

function paintChannelBadges() {
  if (!$('#wa-badge')) return;
  $('#wa-badge').textContent = C.wa_verified ? '· Verified ✓' : '· Unverified';
  $('#wa-badge').style.color = C.wa_verified ? 'var(--gn)' : 'var(--am)';
  $('#ig-badge').textContent = C.ig_verified ? '· Verified ✓' : '· Unverified';
  $('#ig-badge').style.color = C.ig_verified ? 'var(--gn)' : 'var(--am)';
}

if ($('#b-wa-otp')) $('#b-wa-otp').onclick = () => requestOTP('whatsapp');
if ($('#b-wa-ver')) $('#b-wa-ver').onclick = () => verifyOTP('whatsapp');
if ($('#b-ig-otp')) $('#b-ig-otp').onclick = () => requestOTP('instagram');
if ($('#b-ig-ver')) $('#b-ig-ver').onclick = () => verifyOTP('instagram');

/* ---------- Direct Browser-to-AI Screenshot OCR (Zero Server) ---------- */
const rowHTML = m => `<div class="er"><input class="e-t" placeholder="Step title" value="${esc(m.title)}"><input class="e-d" type="date" value="${esc(m.date)}"><input class="e-u" placeholder="Link (optional)" value="${esc(m.url)}"><button class="icon" data-rm>✕</button></div>`;
function openEditor(d, note) {
  $('#e-head').textContent = note ? 'Confirm lifecycle' : 'New lifecycle';
  $('#e-note').hidden = !note; $('#e-note').textContent = note || '';
  $('#e-title').value = d.title; $('#e-start').value = d.start; $('#e-pre').value = d.pre || '2,1';
  $('#e-rows').innerHTML = d.milestones.map(rowHTML).join(''); $('#m-edit').classList.add('show');
}
$('#e-add').onclick = () => $('#e-rows').insertAdjacentHTML('beforeend', rowHTML({ title: '', date: '', url: '' }));
/* ---------- 1-Line AI Prompt Auto-Fill (No Screenshot Needed) ---------- */
$('#e-ai').onclick = async () => {
  const promptTxt = $('#e-prompt').value.trim();
  if (!promptTxt) return toast('Write a goal first, e.g. "Passport renewal starting 10 Dec"');
  const v = getVault(), todayStr = F(today());

  if (C.mode !== 'hybrid' || !v.gemini_key) {
    const d = template(promptTxt);
    d.title = promptTxt.slice(0, 40);
    openEditor(d, 'Offline template loaded (Add Gemini BYOK key in Settings for custom AI dates & links).');
    return;
  }

  toast('AI is generating steps, dates & official links…', 30000);
  const schema = '{"title": str, "start": "YYYY-MM-DD", "milestones": [{"title": str, "date": "YYYY-MM-DD", "url": str}]}';
  try {
    const res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': v.gemini_key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Today is ${todayStr}. Create a realistic chronological milestone plan for: "${promptTxt}". Include official portal URLs where applicable (e.g. ignou.ac.in, parivahan.gov.in, irctc.co.in, passportindia.gov.in) or leave url empty. Return ONLY JSON: ${schema}` }] }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });
    if (!res.ok) throw new Error('Gemini key error (' + res.status + ')');
    const j = await res.json();
    let draft = JSON.parse(j.candidates[0].content.parts[0].text.replace(/^```(?:json)?|```$/gm, '').trim());

    if (v.groq_key) {
      try {
        const qRes = await fetch(GROQ_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + v.groq_key },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: 'Refine milestone action plans chronologically. Reply with JSON only.' },
              { role: 'user', content: `Today is ${todayStr}. Refine steps & ensure realistic dates/links (max 6 steps). Schema: ${schema}\nPlan: ${JSON.stringify(draft)}` }
            ]
          })
        });
        if (qRes.ok) draft = JSON.parse((await qRes.json()).choices[0].message.content);
      } catch (e) {}
    }

    const cleanPlan = cleanDraft(draft, todayStr);
    $('#toast').classList.remove('show');
    openEditor({ pre: '2,1', ...cleanPlan }, '✨ Auto-filled by Gemini + Groq BYOK! Review and click Save.');
  } catch (e) {
    toast(e.message);
  }
};
$('#e-save').onclick = () => {
  const ms = [...document.querySelectorAll('.er')].map(r => ({ title: r.querySelector('.e-t').value.trim(), date: r.querySelector('.e-d').value, url: r.querySelector('.e-u').value.trim() }))
    .filter(m => m.title && m.date).sort((a, b) => a.date.localeCompare(b.date)).map((m, k) => ({ ...m, id: 'm' + k }));
  const title = $('#e-title').value.trim(), start = $('#e-start').value;
  if (!title || !start || !ms.length) return toast('Add a title, a start date and at least one dated step');
  S.lifecycles.push({ id: 'l' + Date.now(), title, start, milestones: ms, pre: $('#e-pre').value.split(',').map(Number).filter(n => n >= 0) });
  idx = S.lifecycles.length - 1; save(); closeAll(); tick();
};

async function toB64(f) {
  const b = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .85).split(',')[1];
}

function cleanDraft(d, todayStr) {
  const ok = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
  const ms = (d.milestones || []).filter(m => m.title && ok(m.date)).map(m => ({ title: String(m.title).trim(), date: m.date, url: m.url || '' }));
  if (!ms.length) throw new Error('No dated steps found');
  ms.sort((a, b) => a.date.localeCompare(b.date));
  return { title: String(d.title || 'New lifecycle'), start: ok(d.start) ? d.start : todayStr, milestones: ms };
}

async function uploadSS(f) {
  if (!f || !f.type.startsWith('image/')) return toast('Choose an image file');
  let d, note = '';
  const v = getVault(), todayStr = F(today());
  if (C.mode === 'hybrid' && v.gemini_key) {
    toast('Reading screenshot directly via Client-Side BYOK AI…', 60000);
    try {
      const schema = '{"title": str, "start": "YYYY-MM-DD", "milestones": [{"title": str, "date": "YYYY-MM-DD", "url": str}]}';
      const gRes = await fetch(GEMINI_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': v.gemini_key },
        body: JSON.stringify({
          contents: [{ parts: [
            { text: `Today is ${todayStr}. Extract goal and every dated milestone from this screenshot. Return ONLY JSON: ${schema}` },
            { inline_data: { mime_type: 'image/jpeg', data: await toB64(f) } }
          ]}],
          generationConfig: { responseMimeType: 'application/json' }
        })
      });
      if (!gRes.ok) throw new Error('Gemini key rejected (' + gRes.status + ')');
      const gJson = await gRes.json();
      let draft = JSON.parse(gJson.candidates[0].content.parts[0].text.replace(/^```(?:json)?|```$/gm, '').trim());
      let source = 'Gemini (Client-Side Zero-Retention BYOK)';

      if (v.groq_key) {
        try {
          const qRes = await fetch(GROQ_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + v.groq_key },
            body: JSON.stringify({
              model: 'llama-3.3-70b-versatile',
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: 'Turn extracted deadlines into chronological action plans. Reply with JSON only.' },
                { role: 'user', content: `Today is ${todayStr}. Keep extracted dates unchanged; add missing realistic follow-up steps (max 8 total). Schema: ${schema}\nExtracted: ${JSON.stringify(draft)}` }
              ]
            })
          });
          if (qRes.ok) {
            const qJson = await qRes.json();
            draft = JSON.parse(qJson.choices[0].message.content);
            source = 'Gemini + Groq (Client-Side Zero-Retention BYOK)';
          }
        } catch (e) {}
      }
      d = { pre: '2,1', ...cleanDraft(draft, todayStr) };
      note = `Extracted with ${source}. Review dates, then create.`;
    } catch (e) {
      note = `${e.message}. `;
    }
  } else {
    note = C.mode === 'offline' ? 'Offline engine active. ' : 'Add your Gemini BYOK key in Settings for AI screenshot reading. ';
  }
  if (!d) { d = template(f.name); note += 'Loaded smart offline template — adjust dates & create.'; }
  $('#toast').classList.remove('show'); openEditor(d, note);
}

/* ---------- Drawer, Modals, Theme & Events ---------- */
function closeAll() { document.querySelectorAll('.modal.show').forEach(m => m.classList.remove('show')); $('#drawer').classList.remove('show'); $('#scrim').classList.remove('show'); }
function openDrawer() {
  const v = getVault();
  $('#d-name').value = C.name; $('#d-mode').value = C.mode;
  if ($('#d-wa')) $('#d-wa').value = C.wa_number || '';
  if ($('#d-ig')) $('#d-ig').value = C.ig_username || '';
  S.settings.grace && ($('#d-grace').value = S.settings.grace);
  $('#sim').value = F(today());
  $('#d-gem').value = ''; $('#d-groq').value = '';
  $('#d-gem').placeholder = v.gemini_key ? `••••${v.gemini_key.slice(-4)} (active in RAM)` : 'AIza… (session-only)';
  $('#d-groq').placeholder = v.groq_key ? `••••${v.groq_key.slice(-4)} (active in RAM)` : 'gsk_… (session-only)';
  paintChannelBadges();
  $('#drawer').classList.add('show'); $('#scrim').classList.add('show');
}
const setSim = v => { S.settings.simDate = v; $('#sim').value = F(today()); save(); tick(); };
document.addEventListener('click', e => {
  if (ctx && ctx.state === 'suspended') ctx.resume();
  const t = e.target.closest('button,.modal,.scrim'); if (!t) return;
  const lc = S.lifecycles[idx];
  if (t.dataset.k) { idx = +t.dataset.k; render(); }
  else if (t.hasAttribute('data-close') || t.id === 'scrim' || t.classList.contains('modal') && e.target === t) closeAll();
  else if (t.hasAttribute('data-del') && lc && confirm(`Delete “${lc.title}”?`)) { S.lifecycles.splice(idx, 1); save(); render(); }
  else if (t.hasAttribute('data-ack')) { const a = info(lc); if (a.m) a.m.ack = true; save(); tick(); toast('Step marked done — moved to next milestone!'); }
  else if (t.hasAttribute('data-mute')) { S.settings.muted = !S.settings.muted; save(); render(); }
  else if (t.hasAttribute('data-rm')) t.parentElement.remove();
  else if (t.hasAttribute('data-pvx')) $('#pv').classList.remove('show');
  else if (t.hasAttribute('data-copy-card')) { navigator.clipboard?.writeText(lastText); toast('Alert card copied!'); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
$('#b-how').onclick = () => $('#m-how').classList.add('show');
if ($('#d-cards')) $('#d-cards').onclick = () => { closeAll(); openCardsGallery(); };
$('#b-theme').onclick = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; try { localStorage.setItem('alerter-theme', n); } catch (e) {} };
$('#avatar').onclick = openDrawer;
$('#b-new').onclick = () => openEditor({ title: '', start: F(today()), pre: '2,1', milestones: [{ title: '', date: '', url: '' }] });
$('#b-ss').onclick = () => $('#ss-file').click();
$('#ss-file').onchange = e => { uploadSS(e.target.files[0]); e.target.value = ''; };
$('#send').onclick = () => { const lc = S.lifecycles[idx]; if (!lc) return toast('Add a lifecycle first'); const a = info(lc); dispatch(lc, a.complete ? lc.milestones.length - 1 : a.i, 'MANUAL', true); };
$('#d-dpb').onclick = () => $('#dp-file').click();
$('#dp-file').onchange = async e => { const f = e.target.files[0]; if (!f) return; const b = await createImageBitmap(f), k = 128 / Math.min(b.width, b.height), c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(b, (128 - b.width * k) / 2, (128 - b.height * k) / 2, b.width * k, b.height * k); C.dp = c.toDataURL('image/jpeg', .85); paintAvatar(); };

$('#d-save').onclick = () => {
  if ($('#d-wa')) { const nw = $('#d-wa').value.trim(); if (nw !== C.wa_number) { C.wa_number = nw; C.wa_verified = false; } }
  if ($('#d-ig')) { const ni = $('#d-ig').value.trim(); if (ni !== C.ig_username) { C.ig_username = ni; C.ig_verified = false; } }
  C.name = $('#d-name').value.trim(); C.mode = $('#d-mode').value;
  S.settings.grace = Math.max(0, +$('#d-grace').value || 0);

  const v = getVault();
  const gIn = $('#d-gem').value.trim(), qIn = $('#d-groq').value.trim();
  if (gIn) v.gemini_key = gIn;
  if (qIn) v.groq_key = qIn;
  setVault(v);
  $('#d-gem').value = ''; $('#d-groq').value = '';

  save(); paintAvatar(); closeAll(); tick(); toast('Saved — BYOK keys locked in volatile session RAM');
};
$('#d-clear').onclick = () => { wipeVault(); openDrawer(); toast('BYOK keys wiped from browser memory'); };
if ($('#d-reset-sample')) $('#d-reset-sample').onclick = () => { S = sample(); idx = 0; save(); closeAll(); tick(); toast('Sample lifecycles restored'); };
$('#sim').onchange = e => e.target.value && setSim(e.target.value);
$('#sim-1').onclick = () => { const d = today(); d.setDate(d.getDate() + 1); setSim(F(d)); };
$('#sim-reset').onclick = () => { S.fired = []; setSim(''); };
let dc = 0;
addEventListener('dragenter', e => { e.preventDefault(); dc++; $('#drop').classList.add('show'); });
addEventListener('dragleave', () => { if (--dc <= 0) { dc = 0; $('#drop').classList.remove('show'); } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); dc = 0; $('#drop').classList.remove('show'); uploadSS(e.dataTransfer.files[0]); });

load(); paintAvatar(); tick(); setInterval(tick, 30000);

/* ---------- Mobile Touch Swipe Gestures (Lifecycles & Drawer) ---------- */
let touchStartX = 0, touchStartY = 0;

document.addEventListener('touchstart', e => {
  if (e.touches.length !== 1) return;
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, { passive: true });

document.addEventListener('touchend', e => {
  if (!touchStartX || e.changedTouches.length !== 1) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  touchStartX = 0;
  touchStartY = 0;

  // Ignore vertical scrolls or tiny accidental taps
  if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.3) return;

  // 1. If Settings Drawer is open, swipe right to close it
  if ($('#drawer').classList.contains('show')) {
    if (dx > 60) closeAll();
    return;
  }

  // 2. Ignore swipe if any modal or horizontal sub-milestone strip is active
  if (document.querySelector('.modal.show') || e.target.closest('.strip')) return;

  // 3. Swipe Left = Next Lifecycle | Swipe Right = Previous Lifecycle
  if (S.lifecycles.length > 1) {
    if (dx < 0) idx = (idx + 1) % S.lifecycles.length;
    else idx = (idx - 1 + S.lifecycles.length) % S.lifecycles.length;
    render();
  }
}, { passive: true });