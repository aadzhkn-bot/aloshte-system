const WORKER_API_URL = "https://" + "aloshte-api.aadzhkn.workers.dev";

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
}

let appConfig = JSON.parse(localStorage.getItem('app_global_config')) || {
    isAppRunning: true,
    announcement: "📢 أهلاً بكم في منظومة الاستعلام الموحد للمحافظات الـ 18",
    codes: [{ code: "IQ-2026", note: "كود عام", type: "lifetime", active: true, activatedAt: null }]
};

function applyGlobalConfig() {
    const bar = document.getElementById('globalAnnouncementBar');
    if (bar) {
        bar.style.display = appConfig.announcement ? 'block' : 'none';
        bar.innerText = appConfig.announcement || '';
    }
}

function cleanName(str) {
    return (str || '').replace(/\s+/g, ' ').trim();
}

function loginWithCode() {
    const code = document.getElementById('accessCodeInput').value.trim();
    const idx = appConfig.codes.findIndex(c => c.code === code);
    if (idx === -1) return showToast("❌ الكود غير صحيح");
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('appScreen').style.display = 'block';
    renderGovChips();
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
            if (document.getElementById('searchQuery').value.trim()) {
                executeSearch();
            }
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
        const response = await fetch(`${WORKER_API_URL}?gov=${encodeURIComponent(gov)}&q=${encodeURIComponent(q)}`);
        const result = await response.json();

        if (!result.success) {
            countEl.innerText = "خطأ في الاتصال";
            return showToast("❌ " + result.error);
        }

        const res = result.data || [];
        countEl.innerText = "النتائج: " + res.length;

        res.forEach(p => {
            const name = cleanName(p.full_name || `${p.first_name || ''} ${p.father_name || ''} ${p.grand_name || ''}`);
            const card = document.createElement('div');
            card.className = 'result-card';
            card.innerHTML = `<strong>${name}</strong><div style="font-size:12px;color:gray;">${p.gov || ''} | البطاقة: ${p.ration_no || ''}</div>`;
            
            const btn = document.createElement('button');
            btn.className = 'btn-details';
            btn.innerText = 'التفاصيل والعائلة ⬅';
            btn.onclick = () => openDetails(p);
            
            card.appendChild(btn);
            grid.appendChild(card);
        });
    } catch (err) {
        countEl.innerText = "تعذر الاتصال بالسيرفر";
        showToast("❌ تأكد من الإنترنت أو إعدادات الـ Worker");
    }
}

async function openDetails(p) {
    document.getElementById('searchSection').style.display = 'none';
    document.getElementById('detailsView').style.display = 'block';
    
    const full = cleanName(p.full_name || `${p.first_name || ''} ${p.father_name || ''} ${p.grand_name || ''}`);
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
        const response = await fetch(`${WORKER_API_URL}?ration=${encodeURIComponent(p.ration_no)}&gov=${encodeURIComponent(p.gov)}`);
        const result = await response.json();
        const fam = result.data || [];

        famHeader.innerText = `أفراد العائلة (${fam.length})`;
        fam.forEach(m => {
            const mName = cleanName(m.full_name || `${m.first_name || ''} ${m.father_name || ''} ${m.grand_name || ''}`);
            const d = document.createElement('div');
            d.className = 'family-card';
            d.innerHTML = `<strong>${mName}</strong> <button class="copy-btn" onclick="copyText('${mName}')">📋</button><br><small>تولد: ${m.birth_year || '-'} | تسلسل: ${m.seq_no || '-'}</small>`;
            famGrid.appendChild(d);
        });
    } catch (err) {
        famHeader.innerText = 'تعذر تحميل أفراد العائلة';
    }
}

function backToSearch() {
    document.getElementById('detailsView').style.display = 'none';
    document.getElementById('searchSection').style.display = 'block';
}

function copyText(t) {
    navigator.clipboard.writeText(t).then(() => showToast("✅ تم النسخ: " + t));
}

function showToast(m) {
    const t = document.getElementById('toast');
    t.innerText = m;
    t.style.display = 'block';
    setTimeout(() => t.style.display = 'none', 2000);
}

applyGlobalConfig();
