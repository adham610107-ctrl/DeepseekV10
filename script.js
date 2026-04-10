// ╔══════════════════════════════════════════════════════════════╗
// ║         PRO EXAM v10 Ultimate — script.js                   ║
// ║  Fixes: admin auto-kick, comfort-eye dark bug,              ║
// ║         donate 7x magic anim, mobile cert html2canvas,      ║
// ║         timer nav overlap, keygen 1-time logic,             ║
// ║         PWA device-id IndexedDB fix, leaderboard push       ║
// ╚══════════════════════════════════════════════════════════════╝

// ── BACKEND URLS ─────────────────────────────────────────────
const AUTH_URL        = "https://script.google.com/macros/s/AKfycbz5f2V0eKXyglWPZ6tiWC0P1ASBjJc4d_9nKfWoCYJSHhPJSn5opLxkIRamjfp3UuiyMA/exec";
const CLOUD_DB_URL    = "https://script.google.com/macros/s/AKfycbz5f2V0eKXyglWPZ6tiWC0P1ASBjJc4d_9nKfWoCYJSHhPJSn5opLxkIRamjfp3UuiyMA/exec";
const LEADERBOARD_URL = "https://script.google.com/macros/s/AKfycbz5f2V0eKXyglWPZ6tiWC0P1ASBjJc4d_9nKfWoCYJSHhPJSn5opLxkIRamjfp3UuiyMA/exec";

// ── SUBJECT MAP ──────────────────────────────────────────────
const SUBS = {
    musiqa_nazariyasi:  "Musiqa nazariyasi",
    cholgu_ijrochiligi: "Cholg'u ijrochiligi",
    vokal_ijrochiligi:  "Vokal ijrochiligi",
    metodika_repertuar: "Metodika"
};

// ── PWA DETECT ───────────────────────────────────────────────
const IS_PWA = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

// ═══════════════════════════════════════════════════════════
// 1. INDEXEDDB — DEVICE ID (PWA + Browser shared storage)
//    Prevents "boshqa qurilma" bug when switching browser→PWA
// ═══════════════════════════════════════════════════════════
const IDB_NAME = 'proexam_v10', IDB_VER = 1;
let _idb = null;

function openIDB() {
    return new Promise((res, rej) => {
        if (_idb) { res(_idb); return; }
        const r = indexedDB.open(IDB_NAME, IDB_VER);
        r.onupgradeneeded = e => {
            if (!e.target.result.objectStoreNames.contains('kv'))
                e.target.result.createObjectStore('kv', { keyPath: 'k' });
        };
        r.onsuccess = e => { _idb = e.target.result; res(_idb); };
        r.onerror = () => rej(r.error);
    });
}
async function idbGet(k) {
    try {
        const db = await openIDB();
        return new Promise((res, rej) => {
            const r = db.transaction('kv', 'readonly').objectStore('kv').get(k);
            r.onsuccess = () => res(r.result ? r.result.v : null);
            r.onerror = () => rej(r.error);
        });
    } catch { return localStorage.getItem(k); }
}
async function idbSet(k, v) {
    try {
        const db = await openIDB();
        return new Promise((res, rej) => {
            const tx = db.transaction('kv', 'readwrite');
            tx.objectStore('kv').put({ k, v });
            tx.oncomplete = () => res(true);
            tx.onerror = () => rej(tx.error);
        });
    } catch { localStorage.setItem(k, v); }
}
async function idbRemove(k) {
    try {
        const db = await openIDB();
        return new Promise((res, rej) => {
            const tx = db.transaction('kv', 'readwrite');
            tx.objectStore('kv').delete(k);
            tx.oncomplete = () => res(true);
            tx.onerror = () => rej(tx.error);
        });
    } catch { localStorage.removeItem(k); }
}

async function getOrCreateDeviceId() {
    let id = await idbGet('device_id');
    if (!id) {
        id = 'dev_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
        await idbSet('device_id', id);
    }
    return id;
}

// ═══════════════════════════════════════════════════════════
// 2. UNIFIED GOOGLE APPS SCRIPT FETCH
//    GAS returns 302 redirect — must use redirect:'follow'
//    Content-Type header intentionally ABSENT (GAS CORS fix)
// ═══════════════════════════════════════════════════════════
async function gasPost(url, payload) {
    const resp = await fetch(url, {
        method: 'POST',
        redirect: 'follow',
        body: JSON.stringify(payload)
    });
    return resp.json();
}

// ═══════════════════════════════════════════════════════════
// 3. SERVICE WORKER & PWA INSTALL
// ═══════════════════════════════════════════════════════════
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () =>
        navigator.serviceWorker.register('sw.js').catch(() => {}));
}
let _deferredPrompt;
window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); _deferredPrompt = e;
    const b = document.getElementById('install-app-btn');
    if (b) b.classList.remove('hidden');
});
document.addEventListener('DOMContentLoaded', () => {
    const b = document.getElementById('install-app-btn');
    if (!b) return;
    b.addEventListener('click', async () => {
        if (!_deferredPrompt) return;
        _deferredPrompt.prompt();
        const { outcome } = await _deferredPrompt.userChoice;
        if (outcome === 'accepted') b.classList.add('hidden');
        _deferredPrompt = null;
    });
});
window.addEventListener('appinstalled', () => {
    const b = document.getElementById('install-app-btn');
    if (b) b.classList.add('hidden');
    _deferredPrompt = null;
});

// ═══════════════════════════════════════════════════════════
// 4. ANTI-CHEAT & SECURITY
// ═══════════════════════════════════════════════════════════
function copyCard() {
    const el = document.getElementById('card-num') || document.getElementById('card-num-d');
    const num = el ? el.innerText : '9860350141282409';
    if (navigator.clipboard) {
        navigator.clipboard.writeText(num)
            .then(() => alert('✓ Karta nusxalandi: ' + num));
    } else { alert('Karta: ' + num); }
}

document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', e => {
    if (e.keyCode === 123 ||
        (e.ctrlKey && e.shiftKey && (e.keyCode === 73 || e.keyCode === 74)) ||
        (e.ctrlKey && e.keyCode === 85)) {
        e.preventDefault(); return false;
    }
    if (e.ctrlKey && e.keyCode === 67) {
        e.preventDefault();
        alert('⚠ Nusxalash taqiqlangan!');
        return false;
    }
});

