
let subjects = [];
let questions = [];
let currentSubject = null;
let session = [];
let index = 0;
let answered = false;
let drawing = false;
let toolCards = {};

const $ = id => document.getElementById(id);

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

function buildQuestionVisual(visual) {
    if (!visual || !visual.src) return '';
    const attribution = visual.sourcePage
        ? '<small class="visual-attribution">Photo: <a href="' + escapeHtml(visual.sourcePage) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(visual.sourceCredit || 'Image source and license') + '</a></small>'
        : '';
    return '<figure class="question-visual">' +
        '<img src="' + escapeHtml(visual.src) + '" alt="' + escapeHtml(visual.alt || 'Technical learning illustration') + '" loading="lazy">' +
        (visual.caption ? '<figcaption>' + escapeHtml(visual.caption) + '</figcaption>' : '') +
        attribution + '</figure>';
}

function buildToolCard(card) {
    if (!card) return '';

    const details = [
        ['Function', card.function],
        ['Common uses', card.uses],
        ['Proper application', card.application],
        ['How to identify it', card.identify]
    ].map(([label, value]) =>
        '<div class="tool-detail"><strong>' + escapeHtml(label) +
        '</strong><p>' + escapeHtml(value) + '</p></div>'
    ).join('');
    const attribution = card.sourcePage
        ? '<small class="visual-attribution">Photo: <a href="' + escapeHtml(card.sourcePage) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(card.sourceCredit || 'Image source and license') + '</a></small>'
        : '';

    return '<section class="tool-learning-card" aria-label="Tool learning card">' +
        '<div class="tool-card-kicker">🌸 TLE VISUAL LEARNING CARD</div>' +
        '<h3>' + escapeHtml(card.name) + '</h3>' +
        (card.image ? '<figure class="tool-card-figure"><img src="' + escapeHtml(card.image) + '" alt="' + escapeHtml(card.alt || card.name + ' technical illustration') + '" loading="lazy">' +
            (card.caption ? '<figcaption class="tool-card-caption">' + escapeHtml(card.caption) + '</figcaption>' : '') + attribution + '</figure>' : '') +
        details +
        '<div class="tool-safety"><strong>⚠ Safety reminders</strong><p>' +
        escapeHtml(card.safety) + '</p></div></section>';
}

const today = () => new Date().toLocaleDateString('en-CA');

function storageKey(key) {
    const uid = window.letLotteryFirebase?.auth?.currentUser?.uid;
    if (uid && (key === 'letlottery_history' || key === 'letlottery_session')) {
        return key + '_' + uid;
    }
    return key;
}

const read = (k, d) => {
    try {
        return JSON.parse(localStorage.getItem(storageKey(k))) ?? d;
    } catch {
        return d;
    }
};

const save = (k, v) =>
    localStorage.setItem(storageKey(k), JSON.stringify(v));

async function loadJson(name) {
    for (const path of [`./${name}`, `data/${name}`]) {
        try {
            const r = await fetch(path, { cache: 'no-store' });
            if (r.ok) return await r.json();
        } catch (e) {}
    }

    throw new Error(`Could not load ${name}. Check repository files.`);
}

async function init() {
    const [s, q, rac, cards, gened, profed, he] = await Promise.all([
        loadJson('subjects.json'),
        loadJson('demo-questions.json'),
        loadJson('ia-question-bank.json').catch(() => loadJson('rac-batch-1.json').catch(() => [])),
        loadJson('tool-cards.json').catch(() => ({})),
        loadJson('gened-reviewer.json').catch(() => []),
        loadJson('profed-reviewer.json').catch(() => []),
        loadJson('home-ec.json').catch(() => [])
    ]);

    subjects = s;
    // Held questions stay in the file but are not asked until reviewed.
    questions = [...q, ...rac, ...he, ...[...gened, ...profed].filter(x => !x.held && !String(x.status || '').toLowerCase().startsWith('held'))];
    toolCards = cards;

    // Load only this signed-in learner's cloud records. Older browser-only
    // records remain untouched and are not transferred between accounts.
    if (window.letLotteryCloud) {
        await window.letLotteryCloud.ready;
        await hydrateCloudAccount();
    }

    renderSubjects();
    renderStats();
    renderHistory();
    restoreDraw();
    renderResume();
    organizeDashboard();
    refreshLearningReview();
    showPage('dailyLottery');
}

