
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

    return '<section class="tool-learning-card" aria-label="Tool learning card">' +
        '<div class="tool-card-kicker">🌸 TLE / RAC VISUAL LEARNING CARD</div>' +
        '<h3>' + escapeHtml(card.name) + '</h3>' +
        '<a class="tool-card-figure" href="./rac-visual-atlas.png" target="_blank" rel="noopener">' +
        '<img src="./rac-visual-atlas.png" alt="RAC visual atlas reference for ' + escapeHtml(card.name) + '" loading="lazy">' +
        '</a>' +
        '<p class="tool-card-caption">Open the RAC visual atlas to inspect the illustrated tool references.</p>' +
        details +
        '<div class="tool-safety"><strong>⚠ Safety reminders</strong><p>' +
        escapeHtml(card.safety) + '</p></div></section>';
}

const today = () => new Date().toLocaleDateString('en-CA');

const read = (k, d) => {
    try {
        return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
        return d;
    }
};

const save = (k, v) =>
    localStorage.setItem(k, JSON.stringify(v));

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
    const [s, q, rac, cards] = await Promise.all([
        loadJson('subjects.json'),
        loadJson('demo-questions.json'),
        loadJson('rac-batch-1.json').catch(() => []),
        loadJson('tool-cards.json').catch(() => ({}))
    ]);

    subjects = s;
    questions = [...q, ...rac];
    toolCards = cards;

    renderSubjects();
    renderStats();
    renderHistory();
    restoreDraw();
}

function renderSubjects() {
    const groups = [
        ['GENED', 'GENERAL EDUCATION'],
        ['PROFED', 'PROFESSIONAL EDUCATION'],
        ['MAJORS', 'MAJOR / TLE']
    ];

    $('subjectGroups').innerHTML = groups.map(([key, label]) => `
        <div class="group-title">${label}</div>
        <div class="subject-list">
            ${subjects.filter(x => x.group === key).map(x => `
                <div class="subject-item">
                    <span>${x.id}</span>${x.name}
                </div>
            `).join('')}
        </div>
    `).join('');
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
            ? 'START RAC BATCH 1 →'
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

function startQuiz() {
    if (!currentSubject) return;

    const available = questions.filter(
        q => q.subjectId === currentSubject.id
    );

    if (!available.length) {
        alert('The question pack for this subject has not been added yet.');
        return;
    }

    session = available.slice();
    index = 0;
    answered = false;

    $('homeView').classList.add('hidden');
    $('quizView').classList.remove('hidden');

    $('quizGroup').textContent = groupName(currentSubject.group);
    $('quizSubject').textContent = currentSubject.name;

    $('batchLabel').textContent =
        currentSubject.id === 'S25'
            ? 'BATCH 1 / 4 · 50 QUESTIONS'
            : 'AVAILABLE QUESTIONS';

    renderQuestion();
}

function renderQuestion() {
    const q = session[index];

    answered = false;

    $('feedback').classList.add('hidden');
    $('nextBtn').classList.add('hidden');

    $('questionCount').textContent =
        `Question ${index + 1} / ${session.length}`;

    $('topicLabel').textContent = q.topic;

    $('progressFill').style.width =
        `${index / session.length * 100}%`;

    $('questionText').textContent = q.question;

    $('options').innerHTML = q.options.map(o => `
        <button class="option" data-letter="${o[0]}">
            <span class="letter">${o[0]}</span>
            <span>${o.slice(3)}</span>
        </button>
    `).join('');

    document.querySelectorAll('.option').forEach(b => {
        b.addEventListener('click', () => {
            submitAnswer(b.dataset.letter);
        });
    });
}

function submitAnswer(letter) {
    if (answered) return;

    answered = true;

    const q = session[index];
    const correct = letter === q.answer;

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

    const wrong = Object.entries(q.wrongOptions || {}).map(([k, v]) => `
        <div class="wrong">
            <strong>${k}:</strong> ${v}
        </div>
    `).join('');

    $('feedback').innerHTML = `
        <h3 style="color:${correct ? 'var(--green)' : 'var(--red)'}">
            ${correct ? '✓ Correct!' : '✕ Not quite — the correct answer is ' + q.answer}
        </h3>

        <p><strong>Why this answer?</strong> ${q.explanation}</p>

        ${toolCards[q.id] ? buildToolCard(toolCards[q.id]) : ''}

        <h3>Question Clue Breakdown</h3>
        <p>These exact phrases in the question point toward the concept:</p>

        ${clues}

        <h3>Why the other options are incorrect</h3>

        ${wrong}
    `;

    $('feedback').classList.remove('hidden');
    $('nextBtn').classList.remove('hidden');

    $('nextBtn').textContent =
        index === session.length - 1
            ? 'FINISH BATCH →'
            : 'NEXT QUESTION →';
}

$('nextBtn').addEventListener('click', () => {
    if (index < session.length - 1) {
        index++;
        renderQuestion();
    } else {
        finishQuiz();
    }
});

function finishQuiz() {
    const h = read('letlottery_history', []);

    h.unshift({
        date: today(),
        subject: currentSubject.name,
        score: 'Batch completed',
        count: session.length
    });

    save('letlottery_history', h.slice(0, 30));

    $('quizView').classList.add('hidden');
    $('homeView').classList.remove('hidden');

    renderHistory();
    renderStats();
}

$('backBtn').addEventListener('click', () => {
    $('quizView').classList.add('hidden');
    $('homeView').classList.remove('hidden');
});

function renderHistory() {
    const h = read('letlottery_history', []);

    $('history').innerHTML = h.length
        ? h.slice(0, 5).map(x => `
            <div class="history-row">
                <span>
                    <strong>${x.subject}</strong>
                    <br>
                    <small>${x.date}</small>
                </span>
                <strong>${x.score}</strong>
            </div>
        `).join('')
        : 'Your completed challenges will appear here.';
}

function renderStats() {
    const h = read('letlottery_history', []);

    $('daysDone').textContent = h.length;
    $('bestScore').textContent = '—';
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
