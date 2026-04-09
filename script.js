// ============================================================
// PRO EXAM v10 Ultimate — Full Script (Fixed & Enhanced)
// Google Sheets Backend + All Features + Anti-Cheat Tab Switch
// ============================================================

// ---------- CONFIGURABLE ENDPOINTS (Replace with actual URLs) ----------
const AUTH_URL = "https://script.google.com/macros/s/AKfycbz5f2V0eKXyglWPZ6tiWC0P1ASBjJc4d_9nKfWoCYJSHhPJSn5opLxkIRamjfp3UuiyMA/exec";
const CLOUD_DB_URL = "https://script.google.com/macros/s/AKfycbz5f2V0eKXyglWPZ6tiWC0P1ASBjJc4d_9nKfWoCYJSHhPJSn5opLxkIRamjfp3UuiyMA/exec";
const LEADERBOARD_URL = "https://script.google.com/macros/s/AKfycbz5f2V0eKXyglWPZ6tiWC0P1ASBjJc4d_9nKfWoCYJSHhPJSn5opLxkIRamjfp3UuiyMA/exec";

// ---------- SUBJECT NAMES (Uzbek) ----------
const subjectNames = {
    musiqa_nazariyasi: "Musiqa nazariyasi",
    cholgu_ijrochiligi: "Cholg'u ijrochiligi",
    vokal_ijrochiligi: "Vokal ijrochiligi",
    metodika_repertuar: "Metodika"
};

// ---------- GLOBAL STATE ----------
let bank = [];
let currentTest = [];
let userAnswers = [];
let currentIndex = 0;
let currentUser = null;
let timerInterval;
let stats = { learned: [], errors: [], history: [] };
let pendingSubject = null;
let pendingLevelQs = [];
let testType = null;
let diffTime = 900;
let orderMode = 'random';
let isExamMode = false;
let testModeName = "";
let donateTriggerCount = parseInt(localStorage.getItem('adham_donate_trigger')) || 0;
let comboCount = 0;
let hackerStreak = 0;
let lastAnswerTime = 0;
let totalErrorsInTest = 0;
let cheatWarnings = 0;
let tabSwitchCount = 0;          // Anti-Cheat tab switch hisoblagichi
let currentRentgenView = 'all';
let currentChartPeriod = 'daily';
let deferredPrompt;

// Audio context
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

// ---------- INITIALIZATION ----------
window.onload = async () => {
    await loadData();
    restoreAuthState();
    restoreTheme();
    restoreComfortEye();
    updateGreeting();
    setupPWAInstall();
};

// ---------- DEVICE ID (localStorage) ----------
async function getOrCreateDeviceId() {
    let id = localStorage.getItem('adham_device_id');
    if (!id) {
        id = 'dev_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
        localStorage.setItem('adham_device_id', id);
    }
    return id;
}

// ---------- PWA INSTALL ----------
function setupPWAInstall() {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        document.getElementById('install-app-btn').classList.remove('hidden');
    });
    document.getElementById('install-app-btn').addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            document.getElementById('install-app-btn').classList.add('hidden');
        }
        deferredPrompt = null;
    });
}

// ---------- DATA LOADING ----------
async function loadData() {
    const files = ['musiqa_nazariyasi.json', 'cholgu_ijrochiligi.json', 'vokal_ijrochiligi.json', 'metodika_repertuar.json'];
    let globalId = 1;
    for (const f of files) {
        try {
            const res = await fetch(f);
            const data = await res.json();
            const subName = f.replace('.json', '');
            data.forEach(q => {
                let opts = q.options.filter(o => o !== null && o !== undefined && o.toString().trim() !== '');
                let uniqueOpts = [...new Set(opts)];
                let correctText = q.options[q.answer];
                if (uniqueOpts.length === 3) uniqueOpts.push("Barcha javoblar to'g'ri");
                bank.push({ id: globalId++, subject: subName, q: q.q, originalOpts: uniqueOpts, correctText });
            });
        } catch (e) { console.warn(f + " topilmadi"); }
    }
    document.getElementById('max-learned-total').innerText = `/ ${bank.length}`;
    updateDashboardStats();
    updateCategoryProgress();
}

// ---------- AUTHENTICATION ----------
async function authenticateUser() {
    const login = document.getElementById('auth-login').value.trim();
    const password = document.getElementById('auth-password').value;
    const keygen = document.getElementById('auth-keygen').value.trim();
    const errorEl = document.getElementById('auth-error');
    if (!login || !password) {
        errorEl.innerText = 'Login va Parol majburiy!';
        errorEl.classList.remove('hidden');
        return;
    }
    const btn = document.getElementById('btn-auth');
    btn.innerText = 'Tekshirilmoqda...';
    btn.disabled = true;
    try {
        const deviceId = await getOrCreateDeviceId();
        const res = await fetch(AUTH_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'login', login, password, keygen, deviceId })
        });
        const data = await res.json();
        if (data.success) {
            localStorage.setItem('pro_exam_auth', 'true');
            localStorage.setItem('pro_exam_name', data.name || login);
            document.getElementById('student-name').value = data.name || login;
            switchScreen('auth-screen', 'welcome-screen');
            startHeartbeat();
        } else {
            errorEl.innerText = data.message || 'Xato!';
            errorEl.classList.remove('hidden');
        }
    } catch (e) {
        errorEl.innerText = 'Tarmoq xatosi.';
        errorEl.classList.remove('hidden');
    } finally {
        btn.innerText = 'Kirish · Tasdiqlash';
        btn.disabled = false;
    }
}

