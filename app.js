const CLOUD_SYNC_URL = atob("aHR0cHM6Ly9hbG9zaHRlLXN5c3RlbS5hYWR6aGtuLndvcmtlcnMuZGV2");
const WORKER_API_URL = atob("aHR0cHM6Ly9hbG9zaHRlLWFwaS5hYWR6aGtuLndvcmtlcnMuZGV2");

let selectedGov = "ALL";
let searchCount = parseInt(localStorage.getItem('search_challenge_count') || '0');
let wasSuspended = false;

let appConfig = JSON.parse(localStorage.getItem('app_global_config')) || {
    isAppRunning: true,
    announcement: "\u062a\u0645 \u062a\u0635\u0645\u064a\u0645 \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0628\u0648\u0627\u0633\u0637\u0629 CODE 12",
    logoText: "C12",
    contactCaption: "@CODE12",
    contactLink: "https://t.me",
    appTitle: "\u0639\u0644\u0648\u0634\u064a",
    footerText: "CODE 12",
    codes: []
};

const govList = [
    "\u0645\u062b\u0646\u0649", "\u0646\u062c\u0641", "\u0646\u064a\u0646\u0648\u0649",
    "\u0645\u064a\u0633\u0627\u0646", "\u0627\u0631\u0628\u064a\u0644", "\u062f\u0647\u0648\u0643",
    "\u062f\u064a\u0627\u0644\u0649", "\u0643\u0631\u0643\u0648\u0643", "\u0633\u0644\u064a\u0645\u0627\u0646\u064a\u0629",
    "\u0643\u0631\u0628\u0644\u0627\u0621", "\u0635\u0644\u0627\u062d \u0627\u0644\u062f\u064a\u0646", "\u0642\u0627\u062f\u0633\u064a\u0629",
    "\u0628\u0627\u0628\u0644", "\u0628\u063a\u062f\u0627\u062f", "\u0648\u0627\u0633\u0637",
    "\u0628\u0644\u062f", "\u0628\u0635\u0631\u0629", "\u0630\u064a \u0642\u0627\u0631",
    "\u0627\u0644\u0627\u0646\u0628\u0627\u0631"
];

function getDeviceId() {
    let id = localStorage.getItem('app_unique_device_id');
    if (!id) {
        id = 'DEV-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        localStorage.setItem('app_unique_device_id', id);
    }
    return id;
}