let cloudHydrationInProgress = null;

async function hydrateCloudAccount() {
    if (!window.letLotteryCloud || !window.letLotteryCloud.getUser()) return;
    if (cloudHydrationInProgress) return cloudHydrationInProgress;

    cloudHydrationInProgress = (async () => {
        try {
            const data = await window.letLotteryCloud.loadAccountData();

            // Prefer an already-saved local attempt. Otherwise restore this
            // account's private cloud attempt without changing its question order.
            if (!savedAttempt() && data.activeAttempt) {
                save(SESSION, data.activeAttempt);
            }

            // Merge cloud score records into this account's local cache.
            const localHistory = read('letlottery_history', []);
            const byId = new Map();
            [...data.history, ...localHistory].forEach(record => {
                const key = record.attemptId || [
                    record.date, record.subjectId, record.score
                ].join('_');
                byId.set(key, record);
            });
            const merged = [...byId.values()].sort((a, b) =>
                String(b.date || '').localeCompare(String(a.date || ''))
            );
            save('letlottery_history', merged);
            renderStats();
            renderHistory();
            renderSubjects();
            renderResume();
            refreshLearningReview();
            window.letLotteryCloud.setStatus('Cloud progress synced', 'ready');
        } catch (error) {
            console.error('[LET Subject Lottery] Could not load learner cloud data:', error);
            window.letLotteryCloud.setStatus('Cloud sync unavailable', 'error');
        }
    })();

    try {
        await cloudHydrationInProgress;
    } finally {
        cloudHydrationInProgress = null;
    }
}

window.addEventListener('letlottery-auth-changed', event => {
    if (event.detail && event.detail.user) {
        hydrateCloudAccount();
    } else {
        // Clear in-memory quiz state on sign-out. Account-specific local data
        // remains stored under that learner's UID.
        attempt = null;
        session = [];
        index = 0;
    }
});

function renderSubjects() {
    const h = read('letlottery_history', []);
    const open = [...document.querySelectorAll('#subjectGroups details[open]')].map(d => d.dataset.id);
    const groups = [['GENED', 'GENERAL EDUCATION'], ['PROFED', 'PROFESSIONAL EDUCATION'], ['MAJORS', 'MAJOR / TLE']];

    $('subjectGroups').innerHTML = groups.map(([key, label]) => `<div class="group-title">${label}</div>` +
        subjects.filter(x => x.group === key).map(x => {
            const qs = questions.filter(q => q.subjectId === x.id);
            const tries = h.filter(a => a.subjectId === x.id);
            const right = tries.reduce((n, a) => n + a.correct, 0);
            const total = tries.reduce((n, a) => n + a.total, 0);
            const topics = [...new Set(qs.map(q => q.topic))].map(t => {
                let c = 0, n = 0;
                tries.forEach(a => { const v = (a.topics || {})[t]; if (v) { c += v[0]; n += v[1]; } });
                return `<li>${escapeHtml(t)}: ${qs.filter(q => q.topic === t).length} questions${n ? ` · ${Math.round(c / n * 100)}% correct` : ''}</li>`;
            }).join('');
            const record = tries.length
                ? `Attempts: ${tries.length} · Latest: ${tries[0].percent}% · Best: ${Math.max(...tries.map(a => a.percent))}% · Average: ${Math.round(tries.reduce((n, a) => n + a.percent, 0) / tries.length)}%<br>Answered: ${total} · Correct: ${right} · Incorrect: ${total - right}<br>Progress (oldest first): ${tries.map(a => a.percent + '%').reverse().join(' → ')}`
                : 'No scored attempts yet.';
            return `<details data-id="${x.id}" ${open.includes(x.id) ? 'open' : ''} style="padding:8px 0"><summary>${x.id} · ${escapeHtml(x.name)} (${qs.length}/200)</summary><p>${record}</p><ul>${topics}</ul></details>`;
        }).join('')).join('');
}