function startHeartbeat() {
    setInterval(async () => {
        if (!localStorage.getItem('pro_exam_auth')) return;
        const res = await fetch(AUTH_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'heartbeat', login: localStorage.getItem('pro_exam_name') })
        });
        const data = await res.json();
        if (data.blocked) {
            alert('Siz bloklangansiz!');
            logout();
        }
    }, 60000);
}

// ---------- CLOUD SYNC ----------
async function syncCloudStats() {
    if (!currentUser) return;
    try {
        await fetch(CLOUD_DB_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'save',
                login: currentUser,
                learned: stats.learned,
                errors: stats.errors,
                streak: parseInt(localStorage.getItem('adham_streak')) || 0,
                lastLogin: new Date().toISOString()
            })
        });
    } catch (e) {}
}

async function loadCloudStats() {
    if (!currentUser) return;
    try {
        const res = await fetch(CLOUD_DB_URL, {
            method: 'POST',
            body: JSON.stringify({ action: 'load', login: currentUser })
        });
        const data = await res.json();
        if (data.learned) stats.learned = data.learned;
        if (data.errors) stats.errors = data.errors;
        if (data.lastLogin) {
            document.getElementById('last-login-display').innerText =
                `So'nggi tashrif: ${new Date(data.lastLogin).toLocaleString('uz')}`;
        }
        updateDashboardStats();
        updateCategoryProgress();
        localStorage.setItem('adham_pro_stats', JSON.stringify(stats));
    } catch (e) {}
}

// ---------- RESTORE STATE ----------
function restoreAuthState() {
    if (localStorage.getItem('pro_exam_auth') === 'true') {
        const name = localStorage.getItem('pro_exam_name') || 'Talaba';
        document.getElementById('student-name').value = name;
        document.getElementById('display-name').innerText = name;
        currentUser = name;
        document.getElementById('global-nav').classList.remove('hidden');
        switchScreen('auth-screen', 'welcome-screen');
        loadCloudStats();
    }
}

function restoreTheme() {
    if (localStorage.getItem('theme') === 'dark') {
        document.body.classList.replace('light-mode', 'dark-mode');
        document.getElementById('theme-slider').checked = true;
    }
}

function restoreComfortEye() {
    if (localStorage.getItem('comfort_eye') === 'on') {
        document.body.classList.add('comfort-eye');
        document.getElementById('eye-open-icon').classList.add('active-eye');
        document.getElementById('eye-closed-icon').classList.remove('active-eye');
        document.getElementById('comfortEyeToggle').classList.add('eye-active');
    }
}

// ---------- THEME & COMFORT EYE ----------
function toggleTheme() {
    const slider = document.getElementById('theme-slider');
    if (slider.checked) {
        document.body.classList.replace('light-mode', 'dark-mode');
        localStorage.setItem('theme', 'dark');
    } else {
        document.body.classList.replace('dark-mode', 'light-mode');
        localStorage.setItem('theme', 'light');
    }
}

function toggleComfortEye() {
    const body = document.body;
    const btn = document.getElementById('comfortEyeToggle');
    const openEye = document.getElementById('eye-open-icon');
    const closedEye = document.getElementById('eye-closed-icon');
    if (body.classList.contains('comfort-eye')) {
        body.classList.remove('comfort-eye');
        btn.classList.remove('eye-active');
        closedEye.classList.add('active-eye');
        openEye.classList.remove('active-eye');
        localStorage.setItem('comfort_eye', 'off');
    } else {
        body.classList.add('comfort-eye');
        btn.classList.add('eye-active');
        openEye.classList.add('active-eye');
        closedEye.classList.remove('active-eye');
        localStorage.setItem('comfort_eye', 'on');
    }
}

// ---------- GREETING ----------
function updateGreeting() {
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech';
    document.getElementById('greeting-text').innerText = greet;
}

// ---------- SCREEN NAVIGATION ----------
function switchScreen(hideId, showId) {
    forceCloseAllModals();
    document.querySelectorAll('.screen').forEach(s => { s.classList.add('hidden'); s.classList.remove('active'); });
    document.getElementById(showId).classList.remove('hidden');
    document.getElementById(showId).classList.add('active');
}

function handleLogin() {
    const name = document.getElementById('student-name').value.trim();
    if (name.length < 2) return alert('Ismingizni kiriting!');
    currentUser = name;
    document.getElementById('display-name').innerText = name;
    if (name.toLowerCase() === 'adham') {
        alert('Assalomu alaykum, Admin (Creator)!');
        localStorage.setItem('is_admin', 'true');
    } else {
        localStorage.removeItem('is_admin');
    }
    document.getElementById('global-nav').classList.remove('hidden');
    switchScreen('welcome-screen', 'dashboard-screen');
    updateDashboardStats();
    showRentgenOnDashboard();
    updateDailyStreak();
    updateProgressChart(currentChartPeriod);
    syncCloudStats();
}

