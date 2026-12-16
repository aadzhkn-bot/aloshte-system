const WORKER_API_URL = atob("aHR0cHM6Ly9hbG9zaHRlLWFwaS5hYWR6aGtuLndvcmtlcnMuZGV2");
const GH_CONFIG_API = atob("aHR0cHM6Ly9hcGkuZ2l0aHViLmNvbS9yZXBvcy9hYWR6aGtuLWJvdC9hbG9zaHRlLXN5c3RlbS9jb250ZW50cy9jb25maWcuanNvbg==");
const GH_CONFIG_RAW = atob("aHR0cHM6Ly9yYXcuZ2l0aHVidXNlcmNvbnRlbnQuY29tL2FhZHpoa24tYm90L2Fsb3NodGUtc3lzdGVtL21haW4vY29uZmlnLmpzb24=");

let selectedGov = "ALL";
let searchCount = parseInt(localStorage.getItem('search_challenge_count') || '0');

let appConfig = JSON.parse(localStorage.getItem('app_global_config')) || {
    isAppRunning: true,
    announcement: "تم تصميم التطبيق بواسطة CODE 12",
    logoText: "C12",
    contactCaption: "@CODE12",
    contactLink: "https://t.me",
    appTitle: "علوشي",
    footerText: "CODE 12",
    footerLink: "",
    codes: []
};

const govList = [
    "مثنى", "نجف", "نينوى",
    "ميسان", "اربيل", "دهوك",
    "ديالى", "كركوك", "سليمانية",
    "كربلاء", "صلاح الدين", "قادسية",
    "بابل", "بغداد", "واسط",
    "بلد", "بصرة", "ذي قار",
    "الانبار"
];

function cleanName(str) { return (str || '').replace(/\s+/g, ' ').trim(); }

function exitApplication() {
    if (typeof AndroidDB !== "undefined" && typeof AndroidDB.exitApp === "function") {
        AndroidDB.exitApp();
    } else {
        window.close();
    }
}

function openSupportLink() {
    const link = appConfig.contactLink || "https://t.me";
    window.open(link, '_blank');
}

function initApp() {
    const isAdminPage = !!document.getElementById('btnAdminEnter');
    if (isAdminPage) {
        syncConfigFromServer();
        return;
    }
    updateChallengeBadge();
    renderGovButtons();
    checkActivationState();
    syncConfigFromServer();
    const netText = document.getElementById('netText');
    if (netText) {
        netText.innerText = typeof AndroidDB !== "undefined" ? "● أوفلاين (شامل)" : "● أونلاين";
    }
}

function checkActivationState() {
    const lockScreen = document.getElementById('activationLockScreen');
    if (!lockScreen) return;
    const saved = JSON.parse(localStorage.getItem('user_activation_data') || 'null');
    if (!saved || !saved.code) {
        lockScreen.style.display = 'flex';
        return;
    }
    if (saved.expiresAt && Date.now() > saved.expiresAt) {
        localStorage.removeItem('user_activation_data');
        lockScreen.style.display = 'flex';
        return;
    }
    const found = (appConfig.codes || []).find(c => c.code === saved.code && c.active !== false);
    if (appConfig.codes && appConfig.codes.length > 0 && !found) {
        localStorage.removeItem('user_activation_data');
        lockScreen.style.display = 'flex';
        return;
    }
    lockScreen.style.display = 'none';
}

async function verifyActivationCode() {
    const input = document.getElementById('activationCodeInput').value.trim().toUpperCase();
    const errEl = document.getElementById('activationErrorMsg');
    if (!input) {
        errEl.innerText = "⚠️ أدخل كود التفعيل أولاً";
        return;
    }
    errEl.innerText = "⏳ جاري التحقق من الكود...";
    try {
        const res = await fetch(`${GH_CONFIG_RAW}?t=${Date.now()}`);
        if (res.ok) {
            const data = await res.json();
            appConfig = { ...appConfig, ...data };
            localStorage.setItem('app_global_config', JSON.stringify(appConfig));
        }
    } catch (e) {}

    const matched = (appConfig.codes || []).find(c => c.code.toUpperCase() === input && c.active !== false);
    if (!matched) {
        errEl.innerText = "❌ كود التفعيل غير صحيح أو موقوف";
        return;
    }

    let durationMs = null;
    if (matched.type === 'daily') durationMs = 24 * 60 * 60 * 1000;
    else if (matched.type === 'monthly') durationMs = 30 * 24 * 60 * 60 * 1000;
    else if (matched.type === 'yearly') durationMs = 365 * 24 * 60 * 60 * 1000;

    localStorage.setItem('user_activation_data', JSON.stringify({
        code: matched.code,
        expiresAt: durationMs ? (Date.now() + durationMs) : null
    }));

    errEl.innerText = "";
    document.getElementById('activationLockScreen').style.display = 'none';
    showToast("✅ تم تفعيل التطبيق بنجاح");
}async function syncConfigFromServer() {
    try {
        const res = await fetch(`${GH_CONFIG_RAW}?t=${Date.now()}`);
        if (res.ok) {
            const data = await res.json();
            appConfig = { ...appConfig, ...data };
            localStorage.setItem('app_global_config', JSON.stringify(appConfig));
        }
    } catch (e) {}
    applyGlobalConfig();
    checkActivationState();
    if (typeof renderCodesList === 'function') renderCodesList();
}

