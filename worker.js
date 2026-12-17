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
      if (url.pathname === "/config") {
        if (request.method === "GET") {
          let cfg = null;
          if (env.KV) {
            cfg = await env.KV.get("app_config", { type: "json" }).catch(() => null);
          }
          return new Response(JSON.stringify({ success: true, config: cfg }), {
            headers: { ...cors, "Content-Type": "application/json" }
          });
        }

        if (request.method === "POST") {
          const body = await request.json();
          if (env.KV) {
            await env.KV.put("app_config", JSON.stringify(body.config));
          } else {
            throw new Error("KV غير مربوط");
          }
          return new Response(JSON.stringify({ success: true }), {
            headers: { ...cors, "Content-Type": "application/json" }
          });
        }
      }

      if (url.pathname === "/checkin" && request.method === "POST") {
        const body = await request.json();
        const realIp = request.headers.get("CF-Connecting-IP") || body.ip || "";
        let cfg = env.KV ? await env.KV.get("app_config", { type: "json" }).catch(() => null) : null;
        if (!cfg) cfg = { isAppRunning: true, codes: [] };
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
          if (env.KV) await env.KV.put("app_config", JSON.stringify(cfg));
        }
        return new Response(JSON.stringify({ success: true }), {
          headers: { ...cors, "Content-Type": "application/json" }
        });
      }

      if (env.DB) {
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
            if (gov && gov !== "ALL") { conditions.push("gov = ?"); params.push(gov); }
            if (/^\d+$/.test(q)) {
              conditions.push("(ration_no LIKE ? OR rc_no = ?)");
              params.push(q + "%", q);
            } else if (/^\d+\s+\d+$/.test(q)) {
              const parts = q.split(/\s+/);
              conditions.push("(ration_no LIKE ? AND rc_no = ?)");
              params.push(parts[0] + "%", parts[1]);
            } else {
              q.split(/\s+/).forEach(w => { conditions.push("full_name LIKE ?"); params.push("%" + w + "%"); });
            }
            const whereClause = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
            const sql = `SELECT * FROM "${tbl}" ${whereClause} LIMIT 50`;
            const { results } = await env.DB.prepare(sql).bind(...params).all().catch(() => ({ results: [] }));
            return new Response(JSON.stringify({ success: true, data: results || [] }), {
              headers: { ...cors, "Content-Type": "application/json" }
            });
          }
        }
      }

      return new Response(JSON.stringify({ success: true, data: [] }), {
        headers: { ...cors, "Content-Type": "application/json" }
      });

    } catch (err) {
      return new Response(JSON.stringify({ success: false, error: err.message }), {
        status: 500, headers: { ...cors, "Content-Type": "application/json" }
      });
    }
  }
};