function goHome() {
    clearInterval(timerInterval);
    forceCloseAllModals();
    document.getElementById('exit-test-btn').classList.add('hidden');
    document.getElementById('exam-timer').classList.add('hidden');
    document.getElementById('restart-mini-btn').classList.add('hidden');
    document.body.classList.remove('boss-fight-mode');
    document.getElementById('boss-fight-warning').classList.add('hidden');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    cheatWarnings = 0; comboCount = 0; hackerStreak = 0; totalErrorsInTest = 0;
    tabSwitchCount = 0;  // tab switch hisoblagichini tiklash
    switchScreen('test-screen', 'dashboard-screen');
    updateDashboardStats();
    updateProgressChart(currentChartPeriod);
    showRentgenOnDashboard();
    syncCloudStats();
    checkDonateTrigger();
}

function logout() {
    if (confirm('Tizimdan chiqishni xohlaysizmi?')) {
        localStorage.removeItem('pro_exam_auth');
        location.reload();
    }
}

function confirmExit() {
    if (confirm('Testdan chiqishni xohlaysizmi?\nNatijalar saqlanmaydi.')) goHome();
}

// ---------- DONATE MODAL ----------
function checkDonateTrigger() {
    donateTriggerCount++;
    localStorage.setItem('adham_donate_trigger', donateTriggerCount);
    if (donateTriggerCount % 7 === 0) {
        setTimeout(() => {
            document.getElementById('modal-donate').style.display = 'flex';
        }, 300);
    }
}

function closeDonateWithThanks() {
    const modal = document.getElementById('modal-donate');
    modal.style.animation = 'fadeOutUp 0.4s forwards';
    confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    setTimeout(() => {
        modal.style.display = 'none';
        modal.style.animation = '';
    }, 400);
}

function copyCard() {
    const card = document.getElementById('card-num')?.innerText || '9860350141282409';
    navigator.clipboard?.writeText(card).then(() => alert('Karta raqami nusxalandi!'));
}

// ---------- DASHBOARD STATS ----------
function updateDashboardStats() {
    stats.learned = [...new Set(stats.learned)];
    stats.errors = [...new Set(stats.errors)];
    localStorage.setItem('adham_pro_stats', JSON.stringify(stats));
    document.getElementById('learned-count').innerText = stats.learned.length;
    document.getElementById('error-count').innerText = stats.errors.length;
    document.getElementById('error-work-btn').disabled = stats.errors.length === 0;
}

function updateCategoryProgress() {
    for (let sub in subjectNames) {
        const subQs = bank.filter(q => q.subject === sub);
        if (!subQs.length) continue;
        const learned = subQs.filter(q => stats.learned.includes(q.id)).length;
        const pct = Math.round((learned / subQs.length) * 100);
        const el = document.getElementById('prog-' + sub);
        if (el) el.innerText = pct + '%';
    }
}

function updateDailyStreak() {
    const today = new Date().toDateString();
    const last = localStorage.getItem('adham_last_date');
    let streak = parseInt(localStorage.getItem('adham_streak')) || 0;
    if (last !== today) {
        const yest = new Date(); yest.setDate(yest.getDate() - 1);
        streak = (last === yest.toDateString()) ? streak + 1 : 1;
        localStorage.setItem('adham_last_date', today);
        localStorage.setItem('adham_streak', streak);
    }
    document.getElementById('streak-count').innerText = streak;
    const dashStreak = document.getElementById('streak-dash');
    if (dashStreak) dashStreak.innerText = streak;
}

// ---------- RENTGEN DASHBOARD ----------
function showRentgenOnDashboard() {
    if (!bank.length) return;
    document.getElementById('rentgen-dashboard-wrap').style.display = 'block';
    updateDashboardRentgen('all');
}