function resolveCommercialPhoneName(rawModel) {
    if (!rawModel) return "Unknown Device";
    const m = rawModel.trim().toUpperCase();
    const db = {
        "RMO-NX1": "Honor X9a 5G", "ALI-NX1": "Honor X9b", "CTR-LX1": "Honor X8a", "TFY-LX1": "Honor X8",
        "VNE-LX1": "Honor X7", "REA-NX9": "Honor 90", "LRA-NX1": "Honor X7b", "CLK-NX1": "Honor X8b",
        "BVL-AN16": "Honor Magic 6 Pro", "PGT-N19": "Honor Magic 5 Pro",
        "SM-S928B": "Samsung Galaxy S24 Ultra", "SM-S926B": "Samsung Galaxy S24+", "SM-S921B": "Samsung Galaxy S24",
        "SM-S918B": "Samsung Galaxy S23 Ultra", "SM-S916B": "Samsung Galaxy S23+", "SM-S911B": "Samsung Galaxy S23",
        "SM-S908E": "Samsung Galaxy S22 Ultra", "SM-A556E": "Samsung Galaxy A55", "SM-A546E": "Samsung Galaxy A54",
        "SM-A536E": "Samsung Galaxy A53", "SM-A356E": "Samsung Galaxy A35", "SM-A346E": "Samsung Galaxy A34",
        "SM-A256E": "Samsung Galaxy A25", "SM-A245F": "Samsung Galaxy A24", "SM-A155F": "Samsung Galaxy A15",
        "SM-A145F": "Samsung Galaxy A14", "SM-A055F": "Samsung Galaxy A05", "SM-A057F": "Samsung Galaxy A05s",
        "23049PCD8G": "Xiaomi Poco F5", "2311DRK48G": "Xiaomi Poco X6 Pro", "23122PCD1G": "Xiaomi Poco X6",
        "22101316G": "Redmi Note 12 Pro", "23021RAAEG": "Redmi Note 12", "23129RAA4G": "Redmi Note 13",
        "2312DRA50G": "Redmi Note 13 Pro", "23090RA98G": "Redmi Note 13 Pro+", "23106RN0DA": "Redmi 13C",
        "CPH2591": "Oppo Reno 11F", "CPH2599": "Oppo Reno 11", "CPH2525": "Oppo Reno 10",
        "CPH2477": "Oppo A78", "CPH2557": "Oppo A58", "CPH2577": "Oppo A38",
        "RMX3840": "Realme 12 Pro+", "RMX3741": "Realme 11 Pro+", "RMX3771": "Realme 11 Pro", "RMX3830": "Realme C67"
    };
    if (db[m]) return db[m] + " (" + rawModel + ")";
    if (m.startsWith("SM-S9")) return "Samsung Galaxy S Series (" + rawModel + ")";
    if (m.startsWith("SM-A")) return "Samsung Galaxy A Series (" + rawModel + ")";
    if (m.startsWith("SM-M")) return "Samsung Galaxy M Series (" + rawModel + ")";
    if (m.startsWith("SM-")) return "Samsung Galaxy (" + rawModel + ")";
    if (m.includes("-NX") || m.includes("-LX")) return "Honor Smartphone (" + rawModel + ")";
    if (m.startsWith("CPH")) return "Oppo Smartphone (" + rawModel + ")";
    if (m.startsWith("RMX")) return "Realme Smartphone (" + rawModel + ")";
    if (/^\d{7,10}[A-Z]{1,2}$/.test(m)) return "Xiaomi / Redmi / Poco (" + rawModel + ")";
    if (m.startsWith("V2")) return "Vivo Smartphone (" + rawModel + ")";
    return rawModel;
}
async function getRealDeviceInfo() {
    const id = getDeviceId();
    let model = "";
    try {
        if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
            const hints = await navigator.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion']);
            if (hints.model && hints.model.trim() !== "" && hints.model.trim() !== "K") {
                model = hints.model.trim();
            }
        }
    } catch (e) {}

    if (!model || model === "K") {
        const ua = navigator.userAgent || "";
        const m = ua.match(/Android\s[\d.]+;\s*([^;)]+)/i);
        if (m && m[1] && m[1].trim() !== "K") {
            model = m[1].replace(/Build\/.*/i, '').trim();
        } else if (/iPhone/i.test(ua)) {
            model = "Apple iPhone";
        } else if (/iPad/i.test(ua)) {
            model = "Apple iPad";
        } else if (/Android/i.test(ua)) {
            const ver = ua.match(/Android\s([\d.]+)/i);
            model = "Android" + (ver ? " " + ver[1] : " Device");
        } else {
            model = "Windows / Mac PC";
        }
    }

    const fullPhoneName = resolveCommercialPhoneName(model);
    return { id: id, name: fullPhoneName + " [" + id + "]" };
}

function cleanName(str) { return (str || '').replace(/\s+/g, ' ').trim(); }

function exitApplication() {
    if (typeof AndroidDB !== "undefined" && typeof AndroidDB.exitApp === "function") AndroidDB.exitApp();
    else window.close();
}

function openSupportLink() { window.open(appConfig.contactLink || "https://t.me", '_blank'); }

function initApp() {
    if (document.getElementById('btnAdminEnter')) {
        syncConfigFromServer();
        setInterval(silentAdminSync, 5000);
        return;
    }
    updateChallengeBadge();
    renderGovButtons();
    checkActivationState();
    syncConfigFromServer();

    setInterval(fastStatusSync, 3000);
    setInterval(() => {
        const saved = JSON.parse(localStorage.getItem('user_activation_data') || 'null');
        if (saved && saved.code) reportDeviceToCloud(saved.code);
    }, 30000);

    const netText = document.getElementById('netText');
    if (netText) {
        netText.innerText = typeof AndroidDB !== "undefined" ? "\u25cf \u0623\u0648\u0641\u0644\u0627\u064a\u0646 (\u0634\u0627\u0645\u0644)" : "\u25cf \u0623\u0648\u0646\u0644\u0627\u064a\u0646";
    }
}
async function silentAdminSync() {
    try {
        const res = await fetch(CLOUD_SYNC_URL + "/config?t=" + Date.now(), { cache: "no-store" });
        if (res.ok) {
            const data = await res.json();
            if (data.config) {
                appConfig = { ...appConfig, ...data.config };
                if (typeof renderCodesList === 'function') renderCodesList();
            }
        }
    } catch (e) {}
}

async function fastStatusSync() {
    if (document.getElementById('btnAdminEnter')) return;
    try {
        const res = await fetch(CLOUD_SYNC_URL + "/config?t=" + Date.now(), { cache: "no-store" });
        if (res.ok) {
            const data = await res.json();
            if (data.config) {
                appConfig = { ...appConfig, ...data.config };
                localStorage.setItem('app_global_config', JSON.stringify(appConfig));
                applyGlobalConfig();
                checkActivationState();
            }
        }
    } catch (e) {}
}