function getDraw() {
    const draws = read('letlottery_draws', {});
    const day = today();

    // Only subjects with actual questions are eligible.
    const availableSubjects = subjects.filter(subject =>
        questions.some(q => q.subjectId === subject.id)
    );

    if (!availableSubjects.length) {
        throw new Error('No subjects have available questions yet.');
    }

    // Keep today's saved draw only if it is still available.
    if (draws[day] && availableSubjects.some(
        s => s.id === draws[day].subjectId
    )) {
        return draws[day];
    }

    // Remove an invalid saved draw.
    delete draws[day];

    const dates = Object.keys(draws).sort();
    const previousSubject = dates.length
        ? draws[dates[dates.length - 1]].subjectId
        : null;

    let pool = availableSubjects.filter(
        s => s.id !== previousSubject
    );

    if (!pool.length) pool = availableSubjects;

    const pick = pool[Math.floor(Math.random() * pool.length)];

    draws[day] = {
        subjectId: pick.id,
        date: day
    };

    save('letlottery_draws', draws);

    return draws[day];
}

function restoreDraw() {
    const draws = read('letlottery_draws', {});
    const day = today();
    const d = draws[day];

    // No saved draw? Keep the lottery button ready.
    if (!d) {
        $('drawBtn').disabled = false;
        return;
    }

    // Check whether the saved subject still has questions.
    const hasQuestions = questions.some(
        q => q.subjectId === d.subjectId
    );

    // If unavailable, remove the old draw.
    if (!hasQuestions) {
        delete draws[day];
        save('letlottery_draws', draws);

        currentSubject = null;
        $('drawBtn').disabled = false;
        $('drawBtn').textContent = 'DRAW YOUR DAILY SUBJECT →';

        return;
    }

    showDraw(d.subjectId, false);
}

function showDraw(id, animate = true) {
    currentSubject = subjects.find(s => s.id === id);

    if (!currentSubject) return;

    $('drawResult').innerHTML = `
        <div class="lottery-icon">🌸 ✨</div>
        <div class="draw-group">${groupName(currentSubject.group)}</div>
        <div class="draw-name">${currentSubject.name}</div>
        <p>Today's selected subject · おめでとう!</p>
    `;

    $('scrollWrap').querySelector('.fortune-scroll b').textContent = '大吉';

    const hasPack = questions.some(q => q.subjectId === id);

    $('drawBtn').textContent = hasPack
        ? (id === 'S25'
            ? 'START INDUSTRIAL ARTS REVIEW →'
            : 'START AVAILABLE QUESTIONS →')
        : 'QUESTION PACK COMING SOON';

    // The button's click handler is registered only once below.
    $('drawBtn').disabled = !hasPack;

    $('drawNote').textContent =
        'The draw is locked for today. This subject may return on a future day.';

    $('drawPrompt').textContent =
        'TODAY’S FORTUNE HAS BEEN REVEALED';

    $('drawStage').classList.remove('is-drawing');

    if (animate) {
        $('drawStage').classList.remove('reveal');
        void $('drawStage').offsetWidth;
        $('drawStage').classList.add('reveal');
    }
}

function groupName(g) {
    return g === 'GENED'
        ? 'GENERAL EDUCATION'
        : g === 'PROFED'
            ? 'PROFESSIONAL EDUCATION'
            : 'MAJOR / TLE';
}

function petals(n = 22) {
    const symbols = ['✿', '❀', '✧'];

    for (let i = 0; i < n; i++) {
        const el = document.createElement('span');

        el.className = 'sakura-petal';
        el.textContent = symbols[Math.floor(Math.random() * symbols.length)];

        el.style.setProperty('--left', `${Math.random() * 100}vw`);
        el.style.setProperty('--duration', `${2.4 + Math.random() * 2.8}s`);
        el.style.setProperty('--size', `${10 + Math.random() * 12}px`);
        el.style.setProperty('--drift', `${-90 + Math.random() * 180}px`);

        document.body.appendChild(el);

        setTimeout(() => el.remove(), 5600);
    }
}