function setRentgenView(view, btn) {
    currentRentgenView = view;
    document.querySelectorAll('.rentgen-filter .rentgen-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateDashboardRentgen(view);
}

function updateDashboardRentgen(view) {
    const container = document.getElementById('rentgen-dashboard-bars');
    if (!container) return;
    container.innerHTML = '';
    for (let sub in subjectNames) {
        const subQs = bank.filter(q => q.subject === sub);
        if (!subQs.length) continue;
        const learned = subQs.filter(q => stats.learned.includes(q.id)).length;
        const errors = subQs.filter(q => stats.errors.includes(q.id)).length;
        let value, color, suffix;
        if (view === 'errors') {
            value = Math.round((errors / subQs.length) * 100);
            color = 'var(--error)'; suffix = `${errors} xato`;
        } else if (view === 'learned') {
            value = Math.round((learned / subQs.length) * 100);
            color = 'var(--success)'; suffix = `${learned} to'g'ri`;
        } else {
            value = Math.round((learned / subQs.length) * 100);
            color = value >= 80 ? 'var(--success)' : value >= 50 ? 'var(--warning)' : 'var(--error)';
            suffix = value + '%';
        }
        container.innerHTML += `
            <div class="rentgen-item">
                <div class="rentgen-label"><span>${subjectNames[sub]}</span><span style="color:${color}">${suffix}</span></div>
                <div class="rentgen-bar-bg"><div class="rentgen-bar-fill" style="width:${value}%; background:${color};"></div></div>
            </div>`;
    }
}

// ---------- PROGRESS CHART (Trading) ----------
function setChartPeriod(period, btn) {
    currentChartPeriod = period;
    document.querySelectorAll('.chart-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateProgressChart(period);
}

function getHistoryByPeriod(period) {
    const history = stats.history || [];
    const now = new Date();
    let labels = [], correctData = [], errorData = [];
    if (period === 'daily') {
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now); d.setDate(d.getDate() - i);
            const key = d.toISOString().slice(0,10);
            const entry = history.find(h => h.date === key) || { correct: 0, errors: 0 };
            labels.push(d.toLocaleDateString('uz', { weekday: 'short' }));
            correctData.push(entry.correct); errorData.push(entry.errors);
        }
    } else if (period === 'weekly') {
        for (let i = 5; i >= 0; i--) {
            const weekStart = new Date(now); weekStart.setDate(weekStart.getDate() - weekStart.getDay() - i*7);
            const end = new Date(weekStart); end.setDate(end.getDate()+6);
            const entries = history.filter(h => h.date >= weekStart.toISOString().slice(0,10) && h.date <= end.toISOString().slice(0,10));
            const c = entries.reduce((s,e) => s + e.correct, 0);
            const er = entries.reduce((s,e) => s + e.errors, 0);
            labels.push(weekStart.getDate() + '/' + (weekStart.getMonth()+1));
            correctData.push(c); errorData.push(er);
        }
    } else {
        for (let i = 5; i >= 0; i--) {
            const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = m.toISOString().slice(0,7);
            const entries = history.filter(h => h.date.startsWith(key));
            const c = entries.reduce((s,e) => s + e.correct, 0);
            const er = entries.reduce((s,e) => s + e.errors, 0);
            labels.push(m.toLocaleDateString('uz', { month: 'short' }));
            correctData.push(c); errorData.push(er);
        }
    }
    return { labels, correctData, errorData };
}