function showSuspendedMessage(show) {
    const suspendScreen = document.getElementById('appSuspendedScreen');
    if (!suspendScreen) return;
    if (show) {
        wasSuspended = true;
        suspendScreen.innerHTML =
            "<div style='background:#1e293b;border:2px solid #ef4444;border-radius:22px;padding:24px 18px;max-width:360px;width:100%;'>" +
            "<h2 style='margin:0 0 10px;color:#f87171;font-size:20px;'>\u26d4 \u062a\u0645 \u0625\u064a\u0642\u0627\u0641 \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0645\u0646 \u0642\u0628\u0644 \u0627\u0644\u0645\u0637\u0648\u0631</h2>" +
            "<p style='margin:0 0 14px;color:#cbd5e1;font-size:13.5px;'>\u064a\u0631\u062c\u0649 \u0627\u0644\u062a\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0625\u062f\u0627\u0631\u0629 \u0644\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u062a\u0646\u0634\u064a\u0637</p>" +
            "<button onclick='openSupportLink()' style='width:100%;background:#16a34a;color:#fff;border:none;padding:10px;border-radius:50px;font-weight:800;font-size:14px;cursor:pointer;'>\ud83d\udcac \u062a\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0645\u0637\u0648\u0631</button>" +
            "</div>";
        suspendScreen.style.display = 'flex';
    } else {
        if (wasSuspended) {
            wasSuspended = false;
            showToast("\u2705 \u062a\u0645 \u062a\u0646\u0634\u064a\u0637 \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0645\u0646 \u0642\u0628\u0644 \u0627\u0644\u0645\u0637\u0648\u0631");
        }
        suspendScreen.style.display = 'none';
    }
}
function checkActivationState() {
    const lockScreen = document.getElementById('activationLockScreen');
    if (!lockScreen) return;
    if (appConfig.isAppRunning === false) {
        lockScreen.style.display = 'none';
        showSuspendedMessage(true);
        return;
    }
    const saved = JSON.parse(localStorage.getItem('user_activation_data') || 'null');
    if (!saved || !saved.code) {
        showSuspendedMessage(false);
        lockScreen.style.display = 'flex';
        return;
    }
    if (saved.expiresAt && Date.now() > saved.expiresAt) {
        localStorage.removeItem('user_activation_data');
        showSuspendedMessage(false);
        lockScreen.style.display = 'flex';
        return;
    }
    const myDev = getDeviceId();
    const found = (appConfig.codes || []).find(c => c.code === saved.code);
    if (appConfig.codes && appConfig.codes.length > 0) {
        if (!found || found.targetApp === 'voter') {
            localStorage.removeItem('user_activation_data');
            showSuspendedMessage(false);
            lockScreen.style.display = 'flex';
            return;
        }
        if (found.active === false) {
            lockScreen.style.display = 'none';
            showSuspendedMessage(true);
            return;
        }
        if (found.deviceId && found.deviceId !== myDev) {
            localStorage.removeItem('user_activation_data');
            showSuspendedMessage(false);
            lockScreen.style.display = 'flex';
            return;
        }
    }
    showSuspendedMessage(false);
    lockScreen.style.display = 'none';
}

