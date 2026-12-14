const WORKER_API_URL = "https://workers.dev";
let isAdminLoggedIn = false;

let appConfig = JSON.parse(localStorage.getItem('app_global_config')) || {
    isAppRunning: true,
    announcement: "📢 أهلاً بكم في منظومة الاستعلام الموحد للمحافظات الـ 18",
    codes: [{ code: "IQ-2026", note: "كود عام", type: "lifetime", active: true, activatedAt: null }]
};

async function syncConfigFromServer() {
    try {
        const res = await fetch(`${WORKER_API_URL}/config?t=${Date.now()}`);
        const data = await res.json();
        if (data.success && data.config) {
            appConfig = data.config;
            localStorage.setItem('app_global_config', JSON.stringify(appConfig));
        }
    } catch (e) {}
    applyGlobalConfig();
    if (typeof renderCodesList === 'function') renderCodesList();
}

async function saveConfigToServer() {
    localStorage.setItem('app_global_config', JSON.stringify(appConfig));
    applyGlobalConfig();
    try {
        const res = await fetch(`${WORKER_API_URL}/config`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password: "1234", config: appConfig })
        });
        const data = await res.json();
        if (data.success) showToast("✅ تم الحفظ والمزامنة مع جميع التطبيقات");
        else showToast("⚠️ تم الحفظ محلياً فقط");
    } catch (e) {
        showToast("⚠️ تعذر الاتصال بالسيرفر، تم الحفظ محلياً");
    }
}

function applyGlobalConfig() {
    const suspendScreen = document.getElementById('appSuspendedScreen');
    const appScreen = document.getElementById('appScreen');
    const isAdminPage = !!document.getElementById('btnAdminEnter');

    if (!isAdminPage && appConfig.isAppRunning === false) {
        if (suspendScreen) suspendScreen.style.display = 'flex';
        if (appScreen) appScreen.style.display = 'none';
        return;
    } else if (suspendScreen) {
        suspendScreen.style.display = 'none';
    }

    const bar = document.getElementById('globalAnnouncementBar');
    if (bar) {
        bar.style.display = appConfig.announcement ? 'block' : 'none';
        bar.innerText = appConfig.announcement || '';
    }
}

function setGlobalAppPower(status) {
    appConfig.isAppRunning = status;
    saveConfigToServer();
}

function updateGlobalAnnouncement() {
    const val = document.getElementById('announcementInput').value.trim();
    appConfig.announcement = val;
    saveConfigToServer();
}

function generateNewCode() {
    const note = document.getElementById('newCodeNote').value.trim() || "مستخدم";
    const type = document.getElementById('newCodeDuration').value;
    const randomCode = "IQ-" + Math.floor(100000 + Math.random() * 900000);
    appConfig.codes = appConfig.codes || [];
    appConfig.codes.unshift({ code: randomCode, note, type, active: true, activatedAt: null });
    document.getElementById('newCodeNote').value = '';
    renderCodesList();
    saveConfigToServer();
}

function deleteCode(index) {
    appConfig.codes.splice(index, 1);
    renderCodesList();
    saveConfigToServer();
}

function renderCodesList() {
    const list = document.getElementById('codesList');
    if (!list) return;
    list.innerHTML = '';
    (appConfig.codes || []).forEach((c, idx) => {
        const div = document.createElement('div');
        div.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:8px;border:1px solid #cbd5e1;border-radius:8px;margin-bottom:6px;font-size:13px;";
        div.innerHTML = `<div><strong>${c.code}</strong> (${c.note}) - <small>${c.type}</small></div>
                         <div><button onclick="copyText('${c.code}')" style="margin-left:5px;">📋</button>
                         <button onclick="deleteCode(${idx})" style="color:red;">🗑️</button></div>`;
        list.appendChild(div);
    });
}
function cleanName(str) { return (str || '').replace(/\s+/g, ' ').trim(); }

function openAppDirectly() {
    const isAdminPage = !!document.getElementById('btnAdminEnter');
    if (isAdminPage) {
        syncConfigFromServer();
        return;
    }

    const login = document.getElementById('loginScreen');
    const app = document.getElementById('appScreen');
    if (login) login.style.display = 'none';
    if (app) app.style.display = 'block';
    renderGovChips();
    syncConfigFromServer();
    updateNetBadge();
}

function updateNetBadge() {
    const netText = document.getElementById('netText');
    if (!netText) return;
    if (typeof AndroidDB !== "undefined") {
        netText.innerText = "● أوفلاين (قاعدة محلية شاملة)";
        netText.style.color = "#fde047";
    } else {
        netText.innerText = navigator.onLine ? "● متصل" : "● غير متصل";
    }
}

function loginWithCode() {
    const input = document.getElementById('accessCodeInput').value.trim();
    const found = (appConfig.codes || []).find(c => c.code === input && c.active);
    if (found || input === "IQ-2026") {
        localStorage.setItem('user_activated', 'true');
        openAppDirectly();
    } else {
        showToast("❌ كود التفعيل غير صحيح أو موقوف");
    }
}

function logout() { showToast("تم تعطيل تسجيل الخروج مؤقتاً"); }
function showSection(s) {
    document.getElementById('searchSection').style.display = s === 'search' ? 'block' : 'none';
    document.getElementById('detailsView').style.display = 'none';
}

const govs = ["ALL", "بغداد", "البصرة", "نينوى", "أربيل", "النجف", "كربلاء", "السليمانية", "دهوك", "كركوك", "الأنبار", "ديالى", "بابل", "واسط", "صلاح الدين", "ذي قار", "القادسية", "ميسان", "المثنى"];

