export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    if (env.DB) {
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS app_settings (id INTEGER PRIMARY KEY, val TEXT)").run();

      if (url.pathname === "/config") {
        if (request.method === "GET") {
          const row = await env.DB.prepare("SELECT val FROM app_settings WHERE id = 1").first().catch(() => null);
          return new Response(JSON.stringify({ success: true, config: row ? JSON.parse(row.val) : null }), {
            headers: { ...cors, "Content-Type": "application/json" }
          });
        }
        if (request.method === "POST") {
          const body = await request.json();
          await env.DB.prepare("INSERT OR REPLACE INTO app_settings (id, val) VALUES (1, ?)").bind(JSON.stringify(body.config)).run();
          return new Response(JSON.stringify({ success: true }), {
            headers: { ...cors, "Content-Type": "application/json" }
          });
        }
      }

      if (url.pathname === "/checkin" && request.method === "POST") {
        const body = await request.json();
        const row = await env.DB.prepare("SELECT val FROM app_settings WHERE id = 1").first().catch(() => null);
        let cfg = row ? JSON.parse(row.val) : { isAppRunning: true, codes: [] };
        cfg.codes = cfg.codes || [];
        let found = cfg.codes.find(c => c.code === body.code);
        if (!found && body.code) {
          found = { code: body.code, note: "مفعل", type: "lifetime", active: true };
          cfg.codes.unshift(found);
        }
        if (found) {
          if (!found.deviceId) found.deviceId = body.deviceId;
          found.deviceName = body.deviceName;
          found.lastSeen = Date.now();
          await env.DB.prepare("INSERT OR REPLACE INTO app_settings (id, val) VALUES (1, ?)").bind(JSON.stringify(cfg)).run();
        }
        return new Response(JSON.stringify({ success: true }), {
          headers: { ...cors, "Content-Type": "application/json" }
        });
      }
    }

    // تخزين احتياطي فوري في كاش Cloudflare العالمي إذا لم تُربط D1 بعد
    const cache = caches.default;
    const cacheKey = new Request("https://aloshte-cloud-store.internal");

    if (url.pathname === "/config") {
      if (request.method === "GET") {
        const cached = await cache.match(cacheKey);
        const val = cached ? await cached.json() : null;
        return new Response(JSON.stringify({ success: true, config: val }), {
          headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" }
        });
      }
      if (request.method === "POST") {
        const body = await request.json();
        await cache.put(cacheKey, new Response(JSON.stringify(body.config), {
          headers: { "Content-Type": "application/json", "Cache-Control": "max-age=31536000" }
        }));
        return new Response(JSON.stringify({ success: true }), {
          headers: { ...cors, "Content-Type": "application/json" }
        });
      }
    }

    if (url.pathname === "/checkin" && request.method === "POST") {
      const body = await request.json();
      const cached = await cache.match(cacheKey);
      let cfg = cached ? await cached.json() : { isAppRunning: true, codes: [] };
      cfg.codes = cfg.codes || [];
      let found = cfg.codes.find(c => c.code === body.code);
      if (!found && body.code) {
        found = { code: body.code, note: "مفعل", type: "lifetime", active: true };
        cfg.codes.unshift(found);
      }
      if (found) {
        if (!found.deviceId) found.deviceId = body.deviceId;
        found.deviceName = body.deviceName;
        found.lastSeen = Date.now();
        await cache.put(cacheKey, new Response(JSON.stringify(cfg), {
          headers: { "Content-Type": "application/json", "Cache-Control": "max-age=31536000" }
        }));
      }
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...cors, "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...cors, "Content-Type": "application/json" }
    });
  }
};
