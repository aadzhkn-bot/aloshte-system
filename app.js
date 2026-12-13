const FIREBASE_DB_URL = "";

// توليد أيقونة 512x512 حقيقية برمجياً لكي يقبلها Chrome للتثبيت المباشر
(function createDynamicManifest() {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 80px sans-serif'; ctx.textAlign = 'center';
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
window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
});

async function triggerAppInstall() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
    } else {
        alert("لتثبيت التطبيق كبرنامج:\nاضغط على النقاط الثلاث (⋮) في أعلى المتصفح ثم اختر (تثبيت التطبيق / Install app)");
    }
}