function renderGovChips() {
    const box = document.getElementById('govChipsContainer');
    if (!box) return;
    box.innerHTML = '';
    govs.forEach(g => {
        const chip = document.createElement('div');
        chip.className = 'gov-chip' + (g === 'ALL' ? ' active' : '');
        chip.innerText = g === 'ALL' ? 'الكل (18)' : g;
        chip.onclick = () => {
            document.querySelectorAll('.gov-chip').forEach(x => x.classList.remove('active'));
            chip.classList.add('active');
            document.getElementById('govSelect').value = g;
            if (document.getElementById('searchQuery').value.trim()) executeSearch();
        };
        box.appendChild(chip);
    });
}

async function executeSearch() {
    const gov = document.getElementById('govSelect').value;
    const q = document.getElementById('searchQuery').value.trim();
    const countEl = document.getElementById('resultsCount');
    const grid = document.getElementById('resultsGrid');

    if (!q) {
        countEl.innerText = "اكتب اسماً أو رقم بطاقة للبحث";
        grid.innerHTML = '';
        return;
    }

    countEl.innerText = "جاري البحث...";
    grid.innerHTML = '';

    try {
        let res = [];
        if (typeof AndroidDB !== "undefined") {
            const raw = AndroidDB.searchRecords(gov, q);
            res = JSON.parse(raw || "[]");
        } else {
            const response = await fetch(`${WORKER_API_URL}?gov=${encodeURIComponent(gov)}&q=${encodeURIComponent(q)}`);
            const result = await response.json();
            if (!result.success) { countEl.innerText = "خطأ في الاتصال"; return showToast("❌ " + result.error); }
            res = result.data || [];
        }

        countEl.innerText = "النتائج: " + res.length;

        res.forEach(p => {
            const name = cleanName(p.full_name);
            const card = document.createElement('div');
            card.className = 'result-card';
            card.innerHTML = `<strong>${name}</strong><div style="font-size:12px;color:#555;margin-top:4px;">${p.gov || ''} | تولد: <b>${p.birth_year || '-'}</b> | البطاقة: ${p.ration_no || ''}</div>`;
            const btn = document.createElement('button');
            btn.className = 'btn-details';
            btn.innerText = 'التفاصيل والعائلة ⬅';
            btn.onclick = () => openDetails(p);
            card.appendChild(btn);
            grid.appendChild(card);
        });
    } catch (err) {
        countEl.innerText = "تعذر البحث في القاعدة";
        showToast("❌ تأكد من وجود ملف القاعدة أو الإنترنت");
    }
}

async function openDetails(p) {
    document.getElementById('searchSection').style.display = 'none';
    document.getElementById('detailsView').style.display = 'block';
    
    const full = cleanName(p.full_name);
    document.getElementById('detFullName').innerText = full;
    document.getElementById('detSubInfo').innerText = `${p.gov || ''} | البطاقة: ${p.ration_no || ''}`;
    
    const fields = [
        ["الاسم الكامل", full],
        ["البطاقة التموينية", p.ration_no || '-'],
        ["مركز التموين", p.rc_no || '-'],
        ["المحافظة", p.gov || '-'],
        ["الموقع", p.location || '-'],
        ["العنوان", `م ${p.mahalla || '-'} / ز ${p.zuqaq || '-'} / د ${p.dar || '-'}`],
        ["المواليد", p.birth_year || '-'],
        ["اسم الأم", cleanName(p.mother_full) || '-'],
        ["العمل / الحالة", `${p.job || '-'} | ${p.status || '-'}`]
    ];

    const fGrid = document.getElementById('allFieldsGrid');
    fGrid.innerHTML = '';
    fields.forEach(([k, v]) => {
        const d = document.createElement('div');
        d.className = 'field-card';
        d.innerHTML = `<div><small style="color:gray;">${k}</small><br><strong>${v}</strong></div><button class="copy-btn" onclick="copyText('${v}')">📋</button>`;
        fGrid.appendChild(d);
    });

    const famHeader = document.getElementById('familyHeader');
    const famGrid = document.getElementById('familyGrid');
    famHeader.innerText = 'جاري جلب أفراد العائلة...';
    famGrid.innerHTML = '';

    try {
        const rNo = (p.ration_no || '').trim();
        const gName = (p.gov || '').trim();
        const rcNo = (p.rc_no || '').trim();
        let fam = [];

        if (typeof AndroidDB !== "undefined") {
            const rawFam = AndroidDB.getFamily(rNo, gName, rcNo);
            fam = JSON.parse(rawFam || "[]");
        } else {
            const response = await fetch(`${WORKER_API_URL}?ration=${encodeURIComponent(rNo)}&gov=${encodeURIComponent(gName)}&rc=${encodeURIComponent(rcNo)}`);
            const result = await response.json();
            fam = result.data || [];
        }

        famHeader.innerText = `أفراد العائلة (${fam.length})`;
        fam.forEach(m => {
            const mName = cleanName(m.full_name);
            const d = document.createElement('div');
            d.className = 'family-card';
            d.innerHTML = `<strong>${mName}</strong> <button class="copy-btn" onclick="copyText('${mName}')">📋</button><br><small>تولد: ${m.birth_year || '-'} | تسلسل: ${m.seq_no || '-'}</small>`;
            famGrid.appendChild(d);
        });
    } catch (err) {
        famHeader.innerText = 'تعذر تحميل أفراد العائلة';
    }
}

function backToSearch() { document.getElementById('detailsView').style.display = 'none'; document.getElementById('searchSection').style.display = 'block'; }
function copyText(t) { navigator.clipboard.writeText(t).then(() => showToast("✅ تم النسخ: " + t)); }
function showToast(m) { const t = document.getElementById('toast'); t.innerText = m; t.style.display = 'block'; setTimeout(() => t.style.display = 'none', 2000); }

openAppDirectly();