async function saveConfigToServer() {
    localStorage.setItem('app_global_config', JSON.stringify(appConfig));
    applyGlobalConfig();
    const token = localStorage.getItem('gh_admin_token');
    if (!token) {
        showToast("⚠️ الصق مفتاح GitHub Token بالأعلى أولاً");
        return;
    }
    try {
        const getRes = await fetch(`${GH_CONFIG_API}?t=${Date.now()}`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        let sha = undefined;
        if (getRes.ok) {
            const fileData = await getRes.json();
            sha = fileData.sha;
        }
        const jsonStr = JSON.stringify(appConfig, null, 2);
        const encoded = btoa(unescape(encodeURIComponent(jsonStr)));

        const putRes = await fetch(GH_CONFIG_API, {
            method: "PUT",
            headers: {
                "Authorization": `Bearer ${token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                message: "Update config via admin panel",
                content: encoded,
                sha: sha
            })
        });
        if (putRes.ok) {
            showToast("✅ تم الحفظ في السحابة بنجاح تام");
        } else {
            const errData = await putRes.json().catch(() => ({}));
            showToast("❌ خطأ GitHub: " + (errData.message || putRes.status));
        }
    } catch (e) {
        showToast("⚠️ تعذر الاتصال بالإنترنت");
    }
}

function saveBrandAndSettings() {
    appConfig.logoText = document.getElementById('logoInput').value.trim() || "C12";
    appConfig.announcement = document.getElementById('announcementInput').value.trim();
    appConfig.contactCaption = document.getElementById('contactCaptionInput').value.trim();
    appConfig.contactLink = document.getElementById('contactLinkInput').value.trim();
    saveConfigToServer();
}

function applyGlobalConfig() {
    const isAdminPage = !!document.getElementById('btnAdminEnter');
    const suspendScreen = document.getElementById('appSuspendedScreen');

    if (!isAdminPage && appConfig.isAppRunning === false) {
        if (suspendScreen) suspendScreen.style.display = 'flex';
        return;
    } else if (suspendScreen) {
        suspendScreen.style.display = 'none';
    }

    const bar = document.getElementById('globalAnnouncementBar');
    const marqueeText = document.getElementById('marqueeTextContent');
    if (bar && marqueeText) {
        bar.style.display = 'block';
        marqueeText.innerText = appConfig.announcement || "تم تصميم التطبيق بواسطة CODE 12";
    }

    const captionEl = document.getElementById('lockContactCaption');
    if (captionEl) {
        captionEl.innerText = appConfig.contactCaption || "@CODE12";
    }

    const logoText = appConfig.logoText || "C12";
    ['appLogoBadge', 'resultsLogoBadge', 'detailsLogoBadge', 'lockLogoBadge', 'marqueeLogoBadge'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = logoText;
    });

    const titleEl = document.getElementById('appMainTitle');
    const footerEl = document.getElementById('footerBrandText');
    if (titleEl && appConfig.appTitle) titleEl.innerText = appConfig.appTitle;
    if (footerEl && appConfig.footerText) {
        footerEl.innerText = appConfig.footerText;
    }
}

function setGlobalAppPower(status) {
    appConfig.isAppRunning = status;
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
                         <div><button onclick="copyMember('${c.code}')" style="margin-left:5px;">📋</button>
                         <button onclick="deleteCode(${idx})" style="color:red;">🗑️</button></div>`;
        list.appendChild(div);
    });
}

function updateChallengeBadge() {
    const b = document.getElementById('searchCounterBadge');
    if (b) b.innerText = `عمليات البحث: ${searchCount}`;
}

function renderGovButtons() {
    const box = document.getElementById('govChipsContainer');
    if (!box) return;
    box.innerHTML = '';
    govList.forEach((g, idx) => {
        const btn = document.createElement('div');
        btn.className = 'gov-chip' + (idx === govList.length - 1 ? ' full-span' : '');
        btn.innerText = g;
        btn.onclick = () => selectGov(g, btn);
        box.appendChild(btn);
    });
}

function selectGov(gov, btnEl) {
    selectedGov = gov;
    document.querySelectorAll('.gov-chip').forEach(b => b.classList.remove('active'));
    if (gov === 'ALL') {
        document.getElementById('activeGovLabel').innerText = '🌍 بحث عام في كافة المحافظات (أي فرد)';
        document.getElementById('clearGovBtn').style.display = 'none';
    } else {
        if (btnEl) btnEl.classList.add('active');
        document.getElementById('activeGovLabel').innerText = `📍 المحافظة المختارة: ${gov}`;
        document.getElementById('clearGovBtn').style.display = 'inline';
    }
}

function resetNewSearch() {
    document.getElementById('searchNameInput').value = '';
    document.getElementById('searchRationInput').value = '';
    document.getElementById('searchCenterInput').value = '';
    document.getElementById('resultsGrid').innerHTML = '';
    document.getElementById('familyGrid').innerHTML = '';
    document.getElementById('resultsView').style.display = 'none';
    document.getElementById('detailsView').style.display = 'none';
    document.getElementById('homeView').style.display = 'flex';
    selectGov('ALL');
}

function backToResults() {
    document.getElementById('detailsView').style.display = 'none';
    document.getElementById('resultsView').style.display = 'flex';
}

async function executeSearch() {
    const nameVal = document.getElementById('searchNameInput').value.trim();
    const rationVal = document.getElementById('searchRationInput').value.trim();
    const centerVal = document.getElementById('searchCenterInput').value.trim();
    const countEl = document.getElementById('resultsCount');
    const grid = document.getElementById('resultsGrid');

    if (!nameVal && !rationVal && !centerVal) {
        showToast("⚠️ اكتب الاسم أو رقم البطاقة أو مركز التموين");
        return;
    }

    let q = "";
    if (nameVal) q = nameVal;
    else if (rationVal && centerVal) q = `${rationVal} ${centerVal}`;
    else if (rationVal) q = rationVal;
    else q = centerVal;

    searchCount++;
    localStorage.setItem('search_challenge_count', searchCount);
    updateChallengeBadge();

    document.getElementById('homeView').style.display = 'none';
    document.getElementById('detailsView').style.display = 'none';
    document.getElementById('resultsView').style.display = 'flex';

    countEl.innerText = "⏳ جاري البحث...";
    grid.innerHTML = '';

    setTimeout(async () => {
        try {
            let res = [];
            if (typeof AndroidDB !== "undefined") {
                res = JSON.parse(AndroidDB.searchRecords(selectedGov, q) || "[]");
            } else {
                const response = await fetch(`${WORKER_API_URL}?gov=${encodeURIComponent(selectedGov)}&q=${encodeURIComponent(q)}`);
                const result = await response.json();
                res = result.data || [];
            }

            if (nameVal && rationVal) res = res.filter(r => (r.ration_no || '').startsWith(rationVal));
            if (nameVal && centerVal) res = res.filter(r => (r.rc_no || '') === centerVal);

            countEl.innerText = `(${res.length}) نتيجة`;

            if (res.length === 0) {
                grid.innerHTML = `<div style="text-align:center; padding:30px; color:#64748b; font-weight:800; font-size:15px;">لا توجد نتائج مطابقة، اضغط (بحث جديد)</div>`;
                return;
            }

            res.forEach(p => {
                const name = cleanName(p.full_name);
                const mother = cleanName(p.mother_full) || '-';
                const centerName = cleanName(p.location) || '-';
                let famMembers = [];
                if (typeof AndroidDB !== "undefined") {
                    famMembers = JSON.parse(AndroidDB.getFamily(p.ration_no || '', p.gov || '', p.rc_no || '') || "[]");
                }
                const famCount = famMembers.length > 0 ? famMembers.length : '-';

                const card = document.createElement('div');
                card.className = 'result-card';
                card.innerHTML = `
                    <div class="res-top">
                        <span class="res-name">${name}</span>
                        <span class="res-gov">${p.gov || '-'}</span>
                    </div>
                    <div class="res-meta">
                        <div><span>المواليد:</span> <strong>${p.birth_year || '-'}</strong></div>
                        <div><span>اسم الأم:</span> <strong>${mother}</strong></div>
                        <div><span>رقم العائلة:</span> <strong>${p.ration_no || '-'}</strong></div>
                        <div><span>رقم المركز:</span> <strong>${p.rc_no || '-'}</strong></div>
                        <div class="full-row"><span>اسم مركز التموين:</span> <strong>${centerName}</strong></div>
                        <div><span>عدد الأفراد:</span> <strong>${famCount}</strong></div>
                        <div><span>المحلة/الزقاق/الدار:</span> <strong>${p.mahalla || '-'}/${p.zuqaq || '-'}/${p.dar || '-'}</strong></div>
                    </div>
                `;
                const btn = document.createElement('button');
                btn.className = 'btn-details';
                btn.innerText = `📋 عرض التفاصيل وبطاقات العائلة (${famCount})`;
                btn.onclick = () => openDetails(p, famMembers);
                card.appendChild(btn);
                grid.appendChild(card);
            });
        } catch (err) {
            countEl.innerText = "⚠️ تعذر البحث، تأكد من قاعدة البيانات";
        }
    }, 50);
}

async function openDetails(p, cachedFam = []) {
    document.getElementById('resultsView').style.display = 'none';
    document.getElementById('detailsView').style.display = 'flex';

    let fam = cachedFam;
    if (!fam || fam.length === 0) {
        if (typeof AndroidDB !== "undefined") {
            fam = JSON.parse(AndroidDB.getFamily(p.ration_no || '', p.gov || '', p.rc_no || '') || "[]");
        } else {
            const response = await fetch(`${WORKER_API_URL}?ration=${encodeURIComponent(p.ration_no || '')}&gov=${encodeURIComponent(p.gov || '')}&rc=${encodeURIComponent(p.rc_no || '')}`);
            const result = await response.json();
            fam = result.data || [];
        }
    }

    const centerName = cleanName(p.location) || '-';
    document.getElementById('familySummaryCard').innerHTML = `
        <div class="res-top">
            <span class="res-name">عائلة: ${cleanName(p.full_name)}</span>
            <span class="res-gov">${p.gov || '-'}</span>
        </div>
        <div class="res-meta" style="margin-bottom:0;">
            <div><span>رقم العائلة:</span> <strong>${p.ration_no || '-'}</strong></div>
            <div><span>رقم المركز:</span> <strong>${p.rc_no || '-'}</strong></div>
            <div class="full-row"><span>اسم مركز التموين:</span> <strong>${centerName}</strong></div>
            <div><span>عدد الأفراد:</span> <strong>${fam.length}</strong></div>
            <div><span>العنوان:</span> <strong>م ${p.mahalla || '-'} / ز ${p.zuqaq || '-'} / د ${p.dar || '-'}</strong></div>
        </div>
    `;

    const famGrid = document.getElementById('familyGrid');
    famGrid.innerHTML = '';

    fam.forEach((m, idx) => {
        const mName = cleanName(m.full_name);
        const mMother = cleanName(m.mother_full) || '-';
        const shareText = `الاسم: ${mName}\nاسم الأم: ${mMother}\nالمواليد: ${m.birth_year || '-'}\nالمحافظة: ${m.gov || '-'}\nرقم العائلة: ${m.ration_no || '-'}\nمركز التموين: ${m.rc_no || '-'} (${centerName})\nالعنوان: محلة ${m.mahalla || '-'} / زقاق ${m.zuqaq || '-'} / دار ${m.dar || '-'}`;

        const card = document.createElement('div');
        card.className = 'member-card';
        card.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong style="font-size:16.5px; color:#0f172a;">${idx + 1}. ${mName}</strong>
                <span style="background:#eff6ff; color:#1a66ff; padding:3px 11px; border-radius:50px; font-size:13px; font-weight:800;">تولد: ${m.birth_year || '-'}</span>
            </div>
            <div style="font-size:14.5px; color:#1e293b; margin-top:6px;">
                👩 اسم الأم: <strong>${mMother}</strong>
            </div>
            <div style="font-size:13px; color:#64748b; margin-top:4px;">
                العمل: <b>${m.job || '-'}</b> | الحالة: <b>${m.status || '-'}</b> | التسلسل: <b>${m.seq_no || '-'}</b>
            </div>
            <div class="member-actions">
                <button class="btn-copy" onclick="copyMember(\`${shareText}\`)">📋 نسخ البطاقة</button>
                <button class="btn-share" onclick="shareMember(\`${shareText}\`)">📤 مشاركة</button>
            </div>
        `;
        famGrid.appendChild(card);
    });
}

function copyMember(text) {
    navigator.clipboard.writeText(text).then(() => showToast("✅ تم نسخ بطاقة الفرد"));
}

function shareMember(text) {
    if (navigator.share) {
        navigator.share({ title: 'بيانات الفرد', text: text }).catch(() => {});
    } else {
        copyMember(text);
        showToast("✅ تم النسخ للمشاركة");
    }
}

function showToast(m) {
    const t = document.getElementById('toast');
    t.innerText = m;
    t.style.display = 'block';
    setTimeout(() => t.style.display = 'none', 2000);
}

initApp();
