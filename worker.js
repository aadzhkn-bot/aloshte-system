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
        if (row) {
          const cfg = JSON.parse(row.val);
          let changed = false;
          (cfg.codes || []).forEach(c => {
            if (c.code === body.code) {
              if (!c.deviceId) c.deviceId = body.deviceId;
              c.deviceName = body.deviceName;
              c.lastSeen = Date.now();
              changed = true;
            }
          });
          if (changed) {
            await env.DB.prepare("INSERT OR REPLACE INTO app_settings (id, val) VALUES (1, ?)").bind(JSON.stringify(cfg)).run();
          }
        }
        return new Response(JSON.stringify({ success: true }), {
          headers: { ...cors, "Content-Type": "application/json" }
        });
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...cors, "Content-Type": "application/json" }
    });
  }
};
