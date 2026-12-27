/* =========================================================
   app.js — ממשק, ניווט, שמירת התקדמות (localStorage)
   ========================================================= */
'use strict';
(function () {
  /* ---------- אחסון בטוח (file:// / מצב פרטי) ---------- */
  const KEY = 'mathStudy.v1';
  const mem = {};
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return mem.data || {}; }
  }
  let state = load();
  state.status = state.status || {};   // exId -> 'ok' | 'review'
  state.plan = state.plan || {};       // taskKey -> true
  state.mock = state.mock || {};       // mockId -> points
  state.check = state.check || {};     // checklist index -> true
  state.timer = state.timer || { left: 90 * 60, running: false, at: 0 };
  function save() {
    mem.data = state;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const LV = { basic: 'בסיסי', medium: 'בינוני', hard: 'מאתגר' };
  const TABS = [
    { id: 'overview', label: 'סקירה', ic: '⌂' },
    { id: 'plan', label: 'תוכנית לימוד', ic: '☑' },
    ...TOPICS.map(t => ({ id: t.id, label: t.short, ic: t.icon })),
    { id: 'mock', label: 'מבחן דמה', ic: '⏱' },
    { id: 'formulas', label: 'דף נוסחאות', ic: 'ƒ' }
  ];
  const filters = {}; // topicId -> filter
  const main = $('#main');

  /* ---------- תאריכים ---------- */
  const EXAM = new Date(2027, 0, 3);
  function todayStart() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function isoLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function daysLeft() { return Math.round((EXAM - todayStart()) / 86400000); }
  function countdownText() {
    const n = daysLeft();
    if (n > 1) return `עוד ${n} ימים למבחן`;
    if (n === 1) return 'המבחן מחר! 💪';
    if (n === 0) return 'היום המבחן — בהצלחה! 🍀';
    return 'המבחן מאחוריך 🎉';
  }

  /* ---------- התקדמות ---------- */
  function topicStats(t) {
    const total = t.ex.length;
    const ok = t.ex.filter(e => state.status[e.id] === 'ok').length;
    const rv = t.ex.filter(e => state.status[e.id] === 'review').length;
    return { total, ok, rv, pct: Math.round(ok / total * 100) };
  }
  function progressHTML(t) {
    const s = topicStats(t);
    return `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.pct}" aria-label="התקדמות ב${t.short}"><span style="width:${s.pct}%"></span></div>
      <div class="progress-meta"><span>הצלחתי ${s.ok} מתוך ${s.total} (${s.pct}%)</span>${s.rv ? `<span class="rv">↻ ${s.rv} לחזור</span>` : ''}</div>`;
  }

  /* ---------- טאבים ---------- */
  function renderTabs(active) {
    $('#tabs').innerHTML = TABS.map(t =>
      `<button class="tab" role="tab" type="button" data-tab="${t.id}" aria-selected="${t.id === active}"><span class="tab-ic" aria-hidden="true">${t.ic}</span>${t.label}</button>`).join('');
    const btn = $(`.tab[data-tab="${active}"]`);
    if (btn && btn.scrollIntoView) btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function prevTestNote(extra) {
    return `<div class="note" role="note">
      <h3>📒 נושא 1 במבחן: כל נושאי המבחן הקודם</h3>
      <p>לפי הלוח, <b>כל הנושאים של המבחן הקודם נכללים גם במבחן הזה</b>. האתר לא מנחש מה היה שם — המקור הכי טוב הוא <b>המחברת והמבחן הקודם</b> שלך.</p>
      <ul>
        <li>פתח את המבחן הקודם ורשום את רשימת הנושאים שהיו בו.</li>
        <li>פתור מחדש את השאלות שבהן טעית — בלי להסתכל בפתרון, ורק אחר כך בדוק.</li>
        <li>עבור במחברת על הדוגמאות שהמורה פתר בכיתה ועל דפי העבודה.</li>
        <li>משהו לא ברור? כדאי לשאול את המורה או חבר מהכיתה עוד לפני יום ה׳.</li>
      </ul>
      ${extra || ''}
    </div>`;
  }

  /* ---------- סקירה ---------- */
  function renderOverview() {
    const all = TOPICS.flatMap(t => t.ex.map(e => ({ t, e })));
    const okN = all.filter(x => state.status[x.e.id] === 'ok').length;
    const rvList = all.filter(x => state.status[x.e.id] === 'review');
    const tasks = PLAN.flatMap(d => d.tasks.map((_, i) => d.id + ':' + i));
    const tasksDone = tasks.filter(k => state.plan[k]).length;
    const today = PLAN.find(d => d.date === isoLocal(todayStart()));
    main.innerHTML = `
      <section class="card hero">
        <h1>היי! מוכן למבחן של יום א׳ 03.01? 👋</h1>
        <p class="lead">כל מה שצריך במקום אחד: תוכנית לימוד יומית, 40 תרגילים עם רמזים ופתרונות מלאים, מבחן דמה ודף נוסחאות. ההתקדמות נשמרת אוטומטית.</p>
        <div class="stat-row">
          <div class="stat"><div class="v">${Math.max(daysLeft(), 0)}</div><div class="l">ימים למבחן</div></div>
          <div class="stat"><div class="v">${okN}/${all.length}</div><div class="l">תרגילים שהצלחתי</div></div>
          <div class="stat"><div class="v">${tasksDone}/${tasks.length}</div><div class="l">משימות בתוכנית</div></div>
          <div class="stat"><div class="v" style="color:var(--amber)">${rvList.length}</div><div class="l">לחזור עליהם</div></div>
        </div>
        ${today ? `<p style="margin-top:14px">📅 <b>היום (${today.day} ${today.dm}):</b> ${today.title} &nbsp;<button class="btn btn-primary btn-sm" data-go="plan">לתוכנית של היום</button></p>` : ''}
      </section>

      <h2>נושאים למבחן 2 (03.01)</h2>
      ${prevTestNote()}
      <div class="grid grid-2">
        ${TOPICS.map((t, i) => `
          <button class="card topic-card" data-go="${t.id}" type="button">
            <div style="display:flex;gap:12px;align-items:center"><span class="topic-ic">${t.icon}</span><div><div class="muted small">נושא ${i + 2}</div><h3>${t.title}</h3></div></div>
            <div class="muted small">10 תרגילים · בסיסי / בינוני / מאתגר</div>
            ${progressHTML(t)}
          </button>`).join('')}
      </div>

      <div class="grid grid-2" style="margin-top:16px">
        <button class="card topic-card" data-go="mock" type="button"><div style="display:flex;gap:12px;align-items:center"><span class="topic-ic">⏱</span><div><div class="muted small">נושא 6</div><h3>מבחן דמה מסכם</h3></div></div><div class="muted small">8 שאלות בסגנון מבחן · טיימר · ציון עצמי</div></button>
        <button class="card topic-card" data-go="formulas" type="button"><div style="display:flex;gap:12px;align-items:center"><span class="topic-ic">ƒ</span><div><div class="muted small">לחזרה מהירה</div><h3>דף נוסחאות וכללים חשובים</h3></div></div><div class="muted small">כל ארבעת הנושאים בעמוד אחד</div></button>
      </div>

      <section class="card" style="margin-top:16px">
        <h3>↻ תרגילים שסימנת "צריך לחזור"</h3>
        ${rvList.length ? `<ul class="review-list">${rvList.map(x => `<li><button type="button" data-jump="${x.t.id}:${x.e.id}">${x.t.short} · תרגיל ${x.t.ex.indexOf(x.e) + 1}</button></li>`).join('')}</ul>`
          : '<p class="muted small" style="margin:0">עדיין אין. כשתרגיל לא הולך — סמן אותו "צריך לחזור ↻" והוא יופיע כאן, לחזרה בשבת.</p>'}
      </section>

      <div class="note info">
        <h3>💡 איך להשתמש באתר</h3>
        <ul>
          <li>נסה לפתור כל תרגיל <b>על דף</b> לפני שאתה מסתכל. תקוע? קודם <b>רמז</b>, ורק אחר כך <b>פתרון מלא</b>.</li>
          <li>אחרי כל תרגיל סמן <b>הצלחתי ✓</b> או <b>צריך לחזור ↻</b> — ככה תדע בדיוק על מה לחזור.</li>
          <li>בשברים אלגבריים: <b>תחום הצבה קודם לכול</b>. זו הטעות הכי נפוצה במבחנים!</li>
        </ul>
      </div>`;
  }

  /* ---------- תוכנית לימוד ---------- */
  function renderPlan() {
    const todayIso = isoLocal(todayStart());
    main.innerHTML = `
      <div class="section-head"><div><h2>תוכנית לימוד יומית</h2><p class="lead">מיום א׳ 27.12 ועד בוקר המבחן. סמן ✓ כל משימה שסיימת — זה נשמר.</p></div></div>
      ${prevTestNote('<p style="margin-top:8px"><b>מתי?</b> סקירה קצרה ביום א׳ 27.12, וחזרה מסודרת ביום ה׳ 31.12.</p>')}
      <div class="plan">
        ${PLAN.map(d => {
          const keys = d.tasks.map((_, i) => d.id + ':' + i);
          const done = keys.filter(k => state.plan[k]).length;
          const isToday = d.date === todayIso;
          const link = d.topic ? `<button class="btn btn-sm" data-go="${d.topic}" type="button">מעבר ל${TABS.find(t => t.id === d.topic).label} ←</button>` : '';
          return `<article class="card day${isToday ? ' today' : ''}${d.exam ? ' exam' : ''}${done === keys.length ? ' done' : ''}">
            <div class="day-date"><div class="dn">${d.day}</div><div class="dd">${d.dm}</div>${isToday ? '<span class="tag">היום</span>' : d.exam ? '<span class="tag">מבחן</span>' : ''}</div>
            <div>
              <h3>${d.title}</h3>
              <div class="day-meta"><span>⏳ כ-${d.mins} דקות</span><span>✓ ${done}/${keys.length}</span></div>
              <ul class="tasks">${d.tasks.map((tk, i) => `<li class="task"><label><input type="checkbox" data-task="${d.id}:${i}" ${state.plan[d.id + ':' + i] ? 'checked' : ''}><span>${tk}</span></label></li>`).join('')}</ul>
              ${link}
            </div>
          </article>`;
        }).join('')}
      </div>`;
  }

  /* ---------- נושא ---------- */
  function exHTML(t, e, i) {
    const st = state.status[e.id];
    return `<article class="card ex${st ? ' st-' + st : ''}" id="ex-${e.id}" data-ex="${e.id}">
      <div class="ex-head">
        <span class="ex-num">${i + 1}</span>
        <span class="ex-title">${e.title}</span>
        <span class="badge lv-${e.level}">${LV[e.level]}</span>
        ${st === 'ok' ? '<span class="st-badge ok">✓ הצלחתי</span>' : st === 'review' ? '<span class="st-badge review">↻ לחזור</span>' : ''}
      </div>
      <div class="ex-q">${e.q}</div>
      ${e.svgQ || ''}
      <div class="ex-actions">
        <button class="btn btn-sm" type="button" data-toggle="hint" aria-expanded="false" aria-controls="h-${e.id}">💡 רמז</button>
        <button class="btn btn-sm" type="button" data-toggle="sol" aria-expanded="false" aria-controls="s-${e.id}">📖 הצג פתרון מלא</button>
        <span class="spacer"></span>
        <button class="btn btn-sm btn-ok" type="button" data-status="ok" aria-pressed="${st === 'ok'}">הצלחתי ✓</button>
        <button class="btn btn-sm btn-rv" type="button" data-status="review" aria-pressed="${st === 'review'}">צריך לחזור ↻</button>
      </div>
      <div class="panel hint" id="h-${e.id}" hidden><div class="hint-title">💡 רמז</div>${e.hint}</div>
      <div class="panel solution" id="s-${e.id}" hidden>
        <div class="sol-title">דרך פתרון</div>
        <ol class="steps">${e.steps.map(s => `<li>${s}</li>`).join('')}</ol>
        ${e.svgS || ''}
        <div class="final"><span class="final-label">תשובה סופית:</span>${e.answer}</div>
      </div>
    </article>`;
  }

  function renderTopic(t) {
    const f = filters[t.id] || 'all';
    const list = t.ex.map((e, i) => ({ e, i })).filter(({ e }) =>
      f === 'all' ? true : f === 'review' ? state.status[e.id] === 'review' : e.level === f);
    const FL = [['all', 'הכל'], ['basic', 'בסיסי'], ['medium', 'בינוני'], ['hard', 'מאתגר'], ['review', 'צריך לחזור ↻']];
    main.innerHTML = `
      <div class="section-head"><div><h2>${t.title}</h2></div></div>
      <div class="card" style="margin-bottom:6px">
        <p style="margin-top:0">${t.intro}</p>
        <div id="topicProgress">${progressHTML(t)}</div>
      </div>
      <div class="filters" role="group" aria-label="סינון תרגילים">
        ${FL.map(([k, l]) => `<button class="btn btn-sm filter" type="button" data-filter="${k}" aria-pressed="${f === k}">${l}</button>`).join('')}
      </div>
      <div class="ex-list">${list.length ? list.map(({ e, i }) => exHTML(t, e, i)).join('') : `<div class="card empty">${f === 'review' ? 'אין תרגילים שסומנו "צריך לחזור" בנושא הזה 👍' : 'אין תרגילים בסינון הזה.'}</div>`}</div>`;
  }

  /* ---------- מבחן דמה ---------- */
  function fmt(sec) {
    const neg = sec < 0; sec = Math.abs(sec);
    const m = Math.floor(sec / 60), s = sec % 60;
    return (neg ? '+' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function timerLeft() {
    const tm = state.timer;
    return tm.running ? tm.left - Math.floor((Date.now() - tm.at) / 1000) : tm.left;
  }
  let tick = null;
  function updateTimer() {
    const el = $('#timerDisplay'); if (!el) return;
    const left = timerLeft();
    el.textContent = left >= 0 ? fmt(left) : fmt(left);
    el.classList.toggle('over', left < 0);
    const st = $('#timerStatus');
    if (st) st.textContent = left < 0 ? 'הזמן נגמר — עבר זמן נוסף:' : state.timer.running ? 'הטיימר רץ…' : 'מוכן? 90 דקות, בלי עזרים.';
    const b = $('#timerToggle'); if (b) b.textContent = state.timer.running ? '⏸ השהה' : '▶ התחל';
  }
  function mockScore() { return MOCK.reduce((a, q) => a + (state.mock[q.id] || 0), 0); }
  function mockGraded() { return MOCK.filter(q => state.mock[q.id] !== undefined).length; }

  function renderMock() {
    main.innerHTML = `
      <div class="section-head"><div><h2>מבחן דמה מסכם</h2><p class="lead">8 שאלות בסגנון מבחן — 2 מכל נושא. פתרו על דף בזמן מדוד, ורק בסוף פתחו פתרונות ותנו לעצמכם ציון.</p></div></div>
      <div class="card" style="margin-bottom:16px">
        <div class="timer">
          <div class="timer-display" id="timerDisplay">90:00</div>
          <button class="btn btn-primary" id="timerToggle" type="button">▶ התחל</button>
          <button class="btn" id="timerReset" type="button">↺ איפוס</button>
          <span class="muted small" id="timerStatus"></span>
        </div>
        <p class="muted small" style="margin:10px 0 0">💡 טיפ: התחילו מהשאלות שאתם הכי בטוחים בהן. אל תיתקעו יותר מ-10 דקות על סעיף אחד.</p>
      </div>
      <div class="note"><h3>📒 שימו לב</h3><p>במבחן האמיתי יהיו גם שאלות על <b>נושאי המבחן הקודם</b>. מבחן הדמה הזה מכסה רק את 4 הנושאים החדשים — אז אחרי שתסיימו, פתרו שוב גם את המבחן הקודם מהמחברת.</p></div>
      <div class="ex-list">
        ${MOCK.map((q, i) => {
          const sc = state.mock[q.id];
          const half = Math.floor(q.pts / 2);
          return `<article class="card ex mock-q" id="ex-${q.id}" data-ex="${q.id}">
            <div class="ex-head"><span class="ex-num">${i + 1}</span><span class="ex-title">שאלה ${i + 1}</span><span class="topic-tag">${q.topic}</span><span class="pts">(${q.pts} נקודות)</span></div>
            <div class="ex-q">${q.q}</div>
            ${q.svgQ || ''}
            <div class="ex-actions">
              <button class="btn btn-sm" type="button" data-toggle="sol" aria-expanded="false" aria-controls="s-${q.id}">📖 הצג פתרון מלא</button>
              <span class="spacer"></span>
              <div class="score-btns" role="group" aria-label="ציון עצמי לשאלה ${i + 1}">
                <span class="muted small">הציון שלי:</span>
                <button class="btn btn-sm" type="button" data-score="${q.pts}" aria-pressed="${sc === q.pts}">מלא (${q.pts})</button>
                <button class="btn btn-sm" type="button" data-score="${half}" aria-pressed="${sc === half}">חלקי (${half})</button>
                <button class="btn btn-sm" type="button" data-score="0" aria-pressed="${sc === 0}">לא (0)</button>
              </div>
            </div>
            <div class="panel solution" id="s-${q.id}" hidden>
              <div class="sol-title">דרך פתרון</div>
              <ol class="steps">${q.steps.map(s => `<li>${s}</li>`).join('')}</ol>
              ${q.svgS || ''}
              <div class="final"><span class="final-label">תשובה סופית:</span>${q.answer}</div>
            </div>
          </article>`;
        }).join('')}
      </div>
      <section class="card" style="margin-top:16px">
        <div class="score-box">
          <div><div class="muted small">הציון שלי במבחן הדמה</div><div class="score-big" id="scoreBig">${mockScore()}/100</div><div class="muted small" id="scoreMeta">נבדקו ${mockGraded()} מתוך ${MOCK.length} שאלות</div></div>
          <div style="flex:1;min-width:220px"><div class="progress"><span id="scoreBar" style="width:${mockScore()}%"></span></div><p class="small" id="scoreMsg" style="margin:8px 0 0">${scoreMsg()}</p></div>
          <button class="btn btn-sm btn-ghost" id="mockReset" type="button">איפוס ציונים</button>
        </div>
      </section>
      <section class="card" style="margin-top:16px">
        <h3>✔ רשימת בדיקה עצמית (לפני שמגישים)</h3>
        <ul class="checklist">${MOCK_CHECKLIST.map((c, i) => `<li class="task"><label><input type="checkbox" data-check="${i}" ${state.check[i] ? 'checked' : ''}><span>${c}</span></label></li>`).join('')}</ul>
      </section>`;
    updateTimer();
  }
  function scoreMsg() {
    if (mockGraded() < MOCK.length) return 'סמנו ציון לכל שאלה אחרי שבדקתם אותה מול הפתרון.';
    const s = mockScore();
    if (s >= 90) return '🔥 מצוין! אתה מוכן. בשבת — רק חזרה קלה על דף הנוסחאות.';
    if (s >= 75) return '👍 יפה מאוד! סמן "צריך לחזור" בנושאים שבהם איבדת נקודות ותרגל אותם בשבת.';
    if (s >= 55) return '💪 בסיס טוב. חזור על התרגילים הבינוניים והמאתגרים בנושאים החלשים, ונסה שוב את השאלות שטעית בהן.';
    return '📚 עוד לא שם — וזה בדיוק בשביל זה מבחן דמה! עבור שוב על דף הנוסחאות ועל התרגילים הבסיסיים, ופתור שוב את מבחן הדמה בשבת.';
  }
  function refreshScore() {
    const s = mockScore();
    $('#scoreBig').textContent = s + '/100';
    $('#scoreBar').style.width = s + '%';
    $('#scoreMeta').textContent = `נבדקו ${mockGraded()} מתוך ${MOCK.length} שאלות`;
    $('#scoreMsg').textContent = scoreMsg();
  }

  /* ---------- דף נוסחאות ---------- */
  function renderFormulas() {
    main.innerHTML = `
      <div class="section-head"><div><h2>דף נוסחאות וכללים חשובים</h2><p class="lead">כל ארבעת הנושאים בעמוד אחד. קרא אותו בשבת ובבוקר המבחן.</p></div>
      <button class="btn btn-sm" type="button" onclick="window.print()">🖨 הדפסה</button></div>
      <div class="grid grid-2">
        ${FORMULAS.map(f => `<section class="card formula-card"><h3><span class="topic-ic">${f.icon}</span>${f.title}</h3><ul>${f.items.map(x => `<li>${x}</li>`).join('')}</ul></section>`).join('')}
      </div>
      <div class="note" style="margin-top:16px">
        <h3>⚠️ טעויות נפוצות שכדאי להימנע מהן</h3>
        <ul>
          <li>לחלק משוואה ב-${M('x')} ולאבד את הפתרון ${M('x = 0')}.</li>
          <li>לשכוח את ה-${M('±')} כשמוציאים שורש: ${M('x^2 = 16')} ⇐ ${M('x = ±4')}.</li>
          <li>טעות סימן ב-${M('-b')} כאשר ${M('b')} שלילי, או מינוס לפני סוגריים שלא "חולק" לכל האיברים.</li>
          <li>לצמצם לפני שכותבים תחום הצבה — ולפספס ערך פסול. בחילוק: לשכוח את המונה של המחלק.</li>
          <li>לבלבל בין תחומי עלייה/ירידה (לפי הקודקוד) לבין חיוביות/שליליות (לפי נקודות החיתוך עם ציר x).</li>
          <li>בתבנית ${M('y = (x + 3)^2')} הקודקוד ב-${M('x = -3')}, לא ב-${M('x = 3')}.</li>
          <li>להשתמש בפיתגורס כשהיתר לא במקום הנכון — היתר תמיד מול הזווית הישרה.</li>
          <li>"הניצב מול 30° הוא חצי מה<b>יתר</b>" — לא חצי מהניצב השני.</li>
        </ul>
      </div>
      ${prevTestNote()}`;
  }

  /* ---------- ניתוב ---------- */
  function current() { const h = (location.hash || '').slice(1).split(':')[0]; return TABS.some(t => t.id === h) ? h : 'overview'; }
  function render() {
    const id = current();
    renderTabs(id);
    if (tick) { clearInterval(tick); tick = null; }
    if (id === 'overview') renderOverview();
    else if (id === 'plan') renderPlan();
    else if (id === 'mock') { renderMock(); tick = setInterval(updateTimer, 1000); }
    else if (id === 'formulas') renderFormulas();
    else renderTopic(TOPICS.find(t => t.id === id));
    document.title = TABS.find(t => t.id === id).label + ' · הכנה למבחן במתמטיקה';
  }
  function go(id, exId) {
    if (current() !== id) { location.hash = id; } else render();
    window.scrollTo(0, 0);
    if (exId) setTimeout(() => {
      const el = document.getElementById('ex-' + exId);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.add('flash'); }
    }, 60);
  }
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });

  /* ---------- אירועים (האצלה) ---------- */
  document.addEventListener('click', ev => {
    const el = ev.target.closest('button');
    if (!el) return;
    if (el.dataset.tab) { go(el.dataset.tab); return; }
    if (el.dataset.go) { go(el.dataset.go); return; }
    if (el.dataset.jump) { const [t, e] = el.dataset.jump.split(':'); filters[t] = 'all'; go(t, e); return; }
    if (el.dataset.filter) {
      const t = current(); filters[t] = el.dataset.filter; renderTopic(TOPICS.find(x => x.id === t)); return;
    }
    if (el.dataset.toggle) {
      const card = el.closest('[data-ex]');
      const panel = $('#' + el.getAttribute('aria-controls'));
      const open = el.getAttribute('aria-expanded') !== 'true';
      el.setAttribute('aria-expanded', open);
      panel.hidden = !open;
      if (el.dataset.toggle === 'sol') el.textContent = open ? '📖 הסתר פתרון' : '📖 הצג פתרון מלא';
      if (el.dataset.toggle === 'hint') el.textContent = open ? '💡 הסתר רמז' : '💡 רמז';
      return;
    }
    if (el.dataset.status) {
      const card = el.closest('[data-ex]'), id = card.dataset.ex, v = el.dataset.status;
      if (state.status[id] === v) delete state.status[id]; else state.status[id] = v;
      save();
      // עדכון מקומי בלי לאבד פאנלים פתוחים
      const st = state.status[id];
      card.classList.remove('st-ok', 'st-review'); if (st) card.classList.add('st-' + st);
      $$('[data-status]', card).forEach(b => b.setAttribute('aria-pressed', b.dataset.status === st));
      const head = $('.ex-head', card), old = $('.st-badge', head);
      if (old) old.remove();
      if (st) head.insertAdjacentHTML('beforeend', st === 'ok' ? '<span class="st-badge ok">✓ הצלחתי</span>' : '<span class="st-badge review">↻ לחזור</span>');
      const t = TOPICS.find(x => x.id === current());
      if (t) {
        $('#topicProgress').innerHTML = progressHTML(t);
        if ((filters[t.id] || 'all') === 'review' && st !== 'review') { card.style.transition = 'opacity .3s'; card.style.opacity = '.4'; }
      }
      return;
    }
    if (el.dataset.score !== undefined) {
      const id = el.closest('[data-ex]').dataset.ex, v = +el.dataset.score;
      if (state.mock[id] === v) delete state.mock[id]; else state.mock[id] = v;
      save();
      $$('[data-score]', el.parentNode).forEach(b => b.setAttribute('aria-pressed', state.mock[id] === +b.dataset.score));
      refreshScore();
      return;
    }
    if (el.id === 'timerToggle') {
      const tm = state.timer;
      if (tm.running) { tm.left = timerLeft(); tm.running = false; } else { tm.at = Date.now(); tm.running = true; }
      save(); updateTimer(); return;
    }
    if (el.id === 'timerReset') { state.timer = { left: 90 * 60, running: false, at: 0 }; save(); updateTimer(); return; }
    if (el.id === 'mockReset') {
      if (confirm('לאפס את כל הציונים של מבחן הדמה?')) { state.mock = {}; state.check = {}; save(); renderMock(); }
      return;
    }
    if (el.id === 'resetAll') {
      if (confirm('לאפס את כל ההתקדמות (תרגילים, תוכנית לימוד ומבחן דמה)? אי אפשר לבטל.')) {
        state = { status: {}, plan: {}, mock: {}, check: {}, timer: { left: 90 * 60, running: false, at: 0 } };
        save(); render();
      }
    }
  });
  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.dataset.task) {
      if (el.checked) state.plan[el.dataset.task] = true; else delete state.plan[el.dataset.task];
      save();
      const day = el.closest('.day');
      const boxes = $$('input[data-task]', day), done = boxes.filter(b => b.checked).length;
      day.classList.toggle('done', done === boxes.length);
      const meta = $('.day-meta span:last-child', day); if (meta) meta.textContent = `✓ ${done}/${boxes.length}`;
    }
    if (el.dataset.check) {
      if (el.checked) state.check[el.dataset.check] = true; else delete state.check[el.dataset.check];
      save();
    }
  });

  function updateCountdown() { $('#countdown').textContent = '⏳ ' + countdownText(); }
  updateCountdown();
  setInterval(updateCountdown, 60 * 1000);
  render();
})();