async function drawWithAnimation() {
    if (drawing) return;

    drawing = true;

    const btn = $('drawBtn');
    const stage = $('drawStage');

    btn.disabled = true;
    btn.textContent = 'SHAKING THE FORTUNE BOX…';

    stage.classList.remove('reveal');
    stage.classList.add('is-drawing');

    $('drawPrompt').textContent =
        'SHAKING… GOOD FORTUNE IS ON ITS WAY';

    $('drawResult').innerHTML = `
        <div class="lottery-icon">🌸</div>
        <h2>Choosing your subject…</h2>
        <p>One subject. One challenge. Your daily fortune awaits.</p>
    `;

    $('scrollWrap').style.height = '0';
    $('scrollWrap').style.opacity = '0';

    petals(26);

    await new Promise(resolve => setTimeout(resolve, 4300));

    try {
        const d = getDraw();

        stage.classList.remove('is-drawing');

        showDraw(d.subjectId, true);

        petals(18);
    } catch (error) {
        console.error(error);
        $('drawResult').innerHTML = `
            <h2>Something went wrong</h2>
            <p>Please check your subject list.</p>
        `;
        btn.textContent = "TRY AGAIN →";
        btn.disabled = false;
    }

    drawing = false;
}

// FIXED: One button handler controls both lottery and quiz.
function handleDrawButtonClick() {
    if (drawing) return;

    const todaysDraw = read('letlottery_draws', {})[today()];

    const hasQuestions = currentSubject &&
        questions.some(q => q.subjectId === currentSubject.id);

    if (
        todaysDraw &&
        currentSubject &&
        todaysDraw.subjectId === currentSubject.id &&
        hasQuestions
    ) {
        startQuiz();
        return;
    }

    drawWithAnimation();
}


$('drawBtn').addEventListener('click', handleDrawButtonClick);

const SESSION = 'letlottery_session';
let attempt = null;

function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function saveAttempt() {
    try {
        save(SESSION, attempt);
        if (attempt && window.letLotteryCloud) {
            window.letLotteryCloud.saveActiveAttempt(attempt).catch(error => {
                console.warn('[LET Subject Lottery] Cloud progress save failed:', error);
                window.letLotteryCloud.setStatus('Cloud save pending', 'error');
            });
        }
    } catch {
        alert('Your progress could not be saved. Browser storage may be full or blocked.');
    }
}

function savedAttempt() {
    const a = read(SESSION, null);
    const ok = a && Array.isArray(a.ids) && a.ids.length && a.order && a.picks &&
        a.index >= 0 && a.index < a.ids.length &&
        subjects.some(s => s.id === a.subjectId) &&
        a.ids.every(id => questions.some(q => q.id === id && a.order[id]));
    return ok ? a : null;
}

function renderResume() {
    const slot = $('reviewResumeSlot');
    if (!slot) return;
    const a = savedAttempt();
    if (!a) { slot.innerHTML = '<p class="page-intro">No unfinished examination is saved right now.</p>'; return; }
    slot.innerHTML = '<div class="resume-card"><div class="section-kicker">SAVED EXAMINATION</div><strong>' + escapeHtml(subjects.find(s => s.id === a.subjectId).name) + '</strong><p>Paused at Question ' + (a.index + 1) + ' of ' + a.ids.length + '. Your answers and question order are saved.</p><button type="button" class="primary-btn" id="resumeBtn">CONTINUE FROM QUESTION ' + (a.index + 1) + ' →</button></div>';
    $('resumeBtn').onclick = () => openQuiz(savedAttempt());
}