async function reportDeviceToCloud(codeStr) {
    try {
        const dev = await getRealDeviceInfo();
        let clientIp = "";
        const ipApis = [
            atob("aHR0cHM6Ly9hcGkuaXBpZnkub3JnP2Zvcm1hdD1qc29u"),
            atob("aHR0cHM6Ly9hcGk2NC5pcGlmeS5vcmc/Zm9ybWF0PWpzb24=")
        ];
        for (const url of ipApis) {
            try {
                const ipRes = await fetch(url, { cache: "no-store" });
                if (ipRes.ok) {
                    const ipData = await ipRes.json();
                    if (ipData.ip) {
                        clientIp = ipData.ip;
                        break;
                    }
                }
            } catch (e) {}
        }

        await fetch(CLOUD_SYNC_URL + "/checkin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                code: codeStr,
                deviceId: dev.id,
                deviceName: dev.name,
                ip: clientIp
            })
        });
    } catch (e) {}
}
async function verifyActivationCode() {
    const input = document.getElementById('activationCodeInput').value.trim().toUpperCase();
    const errEl = document.getElementById('activationErrorMsg');
    if (!input) {
        errEl.innerText = "\u0623\u062f\u062e\u0644 \u0643\u0648\u062f \u0627\u0644\u062a\u0641\u0639\u064a\u0644 \u0623\u0648\u0644\u0627\u064b";
        return;
    }
    errEl.innerText = "\u062c\u0627\u0631\u064a \u0627\u0644\u062a\u062d\u0642\u0642...";
    try {
        const res = await fetch(CLOUD_SYNC_URL + "/config?t=" + Date.now(), { cache: "no-store" });
        if (res.ok) {
            const data = await res.json();
            if (data.config) {
                appConfig = { ...appConfig, ...data.config };
                localStorage.setItem('app_global_config', JSON.stringify(appConfig));
            }
        }
    } catch (e) {}

    const matched = (appConfig.codes || []).find(c => c.code.toUpperCase() === input);
    if (!matched) {
        errEl.innerText = "\u0643\u0648\u062f \u0627\u0644\u062a\u0641\u0639\u064a\u0644 \u063a\u064a\u0631 \u0635\u062d\u064a\u062d";
        return;
    }
    if (matched.targetApp === 'voter') {
        errEl.innerText = "⛔ هذا الكود مخصص لتطبيق الناخب فقط ولا يعمل هنا";
        return;
    }
    const myDev = getDeviceId();
    if (matched.deviceId && matched.deviceId !== myDev) {
        errEl.innerText = "\u0627\u0644\u0643\u0648\u062f \u0645\u0633\u062a\u062e\u062f\u0645 \u0639\u0644\u0649 \u062c\u0647\u0627\u0632 \u0622\u062e\u0631";
        return;
    }

    let durationMs = null;
    if (matched.type === 'daily') durationMs = 86400000;
    else if (matched.type === 'monthly') durationMs = 2592000000;
    else if (matched.type === 'yearly') durationMs = 31536000000;

    localStorage.setItem('user_activation_data', JSON.stringify({
        code: matched.code,
        expiresAt: durationMs ? (Date.now() + durationMs) : null
    }));

    reportDeviceToCloud(matched.code);
    errEl.innerText = "";
    document.getElementById('activationLockScreen').style.display = 'none';
    if (matched.active === false) showSuspendedMessage(true);
    else showToast("\u062a\u0645 \u062a\u0641\u0639\u064a\u0644 \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0628\u0646\u062c\u0627\u062d");
}
async function syncConfigFromServer() {
    try {
        const res = await fetch(CLOUD_SYNC_URL + "/config?t=" + Date.now(), { cache: "no-store" });
        if (res.ok) {
            const data = await res.json();
            if (data.config) {
                appConfig = { ...appConfig, ...data.config };
                localStorage.setItem('app_global_config', JSON.stringify(appConfig));
            }
            if (document.getElementById('btnAdminEnter') && typeof loadAdminFields === 'function') {
                loadAdminFields();
                showToast("\u2705 \u062a\u0645 \u062a\u062d\u062f\u064a\u062b \u0627\u0644\u062d\u0627\u0644\u0629");
            }
        }
    } catch (e) {}

    if (!document.getElementById('btnAdminEnter')) {
        const saved = JSON.parse(localStorage.getItem('user_activation_data') || 'null');
        if (saved && saved.code) reportDeviceToCloud(saved.code);
    }

    applyGlobalConfig();
    checkActivationState();
    if (typeof renderCodesList === 'function') renderCodesList();
}

async function saveConfigToServer() {
    localStorage.setItem('app_global_config', JSON.stringify(appConfig));
    applyGlobalConfig();
    try {
        const latestRes = await fetch(CLOUD_SYNC_URL + "/config?t=" + Date.now(), { cache: "no-store" });
        if (latestRes.ok) {
            const latestData = await latestRes.json();
            if (latestData.config && latestData.config.codes) {
                appConfig.codes.forEach(localCode => {
                    const remoteCode = latestData.config.codes.find(rc => rc.code === localCode.code);
                    if (remoteCode && !localCode._resetting) {
                        if (!localCode.deviceId && remoteCode.deviceId) localCode.deviceId = remoteCode.deviceId;
                        if (remoteCode.deviceName) localCode.deviceName = remoteCode.deviceName;
                        if (remoteCode.ip) localCode.ip = remoteCode.ip;
                        if (remoteCode.lastSeen && (!localCode.lastSeen || remoteCode.lastSeen > localCode.lastSeen)) {
                            localCode.lastSeen = remoteCode.lastSeen;
                        }
                    }
                    delete localCode._resetting;
                });
            }
        }
        const res = await fetch(CLOUD_SYNC_URL + "/config", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ config: appConfig })
        });
        if (res.ok) {
            renderCodesList();
            showToast("\u062a\u0645 \u0627\u0644\u062d\u0641\u0638 \u0641\u064a \u0627\u0644\u0633\u062d\u0627\u0628\u0629 \u0628\u0646\u062c\u0627\u062d");
        } else {
            const errObj = await res.json().catch(() => ({}));
            alert("\u062e\u0637\u0623 \u0627\u0644\u0633\u064a\u0631\u0641\u0631: " + (errObj.error || res.status));
            showToast("\u062a\u0639\u0630\u0631 \u0627\u0644\u062d\u0641\u0638");
        }
    } catch (e) {
        showToast("\u062a\u0639\u0630\u0631 \u0627\u0644\u0627\u062a\u0635\u0627\u0644");
    }
}
function updateSingleField(key, inputId) {
    appConfig[key] = document.getElementById(inputId).value.trim();
    saveConfigToServer();
}

