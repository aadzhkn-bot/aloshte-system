export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    try {
      if (!env.DB) {
        return new Response(JSON.stringify({ success: false, error: "No DB binding" }), {
          status: 500,
          headers: { ...cors, "Content-Type": "application/json" }
        });
      }

      if (url.pathname === "/config") {
        if (request.method === "GET") {
          const row = await env.DB.prepare("SELECT val FROM app_settings WHERE id = 1").first().catch(() => null);
          return new Response(JSON.stringify({ success: true, config: row ? JSON.parse(row.val) : null }), {
            headers: { ...cors, "Content-Type": "application/json" }
          });
        }
        if (request.method === "POST") {
          const body = await request.json();
          await env.DB.prepare("CREATE TABLE IF NOT EXISTS app_settings (id INTEGER PRIMARY KEY, val TEXT)").run().catch(() => null);
          await env.DB.prepare("INSERT OR REPLACE INTO app_settings (id, val) VALUES (1, ?)").bind(JSON.stringify(body.config)).run();
          return new Response(JSON.stringify({ success: true }), {
            headers: { ...cors, "Content-Type": "application/json" }
          });
        }
      }

      if (url.pathname === "/checkin" && request.method === "POST") {
        const body = await request.json();
        const realIp = request.headers.get("CF-Connecting-IP") || body.ip || "";
        await env.DB.prepare("CREATE TABLE IF NOT EXISTS app_settings (id INTEGER PRIMARY KEY, val TEXT)").run().catch(() => null);
        const row = await env.DB.prepare("SELECT val FROM app_settings WHERE id = 1").first().catch(() => null);
        let cfg = row ? JSON.parse(row.val) : { isAppRunning: true, codes: [] };
        cfg.codes = cfg.codes || [];
        let found = cfg.codes.find(c => c.code === body.code);
        if (!found && body.code) {
          found = { code: body.code, note: "مفعل مسبقاً", type: "lifetime", active: true };
          cfg.codes.unshift(found);
        }
        if (found) {
          if (!found.deviceId) found.deviceId = body.deviceId;
          found.deviceName = body.deviceName + (realIp ? " | IP: " + realIp : "");
          found.lastSeen = Date.now();
          await env.DB.prepare("INSERT OR REPLACE INTO app_settings (id, val) VALUES (1, ?)").bind(JSON.stringify(cfg)).run();
        }
        return new Response(JSON.stringify({ success: true }), {
          headers: { ...cors, "Content-Type": "application/json" }
        });
      }

      const tblRow = await env.DB.prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN ('app_settings', '_cf_KV', 'sqlite_sequence', 'd1_migrations') LIMIT 1"
      ).first().catch(() => null);

      if (tblRow && tblRow.name) {
        const tbl = tblRow.name;
        const ration = (url.searchParams.get("ration") || "").trim();
        const q = (url.searchParams.get("q") || "").trim();
        const gov = (url.searchParams.get("gov") || "ALL").trim();
        const rc = (url.searchParams.get("rc") || "").trim();

        if (ration) {
          let sql = `SELECT * FROM "${tbl}" WHERE ration_no = ?`;
          const params = [ration];
          if (gov && gov !== "ALL") { sql += " AND gov = ?"; params.push(gov); }
          if (rc) { sql += " AND rc_no = ?"; params.push(rc); }
          sql += " LIMIT 50";
          const { results } = await env.DB.prepare(sql).bind(...params).all().catch(() => ({ results: [] }));
          return new Response(JSON.stringify({ success: true, data: results || [] }), {
            headers: { ...cors, "Content-Type": "application/json" }
          });
        }

        if (q) {
          const conditions = [];
          const params = [];
          if (gov && gov !== "ALL") {
            conditions.push("gov = ?");
            params.push(gov);
          }
          if (/^\d+$/.test(q)) {
            conditions.push("(ration_no LIKE ? OR rc_no = ?)");
            params.push(q + "%", q);
          } else if (/^\d+\s+\d+$/.test(q)) {
            const parts = q.split(/\s+/);
            conditions.push("(ration_no LIKE ? AND rc_no = ?)");
            params.push(parts[0] + "%", parts[1]);
          } else {
            q.split(/\s+/).forEach(w => {
              conditions.push("full_name LIKE ?");
              params.push("%" + w + "%");
            });
          }
          const whereClause = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
          const sql = `SELECT * FROM "${tbl}" ${whereClause} LIMIT 50`;
          const { results } = await env.DB.prepare(sql).bind(...params).all().catch(() => ({ results: [] }));
          return new Response(JSON.stringify({ success: true, data: results || [] }), {
            headers: { ...cors, "Content-Type": "application/json" }
          });
        }
      }

      return new Response(JSON.stringify({ success: true, data: [] }), {
        headers: { ...cors, "Content-Type": "application/json" }
      });

    } catch (err) {
      return new Response(JSON.stringify({ success: false, error: err.message }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" }
      });
    }
  }
};
