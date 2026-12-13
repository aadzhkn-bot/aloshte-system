const FIREBASE_DB_URL = "";

(function createDynamicManifest() {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 20; ctx.strokeRect(20, 20, 472, 472);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 85px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('CODE 12', 256, 280);
    const iconUrl = canvas.toDataURL('image/png');

    const manifest = {
        name: "منظومة الاستعلام الموحد - CODE 12",
        short_name: "CODE 12",
        start_url: location.origin + "/",
        display: "standalone",
        background_color: "#0f172a",
        theme_color: "#1e3a8a",
        icons: [{ src: iconUrl, sizes: "512x512", type: "image/png" }]
    };
    const blob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
    const link = document.querySelector('link[rel="manifest"]');
    if (link) link.href = URL.createObjectURL(blob);
})();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

let deferredPrompt;
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

window.addEventListener('DOMContentLoaded', () => {
    const box = document.getElementById('directInstallBox');
    if (box && isStandalone) box.style.display = 'none';
});

window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
});

async function triggerAppInstall() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            const box = document.getElementById('directInstallBox');
            if (box) box.style.display = 'none';
        }
        deferredPrompt = null;
    } else {
        alert("لتثبيت التطبيق:\n• في أندرويد (Chrome): اضغط النقاط الثلاث (⋮) بالأعلى ثم (تثبيت التطبيق / Install app).\n• في آيفون (Safari): اضغط المشاركة (⬆️) ثم (إضافة إلى الصفحة الرئيسية).");
    }
}
let appConfig = JSON.parse(localStorage.getItem('app_global_config')) || {
    isAppRunning: true,
    announcement: "📢 أهلاً بكم في منظومة الاستعلام الموحد للمحافظات الـ 18",
    codes: [{ code: "IQ-2026", note: "كود تجريبي", type: "lifetime", active: true, activatedAt: null }]
};
let isAdminLoggedIn = false;

async function syncRemoteConfig() {
    if (!FIREBASE_DB_URL) { applyGlobalConfig(); return; }
    try {
        const res = await fetch(FIREBASE_DB_URL + '/config.json');
        const data = await res.json();
        if (data) { appConfig = data; localStorage.setItem('app_global_config', JSON.stringify(appConfig)); }
    } catch (e) {}
    applyGlobalConfig();
}

async function pushConfigToCloud() {
    localStorage.setItem('app_global_config', JSON.stringify(appConfig));
    applyGlobalConfig();
    if (!FIREBASE_DB_URL) return;
    try {
        await fetch(FIREBASE_DB_URL + '/config.json', { method: 'PUT', body: JSON.stringify(appConfig) });
    } catch (e) {}
}

function applyGlobalConfig() {
    const bar = document.getElementById('globalAnnouncementBar');
    if (bar) {
        bar.style.display = appConfig.announcement ? 'block' : 'none';
        bar.innerText = appConfig.announcement || '';
    }
    const susp = document.getElementById('appSuspendedScreen');
    if (susp) susp.style.display = (!appConfig.isAppRunning && !isAdminLoggedIn) ? 'flex' : 'none';
}

function isCodeValidTime(c) {
    if (!c.active) return false;
    if (c.type === 'lifetime' || !c.activatedAt) return true;
    const limits = { daily: 86400000, weekly: 604800000, monthly: 2592000000, yearly: 31536000000 };
    return (Date.now() - c.activatedAt) <= (limits[c.type] || 0);
}

function loginWithCode() {
    const code = document.getElementById('accessCodeInput').value.trim();
    const idx = appConfig.codes.findIndex(c => c.code === code);
    if (idx === -1) return showToast("❌ الكود غير صحيح");
    if (!isCodeValidTime(appConfig.codes[idx])) return showToast("⛔ الكود متوقف أو منتهي");
    if (!appConfig.codes[idx].activatedAt) { appConfig.codes[idx].activatedAt = Date.now(); pushConfigToCloud(); }
    isAdminLoggedIn = false;
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('appScreen').style.display = 'block';
    renderGovChips();
    executeSearch();
    applyGlobalConfig();
}
function logout() {
    document.getElementById('appScreen').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'flex';
}