function applyGlobalConfig() {
    const isAdminPage = !!document.getElementById('btnAdminEnter');
    if (!isAdminPage && appConfig.isAppRunning === false) {
        showSuspendedMessage(true);
        return;
    }
    const bar = document.getElementById('globalAnnouncementBar');
    const marqueeText = document.getElementById('marqueeTextContent');
    if (bar && marqueeText) {
        bar.style.display = 'block';
        marqueeText.innerText = appConfig.announcement || "\u062a\u0645 \u062a\u0635\u0645\u064a\u0645 \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0628\u0648\u0627\u0633\u0637\u0629 CODE 12";
    }
    const captionEl = document.getElementById('lockContactCaption');
    if (captionEl) captionEl.innerText = appConfig.contactCaption || "@CODE12";

    const logoText = appConfig.logoText || "C12";
    ['appLogoBadge', 'resultsLogoBadge', 'detailsLogoBadge', 'lockLogoBadge', 'marqueeLogoBadge'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerText = logoText;
    });
    const titleEl = document.getElementById('appMainTitle');
    const footerEl = document.getElementById('footerBrandText');
    if (titleEl && appConfig.appTitle) titleEl.innerText = appConfig.appTitle;
    if (footerEl && appConfig.footerText) footerEl.innerText = appConfig.footerText;
}

function setGlobalAppPower(status) {
    appConfig.isAppRunning = status;
    saveConfigToServer();
}

function generateNewCode() {
    const note = document.getElementById('newCodeNote').value.trim() || "User";
    const type = document.getElementById('newCodeDuration').value;
    const customVal = (document.getElementById('customCodeInput')?.value || '').trim().toUpperCase();
    const tApp = (typeof SELECTED_CODE_TARGET !== 'undefined') ? SELECTED_CODE_TARGET : 'old';
    const prefix = (tApp === 'voter') ? "VT-" : "IQ-";
    const finalCode = customVal || (prefix + Math.floor(100000 + Math.random() * 900000));
    appConfig.codes = appConfig.codes || [];
    appConfig.codes.unshift({ code: finalCode, note: note, type: type, targetApp: tApp, active: true, deviceId: null, deviceName: null, ip: null, lastSeen: null });
    document.getElementById('newCodeNote').value = '';
    if (document.getElementById('customCodeInput')) document.getElementById('customCodeInput').value = '';
    renderCodesList();
    saveConfigToServer();
}

function toggleCodeActive(index) {
    appConfig.codes[index].active = (appConfig.codes[index].active === false) ? true : false;
    renderCodesList();
    saveConfigToServer();
}