function updateProgressChart(period) {
    const canvas = document.getElementById('progressChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { labels, correctData, errorData } = getHistoryByPeriod(period);
    const w = canvas.offsetWidth || 300, h = 100;
    canvas.width = w * devicePixelRatio; canvas.height = h * devicePixelRatio;
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.clearRect(0, 0, w, h);
    const maxVal = Math.max(...correctData, ...errorData, 1);
    const pad = { l: 6, r: 6, t: 10, b: 18 };
    const cw = w - pad.l - pad.r, ch = h - pad.t - pad.b;
    const n = labels.length, step = cw / (n - 1 || 1);
    function drawLine(data, color) {
        ctx.beginPath();
        data.forEach((v, i) => {
            const x = pad.l + i * step, y = pad.t + ch - (v / maxVal) * ch;
            i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        });
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
        data.forEach((v, i) => {
            const x = pad.l + i * step, y = pad.t + ch - (v / maxVal) * ch;
            ctx.beginPath(); ctx.arc(x, y, 3, 0, 2*Math.PI); ctx.fillStyle = color; ctx.fill();
        });
    }
    drawLine(errorData, '#FF453A');
    drawLine(correctData, '#30D158');
    ctx.fillStyle = '#6B7280'; ctx.font = '9px Inter'; ctx.textAlign = 'center';
    labels.forEach((l, i) => ctx.fillText(l, pad.l + i*step, h-3));
}

// ---------- MODAL UTILS ----------
function forceCloseAllModals() {
    document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none');
}
function closeModal(e, id) { if (e.target.id === id) document.getElementById(id).style.display = 'none'; }
function closeModalDirect(id) { document.getElementById(id).style.display = 'none'; }

// ---------- LEVELS & CHAPTERS ----------
function openLevels(sub, title) {
    forceCloseAllModals();
    pendingSubject = sub;
    document.getElementById('modal-subject-title').innerText = title;
    const grid = document.getElementById('level-grid-box');
    grid.innerHTML = '';
    const subQs = bank.filter(q => q.subject === sub);
    for (let i=0; i<10; i++) {
        const start = i*20, end = start+20;
        if (start >= subQs.length) break;
        const chunk = subQs.slice(start, end);
        const learned = chunk.filter(q => stats.learned.includes(q.id)).length;
        const btn = document.createElement('button');
        btn.className = 'lvl-btn';
        btn.innerHTML = `<b>${i+1}-Daraja</b><span>${learned}/${chunk.length} ✓</span>`;
        btn.onclick = () => { pendingLevelQs = chunk; testType = 'level'; openSetup(); };
        grid.appendChild(btn);
    }
    document.getElementById('modal-level').style.display = 'flex';
}

function openChapters() {
    forceCloseAllModals();
    const grid = document.getElementById('chapters-grid-box');
    grid.innerHTML = '';
    const sorted = [...bank].sort((a,b) => a.id - b.id);
    const chunks = Math.ceil(sorted.length / 20);
    for (let i=0; i<chunks; i++) {
        const start = i*20, end = Math.min(start+20, sorted.length);
        const chunk = sorted.slice(start, end);
        const learned = chunk.filter(q => stats.learned.includes(q.id)).length;
        const btn = document.createElement('button');
        btn.className = 'lvl-btn';
        btn.innerHTML = `<b>${start+1}–${end}</b><span>${learned}/${end-start} ✓</span>`;
        btn.onclick = () => { pendingLevelQs = chunk; testType = 'chapter'; openSetup(); };
        grid.appendChild(btn);
    }
    document.getElementById('modal-chapters').style.display = 'flex';
}

function prepareTest(type) {
    forceCloseAllModals();
    if (type === 'errors' && stats.errors.length === 0) return alert('Xatolar topilmadi!');
    testType = type;
    openSetup();
}

function openSetup() {
    forceCloseAllModals();
    document.getElementById('setup-screen').style.display = 'flex';
}

function setDifficulty(level, btn) {
    document.querySelectorAll('.difficulty-control .seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    diffTime = level === 'easy' ? 1200 : level === 'medium' ? 900 : 600;
}

function setOrder(mode, btn) {
    document.querySelectorAll('.order-control .seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    orderMode = mode;
}

function applySetup() {
    forceCloseAllModals();
    isExamMode = false;
    cheatWarnings = 0; comboCount = 0; hackerStreak = 0; totalErrorsInTest = 0;
    tabSwitchCount = 0;  // reset tab switch
    let pool = [];
    const sorted = [...bank].sort((a,b) => a.id - b.id);
    if (testType === 'level' || testType === 'chapter') {
        pool = [...pendingLevelQs];
        testModeName = testType === 'level' ? `${pendingSubject} daraja` : 'Bob rejimi';
    } else if (testType === 'mix_800') {
        pool = sorted.sort(() => Math.random() - 0.5).slice(0, 20);
        testModeName = 'Aralash Smart Mix';
    } else if (testType === 'errors') {
        pool = sorted.filter(q => stats.errors.includes(q.id)).sort(() => Math.random() - 0.5).slice(0, 20);
        testModeName = 'Xatolar ustida ishlash';
    } else if (testType === 'sub_mix') {
        pool = sorted.filter(q => q.subject === pendingSubject).sort(() => Math.random() - 0.5).slice(0, 20);
        testModeName = (subjectNames[pendingSubject] || pendingSubject) + ' aralash';
    }
    if (orderMode === 'random') pool = pool.sort(() => Math.random() - 0.5);
    else pool = pool.sort((a,b) => a.id - b.id);
    currentTest = pool;
    startTestSession();
}

function startExamMode() {
    forceCloseAllModals();
    testType = 'exam'; isExamMode = true;
    testModeName = 'Imtihon Mode · Boss Fight';
    cheatWarnings = 0; comboCount = 0; hackerStreak = 0; totalErrorsInTest = 0;
    tabSwitchCount = 0;
    let examQs = [];
    for (let sub in subjectNames) {
        const sQs = bank.filter(q => q.subject === sub).sort(() => Math.random() - 0.5).slice(0, 15);
        examQs = examQs.concat(sQs);
    }
    currentTest = examQs.sort(() => Math.random() - 0.5);
    diffTime = 3600;
    startTestSession();
}

// ---------- TEST SESSION ----------
function startTestSession() {
    tabSwitchCount = 0;   // Yangi test uchun tab switch hisoblagichini nollash
    switchScreen('dashboard-screen', 'test-screen');
    document.getElementById('exit-test-btn').classList.remove('hidden');
    document.getElementById('exam-timer').classList.remove('hidden');
    document.getElementById('restart-mini-btn').classList.add('hidden');
    currentIndex = 0;
    userAnswers = new Array(currentTest.length).fill(null);
    currentTest = currentTest.map(q => {
        const opts = [...q.originalOpts].sort(() => Math.random() - 0.5);
        return { ...q, options: opts, answer: opts.indexOf(q.correctText) };
    });
    clearInterval(timerInterval);
    startTimer(diffTime);
    renderMap();
    renderAllQuestions();
}

function startTimer(sec) {
    let time = sec;
    const el = document.getElementById('exam-timer');
    timerInterval = setInterval(() => {
        time--;
        const m = Math.floor(time/60), s = time%60;
        el.innerText = `${m}:${s<10?'0'+s:s}`;
        if (time <= 0) { clearInterval(timerInterval); showResult(userAnswers.filter(a => a?.isCorrect).length); }
    }, 1000);
}

function renderMap() {
    const map = document.getElementById('indicator-map');
    map.innerHTML = currentTest.map((_, i) => `<div class="dot" id="dot-${i}" onclick="goTo(${i})">${i+1}</div>`).join('');
}

function renderAllQuestions() {
    const area = document.getElementById('all-questions-area');
    const isAdmin = localStorage.getItem('is_admin') === 'true';
    area.innerHTML = currentTest.map((q, idx) => {
        const opts = q.options.map((opt, optIdx) => {
            const hint = isAdmin && optIdx === q.answer ? 'admin-hint' : '';
            return `<button class="option-btn ${hint}" id="btn-${idx}-${optIdx}" onclick="checkAns(${idx}, ${optIdx}, event)" ${userAnswers[idx]?'disabled':''}>${opt}</button>`;
        }).join('');
        return `
        <div class="q-block ${idx === currentIndex ? 'active-q' : 'blurred-q'}" id="q-block-${idx}">
            <div class="q-meta">
                <button class="tts-btn" onclick="speakQuestion(${idx})">🔊</button>
                <div class="spin-box" id="spin-${idx}">${idx+1}</div>
                <span>Savol ${idx+1}/${currentTest.length}</span>
            </div>
            <div class="q-text">${q.q}</div>
            <div class="options-box" id="opts-${idx}">${opts}</div>
        </div>`;
    }).join('');
    updateMap(); scrollToActive(); runSpin(currentIndex);
}

function runSpin(idx) {
    const spin = document.getElementById(`spin-${idx}`);
    if (!spin) return;
    let c = 0;
    const int = setInterval(() => {
        spin.innerText = Math.floor(Math.random() * currentTest.length) + 1;
        if (++c > 8) { clearInterval(int); spin.innerText = idx + 1; }
    }, 40);
}

function updateFocus() {
    for (let i=0; i<currentTest.length; i++) {
        const block = document.getElementById(`q-block-${i}`);
        if (block) {
            if (i === currentIndex) { block.classList.remove('blurred-q'); block.classList.add('active-q'); runSpin(i); }
            else { block.classList.remove('active-q'); block.classList.add('blurred-q'); }
        }
    }
    if (isExamMode && currentIndex >= currentTest.length - 5) {
        document.body.classList.add('boss-fight-mode');
        document.getElementById('boss-fight-warning').classList.remove('hidden');
    } else {
        document.body.classList.remove('boss-fight-mode');
        document.getElementById('boss-fight-warning').classList.add('hidden');
    }
    scrollToActive(); updateMap();
}

function scrollToActive() {
    document.getElementById(`q-block-${currentIndex}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById(`dot-${currentIndex}`)?.scrollIntoView({ behavior: 'smooth', inline: 'center' });
}

function updateMap() {
    const answered = userAnswers.filter(a => a !== null).length;
    document.getElementById('progress-fill').style.width = `${(answered / currentTest.length)*100}%`;
    currentTest.forEach((_, i) => {
        const dot = document.getElementById(`dot-${i}`);
        if (dot) {
            dot.className = 'dot';
            if (i === currentIndex) dot.classList.add('active-dot');
            if (userAnswers[i]) dot.classList.add(userAnswers[i].isCorrect ? 'correct' : 'wrong');
        }
    });
}

function move(step) {
    const n = currentIndex + step;
    if (n >= 0 && n < currentTest.length) { currentIndex = n; updateFocus(); }
}
function goTo(i) { currentIndex = i; updateFocus(); }

// ---------- ANSWER CHECK ----------
function checkAns(qIdx, optIdx, event) {
    if (qIdx !== currentIndex || userAnswers[qIdx]) return;
    const now = Date.now();
    if (now - lastAnswerTime < 1500) { hackerStreak++; if (hackerStreak === 10) showHackerBadge(); }
    else hackerStreak = 0;
    lastAnswerTime = now;

    const isCorrect = optIdx === currentTest[qIdx].answer;
    userAnswers[qIdx] = { selected: optIdx, isCorrect };
    const qId = currentTest[qIdx].id;
    const btn = document.getElementById(`btn-${qIdx}-${optIdx}`);

    if (isCorrect) {
        if (!stats.learned.includes(qId)) stats.learned.push(qId);
        stats.errors = stats.errors.filter(id => id !== qId);
        btn.classList.add('magic-correct');
        playFeedback('correct'); createParticles(event);
        comboCount++; if (comboCount >= 3) showComboBadge();
    } else {
        if (!stats.errors.includes(qId)) stats.errors.push(qId);
        btn.classList.add('magic-wrong');
        playFeedback('wrong');
        comboCount = 0; hackerStreak = 0; totalErrorsInTest++;
        if (totalErrorsInTest === 1) document.getElementById('restart-mini-btn').classList.remove('hidden');
    }
    localStorage.setItem('adham_pro_stats', JSON.stringify(stats));
    document.querySelectorAll(`#opts-${qIdx} .option-btn`).forEach(b => b.disabled = true);
    if (userAnswers.filter(a => a !== null).length === currentTest.length) {
        document.getElementById('finish-btn').classList.remove('hidden');
    }
    setTimeout(() => {
        const next = userAnswers.findIndex(a => a === null);
        if (next !== -1) { currentIndex = next; updateFocus(); }
    }, 800);
}

// ---------- AUDIO & PARTICLES ----------
function playFeedback(type) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    if (type === 'correct') {
        osc.type = 'sine'; osc.frequency.value = 600;
        osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.1);
        gain.gain.value = 0.3; gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        osc.start(); osc.stop(audioCtx.currentTime + 0.1);
        navigator.vibrate?.(50);
    } else {
        osc.type = 'sawtooth'; osc.frequency.value = 300;
        osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.2);
        gain.gain.value = 0.3; gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
        osc.start(); osc.stop(audioCtx.currentTime + 0.2);
        navigator.vibrate?.([150, 100, 150]);
    }
}

function createParticles(e) {
    if (!e) return;
    for (let i=0; i<12; i++) {
        const p = document.createElement('div'); p.className = 'magic-particle'; document.body.appendChild(p);
        const dx = (Math.random()-0.5)*120, dy = (Math.random()-0.5)*120;
        p.style.left = e.clientX + 'px'; p.style.top = e.clientY + 'px';
        p.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(0)`, opacity: 0 }], { duration: 600 });
        setTimeout(() => p.remove(), 600);
    }
}

function speakQuestion(idx) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(currentTest[idx].q);
    u.lang = 'uz-UZ'; u.rate = 0.9;
    window.speechSynthesis.speak(u);
}

function showComboBadge() {
    const b = document.getElementById('combo-badge');
    b.innerText = `COMBO x${comboCount} 🔥`; b.classList.remove('hidden');
    setTimeout(() => b.classList.add('hidden'), 2000);
}
function showHackerBadge() {
    const b = document.getElementById('hacker-badge');
    b.classList.remove('hidden');
    setTimeout(() => b.classList.add('hidden'), 3000);
}

// ---------- RESTART ----------
function confirmRestart() { document.getElementById('modal-restart').style.display = 'flex'; }
function doRestart() {
    closeModalDirect('modal-restart');
    clearInterval(timerInterval);
    currentIndex = 0; userAnswers = new Array(currentTest.length).fill(null);
    comboCount = hackerStreak = totalErrorsInTest = 0;
    tabSwitchCount = 0;
    document.getElementById('finish-btn').classList.add('hidden');
    document.getElementById('restart-mini-btn').classList.add('hidden');
    startTimer(diffTime);
    renderAllQuestions();
}

// ---------- FINISH & RESULT ----------
function finishExam(force = false) {
    clearInterval(timerInterval);
    const correct = userAnswers.filter(a => a?.isCorrect).length;
    if (!isExamMode && correct < currentTest.length && !force) {
        alert(`Natija: ${correct}/${currentTest.length}. 100% bo'lmaguncha qayta urining.`);
        currentTest = shuffleArray(currentTest).map(q => {
            const correctText = q.options[q.answer];
            const opts = shuffleArray([...q.options]);
            return { ...q, options: opts, answer: opts.indexOf(correctText) };
        });
        userAnswers = new Array(currentTest.length).fill(null);
        currentIndex = 0; totalErrorsInTest = 0;
        tabSwitchCount = 0;
        startTimer(diffTime); renderAllQuestions();
        document.getElementById('finish-btn').classList.add('hidden');
    } else {
        recordHistory(correct, currentTest.length - correct);
        showResult(correct);
    }
}
function shuffleArray(arr) { return arr.sort(() => Math.random() - 0.5); }

function recordHistory(correct, errors) {
    const today = new Date().toISOString().slice(0,10);
    if (!stats.history) stats.history = [];
    const existing = stats.history.find(h => h.date === today);
    if (existing) { existing.correct += correct; existing.errors += errors; }
    else stats.history.push({ date: today, correct, errors });
    localStorage.setItem('adham_pro_stats', JSON.stringify(stats));
}

function showResult(correctCount) {
    const percent = Math.round((correctCount / currentTest.length)*100);
    document.getElementById('result-percent').innerText = `${percent}%`;
    let msg, color;
    if (percent >= 90) {
        msg = 'Ajoyib natija! Sertifikat olish huquqiga egasiz.'; color = 'var(--success)';
        confetti({ particleCount: 200, spread: 80 });
        document.getElementById('cert-btn').style.display = 'block';
    } else {
        msg = percent >= 70 ? 'Yaxshi! Yana bir oz mashq qiling.' : percent >= 50 ? 'Qoniqarli. Xatolar ustida ishlang.' : 'Ko\'proq mashq kerak.';
        color = percent >= 70 ? 'var(--primary)' : percent >= 50 ? 'var(--warning)' : 'var(--error)';
        document.getElementById('cert-btn').style.display = 'none';
    }
    document.getElementById('result-msg').innerText = msg;
    const donut = document.getElementById('result-donut');
    donut.style.borderColor = color; donut.style.boxShadow = `0 0 35px ${color}`;
    document.getElementById('result-percent').style.color = color;
    renderResultRentgenBars('all');
    renderTradingChart();
    forceCloseAllModals();
    document.getElementById('modal-result').style.display = 'flex';
    
    // ✅ TO'G'RILANGAN LEADERBOARD API CALL
    if (isExamMode) {
        fetch(LEADERBOARD_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: 'leaderboard',
                username: currentUser,
                score: correctCount,
                total: currentTest.length,
                time: diffTime
            })
        }).catch(() => {});
    }
}