let cheatCount = 0;
document.addEventListener('visibilitychange', () => {
    const ts = document.getElementById('test-screen');
    if (ts && !ts.classList.contains('hidden') && document.hidden) {
        cheatCount++;
        if (cheatCount >= 3) {
            alert('❌ 3 marta oynadan chiqdingiz. Sessiya yakunlandi!');
            finishExam(true);
        } else {
            alert(`⚠ OGOHLANTIRISH (${cheatCount}/3)\nBoshqa oynaga o'tish testni yakunlaydi!`);
        }
    }
});

// ═══════════════════════════════════════════════════════════
// 5. ADMIN BLOCK — AUTO-KICK (v7.5 + v8 heartbeat combined)
//    Checks every 60s AND on tab focus
// ═══════════════════════════════════════════════════════════
async function checkAdminBlock() {
    const login = localStorage.getItem('pro_exam_name');
    if (!login) return;
    try {
        const d = await gasPost(AUTH_URL, { action: 'check_block', login });
        if (d && d.blocked) enforceKick('🚫 Admin tomonidan bloklangansiz!');
    } catch {}
}

function enforceKick(msg) {
    alert(msg);
    localStorage.removeItem('pro_exam_auth');
    localStorage.removeItem('pro_exam_name');
    localStorage.removeItem('pro_exam_keygen_used');
    location.reload();
}

// Heartbeat: every 60s if authenticated
setInterval(() => {
    if (localStorage.getItem('pro_exam_auth') === 'true' && !document.hidden)
        checkAdminBlock();
}, 60000);

// Also check on tab refocus
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && localStorage.getItem('pro_exam_auth') === 'true')
        checkAdminBlock();
});

// Offline status on unload
function sendOffline() {
    const login = localStorage.getItem('pro_exam_name');
    if (!login) return;
    fetch(AUTH_URL, {
        method: 'POST', keepalive: true,
        body: JSON.stringify({ action: 'offline', login })
    }).catch(() => {});
}
window.addEventListener('beforeunload', sendOffline);

// ═══════════════════════════════════════════════════════════
// 6. AUTHENTICATION
//    - Keygen: only on first login (1 keygen → 1 user → 1 device)
//    - After logout: login+password only (keygen field hidden)
//    - On logout: device_id cleared from admin panel via cloud
// ═══════════════════════════════════════════════════════════
async function authenticateUser() {
    const login  = document.getElementById('auth-login').value.trim();
    const pass   = document.getElementById('auth-password').value.trim();
    const keygen = document.getElementById('auth-keygen').value.trim();
    const errEl  = document.getElementById('auth-error');
    const btn    = document.getElementById('btn-auth');

    if (!login || !pass) {
        showErr(errEl, 'Login va Parol majburiy!'); return;
    }
    btn.innerText = 'Tekshirilmoqda...'; btn.disabled = true;
    errEl.classList.add('hidden');

    try {
        const deviceId = await getOrCreateDeviceId();
        const keygenUsed = localStorage.getItem('pro_exam_keygen_used') === 'true';

        const payload = {
            action:   'login',
            login,
            password: pass,
            deviceId,
            isPWA:    IS_PWA,
            // Send keygen only if not already used for this device
            keygen:   keygenUsed ? '' : keygen
        };

        const d = await gasPost(AUTH_URL, payload);

        if (d.success) {
            localStorage.setItem('pro_exam_auth', 'true');
            localStorage.setItem('pro_exam_name', d.name || login);
            localStorage.setItem('pro_exam_keygen_used', 'true');
            // Hide keygen field for future logins
            const kw = document.getElementById('keygen-wrap');
            if (kw) kw.style.display = 'none';
            const sn = document.getElementById('student-name');
            if (sn) sn.value = d.name || login;
            switchScreen('auth-screen', 'welcome-screen');
            setInterval(checkAdminBlock, 45000);
        } else {
            showErr(errEl, d.message || 'Xato ma\'lumotlar!');
        }
    } catch {
        showErr(errEl, 'Tarmoqda xatolik. Internetni tekshiring.');
    } finally {
        btn.innerText = 'Kirishni Tasdiqlash'; btn.disabled = false;
    }
}

function showErr(el, msg) {
    el.innerText = msg; el.classList.remove('hidden');
}

// ═══════════════════════════════════════════════════════════
// 7. CLOUD DB — SAVE & LOAD PROGRESS
// ═══════════════════════════════════════════════════════════
async function saveToCloud() {
    const login = localStorage.getItem('pro_exam_name');
    if (!login) return;
    try {
        await gasPost(CLOUD_DB_URL, {
            action:  'save', login,
            learned: stats.learned,
            errors:  stats.errors,
            streak:  stats.streak || 0,
            history: stats.history || []
        });
    } catch {}
}

async function loadFromCloud() {
    const login = localStorage.getItem('pro_exam_name');
    if (!login) return;
    try {
        const d = await gasPost(CLOUD_DB_URL, { action: 'load', login });
        if (d.success && d.data) {
            if (Array.isArray(d.data.learned)) stats.learned = d.data.learned;
            if (Array.isArray(d.data.errors))  stats.errors  = d.data.errors;
            if (d.data.streak)  stats.streak  = d.data.streak;
            if (Array.isArray(d.data.history)) stats.history = d.data.history;
            if (d.data.lastLogin) {
                const el = document.getElementById('last-login-txt');
                if (el) el.innerText = 'Oxirgi kirish: ' + d.data.lastLogin;
            }
            localStorage.setItem('proexam_stats', JSON.stringify(stats));
            updateStats(); updateStreak(); updateCatPct(); updateChart(chartPeriod);
            showDashRentgen();
        }
    } catch {}
}

// ═══════════════════════════════════════════════════════════
// 8. LEADERBOARD — PUSH ON EXAM COMPLETE
// ═══════════════════════════════════════════════════════════
async function pushLeaderboard(name, score, timeSec) {
    try {
        await gasPost(LEADERBOARD_URL, {
            action:   'push', name, score, timeTaken: timeSec + 's',
            testMode: testModeName, date: new Date().toLocaleDateString('uz')
        });
    } catch {}
}

