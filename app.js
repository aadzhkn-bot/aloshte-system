const FIREBASE_DB_URL = "";

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

let deferredPrompt;
window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    document.getElementById('installBanner').style.display = 'flex';
});
document.getElementById('installBtn').onclick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    document.getElementById('installBanner').style.display = 'none';
};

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
    bar.style.display = appConfig.announcement ? 'block' : 'none';
    bar.innerText = appConfig.announcement || '';
    document.getElementById('appSuspendedScreen').style.display = (!appConfig.isAppRunning && !isAdminLoggedIn) ? 'flex' : 'none';
}

function isCodeValidTime(c) {
    if (!c.active) return false;
    if (c.type === 'lifetime' || !c.activatedAt) return true;
    const limits = { daily: 86400000, weekly: 604800000, monthly: 2592000000, yearly: 31536000000 };
    return (Date.now() - c.activatedAt) <= (limits[c.type] || 0);
}

function switchLoginTab(t) {
    const isCode = t === 'code';
    document.querySelectorAll('.tab-btn')[0].classList.toggle('active', isCode);
    document.querySelectorAll('.tab-btn')[1].classList.toggle('active', !isCode);
    document.getElementById('codeLoginForm').style.display = isCode ? 'block' : 'none';
    document.getElementById('adminLoginForm').style.display = isCode ? 'none' : 'block';
}

function openAdminBypass() {
    document.getElementById('appSuspendedScreen').style.display = 'none';
    switchLoginTab('admin');
}

function loginWithCode() {
    const code = document.getElementById('accessCodeInput').value.trim();
    const idx = appConfig.codes.findIndex(c => c.code === code);
    if (idx === -1) return showToast("❌ الكود غير صحيح");
    if (!isCodeValidTime(appConfig.codes[idx])) return showToast("⛔ الكود متوقف أو منتهي");
    if (!appConfig.codes[idx].activatedAt) { appConfig.codes[idx].activatedAt = Date.now(); pushConfigToCloud(); }
    isAdminLoggedIn = false;
    enterApp(false);
}

function loginAsAdmin() {
    if (document.getElementById('adminUser').value.trim() === 'admin' && document.getElementById('adminPass').value.trim() === '1234') {
        isAdminLoggedIn = true;
        enterApp(true);
    } else showToast("❌ خطأ بالبيانات");
}

function enterApp(isAdmin) {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('appScreen').style.display = 'block';
    document.getElementById('navAdminBtn').style.display = isAdmin ? 'inline-block' : 'none';
    document.getElementById('announcementInput').value = appConfig.announcement;
    renderGovChips();
    executeSearch();
    if (isAdmin) renderCodesList();
    applyGlobalConfig();
}

function logout() {
    isAdminLoggedIn = false;
    document.getElementById('appScreen').style.display = 'none';
    document.getElementById('loginScreen').style.display = 'flex';
    applyGlobalConfig();
}

function showSection(s) {
    document.getElementById('searchSection').style.display = s === 'search' ? 'block' : 'none';
    document.getElementById('detailsView').style.display = 'none';
    document.getElementById('adminView').style.display = s === 'admin' ? 'block' : 'none';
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