function startQuiz() {
    if (!currentSubject) return;
    const old = savedAttempt();
    if (old && old.subjectId === currentSubject.id) return openQuiz(old);
    if (old && !confirm('You have an unfinished quiz. Start a new one and discard it?')) return;

    const picked = shuffle(questions.filter(q => q.subjectId === currentSubject.id)).slice(0, 200);
    if (!picked.length) return alert('The question pack for this subject has not been added yet.');

    const order = {};
    picked.forEach(q => order[q.id] = shuffle(q.options.map(o => o[0])));
    attempt = { attemptId: 'attempt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9), subjectId: currentSubject.id, ids: picked.map(q => q.id), order, picks: {}, index: 0, status: 'in-progress', startedAt: new Date().toISOString() };
    saveAttempt();
    openQuiz(attempt);
}

function openQuiz(a) {
    if (!a) return;
    attempt = a;
    attempt.status = 'in-progress';
    attempt.resumedAt = new Date().toISOString();
    saveAttempt();
    const subject = subjects.find(s => s.id === a.subjectId);
    session = a.ids.map(id => questions.find(q => q.id === id));
    index = a.index;

    $('homeView').classList.add('hidden');
    $('quizView').classList.remove('hidden');
    document.querySelectorAll('[data-area]').forEach(button => {
        const active = button.dataset.area === 'reviewChallenge';
        button.classList.toggle('active', active);
        button.setAttribute('aria-current', active ? 'page' : 'false');
    });
    $('quizGroup').textContent = groupName(subject.group);
    $('quizSubject').textContent = subject.name;
    $('batchLabel').textContent = `${session.length} QUESTIONS`;
    renderQuestion();
}

// Letter shown on screen for an original answer letter.
const shown = (q, letter) => 'ABCDE'[attempt.order[q.id].indexOf(letter)];

function renderQuestion() {
    const q = session[index];
    answered = false;

    $('feedback').classList.add('hidden');
    $('nextBtn').classList.add('hidden');
    $('questionCount').textContent = `Question ${index + 1} / ${session.length}`;
    $('topicLabel').textContent = q.topic;
    $('progressFill').style.width = `${(index + (attempt.picks[q.id] ? 1 : 0)) / session.length * 100}%`;
    attempt.index = index;
    saveAttempt();
    $('questionText').textContent = q.question;

    $('options').innerHTML = attempt.order[q.id].map(letter => `
        <button class="option" data-letter="${letter}">
            <span class="letter">${shown(q, letter)}</span>
            <span>${escapeHtml(q.options.find(o => o[0] === letter).slice(3))}</span>
        </button>
    `).join('');

    document.querySelectorAll('.option').forEach(b =>
        b.addEventListener('click', () => submitAnswer(b.dataset.letter)));

    if (attempt.picks[q.id]) submitAnswer(attempt.picks[q.id]);
}

function submitAnswer(letter) {
    if (answered) return;

    answered = true;

    const q = session[index];
    const correct = letter === q.answer;
    attempt.picks[q.id] = letter;

    // Keep a durable explanation record for every answered question.
    if (!attempt.reviewItems) attempt.reviewItems = {};
    const optionText = key => (q.options.find(o => o[0] === key) || '').slice(3);
    attempt.reviewItems[q.id] = {
        questionId: q.id,
        subjectId: q.subjectId,
        subject: subjects.find(s => s.id === q.subjectId)?.name || q.subjectId,
        topic: q.topic || '',
        question: q.question || '',
        selectedLetter: letter,
        selectedText: optionText(letter),
        correctLetter: q.answer,
        correctText: optionText(q.answer),
        isCorrect: correct,
        explanation: q.explanation || '',
        clues: q.clues || [],
        wrongOptions: q.wrongOptions || {},
        options: q.options || [],
        toolCard: toolCards[q.id] || null,
        visual: q.visual || null,
        answeredAt: new Date().toISOString()
    };
    saveAttempt();

    document.querySelectorAll('.option').forEach(b => {
        b.disabled = true;

        if (b.dataset.letter === q.answer) {
            b.classList.add('correct');
        }

        if (b.dataset.letter === letter && !correct) {
            b.classList.add('incorrect');
        }
    });

    const clues = (q.clues || []).map(c => `
        <div class="clue">
            <strong>“${c.phrase}”</strong>
            <br>
            <span class="arrow">↓ CLUE POINTS TO ↓</span>
            <br>
            ${c.meaning}
        </div>
    `).join('');

    const wrong = Object.entries(q.wrongOptions || {}).sort((a, b) => shown(q, a[0]).localeCompare(shown(q, b[0]))).map(([k, v]) => `
        <div class="wrong">
            <strong>${shown(q, k)}:</strong> ${v}
        </div>
    `).join('');

    $('feedback').innerHTML = `
        <div class="section-kicker">5 · LEARNING REVIEW</div>
        <h3 style="color:${correct ? 'var(--green)' : 'var(--red)'}">
            ${correct ? '✓ Correct!' : '✕ Not quite — the correct answer is ' + shown(q, q.answer)}
        </h3>

        <p>${q.explanation ? '<strong>Why this answer?</strong> ' + q.explanation : 'This answer comes from the reviewer answer key. It is not verified yet and has no explanation yet.'}</p>
        ${q.source ? '<p><small>Source: ' + escapeHtml(q.source) + '</small></p>' : ''}

        ${buildQuestionVisual(q.visual)}
        ${toolCards[q.id] ? buildToolCard(toolCards[q.id]) : ''}

        ${clues ? '<h3>Question Clue Breakdown</h3><p>These exact phrases in the question point toward the concept:</p>' + clues : ''}
        ${wrong ? '<h3>Why the other options are incorrect</h3>' + wrong : ''}
    `;

    $('feedback').classList.remove('hidden');
    if (typeof refreshLearningReview === 'function') refreshLearningReview();
    $('nextBtn').classList.remove('hidden');

    $('nextBtn').textContent =
        index === session.length - 1
            ? 'FINISH BATCH →'
            : 'NEXT QUESTION →';
}

$('nextBtn').addEventListener('click', () => {
    if (!attempt) return;
    if (index < session.length - 1) {
        index++;
        attempt.index = index;
        saveAttempt();
        renderQuestion();
        window.scrollTo(0, 0);
    } else {
        finishQuiz();
    }
});

function finishQuiz() {
    const topics = {};
    let correct = 0;
    session.forEach(q => {
        const ok = attempt.picks[q.id] === q.answer ? 1 : 0;
        correct += ok;
        const t = topics[q.topic] || (topics[q.topic] = [0, 0]);
        t[0] += ok;
        t[1]++;
    });
    const percent = Math.round(correct / session.length * 100);
    const h = read('letlottery_history', []);
    const completedRecord = {
        attemptId: attempt.attemptId || ('attempt_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9)),
        date: today(),
        subjectId: attempt.subjectId,
        subject: currentSubject && currentSubject.id === attempt.subjectId ? currentSubject.name : subjects.find(s => s.id === attempt.subjectId).name,
        score: `${correct}/${session.length} (${percent}%)`,
        correct,
        total: session.length,
        percent,
        topics,
        reviewItems: Object.values(attempt.reviewItems || {}),
        startedAt: attempt.startedAt || null,
        completedAt: new Date().toISOString()
    };
    h.unshift(completedRecord);
    save('letlottery_history', h);
    if (window.letLotteryCloud) {
        window.letLotteryCloud.completeAttempt(completedRecord).catch(error => {
            console.warn('[LET Subject Lottery] Cloud score save failed:', error);
            window.letLotteryCloud.setStatus('Score sync pending', 'error');
        });
    }
    localStorage.removeItem(storageKey(SESSION));
    attempt = null;
    alert(`Finished! You scored ${correct}/${h[0].total} (${percent}%).`);
    showHome();
}

function showHome() {
    $('quizView').classList.add('hidden');
    $('homeView').classList.remove('hidden');
    renderHistory();
    renderStats();
    renderSubjects();
    renderResume();
    refreshLearningReview();
}

function pauseQuiz() {
    if (!attempt) return showHome();
    attempt.index = index;
    attempt.status = 'paused';
    attempt.pausedAt = new Date().toISOString();
    saveAttempt();
    showHome();
    renderResume();
    showPage('reviewChallenge');
}

$('backBtn').addEventListener('click', pauseQuiz);
const pauseBtn = $('pauseBtn');
if (pauseBtn) pauseBtn.addEventListener('click', pauseQuiz);
window.addEventListener('pagehide', () => { if (attempt) { attempt.index = index; attempt.status = 'paused'; saveAttempt(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && attempt) { attempt.index = index; saveAttempt(); } });

function renderHistory() {
    const h = read('letlottery_history', []);
    $('history').innerHTML = h.length
        ? h.slice(0, 10).map(x => `<div class="history-row"><span><strong>${escapeHtml(x.subject)}</strong><br><small>${x.date}</small></span><strong>${escapeHtml(x.score)}</strong></div>`).join('')
        : 'Your completed challenges will appear here.';
}

function renderStats() {
    const h = read('letlottery_history', []);
    const scores = h.filter(x => typeof x.percent === 'number').map(x => x.percent);
    $('daysDone').textContent = h.length;
    $('bestScore').textContent = scores.length ? Math.max(...scores) + '%' : '—';
}

$('helpBtn').onclick = () =>
    $('helpModal').classList.remove('hidden');

$('closeHelp').onclick = () =>
    $('helpModal').classList.add('hidden');

init().catch(error => {
    console.error(error);

    $('drawResult').innerHTML = `
        <div class="lottery-icon">🌸</div>
        <h2>Could not load the subject list</h2>
        <p>Please check that subjects.json and demo-questions.json are uploaded.</p>
    `;

    $('drawBtn').disabled = true;
});


// Build focused dashboard pages from the existing content blocks.
function organizeDashboard() {
    const home = $('homeView');
    if ($('page-dailyLottery')) return;
    const hero = home.querySelector('.hero');
    const draw = $('dailyLottery');
    const stats = $('myProgress');
    const library = $('subjectLibrary');
    const historyPanel = $('history').closest('.panel');
    const notice = home.querySelector('.notice');
    const rac = home.querySelector('.rac-visual-panel');
    const makePage = (id) => { const el = document.createElement('section'); el.id = id; el.className = 'page-view'; el.dataset.pageView = id.replace('page-',''); home.appendChild(el); return el; };
    const dailyPage = makePage('page-dailyLottery'); dailyPage.append(hero, draw);
    const libraryPage = makePage('page-subjectLibrary'); libraryPage.classList.add('hidden'); libraryPage.append(library, rac);
    const progressPage = makePage('page-myProgress'); progressPage.classList.add('hidden'); progressPage.append(stats, historyPanel, notice);
    const challengePage = makePage('page-reviewChallenge'); challengePage.classList.add('hidden');
    challengePage.innerHTML = '<section class="panel section-welcome"><div class="section-kicker">REVIEW CHALLENGE · 挑戦</div><h2>Your examination workspace</h2><p class="page-intro">Continue your saved attempt, or draw today’s subject to begin a new challenge.</p><div id="reviewResumeSlot"></div><button class="primary-btn" id="reviewGoLottery" type="button">GO TO TODAY’S LOTTERY →</button></section>';
    const learningPage = makePage('page-learningReview'); learningPage.classList.add('hidden');
    learningPage.innerHTML = '<section class="panel"><div class="section-kicker">LEARNING REVIEW · 復習</div><h2>Learn from every answer</h2><p class="page-intro">Review correct answers, question clues, explanations, and why other choices are less suitable.</p><div id="learningReviewContent"><div class="empty-state"><span>✿</span><strong>No answer review yet</strong><p>Complete a question in Review Challenge to see its explanation here.</p></div></div></section>';
    $('reviewGoLottery').addEventListener('click', () => showPage('dailyLottery'));
}

function showPage(area) {
    document.querySelectorAll('[data-page-view]').forEach(view => view.classList.toggle('hidden', view.dataset.pageView !== area));
    document.querySelectorAll('[data-area]').forEach(button => { const active = button.dataset.area === area; button.classList.toggle('active', active); button.setAttribute('aria-current', active ? 'page' : 'false'); });
    if (area === 'learningReview') refreshLearningReview();
    window.scrollTo({top:0,behavior:'smooth'});
}

function refreshLearningReview() {
    const target = $('learningReviewContent');
    if (!target) return;

    const records = [];
    const active = savedAttempt();
    if (active && active.reviewItems) {
        Object.values(active.reviewItems).forEach(item => records.push({
            ...item,
            attemptId: active.attemptId || 'active',
            attemptStatus: 'In progress',
            date: active.startedAt || ''
        }));
    }

    read('letlottery_history', []).forEach(record => {
        (record.reviewItems || []).forEach(item => records.push({
            ...item,
            attemptId: record.attemptId || record.date,
            attemptStatus: 'Completed',
            date: record.date || record.completedAt || ''
        }));
    });

    const unique = new Map();
    records.forEach(item => unique.set(
        String(item.attemptId) + '_' + String(item.questionId),
        item
    ));
    const items = [...unique.values()].sort((a, b) =>
        String(b.answeredAt || b.date || '').localeCompare(String(a.answeredAt || a.date || ''))
    );

    if (!items.length) {
        target.innerHTML = '<div class="empty-state"><span>✿</span><strong>No answer review yet</strong><p>Answer questions in Review Challenge. Your explanations and clues will be saved here for later study.</p></div>';
        return;
    }

    target.innerHTML = '<div class="learning-review-summary"><strong>' + items.length +
        ' saved answer' + (items.length === 1 ? '' : 's') +
        '</strong><p>Includes answers from unfinished and completed challenges. Your review records stay with your signed-in account.</p></div>' +
        items.map((item, i) => {
            const clues = (item.clues || []).map(clue =>
                '<div class="clue"><strong>“' + escapeHtml(clue.phrase) +
                '”</strong><br><span class="arrow">↓ CLUE POINTS TO ↓</span><br>' +
                escapeHtml(clue.meaning) + '</div>'
            ).join('');
            const wrong = Object.entries(item.wrongOptions || {}).map(([key, explanation]) =>
                '<div class="wrong"><strong>' + escapeHtml(key) + ':</strong> ' +
                escapeHtml(explanation) + '</div>'
            ).join('');
            const tool = item.toolCard ? buildToolCard(item.toolCard) : '';
            const visual = buildQuestionVisual(item.visual);
            return '<article class="learning-review-entry">' +
                '<div class="section-kicker">' + escapeHtml(item.subject || 'LET REVIEW') +
                ' · ' + escapeHtml(item.topic || 'Topic not specified') + '</div>' +
                '<h3>Question: ' + escapeHtml(item.question || '') + '</h3>' +
                '<p><strong>Your answer:</strong> ' + escapeHtml(item.selectedLetter) +
                '. ' + escapeHtml(item.selectedText) + '</p>' +
                '<p><strong>Correct answer:</strong> ' + escapeHtml(item.correctLetter) +
                '. ' + escapeHtml(item.correctText) + '</p>' +
                '<p><strong>Result:</strong> ' + (item.isCorrect ? '✓ Correct' : '✕ Incorrect') +
                ' · <small>' + escapeHtml(item.attemptStatus) + ' · ' +
                escapeHtml(item.date ? String(item.date).slice(0, 10) : '') + '</small></p>' +
                (item.explanation ? '<p><strong>Why this is the best answer:</strong> ' +
                    escapeHtml(item.explanation) + '</p>' :
                    '<p>This item does not yet have a verified explanation.</p>') +
                visual +
                (clues ? '<h4>Question clues</h4>' + clues : '') +
                (wrong ? '<h4>Why other options are less suitable</h4>' + wrong : '') +
                tool + '</article>';
        }).join('');
}

document.querySelectorAll('[data-area]').forEach(button => button.addEventListener('click', () => {
    const area = button.dataset.area;
    if (area === 'reviewChallenge') {
        const saved = savedAttempt();
        if (saved) return openQuiz(saved);
        $('quizView').classList.add('hidden'); $('homeView').classList.remove('hidden'); renderResume(); showPage(area); return;
    }
    if (area === 'learningReview') {
        $('quizView').classList.add('hidden'); $('homeView').classList.remove('hidden'); refreshLearningReview(); showPage(area); return;
    }
    $('quizView').classList.add('hidden'); $('homeView').classList.remove('hidden'); showHome(); showPage(area);
}));