function showSection(s) {
    document.getElementById('searchSection').style.display = s === 'search' ? 'block' : 'none';
    document.getElementById('detailsView').style.display = 'none';
}

function setGlobalAppPower(state) {
    appConfig.isAppRunning = state;
    pushConfigToCloud();
    showToast(state ? "✅ تم التشغيل" : "⛔ تم الإيقاف");
}

function updateGlobalAnnouncement() {
    appConfig.announcement = document.getElementById('announcementInput').value.trim();
    pushConfigToCloud();
    showToast("📢 تم التحديث");
}

function generateNewCode() {
    const note = document.getElementById('newCodeNote').value.trim() || "مستخدم";
    const type = document.getElementById('newCodeDuration').value;
    const code = "IQ-" + Math.floor(100000 + Math.random() * 900000);
    appConfig.codes.unshift({ code, note, type, active: true, activatedAt: null });
    document.getElementById('newCodeNote').value = "";
    pushConfigToCloud();
    renderCodesList();
    showToast("✅ تم توليد: " + code);
}

function toggleCodeState(i) { appConfig.codes[i].active = !appConfig.codes[i].active; pushConfigToCloud(); renderCodesList(); }
function reactivateCode(i) { appConfig.codes[i].active = true; appConfig.codes[i].activatedAt = null; pushConfigToCloud(); renderCodesList(); showToast("🔄 تم التنشيط"); }
function deleteCode(i) { appConfig.codes.splice(i, 1); pushConfigToCloud(); renderCodesList(); }

function renderCodesList() {
    const box = document.getElementById('codesList');
    if (!box) return;
    box.innerHTML = '';
    appConfig.codes.forEach((c, i) => {
        const div = document.createElement('div');
        div.className = 'code-card';
        div.style.marginBottom = '8px';
        div.innerHTML = '<strong>' + c.code + '</strong> (' + c.note + ' - ' + c.type + ')<br>' +
            '<button class="copy-btn" onclick="copyText(\'' + c.code + '\')">📋 نسخ</button> ' +
            '<button class="copy-btn" onclick="toggleCodeState(' + i + ')">' + (c.active ? '⏸️ إيقاف' : '▶️ تشغيل') + '</button> ' +
            '<button class="copy-btn" onclick="reactivateCode(' + i + ')">🔄 تنشيط</button> ' +
            '<button class="copy-btn" onclick="deleteCode(' + i + ')">🗑️</button>';
        box.appendChild(div);
    });
}
const sampleDatabase = [
    { gov: "بغداد", ration_no: "49821035", first_name: "أحمد", father_name: "جاسم", grand_name: "محمد", birth_year: "1984", rc_no: "204 - مركز الكرخ", mother_name: "سعاد", mother_father: "كريم", location: "المنصور", status: "مستمر", job: "موظف", mahalla: "625", zuqaq: "14", dar: "22" },
    { gov: "بغداد", ration_no: "49821035", first_name: "منى", father_name: "صادق", grand_name: "عبد الرضا", birth_year: "1989", rc_no: "204 - مركز الكرخ", mother_name: "فاطمة", mother_father: "حسن", location: "المنصور", status: "مستمر", job: "ربة منزل", mahalla: "625", zuqaq: "14", dar: "22" }
];
if (!localStorage.getItem('offline_records')) localStorage.setItem('offline_records', JSON.stringify(sampleDatabase));

const govs = ["ALL", "بغداد", "البصرة", "نينوى", "أربيل", "النجف", "كربلاء", "السليمانية", "دهوك", "كركوك", "الأنبار", "ديالى", "بابل", "واسط", "صلاح الدين", "ذي قار", "القادسية", "ميسان", "المثنى"];
function renderGovChips() {
    const box = document.getElementById('govChipsContainer');
    box.innerHTML = '';
    govs.forEach(g => {
        const chip = document.createElement('div');
        chip.className = 'gov-chip' + (g === 'ALL' ? ' active' : '');
        chip.innerText = g === 'ALL' ? 'الكل (18)' : g;
        chip.onclick = () => {
            document.querySelectorAll('.gov-chip').forEach(x => x.classList.remove('active'));
            chip.classList.add('active');
            document.getElementById('govSelect').value = g;
            executeSearch();
        };
        box.appendChild(chip);
    });
}

