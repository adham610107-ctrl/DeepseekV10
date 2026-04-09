// ============================================================
// PRO EXAM v10 Ultimate — Full Script
// Google Sheets Backend + All Features
// ============================================================

// ---------- CONFIGURABLE ENDPOINTS (Replace with your URL) ----------
const AUTH_URL = "https://script.google.com/macros/s/AKfycbz5f2V0eKXyglWPZ6tiWC0P1ASBjJc4d_9nKfWoCYJSHhPJSn5opLxkIRamjfp3UuiyMA/exec";
const CLOUD_DB_URL = "https://script.google.com/macros/s/AKfycbz5f2V0eKXyglWPZ6tiWC0P1ASBjJc4d_9nKfWoCYJSHhPJSn5opLxkIRamjfp3UuiyMA/exec";
const LEADERBOARD_URL = "https://script.google.com/macros/s/AKfycbz5f2V0eKXyglWPZ6tiWC0P1ASBjJc4d_9nKfWoCYJSHhPJSn5opLxkIRamjfp3UuiyMA/exec";

// ---------- SUBJECT NAMES ----------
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
let currentRentgenView = 'all';
let currentChartPeriod = 'daily';
let deferredPrompt;

// Audio context setup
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

// ---------- DEVICE ID ----------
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
        } catch (e) { console.warn("Failed to load file: " + f); }
    }
    document.getElementById('max-learned-total').innerText = `/ ${bank.length}`;
    updateDashboardStats();
    updateCategoryProgress();
}

// ---------- AUTHENTICATION ----------
async function authenticateUser() {
    const loginInputValue = document.getElementById('auth-login').value.trim();
    const passwordInputValue = document.getElementById('auth-password').value;
    const keygenInputValue = document.getElementById('auth-keygen').value.trim();
    const errorEl = document.getElementById('auth-error');
    
    if (!loginInputValue || !passwordInputValue) {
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
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ 
                action: 'login', 
                username: loginInputValue, 
                password: passwordInputValue, 
                keygen: keygenInputValue, 
                deviceId: deviceId 
            })
        });
        
        const data = await res.json();
        if (data.success) {
            localStorage.setItem('pro_exam_auth', 'true');
            localStorage.setItem('pro_exam_name', data.name || loginInputValue);
            document.getElementById('student-name').value = data.name || loginInputValue;
            switchScreen('auth-screen', 'welcome-screen');
            startHeartbeat();
        } else {
            errorEl.innerText = data.message || 'Xato!';
            errorEl.classList.remove('hidden');
        }
    } catch (e) {
        console.error("Auth Error:", e);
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
        try {
            const res = await fetch(AUTH_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action: 'check_block', username: localStorage.getItem('pro_exam_name') })
            });
            const data = await res.json();
            if (data.blocked) {
                alert('Siz bloklangansiz!');
                logout();
            }
        } catch (e) {}
    }, 60000);
}

// ---------- CLOUD SYNC ----------
async function syncCloudStats() {
    if (!currentUser) return;
    try {
        await fetch(CLOUD_DB_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'save',
                username: currentUser,
                learned: stats.learned,
                errors: stats.errors,
                streak: parseInt(localStorage.getItem('adham_streak')) || 0
            })
        });
    } catch (e) { console.error("Sync Error:", e); }
}

async function loadCloudStats() {
    if (!currentUser) return;
    try {
        const res = await fetch(CLOUD_DB_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'load', username: currentUser })
        });
        const data = await res.json();
        if (data.success) {
            stats.learned = data.learned || [];
            stats.errors = data.errors || [];
            if (data.lastLogin && data.lastLogin !== "Birinchi tashrif") {
                document.getElementById('last-login-display').innerText = `So'nggi tashrif: ${data.lastLogin}`;
            } else {
                document.getElementById('last-login-display').innerText = `Birinchi tashrif 🎉`;
            }
            updateDashboardStats();
            updateCategoryProgress();
            localStorage.setItem('adham_pro_stats', JSON.stringify(stats));
        }
    } catch (e) { console.error("Load Stats Error:", e); }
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

// ---------- PROGRESS CHART ----------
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
    const n = labels.length, step = cw / 