function setResultRentgenView(view, btn) {
    document.querySelectorAll('.rentgen-filter-result .rentgen-tab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderResultRentgenBars(view);
}

function renderResultRentgenBars(view) {
    const container = document.getElementById('rentgen-bars');
    if (!container) return;
    container.innerHTML = '';
    const subjects = [...new Set(currentTest.map(q => q.subject))];
    subjects.forEach(sub => {
        const subQs = currentTest.filter(q => q.subject === sub);
        const correct = subQs.filter((q, i) => userAnswers[currentTest.indexOf(q)]?.isCorrect).length;
        const pct = Math.round((correct / subQs.length)*100);
        let color, suffix;
        if (view === 'errors') { color = 'var(--error)'; suffix = `${subQs.length - correct} xato`; }
        else if (view === 'learned') { color = 'var(--success)'; suffix = `${correct} to'g'ri`; }
        else { color = pct>=80 ? 'var(--success)' : pct>=50 ? 'var(--warning)' : 'var(--error)'; suffix = pct+'%'; }
        container.innerHTML += `
            <div class="rentgen-item">
                <div class="rentgen-label"><span>${subjectNames[sub]}</span><span style="color:${color}">${suffix}</span></div>
                <div class="rentgen-bar-bg"><div class="rentgen-bar-fill" style="width:${pct}%; background:${color};"></div></div>
            </div>`;
    });
}

function renderTradingChart() {
    const canvas = document.getElementById('tradingChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.offsetWidth || 300, h = 90;
    canvas.width = w * devicePixelRatio; canvas.height = h * devicePixelRatio;
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.clearRect(0, 0, w, h);
    let correctRun = [], errorRun = [], c = 0, e = 0;
    userAnswers.forEach(a => { if (!a) return; a.isCorrect ? c++ : e++; correctRun.push(c); errorRun.push(e); });
    if (!correctRun.length) return;
    const maxVal = Math.max(...correctRun, ...errorRun, 1);
    const pad = { l:6, r:6, t:8, b:6 }, cw = w - pad.l - pad.r, ch = h - pad.t - pad.b;
    const n = correctRun.length, step = cw / (n-1 || 1);
    function drawLine(data, color) {
        ctx.beginPath();
        data.forEach((v, i) => { const x = pad.l + i*step, y = pad.t + ch - (v/maxVal)*ch; i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y); });
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
    }
    drawLine(errorRun, '#FF453A');
    drawLine(correctRun, '#30D158');
}

// ---------- CERTIFICATE ----------
function showCertificate() {
    document.getElementById('cert-student-name').innerText = currentUser || 'Talaba';
    document.getElementById('cert-mode-name').innerText = testModeName;
    document.getElementById('cert-score').innerText = document.getElementById('result-percent').innerText;
    document.getElementById('cert-global-stats').innerText = `${stats.learned.length}/${bank.length}`;
    document.getElementById('cert-date').innerText = new Date().toLocaleDateString('uz');
    const bars = document.getElementById('cert-subject-bars');
    bars.innerHTML = '';
    const subjects = [...new Set(currentTest.map(q => q.subject))];
    subjects.forEach(sub => {
        const subQs = currentTest.filter(q => q.subject === sub);
        const correct = subQs.filter((q, i) => userAnswers[currentTest.indexOf(q)]?.isCorrect).length;
        const pct = Math.round((correct / subQs.length)*100);
        bars.innerHTML += `<div class="cert-sub-bar-wrap"><span class="cert-sub-label">${subjectNames[sub]}</span><div class="cert-sub-bar-bg"><div class="cert-sub-bar-fill" style="width:${pct}%"></div></div><span class="cert-sub-pct">${pct}%</span></div>`;
    });
    forceCloseAllModals();
    document.getElementById('modal-cert').style.display = 'flex';
    confetti({ particleCount: 300, spread: 130, origin: { y: 0.5 } });
}

function downloadCertificate() {
    const el = document.getElementById('printable-cert');
    html2canvas(el, { scale: 2, backgroundColor: '#0A0A0A' }).then(canvas => {
        const link = document.createElement('a');
        link.download = `Sertifikat_${currentUser}.png`;
        link.href = canvas.toDataURL();
        link.click();
    });
}

// ============================================================
// ANTI-CHEAT: Context Menu, Copy, DevTools, Tab Switch
// ============================================================
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', e => {
    if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && (e.key === 'I'||e.key==='J')) || (e.ctrlKey && e.key==='U')) e.preventDefault();
    if (e.ctrlKey && e.key === 'c') { e.preventDefault(); alert('Nusxalash taqiqlangan!'); }
});

// Tab Switch Detection (3 martada testni avtomatik yakunlash)
document.addEventListener('visibilitychange', () => {
    const testScreen = document.getElementById('test-screen');
    if (!testScreen || testScreen.classList.contains('hidden')) return;

    if (document.hidden) {
        tabSwitchCount++;
        if (tabSwitchCount >= 3) {
            alert('❌ DIQQAT! Siz 3 marta test oynasidan chiqdingiz.\nSessiya avtomatik yakunlanadi!');
            if (typeof finishExam === 'function') {
                finishExam(true);
            }
            tabSwitchCount = 0;
        } else {
            alert(`⚠️ OGOHLANTIRISH (${tabSwitchCount}/3)!\n\nTest vaqtida boshqa oynaga o'tish taqiqlanadi.\nKeyingi safar test avtomatik yakunlanadi.`);
        }
    }
});