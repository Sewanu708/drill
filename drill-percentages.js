(function () {
  const BANK_URL = 'content/percentages/percentages_bank.json';
  const MR_SECTIONS = new Set(['2.2 Percents', '3.2 Percents']);
  const LESSONS = [
    { title: 'Choose the base', skill: 'percent.percent_change', source: 'Tutor: Percentage Change', rule: 'Percent change = (new − old) ÷ old × 100. The original value is the base.', example: '80 → 100 is +20 on 80, so +25%. Going back, 100 → 80 is −20 on 100, so −20%.', trap: 'A dollar difference and a percent difference are different quantities.' },
    { title: 'Apply and reverse a change', skill: 'percent.reverse_percent', source: 'Tutor method + GMAT extension', rule: 'After = before × multiplier. To recover before, divide by the multiplier.', example: 'After a 20% increase, 72 = 1.2 × before, so before = 60.', trap: 'Taking 20% off 72 does not reverse a 20% increase.' },
    { title: 'Successive changes', skill: 'percent.successive_change', source: 'GMAT extension', rule: 'Multiply successive factors. A 20% increase followed by a 10% decrease is ×1.2×0.9.', example: 'Start at 100 → 120 → 108. The net change is +8%.', trap: 'Adding 20 and −10 ignores the new base.' },
    { title: 'Constant product', skill: 'percent.constant_product', source: 'Tutor: Constant Product Type Problems', rule: 'When A × B stays fixed, a change in A reverses through division, not the same percent.', example: 'Price rises 25%: quantity must become 1 ÷ 1.25 = 80% of before, a 20% fall.', trap: 'Check that the product really stays fixed.' },
    { title: 'Tax, commission and discount', skill: 'percent.tax_commission_discount_markup', source: 'GMAT extension', rule: 'Identify the taxable, commissionable, or discounted base before calculating.', example: 'If 10% tax applies only above $200, a $10 tax means $100 above the threshold; price = $300.', trap: 'Applying a rate to the entire amount when it applies only above a threshold.' },
    { title: 'Groups and weighted percent', skill: 'percent.group_weighted', source: 'GMAT extension; bridge to averages', rule: 'Overall percent = total qualifying people ÷ total people. Use group sizes as weights.', example: 'If 40 of 100 are women and 75% pass, then 30 women pass; add the men who pass before dividing by 100.', trap: 'Taking a simple average of group percentages.' },
    { title: 'Mixtures and concentration', skill: 'percent.mixture_concentration', source: 'GMAT extension', rule: 'Track the actual amount of the ingredient and the changing total volume.', example: '40 L at 25% contains 10 L ingredient. At 20%, those 10 L require 50 L total.', trap: 'Averaging percentages without tracking amounts.' },
    { title: 'Data sufficiency', skill: 'data_sufficiency', source: 'MR 3.2 Percents', rule: 'Test statement (1) alone, then (2) alone, then both together. For a percent, identify the part and its base.', example: 'Knowing only a property value or only a brokerage amount cannot determine the brokerage percent; both can.', trap: 'Combining statements before checking each alone.' }
  ];
  const DS_LABELS = {
    A: 'Statement (1) alone is sufficient; statement (2) alone is not.',
    B: 'Statement (2) alone is sufficient; statement (1) alone is not.',
    C: 'Both statements together are sufficient; neither alone is sufficient.',
    D: 'Each statement alone is sufficient.',
    E: 'Statements together are not sufficient.'
  };

  let percentageBankPromise = null;
  let percentageBank = null;
  let percentMode = 'practice';
  let percentFormat = 'both';
  let percentSkill = 'all';
  const originalSelectTopic = window.selectTopic;
  const originalStartGmatDrill = window.startGmatDrill;
  const originalShowStart = window.showStart;
  const originalSetAppMode = window.setAppMode;
  const originalBackToTopics = window.backToTopics;
  const originalLoadGmatQuestion = window.loadGmatQuestion;
  const originalSubmitGmatAnswer = window.submitGmatAnswer;
  const originalShowGmatResults = window.showGmatResults;

  function esc(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function choiceText(choice) {
    return `${choice.label}. ${choice.text}`;
  }

  function mrQuestions(bank) {
    return (bank.questions || []).filter((q) => q.source === 'MR' && MR_SECTIONS.has(q.source_section));
  }

  function difficultyRank(q) {
    const d = String(q.difficulty || '').toLowerCase();
    if (d === 'hard') return 3;
    if (d === 'medium') return 2;
    return 1;
  }

  function sourceRank(q) {
    if (q.pool === 'source_validated') return 1;
    if (q.pool === 'generated_drill') return 2;
    return 3;
  }

  function shuffleLocal(items) {
    const out = [...items];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function ensurePercentPanel() {
    const settings = document.getElementById('gmatSettings');
    if (!settings || document.getElementById('percentPanel')) return;
    const panel = document.createElement('div');
    panel.id = 'percentPanel';
    panel.className = 'percent-panel';
    panel.style.display = 'none';
    panel.innerHTML = `
      <div class="percent-panel-title">PERCENTAGES CBT</div>
      <div class="percent-panel-copy">
        Questions from MR sections 2.2 and 3.2 Percents. Study the methods, then practise with feedback or run a timed drill.
      </div>
      <div class="percent-panel-meta" id="percentPanelMeta">
        <span class="percent-pill">Loading bank…</span>
      </div>
      <div class="percent-actions">
        <button type="button" class="percent-action" id="percentStudyButton">STUDY CONCEPTS</button>
        <button type="button" class="percent-action" id="percentPracticeButton">PRACTICE WITH FEEDBACK</button>
      </div>
      <div class="section-label">QUESTION TYPE</div>
      <select class="count-select percent-select" id="percentFormatSelect">
        <option value="both">Problem Solving + Data Sufficiency</option>
        <option value="problem_solving">Problem Solving</option>
        <option value="data_sufficiency">Data Sufficiency</option>
      </select>
      <div class="section-label">FOCUS</div>
      <select class="count-select percent-select" id="percentSkillSelect"><option value="all">All percent concepts</option></select>
      <div class="percent-mode-note" id="percentModeNote">Drill: explanations in results.</div>
    `;
    const anchor = document.getElementById('gmatTopicLabel');
    anchor?.insertAdjacentElement('afterend', panel);
    panel.querySelector('#percentStudyButton').addEventListener('click', showPercentStudy);
    panel.querySelector('#percentPracticeButton').addEventListener('click', () => {
      percentMode = percentMode === 'learn' ? 'practice' : 'learn';
      updateModeUi();
    });
    panel.querySelector('#percentFormatSelect').addEventListener('change', (event) => { percentFormat = event.target.value; });
    panel.querySelector('#percentSkillSelect').addEventListener('change', (event) => { percentSkill = event.target.value; });
    const study = document.createElement('section');
    study.id = 'percentStudyScreen';
    study.className = 'percent-study';
    study.innerHTML = '<button type="button" class="back-btn" id="percentStudyBack">← PERCENTAGES</button><h2>Percentages study</h2><p class="percent-study-intro">Tutor methods and GMAT extensions, with a focus drill for each concept.</p><div id="percentLessonList"></div>';
    settings.insertAdjacentElement('afterend', study);
    study.querySelector('#percentStudyBack').addEventListener('click', closePercentStudy);
    renderLessons();
    updateModeUi();
  }

  function updateModeUi() {
    const button = document.getElementById('percentPracticeButton');
    const note = document.getElementById('percentModeNote');
    if (button) button.classList.toggle('selected', percentMode === 'learn');
    if (note) note.textContent = percentMode === 'learn'
      ? 'Practice with feedback: a hint before answering and a worked solution after every question. No timer.'
      : 'Drill: explanations appear in results after the set. Use the timer controls below to train speed.';
  }

  function renderLessons() {
    const list = document.getElementById('percentLessonList');
    if (!list) return;
    list.innerHTML = LESSONS.map((lesson, index) => `<article class="percent-lesson">
      <div class="percent-lesson-source">${esc(lesson.source)}</div>
      <h3>${esc(lesson.title)}</h3>
      <p>${esc(lesson.rule)}</p><p><strong>Example:</strong> ${esc(lesson.example)}</p>
      <p><strong>Watch for:</strong> ${esc(lesson.trap)}</p>
      <button type="button" class="percent-action" data-lesson="${index}">PRACTISE THIS →</button>
    </article>`).join('');
    list.querySelectorAll('[data-lesson]').forEach((button) => button.addEventListener('click', () => {
      const lesson = LESSONS[Number(button.dataset.lesson)];
      const select = document.getElementById('percentSkillSelect');
      if (lesson.skill === 'data_sufficiency') {
        document.getElementById('percentFormatSelect').value = 'data_sufficiency';
        percentFormat = 'data_sufficiency';
        select.value = 'all';
        percentSkill = 'all';
      } else {
        document.getElementById('percentFormatSelect').value = 'both';
        percentFormat = 'both';
        if ([...select.options].some((option) => option.value === lesson.skill)) {
          select.value = lesson.skill;
          percentSkill = lesson.skill;
        } else {
          select.value = 'all';
          percentSkill = 'all';
        }
      }
      percentMode = 'learn';
      updateModeUi();
      closePercentStudy();
      document.getElementById('percentSkillSelect').focus();
    }));
  }

  function showPercentStudy() {
    document.getElementById('gmatSettings').classList.remove('show');
    document.getElementById('percentStudyScreen').classList.add('show');
  }

  function closePercentStudy() {
    document.getElementById('percentStudyScreen').classList.remove('show');
    document.getElementById('gmatSettings').classList.add('show');
  }

  async function loadPercentageBank() {
    if (percentageBank) return percentageBank;
    if (window.PERCENTAGES_BANK) {
      percentageBank = window.PERCENTAGES_BANK;
      updatePercentPanel(percentageBank);
      return percentageBank;
    }
    if (!percentageBankPromise) {
      percentageBankPromise = fetch(BANK_URL)
        .then((res) => {
          if (!res.ok) throw new Error(`Could not load ${BANK_URL}`);
          return res.json();
        })
        .then((data) => {
          percentageBank = data;
          updatePercentPanel(data);
          return data;
        });
    }
    return percentageBankPromise;
  }

  function updatePercentPanel(bank) {
    const meta = document.getElementById('percentPanelMeta');
    if (!meta || !bank) return;
    const questions = mrQuestions(bank);
    const ps = questions.filter((q) => q.format === 'problem_solving').length;
    const ds = questions.filter((q) => q.format === 'data_sufficiency').length;
    meta.innerHTML = `
      <span class="percent-pill">${questions.length} MR Percents questions</span>
      <span class="percent-pill">${ps} Problem Solving</span>
      <span class="percent-pill">${ds} Data Sufficiency</span>
    `;
    const skillSelect = document.getElementById('percentSkillSelect');
    const names = new Map(LESSONS.map((lesson) => [lesson.skill, lesson.title]));
    if (skillSelect) {
      const currentValue = skillSelect.value;
      const skills = [...new Set(questions.map((q) => q.subskill).filter(Boolean))].sort();
      skillSelect.innerHTML = '<option value="all">All percent concepts</option>' + skills.map((skill) => `<option value="${esc(skill)}">${esc(names.get(skill) || skill.replace(/^percent\./, '').replace(/_/g, ' '))} (${questions.filter((q) => q.subskill === skill).length})</option>`).join('');
      skillSelect.value = skills.includes(currentValue) ? currentValue : 'all';
      percentSkill = skillSelect.value;
    }
  }

  function formatPercentQuestion(q) {
    const source = esc(q.source || (q.id || '').split('-')[0].toUpperCase());
    const sourceTag = `<span class="percent-source-tag">${source} · ${esc(q.source_section || '')} · #${esc(q.question_number || '')}</span>`;
    const stem = `<div class="percent-stem">${esc(q.stem).replace(/\n/g, '<br>')}</div>`;
    if (q.format === 'data_sufficiency') {
      const statements = (Array.isArray(q.statements) ? q.statements : [q.statements?.['1'], q.statements?.['2']].filter(Boolean))
        .map((s, i) => `<div class="percent-statement">(${i + 1}) ${esc(s)}</div>`)
        .join('');
      return `${sourceTag}${stem}<div class="percent-statements">${statements}</div>`;
    }
    return `${sourceTag}${stem}`;
  }

  function formatExplanation(q) {
    const tags = (q.trap_tags || []).slice(0, 4).map(esc).join(' · ');
    const tagLine = tags ? `<div class="percent-explain-tag">${tags}</div>` : '';
    return `${tagLine}${esc(q.explanation || '').replace(/\n/g, '<br>')}`;
  }

  function normalizePercentQuestion(q) {
    if (q.format === 'data_sufficiency') {
      const answer = String(q.answer || '').trim();
      return {
        q: formatPercentQuestion(q),
        answer: `${answer}. ${DS_LABELS[answer] || ''}`.trim(),
        explanation: formatExplanation(q),
        options: ['A', 'B', 'C', 'D', 'E'].map((label) => `${label}. ${DS_LABELS[label]}`),
        type: 'mc-only',
        skill: q.subskill || 'percent.data_sufficiency',
        sourceId: q.id,
        sourcePool: q.pool,
        timeTarget: q.time_target_sec || 120
      };
    }

    const choices = Array.isArray(q.choices)
      ? q.choices
      : Object.entries(q.choices || {}).map(([label, text]) => ({ label, text }));
    const correctChoice = choices.find((c) => c.label === q.answer);
    return {
      q: formatPercentQuestion(q),
      answer: correctChoice ? choiceText(correctChoice) : String(q.answer || ''),
      explanation: formatExplanation(q),
      options: choices.map(choiceText),
      type: 'mc-only',
      skill: q.subskill || 'percent.problem_solving',
      sourceId: q.id,
      sourcePool: q.pool,
      timeTarget: q.time_target_sec || 105
    };
  }

  function pickPercentageQuestions(bank, count) {
    const normalPool = mrQuestions(bank)
      .filter((q) => percentFormat === 'both' || q.format === percentFormat)
      .filter((q) => percentSkill === 'all' || q.subskill === percentSkill)
      .filter((q) => q.format === 'data_sufficiency' || Object.keys(q.choices || {}).length >= 2);

    const bySubskill = {};
    shuffleLocal(normalPool)
      .sort((a, b) => sourceRank(a) - sourceRank(b) || difficultyRank(b) - difficultyRank(a))
      .forEach((q) => {
        const key = q.subskill || 'percent.misc';
        if (!bySubskill[key]) bySubskill[key] = [];
        bySubskill[key].push(q);
      });

    const selected = [];
    const subskills = shuffleLocal(Object.keys(bySubskill));
    let guard = 0;
    while (selected.length < count && guard < count * 20) {
      guard++;
      const skill = subskills.shift();
      if (!skill) break;
      const bucket = bySubskill[skill];
      const next = bucket.shift();
      if (next) selected.push(next);
      if (bucket.length) subskills.push(skill);
    }

    if (selected.length < count) {
      const selectedIds = new Set(selected.map((q) => q.id));
      shuffleLocal(normalPool)
        .filter((q) => !selectedIds.has(q.id))
        .slice(0, count - selected.length)
        .forEach((q) => selected.push(q));
    }

    return shuffleLocal(selected).map(normalizePercentQuestion);
  }

  function setPercentModeUi(isPercentages) {
    ensurePercentPanel();
    const panel = document.getElementById('percentPanel');
    if (panel) panel.style.display = isPercentages ? 'block' : 'none';

    const typeBtn = document.getElementById('btn-type');
    const mcBtn = document.getElementById('btn-mc');
    if (isPercentages) {
      if (typeof setAnswerMode === 'function') setAnswerMode('mc');
      if (typeBtn) typeBtn.style.display = 'none';
      if (mcBtn) mcBtn.style.display = 'inline-block';
      document.getElementById('ldLevelWrap').style.display = 'none';
      document.getElementById('noLevelWrap').style.display = 'none';
      loadPercentageBank().catch((err) => {
        const meta = document.getElementById('percentPanelMeta');
        if (meta) meta.innerHTML = `<span class="percent-pill">Bank failed to load</span>`;
        console.error(err);
      });
    } else if (typeBtn) {
      typeBtn.style.display = '';
    }
  }

  function percentHint(q) {
    const lesson = LESSONS.find((item) => item.skill === q.skill);
    if (lesson) return lesson.rule;
    if (q.options?.[0]?.includes('Statement (1)')) return 'Test each statement alone before considering both together. Identify the percent base.';
    return 'Name the quantity that is 100%, then write the percent relationship as a fraction or multiplier.';
  }

  function renderPercentSupport() {
    let support = document.getElementById('percentQuestionSupport');
    if (!support) {
      support = document.createElement('div');
      support.id = 'percentQuestionSupport';
      support.className = 'percent-question-support';
      document.getElementById('questionCard').insertAdjacentElement('afterend', support);
    }
    if (currentTopic !== 'percentages' || percentMode !== 'learn' || !gmatQuestions[current]) {
      support.style.display = 'none';
      return;
    }
    support.style.display = 'block';
    support.innerHTML = '<button type="button" class="percent-action" id="percentHintButton">SHOW CONCEPT HINT</button><div id="percentHintText" class="percent-hint" hidden></div><div id="percentAnswerFeedback" hidden></div>';
    support.querySelector('#percentHintButton').addEventListener('click', () => {
      const hint = support.querySelector('#percentHintText');
      hint.textContent = percentHint(gmatQuestions[current]);
      hint.hidden = false;
    });
  }

  function renderPercentChoices() {
    const q = gmatQuestions[current];
    if (!q || currentTopic !== 'percentages') return;
    const options = document.getElementById('mcOptions');
    if (!options || !q.options) return;
    selectedMcAnswer = null;
    options.innerHTML = q.options.map((option, index) => `<button type="button" class="mc-btn" data-percent-choice="${index}">${esc(option)}</button>`).join('') + '<button type="button" class="submit-btn" id="percentConfirmButton" style="margin-top:8px;width:100%">CONFIRM →</button>';
    options.querySelectorAll('[data-percent-choice]').forEach((button) => button.addEventListener('click', () => {
      options.querySelectorAll('.mc-btn').forEach((item) => item.classList.remove('selected'));
      button.classList.add('selected');
      selectedMcAnswer = q.options[Number(button.dataset.percentChoice)];
    }));
    options.querySelector('#percentConfirmButton').addEventListener('click', () => window.submitGmatAnswer());
  }

  window.loadGmatQuestion = function patchedLoadGmatQuestion() {
    originalLoadGmatQuestion();
    if (currentTopic === 'percentages') renderPercentChoices();
    renderPercentSupport();
  };

  function advancePercentLearn() {
    current++;
    if (current >= gmatQuestions.length) window.showGmatResults();
    else window.loadGmatQuestion();
  }

  window.submitGmatAnswer = function patchedSubmitGmatAnswer() {
    if (currentTopic !== 'percentages' || percentMode !== 'learn') return originalSubmitGmatAnswer();
    const q = gmatQuestions[current];
    if (!q) return;
    if (locked) {
      advancePercentLearn();
      return;
    }
    if (selectedMcAnswer === null) {
      const button = document.getElementById('percentConfirmButton');
      if (button) button.textContent = 'PICK AN OPTION';
      return;
    }
    locked = true;
    const ok = selectedMcAnswer === q.answer;
    logQ(ok);
    if (ok) correct++;
    else {
      wrong++;
      missedIndices.add(current);
      misses.push({q: q.q.replace(/<[^>]+>/g, ''), yours: selectedMcAnswer, correct: q.answer, explanation: q.explanation});
    }
    document.querySelectorAll('#mcOptions .mc-btn').forEach((button) => { button.disabled = true; });
    const confirm = document.getElementById('percentConfirmButton');
    if (confirm) confirm.textContent = current + 1 >= gmatQuestions.length ? 'SEE RESULTS →' : 'NEXT QUESTION →';
    const feedback = document.getElementById('percentAnswerFeedback');
    feedback.hidden = false;
    feedback.innerHTML = `<div class="percent-feedback-title ${ok ? 'correct' : 'wrong'}">${ok ? 'CORRECT' : 'REVIEW THE BASE'}</div><p><strong>Answer:</strong> ${esc(q.answer)}</p><div>${q.explanation}</div><button type="button" class="percent-action" id="percentNextButton">${current + 1 >= gmatQuestions.length ? 'SEE RESULTS' : 'NEXT QUESTION →'}</button>`;
    feedback.querySelector('#percentNextButton').addEventListener('click', advancePercentLearn);
    feedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  window.showGmatResults = function patchedShowGmatResults() {
    if (currentTopic !== 'percentages' || percentMode !== 'learn') return originalShowGmatResults();
    clearInterval(timerInterval);
    if (qTimerInterval) clearInterval(qTimerInterval);
    document.getElementById('drillScreen').style.display = 'none';
    document.getElementById('percentQuestionSupport')?.style.setProperty('display', 'none');
    document.getElementById('resultsScreen').classList.add('show');
    const pct = Math.round(correct / gmatQuestions.length * 100);
    document.getElementById('resultsTitle').textContent = 'PRACTICE COMPLETE';
    document.getElementById('scoreBig').textContent = `${correct}/${gmatQuestions.length}`;
    document.getElementById('scoreSub').textContent = `${pct}% ACCURACY · feedback shown after each question`;
    document.getElementById('skillBreakdown').innerHTML = '';
    document.getElementById('missesSection').style.display = 'none';
    document.getElementById('retryBtn').style.display = 'none';
  };

  window.selectTopic = function patchedSelectTopic(topic) {
    originalSelectTopic(topic);
    setPercentModeUi(topic === 'percentages');
  };

  window.startGmatDrill = async function patchedStartGmatDrill() {
    if (currentTopic !== 'percentages') {
      return originalStartGmatDrill();
    }

    try {
      const bank = await loadPercentageBank();
      const count = parseInt(document.getElementById('gmatCountSelect').value, 10);
      if (percentMode === 'learn' && timerMode === 'total') setTimerMode('per');
      timeLimit = percentMode === 'learn' ? 0 : timerMode === 'per' ? parseInt(document.getElementById('gmatTimeSelect').value, 10) : 0;
      gmatQuestions = pickPercentageQuestions(bank, count);
      if (!gmatQuestions.length) {
        alert('No MR Percents questions match these filters. Try another focus or question type.');
        return;
      }
      current = 0;
      correct = 0;
      wrong = 0;
      misses = [];
      missedIndices = new Set();
      elapsed = 0;

      document.getElementById('gmatSettings').classList.remove('show');
      document.getElementById('topicScreen').classList.remove('show');
      document.getElementById('resultsScreen').classList.remove('show');
      document.getElementById('drillScreen').style.display = 'block';
      document.getElementById('countdownTrack').style.display = timeLimit > 0 ? 'block' : 'none';

      startGmatClock();
      window.loadGmatQuestion();
    } catch (err) {
      alert('Could not start Percentages. Check the browser console for the error.');
      console.error(err);
    }
  };

  window.showStart = function patchedShowStart() {
    originalShowStart();
    document.getElementById('percentStudyScreen')?.classList.remove('show');
    if (appMode === 'gmat' && currentTopic === 'percentages') {
      setPercentModeUi(true);
    }
  };

  window.setAppMode = function patchedSetAppMode(mode) {
    document.getElementById('percentStudyScreen')?.classList.remove('show');
    return originalSetAppMode(mode);
  };

  window.backToTopics = function patchedBackToTopics() {
    document.getElementById('percentStudyScreen')?.classList.remove('show');
    return originalBackToTopics();
  };

  document.addEventListener('DOMContentLoaded', () => {
    ensurePercentPanel();
  });
})();