// ═══════════════════════════════════════════════════════════
// 9. AUDIO & PARTICLES
// ═══════════════════════════════════════════════════════════
const actx = new (window.AudioContext || window.webkitAudioContext)();
function beep(type) {
    if (actx.state === 'suspended') actx.resume();
    const osc = actx.createOscillator(), g = actx.createGain();
    osc.connect(g); g.connect(actx.destination);
    if (type === 'ok') {
        osc.type = 'sine'; osc.frequency.setValueAtTime(600, actx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, actx.currentTime + .12);
        g.gain.setValueAtTime(.28, actx.currentTime);
        g.gain.exponentialRampToValueAtTime(.01, actx.currentTime + .12);
        osc.start(); osc.stop(actx.currentTime + .12);
        if ('vibrate' in navigator) navigator.vibrate(50);
    } else {
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(280, actx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(90, actx.currentTime + .22);
        g.gain.setValueAtTime(.28, actx.currentTime);
        g.gain.exponentialRampToValueAtTime(.01, actx.currentTime + .22);
        osc.start(); osc.stop(actx.currentTime + .22);
        if ('vibrate' in navigator) navigator.vibrate([150, 100, 150]);
    }
}

function particles(ev) {
    if (!ev) return;
    const x = ev.clientX, y = ev.clientY;
    for (let i = 0; i < 14; i++) {
        const p = document.createElement('div');
        p.className = 'magic-particle'; document.body.appendChild(p);
        const dx = (Math.random() - .5) * 130, dy = (Math.random() - .5) * 130;
        p.style.cssText = `left:${x}px;top:${y}px`;
        p.animate([
            { transform: 'translate(0,0) scale(1)', opacity: 1 },
            { transform: `translate(${dx}px,${dy}px) scale(0)`, opacity: 0 }
        ], { duration: 620, easing: 'ease-out' });
        setTimeout(() => p.remove(), 620);
    }
}

function speakQ(idx) {
    if (!('speechSynthesis' in window)) { alert("Brauzer ovozni qo'llamaydi."); return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(currentTest[idx].q);
    u.lang = 'uz-UZ'; u.rate = .9; window.speechSynthesis.speak(u);
}

let combo = 0, hacker = 0, lastAns = 0, errCount = 0;
function showBadge(id, dur = 2200) {
    const el = document.getElementById(id); if (!el) return;
    el.classList.remove('hidden'); el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = 'comboPop .5s cubic-bezier(.175,.885,.32,1.275) forwards';
    setTimeout(() => el.classList.add('hidden'), dur);
}

// ═══════════════════════════════════════════════════════════
// 10. STREAK & GREETING
// ═══════════════════════════════════════════════════════════
function updateStreak() {
    const today = new Date().toDateString();
    const last  = localStorage.getItem('proexam_last_date');
    let st = stats.streak || parseInt(localStorage.getItem('proexam_streak')) || 0;
    if (last !== today) {
        const yest = new Date(); yest.setDate(yest.getDate() - 1);
        st = (last === yest.toDateString()) ? st + 1 : 1;
        localStorage.setItem('proexam_last_date', today);
        localStorage.setItem('proexam_streak', st);
        stats.streak = st;
    }
    const e1 = document.getElementById('streak-count');
    const e2 = document.getElementById('streak-dash');
    if (e1) e1.innerText = st; if (e2) e2.innerText = st;
}

function updateGreeting() {
    const h = new Date().getHours();
    const txt = h >= 5 && h < 12 ? 'Xayrli tong' :
                h >= 12 && h < 18 ? 'Xayrli kun' :
                h >= 18 && h < 22 ? 'Xayrli kech' : 'Xayrli tun';
    const el = document.getElementById('greeting-text');
    if (el) el.innerText = txt;
}

// ═══════════════════════════════════════════════════════════
// 11. GLOBAL STATE
// ═══════════════════════════════════════════════════════════
let bank = [], currentTest = [], userAns = [], curIdx = 0;
let curUser = null, timerInt, testStart = 0;
let stats = JSON.parse(localStorage.getItem('proexam_stats')) ||
            { learned: [], errors: [], history: [], streak: 0 };
let pendSub = null, pendLevelQs = [], testType = null;
let diffTime = 900, ordMode = 'random', isExam = false, testModeName = '';
let sessCount = parseInt(localStorage.getItem('proexam_sess')) || 0;
let chartPeriod = 'daily';

function closeAll() { document.querySelectorAll('.modal-bg').forEach(m => m.style.display = 'none'); }
function closeBg(e, id) { if (e.target.id === id) document.getElementById(id).style.display = 'none'; }
function closeById(id) { document.getElementById(id).style.display = 'none'; }
function openModal(id) { closeAll(); document.getElementById(id).style.display = 'flex'; }

// ═══════════════════════════════════════════════════════════
// 12. DATA LOADING & INIT
// ═══════════════════════════════════════════════════════════
async function loadData() {
    const files = ['musiqa_nazariyasi.json', 'cholgu_ijrochiligi.json',
                   'vokal_ijrochiligi.json', 'metodika_repertuar.json'];
    let gid = 1;
    for (const f of files) {
        try {
            const res = await fetch(f); const data = await res.json();
            const sub = f.replace('.json', '');
            data.forEach(q => {
                let opts = q.options.filter(o => o != null && o.toString().trim() !== '');
                let uOpts = [...new Set(opts)];
                const ct = q.options[q.answer];
                if (uOpts.length === 3) uOpts.push("Barcha javoblar to'g'ri");
                bank.push({ id: gid++, subject: sub, q: q.q, originalOpts: uOpts, correctText: ct });
            });
        } catch { console.warn(f + ' topilmadi'); }
    }
    const el = document.getElementById('max-learned-total');
    if (el) el.innerText = '/ ' + bank.length;
    updateStats(); updateStreak(); updateGreeting();
    updateChart(chartPeriod); updateCatPct(); showDashRentgen();
}

window.onload = async () => {
    await loadData();
    const auth = localStorage.getItem('pro_exam_auth');

    // Hide keygen field if already used
    if (localStorage.getItem('pro_exam_keygen_used') === 'true') {
        const kw = document.getElementById('keygen-wrap');
        if (kw) kw.style.display = 'none';
    }

    if (auth === 'true') {
        const name = localStorage.getItem('pro_exam_name') || 'Talaba';
        const sn = document.getElementById('student-name'); if (sn) sn.value = name;
        const dn = document.getElementById('display-name'); if (dn) dn.innerText = name;
        curUser = name;
        document.getElementById('global-nav').classList.remove('hidden');
        switchScreen('auth-screen', 'welcome-screen');
        checkAdminBlock();
        loadFromCloud();
    }

    // Restore theme
    if (localStorage.getItem('proexam_theme') === 'dark') {
        document.body.classList.replace('light-mode', 'dark-mode');
        const sl = document.getElementById('theme-slider'); if (sl) sl.checked = true;
    }
    // Restore comfort eye
    if (localStorage.getItem('proexam_eye') === 'on') applyEye(true, false);
};

// ═══════════════════════════════════════════════════════════
// 13. THEME & COMFORT EYE
// ═══════════════════════════════════════════════════════════
function toggleTheme() {
    const sl = document.getElementById('theme-slider');
    const dark = sl && sl.checked;
    document.body.classList.toggle('dark-mode', dark);
    document.body.classList.toggle('light-mode', !dark);
    localStorage.setItem('proexam_theme', dark ? 'dark' : 'light');
}

function toggleEye() {
    applyEye(!document.body.classList.contains('comfort-eye'), true);
}

function applyEye(on, save = true) {
    const btn = document.getElementById('eyeBtn');
    const eyeO = document.getElementById('eye-open');
    const eyeC = document.getElementById('eye-closed');
    if (on) {
        document.body.classList.add('comfort-eye');
        if (btn) btn.classList.add('eye-on');
        if (eyeO) eyeO.classList.add('active-eye');
        if (eyeC) eyeC.classList.remove('active-eye');
    } else {
        document.body.classList.remove('comfort-eye');
        if (btn) btn.classList.remove('eye-on');
        if (eyeC) eyeC.classList.add('active-eye');
        if (eyeO) eyeO.classList.remove('active-eye');
    }
    if (save) localStorage.setItem('proexam_eye', on ? 'on' : 'off');
}

// ═══════════════════════════════════════════════════════════
// 14. SCREEN NAVIGATION
// ═══════════════════════════════════════════════════════════
function switchScreen(hide, show) {
    closeAll();
    document.querySelectorAll('.screen').forEach(s => {
        s.classList.remove('active'); s.classList.add('hidden');
    });
    const el = document.getElementById(show);
    if (el) { el.classList.remove('hidden'); el.classList.add('active'); }
}

function handleLogin() {
    const name = (document.getElementById('student-name') || {}).value?.trim() || '';
    if (name.length < 2) { alert('Ismingizni kiriting!'); return; }
    // Easter egg
    if (name.toLowerCase() === 'adham')
        alert('Assalomu alaykum, Admin! 🔑 Maxsus rejim faollashtirildi.');
    curUser = name;
    const dn = document.getElementById('display-name'); if (dn) dn.innerText = name;
    if (actx.state === 'suspended') actx.resume();
    document.getElementById('global-nav').classList.remove('hidden');
    switchScreen('welcome-screen', 'dashboard-screen');
    updateGreeting(); updateChart(chartPeriod); updateCatPct(); showDashRentgen();
    loadFromCloud();
}

function goHome() {
    clearInterval(timerInt);
    closeAll();
    // Hide test controls group
    const tcw = document.getElementById('test-controls-wrap');
    if (tcw) tcw.classList.add('hidden');
    ['restart-mini', 'finish-btn'].forEach(id => {
        const e = document.getElementById(id); if (e) e.classList.add('hidden');
    });
    document.body.classList.remove('boss-mode');
    const bb = document.getElementById('boss-banner'); if (bb) bb.classList.add('hidden');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    cheatCount = 0; combo = 0; hacker = 0; errCount = 0;
    switchScreen('test-screen', 'dashboard-screen');
    updateStats(); updateChart(chartPeriod); updateCatPct(); showDashRentgen();
    // Donate: every 7 sessions
    sessCount++;
    localStorage.setItem('proexam_sess', sessCount);
    if (sessCount > 0 && sessCount % 7 === 0) setTimeout(showDonate, 1200);
}

function confirmExit() {
    if (confirm('Testdan chiqishni xohlaysizmi?\nJoriy natijalar yo\'qoladi.')) goHome();
}

function logout() {
    if (!confirm('Tizimdan chiqishni xohlaysizmi?')) return;
    sendOffline();
    // Clear auth but KEEP device_id (user logs back in with same device)
    localStorage.removeItem('pro_exam_auth');
    localStorage.removeItem('pro_exam_name');
    location.reload();
}

// ═══════════════════════════════════════════════════════════
// 15. DONATE — 7x trigger + magic animation
// ═══════════════════════════════════════════════════════════
function showDonate() {
    const modal = document.getElementById('modal-donate'); if (!modal) return;
    modal.style.display = 'flex';
    const box = modal.querySelector('.donate-box');
    if (box) { box.style.animation = 'none'; void box.offsetWidth; }
}

function closeDonate() {
    const modal = document.getElementById('modal-donate'); if (!modal) return;
    const btn = document.getElementById('donate-ok-btn');
    if (btn) btn.classList.add('thanks-flash');
    confetti({ particleCount: 120, spread: 80, origin: { y: .6 },
               colors: ['#D4AF37', '#FF9F0A', '#fff'] });
    modal.classList.add('donate-closing');
    setTimeout(() => {
        modal.style.display = 'none';
        modal.classList.remove('donate-closing');
        if (btn) btn.classList.remove('thanks-flash');
    }, 520);
}

// ═══════════════════════════════════════════════════════════
// 16. DASHBOARD — STATS, CHART, CATEGORY %
// ═══════════════════════════════════════════════════════════
function updateStats() {
    stats.learned = [...new Set(stats.learned)];
    stats.errors  = [...new Set(stats.errors)];
    localStorage.setItem('proexam_stats', JSON.stringify(stats));
    const lc = document.getElementById('learned-count'); if (lc) lc.innerText = stats.learned.length;
    const ec = document.getElementById('error-count');   if (ec) ec.innerText = stats.errors.length;
    const eb = document.getElementById('error-work-btn'); if (eb) eb.disabled = stats.errors.length === 0;
}

function updateCatPct() {
    Object.keys(SUBS).forEach(sub => {
        const sq = bank.filter(q => q.subject === sub); if (!sq.length) return;
        const pct = Math.round(sq.filter(q => stats.learned.includes(q.id)).length / sq.length * 100);
        const el = document.getElementById('pct-' + sub); if (el) el.innerText = pct + '%';
    });
}

/* Trading chart */
function setChartPeriod(p, btn) {
    chartPeriod = p;
    document.querySelectorAll('.ptab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateChart(p);
}

function getChartData(period) {
    const hist = stats.history || [], now = new Date();
    const labels = [], cData = [], eData = [];
    if (period === 'daily') {
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now); d.setDate(d.getDate() - i);
            const key = d.toISOString().slice(0, 10);
            const en = hist.find(h => h.date === key) || { correct: 0, errors: 0 };
            labels.push(d.toLocaleDateString('uz', { weekday: 'short' }));
            cData.push(en.correct || 0); eData.push(en.errors || 0);
        }
    } else if (period === 'weekly') {
        for (let i = 5; i >= 0; i--) {
            const ws = new Date(now); ws.setDate(ws.getDate() - ws.getDay() - i * 7);
            const we = new Date(ws); we.setDate(we.getDate() + 6);
            const sk = ws.toISOString().slice(0, 10), ek = we.toISOString().slice(0, 10);
            const ens = hist.filter(h => h.date >= sk && h.date <= ek);
            labels.push(ws.getDate() + '/' + (ws.getMonth() + 1));
            cData.push(ens.reduce((s, e) => s + (e.correct || 0), 0));
            eData.push(ens.reduce((s, e) => s + (e.errors  || 0), 0));
        }
    } else {
        for (let i = 5; i >= 0; i--) {
            const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = m.toISOString().slice(0, 7);
            const ens = hist.filter(h => h.date.startsWith(key));
            labels.push(m.toLocaleDateString('uz', { month: 'short' }));
            cData.push(ens.reduce((s, e) => s + (e.correct || 0), 0));
            eData.push(ens.reduce((s, e) => s + (e.errors  || 0), 0));
        }
    }
    return { labels, cData, eData };
}

function drawChart(id, cArr, eArr, labels, h = 90) {
    const cv = document.getElementById(id); if (!cv) return;
    const ctx = cv.getContext('2d');
    const dpr = window.devicePixelRatio || 1, W = cv.offsetWidth || 320;
    cv.width = W * dpr; cv.height = h * dpr; ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, h);
    const maxV = Math.max(...cArr, ...eArr, 1);
    const pL = 6, pR = 6, pT = 8, pB = labels ? 18 : 6;
    const cW = W - pL - pR, cH = h - pT - pB, n = cArr.length;
    const step = n > 1 ? cW / (n - 1) : cW;
    const txCol = getComputedStyle(document.documentElement).getPropertyValue('--tx2').trim() || '#6B7280';

    function line(data, rgb, fill) {
        ctx.beginPath();
        data.forEach((v, i) => {
            const x = pL + i * step, y = pT + cH - (v / maxV) * cH;
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        if (fill) {
            ctx.lineTo(pL + (n - 1) * step, pT + cH); ctx.lineTo(pL, pT + cH); ctx.closePath();
            const grad = ctx.createLinearGradient(0, pT, 0, pT + cH);
            grad.addColorStop(0, `rgba(${rgb},.22)`); grad.addColorStop(1, `rgba(${rgb},0)`);
            ctx.fillStyle = grad; ctx.fill();
            ctx.beginPath();
            data.forEach((v, i) => {
                const x = pL + i * step, y = pT + cH - (v / maxV) * cH;
                i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            });
        }
        ctx.strokeStyle = `rgb(${rgb})`; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
        data.forEach((v, i) => {
            const x = pL + i * step, y = pT + cH - (v / maxV) * cH;
            ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2);
            ctx.fillStyle = `rgb(${rgb})`; ctx.fill();
        });
    }

    line(eArr, '255,69,58', true);
    line(cArr, '48,209,88', true);

    if (labels) {
        ctx.fillStyle = txCol; ctx.font = '600 9px DM Sans,sans-serif'; ctx.textAlign = 'center';
        labels.forEach((l, i) => ctx.fillText(l, pL + i * step, h - 3));
    }
}

function updateChart(period) {
    const { labels, cData, eData } = getChartData(period);
    drawChart('progressChart', cData, eData, labels, 90);
}

/* Rentgen bars */
function showDashRentgen() {
    const sec = document.getElementById('dash-rentgen');
    if (sec && bank.length) { sec.style.display = 'block'; updateDashBars('all'); }
}

function setDashView(view, btn) {
    document.querySelectorAll('#dash-rentgen .vtab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); updateDashBars(view);
}

function rentgenHTML(view, test) {
    let html = '';
    const subs = test ? [...new Set(test.map(q => q.subject))] : Object.keys(SUBS);
    subs.forEach(sub => {
        const all = test ? test.filter(q => q.subject === sub) : bank.filter(q => q.subject === sub);
        if (!all.length) return;
        let val, col, lbl;
        if (test) {
            const cor = all.filter(q => { const i = test.indexOf(q); return userAns[i]?.isCorrect; }).length;
            const pct = Math.round(cor / all.length * 100);
            if (view === 'errors') { val = 100 - pct; col = val > 50 ? 'var(--err)' : 'var(--warn)'; lbl = `${all.length - cor} xato`; }
            else if (view === 'learned') { val = pct; col = pct >= 90 ? 'var(--ok)' : pct >= 60 ? 'var(--warn)' : 'var(--err)'; lbl = `${cor} to'g'ri`; }
            else { val = pct; col = pct >= 90 ? 'var(--ok)' : pct >= 60 ? 'var(--warn)' : 'var(--err)'; lbl = `${pct}%`; }
        } else {
            const lrn = all.filter(q => stats.learned.includes(q.id)).length;
            const err = all.filter(q => stats.errors.includes(q.id)).length;
            if (view === 'errors') { val = Math.round(err / all.length * 100); col = 'var(--err)'; lbl = `${err} xato`; }
            else if (view === 'learned') { val = Math.round(lrn / all.length * 100); col = 'var(--ok)'; lbl = `${lrn} to'g'ri`; }
            else { val = Math.round(lrn / all.length * 100); col = val >= 80 ? 'var(--ok)' : val >= 50 ? 'var(--warn)' : 'var(--err)'; lbl = `${val}%`; }
        }
        html += `<div class="rentgen-item"><div class="rentgen-lbl"><span>${SUBS[sub] || sub}</span><span style="color:${col}">${lbl}</span></div><div class="rentgen-bg"><div class="rentgen-fill" style="width:${val}%;background:${col}"></div></div></div>`;
    });
    return html;
}

function updateDashBars(view) {
    const el = document.getElementById('dash-rentgen-bars'); if (el) el.innerHTML = rentgenHTML(view, null);
}

// ═══════════════════════════════════════════════════════════
// 17. TEST ENGINE
// ═══════════════════════════════════════════════════════════
function openLevels(sub, title) {
    closeAll(); pendSub = sub;
    document.getElementById('modal-subj-title').innerText = title;
    const grid = document.getElementById('level-grid'); grid.innerHTML = '';
    const subQs = bank.filter(q => q.subject === sub);
    for (let i = 0; i < 10; i++) {
        const s = i * 20, e = s + 20; if (s >= subQs.length) break;
        const chunk = subQs.slice(s, e);
        const lrn = chunk.filter(q => stats.learned.includes(q.id)).length;
        const btn = document.createElement('button'); btn.className = 'lvl-btn';
        btn.innerHTML = `<b>${i + 1}-Daraja</b><span style="font-size:.76rem;color:${lrn === chunk.length ? 'var(--ok)' : 'var(--tx2)'}">${lrn}/${chunk.length} ✓</span>`;
        btn.onclick = () => { pendLevelQs = chunk; testType = 'level'; openSetup(); };
        grid.appendChild(btn);
    }
    openModal('modal-level');
}

function openChapters() {
    closeAll();
    const grid = document.getElementById('chapters-grid'); grid.innerHTML = '';
    const cb = [...bank].sort((a, b) => a.id - b.id);
    const chunks = Math.ceil(cb.length / 20);
    for (let i = 0; i < chunks; i++) {
        const s = i * 20, e = Math.min(s + 20, cb.length);
        const chunk = cb.slice(s, e);
        const lrn = chunk.filter(q => stats.learned.includes(q.id)).length;
        const btn = document.createElement('button'); btn.className = 'lvl-btn';
        btn.innerHTML = `<b>${s + 1}–${e}</b><span style="font-size:.76rem;color:${lrn === chunk.length ? 'var(--ok)' : 'var(--warn)'}">${lrn}/${e - s} ✓</span>`;
        btn.onclick = () => { pendLevelQs = chunk; testType = 'chapter'; openSetup(); };
        grid.appendChild(btn);
    }
    openModal('modal-chapters');
}

function prepareTest(type) {
    closeAll();
    if (type === 'errors' && stats.errors.length === 0) { alert('Hozircha xatolar topilmadi!'); return; }
    testType = type; openSetup();
}

function openSetup() { closeAll(); document.getElementById('modal-setup').style.display = 'flex'; }
function setDiff(l, btn) {
    document.querySelectorAll('.diff-ctrl .seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    diffTime = l === 'easy' ? 1200 : l === 'medium' ? 900 : 600;
}
function setOrd(m, btn) {
    document.querySelectorAll('.ord-ctrl .seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); ordMode = m;
}

function applySetup() {
    closeAll(); isExam = false; cheatCount = 0; combo = 0; hacker = 0; errCount = 0;
    document.body.classList.remove('boss-mode');
    let pool = [];
    const cb = [...bank].sort((a, b) => a.id - b.id);
    if (testType === 'level' || testType === 'chapter') {
        pool = [...pendLevelQs]; testModeName = testType === 'level' ? `${SUBS[pendSub]} daraja` : 'Bob rejimi';
    } else if (testType === 'mix_800') {
        pool = [...cb].sort(() => Math.random() - .5).slice(0, 20); testModeName = 'Aralash Smart Mix';
    } else if (testType === 'errors') {
        pool = cb.filter(q => stats.errors.includes(q.id)).sort(() => Math.random() - .5).slice(0, 20);
        testModeName = 'Xatolar ustida ishlash';
    } else if (testType === 'sub_mix') {
        pool = cb.filter(q => q.subject === pendSub).sort(() => Math.random() - .5).slice(0, 20);
        testModeName = (SUBS[pendSub] || pendSub) + ' aralash';
    }
    if (ordMode === 'random') pool = pool.sort(() => Math.random() - .5);
    else pool = pool.sort((a, b) => a.id - b.id);
    currentTest = pool; startSession();
}

function startExamMode() {
    closeAll(); testType = 'exam'; isExam = true; testModeName = 'Imtihon · Boss Fight';
    cheatCount = 0; combo = 0; hacker = 0; errCount = 0;
    let q = [];
    Object.keys(SUBS).forEach(sub =>
        q = q.concat(bank.filter(x => x.subject === sub).sort(() => Math.random() - .5).slice(0, 15))
    );
    currentTest = q.sort(() => Math.random() - .5); diffTime = 3600; startSession();
}

function startSession() {
    switchScreen('dashboard-screen', 'test-screen');
    // Show test-controls group
    const tcw = document.getElementById('test-controls-wrap');
    if (tcw) tcw.classList.remove('hidden');
    document.getElementById('restart-mini').classList.add('hidden');
    curIdx = 0; userAns = new Array(currentTest.length).fill(null);
    currentTest = currentTest.map(q => {
        const s = [...q.originalOpts].sort(() => Math.random() - .5);
        return { ...q, options: s, answer: s.indexOf(q.correctText) };
    });
    clearInterval(timerInt); testStart = Date.now(); startTimer(diffTime);
    renderMap(); renderQs();
}

function startTimer(sec) {
    let t = sec;
    const el = document.getElementById('exam-timer');
    timerInt = setInterval(() => {
        t--;
        const m = Math.floor(t / 60), s = t % 60;
        if (el) el.innerText = `${m}:${s < 10 ? '0' + s : s}`;
        if (t <= 0) { clearInterval(timerInt); showResult(userAns.filter(a => a?.isCorrect).length); }
    }, 1000);
}

function renderMap() {
    const el = document.getElementById('indicator-map'); if (!el) return;
    el.innerHTML = currentTest.map((_, i) =>
        `<div class="dot" id="dot-${i}" onclick="goTo(${i})">${i + 1}</div>`
    ).join('');
}

function renderQs() {
    const area = document.getElementById('all-questions-area'); if (!area) return;
    const isAdmin = (curUser || '').toLowerCase() === 'adham';
    area.innerHTML = currentTest.map((q, idx) => {
        const opts = q.options.map((opt, oi) =>
            `<button class="opt-btn${isAdmin && oi === q.answer ? ' admin-hint' : ''}" id="btn-${idx}-${oi}" onclick="checkAns(${idx},${oi},event)" ${userAns[idx] ? 'disabled' : ''}>${opt}</button>`
        ).join('');
        return `<div class="q-block ${idx === curIdx ? 'actq' : 'blr'}" id="qb-${idx}">
            <div class="q-meta">
                <button class="tts-btn" onclick="speakQ(${idx})" title="Ovozli o'qish">🔊</button>
                <div class="spin-box" id="spin-${idx}">${idx + 1}</div>
                <span>Savol ${idx + 1} / ${currentTest.length}</span>
            </div>
            <div class="q-text">${q.q}</div>
            <div id="opts-${idx}">${opts}</div>
        </div>`;
    }).join('');
    updateMap(); scrollTo(curIdx); spin(curIdx);
}

function spin(idx) {
    const el = document.getElementById('spin-' + idx); if (!el) return;
    let sc = 0;
    const si = setInterval(() => {
        el.innerText = Math.floor(Math.random() * currentTest.length) + 1;
        if (++sc > 8) { clearInterval(si); el.innerText = idx + 1; }
    }, 40);
}

function updateFocus() {
    currentTest.forEach((_, i) => {
        const b = document.getElementById('qb-' + i); if (!b) return;
        if (i === curIdx) { b.classList.remove('blr'); b.classList.add('actq'); spin(i); }
        else { b.classList.remove('actq'); b.classList.add('blr'); }
    });
    // Boss Fight — last 5 in exam
    const bb = document.getElementById('boss-banner');
    if (isExam && currentTest.length >= 5 && curIdx >= currentTest.length - 5) {
        document.body.classList.add('boss-mode'); if (bb) bb.classList.remove('hidden');
    } else {
        document.body.classList.remove('boss-mode'); if (bb) bb.classList.add('hidden');
    }
    scrollTo(curIdx); updateMap();
}

function scrollTo(idx) {
    document.getElementById('qb-' + idx)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    document.getElementById('dot-' + idx)?.scrollIntoView({ behavior: 'smooth', inline: 'center' });
}

function updateMap() {
    const f = document.getElementById('progress-fill');
    const answered = userAns.filter(a => a !== null).length;
    if (f) f.style.width = `${answered / currentTest.length * 100}%`;
    currentTest.forEach((_, i) => {
        const d = document.getElementById('dot-' + i); if (!d) return;
        d.className = 'dot';
        if (i === curIdx) d.classList.add('adot');
        if (userAns[i]) d.classList.add(userAns[i].isCorrect ? 'dok' : 'derr');
    });
}

// ═══════════════════════════════════════════════════════════
// 18. ANSWER LOGIC
// ═══════════════════════════════════════════════════════════
function checkAns(qi, oi, ev) {
    if (qi !== curIdx || userAns[qi]) return;
    const now = Date.now();
    if (now - lastAns < 1500) { hacker++; if (hacker === 10) showBadge('hacker-badge', 3000); } else hacker = 0;
    lastAns = now;
    const isOk = oi === currentTest[qi].answer;
    userAns[qi] = { selected: oi, isCorrect: isOk };
    const qId = currentTest[qi].id;
    const btn = document.getElementById(`btn-${qi}-${oi}`);
    if (isOk) {
        if (!stats.learned.includes(qId)) stats.learned.push(qId);
        stats.errors = stats.errors.filter(id => id !== qId);
        btn.classList.add('magic-ok'); beep('ok'); particles(ev);
        combo++;
        if (combo >= 3) { const cb = document.getElementById('combo-badge'); if (cb) cb.innerText = `COMBO x${combo} 🔥`; showBadge('combo-badge'); }
        document.body.classList.add('ambient-ok'); setTimeout(() => document.body.classList.remove('ambient-ok'), 650);
    } else {
        if (!stats.errors.includes(qId)) stats.errors.push(qId);
        btn.classList.add('magic-err'); beep('err');
        combo = 0; hacker = 0; errCount++;
        document.body.classList.add('ambient-err'); setTimeout(() => document.body.classList.remove('ambient-err'), 650);
        if (errCount === 1) document.getElementById('restart-mini').classList.remove('hidden');
    }
    localStorage.setItem('proexam_stats', JSON.stringify(stats));
    document.getElementById('opts-' + qi).querySelectorAll('button').forEach(b => b.disabled = true);
    if (userAns.filter(a => a !== null).length === currentTest.length)
        document.getElementById('finish-btn').classList.remove('hidden');
    setTimeout(() => {
        const nx = userAns.findIndex(a => a === null);
        if (nx !== -1) { curIdx = nx; updateFocus(); }
    }, 820);
}

function move(step) {
    const n = curIdx + step;
    if (n >= 0 && n < currentTest.length) { curIdx = n; updateFocus(); }
}
function goTo(i) { curIdx = i; updateFocus(); }

function confirmRestart() { document.getElementById('modal-restart').style.display = 'flex'; }
function doRestart() {
    closeById('modal-restart'); clearInterval(timerInt);
    curIdx = 0; userAns = new Array(currentTest.length).fill(null);
    combo = 0; hacker = 0; errCount = 0;
    document.body.classList.remove('boss-mode');
    document.getElementById('finish-btn').classList.add('hidden');
    document.getElementById('restart-mini').classList.add('hidden');
    const bb = document.getElementById('boss-banner'); if (bb) bb.classList.add('hidden');
    startTimer(diffTime); renderQs();
}

// ═══════════════════════════════════════════════════════════
// 19. FINISH & RESULTS
// ═══════════════════════════════════════════════════════════
function finishExam(force = false) {
    clearInterval(timerInt);
    document.body.classList.remove('boss-mode');
    const bb = document.getElementById('boss-banner'); if (bb) bb.classList.add('hidden');
    document.getElementById('restart-mini').classList.add('hidden');
    const correct = userAns.filter(a => a?.isCorrect).length;

    if (!isExam && correct < currentTest.length && !force) {
        alert(`Natija: ${correct}/${currentTest.length}\nQoidaga ko'ra, 100% bo'lmaguncha savollar qayta beriladi.`);
        currentTest = shuffle(currentTest).map(q => {
            const ct = q.options[q.answer]; const s = shuffle([...q.options]);
            return { ...q, options: s, answer: s.indexOf(ct) };
        });
        userAns = new Array(currentTest.length).fill(null); curIdx = 0; errCount = 0; combo = 0;
        startTimer(diffTime); renderQs();
        document.getElementById('finish-btn').classList.add('hidden');
    } else {
        recordHist(correct, currentTest.length - correct);
        saveToCloud();
        showResult(correct);
        if (isExam) {
            const elapsed = Math.round((Date.now() - testStart) / 1000);
            const pct = Math.round(correct / currentTest.length * 100);
            pushLeaderboard(curUser || 'Noma\'lum', pct + '%', elapsed);
        }
    }
}

function shuffle(a) { return a.sort(() => Math.random() - .5); }

function recordHist(correct, errors) {
    const today = new Date().toISOString().slice(0, 10);
    if (!stats.history) stats.history = [];
    const ex = stats.history.find(h => h.date === today);
    if (ex) { ex.correct += correct; ex.errors += errors; }
    else { stats.history.push({ date: today, correct, errors }); if (stats.history.length > 180) stats.history.shift(); }
    localStorage.setItem('proexam_stats', JSON.stringify(stats));
}

function showResult(correct) {
    const pct = Math.round(correct / currentTest.length * 100);
    document.getElementById('result-percent').innerText = pct + '%';
    let msg = '', col = '';
    if (pct >= 90) { msg = 'Muhtasham natija! Siz haqiqiy mutaxassissiz. 🏆'; col = 'var(--ok)'; confetti({ particleCount: 240, spread: 90, origin: { y: .6 } }); document.getElementById('cert-btn').style.display = 'block'; }
    else if (pct >= 70) { msg = 'Yaxshi ko\'rsatkich! Cho\'qqiga oz qoldi. 👍'; col = 'var(--pr)'; document.getElementById('cert-btn').style.display = 'none'; }
    else if (pct >= 50) { msg = 'Qoniqarli! Salohiyatingiz bundan baland. 📚'; col = 'var(--warn)'; document.getElementById('cert-btn').style.display = 'none'; }
    else { msg = 'Chuqur tahlil qiling va qayta urining! ⚠'; col = 'var(--err)'; document.getElementById('cert-btn').style.display = 'none'; }
    document.getElementById('result-msg').innerText = msg;
    const dn = document.getElementById('result-donut');
    dn.style.borderColor = col; dn.style.boxShadow = `0 0 32px ${col}`;
    document.getElementById('result-percent').style.color = col;
    const rb = document.getElementById('rentgen-bars'); if (rb) rb.innerHTML = buildResRentgen('all');
    drawTradingChart();
    closeAll(); openModal('modal-result');
}

function setResView(view, btn) {
    document.querySelectorAll('#modal-result .vtab').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const rb = document.getElementById('rentgen-bars'); if (rb) rb.innerHTML = buildResRentgen(view);
}

function buildResRentgen(view) {
    let html = '';
    const subs = [...new Set(currentTest.map(q => q.subject))];
    subs.forEach(sub => {
        const sq = currentTest.filter(q => q.subject === sub);
        const cor = sq.filter(q => { const i = currentTest.indexOf(q); return userAns[i]?.isCorrect; }).length;
        const pct = Math.round(cor / sq.length * 100);
        let val, col, lbl;
        if (view === 'errors') { val = 100 - pct; col = val > 50 ? 'var(--err)' : 'var(--warn)'; lbl = `${sq.length - cor} xato`; }
        else if (view === 'learned') { val = pct; col = pct >= 90 ? 'var(--ok)' : pct >= 60 ? 'var(--warn)' : 'var(--err)'; lbl = `${cor} to'g'ri`; }
        else { val = pct; col = pct >= 90 ? 'var(--ok)' : pct >= 60 ? 'var(--warn)' : 'var(--err)'; lbl = `${pct}%`; }
        html += `<div class="rentgen-item"><div class="rentgen-lbl"><span>${SUBS[sub] || sub}</span><span style="color:${col}">${lbl}</span></div><div class="rentgen-bg"><div class="rentgen-fill" style="width:${val}%;background:${col}"></div></div></div>`;
    });
    return html;
}

function drawTradingChart() {
    let c = 0, e = 0; const cA = [], eA = [];
    userAns.forEach(a => { if (!a) return; a.isCorrect ? c++ : e++; cA.push(c); eA.push(e); });
    drawChart('trading-chart', cA, eA, null, 80);
}

// ═══════════════════════════════════════════════════════════
// 20. CERTIFICATE — mobile html2canvas (3x scale)
// ═══════════════════════════════════════════════════════════
function showCertificate() {
    const today = new Date();
    const ds = `${String(today.getDate()).padStart(2, '0')}.${String(today.getMonth() + 1).padStart(2, '0')}.${today.getFullYear()}`;
    document.getElementById('cert-student-name').innerText = curUser || "Noma'lum Talaba";
    document.getElementById('cert-mode').innerText = testModeName || 'Test';
    document.getElementById('cert-score').innerText = document.getElementById('result-percent').innerText;
    document.getElementById('cert-global').innerText = `${stats.learned.length}/${bank.length}`;
    document.getElementById('cert-date').innerText = ds;
    // Subject bars in cert
    const barsEl = document.getElementById('cert-subj-bars');
    if (barsEl) {
        barsEl.innerHTML = '';
        const subs = [...new Set(currentTest.map(q => q.subject))];
        subs.forEach(sub => {
            const sq = currentTest.filter(q => q.subject === sub);
            const cor = sq.filter(q => { const i = currentTest.indexOf(q); return userAns[i]?.isCorrect; }).length;
            const pct = Math.round(cor / sq.length * 100);
            barsEl.innerHTML += `<div class="csb-row"><span class="csb-lbl">${SUBS[sub] || sub}</span><div class="csb-bg"><div class="csb-fill" style="width:${pct}%"></div></div><span class="csb-pct">${pct}%</span></div>`;
        });
    }
    closeAll(); document.getElementById('modal-cert').style.display = 'flex';
    confetti({ particleCount: 280, spread: 120, origin: { y: .5 }, colors: ['#D4AF37', '#FFF8E7', '#fff'] });
}

async function downloadCert() {
    const el = document.getElementById('printable-cert'); if (!el) { window.print(); return; }
    const btn = document.querySelector('.cert-acts .btn-gold');
    if (btn) { btn.innerText = '⏳ Tayyorlanmoqda...'; btn.disabled = true; }
    try {
        const scale = window.devicePixelRatio >= 2 ? 3 : 2;
        const cv = await html2canvas(el, {
            scale, useCORS: true, allowTaint: true,
            backgroundColor: '#0A0A0A', logging: false,
            removeContainer: true, imageTimeout: 8000
        });
        const link = document.createElement('a');
        link.download = `PRO_EXAM_Sertifikat_${(curUser || 'Talaba').replace(/\s+/g, '_')}.png`;
        link.href = cv.toDataURL('image/png', 1.0); link.click();
    } catch { window.print(); }
    finally { if (btn) { btn.innerText = '⬇ Yuklab olish (PNG)'; btn.disabled = false; } }
}