function resetCodeDevice(index) {
    appConfig.codes[index].deviceId = null;
    appConfig.codes[index].deviceName = null;
    appConfig.codes[index].ip = null;
    appConfig.codes[index].lastSeen = null;
    appConfig.codes[index].active = true;
    appConfig.codes[index]._resetting = true;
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
    const now = Date.now();
    (appConfig.codes || []).forEach((c, idx) => {
        const isActive = c.active !== false;
        const isOnline = c.lastSeen && (now - c.lastSeen) < 300000;
        const isVoter = c.targetApp === 'voter';
        const appBadge = isVoter
            ? "<span style='background:#7c3aed;color:#fff;padding:2px 8px;border-radius:10px;font-size:10.5px;font-weight:800;'>🗳️ الناخب</span>"
            : "<span style='background:#0284c7;color:#fff;padding:2px 8px;border-radius:10px;font-size:10.5px;font-weight:800;'>📱 النظام القديم</span>";

        let statusBadge = "<span style='color:#64748b;font-size:11px;font-weight:800;'>\u23f3 \u0644\u0645 \u064a\u064f\u0641\u0639\u0651\u0644</span>";
        if (isOnline) statusBadge = "<span style='color:#16a34a;font-size:11px;font-weight:800;'>\ud83d\udfe2 \u0645\u062a\u0635\u0644 \u0627\u0644\u0622\u0646</span>";
        else if (c.deviceId || c.lastSeen) statusBadge = "<span style='color:#2563eb;font-size:11px;font-weight:800;'>\u26aa \u0645\u0641\u0639\u0651\u0644 (\u063a\u064a\u0631 \u0645\u062a\u0635\u0644)</span>";

        const devLabel = c.deviceName || c.deviceId || "\u0645\u0641\u062a\u0648\u062d \u0644\u0623\u0648\u0644 \u062c\u0647\u0627\u0632";
        const ipLabel = c.ip ? (" | IP: " + c.ip) : "";
        const div = document.createElement('div');
        div.className = 'code-item';
        div.style.borderColor = isActive ? (isVoter ? '#c4b5fd' : '#cbd5e1') : '#fca5a5';
        div.innerHTML =
            "<div class='code-top'>" +
            "<div><strong style='font-size:14px;'>" + c.code + "</strong> " + appBadge + " <span style='font-size:12px;color:#475569;'>(" + c.note + " - " + c.type + ")</span></div>" +
            "<div>" + statusBadge + "</div></div>" +
            "<div style='font-size:11.5px;color:#334155;margin-bottom:3px;'>\ud83d\udcf1 \u0627\u0644\u062c\u0647\u0627\u0632: <b>" + devLabel + ipLabel + "</b></div>" +
            "<div style='font-size:11px;color:#64748b;'>\u0627\u0644\u062d\u0627\u0644\u0629: <b style='color:" + (isActive ? "#16a34a" : "#dc2626") + ";'>" + (isActive ? "\u064a\u0639\u0645\u0644" : "\u0645\u0648\u0642\u0648\u0641") + "</b></div>" +
            "<div class='code-actions'>" +
            "<button class='act-btn' style='background:#0284c7;' onclick=\"copyMember('" + c.code + "')\">\ud83d\udccb \u0646\u0633\u062e</button>" +
            "<button class='act-btn' style='background:" + (isActive ? "#f59e0b" : "#16a34a") + ";' onclick='toggleCodeActive(" + idx + ")'>" + (isActive ? "\u26d4 \u0625\u064a\u0642\u0627\u0641" : "\u2705 \u062a\u0634\u063a\u064a\u0644") + "</button>" +
            "<button class='act-btn' style='background:#7c3aed;' onclick='resetCodeDevice(" + idx + ")'>\ud83d\udd04 \u062a\u0646\u0634\u064a\u0637</button>" +
            "<button class='act-btn' style='background:#dc2626;' onclick='deleteCode(" + idx + ")'>\ud83d\uddd1\ufe0f \u062d\u0630\u0641</button></div>";
        list.appendChild(div);
    });
}

function formatFullAddress(p) {
    const m = cleanName(p.mahalla) || '-';
    const z = cleanName(p.zuqaq) || '-';
    const d = cleanName(p.dar) || '-';
    return "\u0645\u062d\u0644\u0629 " + m + " / \u0632\u0642\u0627\u0642 " + z + " / \u062f\u0627\u0631 " + d;
}