function executeSearch() {
    const gov = document.getElementById('govSelect').value;
    const q = document.getElementById('searchQuery').value.trim();
    const records = JSON.parse(localStorage.getItem('offline_records')) || [];
    const res = records.filter(r => (gov === 'ALL' || r.gov === gov) && (!q || (r.first_name + ' ' + r.father_name + ' ' + r.grand_name).includes(q) || r.ration_no.includes(q)));
    document.getElementById('resultsCount').innerText = "النتائج: " + res.length;
    const grid = document.getElementById('resultsGrid');
    grid.innerHTML = '';
    res.forEach(p => {
        const card = document.createElement('div');
        card.className = 'result-card';
        card.innerHTML = '<strong>' + p.first_name + ' ' + p.father_name + ' ' + p.grand_name + '</strong><div style="font-size:12px;color:gray;">' + p.gov + ' | البطاقة: ' + p.ration_no + '</div>';
        const btn = document.createElement('button');
        btn.className = 'btn-details';
        btn.innerText = 'التفاصيل والعائلة ⬅';
        btn.onclick = () => openDetails(p);
        card.appendChild(btn);
        grid.appendChild(card);
    });
}

function openDetails(p) {
    document.getElementById('searchSection').style.display = 'none';
    document.getElementById('detailsView').style.display = 'block';
    const full = p.first_name + ' ' + p.father_name + ' ' + p.grand_name;
    document.getElementById('detFullName').innerText = full;
    document.getElementById('detSubInfo').innerText = p.gov + ' | البطاقة: ' + p.ration_no;
    const fields = [
        ["الاسم الكامل", full], ["البطاقة التموينية", p.ration_no], ["مركز التموين", p.rc_no],
        ["المحافظة", p.gov], ["الموقع", p.location], ["العنوان", 'م ' + p.mahalla + ' / ز ' + p.zuqaq + ' / د ' + p.dar],
        ["المواليد", p.birth_year], ["اسم الأم", p.mother_name + ' ' + p.mother_father], ["العمل", p.job], ["الحالة", p.status]
    ];
    const fGrid = document.getElementById('allFieldsGrid');
    fGrid.innerHTML = '';
    fields.forEach(([k, v]) => {
        const d = document.createElement('div');
        d.className = 'field-card';
        d.innerHTML = '<div><small style="color:gray;">' + k + '</small><br><strong>' + v + '</strong></div><button class="copy-btn" onclick="copyText(\'' + v + '\')">📋</button>';
        fGrid.appendChild(d);
    });
    const fam = (JSON.parse(localStorage.getItem('offline_records')) || []).filter(r => r.ration_no === p.ration_no);
    document.getElementById('familyHeader').innerText = 'أفراد العائلة (' + fam.length + ')';
    const famGrid = document.getElementById('familyGrid');
    famGrid.innerHTML = '';
    fam.forEach(m => {
        const mName = m.first_name + ' ' + m.father_name + ' ' + m.grand_name;
        const d = document.createElement('div');
        d.className = 'family-card';
        d.innerHTML = '<strong>' + mName + '</strong> <button class="copy-btn" onclick="copyText(\'' + mName + '\')">📋</button><br><small>تولد: ' + m.birth_year + ' | ' + m.job + '</small>';
        famGrid.appendChild(d);
    });
}

function backToSearch() { document.getElementById('detailsView').style.display = 'none'; document.getElementById('searchSection').style.display = 'block'; }
function copyText(t) { navigator.clipboard.writeText(t).then(() => showToast("✅ تم النسخ: " + t)); }
function showToast(m) { const t = document.getElementById('toast'); t.innerText = m; t.style.display = 'block'; setTimeout(() => t.style.display = 'none', 2000); }

syncRemoteConfig();
setInterval(syncRemoteConfig, 15000);
