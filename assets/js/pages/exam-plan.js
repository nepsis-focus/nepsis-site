/* Πλάνο εξετάσεων (v173): manual subjects, up to 3 priorities, hours/day,
   today's block, Σήμερα/Έλεγχος/Επανάληψη/Mock. No university sign-in.
   Data stays on device in the existing planner key. Manual courses from
   the old Students page (nepsis-course-focus / nepsis-study-plan) are
   migrated once into the planner on the same device. */
(() => {
  const KEY = 'nepsis-planner-v1';
  const $ = s => document.querySelector(s);
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const lang = () => (document.documentElement.lang === 'el' ? 'el' : 'en');
  const t = (el, en) => lang() === 'en' ? en : el;
  let tab = 'today';

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {subjects: [], revisions: []}; }
    catch (e) { return {subjects: [], revisions: []}; }
  }
  function save(state) { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  /* One-time migration of manually added courses from the old Students page. */
  function migrate(state) {
    if (state.examPlanMigrated) return state;
    state.examPlanMigrated = true;
    try {
      const parsed = JSON.parse(localStorage.getItem('nepsis-course-focus') || 'null');
      const courses = parsed && Array.isArray(parsed.courses) ? parsed.courses : [];
      const known = new Set(state.subjects.map(s => String(s.name).toLocaleLowerCase('el')));
      courses.forEach(c => {
        const name = String(c && c.name || '').trim().slice(0, 120);
        if (!name || c.status === 'passed' || known.has(name.toLocaleLowerCase('el'))) return;
        const date = /^\d{4}-\d{2}-\d{2}$/.test(c.examDate || '') ? c.examDate
          : new Date(Date.now() + 28 * 86400000).toISOString().slice(0, 10);
        state.subjects.push({name, date, topics: []});
        known.add(name.toLocaleLowerCase('el'));
      });
      const plan = JSON.parse(localStorage.getItem('nepsis-study-plan') || 'null');
      if (plan) {
        if (plan.hoursPerDay) state.hoursPerDay = Math.min(8, Math.max(1, Number(plan.hoursPerDay) || 2));
        if (Array.isArray(plan.items)) {
          state.priorities = plan.items.map(i => i && i.course && i.course.name).filter(Boolean).slice(0, 3);
        }
      }
    } catch (e) {}
    save(state);
    return state;
  }

  /* The day where the person is, not in Greenwich. */
  const localDay = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  function daysUntil(iso) {
    const a = new Date(); a.setHours(0, 0, 0, 0);
    const b = new Date(iso + 'T00:00:00');
    return Math.ceil((b - a) / 86400000);
  }

  function blocks(state) {
    if (!state.hoursPerDay) return []; /* no hours preselected */
    const hours = Math.min(8, Math.max(1, Number(state.hoursPerDay)));
    const prio = (state.priorities || []).map(name => state.subjects.find(s => s.name === name)).filter(Boolean);
    if (!prio.length) return [];
    const weights = prio.map(s => { const d = daysUntil(s.date); return d <= 0 ? 3 : d <= 7 ? 2.4 : d <= 21 ? 1.6 : 1; });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let used = 0;
    return prio.map((s, i) => {
      let mins = i === prio.length - 1 ? hours * 60 - used
        : Math.max(25, Math.round(hours * 60 * weights[i] / totalW / 5) * 5);
      used += mins;
      const open = (s.topics || []).find(x => !x.done);
      return {name: s.name, mins, days: daysUntil(s.date), topic: open ? open.name : ''};
    });
  }

  function render() {
    const state = migrate(load());
    state.priorities = (state.priorities || []).filter(n => state.subjects.some(s => s.name === n)).slice(0, 3);
    const hours = state.hoursPerDay ? Math.min(8, Math.max(1, Number(state.hoursPerDay))) : null;
    const planEl = $('#examPlan');
    if (planEl) planEl.dataset.hasSubjects = state.subjects.length ? 'true' : 'false';
    document.body.dataset.examsEmpty = state.subjects.length ? 'false' : 'true';

    $('#planHours').innerHTML = [1, 2, 3, 4].map(h =>
      `<button type="button" class="plan-chip${h === hours ? ' is-on' : ''}" data-plan-hours="${h}" aria-pressed="${h === hours}">${h}${t('ω', 'h')}</button>`).join('');

    const prioBox = $('#planPriorities');
    if (!state.subjects.length) {
      prioBox.innerHTML = '';
    } else {
      prioBox.innerHTML = `<span class="plan-label">${t('Προτεραιότητες', 'Priorities')} (${state.priorities.length}/3)</span>` +
        state.subjects.map(s => {
          const on = state.priorities.includes(s.name);
          return `<button type="button" class="plan-chip${on ? ' is-on' : ''}" data-plan-prio="${esc(s.name)}" aria-pressed="${on}">${esc(s.name)}</button>`;
        }).join('');
    }

    const bs = blocks(state);
    const todayBox = $('#planToday');
    if (!bs.length) {
      todayBox.innerHTML = state.subjects.length
        ? `<p class="plan-empty">${!hours ? t('Διάλεξε ώρες και προτεραιότητα για να βγει το σημερινό μπλοκ.', 'Pick hours and a priority and today’s block appears.') : t('Διάλεξε προτεραιότητα για να βγει το σημερινό μπλοκ.', 'Pick a priority and today’s block appears.')}</p>`
        : '';
    } else {
      todayBox.innerHTML = `<span class="plan-label">${t('Σημερινό μπλοκ', 'Today’s block')} · ${hours}${t('ω', 'h')}</span>` +
        bs.map(b => `<div class="plan-block"><strong>${esc(b.name)}</strong><span>${b.mins}′${b.topic ? ' · ' + esc(b.topic) : ''} · ${b.days < 0 ? t('πέρασε', 'passed') : b.days === 0 ? t('σήμερα!', 'today!') : b.days + ' ' + t('μέρες', 'days')}</span><a class="plan-timer" href="practice?task=${encodeURIComponent(b.topic || b.name)}#stageGrid">${t('Ξεκίνα χρονόμετρο', 'Start timer')}</a></div>`).join('');
    }

    document.querySelectorAll('[data-plan-tab]').forEach(b => {
      b.classList.toggle('is-on', b.dataset.planTab === tab);
      b.setAttribute('aria-selected', b.dataset.planTab === tab ? 'true' : 'false');
    });
    const first = bs[0];
    const panel = $('#planTabPanel');
    const done = state.planDone || {};
    const todayKey = localDay();
    if (tab === 'today') {
      panel.innerHTML = first
        ? `<p>${t('Μία καθαρή συνεδρία κάθε φορά. Ξεκίνα από', 'One clear session at a time. Start with')} <strong>${esc(first.name)}</strong> (${first.mins}′).</p><a class="btn primary" href="practice?task=${encodeURIComponent(first.topic || first.name)}#stageGrid">${t('Ξεκίνα το σημερινό μπλοκ', 'Start today’s block')}</a>`
        : `<p>${t('Διάλεξε ώρες και προτεραιότητα παραπάνω.', 'Pick hours and a priority above.')}</p>`;
    } else if (tab === 'check') {
      panel.innerHTML = `<p>${t('Έλεγχος 3 λεπτών: κλείσε τις σημειώσεις και γράψε από μνήμης τα βασικά. Ό,τι δεν βγαίνει, αυτό διαβάζεις μετά.', '3-minute check: close your notes and write the basics from memory. Whatever does not come out is what you study next.')}</p>` +
        (first ? `<a class="btn primary" href="practice.html?task=${encodeURIComponent(t('Έλεγχος: ', 'Check: ') + first.name)}#stageGrid">${t('Ξεκίνα έλεγχο 3′', 'Start 3′ check')}</a> <button type="button" class="btn secondary" data-plan-done="check">${done.check === todayKey ? '✓ ' + t('Έγινε σήμερα', 'Done today') : t('Το έκανα', 'I did it')}</button>` : '');
    } else if (tab === 'review') {
      const due = (state.revisions || []).filter(r => !r.mastered && r.next <= todayKey).length;
      const hasWork = state.subjects.some(s2 => (s2.topics || []).length) || (state.revisions || []).length > 0;
      panel.innerHTML = `<p>${t('Η επόμενη φορά βγαίνει από το πόσο το θυμήθηκες. Τα λάθη γυρίζουν εδώ, χωρίς πίεση.', 'The next time depends on how much you remembered. Mistakes come back here, without pressure.')} ${due ? `<strong>${due} ${t('θέματα σε περιμένουν παρακάτω.', 'topics are waiting below.')}</strong>` : ''}</p><button type="button" class="btn secondary" data-plan-done="review"${hasWork ? '' : ' disabled aria-disabled="true"'}>${done.review === todayKey && hasWork ? '✓ ' + t('Έγινε σήμερα', 'Done today') : t('Το έκανα', 'I did it')}</button>${hasWork ? '' : `<p class="plan-empty">${t('Βάλε πρώτα ένα μάθημα με θέμα.', 'Add a subject with a topic first.')}</p>`}`;
    } else {
      panel.innerHTML = `<p>${t('Δοκιμαστική εξέταση με χρονόμετρο, σαν αληθινή. Καλύτερα την τελευταία εβδομάδα.', 'Mock test: a timed practice exam, like the real one. Best in the final week.')}</p>` +
        (first ? `<a class="btn primary" href="practice.html?task=${encodeURIComponent(t('Δοκιμαστική: ', 'Mock: ') + first.name)}#stageGrid">${t('Ξεκίνα δοκιμαστική', 'Start mock test')}</a> <button type="button" class="btn secondary" data-plan-done="mock">${done.mock === todayKey ? '✓ ' + t('Έγινε σήμερα', 'Done today') : t('Το έκανα', 'I did it')}</button>` : '');
    }

  }

  /* The plan is drawn again after every choice, so one listener serves all its buttons. */
  document.addEventListener('click', e => {
    const tabBtn = e.target.closest('[data-plan-tab]');
    if (tabBtn) { tab = tabBtn.dataset.planTab; render(); return; }
    const hoursBtn = e.target.closest('[data-plan-hours]');
    if (hoursBtn) { const st = load(); st.hoursPerDay = Number(hoursBtn.dataset.planHours); save(st); render(); return; }
    const prioBtn = e.target.closest('[data-plan-prio]');
    if (prioBtn) {
      const st = load(); st.priorities = st.priorities || [];
      const name = prioBtn.dataset.planPrio;
      if (st.priorities.includes(name)) st.priorities = st.priorities.filter(n => n !== name);
      else if (st.priorities.length < 3) st.priorities.push(name);
      save(st); render(); return;
    }
    const doneBtn = e.target.closest('[data-plan-done]');
    if (doneBtn && !doneBtn.disabled) {
      const st = load(); st.planDone = st.planDone || {};
      st.planDone[doneBtn.dataset.planDone] = localDay();
      save(st); render();
    }
  });
  const list = $('#subjectList');
  if (list && window.MutationObserver) new MutationObserver(() => render()).observe(list, {childList: true});
  document.addEventListener('nepsis-exams-changed', render);
  render();
})();