function updateChallengeBadge() {
    const b = document.getElementById('searchCounterBadge');
    if (b) b.innerText = "\u0639\u0645\u0644\u064a\u0627\u062a \u0627\u0644\u0628\u062d\u062b: " + searchCount;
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
        document.getElementById('activeGovLabel').innerText = "\u0628\u062d\u062b \u0639\u0627\u0645 \u0641\u064a \u0643\u0627\u0641\u0629 \u0627\u0644\u0645\u062d\u0627\u0641\u0638\u0627\u062a";
        document.getElementById('clearGovBtn').style.display = 'none';
    } else {
        if (btnEl) btnEl.classList.add('active');
        document.getElementById('activeGovLabel').innerText = "\u0627\u0644\u0645\u062d\u0627\u0641\u0638\u0629: " + gov;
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
        showToast("\u0627\u0643\u062a\u0628 \u0627\u0644\u0627\u0633\u0645 \u0623\u0648 \u0631\u0642\u0645 \u0627\u0644\u0628\u0637\u0627\u0642\u0629");
        return;
    }

    let q = nameVal || (rationVal && centerVal ? rationVal + " " + centerVal : (rationVal || centerVal));
    searchCount++;
    localStorage.setItem('search_challenge_count', searchCount);
    updateChallengeBadge();

    document.getElementById('homeView').style.display = 'none';
    document.getElementById('detailsView').style.display = 'none';
    document.getElementById('resultsView').style.display = 'flex';
    countEl.innerText = "\u062c\u0627\u0631\u064a \u0627\u0644\u0628\u062d\u062b...";
    grid.innerHTML = '';

    setTimeout(async () => {
        try {
            let res = [];
            if (typeof AndroidDB !== "undefined") {
                res = JSON.parse(AndroidDB.searchRecords(selectedGov, q) || "[]");
            } else {
                const normAr = (s) => (s || '').replace(/[\u0622\u0623\u0625]/g, '\u0627').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064a').replace(/\s+/g, ' ').trim();
                const words = normAr(q).split(' ').filter(Boolean);
                const queriesToTry = [q];

                if (nameVal && words.length >= 2) {
                    const withHamza = q.replace(/(^|\s)\u0627/g, '$1\u0623').replace(/\u0647(\s|$)/g, '\u0629$1');
                    queriesToTry.push(withHamza);
                    queriesToTry.push(words[0] + " " + words[words.length - 1]);
                    if (words.length >= 3) {
                        queriesToTry.push(words[1] + " " + words[2]);
                        queriesToTry.push(words[words.length - 1]);
                    }
                }

                for (const tryQ of [...new Set(queriesToTry)]) {
                    const apiUrl = WORKER_API_URL + "/?gov=" + encodeURIComponent(selectedGov) + "&q=" + encodeURIComponent(tryQ);
                    const response = await fetch(apiUrl);
                    const result = await response.json();
                    let list = result.data || result.results || [];
                    if (nameVal && words.length > 0 && list.length > 0) {
                        list = list.filter(r => {
                            const fn = normAr(r.full_name);
                            return words.every(w => fn.includes(w));
                        });
                    }
                    if (list.length > 0) {
                        res = list;
                        break;
                    }
                }
            }

            if (nameVal && rationVal) res = res.filter(r => (r.ration_no || '').startsWith(rationVal));
            if (nameVal && centerVal) res = res.filter(r => (r.rc_no || '') === centerVal);

            countEl.innerText = "(" + res.length + ") \u0646\u062a\u064a\u062c\u0629";
            if (res.length === 0) {
                grid.innerHTML = "<div style='text-align:center;padding:30px;color:#64748b;font-weight:800;'>\u0644\u0627 \u062a\u0648\u062c\u062f \u0646\u062a\u0627\u0626\u062c</div>";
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
                card.innerHTML =
                    "<div class='res-top'><span class='res-name'>" + name + "</span><span class='res-gov'>" + (p.gov || '-') + "</span></div>" +
                    "<div class='res-meta'>" +
                    "<div><span>\u0627\u0644\u0645\u0648\u0627\u0644\u064a\u062f:</span> <strong>" + (p.birth_year || '-') + "</strong></div>" +
                    "<div><span>\u0627\u0644\u0623\u0645:</span> <strong>" + mother + "</strong></div>" +
                    "<div><span>\u0627\u0644\u0639\u0627\u0626\u0644\u0629:</span> <strong>" + (p.ration_no || '-') + "</strong></div>" +
                    "<div><span>\u0627\u0644\u0645\u0631\u0643\u0632:</span> <strong>" + (p.rc_no || '-') + "</strong></div>" +
                    "<div class='full-row'><span>\u0645\u0631\u0643\u0632 \u0627\u0644\u062a\u0645\u0648\u064a\u0646:</span> <strong>" + centerName + "</strong></div>" +
                    "<div><span>\u0627\u0644\u0623\u0641\u0631\u0627\u062f:</span> <strong>" + famCount + "</strong></div>" +
                    "<div class='full-row'><span>\u0627\u0644\u0639\u0646\u0648\u0627\u0646:</span> <strong>" + formatFullAddress(p) + "</strong></div>" +
                    "</div>";
                const btn = document.createElement('button');
                btn.className = 'btn-details';
                btn.innerText = "\u0639\u0631\u0636 \u0627\u0644\u062a\u0641\u0627\u0635\u064a\u0644 (" + famCount + ")";
                btn.onclick = () => openDetails(p, famMembers);
                card.appendChild(btn);
                grid.appendChild(card);
            });
        } catch (err) {
            countEl.innerText = "\u062a\u0639\u0630\u0631 \u0627\u0644\u0628\u062d\u062b";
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
            const response = await fetch(WORKER_API_URL + "?ration=" + encodeURIComponent(p.ration_no || '') + "&gov=" + encodeURIComponent(p.gov || '') + "&rc=" + encodeURIComponent(p.rc_no || ''));
            const result = await response.json();
            fam = result.data || [];
        }
    }
    const centerName = cleanName(p.location) || '-';
    const fullAddr = formatFullAddress(p);
    document.getElementById('familySummaryCard').innerHTML =
        "<div class='res-top'><span class='res-name'>" + cleanName(p.full_name) + "</span><span class='res-gov'>" + (p.gov || '-') + "</span></div>" +
        "<div class='res-meta' style='margin-bottom:0;'>" +
        "<div><span>\u0627\u0644\u0639\u0627\u0626\u0644\u0629:</span> <strong>" + (p.ration_no || '-') + "</strong></div>" +
        "<div><span>\u0627\u0644\u0645\u0631\u0643\u0632:</span> <strong>" + (p.rc_no || '-') + "</strong></div>" +
        "<div class='full-row'><span>\u0645\u0631\u0643\u0632 \u0627\u0644\u062a\u0645\u0648\u064a\u0646:</span> <strong>" + centerName + "</strong></div>" +
        "<div><span>\u0627\u0644\u0623\u0641\u0631\u0627\u062f:</span> <strong>" + fam.length + "</strong></div>" +
        "<div class='full-row'><span>\u0627\u0644\u0639\u0646\u0648\u0627\u0646:</span> <strong>" + fullAddr + "</strong></div></div>";
    const famGrid = document.getElementById('familyGrid');
    famGrid.innerHTML = '';
    fam.forEach((m, idx) => {
        const mName = cleanName(m.full_name);
        const mMother = cleanName(m.mother_full) || '-';
        const shareText = "\u0627\u0644\u0627\u0633\u0645: " + mName + " | \u0627\u0644\u0623\u0645: " + mMother + " | \u0627\u0644\u0645\u0648\u0627\u0644\u064a\u062f: " + (m.birth_year || '-') + " | \u0627\u0644\u0645\u062d\u0627\u0641\u0638\u0629: " + (m.gov || p.gov || '-') + " | \u0627\u0644\u0628\u0637\u0627\u0642\u0629: " + (m.ration_no || p.ration_no || '-') + " | \u0627\u0644\u0639\u0646\u0648\u0627\u0646: " + fullAddr;
        const card = document.createElement('div');
        card.className = 'member-card';
        card.innerHTML =
            "<div style='display:flex;justify-content:space-between;align-items:center;'>" +
            "<strong style='font-size:16.5px;color:#0f172a;'>" + (idx + 1) + ". " + mName + "</strong>" +
            "<span style='background:#eff6ff;color:#1a66ff;padding:3px 11px;border-radius:50px;font-size:13px;font-weight:800;'>" + (m.birth_year || '-') + "</span></div>" +
            "<div style='font-size:14.5px;color:#1e293b;margin-top:6px;'>\u0627\u0644\u0623\u0645: <strong>" + mMother + "</strong></div>" +
            "<div style='font-size:13px;color:#64748b;margin-top:4px;'>" + (m.job || '-') + " | " + (m.status || '-') + " | " + (m.seq_no || '-') + "</div>";

        const actions = document.createElement('div');
        actions.className = 'member-actions';
        const btnC = document.createElement('button');
        btnC.className = 'btn-copy';
        btnC.innerText = "\u0646\u0633\u062e";
        btnC.onclick = () => copyMember(shareText);
        const btnS = document.createElement('button');
        btnS.className = 'btn-share';
        btnS.innerText = "\u0645\u0634\u0627\u0631\u0643\u0629";
        btnS.onclick = () => shareMember(shareText);
        actions.appendChild(btnC);
        actions.appendChild(btnS);
        card.appendChild(actions);
        famGrid.appendChild(card);
    });
}

function copyMember(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast("\u062a\u0645 \u0627\u0644\u0646\u0633\u062e")).catch(() => fallbackCopy(text));
    } else {
        fallbackCopy(text);
    }
}

function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast("\u062a\u0645 \u0627\u0644\u0646\u0633\u062e");
}

function shareMember(text) { if (navigator.share) navigator.share({ title: 'Data', text: text }).catch(() => {}); else copyMember(text); }
function showToast(m) { const t = document.getElementById('toast'); if (!t) return; t.innerText = m; t.style.display = 'block'; clearTimeout(window._tt); window._tt = setTimeout(() => t.style.display = 'none', 2000); }
initApp();
