"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // demo/shims.js
  var require_shims = __commonJS({
    "demo/shims.js"(exports, module) {
      "use strict";
      var norm = (v) => v === void 0 ? null : typeof v === "boolean" ? v ? 1 : 0 : v;
      var Statement = class {
        constructor(db, sql) {
          this.db = db;
          this.sql = sql;
        }
        all(...params) {
          const st = this.db.d.prepare(this.sql);
          try {
            st.bind(params.map(norm));
            const rows = [];
            while (st.step()) rows.push(st.getAsObject());
            return rows;
          } finally {
            st.free();
          }
        }
        get(...params) {
          return this.all(...params)[0];
        }
        run(...params) {
          this.db.d.run(this.sql, params.map(norm));
          const changes = this.db.d.getRowsModified();
          const r = this.db.d.exec("SELECT last_insert_rowid()");
          return { changes, lastInsertRowid: r.length ? r[0].values[0][0] : 0 };
        }
      };
      var Database = class {
        constructor() {
          const SQL = globalThis.__KF_SQL;
          this.d = globalThis.__KF_DB_BYTES ? new SQL.Database(globalThis.__KF_DB_BYTES) : new SQL.Database();
          this.d.exec("PRAGMA foreign_keys = ON");
        }
        prepare(sql) {
          return new Statement(this, sql);
        }
        exec(sql) {
          this.d.exec(sql);
          return this;
        }
        pragma() {
          return [];
        }
        transaction(fn) {
          return (...args) => {
            this.d.exec("BEGIN");
            try {
              const r = fn(...args);
              this.d.exec("COMMIT");
              return r;
            } catch (e) {
              try {
                this.d.exec("ROLLBACK");
              } catch {
              }
              throw e;
            }
          };
        }
        export() {
          const b = this.d.export();
          this.d.exec("PRAGMA foreign_keys = ON");
          return b;
        }
      };
      function compile(path) {
        const keys = [];
        const re = new RegExp("^" + path.replace(/[.*+?^${}()|[\]\\]/g, (c) => c === ":" ? c : "\\" + c).replace(/:(\w+)/g, (_, k) => {
          keys.push(k);
          return "([^/]+)";
        }) + "/?$");
        return { re, keys };
      }
      function express() {
        const stack = [];
        const add = (method) => (path, ...fns) => {
          stack.push({ method, path, ...compile(path), fns });
        };
        const app = {
          disable() {
          },
          set() {
          },
          listen() {
          },
          use(a, ...fns) {
            if (typeof a === "function") stack.push({ prefix: "", fns: [a, ...fns] });
            else stack.push({ prefix: a, fns });
          },
          get: add("GET"),
          post: add("POST"),
          put: add("PUT"),
          patch: add("PATCH"),
          delete: add("DELETE"),
          handle(req, res) {
            let i = 0;
            const matches = (L) => {
              if (L.prefix != null) return L.prefix === "" || req.path === L.prefix || req.path.startsWith(L.prefix + "/");
              if (L.method !== req.method) return false;
              const m = L.re.exec(req.path);
              if (!m) return false;
              req.params = {};
              L.keys.forEach((k, j) => {
                req.params[k] = decodeURIComponent(m[j + 1]);
              });
              return true;
            };
            const next = (err) => {
              if (res.finished) return;
              while (i < stack.length) {
                const L = stack[i++];
                if (!matches(L)) continue;
                let j = 0;
                const step = (e) => {
                  if (res.finished) return;
                  if (e) return next(e);
                  if (j >= L.fns.length) return next(err);
                  const fn = L.fns[j++];
                  try {
                    if (err) {
                      if (fn.length === 4) fn(err, req, res, next);
                      else step();
                    } else if (fn.length === 4) step();
                    else fn(req, res, step);
                  } catch (ex) {
                    next(ex);
                  }
                };
                return step();
              }
              if (err) {
                console.error(err);
                res.status(500).json({ error: "L\u1ED7i trong b\u1EA3n tr\xECnh di\u1EC5n." });
              } else res.status(404).json({ error: "Kh\xF4ng c\xF3 ch\u1EE9c n\u0103ng n\xE0y." });
            };
            next();
          }
        };
        return app;
      }
      express.json = () => (req, res, next) => next();
      express.static = () => (req, res, next) => next();
      function makeRes() {
        return {
          statusCode: 200,
          headers: {},
          body: void 0,
          finished: false,
          status(c) {
            this.statusCode = c;
            return this;
          },
          json(o) {
            this.body = o;
            this.finished = true;
            return this;
          },
          send(s) {
            this.body = s;
            this.finished = true;
            return this;
          },
          set(k, v) {
            if (typeof k === "object") Object.assign(this.headers, k);
            else this.headers[k.toLowerCase()] = v;
            return this;
          },
          cookie() {
            return this;
          },
          clearCookie() {
            return this;
          },
          type() {
            return this;
          },
          attachment() {
            return this;
          }
        };
      }
      var auth = {
        hashPassword: (pw) => "demo$" + pw,
        verifyPassword: (pw, stored) => stored === "demo$" + pw,
        issueToken: (uid) => `demo.${uid}.${Date.now()}`,
        verify: (t) => t && t.startsWith("demo.") ? { uid: Number(t.split(".")[1]), exp: Infinity } : null,
        readCookie: () => null,
        TTL_MS: 12 * 3600 * 1e3
      };
      var nodeCrypto = {
        randomBytes(n) {
          const a = new Uint8Array(n);
          globalThis.crypto.getRandomValues(a);
          return { toString(enc) {
            if (enc === "hex") return [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
            return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
          } };
        }
      };
      module.exports = { Database, express, makeRes, auth, nodeCrypto, path: { join: (...a) => a.join("/") } };
    }
  });

  // demo/alias-sqlite.js
  var require_alias_sqlite = __commonJS({
    "demo/alias-sqlite.js"(exports, module) {
      module.exports = require_shims().Database;
    }
  });

  // src/supplier-items.js
  var require_supplier_items = __commonJS({
    "src/supplier-items.js"(exports, module) {
      "use strict";
      var norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      function schema(db) {
        db.exec(`CREATE TABLE IF NOT EXISTS supplier_items (id INTEGER PRIMARY KEY, supplier_id INTEGER NOT NULL REFERENCES customers(id), material_id INTEGER NOT NULL REFERENCES materials(id),
      supplier_item_code TEXT, supplier_item_name TEXT, supplier_brand TEXT, is_main INTEGER NOT NULL DEFAULT 0, note TEXT, active INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER, created_at TEXT, updated_at TEXT, UNIQUE (supplier_id, material_id));
    CREATE UNIQUE INDEX IF NOT EXISTS ux_supplier_item_code ON supplier_items(supplier_id, supplier_item_code) WHERE supplier_item_code IS NOT NULL;
    CREATE TABLE IF NOT EXISTS supplier_item_review (id INTEGER PRIMARY KEY, supplier_id INTEGER NOT NULL REFERENCES customers(id), raw_text TEXT NOT NULL, source_text TEXT,
      suggested_material_id INTEGER, status TEXT NOT NULL DEFAULT 'cho_ra_soat' CHECK (status IN ('cho_ra_soat','da_lien_ket','bo_qua')),
      linked_item_id INTEGER, resolved_by INTEGER, resolved_at TEXT, note TEXT, created_at TEXT, UNIQUE (supplier_id, raw_text));`);
      }
      function splitText(text) {
        const parts = String(text || "").split(/[,;\n/]+|\s+và\s+/i).map((s) => s.trim()).filter(Boolean);
        const out = [];
        let base = "";
        for (const p of parts) {
          if (/^(số|size|cỡ|loại|#|\d)/i.test(p) && base) out.push(`${base} ${p}`.replace(/\s+/g, " "));
          else {
            out.push(p);
            base = p.replace(/\s+(số|size|cỡ|loại|#)?\s*[\d.,]+\s*\S*$/i, "").trim() || p;
          }
        }
        return [...new Set(out)];
      }
      function suggest(db, raw) {
        const n = norm(raw), nums = n.match(/\d+/g) || [];
        let best = null, score = 0;
        for (const m of db.prepare("SELECT id, code, name FROM materials WHERE active = 1").all()) {
          const mn = norm(m.name + " " + m.code), words = n.split(" ").filter((w) => w.length > 1 && !/^\d+$/.test(w));
          const hit = words.filter((w) => mn.includes(w)).length;
          if (!hit) continue;
          let s = hit * 2;
          if (nums.length) s += nums.every((x) => (mn.match(/\d+/g) || []).map(Number).includes(Number(x))) ? 3 : -3;
          if (s > score) {
            score = s;
            best = m;
          }
        }
        return score >= 3 ? best : null;
      }
      function buildReview(db) {
        const at = (/* @__PURE__ */ new Date()).toISOString();
        for (const c of db.prepare(`SELECT id, supply_products FROM customers WHERE kind = 'ncc' AND supply_products IS NOT NULL AND TRIM(supply_products) != ''`).all())
          for (const raw of splitText(c.supply_products)) {
            const sg = suggest(db, raw), lk = sg && activeLink(db, c.id, sg.id);
            db.prepare(`INSERT OR IGNORE INTO supplier_item_review (supplier_id, raw_text, source_text, suggested_material_id, status, linked_item_id, resolved_at, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(c.id, raw, c.supply_products, sg ? sg.id : null, lk ? "da_lien_ket" : "cho_ra_soat", lk ? lk.id : null, lk ? at : null, lk ? "T\u1EF1 kh\u1EDBp v\u1EDBi m\u1EB7t h\xE0ng \u0111\xE3 li\xEAn k\u1EBFt" : null, at);
          }
      }
      var activeLink = (db, supplierId, materialId) => db.prepare("SELECT * FROM supplier_items WHERE supplier_id = ? AND material_id = ? AND active = 1").get(supplierId, materialId);
      module.exports = { schema, splitText, suggest, buildReview, activeLink, norm };
    }
  });

  // src/permissions.js
  var require_permissions = __commonJS({
    "src/permissions.js"(exports, module) {
      "use strict";
      var ACTIONS = ["view", "create", "edit_draft", "submit", "check", "sign", "accept", "approve", "lock", "export", "manage_catalog", "manage_users", "stock", "account", "purchase", "sell"];
      var ROLE_DEFS = {
        quan_tri: { label: "Qu\u1EA3n tr\u1ECB h\u1EC7 th\u1ED1ng", actions: ["view", "manage_catalog", "manage_users"], sensitive: false },
        giam_doc: { label: "Gi\xE1m \u0111\u1ED1c", actions: ["view", "approve", "export", "check", "create", "edit_draft", "submit", "accept", "manage_catalog", "account", "purchase"], sensitive: true },
        pho_giam_doc: { label: "Ph\xF3 gi\xE1m \u0111\u1ED1c", actions: ["view", "check", "export"], sensitive: true },
        quan_ly_xuong: { label: "Qu\u1EA3n l\xFD x\u01B0\u1EDFng", actions: ["view", "create", "edit_draft", "submit", "check", "accept", "export"], sensitive: false },
        ke_toan: { label: "K\u1EBF to\xE1n", actions: ["view", "check", "lock", "export", "account"], sensitive: true },
        mua_hang: { label: "Mua h\xE0ng", actions: ["view", "purchase", "export"], sensitive: true },
        kho: { label: "Th\u1EE7 kho", actions: ["view", "create", "edit_draft", "submit", "check", "sign", "stock"], sensitive: false },
        qc: { label: "Nh\xE2n vi\xEAn QC", actions: ["view", "create", "sign", "accept"], sensitive: false },
        kinh_doanh: { label: "Kinh doanh", actions: ["view", "export", "sell"], sensitive: true },
        ky_thuat: { label: "K\u1EF9 thu\u1EADt", actions: ["view", "create", "edit_draft", "submit", "check"], sensitive: false },
        truong_phong: { label: "Tr\u01B0\u1EDFng b\u1ED9 ph\u1EADn", actions: ["view", "create", "edit_draft", "submit", "check", "approve", "export"], sensitive: false },
        nhan_vien: { label: "Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t", actions: ["view", "create", "sign"], sensitive: false, ownOnly: true }
      };
      var SENSITIVE_FIELDS = ["est_value", "cost_price", "value", "unit_price", "amount", "profit", "purchase_price", "debt", "salary", "contract_value", "formula"];
      function today() {
        return (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      }
      function isActive(r, day = today()) {
        return (!r.valid_from || r.valid_from <= day) && (!r.valid_to || r.valid_to >= day);
      }
      function activeRoles(db, userId) {
        return db.prepare("SELECT * FROM user_roles WHERE user_id = ?").all(userId).filter((r) => isActive(r) && ROLE_DEFS[r.role]);
      }
      function buildContext(db, user, requestedRole) {
        const roles = activeRoles(db, user.id);
        if (!roles.length) return null;
        const current = roles.find((r) => r.role === requestedRole) || roles[0];
        const def = ROLE_DEFS[current.role];
        return {
          user,
          roles,
          role: current.role,
          roleLabel: def.label,
          assignment: current,
          actions: new Set(def.actions),
          sensitive: !!def.sensitive,
          ownOnly: !!def.ownOnly,
          workshopId: current.workshop_id,
          // null = toàn bộ phạm vi được cấp
          teamId: current.team_id || null,
          // giới hạn theo nhóm sản xuất / tổ (V2.3–V2.4)
          warehouseId: current.warehouse_id || null,
          // thủ kho phụ trách một kho cụ thể (V2.4 mục 4)
          approvalLimit: current.approval_limit || 0
        };
      }
      function can(ctx, action) {
        return !!ctx && ctx.actions.has(action);
      }
      function stripSensitive(ctx, row) {
        if (!row || ctx.sensitive) return row;
        const out = { ...row };
        for (const f of SENSITIVE_FIELDS) delete out[f];
        return out;
      }
      function scopeWhere(ctx, { workshopCol = "workshop_id", ownerCol = null } = {}) {
        const parts = [], params = [];
        if (ctx.workshopId) {
          parts.push(`${workshopCol} = ?`);
          params.push(ctx.workshopId);
        }
        if (ctx.ownOnly && ownerCol) {
          parts.push(`${ownerCol} = ?`);
          params.push(ctx.user.id);
        }
        return { sql: parts.length ? parts.join(" AND ") : "1=1", params };
      }
      module.exports = { ACTIONS, ROLE_DEFS, SENSITIVE_FIELDS, activeRoles, buildContext, can, stripSensitive, scopeWhere, isActive, today };
    }
  });

  // src/audit.js
  var require_audit = __commonJS({
    "src/audit.js"(exports, module) {
      "use strict";
      function audit(db, { user, action, objectType = null, objectCode = null, changes = null, reason = null, ip = null }) {
        db.prepare(`INSERT INTO audit_log (at, user_id, username, action, object_type, object_code, changes, reason, ip)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
          (/* @__PURE__ */ new Date()).toISOString(),
          user ? user.id : null,
          user ? user.username : null,
          action,
          objectType,
          objectCode,
          changes == null ? null : typeof changes === "string" ? changes : JSON.stringify(changes),
          reason,
          ip
        );
      }
      module.exports = { audit };
    }
  });

  // src/approval.js
  var require_approval = __commonJS({
    "src/approval.js"(exports, module) {
      "use strict";
      var { ROLE_DEFS, activeRoles } = require_permissions();
      var { audit } = require_audit();
      var Denied = class extends Error {
        constructor(status, code, message) {
          super(message);
          this.status = status;
          this.code = code;
        }
      };
      var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
      function expireDelegations(db) {
        const now = nowIso();
        const rows = db.prepare(`SELECT * FROM delegations WHERE status = 'hieu_luc' AND ends_at < ?`).all(now);
        for (const d of rows) {
          db.prepare(`UPDATE delegations SET status = 'het_hieu_luc' WHERE id = ?`).run(d.id);
          audit(db, { user: null, action: "uy_quyen_het_hieu_luc", objectType: "delegation", objectCode: d.code, changes: { status: "hieu_luc \u2192 het_hieu_luc" }, reason: "H\u1EBFt th\u1EDDi h\u1EA1n" });
        }
      }
      function ownApprovalLimit(db, userId, doc) {
        let best = -1;
        for (const r of activeRoles(db, userId)) {
          const def = ROLE_DEFS[r.role];
          if (!def.actions.includes("approve")) continue;
          if (r.workshop_id && r.workshop_id !== doc.workshop_id) continue;
          best = Math.max(best, r.approval_limit || 0);
        }
        return best;
      }
      function findDelegation(db, userId, doc) {
        const now = nowIso();
        const list = db.prepare(`SELECT * FROM delegations WHERE to_user = ? AND status = 'hieu_luc' AND starts_at <= ? AND ends_at >= ? AND doc_type = ?`).all(userId, now, now, doc.doc_type);
        for (const d of list) {
          if (d.workshop_id && d.workshop_id !== doc.workshop_id) continue;
          if (d.approval_limit < doc.value) continue;
          if (d.from_user === doc.created_by) continue;
          if (ownApprovalLimit(db, d.from_user, doc) < doc.value) continue;
          return d;
        }
        return null;
      }
      function decide(db, ctx, doc) {
        if (doc.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "Ch\u1EE9ng t\u1EEB kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
        const period = db.prepare("SELECT * FROM periods WHERE period = ?").get(doc.period);
        if (period && period.locked) throw new Denied(423, "PERIOD_LOCKED", `K\u1EF3 ${doc.period} \u0111\xE3 kh\xF3a. \u0110i\u1EC1u ch\u1EC9nh ph\u1EA3i qua quy tr\xECnh ph\xEA duy\u1EC7t m\u1EDF k\u1EF3.`);
        if (doc.created_by === ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVAL", "Ng\u01B0\u1EDDi ph\xEA duy\u1EC7t ph\u1EA3i kh\xE1c ng\u01B0\u1EDDi t\u1EA1o ch\u1EE9ng t\u1EEB. Kh\xF4ng \u0111\u01B0\u1EE3c d\xF9ng quy\u1EC1n ki\xEAm nhi\u1EC7m \u0111\u1EC3 t\u1EF1 duy\u1EC7t.");
        if (doc.checked_by === ctx.user.id) throw new Denied(403, "SOD_CHECKER", "Ng\u01B0\u1EDDi ki\u1EC3m tra kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1ED3ng th\u1EDDi ph\xEA duy\u1EC7t ch\u1EE9ng t\u1EEB.");
        const own = ownApprovalLimit(db, ctx.user.id, doc);
        if (own >= doc.value) return { via: null };
        const d = findDelegation(db, ctx.user.id, doc);
        if (d) return { via: d };
        if (own >= 0) throw new Denied(403, "OVER_LIMIT", `V\u01B0\u1EE3t h\u1EA1n m\u1EE9c ph\xEA duy\u1EC7t (${own.toLocaleString("vi-VN")} \u20AB < ${doc.value.toLocaleString("vi-VN")} \u20AB). Chuy\u1EC3n ng\u01B0\u1EDDi c\xF3 th\u1EA9m quy\u1EC1n kh\xE1c.`);
        throw new Denied(403, "NO_PERMISSION", "Kh\xF4ng c\xF3 quy\u1EC1n ph\xEA duy\u1EC7t ch\u1EE9ng t\u1EEB n\xE0y (k\u1EC3 c\u1EA3 qua \u1EE7y quy\u1EC1n c\xF2n hi\u1EC7u l\u1EF1c).");
      }
      module.exports = { Denied, expireDelegations, ownApprovalLimit, findDelegation, decide };
    }
  });

  // src/stock-core.js
  var require_stock_core = __commonJS({
    "src/stock-core.js"(exports, module) {
      "use strict";
      var OK = (a) => `${a}status IN ('da_ky_nhan','nhan_thieu')`;
      var BAL = (a) => `(COALESCE(SUM(CASE WHEN ${OK(a)} AND ${a}move_type = 'nhap' THEN COALESCE(${a}received_qty, ${a}quantity) END), 0) -
        COALESCE(SUM(CASE WHEN ${OK(a)} AND ${a}move_type = 'xuat' THEN COALESCE(${a}received_qty, ${a}quantity) + CASE WHEN ${a}discrepancy_status = 'hao_hut' THEN ${a}discrepancy_qty ELSE 0 END END), 0))`;
      var RES = (a) => `(COALESCE(SUM(CASE WHEN ${a}status = 'cho_ky_nhan' AND ${a}move_type = 'xuat' THEN ${a}quantity END), 0) +
        COALESCE(SUM(CASE WHEN ${a}move_type = 'xuat' AND ${a}discrepancy_status = 'cho_xu_ly' THEN ${a}discrepancy_qty END), 0))`;
      var r3 = (x) => Math.round((x || 0) * 1e3) / 1e3;
      var hasLots = (db) => !!db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'material_lots'`).get();
      function issuedByLot(db, lotIds) {
        const out = {};
        if (!lotIds.length) return out;
        const rows = db.prepare(`SELECT i.lot_id, i.qty, i.move_id, s.status, s.discrepancy_status, s.discrepancy_qty FROM lot_issues i JOIN stock_moves s ON s.id = i.move_id
    WHERE i.lot_id IN (${lotIds.map(Number).join(",")}) ORDER BY i.id`).all();
        const back = {};
        for (const r of rows) {
          if (["tu_choi", "da_huy"].includes(r.status)) continue;
          let q = r.qty;
          if (r.discrepancy_status === "con_trong_kho" && r.discrepancy_qty > 0) {
            const left = back[r.move_id] ?? r.discrepancy_qty;
            const t = Math.min(left, q);
            q -= t;
            back[r.move_id] = left - t;
          }
          out[r.lot_id] = r3((out[r.lot_id] || 0) + q);
        }
        return out;
      }
      var today = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      function lotsState(db, where = "1=1", params = []) {
        if (!hasLots(db)) return [];
        const lots = db.prepare(`SELECT * FROM material_lots WHERE ${where} ORDER BY id`).all(...params);
        const iss = issuedByLot(db, lots.map((l) => l.id)), d = today();
        return lots.map((l) => {
          const issued = iss[l.id] || 0, datRem = r3(l.q_dat - issued), expired = !!(l.qc_valid_until && l.qc_valid_until < d && datRem > 0);
          const held = r3(l.q_cho_kiem + l.q_cach_ly + l.q_cho_kiem_lai + l.q_cho_tra + (expired ? datRem : 0));
          return { ...l, issued, dat_rem: datRem, expired, held, usable: expired ? 0 : datRem, physical: r3(l.received_qty - l.q_da_tra - l.q_loai_bo - l.q_mau_huy - issued) };
        });
      }
      function heldOf(db, warehouseId, materialId) {
        return r3(lotsState(db, "warehouse_id = ? AND material_id = ?", [warehouseId, materialId]).reduce((a, l) => a + l.held, 0));
      }
      function balanceOf(db, warehouseId, materialId) {
        const r = db.prepare(`SELECT ${BAL("")} AS on_hand, ${RES("")} AS reserved
    FROM stock_moves WHERE warehouse_id = ? AND material_id = ?`).get(warehouseId, materialId);
        const held = heldOf(db, warehouseId, materialId);
        return { onHand: r.on_hand, reserved: r.reserved, held, available: r3(r.on_hand - r.reserved - held) };
      }
      function nextCode(db, table, prefix) {
        const r = db.prepare(`SELECT MAX(CAST(substr(code, ?) AS INTEGER)) n FROM ${table} WHERE code LIKE ?`).get(prefix.length + 1, prefix + "%");
        return prefix + String((r.n || 0) + 1).padStart(4, "0");
      }
      module.exports = { OK, BAL, RES, balanceOf, nextCode, lotsState, heldOf, issuedByLot };
    }
  });

  // src/iqc.js
  var require_iqc = __commonJS({
    "src/iqc.js"(exports, module) {
      "use strict";
      var { Denied } = require_approval();
      var { audit } = require_audit();
      var { lotsState, nextCode } = require_stock_core();
      var r3 = (x) => Math.round((x || 0) * 1e3) / 1e3;
      var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
      var today = () => nowIso().slice(0, 10);
      var yymm = (d) => String(d || today()).slice(2, 7).replace("-", "");
      var addDays = (d, n) => {
        const x = /* @__PURE__ */ new Date(d + "T00:00:00Z");
        x.setUTCDate(x.getUTCDate() + n);
        return x.toISOString().slice(0, 10);
      };
      var STATES = {
        cho_kiem: "Ch\u1EDD ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng",
        dat: "\u0110\u1EA1t ch\u1EA5t l\u01B0\u1EE3ng",
        cach_ly: "C\xE1ch ly",
        cho_kiem_lai: "Ch\u1EDD ki\u1EC3m tra l\u1EA1i",
        cho_tra: "Ch\u1EDD tr\u1EA3 nh\xE0 cung c\u1EA5p",
        da_tra: "\u0110\xE3 tr\u1EA3 nh\xE0 cung c\u1EA5p",
        loai_bo: "\u0110\xE3 lo\u1EA1i b\u1ECF",
        mau_huy: "M\u1EABu th\u1EED ph\xE1 h\u1EE7y"
      };
      var COL = (k) => "q_" + k;
      var QC_SOURCES = /* @__PURE__ */ new Set(["mua_ngoai", "chuyen_noi_bo", "khach_gia_cong", "khac"]);
      var SOURCE_LABEL = { mua_ngoai: "Mua ngo\xE0i", chuyen_noi_bo: "Chuy\u1EC3n t\u1EEB kho kinh doanh n\u1ED9i b\u1ED9", khach_gia_cong: "V\u1EADt t\u01B0 kh\xE1ch h\xE0ng gia c\xF4ng (OEM)", khac: "Nh\u1EADp kh\xE1c" };
      function schema(db) {
        const has = (t, c) => db.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c);
        if (!has("materials", "iqc_required")) db.exec(`ALTER TABLE materials ADD COLUMN iqc_required INTEGER NOT NULL DEFAULT 1`);
        db.exec(`
  CREATE TABLE IF NOT EXISTS material_lots (
    id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, move_id INTEGER UNIQUE NOT NULL REFERENCES stock_moves(id),
    material_id INTEGER NOT NULL REFERENCES materials(id), warehouse_id INTEGER NOT NULL REFERENCES warehouses(id), lot_no TEXT NOT NULL,
    source TEXT, supplier_id INTEGER, owner_customer_id INTEGER, doc_ref TEXT, received_qty REAL NOT NULL CHECK (received_qty >= 0), received_at TEXT NOT NULL,
    giver_id INTEGER, receiver_id INTEGER,
    q_cho_kiem REAL NOT NULL DEFAULT 0, q_dat REAL NOT NULL DEFAULT 0, q_cach_ly REAL NOT NULL DEFAULT 0, q_cho_kiem_lai REAL NOT NULL DEFAULT 0,
    q_cho_tra REAL NOT NULL DEFAULT 0, q_da_tra REAL NOT NULL DEFAULT 0, q_loai_bo REAL NOT NULL DEFAULT 0, q_mau_huy REAL NOT NULL DEFAULT 0,
    qc_valid_until TEXT, standard_id INTEGER, location TEXT, created_at TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS ix_lots_wm ON material_lots (warehouse_id, material_id);
  CREATE TABLE IF NOT EXISTS lot_issues (id INTEGER PRIMARY KEY, lot_id INTEGER NOT NULL REFERENCES material_lots(id), move_id INTEGER NOT NULL REFERENCES stock_moves(id),
    qty REAL NOT NULL CHECK (qty > 0), created_at TEXT NOT NULL, UNIQUE (lot_id, move_id));
  CREATE TABLE IF NOT EXISTS lot_events (id INTEGER PRIMARY KEY, lot_id INTEGER NOT NULL REFERENCES material_lots(id), kind TEXT NOT NULL, from_state TEXT, to_state TEXT,
    qty REAL NOT NULL, ref_type TEXT, ref_code TEXT, move_id INTEGER, reason TEXT, user_id INTEGER, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS iqc_standards (id INTEGER PRIMARY KEY, code TEXT NOT NULL, name TEXT NOT NULL, material_id INTEGER, group_name TEXT, version INTEGER NOT NULL DEFAULT 1,
    criteria_json TEXT NOT NULL, sample_rule TEXT, sample_size REAL, destructive_size REAL, valid_days INTEGER, status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','ngung','tu_choi')),
    note TEXT, created_by INTEGER NOT NULL, approved_by INTEGER, created_at TEXT NOT NULL, approved_at TEXT, UNIQUE (code, version));
  CREATE TABLE IF NOT EXISTS iqc_inspections (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, lot_id INTEGER NOT NULL REFERENCES material_lots(id),
    kind TEXT NOT NULL DEFAULT 'lan_dau' CHECK (kind IN ('lan_dau','kiem_lai')), standard_id INTEGER, standard_label TEXT, base_qty REAL NOT NULL, sample_qty REAL NOT NULL DEFAULT 0,
    destroyed_qty REAL NOT NULL DEFAULT 0, results_json TEXT NOT NULL, q_dat REAL NOT NULL DEFAULT 0, q_cach_ly REAL NOT NULL DEFAULT 0, q_cho_tra REAL NOT NULL DEFAULT 0,
    q_loai_bo REAL NOT NULL DEFAULT 0, conclusion TEXT NOT NULL, note TEXT, location TEXT, inspector_id INTEGER NOT NULL, inspected_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','tra_lai')), approved_by INTEGER, approved_at TEXT, return_reason TEXT,
    paper_no TEXT, paper_date TEXT, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS doc_attachments (id INTEGER PRIMARY KEY, ref_type TEXT NOT NULL, ref_id INTEGER NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('hinh_anh','video','so_lieu','tai_lieu')),
    title TEXT NOT NULL, data_url TEXT, url TEXT, size INTEGER, created_by INTEGER, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS paper_docs (id INTEGER PRIMARY KEY, doc_type TEXT NOT NULL, paper_no TEXT NOT NULL, paper_date TEXT, ref_type TEXT NOT NULL, ref_id INTEGER NOT NULL, ref_code TEXT,
    entered_by INTEGER NOT NULL, created_at TEXT NOT NULL, UNIQUE (doc_type, paper_no));
  CREATE TABLE IF NOT EXISTS control_params (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, param_key TEXT NOT NULL, scope_type TEXT NOT NULL DEFAULT 'chung' CHECK (scope_type IN ('chung','nhom','san_pham','vat_tu')),
    scope_ref TEXT, value REAL, value_text TEXT, unit TEXT, note TEXT, valid_from TEXT, status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','ngung','tu_choi')),
    created_by INTEGER NOT NULL, approved_by INTEGER, created_at TEXT NOT NULL, approved_at TEXT);
  `);
      }
      var PARAMS = {
        ty_le_loi_sx: { label: "T\u1EF7 l\u1EC7 l\u1ED7i s\u1EA3n xu\u1EA5t l\u1EA7n \u0111\u1EA7u t\u1ED1i \u0111a", unit: "%", scopes: ["chung", "nhom", "san_pham"] },
        ty_le_loi_nvl: { label: "T\u1EF7 l\u1EC7 l\u1ED7i v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o t\u1ED1i \u0111a (theo l\xF4)", unit: "%", scopes: ["chung", "vat_tu"] },
        doi_chieu_vat_tu: { label: "Th\u1EDDi \u0111i\u1EC3m \u0111\u1ED1i chi\u1EBFu v\u1EADt t\u01B0", unit: "", text: true, scopes: ["chung", "nhom"] },
        ngay_chua_doi_chieu: { label: "C\u1EA3nh b\xE1o v\u1EADt t\u01B0 ch\u01B0a \u0111\u1ED1i chi\u1EBFu sau", unit: "ng\xE0y", scopes: ["chung", "nhom"] },
        ngay_bo_le_ton_lau: { label: "C\u1EA3nh b\xE1o b\u1ED9 l\u1EBB t\u1ED3n l\xE2u sau", unit: "ng\xE0y", scopes: ["chung", "nhom", "san_pham"] },
        ngay_cho_kiem_nvl: { label: "C\u1EA3nh b\xE1o v\u1EADt t\u01B0 ch\u1EDD ki\u1EC3m tra \u0111\u1EA7u v\xE0o sau", unit: "ng\xE0y", scopes: ["chung", "vat_tu"] }
      };
      function param(db, key, { group, sku, material } = {}, dflt = null) {
        const d = today();
        const rows = db.prepare(`SELECT * FROM control_params WHERE param_key = ? AND status = 'da_duyet' AND COALESCE(valid_from, '0000') <= ? ORDER BY COALESCE(valid_from, '0000') DESC, id DESC`).all(key, d);
        const pick = (t, ref) => rows.find((r2) => r2.scope_type === t && (t === "chung" || String(r2.scope_ref) === String(ref)));
        const r = material && pick("vat_tu", material) || sku && pick("san_pham", sku) || group && pick("nhom", group) || pick("chung");
        return r ? PARAMS[key] && PARAMS[key].text ? r.value_text : r.value : dflt;
      }
      function addEvent(db, lot, kind, from, to, qty, o = {}) {
        db.prepare(`INSERT INTO lot_events (lot_id, kind, from_state, to_state, qty, ref_type, ref_code, move_id, reason, user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(lot.id, kind, from || null, to || null, qty, o.refType || null, o.refCode || null, o.moveId || null, o.reason || null, o.user ? o.user.id : null, nowIso());
      }
      function standardFor(db, materialId) {
        const m = db.prepare("SELECT id, group_name FROM materials WHERE id = ?").get(materialId) || {};
        return db.prepare(`SELECT * FROM iqc_standards WHERE status = 'da_duyet' AND material_id = ? ORDER BY version DESC LIMIT 1`).get(materialId) || (m.group_name ? db.prepare(`SELECT * FROM iqc_standards WHERE status = 'da_duyet' AND material_id IS NULL AND group_name = ? ORDER BY version DESC LIMIT 1`).get(m.group_name) : null) || null;
      }
      function onReceipt(db, moveId) {
        const s = db.prepare("SELECT * FROM stock_moves WHERE id = ?").get(moveId);
        if (!s || s.move_type !== "nhap" || !["da_ky_nhan", "nhan_thieu"].includes(s.status) || s.order_id || s.cycle_id) return null;
        if (!QC_SOURCES.has(s.source || "khac")) return null;
        const m = db.prepare("SELECT * FROM materials WHERE id = ?").get(s.material_id);
        if (!m || !m.iqc_required || m.category === "ban_thanh_pham") return null;
        if (db.prepare("SELECT 1 FROM material_lots WHERE move_id = ?").get(s.id)) return null;
        const qty = s.received_qty != null ? s.received_qty : s.quantity;
        if (!(qty > 0)) return null;
        const lotNo = s.lot_no || "L" + s.code.replace(/^PN-?/, "");
        if (!s.lot_no) db.prepare("UPDATE stock_moves SET lot_no = ? WHERE id = ?").run(lotNo, s.id);
        const code = nextCode(db, "material_lots", `LVT-${yymm(s.doc_date || s.created_at)}-`);
        const std = standardFor(db, m.id);
        const id = db.prepare(`INSERT INTO material_lots (code, move_id, material_id, warehouse_id, lot_no, source, supplier_id, owner_customer_id, doc_ref, received_qty, received_at, giver_id, receiver_id, q_cho_kiem, standard_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
          code,
          s.id,
          m.id,
          s.warehouse_id,
          lotNo,
          s.source || "khac",
          s.supplier_id || null,
          s.owner_customer_id || null,
          s.ref || null,
          qty,
          s.signed_at || nowIso(),
          s.created_by,
          s.receiver_id,
          qty,
          std ? std.id : null,
          nowIso()
        ).lastInsertRowid;
        addEvent(db, { id }, "nhan_hang", null, "cho_kiem", qty, { refType: "stock_move", refCode: s.code, moveId: s.id, user: { id: s.receiver_id } });
        return id;
      }
      function allocate(db, moveId) {
        const s = db.prepare("SELECT * FROM stock_moves WHERE id = ?").get(moveId);
        if (!s || s.move_type !== "xuat") return [];
        const lots = lotsState(db, "warehouse_id = ? AND material_id = ?", [s.warehouse_id, s.material_id]);
        const m = db.prepare("SELECT code, unit FROM materials WHERE id = ?").get(s.material_id);
        let pool = lots;
        if (s.lot_no) {
          pool = lots.filter((l) => l.lot_no === s.lot_no || l.code === s.lot_no);
          if (pool.length) {
            const usable = r3(pool.reduce((a, l) => a + l.usable, 0));
            if (usable < s.quantity) {
              const l = pool[0], why = l.q_cho_kiem > 0 ? "\u0111ang ch\u1EDD ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng (BM-01)" : l.expired ? "\u0111\xE3 h\u1EBFt hi\u1EC7u l\u1EF1c ki\u1EC3m tra, c\u1EA7n ki\u1EC3m tra l\u1EA1i" : l.q_cach_ly + l.q_cho_kiem_lai + l.q_cho_tra > 0 ? "c\xF3 ph\u1EA7n \u0111ang c\xE1ch ly / ch\u1EDD ki\u1EC3m l\u1EA1i / ch\u1EDD tr\u1EA3 nh\xE0 cung c\u1EA5p" : "kh\xF4ng c\xF2n \u0111\u1EE7 s\u1ED1 l\u01B0\u1EE3ng \u0111\u1EA1t";
              throw new Denied(409, "LOT_NOT_USABLE", `L\xF4 ${s.lot_no} (${m.code}) ch\u1EC9 c\xF2n ${usable} ${m.unit} \u0111\u1EA1t ch\u1EA5t l\u01B0\u1EE3ng \u0111\u01B0\u1EE3c c\u1EA5p ph\xE1t \u2014 l\xF4 ${why}.`);
            }
          }
        }
        let left = s.quantity;
        const out = [];
        for (const l of pool) {
          if (left <= 0) break;
          if (!(l.usable > 0)) continue;
          const q = r3(Math.min(left, l.usable));
          db.prepare("INSERT INTO lot_issues (lot_id, move_id, qty, created_at) VALUES (?, ?, ?, ?)").run(l.id, s.id, q, nowIso());
          out.push({ lot_id: l.id, lot_no: l.lot_no, qty: q });
          left = r3(left - q);
        }
        if (out.length && !s.lot_no) db.prepare("UPDATE stock_moves SET lot_no = ? WHERE id = ?").run(out.map((x) => x.lot_no).join(", ").slice(0, 120), s.id);
        return out;
      }
      function disposalMove(db, lot, qty, kind, ref, user, note) {
        const code = nextCode(db, "stock_moves", `PX-${yymm()}-`);
        const label = { da_tra: "Tr\u1EA3 nh\xE0 cung c\u1EA5p", loai_bo: "Lo\u1EA1i b\u1ECF v\u1EADt t\u01B0 kh\xF4ng \u0111\u1EA1t", mau_huy: "M\u1EABu th\u1EED ph\xE1 h\u1EE7y khi ki\u1EC3m tra \u0111\u1EA7u v\xE0o" }[kind];
        const s = db.prepare("SELECT unit_price, period FROM stock_moves WHERE id = ?").get(lot.move_id);
        const id = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, note, created_by, receiver_id, created_at, status, signed_at, lot_no, source, supplier_id, doc_date)
    VALUES (?, 'xuat', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'da_ky_nhan', ?, ?, ?, ?, ?)`).run(
          code,
          lot.warehouse_id,
          lot.material_id,
          qty,
          s ? s.unit_price : null,
          nowIso().slice(0, 7),
          ref,
          `${label}${note ? " \u2014 " + note : ""}`,
          user.id,
          user.id,
          nowIso(),
          nowIso(),
          lot.lot_no,
          "qc_" + kind,
          kind === "da_tra" ? lot.supplier_id : null,
          today()
        ).lastInsertRowid;
        return { id, code };
      }
      function shift(db, lot, from, to, qty, o) {
        if (!(qty > 0)) return null;
        const cur = db.prepare("SELECT * FROM material_lots WHERE id = ?").get(lot.id);
        if (from === "dat") {
          const st = lotsState(db, "id = ?", [lot.id])[0];
          if (st.dat_rem + 1e-9 < qty) throw new Denied(409, "OVER_LOT", `L\xF4 ${cur.lot_no} ch\u1EC9 c\xF2n ${st.dat_rem} \u0111\u1EA1t ch\u01B0a c\u1EA5p ph\xE1t.`);
        } else if (cur[COL(from)] + 1e-9 < qty) throw new Denied(409, "OVER_LOT", `L\xF4 ${cur.lot_no}: tr\u1EA1ng th\xE1i "${STATES[from]}" ch\u1EC9 c\xF2n ${cur[COL(from)]}.`);
        db.prepare(`UPDATE material_lots SET ${COL(from)} = ROUND(${COL(from)} - ?, 3), ${COL(to)} = ROUND(${COL(to)} + ?, 3) WHERE id = ?`).run(qty, qty, lot.id);
        let mv = null;
        if (["da_tra", "loai_bo", "mau_huy"].includes(to)) mv = disposalMove(db, cur, qty, to, o.refCode || cur.code, o.user, o.reason);
        addEvent(db, cur, o.kind || "chuyen_trang_thai", from, to, qty, { ...o, moveId: mv ? mv.id : null, refCode: o.refCode || mv && mv.code });
        return mv;
      }
      var reusable = (db, r) => r && r.ref_type === "iqc_inspection" && (db.prepare("SELECT status FROM iqc_inspections WHERE id = ?").get(r.ref_id) || {}).status === "tra_lai";
      function assertPaper(db, docType, paperNo) {
        if (!paperNo) return;
        const r = db.prepare("SELECT * FROM paper_docs WHERE doc_type = ? AND paper_no = ?").get(docType, String(paperNo).trim());
        if (r && !reusable(db, r)) throw new Denied(409, "DUPLICATE_PAPER", `Phi\u1EBFu gi\u1EA5y ${docType} s\u1ED1 ${paperNo} \u0111\xE3 nh\u1EADp ERP (${r.ref_code || r.ref_type}, ng\xE0y ${r.created_at.slice(0, 10)}). Kh\xF4ng nh\u1EADp l\u1EA1i \u0111\u1EC3 tr\xE1nh ghi tr\xF9ng.`);
      }
      function recordPaper(db, docType, paperNo, paperDate, refType, refId, refCode, user) {
        if (!paperNo) return;
        assertPaper(db, docType, paperNo);
        const old = db.prepare("SELECT * FROM paper_docs WHERE doc_type = ? AND paper_no = ?").get(docType, String(paperNo).trim());
        if (old) {
          db.prepare("UPDATE paper_docs SET ref_id = ?, ref_code = ?, paper_date = ?, entered_by = ? WHERE id = ?").run(refId, refCode || null, paperDate || null, user.id, old.id);
          return;
        }
        db.prepare("INSERT INTO paper_docs (doc_type, paper_no, paper_date, ref_type, ref_id, ref_code, entered_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(docType, String(paperNo).trim(), paperDate || null, refType, refId, refCode || null, user.id, nowIso());
      }
      var MAX_FILE = 3 * 1024 * 1024;
      function addAttachments(db, refType, refId, list, user) {
        for (const a of Array.isArray(list) ? list : []) {
          if (!a || !(a.data_url || a.url)) continue;
          const kind = ["hinh_anh", "video", "so_lieu", "tai_lieu"].includes(a.kind) ? a.kind : "tai_lieu";
          const size = a.data_url ? Math.round(String(a.data_url).length * 0.75) : null;
          if (size && size > MAX_FILE) throw new Denied(413, "FILE_TOO_LARGE", `T\u1EC7p "${a.title || ""}" l\u1EDBn h\u01A1n 3 MB. Video d\xE0i: \u0111\xEDnh k\xE8m \u0111\u01B0\u1EDDng d\u1EABn thay cho t\u1EC7p.`);
          if (a.url && !/^https?:\/\//.test(a.url)) throw new Denied(400, "BAD_URL", "\u0110\u01B0\u1EDDng d\u1EABn t\u1EC7p ph\u1EA3i b\u1EAFt \u0111\u1EA7u b\u1EB1ng http:// ho\u1EB7c https://");
          db.prepare("INSERT INTO doc_attachments (ref_type, ref_id, kind, title, data_url, url, size, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(refType, refId, kind, String(a.title || "T\u1EC7p \u0111\xEDnh k\xE8m").slice(0, 120), a.data_url || null, a.url || null, size, user.id, nowIso());
        }
      }
      function alerts(db) {
        const out = [];
        const lots = lotsState(db).filter((l) => l.held > 0 || l.expired);
        const mats = Object.fromEntries(db.prepare("SELECT id, code, name, unit FROM materials").all().map((m) => [m.id, m]));
        const whs = Object.fromEntries(db.prepare("SELECT id, workshop_id, keeper_id FROM warehouses").all().map((w) => [w.id, w]));
        const days = (d) => (Date.now() - Date.parse(d)) / 864e5;
        for (const l of lots) {
          const m = mats[l.material_id] || {}, w = whs[l.warehouse_id] || {};
          const wait = param(db, "ngay_cho_kiem_nvl", { material: l.material_id }, 1);
          const pending = db.prepare(`SELECT code FROM iqc_inspections WHERE lot_id = ? AND status = 'cho_duyet'`).get(l.id);
          const qcUser = (db.prepare(`SELECT u.id FROM users u JOIN user_roles r ON r.user_id = u.id WHERE r.role = 'qc' AND u.active = 1 ORDER BY u.id LIMIT 1`).get() || {}).id || w.keeper_id;
          if (l.q_cho_kiem > 0 && !pending && days(l.received_at) > wait)
            out.push([`IQC:${l.code}:cho_kiem`, { o: { workshop_id: w.workshop_id, manager_id: qcUser, code: l.code }, target: l.code, group: "chat_luong", pr: 1, content: `L\xF4 ${l.lot_no} (${m.name}): ${l.q_cho_kiem} ${m.unit} ch\u1EDD ki\u1EC3m tra \u0111\u1EA7u v\xE0o qu\xE1 ${wait} ng\xE0y \u2014 ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5p ph\xE1t`, impact: "C\xF3 th\u1EC3 thi\u1EBFu v\u1EADt t\u01B0 cho s\u1EA3n xu\u1EA5t", due: null }]);
          if (pending) out.push([`IQC:${l.code}:cho_duyet`, { o: { workshop_id: w.workshop_id, manager_id: null, code: pending.code }, target: pending.code, group: "phe_duyet", pr: 2, content: `Phi\u1EBFu ki\u1EC3m tra \u0111\u1EA7u v\xE0o ${pending.code} (l\xF4 ${l.lot_no}) ch\u1EDD ph\xEA duy\u1EC7t`, impact: "L\xF4 ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5p ph\xE1t", due: null }]);
          if (l.q_cach_ly + l.q_cho_kiem_lai > 0) out.push([`IQC:${l.code}:cach_ly`, { o: { workshop_id: w.workshop_id, manager_id: qcUser, code: l.code }, target: l.code, group: "chat_luong", pr: 2, content: `L\xF4 ${l.lot_no} (${m.name}): ${r3(l.q_cach_ly + l.q_cho_kiem_lai)} ${m.unit} \u0111ang c\xE1ch ly / ch\u1EDD ki\u1EC3m l\u1EA1i`, impact: "C\u1EA7n quy\u1EBFt \u0111\u1ECBnh ki\u1EC3m l\u1EA1i, tr\u1EA3 nh\xE0 cung c\u1EA5p ho\u1EB7c lo\u1EA1i b\u1ECF", due: null }]);
          if (l.q_cho_tra > 0) out.push([`IQC:${l.code}:cho_tra`, { o: { workshop_id: w.workshop_id, manager_id: w.keeper_id, code: l.code }, target: l.code, group: "vat_tu", pr: 2, content: `L\xF4 ${l.lot_no} (${m.name}): ${l.q_cho_tra} ${m.unit} ch\u1EDD tr\u1EA3 nh\xE0 cung c\u1EA5p`, impact: "Theo d\xF5i c\xF4ng n\u1EE3 v\xE0 \u0111\u1ED5i h\xE0ng v\u1EDBi nh\xE0 cung c\u1EA5p", due: null }]);
          if (l.expired) out.push([`IQC:${l.code}:het_hieu_luc`, { o: { workshop_id: w.workshop_id, manager_id: qcUser, code: l.code }, target: l.code, group: "chat_luong", pr: 2, content: `L\xF4 ${l.lot_no} (${m.name}): k\u1EBFt qu\u1EA3 ki\u1EC3m tra h\u1EBFt hi\u1EC7u l\u1EF1c ng\xE0y ${l.qc_valid_until}, ${l.dat_rem} ${m.unit} t\u1EA1m d\u1EEBng c\u1EA5p ph\xE1t`, impact: "C\u1EA7n ki\u1EC3m tra l\u1EA1i tr\u01B0\u1EDBc khi c\u1EA5p ph\xE1t", due: null }]);
        }
        return out;
      }
      module.exports = { schema, STATES, SOURCE_LABEL, QC_SOURCES, PARAMS, param, onReceipt, allocate, shift, standardFor, addEvent, assertPaper, recordPaper, addAttachments, alerts, r3, today, addDays };
    }
  });

  // src/db.js
  var require_db = __commonJS({
    "src/db.js"(exports, module) {
      "use strict";
      var Database = require_alias_sqlite();
      var SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS companies (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS departments (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS workshops (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  department_id INTEGER REFERENCES departments(id), manager_id INTEGER, warehouse_id INTEGER, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS warehouses (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, workshop_id INTEGER REFERENCES workshops(id));
CREATE TABLE IF NOT EXISTS brands (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS customers (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, is_oem INTEGER NOT NULL DEFAULT 0);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
);

-- M\u1ED9t t\xE0i kho\u1EA3n c\xF3 th\u1EC3 c\xF3 nhi\u1EC1u vai tr\xF2; m\u1ED7i vai tr\xF2 c\xF3 ph\u1EA1m vi, h\u1EA1n m\u1EE9c v\xE0 th\u1EDDi h\u1EA1n ri\xEAng (m\u1EE5c 03).
CREATE TABLE IF NOT EXISTS user_roles (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), role TEXT NOT NULL,
  company_id INTEGER REFERENCES companies(id), department_id INTEGER REFERENCES departments(id),
  workshop_id INTEGER REFERENCES workshops(id), warehouse_id INTEGER REFERENCES warehouses(id),
  brand_id INTEGER REFERENCES brands(id), customer_id INTEGER REFERENCES customers(id),
  approval_limit INTEGER NOT NULL DEFAULT 0, valid_from TEXT, valid_to TEXT
);

-- C\u1EA3nh b\xE1o nghi\u1EC7p v\u1EE5 (m\u1EE5c 09)
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, group_code TEXT NOT NULL, priority INTEGER NOT NULL,
  content TEXT NOT NULL, target TEXT NOT NULL, impact TEXT NOT NULL,
  workshop_id INTEGER REFERENCES workshops(id), assignee_id INTEGER REFERENCES users(id),
  due_date TEXT, status TEXT NOT NULL DEFAULT 'moi', est_value INTEGER, resolved INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS periods (period TEXT PRIMARY KEY, locked INTEGER NOT NULL DEFAULT 0, locked_by INTEGER, locked_at TEXT);

-- Ch\u1EE9ng t\u1EEB thu\u1ED9c di\u1EC7n ki\u1EC3m so\xE1t
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, doc_type TEXT NOT NULL, title TEXT NOT NULL,
  workshop_id INTEGER REFERENCES workshops(id), value INTEGER NOT NULL, cost_price INTEGER,
  period TEXT NOT NULL REFERENCES periods(period), status TEXT NOT NULL DEFAULT 'nhap',
  created_by INTEGER NOT NULL REFERENCES users(id), checked_by INTEGER, approved_by INTEGER,
  approved_via_delegation INTEGER, updated_at TEXT
);

CREATE TABLE IF NOT EXISTS delegations (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, from_user INTEGER NOT NULL REFERENCES users(id),
  to_user INTEGER NOT NULL REFERENCES users(id), reason TEXT NOT NULL, starts_at TEXT NOT NULL, ends_at TEXT NOT NULL,
  doc_type TEXT NOT NULL, department_id INTEGER, workshop_id INTEGER, approval_limit INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'hieu_luc', created_at TEXT NOT NULL
);

-- Giao vi\u1EC7c: ng\u01B0\u1EDDi giao kh\xF4ng \u0111\u01B0\u1EE3c k\xFD nh\u1EADn thay ng\u01B0\u1EDDi nh\u1EADn
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, title TEXT NOT NULL, workshop_id INTEGER,
  assigned_by INTEGER NOT NULL REFERENCES users(id), assignee_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'cho_ky_nhan', signed_at TEXT
);

-- B\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng: ng\u01B0\u1EDDi b\xE1o c\xE1o kh\xF4ng t\u1EF1 nghi\u1EC7m thu
CREATE TABLE IF NOT EXISTS production_reports (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, order_code TEXT NOT NULL, quantity INTEGER NOT NULL,
  workshop_id INTEGER, reported_by INTEGER NOT NULL REFERENCES users(id), accepted_by INTEGER,
  status TEXT NOT NULL DEFAULT 'cho_nghiem_thu'
);

-- Ch\u1ED1ng ghi nh\u1EADn tr\xF9ng
CREATE TABLE IF NOT EXISTS idempotency (key TEXT NOT NULL, user_id INTEGER NOT NULL, status INTEGER NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (key, user_id));

-- Nh\u1EADt k\xFD ki\u1EC3m so\xE1t: ch\u1EC9 th\xEAm, kh\xF4ng s\u1EEDa, kh\xF4ng x\xF3a (m\u1EE5c 11)
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY, at TEXT NOT NULL, user_id INTEGER, username TEXT, action TEXT NOT NULL,
  object_type TEXT, object_code TEXT, changes TEXT, reason TEXT, ip TEXT
);
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT, 'Nh\u1EADt k\xFD ki\u1EC3m so\xE1t kh\xF4ng \u0111\u01B0\u1EE3c s\u1EEDa'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT, 'Nh\u1EADt k\xFD ki\u1EC3m so\xE1t kh\xF4ng \u0111\u01B0\u1EE3c x\xF3a'); END;
`;
      var SCHEMA_STOCK = `
CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, unit TEXT NOT NULL,
  group_name TEXT, min_stock REAL NOT NULL DEFAULT 0, unit_price INTEGER, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS stock_moves (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, move_type TEXT NOT NULL CHECK (move_type IN ('nhap','xuat')),
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id), material_id INTEGER NOT NULL REFERENCES materials(id),
  quantity REAL NOT NULL CHECK (quantity > 0), unit_price INTEGER, period TEXT NOT NULL,
  ref TEXT, note TEXT, status TEXT NOT NULL DEFAULT 'cho_ky_nhan',
  created_by INTEGER NOT NULL REFERENCES users(id), receiver_id INTEGER NOT NULL REFERENCES users(id),
  signed_at TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_moves_wh_mat ON stock_moves (warehouse_id, material_id, status);
`;
      var SCHEMA_PRODUCTION = `
CREATE TABLE IF NOT EXISTS skus (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  product_group TEXT NOT NULL CHECK (product_group IN ('theo','truc','phao')), unit TEXT NOT NULL,
  brand_id INTEGER REFERENCES brands(id), spec TEXT, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS stages (
  id INTEGER PRIMARY KEY, product_group TEXT NOT NULL, seq INTEGER NOT NULL, code TEXT NOT NULL, name TEXT NOT NULL,
  is_final INTEGER NOT NULL DEFAULT 0, UNIQUE (product_group, code)
);
CREATE TABLE IF NOT EXISTS boms (
  id INTEGER PRIMARY KEY, sku_id INTEGER NOT NULL REFERENCES skus(id), version INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'nhap', note TEXT, created_by INTEGER NOT NULL REFERENCES users(id),
  approved_by INTEGER, approved_at TEXT, UNIQUE (sku_id, version)
);
CREATE TABLE IF NOT EXISTS bom_items (
  id INTEGER PRIMARY KEY, bom_id INTEGER NOT NULL REFERENCES boms(id), material_id INTEGER NOT NULL REFERENCES materials(id),
  qty_per_unit REAL NOT NULL CHECK (qty_per_unit > 0), loss_rate REAL NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS production_plans (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, period TEXT NOT NULL, note TEXT, status TEXT NOT NULL DEFAULT 'nhap',
  created_by INTEGER NOT NULL REFERENCES users(id), approved_by INTEGER, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS plan_lines (
  id INTEGER PRIMARY KEY, plan_id INTEGER NOT NULL REFERENCES production_plans(id), sku_id INTEGER NOT NULL REFERENCES skus(id),
  workshop_id INTEGER NOT NULL REFERENCES workshops(id), demand_qty REAL NOT NULL, available_qty REAL NOT NULL DEFAULT 0,
  wip_qty REAL NOT NULL DEFAULT 0, need_qty REAL NOT NULL DEFAULT 0, due_date TEXT, source TEXT, order_id INTEGER
);
CREATE TABLE IF NOT EXISTS production_orders (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, sku_id INTEGER NOT NULL REFERENCES skus(id),
  workshop_id INTEGER NOT NULL REFERENCES workshops(id), brand_id INTEGER REFERENCES brands(id),
  order_type TEXT NOT NULL DEFAULT 'noi_bo' CHECK (order_type IN ('noi_bo','oem')), customer_id INTEGER REFERENCES customers(id),
  contract_code TEXT, bom_id INTEGER REFERENCES boms(id), plan_line_id INTEGER, plan_qty REAL NOT NULL CHECK (plan_qty >= 0),
  start_date TEXT, due_date TEXT, priority INTEGER NOT NULL DEFAULT 2, manager_id INTEGER REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'nhap', note TEXT, created_by INTEGER NOT NULL REFERENCES users(id),
  approved_by INTEGER, created_at TEXT NOT NULL, closed_at TEXT, close_note TEXT
);
CREATE TABLE IF NOT EXISTS schedules (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES production_orders(id), work_date TEXT NOT NULL,
  shift TEXT NOT NULL, machine TEXT, worker_id INTEGER REFERENCES users(id), planned_qty REAL, created_by INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS material_requests (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, order_id INTEGER NOT NULL REFERENCES production_orders(id),
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id), status TEXT NOT NULL DEFAULT 'cho_kho',
  note TEXT, created_by INTEGER NOT NULL REFERENCES users(id), issued_by INTEGER, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS material_request_lines (
  id INTEGER PRIMARY KEY, request_id INTEGER NOT NULL REFERENCES material_requests(id), material_id INTEGER NOT NULL REFERENCES materials(id),
  requested_qty REAL NOT NULL CHECK (requested_qty > 0), move_id INTEGER
);
CREATE TABLE IF NOT EXISTS fg_receipts (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, order_id INTEGER NOT NULL REFERENCES production_orders(id),
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id), requested_qty REAL NOT NULL CHECK (requested_qty > 0),
  received_qty REAL, status TEXT NOT NULL DEFAULT 'cho_kho_xac_nhan', reason TEXT,
  requested_by INTEGER NOT NULL REFERENCES users(id), confirmed_by INTEGER, created_at TEXT NOT NULL, confirmed_at TEXT
);
CREATE TABLE IF NOT EXISTS order_settlements (
  id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES production_orders(id), lines TEXT NOT NULL,
  explanation TEXT, status TEXT NOT NULL DEFAULT 'cho_duyet', submitted_by INTEGER NOT NULL, approved_by INTEGER,
  created_at TEXT NOT NULL, decided_at TEXT, decision_note TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON production_orders (status, workshop_id);
`;
      var SCHEMA_V23 = `
CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, workshop_id INTEGER NOT NULL REFERENCES workshops(id),
  leader_id INTEGER REFERENCES users(id), scope_note TEXT, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS team_members (
  id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id), user_id INTEGER NOT NULL REFERENCES users(id),
  valid_from TEXT, valid_to TEXT, note TEXT
);
CREATE TABLE IF NOT EXISTS wip_lots (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, order_id INTEGER NOT NULL REFERENCES production_orders(id),
  stage_id INTEGER NOT NULL REFERENCES stages(id), next_stage_id INTEGER REFERENCES stages(id), workshop_id INTEGER NOT NULL REFERENCES workshops(id), team_id INTEGER REFERENCES teams(id),
  holder_id INTEGER REFERENCES users(id), location TEXT, qty REAL NOT NULL CHECK (qty >= 0),
  qc_status TEXT NOT NULL DEFAULT 'dat' CHECK (qc_status IN ('dat','tam_giu','lam_lai','loi')),
  status TEXT NOT NULL DEFAULT 'ton' CHECK (status IN ('ton','het','huy')),
  source_report_id INTEGER, source_transfer_id INTEGER, parent_lot_id INTEGER, customer_id INTEGER,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_wip_from_report ON wip_lots (source_report_id, qc_status) WHERE source_report_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_wip_from_transfer ON wip_lots (source_transfer_id) WHERE source_transfer_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS wip_transfers (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, lot_id INTEGER NOT NULL REFERENCES wip_lots(id),
  to_stage_id INTEGER NOT NULL REFERENCES stages(id), to_team_id INTEGER REFERENCES teams(id), location TEXT,
  sent_qty REAL NOT NULL CHECK (sent_qty > 0), received_qty REAL, diff_qty REAL, diff_status TEXT, reason TEXT,
  sender_id INTEGER NOT NULL REFERENCES users(id), receiver_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'cho_nhan' CHECK (status IN ('cho_nhan','da_nhan','nhan_thieu','tu_choi')),
  new_lot_id INTEGER, created_at TEXT NOT NULL, received_at TEXT, resolved_by INTEGER, resolve_note TEXT
);
CREATE TABLE IF NOT EXISTS wip_events (
  id INTEGER PRIMARY KEY, lot_id INTEGER NOT NULL REFERENCES wip_lots(id), action TEXT NOT NULL, qty REAL,
  ref TEXT, reason TEXT, user_id INTEGER, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS fg_receipt_confirms (
  id INTEGER PRIMARY KEY, receipt_id INTEGER NOT NULL REFERENCES fg_receipts(id), mode TEXT NOT NULL, qty REAL NOT NULL,
  reason TEXT, confirmed_by INTEGER NOT NULL, at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS user_prefs (
  user_id INTEGER NOT NULL REFERENCES users(id), key TEXT NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, key)
);
CREATE TABLE IF NOT EXISTS schedule_changes (
  id INTEGER PRIMARY KEY, schedule_id INTEGER NOT NULL, before TEXT NOT NULL, after TEXT NOT NULL, reason TEXT NOT NULL,
  changed_by INTEGER NOT NULL, at TEXT NOT NULL
);
`;
      function addColumn(db, table, col, def) {
        const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
        if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
      }
      function openDb(file) {
        const db = new Database(file || process.env.DB_FILE || "data/erp.db");
        db.pragma("journal_mode = WAL");
        db.exec(SCHEMA);
        db.exec(SCHEMA_STOCK);
        for (const t of ["departments", "warehouses", "brands", "customers"]) addColumn(db, t, "active", "INTEGER NOT NULL DEFAULT 1");
        addColumn(db, "users", "department_id", "INTEGER");
        addColumn(db, "users", "workshop_id", "INTEGER");
        addColumn(db, "users", "position", "TEXT");
        addColumn(db, "users", "must_change_password", "INTEGER NOT NULL DEFAULT 0");
        addColumn(db, "customers", "brand_id", "INTEGER");
        db.exec(SCHEMA_PRODUCTION);
        addColumn(db, "alerts", "source_key", "TEXT");
        addColumn(db, "stock_moves", "received_qty", "REAL");
        addColumn(db, "stock_moves", "discrepancy_qty", "REAL");
        addColumn(db, "stock_moves", "discrepancy_status", "TEXT");
        addColumn(db, "stock_moves", "discrepancy_note", "TEXT");
        addColumn(db, "stock_moves", "order_id", "INTEGER");
        addColumn(db, "stock_moves", "reject_reason", "TEXT");
        for (const [c, d] of [["order_id", "INTEGER"], ["stage_id", "INTEGER"], ["machine", "TEXT"], ["target_qty", "REAL"], ["due_date", "TEXT"], ["created_at", "TEXT"]]) addColumn(db, "tasks", c, d);
        for (const [c, d] of [
          ["order_id", "INTEGER"],
          ["stage_id", "INTEGER"],
          ["work_date", "TEXT"],
          ["shift", "TEXT"],
          ["qty_wip", "REAL NOT NULL DEFAULT 0"],
          ["qty_defect", "REAL NOT NULL DEFAULT 0"],
          ["qty_rework", "REAL NOT NULL DEFAULT 0"],
          ["qc_pass", "REAL"],
          ["qc_defect", "REAL"],
          ["note", "TEXT"],
          ["created_at", "TEXT"],
          ["accepted_at", "TEXT"]
        ]) addColumn(db, "production_reports", c, d);
        db.exec(SCHEMA_V23);
        addColumn(db, "user_roles", "team_id", "INTEGER");
        for (const t of ["production_orders", "plan_lines", "schedules", "tasks", "production_reports"]) addColumn(db, t, "team_id", "INTEGER");
        for (const [c, d] of [["sop_version", "TEXT"], ["machine_params", "TEXT"]]) addColumn(db, "production_orders", c, d);
        for (const [c, d] of [["co_workers", "TEXT"], ["sop_ref", "TEXT"], ["video_url", "TEXT"], ["qc_standard", "TEXT"], ["skill_note", "TEXT"], ["material_request_id", "INTEGER"]]) addColumn(db, "tasks", c, d);
        for (const [c, d] of [["qty_input", "REAL"], ["input_lot_id", "INTEGER"], ["material_held", "REAL"], ["input_restored", "INTEGER NOT NULL DEFAULT 0"]]) addColumn(db, "production_reports", c, d);
        addColumn(db, "schedules", "stage_id", "INTEGER");
        addColumn(db, "material_requests", "stage_id", "INTEGER");
        addColumn(db, "material_requests", "team_id", "INTEGER");
        addColumn(db, "stock_moves", "lot_no", "TEXT");
        addColumn(db, "skus", "no_restock", "INTEGER NOT NULL DEFAULT 0");
        addColumn(db, "teams", "parent_id", "INTEGER");
        addColumn(db, "teams", "product_group", "TEXT");
        db.exec(`CREATE TABLE IF NOT EXISTS machines (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, team_id INTEGER REFERENCES teams(id), note TEXT, active INTEGER NOT NULL DEFAULT 1);
    CREATE TABLE IF NOT EXISTS stage_norms (id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id), stage_id INTEGER NOT NULL REFERENCES stages(id),
      qty_per_shift REAL NOT NULL CHECK (qty_per_shift > 0), note TEXT, UNIQUE (team_id, stage_id));`);
        for (const [c, d] of [["function", "TEXT NOT NULL DEFAULT 'vat_tu'"], ["location", "TEXT"], ["owner", "TEXT"], ["keeper_id", "INTEGER"]]) addColumn(db, "warehouses", c, d);
        for (const [c, d] of [["manager_id", "INTEGER"], ["start_date", "TEXT"], ["note", "TEXT"]]) addColumn(db, "plan_lines", c, d);
        for (const [c, d] of [["alloc_stock", "REAL NOT NULL DEFAULT 0"], ["alloc_wip", "REAL NOT NULL DEFAULT 0"]]) addColumn(db, "plan_lines", c, d);
        for (const [c, d] of [["decided_qty", "REAL"], ["decision_note", "TEXT"], ["decided_by", "INTEGER"], ["customer_id", "INTEGER"]]) addColumn(db, "plan_lines", c, d);
        addColumn(db, "skus", "safety_stock", "REAL NOT NULL DEFAULT 0");
        addColumn(db, "production_orders", "parent_order_id", "INTEGER");
        for (const [c, d] of [["wip_unit", "TEXT"], ["sales_unit", "TEXT"], ["labor_unit", "TEXT"], ["default_pack_spec_id", "INTEGER"]]) addColumn(db, "skus", c, d);
        db.exec(`CREATE TABLE IF NOT EXISTS pack_specs (id INTEGER PRIMARY KEY, sku_id INTEGER NOT NULL REFERENCES skus(id), code TEXT NOT NULL, name TEXT NOT NULL,
    pack_unit TEXT NOT NULL DEFAULT 'h\u1ED9p', sets_per_pack REAL NOT NULL CHECK (sets_per_pack > 0), active INTEGER NOT NULL DEFAULT 1, UNIQUE (sku_id, code))`);
        addColumn(db, "materials", "category", "TEXT NOT NULL DEFAULT 'chinh'");
        addColumn(db, "materials", "consume_method", "TEXT NOT NULL DEFAULT 'dinh_muc'");
        for (const [c, d] of [["basis", "TEXT NOT NULL DEFAULT 'bo'"], ["pack_spec_id", "INTEGER"], ["note", "TEXT"], ["stage_id", "INTEGER"]]) addColumn(db, "bom_items", c, d);
        addColumn(db, "stock_moves", "cycle_id", "INTEGER");
        addColumn(db, "production_orders", "pack_spec_id", "INTEGER");
        addColumn(db, "production_reports", "assigned_qty", "REAL");
        addColumn(db, "production_reports", "diff_note", "TEXT");
        for (const [c, d] of [["phase", "TEXT NOT NULL DEFAULT 'cong_doan'"], ["performer_id", "INTEGER"], ["carry_date", "TEXT"], ["carry_shift", "TEXT"]]) addColumn(db, "wip_lots", c, d);
        for (const [c, d] of [["packs_requested", "REAL"], ["packs_received", "REAL"], ["pack_spec_id", "INTEGER"]]) addColumn(db, "fg_receipts", c, d);
        db.exec(`
  CREATE TABLE IF NOT EXISTS report_materials (
    id INTEGER PRIMARY KEY, report_id INTEGER NOT NULL REFERENCES production_reports(id), material_id INTEGER NOT NULL REFERENCES materials(id),
    unused REAL NOT NULL DEFAULT 0, held REAL NOT NULL DEFAULT 0, returned REAL NOT NULL DEFAULT 0, loss REAL NOT NULL DEFAULT 0,
    balance_before REAL NOT NULL, used REAL NOT NULL, norm_use REAL NOT NULL, diff REAL NOT NULL, tolerance REAL NOT NULL, flagged INTEGER NOT NULL DEFAULT 0,
    return_move_id INTEGER, reviewed_by INTEGER, review_note TEXT, UNIQUE (report_id, material_id));
  CREATE TABLE IF NOT EXISTS consumable_cycles (
    id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, material_id INTEGER NOT NULL REFERENCES materials(id), lot_no TEXT, warehouse_id INTEGER NOT NULL,
    issued_qty REAL NOT NULL CHECK (issued_qty >= 0), carry_in REAL NOT NULL DEFAULT 0, giver_id INTEGER NOT NULL, receiver_id INTEGER NOT NULL, team_id INTEGER,
    start_date TEXT NOT NULL, end_date TEXT, remaining_qty REAL, returned_qty REAL, output_qty REAL, output_note TEXT, consumed_qty REAL, rate_per_unit REAL,
    abnormal INTEGER NOT NULL DEFAULT 0, abnormal_reason TEXT, move_id INTEGER, return_move_id INTEGER, carried_out INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'dang_dung' CHECK (status IN ('dang_dung','da_ket_thuc')), closed_by INTEGER, created_at TEXT NOT NULL, closed_at TEXT);
  CREATE TABLE IF NOT EXISTS packings (
    id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, order_id INTEGER NOT NULL REFERENCES production_orders(id), pack_spec_id INTEGER NOT NULL REFERENCES pack_specs(id),
    sets_per_pack REAL NOT NULL, boxes_full REAL NOT NULL, partial_sets REAL NOT NULL DEFAULT 0, partial_reason TEXT, sets_total REAL NOT NULL,
    packer_id INTEGER NOT NULL, team_id INTEGER, packaging_json TEXT, packaging_flag INTEGER NOT NULL DEFAULT 0, packaging_note TEXT, note TEXT,
    status TEXT NOT NULL DEFAULT 'cho_nhap' CHECK (status IN ('cho_nhap','da_de_nghi','da_nhap','huy')), receipt_id INTEGER, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS packing_sources (id INTEGER PRIMARY KEY, packing_id INTEGER NOT NULL REFERENCES packings(id), lot_id INTEGER NOT NULL REFERENCES wip_lots(id),
    qty REAL NOT NULL CHECK (qty > 0), performer_id INTEGER, holder_id INTEGER);
  CREATE TABLE IF NOT EXISTS labor_rates (
    id INTEGER PRIMARY KEY, sku_id INTEGER, product_group TEXT, stage_id INTEGER, activity TEXT NOT NULL DEFAULT 'cong_doan' CHECK (activity IN ('cong_doan','dong_hop')),
    basis TEXT NOT NULL DEFAULT 'bo' CHECK (basis IN ('bo','hop')), pack_spec_id INTEGER, unit_price REAL NOT NULL CHECK (unit_price >= 0), note TEXT,
    status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','ngung')), created_by INTEGER NOT NULL, approved_by INTEGER, created_at TEXT NOT NULL, approved_at TEXT);
  CREATE TABLE IF NOT EXISTS labor_entries (
    id INTEGER PRIMARY KEY, source_type TEXT NOT NULL CHECK (source_type IN ('report','packing')), source_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
    order_id INTEGER NOT NULL, stage_id INTEGER, qty REAL NOT NULL, unit TEXT NOT NULL, rate REAL NOT NULL, amount REAL NOT NULL, rate_id INTEGER, work_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','tu_choi')), approved_by INTEGER, approved_at TEXT, note TEXT, created_at TEXT NOT NULL,
    UNIQUE (source_type, source_id, user_id));
  `);
        addColumn(db, "materials", "use_unit", "TEXT");
        addColumn(db, "materials", "conv_factor", "REAL");
        addColumn(db, "boms", "effective_from", "TEXT");
        addColumn(db, "labor_rates", "valid_from", "TEXT");
        addColumn(db, "consumable_cycles", "from_cycle_id", "INTEGER");
        addColumn(db, "consumable_cycles", "confirmed_at", "TEXT");
        addColumn(db, "production_reports", "boxes_done", "REAL");
        addColumn(db, "production_reports", "loose_sets", "REAL");
        for (const [c, d] of [["kind", "TEXT NOT NULL DEFAULT 'khach_hang'"], ["tax_code", "TEXT"], ["address", "TEXT"], ["phone", "TEXT"], ["contact", "TEXT"], ["pay_days", "INTEGER"], ["note", "TEXT"]]) addColumn(db, "customers", c, d);
        addColumn(db, "skus", "kind", "TEXT NOT NULL DEFAULT 'thanh_pham'");
        addColumn(db, "boms", "created_at", "TEXT");
        addColumn(db, "production_orders", "bom_locked_at", "TEXT");
        addColumn(db, "production_orders", "origin_reason", "TEXT");
        addColumn(db, "plan_lines", "contract_code", "TEXT");
        addColumn(db, "plan_lines", "purpose_note", "TEXT");
        addColumn(db, "plan_lines", "brand_id", "INTEGER");
        for (const [c, t] of [
          ["uid", "TEXT"],
          ["short_name", "TEXT"],
          ["logo", "TEXT"],
          ["kind", "TEXT NOT NULL DEFAULT 'noi_bo'"],
          ["owner_type", "TEXT NOT NULL DEFAULT 'cong_ty'"],
          ["owner_name", "TEXT"],
          ["owner_customer_id", "INTEGER"],
          ["manager_id", "INTEGER"],
          ["approval_status", "TEXT NOT NULL DEFAULT 'da_duyet'"],
          ["approved_by", "INTEGER"],
          ["approved_at", "TEXT"],
          ["reject_reason", "TEXT"],
          ["created_by", "INTEGER"],
          ["created_at", "TEXT"],
          ["valid_from", "TEXT"],
          ["valid_to", "TEXT"],
          ["note", "TEXT"],
          ["updated_at", "TEXT"]
        ]) addColumn(db, "brands", c, t);
        db.exec(`UPDATE brands SET uid = 'TH-' || substr('00000' || id, -5) WHERE uid IS NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS ux_brands_uid ON brands(uid);
    CREATE TABLE IF NOT EXISTS brand_partners (id INTEGER PRIMARY KEY, brand_id INTEGER NOT NULL REFERENCES brands(id), customer_id INTEGER NOT NULL REFERENCES customers(id),
      relation TEXT NOT NULL DEFAULT 'duoc_phep' CHECK (relation IN ('so_huu','duoc_phep')), valid_from TEXT, valid_to TEXT, note TEXT, active INTEGER NOT NULL DEFAULT 1,
      created_by INTEGER, created_at TEXT, UNIQUE (brand_id, customer_id));
    CREATE TABLE IF NOT EXISTS brand_docs (id INTEGER PRIMARY KEY, brand_id INTEGER NOT NULL REFERENCES brands(id),
      kind TEXT NOT NULL CHECK (kind IN ('ho_so_dang_ky','van_bang','quyen_su_dung','khac')), number TEXT, issued_date TEXT, expiry_date TEXT, title TEXT NOT NULL,
      url TEXT, data_url TEXT, status TEXT NOT NULL DEFAULT 'hien_hanh' CHECK (status IN ('hien_hanh','can_cap_nhat','an')), created_by INTEGER, created_by_name TEXT, created_at TEXT);
    CREATE TABLE IF NOT EXISTS brand_history (id INTEGER PRIMARY KEY, brand_id INTEGER NOT NULL REFERENCES brands(id), field TEXT NOT NULL, old_value TEXT, new_value TEXT,
      reason TEXT, user_id INTEGER, user_name TEXT, at TEXT NOT NULL);`);
        addColumn(db, "production_orders", "brand_snapshot", "TEXT");
        addColumn(db, "materials", "brand_id", "INTEGER");
        addColumn(db, "customers", "supply_brands", "TEXT");
        addColumn(db, "customers", "supply_products", "TEXT");
        addColumn(db, "customers", "split_from_id", "INTEGER");
        for (const c of db.prepare(`SELECT * FROM customers WHERE kind = 'ca_hai'`).all()) {
          let code = "NCC-" + c.code.replace(/^(KH|NCC)-/, "");
          for (let i = 2, b = code; db.prepare("SELECT 1 FROM customers WHERE code = ?").get(code); i++) code = b + "-" + i;
          const nid = db.prepare(`INSERT INTO customers (code, name, kind, tax_code, address, phone, contact, pay_days, note, active, split_from_id) VALUES (?, ?, 'ncc', ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, c.name, c.tax_code, c.address, c.phone, c.contact, c.pay_days, `T\xE1ch t\u1EEB ${c.code} (tr\u01B0\u1EDBc l\xE0 kh\xE1ch h\xE0ng & nh\xE0 cung c\u1EA5p)`, c.active, c.id).lastInsertRowid;
          db.prepare("UPDATE purchase_orders SET supplier_id = ? WHERE supplier_id = ?").run(nid, c.id);
          db.prepare("UPDATE stock_moves SET supplier_id = ? WHERE supplier_id = ?").run(nid, c.id);
          db.prepare(`UPDATE partner_ledger SET partner_id = ? WHERE partner_id = ? AND side = 'phai_tra'`).run(nid, c.id);
          db.prepare(`UPDATE customers SET kind = 'khach_hang', note = TRIM(COALESCE(note, '') || ' Ph\u1EA7n nh\xE0 cung c\u1EA5p t\xE1ch sang ' || ?) WHERE id = ?`).run(code, c.id);
        }
        addColumn(db, "production_orders", "purpose", "TEXT");
        addColumn(db, "production_orders", "purpose_note", "TEXT");
        db.exec(`UPDATE production_orders SET purpose = COALESCE((SELECT CASE WHEN l.source IN ('kinh_doanh','don_hang','oem','thu_nghiem') THEN l.source ELSE NULL END FROM plan_lines l WHERE l.id = production_orders.plan_line_id),
    CASE WHEN order_type = 'oem' THEN 'oem' ELSE 'kinh_doanh' END) WHERE purpose IS NULL`);
        for (const [c, d] of [["supplier_id", "INTEGER"], ["po_line_id", "INTEGER"], ["doc_date", "TEXT"]]) addColumn(db, "stock_moves", c, d);
        addColumn(db, "stock_moves", "source", "TEXT");
        addColumn(db, "stock_moves", "owner_customer_id", "INTEGER");
        addColumn(db, "fg_receipts", "unit_cost", "REAL");
        db.exec(`
  CREATE TABLE IF NOT EXISTS product_standards (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, sku_id INTEGER NOT NULL REFERENCES skus(id), version INTEGER NOT NULL,
    items_json TEXT NOT NULL, effective_from TEXT, status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','ngung')),
    note TEXT, created_by INTEGER NOT NULL, approved_by INTEGER, created_at TEXT NOT NULL, approved_at TEXT, UNIQUE (sku_id, version));
  CREATE TABLE IF NOT EXISTS npd_projects (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, product_group TEXT, brand_id INTEGER, customer_id INTEGER,
    owner_id INTEGER NOT NULL, stage TEXT NOT NULL DEFAULT 'y_tuong' CHECK (stage IN ('y_tuong','lam_mau','thu_nghiem','cho_duyet','chuyen_san_xuat','dung')),
    target_date TEXT, sku_id INTEGER, note TEXT, created_by INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS npd_events (id INTEGER PRIMARY KEY, project_id INTEGER NOT NULL REFERENCES npd_projects(id), from_stage TEXT, to_stage TEXT, note TEXT, user_id INTEGER NOT NULL, at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS fg_moves (id INTEGER PRIMARY KEY, code TEXT NOT NULL, warehouse_id INTEGER NOT NULL, sku_id INTEGER NOT NULL, qty REAL NOT NULL,
    move_type TEXT NOT NULL CHECK (move_type IN ('giao_hang','chuyen_doi','nhap_mua')), unit_cost REAL, ref_type TEXT, ref_id INTEGER, doc_date TEXT NOT NULL, created_by INTEGER NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS item_conversions (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, sku_id INTEGER NOT NULL, from_warehouse_id INTEGER NOT NULL, qty REAL NOT NULL CHECK (qty > 0),
    unit_value REAL, material_id INTEGER NOT NULL, to_warehouse_id INTEGER NOT NULL, factor REAL NOT NULL DEFAULT 1, to_qty REAL NOT NULL, origin TEXT, reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','tu_choi')), created_by INTEGER NOT NULL, approved_by INTEGER, move_id INTEGER, fg_move_id INTEGER,
    doc_date TEXT NOT NULL, created_at TEXT NOT NULL, approved_at TEXT);
  CREATE TABLE IF NOT EXISTS purchase_requests (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, need_date TEXT, reason TEXT NOT NULL, order_id INTEGER,
    status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','tu_choi','da_dat')), created_by INTEGER NOT NULL, approved_by INTEGER, decided_note TEXT, created_at TEXT NOT NULL, approved_at TEXT);
  CREATE TABLE IF NOT EXISTS purchase_request_lines (id INTEGER PRIMARY KEY, request_id INTEGER NOT NULL REFERENCES purchase_requests(id), material_id INTEGER NOT NULL, qty REAL NOT NULL CHECK (qty > 0), note TEXT);
  CREATE TABLE IF NOT EXISTS purchase_orders (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, supplier_id INTEGER NOT NULL REFERENCES customers(id), request_id INTEGER, order_date TEXT NOT NULL, expected_date TEXT,
    warehouse_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','dang_nhan','da_nhan_du','huy')), note TEXT,
    created_by INTEGER NOT NULL, approved_by INTEGER, created_at TEXT NOT NULL, approved_at TEXT);
  CREATE TABLE IF NOT EXISTS purchase_order_lines (id INTEGER PRIMARY KEY, po_id INTEGER NOT NULL REFERENCES purchase_orders(id), material_id INTEGER NOT NULL, qty REAL NOT NULL CHECK (qty > 0), price REAL NOT NULL CHECK (price >= 0), received_qty REAL NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS deliveries (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, customer_id INTEGER NOT NULL REFERENCES customers(id), contract_ref TEXT, warehouse_id INTEGER NOT NULL, delivery_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'cho_xuat' CHECK (status IN ('cho_xuat','da_giao','da_nghiem_thu','huy')), note TEXT, created_by INTEGER NOT NULL, shipped_by INTEGER, accepted_note TEXT, created_at TEXT NOT NULL, shipped_at TEXT);
  CREATE TABLE IF NOT EXISTS delivery_lines (id INTEGER PRIMARY KEY, delivery_id INTEGER NOT NULL REFERENCES deliveries(id), sku_id INTEGER NOT NULL, qty REAL NOT NULL CHECK (qty > 0), price REAL NOT NULL CHECK (price >= 0));
  CREATE TABLE IF NOT EXISTS partner_ledger (id INTEGER PRIMARY KEY, partner_id INTEGER NOT NULL REFERENCES customers(id), side TEXT NOT NULL CHECK (side IN ('phai_thu','phai_tra')),
    doc_type TEXT NOT NULL, doc_code TEXT NOT NULL, doc_date TEXT NOT NULL, due_date TEXT, amount REAL NOT NULL, note TEXT, source_type TEXT NOT NULL, source_id INTEGER NOT NULL,
    created_by INTEGER NOT NULL, created_at TEXT NOT NULL, UNIQUE (source_type, source_id));
  CREATE TABLE IF NOT EXISTS cost_pools (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, period TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('dien_nuoc','khau_hao','chung','khac')),
    amount REAL NOT NULL CHECK (amount >= 0), basis TEXT NOT NULL DEFAULT 'san_luong' CHECK (basis IN ('san_luong','tien_cong','vat_tu')), note TEXT,
    status TEXT NOT NULL DEFAULT 'chua_phan_bo' CHECK (status IN ('chua_phan_bo','da_phan_bo')), created_by INTEGER NOT NULL, allocated_by INTEGER, created_at TEXT NOT NULL, allocated_at TEXT);
  CREATE TABLE IF NOT EXISTS cost_allocations (id INTEGER PRIMARY KEY, pool_id INTEGER NOT NULL REFERENCES cost_pools(id), order_id INTEGER NOT NULL, basis_value REAL NOT NULL, amount REAL NOT NULL, UNIQUE (pool_id, order_id));
  CREATE TABLE IF NOT EXISTS misa_map (id INTEGER PRIMARY KEY, object_type TEXT NOT NULL, local_code TEXT NOT NULL, misa_code TEXT NOT NULL, note TEXT, updated_by INTEGER, updated_at TEXT, UNIQUE (object_type, local_code));
  CREATE TABLE IF NOT EXISTS misa_batches (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, doc_type TEXT NOT NULL, period TEXT NOT NULL, doc_count INTEGER NOT NULL, created_by INTEGER NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS guides (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, route TEXT NOT NULL, module TEXT NOT NULL, title TEXT NOT NULL, current_version_id INTEGER, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS guide_versions (id INTEGER PRIMARY KEY, guide_id INTEGER NOT NULL REFERENCES guides(id), version INTEGER NOT NULL, function_version TEXT, content_json TEXT NOT NULL, change_note TEXT NOT NULL,
    roles_json TEXT NOT NULL, video_url TEXT, video_status TEXT NOT NULL DEFAULT 'chua_co' CHECK (video_status IN ('chua_co','hien_hanh','can_cap_nhat')),
    status TEXT NOT NULL DEFAULT 'hieu_luc' CHECK (status IN ('hieu_luc','luu_tru')), source TEXT NOT NULL DEFAULT 'nguoi_dung', updated_by INTEGER, updated_by_name TEXT NOT NULL,
    reviewed_by INTEGER, reviewed_at TEXT, created_at TEXT NOT NULL, UNIQUE (guide_id, version));
  CREATE TABLE IF NOT EXISTS change_notices (id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL, important INTEGER NOT NULL DEFAULT 0, guide_code TEXT, route TEXT,
    effective_date TEXT NOT NULL, roles_json TEXT NOT NULL, before_text TEXT NOT NULL, after_text TEXT NOT NULL, how_text TEXT NOT NULL, quiz_json TEXT, created_by INTEGER, created_by_name TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS notice_acks (id INTEGER PRIMARY KEY, notice_id INTEGER NOT NULL REFERENCES change_notices(id), user_id INTEGER NOT NULL, read_at TEXT, quiz_score REAL, quiz_passed_at TEXT, quiz_attempts INTEGER NOT NULL DEFAULT 0,
    retrain_required INTEGER NOT NULL DEFAULT 0, retrain_by INTEGER, retrain_note TEXT, retrain_at TEXT, UNIQUE (notice_id, user_id));
  CREATE TABLE IF NOT EXISTS misa_docs (id INTEGER PRIMARY KEY, doc_type TEXT NOT NULL, doc_code TEXT NOT NULL, period TEXT NOT NULL, batch_id INTEGER,
    status TEXT NOT NULL DEFAULT 'da_chuyen' CHECK (status IN ('da_chuyen','da_doi_chieu','chenh_lech')), amount REAL, note TEXT, updated_by INTEGER, updated_at TEXT, UNIQUE (doc_type, doc_code));
  `);
        addColumn(db, "guides", "kind", "TEXT NOT NULL DEFAULT 'man_hinh'");
        addColumn(db, "guides", "area", "TEXT");
        addColumn(db, "guides", "restricted", "INTEGER NOT NULL DEFAULT 0");
        db.exec(`CREATE TABLE IF NOT EXISTS guide_attachments (id INTEGER PRIMARY KEY, guide_id INTEGER NOT NULL REFERENCES guides(id), kind TEXT NOT NULL CHECK (kind IN ('hinh_anh','video','tai_lieu')),
    title TEXT NOT NULL, url TEXT, data_url TEXT, size INTEGER, status TEXT NOT NULL DEFAULT 'hien_hanh' CHECK (status IN ('hien_hanh','can_cap_nhat','an')), created_by INTEGER, created_by_name TEXT, created_at TEXT NOT NULL)`);
        db.exec(`CREATE TABLE IF NOT EXISTS qty_adjustments (
    id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, target_type TEXT NOT NULL CHECK (target_type IN ('order','plan_line')), target_id INTEGER NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('tang','giam','bo_sung_lenh','doi_han','huy_con_lai')), qty REAL, new_due TEXT, reason TEXT NOT NULL,
    before_json TEXT NOT NULL, checks_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'cho_duyet' CHECK (status IN ('cho_duyet','da_duyet','tu_choi')),
    created_by INTEGER NOT NULL, created_at TEXT NOT NULL, decided_by INTEGER, decided_at TEXT, decision_note TEXT, result_json TEXT)`);
        addColumn(db, "material_requests", "receiver_id", "INTEGER");
        {
          const SI = require_supplier_items();
          SI.schema(db);
          addColumn(db, "purchase_order_lines", "supplier_item_code", "TEXT");
          addColumn(db, "partner_ledger", "material_id", "INTEGER");
          addColumn(db, "partner_ledger", "supplier_item_code", "TEXT");
          SI.buildReview(db);
        }
        require_iqc().schema(db);
        return db;
      }
      module.exports = { openDb };
    }
  });

  // demo/alias-auth.js
  var require_alias_auth = __commonJS({
    "demo/alias-auth.js"(exports, module) {
      module.exports = require_shims().auth;
    }
  });

  // src/wip-core.js
  var require_wip_core = __commonJS({
    "src/wip-core.js"(exports, module) {
      "use strict";
      var { nextCode } = require_stock_core();
      var WIP_MAX_DAYS = 7;
      var TRANSFER_MAX_HOURS = 24;
      var QC_LABEL = { dat: "\u0110\u1EA1t, ch\u1EDD c\xF4ng \u0111o\u1EA1n sau", tam_giu: "T\u1EA1m gi\u1EEF", lam_lai: "L\xE0m l\u1EA1i", loi: "L\u1ED7i ch\u1EDD x\u1EED l\xFD" };
      var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
      var yymm = () => nowIso().slice(2, 7).replace("-", "");
      var code = (db, table, prefix) => nextCode(db, table, `${prefix}-${yymm()}-`);
      function event(db, lotId, action, qty, { ref, reason, user } = {}) {
        db.prepare("INSERT INTO wip_events (lot_id, action, qty, ref, reason, user_id, at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(lotId, action, qty, ref || null, reason || null, user ? user.id : null, nowIso());
      }
      function newLot(db, f, user, why) {
        const c = code(db, "wip_lots", "BTP"), at = f.created_at || nowIso();
        const id = db.prepare(`INSERT INTO wip_lots (phase, performer_id, code, order_id, stage_id, next_stage_id, workshop_id, team_id, holder_id, location, qty, qc_status, status, source_report_id, source_transfer_id, parent_lot_id, customer_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
          f.phase || "cong_doan",
          f.performer_id || f.holder_id || null,
          c,
          f.order_id,
          f.stage_id,
          f.next_stage_id || null,
          f.workshop_id,
          f.team_id || null,
          f.holder_id || null,
          f.location || null,
          f.qty,
          f.qc_status || "dat",
          f.qty > 0 ? "ton" : "het",
          f.source_report_id || null,
          f.source_transfer_id || null,
          f.parent_lot_id || null,
          f.customer_id || null,
          at,
          at
        ).lastInsertRowid;
        event(db, id, "tao_lo", f.qty, { ref: why && why.ref, reason: why && why.reason, user });
        return { id, code: c };
      }
      function setQty(db, lot, qty) {
        db.prepare("UPDATE wip_lots SET qty = ?, status = ?, updated_at = ? WHERE id = ?").run(qty, qty > 0 ? "ton" : "het", nowIso(), lot.id);
      }
      function lotsFromReport(db, reportId, user) {
        const r = db.prepare(`SELECT r.*, s.is_final, s.seq, s.product_group, o.customer_id, o.order_type, o.pack_spec_id FROM production_reports r JOIN stages s ON s.id = r.stage_id
    JOIN production_orders o ON o.id = r.order_id WHERE r.id = ?`).get(reportId);
        if (!r || r.status !== "da_nghiem_thu") return [];
        const made = [];
        const base = {
          order_id: r.order_id,
          stage_id: r.stage_id,
          workshop_id: r.workshop_id,
          team_id: r.team_id,
          holder_id: r.reported_by,
          performer_id: r.reported_by,
          source_report_id: r.id,
          customer_id: r.order_type === "oem" ? r.customer_id : null
        };
        const add = (qc, qty, extra = {}) => {
          if (!(qty > 0) || db.prepare("SELECT 1 FROM wip_lots WHERE source_report_id = ? AND qc_status = ? AND phase = ?").get(r.id, qc, extra.phase || "cong_doan")) return;
          made.push(newLot(db, { ...base, qty, qc_status: qc, ...extra }, user, { ref: r.code }).code);
        };
        if (r.is_final) {
          if (r.pack_spec_id) add("dat", r.qc_pass, { phase: "cho_dong_hop" });
        } else {
          add("dat", r.qc_pass);
          add("loi", r.qc_defect);
        }
        add("lam_lai", r.qty_rework);
        if (r.qty_wip > 0 && !db.prepare(`SELECT 1 FROM wip_events WHERE action = 'tao_lo' AND reason = 'chua_hoan_thien' AND ref = ?`).get(r.code)) {
          const prev = db.prepare("SELECT id FROM stages WHERE product_group = ? AND seq < ? ORDER BY seq DESC LIMIT 1").get(r.product_group, r.seq);
          const c = code(db, "wip_lots", "BTP"), at = nowIso();
          const id = db.prepare(`INSERT INTO wip_lots (phase, performer_id, code, order_id, stage_id, next_stage_id, workshop_id, team_id, holder_id, qty, qc_status, status, customer_id, created_at, updated_at)
      VALUES ('cong_doan', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'dat', 'ton', ?, ?, ?)`).run(r.reported_by, c, r.order_id, prev ? prev.id : r.stage_id, r.stage_id, r.workshop_id, r.team_id, r.reported_by, r.qty_wip, base.customer_id, at, at).lastInsertRowid;
          db.prepare("UPDATE wip_lots SET source_report_id = NULL WHERE id = ?").run(id);
          event(db, id, "tao_lo", r.qty_wip, { ref: r.code, reason: "chua_hoan_thien", user });
          made.push(c);
        }
        return made;
      }
      function consume(db, lot, qty, ref, user) {
        setQty(db, lot, Math.round((lot.qty - qty) * 1e3) / 1e3);
        event(db, lot.id, "tieu_hao", -qty, { ref, user });
      }
      function restoreFromReport(db, report, user) {
        if (!report.input_lot_id || !(report.qty_input > 0) || report.input_restored) return;
        const lot = db.prepare("SELECT * FROM wip_lots WHERE id = ?").get(report.input_lot_id);
        if (!lot) return;
        setQty(db, lot, lot.qty + report.qty_input);
        db.prepare("UPDATE production_reports SET input_restored = 1 WHERE id = ?").run(report.id);
        event(db, lot.id, "hoan_lai", report.qty_input, { ref: report.code, reason: "B\xE1o c\xE1o b\u1ECB tr\u1EA3 l\u1EA1i", user });
      }
      function wipTotals(db, where = "1=1", params = []) {
        const lots = db.prepare(`SELECT COALESCE(SUM(l.qty), 0) qty, COUNT(*) n,
      COALESCE(SUM(CASE WHEN l.qc_status = 'tam_giu' THEN l.qty END), 0) hold, COALESCE(SUM(CASE WHEN l.qc_status = 'lam_lai' THEN l.qty END), 0) rework,
      COALESCE(SUM(CASE WHEN l.qc_status = 'loi' THEN l.qty END), 0) defect,
      COALESCE(SUM(CASE WHEN julianday('now') - julianday(l.created_at) > ${WIP_MAX_DAYS} THEN 1 END), 0) old
    FROM wip_lots l JOIN production_orders o ON o.id = l.order_id WHERE l.status = 'ton' AND ${where}`).get(...params);
        const tr = db.prepare(`SELECT COALESCE(SUM(t.sent_qty), 0) qty, COUNT(*) n FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id JOIN production_orders o ON o.id = l.order_id
    WHERE t.status = 'cho_nhan' AND ${where}`).get(...params);
        const diff = db.prepare(`SELECT COALESCE(SUM(t.diff_qty), 0) qty, COUNT(*) n FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id JOIN production_orders o ON o.id = l.order_id
    WHERE t.diff_status = 'cho_xu_ly' AND ${where}`).get(...params);
        return { lots: lots.n, qty: lots.qty, hold: lots.hold, rework: lots.rework, defect: lots.defect, old: lots.old, transit_qty: tr.qty, transit: tr.n, diff_qty: diff.qty, diff: diff.n };
      }
      module.exports = { WIP_MAX_DAYS, TRANSFER_MAX_HOURS, QC_LABEL, event, newLot, setQty, lotsFromReport, consume, restoreFromReport, wipTotals, code };
    }
  });

  // src/labor-core.js
  var require_labor_core = __commonJS({
    "src/labor-core.js"(exports, module) {
      "use strict";
      var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
      var PACKING_INCLUDED = /* @__PURE__ */ new Set(["theo"]);
      var packingIncluded = (group) => PACKING_INCLUDED.has(group);
      var r0 = (x) => Math.round(x);
      function rateFor(db, { sku_id, product_group, stage_id, activity, pack_spec_id, work_date }) {
        const d = String(work_date || nowIso().slice(0, 10)).replace(/'/g, "");
        const q = `SELECT * FROM labor_rates WHERE status = 'da_duyet' AND COALESCE(valid_from, '0000') <= '${d}' AND activity = ? AND (${activity === "dong_hop" ? "1=1" : "stage_id = ?"})
    AND (pack_spec_id IS NULL OR pack_spec_id = ?) AND %s ORDER BY (pack_spec_id IS NOT NULL) DESC, COALESCE(valid_from, '0000') DESC, id DESC LIMIT 1`;
        const args = activity === "dong_hop" ? [activity] : [activity, stage_id];
        return db.prepare(q.replace("%s", "sku_id = ?")).get(...args, pack_spec_id || -1, sku_id) || db.prepare(q.replace("%s", "sku_id IS NULL AND product_group = ?")).get(...args, pack_spec_id || -1, product_group) || null;
      }
      function insertEntry(db, e) {
        if (db.prepare("SELECT 1 FROM labor_entries WHERE source_type = ? AND source_id = ? AND user_id = ?").get(e.source_type, e.source_id, e.user_id)) return null;
        return db.prepare(`INSERT INTO labor_entries (source_type, source_id, user_id, order_id, stage_id, qty, unit, rate, amount, rate_id, work_date, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(e.source_type, e.source_id, e.user_id, e.order_id, e.stage_id || null, e.qty, e.unit, e.rate, r0(e.qty * e.rate), e.rate_id || null, e.work_date, e.note || null, nowIso()).lastInsertRowid;
      }
      function fromReport(db, reportId) {
        const r = db.prepare(`SELECT r.*, o.sku_id, o.pack_spec_id, k.product_group, k.unit, COALESCE(k.labor_unit, k.unit) AS labor_unit FROM production_reports r
    JOIN production_orders o ON o.id = r.order_id JOIN skus k ON k.id = o.sku_id WHERE r.id = ?`).get(reportId);
        if (!r || r.status !== "da_nghiem_thu" || !(r.qc_pass > 0)) return null;
        const rate = rateFor(db, { sku_id: r.sku_id, product_group: r.product_group, stage_id: r.stage_id, activity: "cong_doan", pack_spec_id: r.pack_spec_id, work_date: r.work_date });
        if (!rate) return null;
        const size = rate.basis === "hop" && rate.pack_spec_id ? (db.prepare("SELECT sets_per_pack FROM pack_specs WHERE id = ?").get(rate.pack_spec_id) || {}).sets_per_pack : null;
        const perUnit = rate.basis === "hop" && size ? rate.unit_price / size : rate.unit_price;
        return insertEntry(db, { source_type: "report", source_id: r.id, user_id: r.reported_by, order_id: r.order_id, stage_id: r.stage_id, qty: r.qc_pass, unit: r.labor_unit, rate: perUnit, rate_id: rate.id, work_date: r.work_date || nowIso().slice(0, 10) });
      }
      function fromPacking(db, packingId) {
        const p = db.prepare(`SELECT p.*, o.sku_id, k.product_group, k.unit FROM packings p JOIN production_orders o ON o.id = p.order_id JOIN skus k ON k.id = o.sku_id WHERE p.id = ?`).get(packingId);
        if (!p || p.status === "huy") return null;
        if (packingIncluded(p.product_group)) return null;
        const rate = rateFor(db, { sku_id: p.sku_id, product_group: p.product_group, activity: "dong_hop", pack_spec_id: p.pack_spec_id });
        if (!rate) return null;
        const qty = rate.basis === "hop" ? p.boxes_full + (p.partial_sets > 0 ? p.partial_sets / p.sets_per_pack : 0) : p.sets_total;
        return insertEntry(db, { source_type: "packing", source_id: p.id, user_id: p.packer_id, order_id: p.order_id, qty: Math.round(qty * 1e3) / 1e3, unit: rate.basis === "hop" ? "h\u1ED9p" : p.unit, rate: rate.unit_price, rate_id: rate.id, work_date: p.created_at.slice(0, 10) });
      }
      module.exports = { rateFor, fromReport, fromPacking, packingIncluded };
    }
  });

  // src/routes/v27.js
  var require_v27 = __commonJS({
    "src/routes/v27.js"(exports, module) {
      "use strict";
      var { can } = require_permissions();
      var { audit } = require_audit();
      var { Denied } = require_approval();
      var { balanceOf, nextCode: coreNextCode } = require_stock_core();
      var C = require_production_core();
      var W = require_wip_core();
      var L = require_labor_core();
      var yymm = () => C.today().slice(2, 7).replace("-", "");
      var nextCode = (db, table, prefix) => coreNextCode(db, table, `${prefix}-${yymm()}-`);
      var r3 = (x) => Math.round(x * 1e3) / 1e3;
      var n = (v) => v === "" || v == null ? 0 : Number(v);
      var CAT_LABEL = { chinh: "Nguy\xEAn v\u1EADt li\u1EC7u ch\xEDnh", phu: "V\u1EADt t\u01B0 ph\u1EE5 ti\xEAu hao", bao_bi: "Bao b\xEC \u0111\xF3ng g\xF3i" };
      var METHOD_LABEL = { dinh_muc: "Theo \u0111\u1ECBnh m\u1EE9c t\u1EEBng b\u1ED9", chu_ky: "Theo chu k\u1EF3 s\u1EED d\u1EE5ng", dong_goi: "Theo s\u1ED1 h\u1ED9p khi \u0111\xF3ng g\xF3i" };
      var PHASE_LABEL = { cong_doan: "\u0110ang \u1EDF c\xF4ng \u0111o\u1EA1n", cho_dong_hop: "\u0110\u1EA1t QC ch\u1EDD \u0111\xF3ng h\u1ED9p" };
      var ABNORMAL_FACTOR = 1.3;
      var DIFF_TOL = 0.05;
      var PACK_TOL = 0.05;
      function ledger(db, orderId, userId) {
        const rec = {};
        for (const r of db.prepare(`SELECT material_id, COALESCE(SUM(COALESCE(received_qty, quantity)), 0) q FROM stock_moves
      WHERE order_id = ? AND receiver_id = ? AND move_type = 'xuat' AND cycle_id IS NULL AND status IN ('da_ky_nhan','nhan_thieu') GROUP BY material_id`).all(orderId, userId)) rec[r.material_id] = { received: r.q };
        for (const r of db.prepare(`SELECT rm.material_id, COALESCE(SUM(rm.used), 0) used, COALESCE(SUM(rm.returned), 0) returned, COALESCE(SUM(rm.loss), 0) loss
      FROM report_materials rm JOIN production_reports p ON p.id = rm.report_id WHERE p.order_id = ? AND p.reported_by = ? AND p.status != 'tra_lai' GROUP BY rm.material_id`).all(orderId, userId))
          Object.assign(rec[r.material_id] = rec[r.material_id] || { received: 0 }, { used: r.used, returned: r.returned, loss: r.loss });
        for (const k of Object.keys(rec)) {
          const x = rec[k];
          x.used = x.used || 0;
          x.returned = x.returned || 0;
          x.loss = x.loss || 0;
          x.balance = r3(x.received - x.used - x.returned);
        }
        return rec;
      }
      function stageNorms(db, o, stageId) {
        const first = (db.prepare("SELECT id FROM stages WHERE product_group = (SELECT product_group FROM skus WHERE id = ?) ORDER BY seq LIMIT 1").get(o.sku_id) || {}).id;
        return C.materialNeeds(db, o, 1).filter((r) => r.basis === "bo" && r.consume_method === "dinh_muc" && r.category !== "bao_bi").filter((r) => {
          const st = db.prepare("SELECT stage_id FROM bom_items WHERE bom_id = ? AND material_id = ?").get(o.bom_id, r.material_id).stage_id;
          return (st || first) === stageId;
        });
      }
      function recordReportMaterials(db, report, o, lines, user, diffNote) {
        const norms = stageNorms(db, o, report.stage_id);
        if (!norms.length && !(lines || []).length) return { lines: [] };
        const led = ledger(db, o.id, report.reported_by);
        const sets = report.quantity + (report.qty_wip || 0) + (report.qty_defect || 0) + (report.qty_rework || 0);
        const given = new Map((lines || []).map((l) => [Number(l.material_id), l]));
        const out = [];
        for (const nm of norms) {
          const l = given.get(nm.material_id);
          const bal = (led[nm.material_id] || {}).balance || 0;
          if (!l && !(bal > 0)) continue;
          const unused = n(l && l.unused), held = n(l && l.held), returned = n(l && l.returned), loss = n(l && l.loss);
          if ([unused, held, returned, loss].some((v) => !(v >= 0))) throw new Denied(400, "BAD_QTY", `S\u1ED1 v\u1EADt t\u01B0 ${nm.code} kh\xF4ng h\u1EE3p l\u1EC7.`);
          const norm = r3(nm.qty_per_unit * sets), tol = r3(Math.max(nm.qty_per_unit * (1 + nm.loss_rate) * sets - norm, norm * DIFF_TOL));
          const used = l ? r3(bal - unused - held - returned) : Math.min(bal, r3(nm.qty_per_unit * (1 + nm.loss_rate) * sets));
          if (used < 0) throw new Denied(409, "OVER_BALANCE", `V\u1EADt t\u01B0 ${nm.code}: s\u1ED1 c\xF2n l\u1EA1i + tr\u1EA3 l\u1EA1i (${r3(unused + held + returned)}) v\u01B0\u1EE3t s\u1ED1 \u0111ang gi\u1EEF trong s\u1ED5 (${bal} ${nm.unit}).`);
          if (loss > used) throw new Denied(400, "BAD_QTY", `Hao h\u1EE5t ${nm.code} kh\xF4ng \u0111\u01B0\u1EE3c l\u1EDBn h\u01A1n s\u1ED1 \u0111\xE3 d\xF9ng.`);
          const diff = r3(used - norm), flagged = Math.abs(diff) > tol + 1e-9 ? 1 : 0;
          out.push({ material_id: nm.material_id, code: nm.code, name: nm.name, unit: nm.unit, unused, held, returned, loss, balance_before: bal, used, norm_use: norm, diff, tolerance: tol, flagged });
        }
        if (out.some((x) => x.flagged) && !String(diffNote || "").trim()) {
          const f = out.find((x) => x.flagged);
          throw new Denied(400, "DIFF_NOTE_REQUIRED", `V\u1EADt t\u01B0 ${f.code} d\xF9ng ${f.used} ${f.unit}, \u0111\u1ECBnh m\u1EE9c ${f.norm_use} cho ${sets} b\u1ED9 (ch\xEAnh ${f.diff}). Ph\u1EA3i nh\u1EADp gi\u1EA3i tr\xECnh ch\xEAnh l\u1EC7ch.`);
        }
        for (const x of out) {
          let mv = null;
          if (x.returned > 0) {
            const src = db.prepare(`SELECT warehouse_id FROM stock_moves WHERE order_id = ? AND receiver_id = ? AND material_id = ? AND move_type = 'xuat' ORDER BY id DESC LIMIT 1`).get(o.id, report.reported_by, x.material_id);
            const keeper = src && (db.prepare("SELECT keeper_id FROM warehouses WHERE id = ?").get(src.warehouse_id) || {}).keeper_id;
            const code = nextCode(db, "stock_moves", "PN");
            mv = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, period, ref, note, created_by, receiver_id, created_at, order_id, source)
        VALUES (?, 'nhap', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'tra_lai_sx')`).run(code, src ? src.warehouse_id : 1, x.material_id, x.returned, C.today().slice(0, 7), report.code, "Tr\u1EA3 l\u1EA1i v\u1EADt t\u01B0 th\u1EEBa sau b\xE1o c\xE1o", report.reported_by, keeper || report.reported_by, C.nowIso(), o.id).lastInsertRowid;
          }
          db.prepare(`INSERT INTO report_materials (report_id, material_id, unused, held, returned, loss, balance_before, used, norm_use, diff, tolerance, flagged, return_move_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(report.id, x.material_id, x.unused, x.held, x.returned, x.loss, x.balance_before, x.used, x.norm_use, x.diff, x.tolerance, x.flagged, mv);
        }
        if (out.length) audit(db, { user, action: "so_vat_tu_bao_cao", objectType: "production_report", objectCode: report.code, changes: out.map((x) => ({ vt: x.code, dung: x.used, dinh_muc: x.norm_use, chenh: x.diff, tra: x.returned })), reason: diffNote || null });
        return { lines: out };
      }
      module.exports = function v27Routes(app, db, { need, idempotent }) {
        const P = require_production_core();
        const ordScope = (ctx) => {
          const p = [], w = [];
          if (ctx.workshopId) {
            w.push("o.workshop_id = ?");
            p.push(ctx.workshopId);
          }
          if (ctx.teamId) {
            w.push("(o.team_id = ? OR o.team_id IN (SELECT id FROM teams WHERE parent_id = ?))");
            p.push(ctx.teamId, ctx.teamId);
          }
          return { sql: w.length ? w.join(" AND ") : "1=1", params: p };
        };
        const getOrder = (ctx, id) => {
          const s = ordScope(ctx);
          const o = db.prepare(`SELECT o.*, k.code AS sku_code, k.name AS sku_name, k.unit, k.product_group FROM production_orders o JOIN skus k ON k.id = o.sku_id WHERE o.id = ? AND ${s.sql}`).get(Number(id), ...s.params);
          if (!o) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y l\u1EC7nh s\u1EA3n xu\u1EA5t trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          return o;
        };
        const isManager = (ctx) => can(ctx, "accept") || can(ctx, "check");
        app.get("/api/production/pack-specs", need("view"), (req, res) => {
          const w = req.query.sku_id ? "WHERE p.sku_id = ?" : "";
          res.json(db.prepare(`SELECT p.*, k.code AS sku_code, k.name AS sku_name, k.unit, (k.default_pack_spec_id = p.id) AS is_default FROM pack_specs p JOIN skus k ON k.id = p.sku_id ${w} ORDER BY k.code, p.sets_per_pack`).all(...w ? [Number(req.query.sku_id)] : []));
        });
        app.post("/api/production/pack-specs", need("manage_catalog"), idempotent((req) => {
          const b = req.body || {}, size = Number(b.sets_per_pack), sku = db.prepare("SELECT * FROM skus WHERE id = ?").get(Number(b.sku_id));
          if (!sku) throw new Denied(400, "BAD_SKU", "Ch\u01B0a ch\u1ECDn s\u1EA3n ph\u1EA9m.");
          if (!(size > 0) || Math.floor(size) !== size) throw new Denied(400, "BAD_QTY", "S\u1ED1 b\u1ED9 m\u1ED7i h\u1ED9p ph\u1EA3i l\xE0 s\u1ED1 nguy\xEAn l\u1EDBn h\u01A1n 0.");
          const code = String(b.code || `H${size}`).trim().toUpperCase();
          if (db.prepare("SELECT 1 FROM pack_specs WHERE sku_id = ? AND code = ?").get(sku.id, code)) throw new Denied(409, "DUPLICATE", `Quy c\xE1ch ${code} \u0111\xE3 c\xF3.`);
          const id = db.prepare("INSERT INTO pack_specs (sku_id, code, name, pack_unit, sets_per_pack) VALUES (?, ?, ?, ?, ?)").run(sku.id, code, String(b.name || `H\u1ED9p ${size} ${sku.unit}`), String(b.pack_unit || "h\u1ED9p"), size).lastInsertRowid;
          if (b.is_default || !sku.default_pack_spec_id) db.prepare("UPDATE skus SET default_pack_spec_id = ? WHERE id = ?").run(id, sku.id);
          audit(db, { user: req.ctx.user, action: "tao_quy_cach", objectType: "sku", objectCode: sku.code, changes: { quy_cach: code, bo_moi_hop: size }, ip: req.ip });
          return { ok: true, id };
        }));
        app.get("/api/production/convert", need("view"), (req, res) => {
          const p = db.prepare("SELECT * FROM pack_specs WHERE id = ?").get(Number(req.query.pack_spec_id));
          if (!p) return res.status(404).json({ error: "Kh\xF4ng c\xF3 quy c\xE1ch \u0111\xF3ng g\xF3i." });
          const sets = req.query.sets != null ? Number(req.query.sets) : Number(req.query.packs || 0) * p.sets_per_pack;
          res.json({ sets, full_packs: Math.floor(sets / p.sets_per_pack), partial_sets: r3(sets % p.sets_per_pack), packs_needed: Math.ceil(sets / p.sets_per_pack), sets_per_pack: p.sets_per_pack, pack_unit: p.pack_unit });
        });
        app.get("/api/production/material-classes", need("view"), (req, res) => {
          res.json({ categories: CAT_LABEL, methods: METHOD_LABEL, materials: db.prepare("SELECT id, code, name, unit, category, consume_method FROM materials WHERE active = 1 ORDER BY category, code").all().map((m) => ({ ...m, category_label: CAT_LABEL[m.category], method_label: METHOD_LABEL[m.consume_method] })) });
        });
        app.get("/api/production/orders/:id/bom", need("view"), (req, res) => {
          let o;
          try {
            o = getOrder(req.ctx, req.params.id);
          } catch (e) {
            return res.status(e.status).json({ error: e.message });
          }
          const size = C.packSize(db, o);
          const rows = C.materialNeeds(db, o, 1, { includeCycle: true }).map((r) => ({
            ...r,
            category_label: CAT_LABEL[r.category],
            method_label: METHOD_LABEL[r.consume_method],
            per_set: r.basis === "bo" ? r.qty_per_unit : size ? r3(r.qty_per_unit / size) : null,
            per_pack: r.basis === "hop" ? r.qty_per_unit : size ? r3(r.qty_per_unit * size) : null,
            stage: (db.prepare("SELECT s.name FROM bom_items bi JOIN stages s ON s.id = bi.stage_id WHERE bi.bom_id = ? AND bi.material_id = ?").get(o.bom_id, r.material_id) || {}).name || null
          }));
          res.json({ order: o.code, unit: o.unit, pack_size: size, items: rows });
        });
        app.get("/api/production/material-ledger", need("view"), (req, res) => {
          let o;
          try {
            o = getOrder(req.ctx, req.query.order_id);
          } catch (e) {
            return res.status(e.status).json({ error: e.message });
          }
          const uid = req.ctx.ownOnly ? req.ctx.user.id : Number(req.query.user_id) || null;
          const users = uid ? [uid] : db.prepare(`SELECT DISTINCT receiver_id u FROM stock_moves WHERE order_id = ? AND move_type = 'xuat' AND cycle_id IS NULL UNION SELECT DISTINCT reported_by FROM production_reports WHERE order_id = ?`).all(o.id, o.id).map((r) => r.u);
          const mat = (id) => db.prepare("SELECT code, name, unit, category FROM materials WHERE id = ?").get(id);
          res.json(users.map((u) => {
            const led = ledger(db, o.id, u);
            const lines = Object.entries(led).map(([mid, x]) => ({ material_id: Number(mid), ...mat(Number(mid)), ...x }));
            return { user_id: u, user_name: (db.prepare("SELECT full_name FROM users WHERE id = ?").get(u) || {}).full_name, lines, unsettled: lines.some((x) => x.balance > 0) };
          }).filter((x) => x.lines.length));
        });
        const cycleRows = (where, params) => db.prepare(`SELECT c.*, m.code AS material_code, m.name AS material_name, m.unit, m.unit_price AS m_price, g.full_name AS giver_name, r.full_name AS receiver_name, t.name AS team_name, w.code AS warehouse_code
    FROM consumable_cycles c JOIN materials m ON m.id = c.material_id JOIN users g ON g.id = c.giver_id JOIN users r ON r.id = c.receiver_id LEFT JOIN teams t ON t.id = c.team_id JOIN warehouses w ON w.id = c.warehouse_id
    WHERE ${where} ORDER BY c.id DESC`).all(...params);
        const avgRate = (materialId, exceptId) => {
          const r = db.prepare(`SELECT SUM(consumed_qty) c, SUM(output_qty) o, COUNT(*) n FROM consumable_cycles WHERE material_id = ? AND status = 'da_ket_thuc' AND output_qty > 0 AND id != ?`).get(materialId, exceptId || -1);
          return r.n ? { rate: r.c / r.o, cycles: r.n } : null;
        };
        app.get("/api/production/consumable-cycles", need("view"), (req, res) => {
          const w = ["1=1"], p = [];
          if (req.ctx.ownOnly) {
            w.push("(c.receiver_id = ? OR c.giver_id = ?)");
            p.push(req.ctx.user.id, req.ctx.user.id);
          }
          if (req.ctx.teamId) {
            w.push("(c.team_id = ? OR c.team_id IS NULL)");
            p.push(req.ctx.teamId);
          }
          if (req.ctx.warehouseId) {
            w.push("c.warehouse_id = ?");
            p.push(req.ctx.warehouseId);
          }
          if (req.query.material_id) {
            w.push("c.material_id = ?");
            p.push(Number(req.query.material_id));
          }
          if (req.query.status) {
            w.push("c.status = ?");
            p.push(req.query.status);
          }
          const rows = cycleRows(w.join(" AND "), p).map((c) => {
            const a = avgRate(c.material_id, c.status === "da_ket_thuc" ? c.id : null);
            const x = {
              ...c,
              avg_rate: a ? r3(a.rate) : null,
              held_qty: c.status === "dang_dung" ? r3(c.issued_qty + c.carry_in) : null,
              need_confirm: c.status === "dang_dung" && c.from_cycle_id && !c.confirmed_at,
              can_confirm: c.status === "dang_dung" && c.from_cycle_id && !c.confirmed_at && c.receiver_id === req.ctx.user.id,
              can_close: c.status === "dang_dung" && (!c.from_cycle_id || c.confirmed_at) && (c.receiver_id === req.ctx.user.id || isManager(req.ctx)),
              status_label: c.status === "dang_dung" ? "\u0110ang s\u1EED d\u1EE5ng" : "\u0110\xE3 k\u1EBFt th\xFAc"
            };
            if (req.ctx.sensitive && c.m_price != null && c.rate_per_unit != null) x.cost_per_unit = Math.round(c.rate_per_unit * c.m_price * 100) / 100;
            delete x.m_price;
            return x;
          });
          const summary = db.prepare(`SELECT c.material_id, m.code, m.name, m.unit, m.unit_price, COUNT(*) cycles, SUM(c.consumed_qty) consumed, SUM(c.output_qty) output, SUM(c.abnormal) abnormal
      FROM consumable_cycles c JOIN materials m ON m.id = c.material_id WHERE c.status = 'da_ket_thuc' GROUP BY c.material_id`).all().map((s) => {
            const x = {
              material_id: s.material_id,
              code: s.code,
              name: s.name,
              unit: s.unit,
              cycles: s.cycles,
              consumed: r3(s.consumed || 0),
              output: s.output || 0,
              abnormal: s.abnormal,
              rate_per_unit: s.output ? r3(s.consumed / s.output) : null,
              norm_status: !s.output ? "chua_xac_dinh" : s.cycles < 3 ? "tam_tinh" : "du_du_lieu"
            };
            x.norm_label = { chua_xac_dinh: "Ch\u01B0a x\xE1c \u0111\u1ECBnh", tam_tinh: "T\u1EA1m t\xEDnh", du_du_lieu: "\u0110\u1EC1 xu\u1EA5t \u0111\u1ECBnh m\u1EE9c" }[x.norm_status];
            if (req.ctx.sensitive && s.unit_price != null && x.rate_per_unit != null) x.cost_per_unit = Math.round(x.rate_per_unit * s.unit_price * 100) / 100;
            return x;
          });
          for (const m of db.prepare(`SELECT id, code, name, unit FROM materials WHERE active = 1 AND consume_method = 'chu_ky'`).all())
            if (!summary.some((s) => s.material_id === m.id)) summary.push({ material_id: m.id, code: m.code, name: m.name, unit: m.unit, cycles: 0, consumed: 0, output: 0, abnormal: 0, rate_per_unit: null, norm_status: "chua_xac_dinh", norm_label: "Ch\u01B0a x\xE1c \u0111\u1ECBnh" });
          res.json({ rows, summary, materials: db.prepare(`SELECT id, code, name, unit FROM materials WHERE active = 1 AND consume_method = 'chu_ky' ORDER BY code`).all() });
        });
        app.post("/api/production/consumable-cycles", need("stock"), idempotent((req) => {
          const b = req.body || {}, ctx = req.ctx;
          const m = db.prepare("SELECT * FROM materials WHERE id = ?").get(Number(b.material_id));
          if (!m || m.consume_method !== "chu_ky") throw new Denied(400, "NOT_CYCLE_MATERIAL", "Ch\u1EC9 c\u1EA5p theo chu k\u1EF3 cho v\u1EADt t\u01B0 ph\u1EE5 ti\xEAu hao (keo, d\xE2y d\xF9\u2026).");
          const qty = Number(b.qty), recv = Number(b.receiver_id);
          if (!(qty > 0)) throw new Denied(400, "BAD_QTY", "S\u1ED1 l\u01B0\u1EE3ng c\u1EA5p ph\u1EA3i l\u1EDBn h\u01A1n 0.");
          if (!recv || recv === ctx.user.id || !db.prepare("SELECT 1 FROM users WHERE id = ? AND active = 1").get(recv)) throw new Denied(400, "BAD_RECEIVER", "Ng\u01B0\u1EDDi nh\u1EADn ph\u1EA3i l\xE0 ng\u01B0\u1EDDi kh\xE1c ng\u01B0\u1EDDi c\u1EA5p.");
          const wh = Number(b.warehouse_id) || ctx.warehouseId || (db.prepare(`SELECT id FROM warehouses WHERE active = 1 AND function = 'vat_tu' ORDER BY id LIMIT 1`).get() || {}).id;
          if (ctx.warehouseId && wh !== ctx.warehouseId) throw new Denied(403, "OUT_OF_SCOPE", "Th\u1EE7 kho ch\u1EC9 c\u1EA5p t\u1EEB kho m\xECnh ph\u1EE5 tr\xE1ch.");
          const bal = balanceOf(db, wh, m.id);
          if (qty > bal.available) throw new Denied(409, "INSUFFICIENT_STOCK", `T\u1ED3n kh\u1EA3 d\u1EE5ng ${m.code} ch\u1EC9 c\xF2n ${r3(bal.available)} ${m.unit}.`);
          if (db.prepare(`SELECT 1 FROM consumable_cycles WHERE material_id = ? AND receiver_id = ? AND status = 'dang_dung'`).get(m.id, recv)) throw new Denied(409, "CYCLE_OPEN", `Ng\u01B0\u1EDDi nh\u1EADn \u0111ang c\xF3 chu k\u1EF3 ${m.code} ch\u01B0a k\u1EBFt th\xFAc. K\u1EBFt th\xFAc chu k\u1EF3 c\u0169 (chuy\u1EC3n s\u1ED1 c\xF2n l\u1EA1i sang chu k\u1EF3 m\u1EDBi) tr\u01B0\u1EDBc khi c\u1EA5p ti\u1EBFp.`);
          const code = nextCode(db, "consumable_cycles", "CKVT"), at = C.nowIso(), start = b.start_date || C.today();
          const cid = db.prepare(`INSERT INTO consumable_cycles (code, material_id, lot_no, warehouse_id, issued_qty, giver_id, receiver_id, team_id, start_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, m.id, b.lot_no || null, wh, qty, ctx.user.id, recv, Number(b.team_id) || null, start, at).lastInsertRowid;
          const mc = nextCode(db, "stock_moves", "PX");
          const mv = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, note, created_by, receiver_id, created_at, lot_no, cycle_id)
      VALUES (?, 'xuat', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(mc, wh, m.id, qty, m.unit_price, start.slice(0, 7), code, "C\u1EA5p v\u1EADt t\u01B0 ph\u1EE5 theo chu k\u1EF3", ctx.user.id, recv, at, b.lot_no || null, cid).lastInsertRowid;
          require_iqc().allocate(db, mv);
          db.prepare("UPDATE consumable_cycles SET move_id = ? WHERE id = ?").run(mv, cid);
          audit(db, { user: ctx.user, action: "cap_vat_tu_chu_ky", objectType: "consumable_cycle", objectCode: code, changes: { vat_tu: m.code, so_luong: qty, nguoi_nhan: recv, phieu: mc }, ip: req.ip });
          return { ok: true, code, move_code: mc };
        }));
        const cycleOutput = (c, end) => db.prepare(`SELECT COALESCE(SUM(qc_pass), 0) v FROM production_reports WHERE status = 'da_nghiem_thu' AND work_date BETWEEN ? AND ? AND ${c.team_id ? "team_id = ?" : "reported_by = ?"}`).get(c.start_date, end, c.team_id || c.receiver_id).v;
        app.get("/api/production/consumable-cycles/:id/preview", need("view"), (req, res) => {
          const c = db.prepare("SELECT * FROM consumable_cycles WHERE id = ?").get(Number(req.params.id));
          if (!c) return res.status(404).json({ error: "Kh\xF4ng c\xF3 chu k\u1EF3." });
          res.json({ output_qty: cycleOutput(c, req.query.end_date || C.today()), avg_rate: (avgRate(c.material_id) || {}).rate || null });
        });
        app.post("/api/production/consumable-cycles/:id/close", need("view"), idempotent((req) => {
          const b = req.body || {}, ctx = req.ctx;
          const c = db.prepare("SELECT c.*, m.code AS mcode, m.unit, m.unit_price FROM consumable_cycles c JOIN materials m ON m.id = c.material_id WHERE c.id = ?").get(Number(req.params.id));
          if (!c) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 chu k\u1EF3 v\u1EADt t\u01B0.");
          if (c.status !== "dang_dung") throw new Denied(409, "INVALID_STATE", "Chu k\u1EF3 \u0111\xE3 k\u1EBFt th\xFAc.");
          if (c.receiver_id !== ctx.user.id && !isManager(ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 ng\u01B0\u1EDDi nh\u1EADn ho\u1EB7c qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c k\u1EBFt th\xFAc chu k\u1EF3.");
          const mv = db.prepare("SELECT status FROM stock_moves WHERE id = ?").get(c.move_id);
          if (mv && mv.status === "cho_ky_nhan" || c.from_cycle_id && !c.confirmed_at) throw new Denied(409, "NOT_SIGNED", "Ng\u01B0\u1EDDi nh\u1EADn ch\u01B0a k\xFD nh\u1EADn / x\xE1c nh\u1EADn b\xE0n giao, ch\u01B0a k\u1EBFt th\xFAc \u0111\u01B0\u1EE3c chu k\u1EF3.");
          const handTo = Number(b.handover_to) || null;
          if (handTo && (handTo === c.receiver_id || !db.prepare("SELECT 1 FROM users WHERE id = ? AND active = 1").get(handTo))) throw new Denied(400, "BAD_RECEIVER", "Ng\u01B0\u1EDDi nh\u1EADn b\xE0n giao ph\u1EA3i l\xE0 ng\u01B0\u1EDDi kh\xE1c.");
          if (handTo && db.prepare(`SELECT 1 FROM consumable_cycles WHERE material_id = ? AND receiver_id = ? AND status = 'dang_dung'`).get(c.material_id, handTo)) throw new Denied(409, "CYCLE_OPEN", "Ng\u01B0\u1EDDi nh\u1EADn b\xE0n giao \u0111ang c\xF3 chu k\u1EF3 v\u1EADt t\u01B0 n\xE0y ch\u01B0a k\u1EBFt th\xFAc.");
          const end = b.end_date || C.today();
          if (end < c.start_date) throw new Denied(400, "BAD_DATE", "Ng\xE0y k\u1EBFt th\xFAc ph\u1EA3i sau ng\xE0y b\u1EAFt \u0111\u1EA7u.");
          const remaining = n(b.remaining_qty), returned = n(b.returned_qty), held = c.issued_qty + c.carry_in;
          if (!(remaining >= 0) || !(returned >= 0) || remaining + returned > held + 1e-9) throw new Denied(400, "BAD_QTY", `C\xF2n l\u1EA1i + tr\u1EA3 l\u1EA1i kh\xF4ng \u0111\u01B0\u1EE3c v\u01B0\u1EE3t s\u1ED1 \u0111\xE3 nh\u1EADn (${held} ${c.unit}).`);
          const output = b.output_qty == null || b.output_qty === "" ? cycleOutput(c, end) : Number(b.output_qty);
          if (!(output >= 0)) throw new Denied(400, "BAD_QTY", "S\u1EA3n l\u01B0\u1EE3ng c\u1EE7a chu k\u1EF3 kh\xF4ng h\u1EE3p l\u1EC7.");
          const consumed = r3(held - remaining - returned), rate = output > 0 ? consumed / output : null;
          const avg = avgRate(c.material_id, c.id);
          const abnormal = output === 0 && consumed > 0 || avg && rate != null && rate > avg.rate * ABNORMAL_FACTOR ? 1 : 0;
          const reason = String(b.abnormal_reason || "").trim();
          if (abnormal && !reason) throw new Denied(400, "ABNORMAL_REASON_REQUIRED", output === 0 ? "Chu k\u1EF3 c\xF3 ti\xEAu hao nh\u01B0ng ch\u01B0a c\xF3 s\u1EA3n l\u01B0\u1EE3ng: ph\u1EA3i ghi l\xFD do." : `Ti\xEAu hao ${r3(rate)} ${c.unit}/b\u1ED9 cao h\u01A1n b\xECnh qu\xE2n ${r3(avg.rate)} (v\u01B0\u1EE3t ${Math.round((ABNORMAL_FACTOR - 1) * 100)}%): ph\u1EA3i ghi l\xFD do b\u1EA5t th\u01B0\u1EDDng.`);
          let retMove = null;
          if (returned > 0) {
            const keeper = (db.prepare("SELECT keeper_id FROM warehouses WHERE id = ?").get(c.warehouse_id) || {}).keeper_id || c.giver_id;
            retMove = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, period, ref, note, created_by, receiver_id, created_at, cycle_id, source)
        VALUES (?, 'nhap', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'tra_lai_sx')`).run(nextCode(db, "stock_moves", "PN"), c.warehouse_id, c.material_id, returned, end.slice(0, 7), c.code, "Tr\u1EA3 l\u1EA1i v\u1EADt t\u01B0 ph\u1EE5 cu\u1ED1i chu k\u1EF3", ctx.user.id, keeper, C.nowIso(), c.id).lastInsertRowid;
          }
          db.prepare(`UPDATE consumable_cycles SET status = 'da_ket_thuc', end_date = ?, remaining_qty = ?, returned_qty = ?, output_qty = ?, output_note = ?, consumed_qty = ?, rate_per_unit = ?, abnormal = ?, abnormal_reason = ?, return_move_id = ?, closed_by = ?, closed_at = ?, carried_out = ? WHERE id = ?`).run(end, remaining, returned, output, b.output_qty == null || b.output_qty === "" ? "T\u1EF1 t\xEDnh t\u1EEB s\u1EA3n l\u01B0\u1EE3ng \u0111\u1EA1t QC" : b.output_note || "Nh\u1EADp tay", consumed, rate, abnormal, reason || null, retMove, ctx.user.id, C.nowIso(), remaining > 0 && b.carry_over !== false ? 1 : 0, c.id);
          let next = null;
          if (remaining > 0 && b.carry_over !== false) {
            next = nextCode(db, "consumable_cycles", "CKVT");
            db.prepare(`INSERT INTO consumable_cycles (code, material_id, lot_no, warehouse_id, issued_qty, carry_in, giver_id, receiver_id, team_id, start_date, created_at, from_cycle_id, confirmed_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`).run(next, c.material_id, c.lot_no, c.warehouse_id, remaining, handTo ? c.receiver_id : c.giver_id, handTo || c.receiver_id, c.team_id, end, C.nowIso(), c.id, handTo ? null : C.nowIso());
          }
          audit(db, { user: ctx.user, action: "ket_thuc_chu_ky", objectType: "consumable_cycle", objectCode: c.code, changes: { tieu_hao: consumed, san_luong: output, dinh_muc_thuc_te: rate && r3(rate), con_lai: remaining, tra_lai: returned, chu_ky_moi: next }, reason: reason || null, ip: req.ip });
          return { ok: true, consumed, output, rate_per_unit: rate && r3(rate), abnormal: !!abnormal, next_cycle: next };
        }));
        app.post("/api/production/consumable-cycles/:id/confirm", need("view"), idempotent((req) => {
          const c = db.prepare("SELECT * FROM consumable_cycles WHERE id = ?").get(Number(req.params.id));
          if (!c || c.status !== "dang_dung" || !c.from_cycle_id || c.confirmed_at) throw new Denied(409, "INVALID_STATE", "Kh\xF4ng c\xF3 b\xE0n giao ch\u1EDD x\xE1c nh\u1EADn.");
          if (c.receiver_id !== req.ctx.user.id) throw new Denied(403, "NOT_RECEIVER", "Ch\u1EC9 ng\u01B0\u1EDDi nh\u1EADn b\xE0n giao \u0111\u01B0\u1EE3c x\xE1c nh\u1EADn.");
          db.prepare("UPDATE consumable_cycles SET confirmed_at = ? WHERE id = ?").run(C.nowIso(), c.id);
          audit(db, { user: req.ctx.user, action: "xac_nhan_ban_giao_vat_tu", objectType: "consumable_cycle", objectCode: c.code, changes: { so_luong: c.carry_in }, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/production/wip-phases", need("view"), (req, res) => {
          const s = ordScope(req.ctx), own = req.ctx.ownOnly ? Number(req.ctx.user.id) : null;
          const v = (sql, ...p) => db.prepare(sql).get(...s.params, ...p).v || 0;
          const lotOwn = own ? ` AND (l.holder_id = ${own} OR l.performer_id = ${own})` : "";
          res.json({
            cong_doan: v(`SELECT SUM(l.qty) v FROM wip_lots l JOIN production_orders o ON o.id = l.order_id WHERE ${s.sql} AND l.status = 'ton' AND l.phase = 'cong_doan'${lotOwn}`),
            cho_qc: v(`SELECT SUM(r.quantity) v FROM production_reports r JOIN production_orders o ON o.id = r.order_id WHERE ${s.sql} AND r.status = 'cho_nghiem_thu'${own ? ` AND r.reported_by = ${own}` : ""}`),
            cho_dong_hop: v(`SELECT SUM(l.qty) v FROM wip_lots l JOIN production_orders o ON o.id = l.order_id WHERE ${s.sql} AND l.status = 'ton' AND l.phase = 'cho_dong_hop'${lotOwn}`),
            cho_nhap: v(`SELECT SUM(k.sets_total) v FROM packings k JOIN production_orders o ON o.id = k.order_id WHERE ${s.sql} AND k.status IN ('cho_nhap','da_de_nghi')${own ? ` AND k.packer_id = ${own}` : ""}`),
            orders: db.prepare(`SELECT o.id, o.code, k.name AS sku_name, k.unit, ps.name AS spec_name, ps.sets_per_pack, SUM(l.qty) qty FROM wip_lots l JOIN production_orders o ON o.id = l.order_id JOIN skus k ON k.id = o.sku_id JOIN pack_specs ps ON ps.id = o.pack_spec_id
        WHERE ${s.sql} AND l.status = 'ton' AND l.phase = 'cho_dong_hop' GROUP BY o.id ORDER BY o.code`).all(...s.params)
          });
        });
        app.post("/api/production/wip-lots/:id/carry", need("view"), idempotent((req) => {
          const b = req.body || {}, l = db.prepare("SELECT * FROM wip_lots WHERE id = ?").get(Number(req.params.id));
          if (!l || l.status !== "ton") throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 l\xF4 b\xE1n th\xE0nh ph\u1EA9m \u0111ang t\u1ED3n.");
          if (l.holder_id !== req.ctx.user.id && !isManager(req.ctx)) throw new Denied(403, "NOT_HOLDER", "Ch\u1EC9 ng\u01B0\u1EDDi \u0111ang gi\u1EEF ho\u1EB7c qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c chuy\u1EC3n ca.");
          if (!b.carry_date || b.carry_date < C.today()) throw new Denied(400, "BAD_DATE", "Ng\xE0y l\xE0m ti\u1EBFp ph\u1EA3i t\u1EEB h\xF4m nay tr\u1EDF \u0111i.");
          db.prepare("UPDATE wip_lots SET carry_date = ?, carry_shift = ?, updated_at = ? WHERE id = ?").run(b.carry_date, b.carry_shift || null, C.nowIso(), l.id);
          W.event(db, l.id, "chuyen_ca", 0, { ref: `${b.carry_date}${b.carry_shift ? " " + b.carry_shift : ""}`, reason: b.note || "L\xE0m ti\u1EBFp ca/ng\xE0y sau", user: req.ctx.user });
          return { ok: true };
        }));
        app.get("/api/production/orders/:id/pack-sources", need("view"), (req, res) => {
          let o;
          try {
            o = getOrder(req.ctx, req.params.id);
          } catch (e) {
            return res.status(e.status).json({ error: e.message });
          }
          const spec = o.pack_spec_id ? db.prepare("SELECT * FROM pack_specs WHERE id = ?").get(o.pack_spec_id) : null;
          const lots = db.prepare(`SELECT l.id, l.code, l.qty, l.qc_status, l.created_at, l.customer_id, p.full_name AS performer_name, h.full_name AS holder_name, s.name AS stage_name, l.performer_id, l.holder_id
      FROM wip_lots l LEFT JOIN users p ON p.id = l.performer_id LEFT JOIN users h ON h.id = l.holder_id JOIN stages s ON s.id = l.stage_id
      WHERE l.order_id = ? AND l.status = 'ton' AND l.phase = 'cho_dong_hop' ORDER BY l.id`).all(o.id);
          const total = lots.reduce((a, x) => a + x.qty, 0);
          const fullOnly = L.packingIncluded((db.prepare("SELECT product_group FROM skus WHERE id = ?").get(o.sku_id) || {}).product_group);
          const packaging = spec ? C.materialNeeds(db, o, 0, { packs: 1 }).filter((r) => r.basis === "hop").map((r) => ({ material_id: r.material_id, code: r.code, name: r.name, unit: r.unit, per_pack: r.qty_per_unit })) : [];
          res.json({ order: o.code, unit: o.unit, spec, lots, total, full_only: fullOnly, full_packs: spec ? Math.floor(total / spec.sets_per_pack) : 0, left_sets: spec ? r3(total % spec.sets_per_pack) : total, packaging });
        });
        app.get("/api/production/packings", need("view"), (req, res) => {
          const s = ordScope(req.ctx), w = [s.sql], p = [...s.params];
          if (req.ctx.ownOnly) {
            w.push("k.packer_id = ?");
            p.push(req.ctx.user.id);
          }
          if (req.query.order_id) {
            w.push("k.order_id = ?");
            p.push(Number(req.query.order_id));
          }
          if (req.query.status) {
            w.push("k.status = ?");
            p.push(req.query.status);
          }
          const rows = db.prepare(`SELECT k.*, o.code AS order_code, sk.name AS sku_name, sk.unit, ps.name AS spec_name, ps.pack_unit, u.full_name AS packer_name, f.code AS receipt_code
      FROM packings k JOIN production_orders o ON o.id = k.order_id JOIN skus sk ON sk.id = o.sku_id JOIN pack_specs ps ON ps.id = k.pack_spec_id JOIN users u ON u.id = k.packer_id LEFT JOIN fg_receipts f ON f.id = k.receipt_id
      WHERE ${w.join(" AND ")} ORDER BY k.id DESC LIMIT 300`).all(...p);
          const src = db.prepare(`SELECT ps.*, l.code AS lot_code, u.full_name AS performer_name FROM packing_sources ps JOIN wip_lots l ON l.id = ps.lot_id LEFT JOIN users u ON u.id = ps.performer_id WHERE ps.packing_id = ?`);
          const ST = { cho_nhap: "Ch\u1EDD \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho", da_de_nghi: "\u0110\xE3 \u0111\u1EC1 ngh\u1ECB nh\u1EADp", da_nhap: "\u0110\xE3 nh\u1EADp kho", huy: "\u0110\xE3 h\u1EE7y" };
          res.json(rows.map((r) => ({ ...r, packaging: r.packaging_json ? JSON.parse(r.packaging_json) : [], sources: src.all(r.id), status_label: ST[r.status] })));
        });
        app.post("/api/production/packings", need("create"), idempotent((req) => {
          const b = req.body || {}, ctx = req.ctx, o = getOrder(ctx, b.order_id);
          if (!o.pack_spec_id) throw new Denied(400, "NO_PACK_SPEC", `L\u1EC7nh ${o.code} kh\xF4ng c\xF3 quy c\xE1ch \u0111\xF3ng g\xF3i.`);
          if (!["dang_san_xuat", "cho_qc", "cho_nhap_kho"].includes(o.status)) throw new Denied(409, "INVALID_STATE", `L\u1EC7nh ${o.code} kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i \u0111\xF3ng h\u1ED9p.`);
          const spec = db.prepare("SELECT * FROM pack_specs WHERE id = ?").get(o.pack_spec_id), size = spec.sets_per_pack;
          const boxes = Number(b.boxes_full || 0), partial = Number(b.partial_sets || 0);
          if (!(boxes >= 0) || Math.floor(boxes) !== boxes || !(partial >= 0) || partial >= size) throw new Denied(400, "BAD_QTY", `S\u1ED1 h\u1ED9p ph\u1EA3i l\xE0 s\u1ED1 nguy\xEAn; b\u1ED9 l\u1EBB ph\u1EA3i nh\u1ECF h\u01A1n ${size}.`);
          if (boxes + partial <= 0) throw new Denied(400, "BAD_QTY", "Ch\u01B0a nh\u1EADp s\u1ED1 h\u1ED9p \u0111\xF3ng.");
          const grp = (db.prepare("SELECT product_group FROM skus WHERE id = ?").get(o.sku_id) || {}).product_group;
          if (partial > 0 && L.packingIncluded(grp)) throw new Denied(409, "PARTIAL_BOX_NOT_ALLOWED", `Th\u1EBBo ch\u1EC9 \u0111\xF3ng h\u1ED9p \u0111\u1EE7 ${size} b\u1ED9. ${partial} b\u1ED9 l\u1EBB gi\u1EEF \u1EDF m\u1EE5c b\u1ED9 l\u1EBB ch\u1EDD gh\xE9p h\u1ED9p, kh\xF4ng nh\u1EADp kho b\xE1n.`);
          if (partial > 0 && !String(b.partial_reason || "").trim()) throw new Denied(400, "PARTIAL_REASON_REQUIRED", "H\u1ED9p l\u1EBB (ch\u01B0a \u0111\u1EE7 b\u1ED9) ph\u1EA3i ghi l\xFD do, v\xED d\u1EE5 cu\u1ED1i l\u1EC7nh.");
          const sets = boxes * size + partial;
          let sources = Array.isArray(b.sources) && b.sources.length ? b.sources.map((x) => ({ lot_id: Number(x.lot_id), qty: Number(x.qty) })) : null;
          if (!sources) {
            let left = sets;
            sources = [];
            for (const l of db.prepare(`SELECT id, qty FROM wip_lots WHERE order_id = ? AND status = 'ton' AND phase = 'cho_dong_hop' AND qc_status = 'dat' ORDER BY id`).all(o.id)) {
              if (left <= 0) break;
              const q = Math.min(left, l.qty);
              sources.push({ lot_id: l.id, qty: q });
              left = r3(left - q);
            }
          }
          const lots = sources.map((x) => ({ ...x, lot: db.prepare("SELECT * FROM wip_lots WHERE id = ?").get(x.lot_id) }));
          for (const x of lots) {
            if (!x.lot || x.lot.order_id !== o.id) throw new Denied(400, "INCOMPATIBLE_LOT", "Ch\u1EC9 gom b\u1ED9 c\xF9ng l\u1EC7nh, c\xF9ng SKU, c\xF9ng quy c\xE1ch, c\xF9ng ch\u1EE7 h\xE0ng.");
            if (x.lot.phase !== "cho_dong_hop" || x.lot.qc_status !== "dat" || x.lot.status !== "ton") throw new Denied(409, "LOT_NOT_PASSED", `L\xF4 ${x.lot.code} ch\u01B0a \u1EDF tr\u1EA1ng th\xE1i \u0111\u1EA1t QC ch\u1EDD \u0111\xF3ng h\u1ED9p.`);
            if (!(x.qty > 0) || x.qty > x.lot.qty) throw new Denied(409, "OVER_LOT", `L\xF4 ${x.lot.code} ch\u1EC9 c\xF2n ${x.lot.qty}.`);
          }
          const srcTotal = r3(lots.reduce((a, x) => a + x.qty, 0));
          if (srcTotal !== sets) throw new Denied(409, "SET_BOX_MISMATCH", `S\u1ED1 b\u1ED9 l\u1EA5y t\u1EEB c\xE1c l\xF4 (${srcTotal}) kh\xF4ng kh\u1EDBp s\u1ED1 h\u1ED9p \xD7 ${size} + b\u1ED9 l\u1EBB (${sets}).`);
          const packsUsed = boxes + (partial > 0 ? 1 : 0);
          const expected = C.materialNeeds(db, o, 0, { packs: packsUsed }).filter((r) => r.basis === "hop");
          const given = new Map((Array.isArray(b.packaging) ? b.packaging : []).map((x) => [Number(x.material_id), Number(x.qty)]));
          const packaging = expected.map((r) => {
            const used = given.has(r.material_id) ? given.get(r.material_id) : r.need;
            return { material_id: r.material_id, code: r.code, unit: r.unit, expected: r.need, used, diff: r3(used - r.need) };
          });
          const pflag = packaging.some((x) => Math.abs(x.diff) > Math.max(1, x.expected * PACK_TOL)) ? 1 : 0;
          if (pflag && !String(b.packaging_note || "").trim()) throw new Denied(400, "PACKAGING_NOTE_REQUIRED", "Bao b\xEC d\xF9ng l\u1EC7ch so v\u1EDBi s\u1ED1 h\u1ED9p \u0111\xF3ng: ph\u1EA3i ghi gi\u1EA3i tr\xECnh.");
          const code = nextCode(db, "packings", "DH");
          const pid = db.prepare(`INSERT INTO packings (code, order_id, pack_spec_id, sets_per_pack, boxes_full, partial_sets, partial_reason, sets_total, packer_id, team_id, packaging_json, packaging_flag, packaging_note, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, o.id, spec.id, size, boxes, partial, partial > 0 ? String(b.partial_reason) : null, sets, ctx.user.id, o.team_id, JSON.stringify(packaging), pflag, b.packaging_note || null, b.note || null, C.nowIso()).lastInsertRowid;
          for (const x of lots) {
            db.prepare("INSERT INTO packing_sources (packing_id, lot_id, qty, performer_id, holder_id) VALUES (?, ?, ?, ?, ?)").run(pid, x.lot.id, x.qty, x.lot.performer_id, x.lot.holder_id);
            W.consume(db, x.lot, x.qty, code, ctx.user);
          }
          const lab = L.fromPacking(db, pid);
          audit(db, { user: ctx.user, action: "dong_hop", objectType: "production_order", objectCode: o.code, changes: { phieu: code, hop: boxes, bo_le: partial, tong_bo: sets, lo: lots.map((x) => `${x.lot.code}:${x.qty}`), bao_bi_lech: pflag }, reason: b.partial_reason || b.packaging_note || null, ip: req.ip });
          C.advance(db, o.id, ctx.user);
          return { ok: true, code, sets, packs: packsUsed, labor_entry: lab };
        }));
        app.post("/api/production/packings/:id/cancel", need("accept"), idempotent((req) => {
          const k = db.prepare("SELECT * FROM packings WHERE id = ?").get(Number(req.params.id));
          if (!k) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 phi\u1EBFu \u0111\xF3ng h\u1ED9p.");
          if (k.status !== "cho_nhap") throw new Denied(409, "INVALID_STATE", "Ch\u1EC9 h\u1EE7y phi\u1EBFu ch\u01B0a \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho.");
          const reason = String((req.body || {}).reason || "").trim();
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "H\u1EE7y phi\u1EBFu ph\u1EA3i c\xF3 l\xFD do.");
          if (db.prepare(`SELECT 1 FROM labor_entries WHERE source_type = 'packing' AND source_id = ? AND status = 'da_duyet'`).get(k.id)) throw new Denied(409, "LABOR_APPROVED", "Ti\u1EC1n c\xF4ng \u0111\xF3ng h\u1ED9p \u0111\xE3 duy\u1EC7t, kh\xF4ng h\u1EE7y phi\u1EBFu \u0111\u01B0\u1EE3c.");
          for (const s of db.prepare("SELECT * FROM packing_sources WHERE packing_id = ?").all(k.id)) {
            const l = db.prepare("SELECT * FROM wip_lots WHERE id = ?").get(s.lot_id);
            W.setQty(db, l, r3(l.qty + s.qty));
            W.event(db, l.id, "hoan_lai", s.qty, { ref: k.code, reason, user: req.ctx.user });
          }
          db.prepare(`UPDATE packings SET status = 'huy' WHERE id = ?`).run(k.id);
          db.prepare(`DELETE FROM labor_entries WHERE source_type = 'packing' AND source_id = ? AND status != 'da_duyet'`).run(k.id);
          audit(db, { user: req.ctx.user, action: "huy_dong_hop", objectType: "packing", objectCode: k.code, reason, ip: req.ip });
          return { ok: true };
        }));
        const ACT = { cong_doan: "C\xF4ng \u0111o\u1EA1n", dong_hop: "\u0110\xF3ng h\u1ED9p" };
        app.get("/api/production/labor-rates", need("view"), (req, res) => {
          res.json(db.prepare(`SELECT r.id, r.sku_id, r.product_group, r.stage_id, r.activity, r.basis, r.pack_spec_id, r.unit_price AS price, r.note, r.status, r.created_at, r.approved_at, r.valid_from,
        k.code AS sku_code, k.name AS sku_name, s.name AS stage_name, ps.name AS spec_name, ps.sets_per_pack, c.full_name AS created_by_name, a.full_name AS approved_by_name, r.created_by
      FROM labor_rates r LEFT JOIN skus k ON k.id = r.sku_id LEFT JOIN stages s ON s.id = r.stage_id LEFT JOIN pack_specs ps ON ps.id = r.pack_spec_id JOIN users c ON c.id = r.created_by LEFT JOIN users a ON a.id = r.approved_by
      ORDER BY r.status = 'ngung', COALESCE(r.product_group, ''), r.activity, s.seq, r.id`).all().map((r) => ({
            ...r,
            activity_label: ACT[r.activity],
            basis_label: r.basis === "hop" ? "\u0111/h\u1ED9p" : "\u0111/" + ({ truc: "c\xE2y", phao: "c\xE1i" }[r.product_group] || "b\u1ED9"),
            per_set: r.basis === "hop" && r.sets_per_pack ? r3(r.price / r.sets_per_pack) : r.price,
            can_approve: r.status === "cho_duyet" && can(req.ctx, "approve") && r.created_by !== req.ctx.user.id
          })));
        });
        app.post("/api/production/labor-rates", need("create"), idempotent((req) => {
          const b = req.body || {};
          if (!isManager(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c \u0111\u1EC1 xu\u1EA5t \u0111\u01A1n gi\xE1 ti\u1EC1n c\xF4ng.");
          const price = Number(b.price), act = b.activity === "dong_hop" ? "dong_hop" : "cong_doan", basis = b.basis === "hop" ? "hop" : "bo";
          if (!(price >= 0)) throw new Denied(400, "BAD_PRICE", "\u0110\u01A1n gi\xE1 kh\xF4ng h\u1EE3p l\u1EC7.");
          if (!b.sku_id && !b.product_group) throw new Denied(400, "BAD_TARGET", "Ch\u1ECDn s\u1EA3n ph\u1EA9m ho\u1EB7c nh\xF3m s\u1EA3n ph\u1EA9m.");
          if (act === "cong_doan" && !db.prepare("SELECT 1 FROM stages WHERE id = ?").get(Number(b.stage_id))) throw new Denied(400, "BAD_STAGE", "Ch\u1ECDn c\xF4ng \u0111o\u1EA1n.");
          if (basis === "hop" && !b.pack_spec_id) throw new Denied(400, "BAD_PACK_SPEC", "\u0110\u01A1n gi\xE1 theo h\u1ED9p ph\u1EA3i ch\u1ECDn quy c\xE1ch h\u1ED9p.");
          if (act === "dong_hop") {
            const grp = b.product_group || (db.prepare("SELECT product_group FROM skus WHERE id = ?").get(Number(b.sku_id)) || {}).product_group;
            if (L.packingIncluded(grp)) throw new Denied(409, "PACKING_INCLUDED", "Ti\u1EC1n c\xF4ng th\u1EBBo 900\u0111/b\u1ED9 \u0111\u1EA1t QC \u0111\xE3 g\u1ED3m \u0111\xF3ng h\u1ED9p v\xE0 d\xE1n tem; kh\xF4ng l\u1EADp \u0111\u01A1n gi\xE1 \u0111\xF3ng h\u1ED9p ri\xEAng \u0111\u1EC3 tr\xE1nh t\xEDnh tr\xF9ng.");
          }
          const id = db.prepare(`INSERT INTO labor_rates (sku_id, product_group, stage_id, activity, basis, pack_spec_id, unit_price, note, created_by, created_at, valid_from) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(Number(b.sku_id) || null, b.product_group || null, act === "cong_doan" ? Number(b.stage_id) : null, act, basis, Number(b.pack_spec_id) || null, price, b.note || null, req.ctx.user.id, C.nowIso(), b.valid_from || C.today()).lastInsertRowid;
          audit(db, { user: req.ctx.user, action: "de_xuat_don_gia", objectType: "labor_rate", objectCode: String(id), changes: { gia: price, theo: basis, hoat_dong: act }, ip: req.ip });
          return { ok: true, id };
        }));
        app.post("/api/production/labor-rates/:id/approve", need("approve"), idempotent((req) => {
          const r = db.prepare("SELECT * FROM labor_rates WHERE id = ?").get(Number(req.params.id));
          if (r && r.activity === "dong_hop" && L.packingIncluded(r.product_group || (db.prepare("SELECT product_group FROM skus WHERE id = ?").get(r.sku_id) || {}).product_group))
            throw new Denied(409, "PACKING_INCLUDED", "Ti\u1EC1n c\xF4ng th\u1EBBo \u0111\xE3 g\u1ED3m \u0111\xF3ng h\u1ED9p; kh\xF4ng duy\u1EC7t \u0111\u01A1n gi\xE1 \u0111\xF3ng h\u1ED9p ri\xEAng.");
          if (!r || r.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "\u0110\u01A1n gi\xE1 kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
          if (r.created_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi \u0111\u1EC1 xu\u1EA5t kh\xF4ng t\u1EF1 duy\u1EC7t \u0111\u01A1n gi\xE1.");
          if (!r.valid_from || r.valid_from <= C.today()) db.prepare(`UPDATE labor_rates SET status = 'ngung' WHERE status = 'da_duyet' AND activity = ? AND COALESCE(sku_id, 0) = ? AND COALESCE(product_group, '') = ? AND COALESCE(stage_id, 0) = ? AND COALESCE(pack_spec_id, 0) = ? AND COALESCE(valid_from, '0000') <= ?`).run(r.activity, r.sku_id || 0, r.product_group || "", r.stage_id || 0, r.pack_spec_id || 0, r.valid_from || C.today());
          db.prepare(`UPDATE labor_rates SET status = 'da_duyet', approved_by = ?, approved_at = ? WHERE id = ?`).run(req.ctx.user.id, C.nowIso(), r.id);
          audit(db, { user: req.ctx.user, action: "duyet_don_gia", objectType: "labor_rate", objectCode: String(r.id), ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/production/labor", need("view"), (req, res) => {
          const s = ordScope(req.ctx), w = [s.sql], p = [...s.params];
          if (req.ctx.ownOnly) {
            w.push("e.user_id = ?");
            p.push(req.ctx.user.id);
          } else if (req.query.user_id) {
            w.push("e.user_id = ?");
            p.push(Number(req.query.user_id));
          }
          if (req.query.status) {
            w.push("e.status = ?");
            p.push(req.query.status);
          }
          if (req.query.from) {
            w.push("e.work_date >= ?");
            p.push(req.query.from);
          }
          if (req.query.to) {
            w.push("e.work_date <= ?");
            p.push(req.query.to);
          }
          const rows = db.prepare(`SELECT e.id, e.source_type, e.source_id, e.user_id, e.order_id, e.stage_id, e.qty, e.unit, e.rate, e.amount AS pay, e.work_date, e.status, e.note, e.approved_at,
        u.full_name AS user_name, o.code AS order_code, k.name AS sku_name, st.name AS stage_name, a.full_name AS approved_by_name,
        CASE e.source_type WHEN 'report' THEN (SELECT code FROM production_reports WHERE id = e.source_id) ELSE (SELECT code FROM packings WHERE id = e.source_id) END AS source_code
      FROM labor_entries e JOIN users u ON u.id = e.user_id JOIN production_orders o ON o.id = e.order_id JOIN skus k ON k.id = o.sku_id LEFT JOIN stages st ON st.id = e.stage_id LEFT JOIN users a ON a.id = e.approved_by
      WHERE ${w.join(" AND ")} ORDER BY e.work_date DESC, e.id DESC LIMIT 500`).all(...p).map((e) => ({ ...e, period: e.work_date.slice(0, 7), activity: e.source_type === "packing" ? "\u0110\xF3ng h\u1ED9p" : e.stage_name || "C\xF4ng \u0111o\u1EA1n", can_decide: e.status === "cho_duyet" && can(req.ctx, "accept") && e.user_id !== req.ctx.user.id }));
          const by = {};
          for (const e of rows) {
            const x = by[e.user_id] = by[e.user_id] || { user_id: e.user_id, user_name: e.user_name, qty: 0, pay: 0, pay_approved: 0, pending: 0 };
            x.qty += e.unit === "h\u1ED9p" ? 0 : e.qty;
            x.pay += e.status !== "tu_choi" ? e.pay : 0;
            if (e.status === "da_duyet") x.pay_approved += e.pay;
            if (e.status === "cho_duyet") x.pending++;
          }
          res.json({ rows, by_user: Object.values(by) });
        });
        app.post("/api/production/labor/:id/decide", need("accept"), idempotent((req) => {
          const b = req.body || {}, e = db.prepare("SELECT * FROM labor_entries WHERE id = ?").get(Number(req.params.id));
          if (!e) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 d\xF2ng ti\u1EC1n c\xF4ng.");
          if (e.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "D\xF2ng ti\u1EC1n c\xF4ng \u0111\xE3 \u0111\u01B0\u1EE3c x\u1EED l\xFD.");
          if (e.user_id === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Kh\xF4ng t\u1EF1 duy\u1EC7t ti\u1EC1n c\xF4ng c\u1EE7a m\xECnh.");
          const ok = b.decision !== "tu_choi", note = String(b.note || "").trim();
          if (!ok && !note) throw new Denied(400, "REASON_REQUIRED", "Kh\xF4ng duy\u1EC7t ph\u1EA3i ghi l\xFD do (kh\xF4ng t\u1EF1 \u0111\u1ED9ng tr\u1EEB ti\u1EC1n khi ch\u01B0a x\xE1c minh).");
          db.prepare("UPDATE labor_entries SET status = ?, approved_by = ?, approved_at = ?, note = COALESCE(?, note) WHERE id = ?").run(ok ? "da_duyet" : "tu_choi", req.ctx.user.id, C.nowIso(), note || null, e.id);
          audit(db, { user: req.ctx.user, action: ok ? "duyet_tien_cong" : "khong_duyet_tien_cong", objectType: "labor_entry", objectCode: String(e.id), changes: { so_luong: e.qty, thanh_tien: e.amount }, reason: note || null, ip: req.ip });
          return { ok: true };
        }));
      };
      module.exports.recordReportMaterials = recordReportMaterials;
      module.exports.ledger = ledger;
      module.exports.stageNorms = stageNorms;
      module.exports.PHASE_LABEL = PHASE_LABEL;
    }
  });

  // src/brand-core.js
  var require_brand_core = __commonJS({
    "src/brand-core.js"(exports, module) {
      "use strict";
      var KIND = { noi_bo: "Th\u01B0\u01A1ng hi\u1EC7u c\xF4ng ty (n\u1ED9i b\u1ED9)", oem: "Th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch h\xE0ng (OEM)" };
      var APPROVAL = { cho_duyet: "Ch\u1EDD duy\u1EC7t", da_duyet: "\u0110\xE3 duy\u1EC7t", tu_choi: "T\u1EEB ch\u1ED1i" };
      var RELATION = { so_huu: "Ch\u1EE7 s\u1EDF h\u1EEFu", duoc_phep: "\u0110\u01B0\u1EE3c ph\xE9p s\u1EED d\u1EE5ng" };
      var DOC_KIND = { ho_so_dang_ky: "H\u1ED3 s\u01A1 \u0111\u0103ng k\xFD nh\xE3n hi\u1EC7u", van_bang: "V\u0103n b\u1EB1ng b\u1EA3o h\u1ED9", quyen_su_dung: "Gi\u1EA5y ph\xE9p / h\u1EE3p \u0111\u1ED3ng quy\u1EC1n s\u1EED d\u1EE5ng", khac: "T\xE0i li\u1EC7u kh\xE1c" };
      var today = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      var addDays = (d, n) => {
        const x = /* @__PURE__ */ new Date(d + "T00:00:00Z");
        x.setUTCDate(x.getUTCDate() + n);
        return x.toISOString().slice(0, 10);
      };
      function norm(s) {
        return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]/g, "");
      }
      function lev(a, b) {
        if (Math.abs(a.length - b.length) > 2) return 9;
        const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
        for (let j = 1; j <= b.length; j++) dp[0][j] = j;
        for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
          dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        return dp[a.length][b.length];
      }
      function similarBrands(db, name, short, exceptId) {
        const n = norm(name), s = norm(short);
        if (!n) return [];
        return db.prepare("SELECT id, uid, code, name, short_name, active, approval_status FROM brands").all().filter((b) => {
          if (b.id === exceptId) return false;
          const bn = norm(b.name), bs = norm(b.short_name);
          if (bn === n || s && (bs === s || norm(b.code) === s)) return true;
          if (n.length >= 3 && bn.length >= 3 && (bn.includes(n) || n.includes(bn))) return true;
          return n.length >= 4 && lev(n, bn) <= 2;
        });
      }
      function rightOf(db, brandId, customerId, d = today()) {
        const b = db.prepare("SELECT owner_customer_id FROM brands WHERE id = ?").get(brandId);
        if (b && b.owner_customer_id && b.owner_customer_id === Number(customerId)) return { relation: "so_huu", valid_to: null };
        return db.prepare(`SELECT relation, valid_to FROM brand_partners WHERE brand_id = ? AND customer_id = ? AND active = 1
    AND (valid_from IS NULL OR valid_from <= ?) AND (valid_to IS NULL OR valid_to >= ?)`).get(brandId, customerId, d, d) || null;
      }
      function releaseProblems(db, brandId, { purpose, customer_id } = {}, d = today()) {
        if (!brandId) return [];
        const b = db.prepare("SELECT * FROM brands WHERE id = ?").get(brandId);
        if (!b) return [{ code: "BAD_BRAND", msg: "Th\u01B0\u01A1ng hi\u1EC7u kh\xF4ng t\u1ED3n t\u1EA1i." }];
        const out = [];
        if (!b.active) out.push({ code: "BRAND_INACTIVE", msg: `Th\u01B0\u01A1ng hi\u1EC7u "${b.name}" \u0111\xE3 ng\u1EEBng s\u1EED d\u1EE5ng.` });
        if (b.approval_status === "tu_choi") out.push({ code: "BRAND_REJECTED", msg: `Th\u01B0\u01A1ng hi\u1EC7u "${b.name}" \u0111\xE3 b\u1ECB t\u1EEB ch\u1ED1i.` });
        else if (b.approval_status !== "da_duyet") out.push({ code: "BRAND_NOT_APPROVED", msg: `Th\u01B0\u01A1ng hi\u1EC7u "${b.name}" \u0111ang ch\u1EDD duy\u1EC7t \u2014 ch\u1EC9 l\u01B0u nh\xE1p, ch\u01B0a ph\xE1t h\xE0nh l\u1EC7nh ch\xEDnh th\u1EE9c \u0111\u01B0\u1EE3c.` });
        if (b.valid_to && b.valid_to < d) out.push({ code: "BRAND_EXPIRED", msg: `Th\u01B0\u01A1ng hi\u1EC7u "${b.name}" \u0111\xE3 h\u1EBFt hi\u1EC7u l\u1EF1c s\u1EED d\u1EE5ng t\u1EEB ${b.valid_to}.` });
        if (purpose === "oem") {
          if (!customer_id) out.push({ code: "CUSTOMER_REQUIRED", msg: "L\u1EC7nh gia c\xF4ng OEM ph\u1EA3i c\xF3 kh\xE1ch h\xE0ng." });
          else if (!rightOf(db, b.id, customer_id, d)) out.push({ code: "BRAND_NOT_ALLOWED", msg: `Kh\xE1ch h\xE0ng ch\u01B0a c\xF3 quy\u1EC1n s\u1EED d\u1EE5ng h\u1EE3p l\u1EC7 (c\xF2n hi\u1EC7u l\u1EF1c) v\u1EDBi th\u01B0\u01A1ng hi\u1EC7u "${b.name}". B\u1ED5 sung \u1EDF 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u.` });
        }
        return out;
      }
      function brandAlerts(db) {
        const d = today(), soon = addDays(d, 60), out = [];
        const W = (key, pr, content, target, impact, manager_id, due) => out.push([key, { o: { workshop_id: null, manager_id: manager_id || null, code: target }, target, group: "thuong_hieu", pr, content, impact, due: due || null }]);
        const brands = db.prepare("SELECT * FROM brands").all().map((b) => ({ ...b, uid: b.uid || b.code }));
        for (const b of brands) {
          if (b.active && b.approval_status === "cho_duyet") W(`TH:${b.uid}:cho_duyet`, 2, `Th\u01B0\u01A1ng hi\u1EC7u "${b.name}" ch\u01B0a \u0111\u01B0\u1EE3c ph\xEA duy\u1EC7t`, b.uid, "L\u1EC7nh d\xF9ng th\u01B0\u01A1ng hi\u1EC7u n\xE0y ch\u1EC9 l\u01B0u nh\xE1p, ch\u01B0a ph\xE1t h\xE0nh \u0111\u01B0\u1EE3c", b.manager_id);
          if (b.active && b.valid_to && b.valid_to <= soon) W(`TH:${b.uid}:hieu_luc`, b.valid_to < d ? 0 : 1, `Th\u01B0\u01A1ng hi\u1EC7u "${b.name}" ${b.valid_to < d ? "\u0111\xE3 h\u1EBFt" : "s\u1EAFp h\u1EBFt"} hi\u1EC7u l\u1EF1c s\u1EED d\u1EE5ng (${b.valid_to})`, b.uid, "Kh\xF4ng ph\xE1t h\xE0nh \u0111\u01B0\u1EE3c l\u1EC7nh khi h\u1EBFt hi\u1EC7u l\u1EF1c", b.manager_id, b.valid_to);
          if (b.active && b.approval_status === "da_duyet" && b.kind === "noi_bo" && !db.prepare(`SELECT 1 FROM brand_docs WHERE brand_id = ? AND kind IN ('ho_so_dang_ky','van_bang') AND status = 'hien_hanh'`).get(b.id))
            W(`TH:${b.uid}:thieu_ho_so`, 3, `H\u1ED3 s\u01A1 th\u01B0\u01A1ng hi\u1EC7u "${b.name}" c\u1EA7n c\u1EADp nh\u1EADt: ch\u01B0a c\xF3 h\u1ED3 s\u01A1 \u0111\u0103ng k\xFD ho\u1EB7c v\u0103n b\u1EB1ng b\u1EA3o h\u1ED9`, b.uid, "R\u1EE7i ro ph\xE1p l\xFD khi in th\u01B0\u01A1ng hi\u1EC7u l\xEAn bao b\xEC", b.manager_id);
          if (db.prepare(`SELECT 1 FROM brand_docs WHERE brand_id = ? AND status = 'can_cap_nhat'`).get(b.id))
            W(`TH:${b.uid}:tai_lieu_cu`, 3, `H\u1ED3 s\u01A1 th\u01B0\u01A1ng hi\u1EC7u "${b.name}" c\xF3 t\xE0i li\u1EC7u c\u1EA7n c\u1EADp nh\u1EADt`, b.uid, "T\xE0i li\u1EC7u c\u0169 kh\xF4ng d\xF9ng l\xE0m c\u0103n c\u1EE9", b.manager_id);
          if (!b.active) {
            const n = db.prepare(`SELECT COUNT(*) c FROM production_orders WHERE brand_id = ? AND status IN ('nhap','cho_duyet')`).get(b.id).c + db.prepare(`SELECT COUNT(*) c FROM plan_lines l JOIN production_plans p ON p.id = l.plan_id WHERE l.brand_id = ? AND p.status IN ('nhap','cho_duyet')`).get(b.id).c;
            if (n) W(`TH:${b.uid}:ngung_co_de_nghi`, 1, `Th\u01B0\u01A1ng hi\u1EC7u "${b.name}" \u0111\xE3 ng\u1EEBng s\u1EED d\u1EE5ng nh\u01B0ng c\xF2n ${n} k\u1EBF ho\u1EA1ch / l\u1EC7nh ch\u1EDD x\u1EED l\xFD`, b.uid, "C\u1EA7n \u0111\u1ED5i th\u01B0\u01A1ng hi\u1EC7u ho\u1EB7c h\u1EE7y \u0111\u1EC1 ngh\u1ECB", b.manager_id);
          }
        }
        for (const x of db.prepare(`SELECT d.*, b.name AS bname, b.uid, b.manager_id FROM brand_docs d JOIN brands b ON b.id = d.brand_id WHERE d.kind = 'van_bang' AND d.status = 'hien_hanh' AND d.expiry_date IS NOT NULL AND d.expiry_date <= ? AND b.active = 1`).all(soon))
          W(`TH:${x.uid}:van_bang:${x.id}`, x.expiry_date < d ? 0 : 1, `V\u0103n b\u1EB1ng b\u1EA3o h\u1ED9 ${x.number || ""} c\u1EE7a "${x.bname}" ${x.expiry_date < d ? "\u0111\xE3 h\u1EBFt h\u1EA1n" : "s\u1EAFp h\u1EBFt h\u1EA1n"} (${x.expiry_date})`, x.uid, "C\u1EA7n gia h\u1EA1n v\u0103n b\u1EB1ng", x.manager_id, x.expiry_date);
        for (const x of db.prepare(`SELECT p.*, b.name AS bname, b.uid, b.manager_id, c.name AS cname FROM brand_partners p JOIN brands b ON b.id = p.brand_id JOIN customers c ON c.id = p.customer_id WHERE p.active = 1 AND p.valid_to IS NOT NULL AND p.valid_to <= ? AND b.active = 1`).all(soon))
          W(`TH:${x.uid}:quyen:${x.customer_id}`, x.valid_to < d ? 0 : 1, `Quy\u1EC1n s\u1EED d\u1EE5ng th\u01B0\u01A1ng hi\u1EC7u "${x.bname}" c\u1EE7a ${x.cname} ${x.valid_to < d ? "\u0111\xE3 h\u1EBFt h\u1EA1n" : "s\u1EAFp h\u1EBFt h\u1EA1n"} (${x.valid_to})`, x.uid, "Kh\xF4ng ph\xE1t h\xE0nh \u0111\u01B0\u1EE3c l\u1EC7nh OEM khi h\u1EBFt quy\u1EC1n", x.manager_id, x.valid_to);
        for (const o of db.prepare(`SELECT o.id, o.code, o.brand_id, o.purpose, o.customer_id, o.workshop_id, o.manager_id, o.bom_id, k.brand_id AS sku_brand, k.code AS sku_code, b.name AS bname
      FROM production_orders o JOIN skus k ON k.id = o.sku_id LEFT JOIN brands b ON b.id = o.brand_id WHERE o.status NOT IN ('huy','da_dong','hoan_thanh')`).all()) {
          const ord = { workshop_id: o.workshop_id, manager_id: o.manager_id, code: o.code };
          if (o.sku_brand && o.brand_id && o.sku_brand !== o.brand_id) out.push([`TH:LSX:${o.code}:sku`, { o: ord, target: o.code, group: "thuong_hieu", pr: 1, content: `L\u1EC7nh ${o.code}: SKU ${o.sku_code} kh\xF4ng ph\xF9 h\u1EE3p th\u01B0\u01A1ng hi\u1EC7u "${o.bname}"`, impact: "Sai tem nh\xE3n, bao b\xEC", due: null }]);
          if (o.purpose === "oem" && o.brand_id && o.customer_id && !rightOf(db, o.brand_id, o.customer_id)) out.push([`TH:LSX:${o.code}:pham_vi`, { o: ord, target: o.code, group: "thuong_hieu", pr: 1, content: `L\u1EC7nh OEM ${o.code}: th\u01B0\u01A1ng hi\u1EC7u "${o.bname}" kh\xF4ng thu\u1ED9c ph\u1EA1m vi quy\u1EC1n c\u1EE7a kh\xE1ch h\xE0ng`, impact: "R\u1EE7i ro s\u1EA3n xu\u1EA5t sai th\u01B0\u01A1ng hi\u1EC7u", due: null }]);
          const bomId = o.bom_id || (db.prepare(`SELECT id FROM boms WHERE sku_id = (SELECT sku_id FROM production_orders WHERE id = ?) AND status = 'da_duyet' ORDER BY version DESC LIMIT 1`).get(o.id) || {}).id;
          if (bomId && o.brand_id) {
            const wrong = db.prepare(`SELECT m.code FROM bom_items i JOIN materials m ON m.id = i.material_id WHERE i.bom_id = ? AND m.brand_id IS NOT NULL AND m.brand_id != ?`).all(bomId, o.brand_id).map((x) => x.code);
            if (wrong.length) out.push([`TH:LSX:${o.code}:bao_bi`, { o: ord, target: o.code, group: "thuong_hieu", pr: 1, content: `L\u1EC7nh ${o.code} (${o.bname}): \u0111\u1ECBnh m\u1EE9c d\xF9ng bao b\xEC / tem c\u1EE7a th\u01B0\u01A1ng hi\u1EC7u kh\xE1c (${wrong.join(", ")})`, impact: "S\u1EED d\u1EE5ng sai bao b\xEC, tem nh\xE3n", due: null }]);
          }
        }
        const act = brands.filter((b) => b.active), seen = /* @__PURE__ */ new Set();
        for (const b of act) for (const s of similarBrands(db, b.name, b.short_name, b.id)) {
          if (!s.active) continue;
          const k = [b.id, s.id].sort((x, y) => x - y).join("-");
          if (seen.has(k)) continue;
          seen.add(k);
          W(`TH:trung:${k}`, 2, `Nguy c\u01A1 tr\xF9ng danh m\u1EE5c: "${b.name}" v\xE0 "${s.name}" c\xF3 t\xEAn t\u01B0\u01A1ng t\u1EF1`, b.uid, "Ki\u1EC3m tra, ng\u1EEBng d\xF9ng th\u01B0\u01A1ng hi\u1EC7u t\u1EA1o tr\xF9ng", b.manager_id);
        }
        return out;
      }
      module.exports = { KIND, APPROVAL, RELATION, DOC_KIND, norm, similarBrands, rightOf, releaseProblems, brandAlerts, today };
    }
  });

  // src/production-core.js
  var require_production_core = __commonJS({
    "src/production-core.js"(exports, module) {
      "use strict";
      var { audit } = require_audit();
      var { OK } = require_stock_core();
      var STATUS = {
        nhap: "Nh\xE1p",
        cho_duyet: "Ch\u1EDD duy\u1EC7t",
        cho_vat_tu: "Ch\u1EDD v\u1EADt t\u01B0",
        da_cap_vat_tu: "\u0110\xE3 c\u1EA5p v\u1EADt t\u01B0",
        dang_san_xuat: "\u0110ang s\u1EA3n xu\u1EA5t",
        tam_dung: "T\u1EA1m d\u1EEBng",
        cho_qc: "Ch\u1EDD QC",
        cho_nhap_kho: "Ch\u1EDD nh\u1EADp kho",
        cho_quyet_toan: "Ch\u1EDD quy\u1EBFt to\xE1n",
        hoan_thanh: "Ho\xE0n th\xE0nh",
        da_dong: "\u0110\xE3 \u0111\xF3ng",
        huy: "H\u1EE7y"
      };
      var TABS = {
        nhap_duyet: { label: "Nh\xE1p & ch\u1EDD duy\u1EC7t", statuses: ["nhap", "cho_duyet"] },
        cho_vat_tu: { label: "Ch\u1EDD v\u1EADt t\u01B0", statuses: ["cho_vat_tu"] },
        dang_sx: { label: "\u0110ang s\u1EA3n xu\u1EA5t", statuses: ["da_cap_vat_tu", "dang_san_xuat", "tam_dung"] },
        cho_qc: { label: "Ch\u1EDD QC", statuses: ["cho_qc"] },
        cho_nhap_kho: { label: "Ch\u1EDD nh\u1EADp kho", statuses: ["cho_nhap_kho"] },
        cho_quyet_toan: { label: "Ch\u1EDD quy\u1EBFt to\xE1n", statuses: ["cho_quyet_toan"] },
        hoan_thanh: { label: "Ho\xE0n th\xE0nh", statuses: ["hoan_thanh", "da_dong"] },
        huy: { label: "H\u1EE7y", statuses: ["huy"] }
      };
      var tabOf = (status) => Object.keys(TABS).find((k) => TABS[k].statuses.includes(status));
      var DONE = ["hoan_thanh", "da_dong", "huy"];
      var PRIORITY = { 1: "Kh\u1EA9n", 2: "Cao", 3: "B\xECnh th\u01B0\u1EDDng" };
      var today = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
      var days = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
      var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
      var nextAlertCode = (db) => "CB-" + String(1e5 + db.prepare("SELECT COALESCE(MAX(id), 0) m FROM alerts").get().m + 1);
      function metricsMap(db, ids) {
        const out = {};
        if (!ids.length) return out;
        const list = ids.join(",");
        for (const id of ids) out[id] = { qc_pass: 0, done_final: 0, defect: 0, wip: 0, rework: 0, imported: 0, pending_import: 0, reports_waiting: 0, wip_lots: 0, wip_transit: 0, wip_hold: 0, packed: 0, packed_free: 0, waiting_pack_lots: 0 };
        for (const r of db.prepare(`SELECT r.order_id,
      COALESCE(SUM(CASE WHEN s.is_final = 1 AND r.status = 'da_nghiem_thu' THEN r.qc_pass END), 0) AS qc_pass,
      COALESCE(SUM(CASE WHEN s.is_final = 1 AND r.status != 'tra_lai' THEN r.quantity END), 0) AS done_final,
      COALESCE(SUM(CASE WHEN r.status != 'tra_lai' THEN r.qty_defect + COALESCE(r.qc_defect, 0) END), 0) AS defect,
      COALESCE(SUM(CASE WHEN r.status != 'tra_lai' THEN r.qty_wip END), 0) AS wip,
      COALESCE(SUM(CASE WHEN r.status != 'tra_lai' THEN r.qty_rework END), 0) AS rework,
      COALESCE(SUM(CASE WHEN r.status = 'cho_nghiem_thu' THEN 1 END), 0) AS reports_waiting
    FROM production_reports r LEFT JOIN stages s ON s.id = r.stage_id WHERE r.order_id IN (${list}) GROUP BY r.order_id`).all()) Object.assign(out[r.order_id], r);
        for (const r of db.prepare(`SELECT order_id,
      COALESCE(SUM(CASE WHEN status IN ('da_nhap','nhap_thieu','nhap_mot_phan') THEN received_qty END), 0) AS imported,
      COALESCE(SUM(CASE WHEN status IN ('cho_kho_xac_nhan','nhap_mot_phan') THEN requested_qty - COALESCE(received_qty, 0) END), 0) AS pending_import
    FROM fg_receipts WHERE order_id IN (${list}) GROUP BY order_id`).all()) Object.assign(out[r.order_id], r);
        for (const r of db.prepare(`SELECT order_id, COALESCE(SUM(sets_total), 0) AS packed, COALESCE(SUM(CASE WHEN status = 'cho_nhap' THEN sets_total END), 0) AS packed_free
    FROM packings WHERE status != 'huy' AND order_id IN (${list}) GROUP BY order_id`).all()) Object.assign(out[r.order_id], r);
        for (const r of db.prepare(`SELECT order_id, COALESCE(SUM(qty), 0) AS waiting_pack_lots FROM wip_lots WHERE status = 'ton' AND phase = 'cho_dong_hop' AND order_id IN (${list}) GROUP BY order_id`).all()) out[r.order_id].waiting_pack_lots = r.waiting_pack_lots;
        for (const r of db.prepare(`SELECT order_id, COALESCE(SUM(CASE WHEN qc_status = 'dat' THEN qty END), 0) AS wip_lots,
      COALESCE(SUM(CASE WHEN qc_status != 'dat' THEN qty END), 0) AS wip_hold FROM wip_lots WHERE status = 'ton' AND phase = 'cong_doan' AND order_id IN (${list}) GROUP BY order_id`).all()) Object.assign(out[r.order_id], r);
        for (const r of db.prepare(`SELECT l.order_id, COALESCE(SUM(t.sent_qty), 0) AS wip_transit FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id
      WHERE t.status = 'cho_nhan' AND l.order_id IN (${list}) GROUP BY l.order_id`).all()) out[r.order_id].wip_transit = r.wip_transit;
        return out;
      }
      function derive(o, m) {
        const plan = o.plan_qty;
        const missing_qc = Math.max(0, plan - m.qc_pass);
        const waiting_import = Math.max(0, m.qc_pass - m.imported);
        const can_request_import = o.pack_spec_id ? Math.max(0, m.packed_free || 0) : Math.max(0, m.qc_pass - m.imported - m.pending_import);
        const waiting_pack = o.pack_spec_id ? Math.max(0, m.qc_pass - (m.packed || 0)) : 0;
        const progress = plan > 0 ? Math.round(m.qc_pass / plan * 1e3) / 10 : null;
        let risk = null, days_left = null;
        if (o.due_date && !DONE.includes(o.status)) {
          days_left = days(today(), o.due_date);
          if (missing_qc > 0) {
            if (days_left < 0) risk = "qua_han";
            else {
              const elapsed = Math.max(1, days(o.start_date || o.created_at.slice(0, 10), today()) + 1);
              const rate = m.qc_pass / elapsed, needed = missing_qc / (days_left + 1);
              if (rate < needed && !(m.qc_pass === 0 && days_left > 7)) risk = "nguy_co";
            }
          } else if (waiting_import > 0 && days_left < 0) risk = "qua_han";
        }
        return { ...m, missing_qc, waiting_import, can_request_import, waiting_pack, progress, over_plan: m.qc_pass > plan, risk, days_left };
      }
      function orderMetrics(db, o) {
        return derive(o, metricsMap(db, [o.id])[o.id]);
      }
      function setStatus(db, o, to, user, reason) {
        if (o.status === to) return;
        db.prepare("UPDATE production_orders SET status = ? WHERE id = ?").run(to, o.id);
        audit(db, { user, action: "chuyen_trang_thai", objectType: "production_order", objectCode: o.code, changes: { tu: STATUS[o.status], sang: STATUS[to] }, reason: reason || null });
        o.status = to;
      }
      function advance(db, orderId, user) {
        const o = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(orderId);
        if (!o || DONE.includes(o.status) || ["nhap", "cho_duyet", "tam_dung"].includes(o.status)) return o;
        const m = orderMetrics(db, o);
        if (o.status === "cho_vat_tu") {
          const got = db.prepare(`SELECT 1 FROM stock_moves WHERE order_id = ? AND move_type = 'xuat' AND ${OK("")}`).get(o.id);
          if (got) setStatus(db, o, "da_cap_vat_tu", user, "\u0110\xE3 nh\u1EADn v\u1EADt t\u01B0 theo l\u1EC7nh");
        }
        if (o.status === "da_cap_vat_tu" && db.prepare("SELECT 1 FROM production_reports WHERE order_id = ?").get(o.id)) setStatus(db, o, "dang_san_xuat", user, "C\xF3 b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng \u0111\u1EA7u ti\xEAn");
        if (["dang_san_xuat", "cho_qc"].includes(o.status) && o.plan_qty > 0 && m.qc_pass >= o.plan_qty) setStatus(db, o, "cho_nhap_kho", user, "\u0110\u1EA1t QC \u0111\u1EE7 k\u1EBF ho\u1EA1ch");
        if (o.status === "cho_nhap_kho" && m.qc_pass >= o.plan_qty && m.imported >= m.qc_pass) setStatus(db, o, "cho_quyet_toan", user, "\u0110\xE3 nh\u1EADp kho to\xE0n b\u1ED9 h\xE0ng \u0111\u1EA1t QC");
        return o;
      }
      function packSize(db, o) {
        return o.pack_spec_id ? (db.prepare("SELECT sets_per_pack FROM pack_specs WHERE id = ?").get(o.pack_spec_id) || {}).sets_per_pack || null : null;
      }
      function materialNeeds(db, o, qtyBase, opt = {}) {
        if (!o.bom_id) return [];
        const base = qtyBase == null ? o.plan_qty : qtyBase, size = packSize(db, o);
        return db.prepare(`SELECT bi.material_id, m.code, m.name, m.unit, m.category, m.consume_method, bi.qty_per_unit, bi.loss_rate, bi.basis, bi.pack_spec_id
      FROM bom_items bi JOIN materials m ON m.id = bi.material_id WHERE bi.bom_id = ? AND (bi.pack_spec_id IS NULL OR bi.pack_spec_id = ?) ORDER BY m.category, m.code`).all(o.bom_id, o.pack_spec_id || -1).filter((r) => opt.includeCycle || r.consume_method !== "chu_ky").map((r) => {
          const units = r.basis === "hop" ? opt.packs != null ? opt.packs : size ? Math.ceil(base / size) : base : base;
          return { ...r, units, need: r.consume_method === "chu_ky" ? 0 : Math.ceil(r.qty_per_unit * (1 + r.loss_rate) * units * 1e3) / 1e3 };
        });
      }
      function materialIssued(db, orderId) {
        const out = {};
        for (const r of db.prepare(`SELECT material_id, COALESCE(SUM(COALESCE(received_qty, quantity)), 0) AS received,
      COALESCE(SUM(CASE WHEN discrepancy_status = 'cho_xu_ly' THEN discrepancy_qty END), 0) AS open_diff
    FROM stock_moves WHERE order_id = ? AND move_type = 'xuat' AND ${OK("")} GROUP BY material_id`).all(orderId)) out[r.material_id] = r;
        for (const r of db.prepare(`SELECT l.material_id, COALESCE(SUM(l.requested_qty), 0) AS pending FROM material_request_lines l JOIN material_requests q ON q.id = l.request_id
    LEFT JOIN stock_moves s ON s.id = l.move_id WHERE q.order_id = ? AND (q.status = 'cho_kho' OR s.status = 'cho_ky_nhan') GROUP BY l.material_id`).all(orderId))
          (out[r.material_id] = out[r.material_id] || { material_id: r.material_id, received: 0, open_diff: 0 }).pending = r.pending;
        return out;
      }
      function refreshRequest(db, requestId) {
        const lines = db.prepare(`SELECT l.*, s.status AS move_status FROM material_request_lines l LEFT JOIN stock_moves s ON s.id = l.move_id WHERE l.request_id = ?`).all(requestId);
        const q = db.prepare("SELECT * FROM material_requests WHERE id = ?").get(requestId);
        if (!q || q.status === "cho_kho" || q.status === "huy") return;
        const st = lines.map((l) => l.move_status);
        let s = "dang_ban_giao";
        if (st.every((x) => x && x !== "cho_ky_nhan")) {
          if (st.every((x) => x === "tu_choi")) s = "tu_choi";
          else if (st.every((x) => x === "da_ky_nhan")) s = "da_nhan_du";
          else s = st.includes("nhan_thieu") ? "nhan_thieu" : "nhan_mot_phan";
        }
        if (s !== q.status) db.prepare("UPDATE material_requests SET status = ? WHERE id = ?").run(s, requestId);
      }
      var hooks = {
        afterMove(db, moveId, user) {
          require_iqc().onReceipt(db, moveId);
          require_v28_core().afterMove(db, moveId, user);
          const s = db.prepare("SELECT order_id FROM stock_moves WHERE id = ?").get(moveId);
          if (!s || !s.order_id) return;
          const l = db.prepare("SELECT request_id FROM material_request_lines WHERE move_id = ?").get(moveId);
          if (l) refreshRequest(db, l.request_id);
          advance(db, s.order_id, user);
        }
      };
      function syncAlerts(db) {
        const orders = db.prepare(`SELECT * FROM production_orders WHERE status NOT IN ('nhap','huy','da_dong')`).all();
        const mm = metricsMap(db, orders.map((o) => o.id));
        const want = /* @__PURE__ */ new Map();
        for (const o of orders) {
          const d = derive(o, mm[o.id]);
          if (d.risk === "qua_han") want.set(`LSX:${o.code}:qua_han`, { o, group: "tien_do", pr: 0, content: `L\u1EC7nh ${o.code} qu\xE1 h\u1EA1n, c\xF2n thi\u1EBFu ${d.missing_qc} \u0111\u1EA1t QC`, impact: "Ch\u1EADm giao h\xE0ng", due: today() });
          else if (d.risk === "nguy_co") want.set(`LSX:${o.code}:nguy_co`, { o, group: "tien_do", pr: 1, content: `L\u1EC7nh ${o.code} c\xF3 nguy c\u01A1 ch\u1EADm: c\xF2n ${d.missing_qc} \u0111\u1EA1t QC, ${d.days_left} ng\xE0y`, impact: "C\xF3 th\u1EC3 tr\u1EC5 h\u1EA1n ho\xE0n th\xE0nh", due: o.due_date });
          if (o.status === "cho_nhap_kho" && d.waiting_import > 0 && d.pending_import === 0) want.set(`LSX:${o.code}:cho_nhap`, { o, group: "tien_do", pr: 2, content: `L\u1EC7nh ${o.code} c\xF2n ${d.waiting_import} h\xE0ng \u0111\u1EA1t QC ch\u01B0a \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho`, impact: "H\xE0ng ch\u01B0a v\xE0o t\u1ED3n kh\u1EA3 d\u1EE5ng", due: null });
          if (o.status === "cho_vat_tu") want.set(`LSX:${o.code}:thieu_vt`, { o, group: "vat_tu", pr: 1, content: `L\u1EC7nh ${o.code} ch\u1EDD v\u1EADt t\u01B0`, impact: "Ch\u01B0a th\u1EC3 b\u1EAFt \u0111\u1EA7u s\u1EA3n xu\u1EA5t", due: o.start_date });
        }
        for (const s of db.prepare(`SELECT s.*, o.code AS order_code, o.workshop_id FROM stock_moves s JOIN production_orders o ON o.id = s.order_id WHERE s.discrepancy_status = 'cho_xu_ly'`).all())
          want.set(`PK:${s.code}:chenh_lech`, { o: { workshop_id: s.workshop_id, manager_id: s.created_by, code: s.order_code }, target: s.code, group: "vat_tu", pr: 1, content: `Phi\u1EBFu ${s.code} ch\xEAnh l\u1EC7ch ${s.discrepancy_qty} ch\u01B0a x\u1EED l\xFD`, impact: "L\u1EC7ch t\u1ED3n kho, ch\u01B0a \u0111\xF3ng \u0111\u01B0\u1EE3c l\u1EC7nh", due: null });
        const W = require_wip_core();
        for (const o of orders) {
          const d = derive(o, mm[o.id]);
          if (o.status === "cho_quyet_toan") want.set(`LSX:${o.code}:chua_qt`, { o, group: "tien_do", pr: 2, content: `L\u1EC7nh ${o.code} \u0111\xE3 nh\u1EADp kho \u0111\u1EE7, ch\u01B0a quy\u1EBFt to\xE1n v\u1EADt t\u01B0`, impact: "Ch\u01B0a \u0111\xF3ng \u0111\u01B0\u1EE3c l\u1EC7nh, ch\u01B0a t\xEDnh gi\xE1 th\xE0nh", due: null });
          if (o.order_type === "oem" && d.risk) want.set(`OEM:${o.code}:tre`, { o, group: "hop_dong_oem", pr: d.risk === "qua_han" ? 0 : 1, content: `L\u1EC7nh OEM ${o.code}${o.contract_code ? " (" + o.contract_code + ")" : ""} ${d.risk === "qua_han" ? "\u0111\xE3 qu\xE1 h\u1EA1n" : "c\xF3 nguy c\u01A1 tr\u1EC5"}: c\xF2n ${d.missing_qc} \u0111\u1EA1t QC`, impact: "Nguy c\u01A1 vi ph\u1EA1m h\u1EE3p \u0111\u1ED3ng OEM", due: o.due_date });
        }
        const wipQ = `SELECT l.*, o.code AS order_code, o.manager_id, t.leader_id FROM wip_lots l JOIN production_orders o ON o.id = l.order_id LEFT JOIN teams t ON t.id = l.team_id WHERE l.status = 'ton'`;
        for (const l of db.prepare(`${wipQ} AND julianday('now') - julianday(l.created_at) > ${W.WIP_MAX_DAYS}`).all())
          want.set(`BTP:${l.code}:ton_lau`, { o: { workshop_id: l.workshop_id, manager_id: l.leader_id || l.manager_id, code: l.order_code }, target: l.code, group: "tien_do", pr: 2, content: `L\xF4 b\xE1n th\xE0nh ph\u1EA9m ${l.code} (${l.qty}) t\u1ED3n qu\xE1 ${W.WIP_MAX_DAYS} ng\xE0y`, impact: "\u0110\u1ECDng v\u1ED1n, nguy c\u01A1 h\u01B0 h\u1ECFng", due: null });
        for (const l of db.prepare(`${wipQ} AND l.qc_status = 'loi'`).all())
          want.set(`BTP:${l.code}:loi`, { o: { workshop_id: l.workshop_id, manager_id: l.leader_id || l.manager_id, code: l.order_code }, target: l.code, group: "chat_luong", pr: 1, content: `L\xF4 ${l.code} c\xF3 ${l.qty} l\u1ED7i QC ch\u1EDD x\u1EED l\xFD`, impact: "H\xE0ng l\u1ED7i ch\u01B0a \u0111\u01B0\u1EE3c l\xE0m l\u1EA1i ho\u1EB7c h\u1EE7y", due: null });
        const trQ = `SELECT t.*, l.workshop_id, l.code AS lot_code, o.code AS order_code, o.manager_id FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id JOIN production_orders o ON o.id = l.order_id`;
        for (const t of db.prepare(`${trQ} WHERE t.status = 'cho_nhan' AND (julianday('now') - julianday(t.created_at)) * 24 > ${W.TRANSFER_MAX_HOURS}`).all())
          want.set(`CCD:${t.code}:qua_han_nhan`, { o: { workshop_id: t.workshop_id, manager_id: t.receiver_id, code: t.order_code }, target: t.code, group: "giao_viec", pr: 1, content: `Phi\u1EBFu b\xE0n giao ${t.code} (${t.sent_qty}) qu\xE1 ${W.TRANSFER_MAX_HOURS} gi\u1EDD ch\u01B0a k\xFD nh\u1EADn`, impact: "H\xE0ng \u0111ang treo gi\u1EEFa hai c\xF4ng \u0111o\u1EA1n", due: null });
        for (const t of db.prepare(`${trQ} WHERE t.diff_status = 'cho_xu_ly'`).all())
          want.set(`CCD:${t.code}:chenh_lech`, { o: { workshop_id: t.workshop_id, manager_id: t.manager_id, code: t.order_code }, target: t.code, group: "chat_luong", pr: 1, content: `B\xE0n giao ${t.code} ch\xEAnh l\u1EC7ch ${t.diff_qty} ch\u01B0a x\u1EED l\xFD`, impact: "L\u1EC7ch s\u1ED1 b\xE1n th\xE0nh ph\u1EA9m, ch\u01B0a \u0111\xF3ng \u0111\u01B0\u1EE3c l\u1EC7nh", due: null });
        const ord = (x) => ({ workshop_id: x.workshop_id, manager_id: x.manager_id, code: x.order_code });
        for (const r of db.prepare(`SELECT rm.*, p.code AS rcode, o.code AS order_code, o.workshop_id, o.manager_id, m.name AS mname, m.unit FROM report_materials rm JOIN production_reports p ON p.id = rm.report_id
      JOIN production_orders o ON o.id = p.order_id JOIN materials m ON m.id = rm.material_id WHERE rm.flagged = 1 AND rm.reviewed_by IS NULL AND p.status != 'tra_lai' AND o.status NOT IN ('da_dong','huy')`).all())
          want.set(`VTB:${r.rcode}:${r.material_id}`, { o: ord(r), target: r.rcode, group: "vat_tu", pr: 1, content: `${r.mname}: d\xF9ng ${r.used} ${r.unit}, \u0111\u1ECBnh m\u1EE9c ${r.norm_use} (${r.diff > 0 ? "v\u01B0\u1EE3t" : "thi\u1EBFu"} ${Math.abs(r.diff)}) \u2014 b\xE1o c\xE1o ${r.rcode}, c\u1EA7n ki\u1EC3m tra`, impact: r.diff > 0 ? "C\xF3 th\u1EC3 hao h\u1EE5t v\u1EADt t\u01B0 v\u01B0\u1EE3t \u0111\u1ECBnh m\u1EE9c" : "C\xF3 th\u1EC3 thi\u1EBFu v\u1EADt t\u01B0 trong s\u1EA3n ph\u1EA9m ho\u1EB7c ghi sai s\u1ED1", due: null });
        for (const c of db.prepare(`SELECT c.*, m.name AS mname, m.unit FROM consumable_cycles c JOIN materials m ON m.id = c.material_id WHERE c.abnormal = 1 AND julianday('now') - julianday(c.closed_at) <= 30`).all())
          want.set(`CKVT:${c.code}:bat_thuong`, { o: { workshop_id: null, manager_id: c.giver_id, code: c.code }, group: "vat_tu", pr: 2, content: `Chu k\u1EF3 ${c.code} (${c.mname}) ti\xEAu hao b\u1EA5t th\u01B0\u1EDDng: ${c.consumed_qty} ${c.unit} cho ${c.output_qty} s\u1EA3n ph\u1EA9m`, impact: "C\u1EA7n x\xE1c minh l\xFD do, ch\u01B0a k\u1EBFt lu\u1EADn l\u1ED7i", due: null });
        const boLe = require_iqc().param(db, "ngay_bo_le_ton_lau", {}, 2);
        for (const l of db.prepare(`${wipQ} AND l.phase = 'cho_dong_hop' AND julianday('now') - julianday(l.created_at) > ?`).all(boLe))
          want.set(`BTP:${l.code}:cho_dong_hop`, { o: { workshop_id: l.workshop_id, manager_id: l.leader_id || l.manager_id, code: l.order_code }, target: l.code, group: "tien_do", pr: 2, content: `L\xF4 ${l.code}: ${l.qty} b\u1ED9 \u0111\u1EA1t QC ch\u01B0a \u0111\xF3ng h\u1ED9p qu\xE1 2 ng\xE0y`, impact: "Ch\u01B0a nh\u1EADp kho \u0111\u01B0\u1EE3c, ch\u01B0a b\xE1n \u0111\u01B0\u1EE3c", due: null });
        for (const o of orders.filter((x) => x.pack_spec_id)) {
          const m = mm[o.id];
          const intransit = db.prepare(`SELECT COALESCE(SUM(t.sent_qty), 0) v FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id WHERE l.order_id = ? AND l.phase = 'cho_dong_hop' AND t.status = 'cho_nhan'`).get(o.id).v;
          const gap = Math.round((m.qc_pass - m.packed - m.waiting_pack_lots - intransit) * 1e3) / 1e3;
          if (m.packed > 0 && gap !== 0) want.set(`LSX:${o.code}:lech_bo_hop`, { o, group: "chat_luong", pr: 1, content: `L\u1EC7nh ${o.code}: s\u1ED1 b\u1ED9 \u0111\u1EA1t QC l\u1EC7ch v\u1EDBi s\u1ED1 \u0111\xE3 \u0111\xF3ng h\u1ED9p + ch\u1EDD \u0111\xF3ng h\u1ED9p (${gap > 0 ? "thi\u1EBFu" : "th\u1EEBa"} ${Math.abs(gap)} b\u1ED9)`, impact: "C\u1EA7n \u0111\u1ED1i chi\u1EBFu tr\u01B0\u1EDBc khi nh\u1EADp kho", due: null });
        }
        for (const k of db.prepare(`SELECT k.*, o.code AS order_code, o.workshop_id, o.manager_id FROM packings k JOIN production_orders o ON o.id = k.order_id WHERE k.packaging_flag = 1 AND k.status != 'huy' AND o.status NOT IN ('da_dong','huy')`).all())
          want.set(`DH:${k.code}:bao_bi`, { o: ord(k), target: k.code, group: "vat_tu", pr: 2, content: `Phi\u1EBFu \u0111\xF3ng h\u1ED9p ${k.code}: bao b\xEC d\xF9ng l\u1EC7ch so v\u1EDBi s\u1ED1 h\u1ED9p \u0111\xF3ng`, impact: "C\u1EA7n ki\u1EC3m tra hao h\u1EE5t bao b\xEC", due: null });
        for (const r of db.prepare(`SELECT o.code AS order_code, o.workshop_id, o.manager_id, p.reported_by, u.full_name FROM production_orders o JOIN production_reports p ON p.order_id = o.id JOIN report_materials rm ON rm.report_id = p.id JOIN users u ON u.id = p.reported_by
      WHERE o.status IN ('cho_quyet_toan') AND p.status != 'tra_lai' GROUP BY o.id, p.reported_by`).all()) {
          const bal = require_v27().ledger(db, db.prepare("SELECT id FROM production_orders WHERE code = ?").get(r.order_code).id, r.reported_by);
          const left = Object.values(bal).filter((x) => x.balance > 0).length;
          if (left) want.set(`SVT:${r.order_code}:${r.reported_by}`, { o: ord(r), group: "vat_tu", pr: 1, content: `${r.full_name} c\xF2n ${left} lo\u1EA1i v\u1EADt t\u01B0 c\u1EE7a l\u1EC7nh ${r.order_code} ch\u01B0a quy\u1EBFt to\xE1n (ch\u01B0a tr\u1EA3 ho\u1EB7c ch\u01B0a gi\u1EA3i tr\xECnh)`, impact: "Ch\u01B0a \u0111\xF3ng \u0111\u01B0\u1EE3c l\u1EC7nh", due: null });
        }
        for (const c of db.prepare(`SELECT c.*, m.name AS mname, m.unit, u.full_name FROM consumable_cycles c JOIN materials m ON m.id = c.material_id JOIN users u ON u.id = c.receiver_id WHERE c.status = 'dang_dung' AND julianday('now') - julianday(c.start_date) > 30`).all())
          want.set(`CKVT:${c.code}:qua_han`, { o: { workshop_id: null, manager_id: c.giver_id, code: c.code }, group: "vat_tu", pr: 3, content: `${c.full_name} gi\u1EEF ${c.mname} (chu k\u1EF3 ${c.code}) qu\xE1 30 ng\xE0y ch\u01B0a k\u1EBFt th\xFAc \u2014 c\u1EA7n \u0111\u1ED1i chi\u1EBFu s\u1ED1 c\xF2n l\u1EA1i`, impact: "Ch\u01B0a x\xE1c l\u1EADp \u0111\u01B0\u1EE3c \u0111\u1ECBnh m\u1EE9c th\u1EF1c t\u1EBF", due: null });
        for (const e of db.prepare(`SELECT e.user_id, u.full_name, COUNT(*) n, MIN(o.workshop_id) workshop_id, MIN(o.manager_id) manager_id FROM labor_entries e JOIN users u ON u.id = e.user_id JOIN production_orders o ON o.id = e.order_id
      WHERE e.status = 'cho_duyet' AND julianday('now') - julianday(e.created_at) > 3 GROUP BY e.user_id`).all())
          want.set(`TC:${e.user_id}:cho_duyet`, { o: { workshop_id: e.workshop_id, manager_id: e.manager_id, code: "TC-" + e.user_id }, group: "tien_cong", pr: 2, content: `${e.full_name} c\xF3 ${e.n} d\xF2ng ti\u1EC1n c\xF4ng ch\u1EDD nghi\u1EC7m thu qu\xE1 3 ng\xE0y`, impact: "Ch\u1EADm t\xEDnh l\u01B0\u01A1ng", due: null });
        for (const d of db.prepare(`SELECT MIN(p.code) a, MAX(p.code) b, COUNT(*) n, o.code AS order_code, o.workshop_id, o.manager_id FROM production_reports p JOIN production_orders o ON o.id = p.order_id
      WHERE p.status != 'tra_lai' AND p.work_date IS NOT NULL GROUP BY p.order_id, p.stage_id, p.reported_by, p.work_date, COALESCE(p.shift, ''), p.quantity HAVING COUNT(*) > 1`).all())
          want.set(`TRUNG:${d.a}:${d.b}`, { o: ord(d), target: d.a, group: "tien_cong", pr: 1, content: `Nghi ghi tr\xF9ng s\u1EA3n l\u01B0\u1EE3ng: ${d.n} b\xE1o c\xE1o gi\u1ED1ng nhau (${d.a}, ${d.b}) \u2014 c\u1EA7n ki\u1EC3m tra tr\u01B0\u1EDBc khi duy\u1EC7t ti\u1EC1n c\xF4ng`, impact: "Nguy c\u01A1 t\xEDnh tr\xF9ng s\u1EA3n l\u01B0\u1EE3ng v\xE0 ti\u1EC1n c\xF4ng", due: null });
        for (const [k, w] of require_brand_core().brandAlerts(db)) want.set(k, w);
        for (const [k, w] of require_iqc().alerts(db)) want.set(k, w);
        const open = db.prepare(`SELECT * FROM alerts WHERE resolved = 0 AND source_key IS NOT NULL`).all();
        for (const a of open) if (!want.has(a.source_key)) {
          db.prepare(`UPDATE alerts SET resolved = 1, status = 'da_dong' WHERE id = ?`).run(a.id);
          audit(db, { user: null, action: "dong_canh_bao", objectType: "alert", objectCode: a.code, reason: "\u0110i\u1EC1u ki\u1EC7n c\u1EA3nh b\xE1o \u0111\xE3 h\u1EBFt (theo ch\u1EE9ng t\u1EEB)" });
        }
        const has = new Set(open.map((a) => a.source_key));
        for (const [key, w] of want) if (!has.has(key)) {
          db.prepare(`INSERT INTO alerts (code, group_code, priority, content, target, impact, workshop_id, assignee_id, due_date, status, source_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'moi', ?)`).run(nextAlertCode(db), w.group, w.pr, w.content, w.target || w.o.code, w.impact, w.o.workshop_id, w.o.manager_id, w.due, key);
        }
      }
      module.exports = { packSize, nextAlertCode, STATUS, TABS, tabOf, DONE, PRIORITY, metricsMap, derive, orderMetrics, setStatus, advance, materialNeeds, materialIssued, refreshRequest, hooks, syncAlerts, today, days, nowIso };
    }
  });

  // src/v28-core.js
  var require_v28_core = __commonJS({
    "src/v28-core.js"(exports, module) {
      "use strict";
      var { Denied } = require_approval();
      var C = require_production_core();
      var r0 = (x) => Math.round(x || 0);
      var r3 = (x) => Math.round((x || 0) * 1e3) / 1e3;
      var periodOf = (d) => String(d || C.today()).slice(0, 7);
      function assertOpen(db, date) {
        const period = periodOf(date);
        const p = db.prepare("SELECT locked FROM periods WHERE period = ?").get(period);
        if (p && p.locked) throw new Denied(423, "PERIOD_LOCKED", `K\u1EF3 ${period} \u0111\xE3 kh\xF3a d\u1EEF li\u1EC7u. Mu\u1ED1n \u0111i\u1EC1u ch\u1EC9nh ph\u1EA3i m\u1EDF k\u1EF3 theo quy tr\xECnh ph\xEA duy\u1EC7t.`);
        if (!p) db.prepare("INSERT INTO periods (period, locked) VALUES (?, 0)").run(period);
        return period;
      }
      function fgOnHand(db, warehouseId, skuId) {
        const rec = db.prepare(`SELECT COALESCE(SUM(f.received_qty), 0) v FROM fg_receipts f JOIN production_orders o ON o.id = f.order_id
    WHERE f.warehouse_id = ? AND o.sku_id = ? AND f.status IN ('da_nhap','nhap_thieu','nhap_mot_phan')`).get(warehouseId, skuId).v;
        const mv = db.prepare("SELECT COALESCE(SUM(qty), 0) v FROM fg_moves WHERE warehouse_id = ? AND sku_id = ?").get(warehouseId, skuId).v;
        const pending = db.prepare(`SELECT COALESCE(SUM(l.qty), 0) v FROM delivery_lines l JOIN deliveries d ON d.id = l.delivery_id WHERE d.warehouse_id = ? AND l.sku_id = ? AND d.status = 'cho_xuat'`).get(warehouseId, skuId).v + db.prepare(`SELECT COALESCE(SUM(qty), 0) v FROM item_conversions WHERE from_warehouse_id = ? AND sku_id = ? AND status = 'cho_duyet'`).get(warehouseId, skuId).v;
        const onHand = r3(rec + mv);
        return { onHand, reserved: r3(pending), available: r3(onHand - pending) };
      }
      function fgUnitCost(db, skuId) {
        const r = db.prepare(`SELECT SUM(f.received_qty * f.unit_cost) v, SUM(f.received_qty) q FROM fg_receipts f JOIN production_orders o ON o.id = f.order_id
    WHERE o.sku_id = ? AND f.unit_cost IS NOT NULL AND f.received_qty > 0`).get(skuId);
        const m = db.prepare(`SELECT SUM(qty * unit_cost) v, SUM(qty) q FROM fg_moves WHERE sku_id = ? AND qty > 0 AND unit_cost IS NOT NULL`).get(skuId);
        const v = (r && r.v || 0) + (m && m.v || 0), q = (r && r.q || 0) + (m && m.q || 0);
        return q ? v / q : null;
      }
      function addLedger(db, e) {
        if (db.prepare("SELECT 1 FROM partner_ledger WHERE source_type = ? AND source_id = ?").get(e.source_type, e.source_id)) return null;
        return db.prepare(`INSERT INTO partner_ledger (partner_id, side, doc_type, doc_code, doc_date, due_date, amount, note, source_type, source_id, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(e.partner_id, e.side, e.doc_type, e.doc_code, e.doc_date, e.due_date || null, r0(e.amount), e.note || null, e.source_type, e.source_id, e.created_by, C.nowIso()).lastInsertRowid;
      }
      var addDays = (d, n) => {
        const x = /* @__PURE__ */ new Date(d + "T00:00:00Z");
        x.setUTCDate(x.getUTCDate() + (n || 0));
        return x.toISOString().slice(0, 10);
      };
      function afterMove(db, moveId, user) {
        const s = db.prepare("SELECT * FROM stock_moves WHERE id = ?").get(moveId);
        if (!s || !s.po_line_id || s.move_type !== "nhap" || !["da_ky_nhan", "nhan_thieu"].includes(s.status)) return;
        if (db.prepare(`SELECT 1 FROM partner_ledger WHERE source_type = 'stock_move' AND source_id = ?`).get(s.id)) return;
        const got = s.received_qty != null ? s.received_qty : s.quantity;
        const line = db.prepare("SELECT * FROM purchase_order_lines WHERE id = ?").get(s.po_line_id);
        db.prepare("UPDATE purchase_order_lines SET received_qty = received_qty + ? WHERE id = ?").run(got, line.id);
        const po = db.prepare("SELECT * FROM purchase_orders WHERE id = ?").get(line.po_id);
        const left = db.prepare("SELECT COUNT(*) n FROM purchase_order_lines WHERE po_id = ? AND received_qty < qty - 1e-9").get(po.id).n;
        db.prepare("UPDATE purchase_orders SET status = ? WHERE id = ?").run(left ? "dang_nhan" : "da_nhan_du", po.id);
        const sup = db.prepare("SELECT pay_days FROM customers WHERE id = ?").get(po.supplier_id) || {};
        const date = (s.signed_at || C.nowIso()).slice(0, 10);
        if (got > 0) {
          const m = db.prepare("SELECT code, unit FROM materials WHERE id = ?").get(line.material_id) || {};
          const lid = addLedger(db, {
            partner_id: po.supplier_id,
            side: "phai_tra",
            doc_type: "nhap_mua",
            doc_code: s.code,
            doc_date: date,
            due_date: addDays(date, sup.pay_days || 30),
            amount: got * line.price,
            note: `Nh\u1EADp theo \u0111\u01A1n mua ${po.code} \xB7 ${m.code}${line.supplier_item_code ? " (m\xE3 NCC " + line.supplier_item_code + ")" : ""} \xB7 ${got} ${m.unit || ""}`,
            source_type: "stock_move",
            source_id: s.id,
            created_by: user.id
          });
          if (lid) db.prepare("UPDATE partner_ledger SET material_id = ?, supplier_item_code = ? WHERE id = ?").run(line.material_id, line.supplier_item_code || null, lid);
        }
      }
      var ELEMENTS = { nvl: "Nguy\xEAn v\u1EADt li\u1EC7u", bao_bi: "Bao b\xEC", vat_tu_phu: "V\u1EADt t\u01B0 ph\u1EE5", nhan_cong: "Nh\xE2n c\xF4ng", chung: "Chi ph\xED s\u1EA3n xu\u1EA5t chung" };
      function costOf(db, o, opt = {}) {
        const to = opt.to || "9999-12-31";
        const m = C.orderMetrics(db, o);
        const act = { nvl: 0, bao_bi: 0, vat_tu_phu: 0, nhan_cong: 0, chung: 0 };
        for (const r of db.prepare(`SELECT s.move_type, m.category, COALESCE(s.received_qty, s.quantity) q, COALESCE(s.unit_price, m.unit_price, 0) p FROM stock_moves s JOIN materials m ON m.id = s.material_id
      WHERE s.order_id = ? AND s.cycle_id IS NULL AND s.status IN ('da_ky_nhan','nhan_thieu') AND substr(COALESCE(s.signed_at, s.created_at), 1, 10) <= ?`).all(o.id, to)) {
          const k = r.category === "bao_bi" ? "bao_bi" : "nvl";
          act[k] += (r.move_type === "xuat" ? 1 : -1) * r.q * r.p;
        }
        act.nhan_cong = db.prepare(`SELECT COALESCE(SUM(amount), 0) v FROM labor_entries WHERE order_id = ? AND status = 'da_duyet' AND work_date <= ?`).get(o.id, to).v;
        const laborPending = db.prepare(`SELECT COALESCE(SUM(amount), 0) v FROM labor_entries WHERE order_id = ? AND status = 'cho_duyet'`).get(o.id).v;
        act.chung = db.prepare(`SELECT COALESCE(SUM(a.amount), 0) v FROM cost_allocations a JOIN cost_pools p ON p.id = a.pool_id WHERE a.order_id = ? AND p.period <= ?`).get(o.id, periodOf(to)).v;
        const pg = (db.prepare("SELECT product_group FROM skus WHERE id = ?").get(o.sku_id) || {}).product_group;
        const cyc = db.prepare(`SELECT c.material_id, m.unit_price, SUM(c.consumed_qty) c, SUM(c.output_qty) q, COUNT(*) n FROM consumable_cycles c JOIN materials m ON m.id = c.material_id
      LEFT JOIN teams t ON t.id = c.team_id WHERE c.status = 'da_ket_thuc' AND c.output_qty > 0 AND (t.product_group = ? OR c.team_id IS NULL) GROUP BY c.material_id`).all(pg);
        let consNote = cyc.length ? cyc.some((x) => x.n < 3) ? "tam_tinh" : "du_du_lieu" : "chua_xac_dinh";
        const consPerUnit = cyc.reduce((a, x) => a + x.c / x.q * (x.unit_price || 0), 0);
        act.vat_tu_phu = consPerUnit * m.qc_pass;
        const stdFor = (qty) => {
          const s = { nvl: 0, bao_bi: 0, vat_tu_phu: consPerUnit * qty, nhan_cong: 0, chung: null };
          for (const n of C.materialNeeds(db, o, qty)) {
            const price = (db.prepare("SELECT unit_price FROM materials WHERE id = ?").get(n.material_id) || {}).unit_price || 0;
            s[n.basis === "hop" ? "bao_bi" : "nvl"] += n.need * price;
          }
          const rate = db.prepare(`SELECT COALESCE(SUM(unit_price), 0) v FROM labor_rates WHERE status = 'da_duyet' AND basis = 'bo' AND (sku_id = ? OR (sku_id IS NULL AND product_group = ?))`).get(o.sku_id, pg).v;
          s.nhan_cong = rate * qty;
          return s;
        };
        const std = stdFor(m.qc_pass), stdPlan = stdFor(o.plan_qty);
        const total = Object.values(act).reduce((a, v) => a + v, 0);
        const done = ["hoan_thanh", "da_dong", "cho_quyet_toan"].includes(o.status);
        const wipQty = done ? 0 : (m.wip || 0) + (m.wip_lots || 0);
        const eq = m.qc_pass + 0.5 * wipQty;
        const unit = eq > 0 ? total / eq : null;
        const finished = done ? total : unit ? Math.min(total, unit * m.imported) : 0;
        const elements = Object.keys(ELEMENTS).map((k) => ({ key: k, label: ELEMENTS[k], standard: std[k] == null ? null : r0(std[k]), actual: r0(act[k]), variance: std[k] == null || !done ? null : r0(act[k] - std[k]) }));
        return {
          elements,
          standard_total: r0(Object.values(std).reduce((a, v) => a + (v || 0), 0)),
          standard_plan_total: r0(Object.values(stdPlan).reduce((a, v) => a + (v || 0), 0)),
          actual_total: r0(total),
          variance_total: done ? r0(total - Object.values(std).reduce((a, v) => a + (v || 0), 0)) : null,
          settled: done,
          labor_pending: r0(laborPending),
          qc_pass: m.qc_pass,
          imported: m.imported,
          wip_qty: wipQty,
          equivalent_qty: r3(eq),
          unit_cost: unit == null ? null : Math.round(unit * 100) / 100,
          finished_cost: r0(finished),
          wip_cost: r0(total - finished),
          consumables_basis: consNote,
          method: "D\u1EDF dang theo s\u1EA3n l\u01B0\u1EE3ng t\u01B0\u01A1ng \u0111\u01B0\u01A1ng (b\u1ED9 \u0111ang d\u1EDF t\xEDnh 50%); v\u1EADt t\u01B0 ph\u1EE5 t\u1EA1m t\xEDnh theo \u0111\u1ECBnh m\u1EE9c th\u1EF1c t\u1EBF b\xECnh qu\xE2n"
        };
      }
      module.exports = { assertOpen, periodOf, fgOnHand, fgUnitCost, addLedger, afterMove, costOf, ELEMENTS, addDays };
    }
  });

  // src/seed.js
  var require_seed = __commonJS({
    "src/seed.js"(exports, module) {
      "use strict";
      var { hashPassword } = require_alias_auth();
      function iso(d) {
        return d.toISOString().slice(0, 10);
      }
      function addDays(n) {
        const d = /* @__PURE__ */ new Date();
        d.setUTCDate(d.getUTCDate() + n);
        return d;
      }
      function seed(db, { password = process.env.SEED_PASSWORD || "KingFishing@2026" } = {}) {
        const has = db.prepare("SELECT COUNT(*) n FROM users").get().n;
        if (has) return false;
        const pw = hashPassword(password);
        const tx = db.transaction(() => {
          db.prepare(`INSERT INTO companies (code, name) VALUES ('KF', 'C\xF4ng ty TNHH King Fishing')`).run();
          const dep = (c, n) => db.prepare("INSERT INTO departments (code, name) VALUES (?, ?)").run(c, n).lastInsertRowid;
          const dSX = dep("SX", "S\u1EA3n xu\u1EA5t"), dKT = dep("KT", "K\u1EBF to\xE1n"), dKH = dep("KH", "K\u1EBF ho\u1EA1ch");
          dep("QC", "Ch\u1EA5t l\u01B0\u1EE3ng");
          const ws = (c, n) => db.prepare("INSERT INTO workshops (code, name, department_id) VALUES (?, ?, ?)").run(c, n, dSX).lastInsertRowid;
          const X01 = ws("X01", "\u0110\u1ECBa \u0111i\u1EC3m s\u1EA3n xu\u1EA5t ch\xEDnh");
          const whIns = db.prepare(`INSERT INTO warehouses (code, name, workshop_id, function, location, owner) VALUES (?, ?, ?, ?, ?, ?)`);
          whIns.run("K01", "Kho v\u1EADt t\u01B0 s\u1EA3n xu\u1EA5t", X01, "vat_tu", "Khu A \u2013 t\u1EA7ng tr\u1EC7t", "C\xF4ng ty");
          whIns.run("K02", "Kho th\xE0nh ph\u1EA9m", X01, "thanh_pham", "Khu B \u2013 t\u1EA7ng tr\u1EC7t", "C\xF4ng ty");
          whIns.run("K03", "Kho h\xE0ng kinh doanh", X01, "kinh_doanh", "Khu C \u2013 c\u1EEDa h\xE0ng", "C\xF4ng ty");
          db.prepare(`INSERT INTO brands (code, name) VALUES ('KFPRO', 'KF Pro'), ('YG', 'YG'), ('RS', 'RS Raison')`).run();
          db.prepare(`INSERT INTO customers (code, name, is_oem) VALUES ('HL', 'C\xF4ng ty H\u1EA3i Long', 1)`).run();
          const user = (u, n) => db.prepare("INSERT INTO users (username, full_name, password_hash) VALUES (?, ?, ?)").run(u, n, pw).lastInsertRowid;
          const hung = user("hung", "Tr\u1EA7n Minh H\xF9ng"), ha = user("ha", "L\xEA Thu H\xE0"), bao = user("bao", "Ph\u1EA1m Qu\u1ED1c B\u1EA3o"), tung = user("tung", "V\xF5 Thanh T\xF9ng"), chau = user("chau", "\u0110\u1ED7 Minh Ch\xE2u"), an = user("an", "Nguy\u1EC5n V\u0103n An");
          db.prepare("UPDATE workshops SET manager_id = ? WHERE id = ?").run(tung, X01);
          const role = (uid, r, o = {}) => db.prepare(`INSERT INTO user_roles (user_id, role, company_id, department_id, workshop_id, approval_limit, valid_from, valid_to)
      VALUES (?, ?, 1, ?, ?, ?, ?, ?)`).run(uid, r, o.dep || null, o.ws || null, o.limit || 0, o.from || null, o.to || null);
          role(hung, "giam_doc", { limit: 5e8 });
          role(hung, "quan_ly_xuong", { ws: X01, dep: dSX });
          role(hung, "ke_toan", { dep: dKT });
          role(ha, "pho_giam_doc");
          role(bao, "truong_phong", { dep: dKH, limit: 3e7 });
          role(tung, "quan_ly_xuong", { ws: X01, dep: dSX });
          role(chau, "ke_toan", { dep: dKT });
          role(chau, "kho", { ws: X01 });
          role(an, "nhan_vien", { ws: X01 });
          const now = /* @__PURE__ */ new Date(), cur = iso(now).slice(0, 7);
          const prevD = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)), prev = iso(prevD).slice(0, 7);
          db.prepare("INSERT INTO periods (period, locked, locked_by, locked_at) VALUES (?, 1, ?, ?), (?, 0, NULL, NULL)").run(prev, chau, (/* @__PURE__ */ new Date()).toISOString(), cur);
          const doc = (code, type, title, wsId, value, period, status, by, checked) => db.prepare(`INSERT INTO documents (code, doc_type, title, workshop_id, value, cost_price, period, status, created_by, checked_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, type, title, wsId, value, Math.round(value * 0.82), period, status, by, checked || null);
          doc("PX-0018", "xuat_vat_tu", "Xu\u1EA5t c\u01B0\u1EDBc PE 0.3 mm cho LSX-024", X01, 865e5, cur, "cho_duyet", hung, chau);
          doc("PX-0031", "xuat_vat_tu", "Xu\u1EA5t khoen inox cho LSX-031", X01, 42e6, cur, "cho_duyet", tung, chau);
          doc("PX-0035", "xuat_vat_tu", "Xu\u1EA5t keo epoxy cho nh\xF3m phao", X01, 25e6, cur, "cho_duyet", tung, null);
          doc("PX-0040", "xuat_vat_tu", "Xu\u1EA5t ph\u1EE5 ki\u1EC7n \u0111\xF3ng g\xF3i", X01, 6e8, cur, "cho_duyet", tung, chau);
          doc("PX-0009", "xuat_vat_tu", "Xu\u1EA5t c\u01B0\u1EDBc th\xE1ng tr\u01B0\u1EDBc", X01, 12e6, prev, "nhap", tung, null);
          const at = (n) => addDays(n).toISOString();
          db.prepare(`INSERT INTO delegations (code, from_user, to_user, reason, starts_at, ends_at, doc_type, workshop_id, approval_limit, status, created_at)
      VALUES ('UQ-001', ?, ?, '\u0110i c\xF4ng t\xE1c', ?, ?, 'xuat_vat_tu', NULL, 100000000, 'hieu_luc', ?)`).run(hung, ha, at(-3), at(7), at(-3));
          db.prepare(`INSERT INTO delegations (code, from_user, to_user, reason, starts_at, ends_at, doc_type, workshop_id, approval_limit, status, created_at)
      VALUES ('UQ-002', ?, ?, '\u0110i c\xF4ng t\xE1c', ?, ?, 'xuat_vat_tu', NULL, 100000000, 'hieu_luc', ?)`).run(hung, bao, at(-12), at(-5), at(-12));
          db.prepare(`INSERT INTO tasks (code, title, workshop_id, assigned_by, assignee_id) VALUES ('NV-001', 'K\xFD nh\u1EADn 1.200 cu\u1ED9n c\u01B0\u1EDBc PE', ?, ?, ?)`).run(X01, tung, an);
          db.prepare(`INSERT INTO production_reports (code, order_code, quantity, workshop_id, reported_by) VALUES ('SL-311', 'LSX-024', 420, ?, ?)`).run(X01, an);
          db.prepare(`INSERT INTO production_reports (code, order_code, quantity, workshop_id, reported_by) VALUES ('SL-312', 'LSX-031', 180, ?, ?)`).run(X01, tung);
          const admin = user("admin", "Qu\u1EA3n tr\u1ECB h\u1EC7 th\u1ED1ng");
          role(admin, "quan_tri");
          const mat = (c, n, u, g, min, price) => db.prepare("INSERT INTO materials (code, name, unit, group_name, min_stock, unit_price) VALUES (?, ?, ?, ?, ?, ?)").run(c, n, u, g, min, price).lastInsertRowid;
          const mCuoc = mat("CUOC-PE03", "C\u01B0\u1EDBc PE 0.3 mm", "cu\u1ED9n", "C\u01B0\u1EDBc", 500, 18e3);
          const mKhoen = mat("KHOEN-INOX", "Khoen inox", "c\xE1i", "Ph\u1EE5 ki\u1EC7n", 2e3, 1200);
          const mOng = mat("ONG-CARBON27", "\u1ED0ng carbon 2.7 m", "c\xE2y", "Ph\xF4i c\u1EA7n", 200, 95e3);
          const mKeo = mat("KEO-EPOXY", "Keo epoxy", "kg", "H\xF3a ch\u1EA5t", 20, 21e4);
          const K01 = db.prepare(`SELECT id FROM warehouses WHERE code = 'K01'`).get().id;
          db.prepare("UPDATE workshops SET warehouse_id = ? WHERE id = ?").run(K01, X01);
          const yymm = cur.replace("-", "").slice(2);
          const mv = (code, type, wh, m, q, price, by, to, status) => db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, created_by, receiver_id, status, signed_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, type, wh, m, q, price, cur, "T\u1ED3n \u0111\u1EA7u k\u1EF3", by, to, status, status === "da_ky_nhan" ? (/* @__PURE__ */ new Date()).toISOString() : null, (/* @__PURE__ */ new Date()).toISOString());
          mv(`PN-${yymm}-0001`, "nhap", K01, mCuoc, 3400, 18e3, tung, chau, "da_ky_nhan");
          mv(`PN-${yymm}-0002`, "nhap", K01, mKhoen, 15e3, 1200, tung, chau, "da_ky_nhan");
          mv(`PN-${yymm}-0003`, "nhap", K01, mKeo, 15, 21e4, tung, chau, "da_ky_nhan");
          mv(`PN-${yymm}-0004`, "nhap", K01, mOng, 640, 95e3, tung, chau, "da_ky_nhan");
          mv(`PX-${yymm}-0001`, "xuat", K01, mCuoc, 1200, 18e3, chau, an, "cho_ky_nhan");
          seedProduction(db, { cur, users: { hung, tung, chau, an, pw }, X01 });
          const TPL = {
            vat_tu: ["Thi\u1EBFu v\u1EADt t\u01B0 cho l\u1EC7nh s\u1EA3n xu\u1EA5t", "LSX-", "D\u1EEBng chuy\u1EC1n d\u1EF1 ki\u1EBFn 4 gi\u1EDD"],
            tien_do: ["L\u1EC7nh s\u1EA3n xu\u1EA5t ch\u1EADm ti\u1EBFn \u0111\u1ED9", "LSX-", "Ch\u1EADm giao 1 l\xF4 h\xE0ng"],
            chat_luong: ["T\u1EF7 l\u1EC7 l\u1ED7i QC v\u01B0\u1EE3t ng\u01B0\u1EE1ng 3%", "C\xF4ng \u0111o\u1EA1n qu\u1EA5n khoen ", "T\u0103ng h\xE0ng l\xE0m l\u1EA1i"],
            may_moc: ["M\xE1y \u0111\u1EBFn h\u1EA1n b\u1EA3o tr\xEC \u0111\u1ECBnh k\u1EF3", "M\xE1y \xE9p M-", "R\u1EE7i ro d\u1EEBng m\xE1y"],
            giao_viec: ["Nhi\u1EC7m v\u1EE5 \u0111\xE3 giao ch\u01B0a k\xFD nh\u1EADn", "NV-", "Ch\u1EADm kh\u1EDFi \u0111\u1ED9ng c\xF4ng vi\u1EC7c"],
            phe_duyet: ["Ch\u1EE9ng t\u1EEB ch\u1EDD ph\xEA duy\u1EC7t qu\xE1 th\u1EDDi h\u1EA1n", "PX-", "Ch\u01B0a xu\u1EA5t \u0111\u01B0\u1EE3c v\u1EADt t\u01B0"],
            cong_no: ["C\xF4ng n\u1EE3 kh\xE1ch h\xE0ng qu\xE1 h\u1EA1n thanh to\xE1n", "KH H\u1EA3i Long \u2013 H\u0110 ", "\u1EA2nh h\u01B0\u1EDFng d\xF2ng ti\u1EC1n"],
            hop_dong_oem: ["H\u1EE3p \u0111\u1ED3ng OEM s\u1EAFp \u0111\u1EBFn h\u1EA1n giao", "OEM-", "Nguy c\u01A1 ph\u1EA1t h\u1EE3p \u0111\u1ED3ng"]
          };
          const groups = Object.keys(TPL), OFF = [-5, -2, 0, 1, 3, -1, 7, null, 0, -9, 2, 14, null], PRS = [0, 1, 2, 1, 3, 2, 0, 2, 1, 3, 1, 2];
          const STS = ["moi", "dang_xu_ly", "cho_phe_duyet", "dang_xu_ly"], WSS = [X01, X01, X01], PEOPLE = [an, ha, bao, chau, tung];
          const ins = db.prepare(`INSERT INTO alerts (code, group_code, priority, content, target, impact, workshop_id, assignee_id, due_date, status, est_value) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
          for (let i = 0; i < 46; i++) {
            const g = groups[i % 8], t = TPL[g], off = OFF[i % 13];
            ins.run("CB-" + (1001 + i), g, PRS[i % 12], t[0], t[1] + (10 + i), t[2], WSS[i * 5 % 3], PEOPLE[i * 3 % 5], off === null ? null : iso(addDays(off)), STS[i % 4], (i * 37 % 90 + 10) * 1e6);
          }
        });
        tx();
        return true;
      }
      function seedProduction(db, { cur, users, X01 }) {
        const { hung, tung, chau, an, pw } = users;
        const user = (u, n2) => db.prepare("INSERT INTO users (username, full_name, password_hash) VALUES (?, ?, ?)").run(u, n2, pw).lastInsertRowid;
        const role = (uid, r, ws, team2, wh) => db.prepare("INSERT INTO user_roles (user_id, role, company_id, workshop_id, team_id, warehouse_id) VALUES (?, ?, 1, ?, ?, ?)").run(uid, r, ws || null, team2 || null, wh || null);
        const team = (c, n2, pg, leader, note) => db.prepare("INSERT INTO teams (code, name, workshop_id, product_group, leader_id, scope_note) VALUES (?, ?, ?, ?, ?, ?)").run(c, n2, X01, pg, leader, note).lastInsertRowid;
        const member = (t, u, from) => db.prepare("INSERT INTO team_members (team_id, user_id, valid_from) VALUES (?, ?, ?)").run(t, u, from);
        const id = (t, c) => db.prepare(`SELECT id FROM ${t} WHERE code = ?`).get(c).id;
        const lan = user("lan", "V\u0169 Th\u1ECB Lan");
        role(lan, "qc");
        const mai = user("mai", "L\xEA Th\u1ECB Mai"), duc = user("duc", "Ph\u1EA1m Quang \u0110\u1EE9c");
        const duy = user("duy", "Nguy\u1EC5n Duy");
        const hoa = user("hoa", "Ng\xF4 Th\u1ECB Hoa"), phuc = user("phuc", "\u0110\u1EB7ng V\u0103n Ph\xFAc"), trang = user("trang", "B\xF9i Thu Trang");
        const thu = user("thu", "Phan Th\u1ECB Thu");
        for (const u of [hoa, phuc, trang, thu]) role(u, "nhan_vien", X01);
        const T = {
          THEO: team("NTHEO", "Nh\xF3m s\u1EA3n xu\u1EA5t th\u1EBBo", "theo", tung, "Th\u1EBBo c\xE2u c\xE1c lo\u1EA1i"),
          TRUC: team("NTRUC", "Nh\xF3m s\u1EA3n xu\u1EA5t tr\u1EE5c", "truc", duc, "Tr\u1EE5c c\xE2u c\xE1c lo\u1EA1i"),
          PHAO: team("NPHAO", "Nh\xF3m s\u1EA3n xu\u1EA5t phao", "phao", mai, "Phao c\xE2u c\xE1c lo\u1EA1i")
        };
        db.prepare(`UPDATE user_roles SET team_id = ? WHERE user_id = ? AND role = 'quan_ly_xuong'`).run(T.THEO, tung);
        role(duc, "quan_ly_xuong", X01, T.TRUC);
        role(mai, "quan_ly_xuong", X01, T.PHAO);
        role(duy, "kho", X01, null, id("warehouses", "K02"));
        const d0 = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
        member(T.THEO, an, d0);
        member(T.TRUC, an, d0);
        member(T.THEO, thu, d0);
        for (const u of [hoa, phuc, trang]) member(T.PHAO, u, d0);
        const K = { [X01]: id("warehouses", "K01") }, KTP = id("warehouses", "K02");
        db.prepare("UPDATE workshops SET manager_id = ?, warehouse_id = ? WHERE id = ?").run(tung, K[X01], X01);
        for (const [w, k] of [["K01", chau], ["K02", duy], ["K03", chau]]) db.prepare("UPDATE warehouses SET keeper_id = ? WHERE code = ?").run(k, w);
        const B = { YG: id("brands", "YG"), RS: id("brands", "RS"), KF: id("brands", "KFPRO") };
        const st = (g, seq2, code, name, fin) => db.prepare("INSERT INTO stages (product_group, seq, code, name, is_final) VALUES (?, ?, ?, ?, ?)").run(g, seq2, code, name, fin ? 1 : 0);
        [["chuan_bi", "Chu\u1EA9n b\u1ECB"], ["cat_day", "C\u1EAFt d\xE2y"], ["buoc_luoi", "Bu\u1ED9c l\u01B0\u1EE1i"], ["that_dau", "Th\u1EAFt \u0111\u1EA7u th\u1EBBo"], ["kiem_tra", "Ki\u1EC3m tra"], ["kiem_cuoi", "Ho\xE0n thi\u1EC7n & QC cu\u1ED1i"]].forEach(([c, n2], i, a) => st("theo", i + 1, c, n2, i === a.length - 1));
        [["chuan_bi", "Chu\u1EA9n b\u1ECB"], ["cat_day", "C\u1EAFt d\xE2y tr\u1EE5c"], ["lap_phu_kien", "L\u1EAFp ph\u1EE5 ki\u1EC7n"], ["kiem_cuoi", "Ki\u1EC3m cu\u1ED1i & cu\u1ED9n"]].forEach(([c, n2], i, a) => st("truc", i + 1, c, n2, i === a.length - 1));
        [["tao_hinh", "T\u1EA1o h\xECnh"], ["mai", "M\xE0i"], ["son", "S\u01A1n"], ["lap_rap", "L\u1EAFp r\xE1p"], ["can_chinh", "C\xE2n ch\u1EC9nh"], ["kiem_cuoi", "\u0110\xF3ng g\xF3i & QC cu\u1ED1i"]].forEach(([c, n2], i, a) => st("phao", i + 1, c, n2, i === a.length - 1));
        const finalStage = (g) => db.prepare("SELECT id FROM stages WHERE product_group = ? AND is_final = 1").get(g).id;
        const mat = (c, n2, u, g, min, price) => db.prepare("INSERT INTO materials (code, name, unit, group_name, min_stock, unit_price) VALUES (?, ?, ?, ?, ?, ?)").run(c, n2, u, g, min, price).lastInsertRowid;
        const M = {
          L06: mat("LUOI-06", "L\u01B0\u1EE1i c\xE2u #6", "c\xE1i", "L\u01B0\u1EE1i", 2e4, 350),
          L08: mat("LUOI-08", "L\u01B0\u1EE1i c\xE2u #8", "c\xE1i", "L\u01B0\u1EE1i", 2e4, 380),
          DT: mat("DAY-TRUC-20", "D\xE2y tr\u1EE5c 0.20", "m", "D\xE2y", 2e3, 120),
          TN: mat("THAN-NANO", "Th\xE2n phao nano", "c\xE1i", "Phao", 3e3, 2600),
          TM: mat("TAM-PHAO", "T\u0103m phao", "c\xE1i", "Phao", 3e3, 400),
          HP: mat("HOP-THEO", "H\u1ED9p th\u1EBBo", "c\xE1i", "Bao b\xEC", 1e3, 1500),
          TE: mat("TEM-SP", "Tem s\u1EA3n ph\u1EA9m", "c\xE1i", "Bao b\xEC", 2e3, 80)
        };
        M.CU = id("materials", "CUOC-PE03");
        M.KH = id("materials", "KHOEN-INOX");
        M.KE = id("materials", "KEO-EPOXY");
        M.CM = mat("CUOC-THEO-M", "C\u01B0\u1EDBc PE 0.3 c\u1EAFt th\u1EBBo (theo m\xE9t)", "m", "D\xE2y", 5e3, 3);
        db.prepare(`UPDATE materials SET use_unit = 'cm', conv_factor = 100 WHERE id = ?`).run(M.CM);
        M.DD = mat("DAY-DU", "D\xE2y d\xF9 bu\u1ED9c h\u1ED9p", "m", "V\u1EADt t\u01B0 ph\u1EE5", 200, 40);
        const cls = (ids, cat, how) => ids.forEach((m) => db.prepare("UPDATE materials SET category = ?, consume_method = ? WHERE id = ?").run(cat, how, m));
        cls([M.L06, M.L08, M.CM, M.CU, M.DT, M.KH, M.TN, M.TM], "chinh", "dinh_muc");
        cls([M.KE, M.DD], "phu", "chu_ky");
        cls([M.HP, M.TE], "bao_bi", "dong_goi");
        let seq = 10;
        const yymm = cur.replace("-", "").slice(2), now = (/* @__PURE__ */ new Date()).toISOString();
        const move = (type, wh, m, q, by, to, extra = {}) => db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, created_by, receiver_id, status, signed_at, created_at, order_id, received_qty)
    VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, 'da_ky_nhan', ?, ?, ?, ?)`).run(`${type === "nhap" ? "PN" : "PX"}-${yymm}-${String(++seq).padStart(4, "0")}`, type, wh, m, q, cur, extra.ref || "T\u1ED3n \u0111\u1EA7u k\u1EF3", by, to, now, now, extra.order || null, q).lastInsertRowid;
        for (const [m, q] of [[M.L06, 26e4], [M.L08, 18e4], [M.HP, 9e3], [M.TE, 9e3]]) move("nhap", K[X01], m, q, tung, chau);
        move("nhap", K[X01], M.CU, 200, tung, chau);
        move("nhap", K[X01], M.CM, 6e4, tung, chau);
        move("nhap", K[X01], M.DD, 1500, tung, chau);
        for (const [m, q] of [[M.DT, 12e3], [M.KH, 9e3]]) move("nhap", K[X01], m, q, duc, chau);
        for (const [m, q] of [[M.TN, 4e4], [M.TM, 4e4], [M.KE, 10]]) move("nhap", K[X01], m, q, mai, chau);
        const sku = (c, n2, g, u, b) => db.prepare("INSERT INTO skus (code, name, product_group, unit, brand_id) VALUES (?, ?, ?, ?, ?)").run(c, n2, g, u, b).lastInsertRowid;
        const S = {
          RS6: sku("THEO-RS-06", "Th\u1EBBo ch\xE9p RS #6 (10cm)", "theo", "b\u1ED9", B.RS),
          YG8: sku("THEO-YG-08", "Th\u1EBBo r\xF4 YG #8 (12cm)", "theo", "b\u1ED9", B.YG),
          TR18: sku("TRUC-18", "Tr\u1EE5c s\u0103n h\xE0ng 1.8m", "truc", "c\xE2y", B.YG),
          PN08: sku("PHAO-NANO-08", "Phao nano 0.8g", "phao", "c\xE1i", B.YG),
          PD12: sku("PHAO-OEM-D12", "Phao \u0111i\u1EC7n OEM D12", "phao", "c\xE1i", B.KF)
        };
        const stage0 = (g, c) => db.prepare("SELECT id FROM stages WHERE product_group = ? AND code = ?").get(g, c).id;
        const HOP = { basis: "hop", note: "1 h\u1ED9p + 1 tem cho m\u1ED7i h\u1ED9p" };
        const bom = (s, items) => {
          const bid = db.prepare(`INSERT INTO boms (sku_id, version, status, created_by, approved_by, approved_at, effective_from) VALUES (?, 1, 'da_duyet', ?, ?, ?, '2026-01-01')`).run(s, tung, hung, now).lastInsertRowid;
          for (const [m, q, l, o = {}] of items) db.prepare("INSERT INTO bom_items (bom_id, material_id, qty_per_unit, loss_rate, basis, stage_id, note) VALUES (?, ?, ?, ?, ?, ?, ?)").run(bid, m, q, l, o.basis || "bo", o.stage ? stage0(o.stage[0], o.stage[1]) : null, o.note || null);
          return bid;
        };
        const BOM = {
          [S.RS6]: bom(S.RS6, [[M.L06, 2, 0.02, { stage: ["theo", "buoc_luoi"], note: "2 l\u01B0\u1EE1i / b\u1ED9" }], [M.CM, 0.22, 0.05, { stage: ["theo", "cat_day"], note: "\u0110o\u1EA1n c\u01B0\u1EDBc c\u1EAFt 22 cm / b\u1ED9" }], [M.HP, 1, 0.01, HOP], [M.TE, 1, 0.02, HOP], [M.DD, 0.05, 0]]),
          [S.YG8]: bom(S.YG8, [[M.L08, 2, 0.02, { stage: ["theo", "buoc_luoi"], note: "2 l\u01B0\u1EE1i / b\u1ED9" }], [M.CM, 0.26, 0.05, { stage: ["theo", "cat_day"], note: "\u0110o\u1EA1n c\u01B0\u1EDBc c\u1EAFt 26 cm / b\u1ED9" }], [M.HP, 1, 0.01, HOP], [M.TE, 1, 0.02, HOP], [M.DD, 0.05, 0]]),
          [S.TR18]: bom(S.TR18, [[M.DT, 1.8, 0.03], [M.KH, 2, 0.01]]),
          [S.PN08]: bom(S.PN08, [[M.TN, 1, 0.02], [M.TM, 1, 0.02], [M.KE, 2e-3, 0.05]]),
          [S.PD12]: bom(S.PD12, [[M.TN, 1, 0.02], [M.TM, 1, 0.02], [M.KE, 2e-3, 0.05]])
        };
        const PS = {};
        for (const [s, def] of [[S.RS6, 10], [S.YG8, 20]]) for (const size of [10, 20]) {
          const pid = db.prepare(`INSERT INTO pack_specs (sku_id, code, name, sets_per_pack) VALUES (?, ?, ?, ?)`).run(s, "H" + size, `H\u1ED9p ${size} b\u1ED9`, size).lastInsertRowid;
          if (size === def) {
            PS[s] = pid;
            db.prepare(`UPDATE skus SET default_pack_spec_id = ?, wip_unit = 'b\u1ED9', sales_unit = 'h\u1ED9p', labor_unit = 'b\u1ED9' WHERE id = ?`).run(pid, s);
          }
        }
        const GROUP = { [S.RS6]: "theo", [S.YG8]: "theo", [S.TR18]: "truc", [S.PN08]: "phao", [S.PD12]: "phao" };
        const hl = db.prepare(`SELECT id FROM customers WHERE code = 'HL'`).get().id;
        const day = (n2) => {
          const d = /* @__PURE__ */ new Date();
          d.setUTCDate(d.getUTCDate() + n2);
          return d.toISOString().slice(0, 10);
        };
        const TEAM = { theo: T.THEO, truc: T.TRUC, phao: T.PHAO }, WSOF = { theo: X01, truc: X01, phao: X01 };
        const MGRG = { theo: tung, truc: duc, phao: mai }, WORKERG = { theo: an, truc: an, phao: trang }, KEEPER = { [X01]: chau };
        let n = 0;
        const order = (s, ws, plan, start, due, status, qc, imported, opt = {}) => {
          const code = `LSX-${yymm}-${String(++n).padStart(4, "0")}`, g = GROUP[s];
          ws = WSOF[g];
          const MGR = { [ws]: MGRG[g] }, WORKER = { [ws]: WORKERG[g] };
          const oid = db.prepare(`INSERT INTO production_orders (code, sku_id, workshop_id, team_id, brand_id, order_type, customer_id, contract_code, bom_id, sop_version, plan_qty, start_date, due_date, priority, manager_id, status, created_by, approved_by, created_at)
      VALUES (?, ?, ?, ?, (SELECT brand_id FROM skus WHERE id = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
            code,
            s,
            ws,
            TEAM[g],
            s,
            opt.oem ? "oem" : "noi_bo",
            opt.oem ? hl : null,
            opt.oem ? "H\u0110-OEM-26-018" : null,
            BOM[s],
            "SOP-" + g.toUpperCase() + "-v1",
            plan,
            day(start),
            day(due),
            opt.pr || 2,
            MGR[ws],
            status,
            opt.by || MGR[ws],
            ["nhap", "cho_duyet"].includes(status) ? null : hung,
            now
          ).lastInsertRowid;
          if (PS[s]) db.prepare("UPDATE production_orders SET pack_spec_id = ? WHERE id = ?").run(PS[s], oid);
          if (["nhap", "cho_duyet", "cho_vat_tu"].includes(status)) return;
          const items = db.prepare(`SELECT bi.* FROM bom_items bi JOIN materials m ON m.id = bi.material_id WHERE bi.bom_id = ? AND bi.basis = 'bo' AND m.consume_method = 'dinh_muc'`).all(BOM[s]);
          const rq = db.prepare(`INSERT INTO material_requests (code, order_id, warehouse_id, status, created_by, issued_by, created_at) VALUES (?, ?, ?, 'da_nhan_du', ?, ?, ?)`).run(`YCVT-${yymm}-${String(n).padStart(4, "0")}`, oid, K[ws], MGR[ws], KEEPER[ws], now).lastInsertRowid;
          for (const it of items) {
            const q = Math.ceil(it.qty_per_unit * (1 + it.loss_rate) * plan * 1e3) / 1e3;
            const mid = move("xuat", K[ws], it.material_id, q, KEEPER[ws], MGR[ws], { ref: code, order: oid });
            db.prepare("INSERT INTO material_request_lines (request_id, material_id, requested_qty, move_id) VALUES (?, ?, ?, ?)").run(rq, it.material_id, q, mid);
          }
          if (status === "da_cap_vat_tu") return;
          const done = opt.done != null ? opt.done : qc;
          const finTeam = TEAM[g];
          if (done > 0) opt.finalReport = db.prepare(`INSERT INTO production_reports (code, order_code, quantity, workshop_id, reported_by, accepted_by, status, order_id, stage_id, work_date, shift, qc_pass, qc_defect, qty_defect, created_at, accepted_at, team_id)
      VALUES (?, ?, ?, ?, ?, ?, 'da_nghiem_thu', ?, ?, ?, 'Ca 1', ?, ?, ?, ?, ?, ?)`).run(
            `BCSL-${yymm}-${String(n).padStart(4, "0")}`,
            code,
            done,
            ws,
            WORKER[ws],
            lan,
            oid,
            finalStage(GROUP[s]),
            day(-1),
            qc,
            Math.max(0, done - qc),
            opt.defect || 0,
            now,
            now,
            finTeam
          ).lastInsertRowid;
          if (opt.waiting) db.prepare(`INSERT INTO production_reports (code, order_code, quantity, workshop_id, reported_by, status, order_id, stage_id, work_date, shift, created_at, team_id) VALUES (?, ?, ?, ?, ?, 'cho_nghiem_thu', ?, ?, ?, 'Ca 2', ?, ?)`).run(`BCSL-${yymm}-${String(n + 50).padStart(4, "0")}`, code, opt.waiting, ws, WORKER[ws], oid, finalStage(GROUP[s]), day(0), now, finTeam);
          const rcp = imported > 0 ? db.prepare(`INSERT INTO fg_receipts (code, order_id, warehouse_id, requested_qty, received_qty, status, requested_by, confirmed_by, created_at, confirmed_at) VALUES (?, ?, ?, ?, ?, 'da_nhap', ?, ?, ?, ?)`).run(`NTP-${yymm}-${String(n).padStart(4, "0")}`, oid, KTP, imported, imported, MGR[ws], duy, now, now).lastInsertRowid : null;
          if (PS[s] && qc > 0) {
            const size = db.prepare("SELECT sets_per_pack FROM pack_specs WHERE id = ?").get(PS[s]).sets_per_pack;
            if (imported > 0) {
              const pk = db.prepare(`INSERT INTO packings (code, order_id, pack_spec_id, sets_per_pack, boxes_full, partial_sets, sets_total, packer_id, team_id, status, receipt_id, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, 'da_nhap', ?, ?)`).run(`DH-${yymm}-${String(n).padStart(4, "0")}`, oid, PS[s], size, imported / size, imported, WORKER[ws], finTeam, rcp, now).lastInsertRowid;
              db.prepare("UPDATE fg_receipts SET packs_requested = ?, packs_received = ?, pack_spec_id = ? WHERE id = ?").run(imported / size, imported / size, PS[s], rcp);
            }
            const left = qc - imported, split = opt.split || [[WORKER[ws], left]];
            for (const [who, q] of split) if (q > 0) {
              const c = `BTP-${yymm}-${String(800 + n * 3 + split.findIndex((x) => x[0] === who)).padStart(4, "0")}`;
              const lid = db.prepare(`INSERT INTO wip_lots (code, order_id, stage_id, workshop_id, team_id, holder_id, performer_id, qty, qc_status, status, phase, location, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'dat', 'ton', 'cho_dong_hop', 'B\xE0n \u0111\xF3ng h\u1ED9p', ?, ?)`).run(c, oid, finalStage(g), ws, finTeam, who, who, q, opt.packAgo ? new Date(Date.now() - opt.packAgo * 864e5).toISOString() : now, now).lastInsertRowid;
              db.prepare(`INSERT INTO wip_events (lot_id, action, qty, ref, user_id, at) VALUES (?, 'tao_lo', ?, ?, ?, ?)`).run(lid, q, `BCSL-${yymm}-${String(n).padStart(4, "0")}`, lan, now);
            }
          }
          if (opt.settled) db.prepare(`INSERT INTO order_settlements (order_id, lines, explanation, status, submitted_by, approved_by, created_at, decided_at) VALUES (?, '[]', 'Kh\u1EDBp \u0111\u1ECBnh m\u1EE9c', 'da_duyet', ?, ?, ?, ?)`).run(oid, MGR[ws], hung, now, now);
        };
        order(S.RS6, X01, 24e3, -20, -2, "hoan_thanh", 24e3, 24e3, { settled: true });
        order(S.YG8, X01, 16e3, -14, 3, "cho_nhap_kho", 16e3, 13500);
        order(S.TR18, X01, 1500, -10, 6, "dang_san_xuat", 1350, 1350);
        order(S.PN08, X01, 7e3, -12, 2, "dang_san_xuat", 5100, 4600, { pr: 1 });
        order(S.PD12, X01, 2500, -9, 5, "cho_qc", 1400, 0, { oem: true, done: 2500, waiting: 0 });
        order(S.RS6, X01, 21e3, -8, 9, "dang_san_xuat", 13200, 7e3, { waiting: 1200, split: [[an, 3707], [thu, 2493]], packAgo: 3 });
        order(S.TR18, X01, 900, -6, 4, "cho_qc", 720, 0, { done: 900 });
        order(S.PN08, X01, 5500, -15, -2, "dang_san_xuat", 3300, 0, { pr: 1 });
        order(S.YG8, X01, 11e3, 1, 12, "cho_vat_tu", 0, 0);
        order(S.PD12, X01, 1800, 2, 14, "cho_duyet", 0, 0, { oem: true });
        order(S.TR18, X01, 700, 3, 15, "nhap", 0, 0, { pr: 3 });
        order(S.RS6, X01, 9e3, -12, 1, "cho_quyet_toan", 9e3, 9e3);
        order(S.PN08, X01, 4500, 0, 10, "da_cap_vat_tu", 0, 0);
        order(S.YG8, X01, 8500, -5, 7, "dang_san_xuat", 3900, 0, { waiting: 600 });
        {
          const uidOf = (u) => db.prepare("SELECT id FROM users WHERE username = ?").get(u).id, planner = uidOf("bao");
          const ordId = (i) => db.prepare("SELECT id FROM production_orders WHERE code = ?").get(`LSX-${yymm}-${String(i).padStart(4, "0")}`).id;
          const mkPlan = (no, status, note) => db.prepare(`INSERT INTO production_plans (code, period, note, status, created_by, approved_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(`KHSX-${yymm}-${String(no).padStart(4, "0")}`, cur, note, status, planner, status === "da_duyet" ? hung : null, now).lastInsertRowid;
          const line = (pid, sku2, g, qty, due, src, orderNo) => db.prepare(`INSERT INTO plan_lines (plan_id, sku_id, workshop_id, team_id, demand_qty, available_qty, wip_qty, need_qty, due_date, source, manager_id, start_date, decided_qty, decided_by, order_id)
      VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?)`).run(pid, sku2, X01, TEAM[g], qty, qty, day(due), src, MGRG[g], day(-10), qty, hung, orderNo ? ordId(orderNo) : null).lastInsertRowid;
          const p1 = mkPlan(1, "da_duyet", "K\u1EBF ho\u1EA1ch th\xE1ng theo \u0111\u01A1n \u0111\u1EA1i l\xFD v\xE0 t\u1ED3n an to\xE0n");
          const l12 = line(p1, S.RS6, "theo", 3e4, 12, "don_hang", 6), l22 = line(p1, S.PN08, "phao", 1e4, 6, "kinh_doanh", 4);
          line(p1, S.TR18, "truc", 1200, 15, "kinh_doanh", null);
          db.prepare("UPDATE production_orders SET plan_line_id = ? WHERE id = ?").run(l12, ordId(6));
          db.prepare("UPDATE production_orders SET plan_line_id = ? WHERE id = ?").run(l22, ordId(4));
          const p2 = mkPlan(2, "cho_duyet", "B\u1ED5 sung h\xE0ng T\u1EBFt");
          line(p2, S.YG8, "theo", 12e3, 25, "kinh_doanh", null);
          db.prepare("UPDATE production_orders SET origin_reason = ? WHERE id = ?").run("\u0110\u01A1n g\u1EA5p kh\xE1ch OEM H\u1EA3i Long", ordId(10));
          db.prepare("UPDATE production_orders SET origin_reason = ? WHERE id = ?").run("B\xF9 h\xE0ng l\u1ED7i QC l\xF4 tr\u01B0\u1EDBc", ordId(8));
        }
        for (const [c, q] of [["THEO-RS-06", 6e3], ["THEO-YG-08", 5e3], ["TRUC-18", 300], ["PHAO-NANO-08", 3e3]]) db.prepare("UPDATE skus SET safety_stock = ? WHERE code = ?").run(q, c);
        const ords = db.prepare("SELECT * FROM production_orders").all();
        const byCode = (i) => ords[i - 1];
        const stage = (g, c) => db.prepare("SELECT id FROM stages WHERE product_group = ? AND code = ?").get(g, c).id;
        const task = (i, c, title, by, to, o, stg, team2, q, due, co) => db.prepare(`INSERT INTO tasks (code, title, workshop_id, assigned_by, assignee_id, order_id, stage_id, target_qty, due_date, created_at, team_id, co_workers, sop_ref)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(`PC-${yymm}-${String(i).padStart(4, "0")}`, `${title} \u2013 ${o.code}`, o.workshop_id, by, to, o.id, stg, q, due, now, team2, co || null, o.sop_version);
        task(1, "c", "Bu\u1ED9c l\u01B0\u1EE1i", tung, an, byCode(6), stage("theo", "buoc_luoi"), T.THEO, 3e3, day(2));
        task(2, "c", "Ki\u1EC3m cu\u1ED1i & \u0111\xF3ng h\u1ED9p", tung, an, byCode(14), stage("theo", "kiem_cuoi"), T.THEO, 2e3, day(4));
        task(3, "c", "S\u01A1n", mai, phuc, byCode(4), stage("phao", "son"), T.PHAO, 1500, day(1), `,${trang},`);
        task(4, "c", "L\u1EAFp r\xE1p", mai, trang, byCode(4), stage("phao", "lap_rap"), T.PHAO, 1500, day(3));
        const sch = (o, d, sh, mc2, w, q, team2, stg) => db.prepare("INSERT INTO schedules (order_id, work_date, shift, machine, worker_id, planned_qty, created_by, team_id, stage_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(byCode(o).id, day(d), sh, mc2, w, q, byCode(o).manager_id, team2, stg);
        sch(6, 0, "Ca 1", "M\xE1y bu\u1ED9c FSP-07", an, 1500, T.THEO, stage("theo", "buoc_luoi"));
        sch(14, 0, "Ca 1", "M\xE1y bu\u1ED9c FSP-08", an, 1e3, T.THEO, stage("theo", "kiem_cuoi"));
        sch(6, 1, "Ca 1", "M\xE1y bu\u1ED9c FSP-07", an, 1500, T.THEO, stage("theo", "buoc_luoi"));
        sch(3, 0, "Ca 1", "M\xE1y c\u1EAFt d\xE2y CD-02", null, 300, T.TRUC, stage("truc", "cat_day"));
        sch(4, 0, "Ca 2", "M\xE1y s\u01A1n MS-01", phuc, 800, T.PHAO, stage("phao", "son"));
        sch(8, 0, "Ca 2", "M\xE1y s\u01A1n MS-01", null, 700, T.PHAO, stage("phao", "son"));
        sch(4, 1, "Ca 1", null, trang, 1200, T.PHAO, stage("phao", "lap_rap"));
        const mc = (c, n2, t) => db.prepare("INSERT INTO machines (code, name, team_id) VALUES (?, ?, ?)").run(c, n2, t);
        mc("FSP-07", "M\xE1y bu\u1ED9c FSP-07", T.THEO);
        mc("FSP-08", "M\xE1y bu\u1ED9c FSP-08", T.THEO);
        mc("CD-02", "M\xE1y c\u1EAFt d\xE2y CD-02", T.TRUC);
        mc("KH-01", "Khu\xF4n t\u1EA1o h\xECnh KH-01", T.PHAO);
        mc("MS-01", "M\xE1y s\u01A1n MS-01", T.PHAO);
        mc("CC-01", "B\xE0n c\xE2n ch\u1EC9nh CC-01", T.PHAO);
        const norm = (t, g, c, q) => db.prepare("INSERT INTO stage_norms (team_id, stage_id, qty_per_shift) VALUES (?, ?, ?)").run(t, stage(g, c), q);
        norm(T.THEO, "theo", "buoc_luoi", 1500);
        norm(T.THEO, "theo", "kiem_cuoi", 2e3);
        norm(T.TRUC, "truc", "cat_day", 400);
        norm(T.PHAO, "phao", "tao_hinh", 1200);
        norm(T.PHAO, "phao", "son", 900);
        norm(T.PHAO, "phao", "lap_rap", 1e3);
        norm(T.PHAO, "phao", "kiem_cuoi", 1500);
        const W = require_wip_core();
        const sysUser = { id: lan };
        const midReport = (i, o, g, stg, who, team2, qty, pass, fail, ago) => {
          const at = new Date(Date.now() - ago * 864e5).toISOString();
          const rid = db.prepare(`INSERT INTO production_reports (code, order_code, quantity, workshop_id, reported_by, accepted_by, status, order_id, stage_id, work_date, shift, qc_pass, qc_defect, created_at, accepted_at, team_id)
      VALUES (?, ?, ?, ?, ?, ?, 'da_nghiem_thu', ?, ?, ?, 'Ca 1', ?, ?, ?, ?, ?)`).run(`BCSL-${yymm}-${String(200 + i).padStart(4, "0")}`, o.code, qty, o.workshop_id, who, lan, o.id, stage(g, stg), at.slice(0, 10), pass, fail, at, at, team2).lastInsertRowid;
          W.lotsFromReport(db, rid, sysUser);
          if (ago) db.prepare("UPDATE wip_lots SET created_at = ?, updated_at = ? WHERE source_report_id = ?").run(at, at, rid);
          return db.prepare(`SELECT * FROM wip_lots WHERE source_report_id = ? AND qc_status = 'dat'`).get(rid);
        };
        const o4 = byCode(4), o8 = byCode(8), o6 = byCode(6);
        const l1 = midReport(1, o4, "phao", "tao_hinh", hoa, T.PHAO, 2600, 2550, 50, 3);
        const l2 = midReport(2, o8, "phao", "mai", hoa, T.PHAO, 900, 900, 0, 10);
        midReport(3, o4, "phao", "son", phuc, T.PHAO, 1200, 1150, 0, 1);
        midReport(4, o6, "theo", "buoc_luoi", an, T.THEO, 3200, 3200, 0, 1);
        W.setQty(db, l1, l1.qty - 1500);
        W.event(db, l1.id, "ban_giao", -1500, { ref: `BG-${yymm}-0001`, user: { id: hoa } });
        db.prepare(`INSERT INTO wip_transfers (code, lot_id, to_stage_id, to_team_id, location, sent_qty, sender_id, receiver_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(`BG-${yymm}-0001`, l1.id, stage("phao", "son"), null, "K\u1EC7 ch\u1EDD s\u01A1n A2", 1500, hoa, phuc, new Date(Date.now() - 30 * 36e5).toISOString());
        const rate = (pg, stg, act, price, note) => db.prepare(`INSERT INTO labor_rates (product_group, stage_id, activity, basis, unit_price, note, status, created_by, approved_by, created_at, approved_at, valid_from) VALUES (?, ?, ?, 'bo', ?, ?, 'da_duyet', ?, ?, ?, ?, ?)`).run(pg, stg ? stage(pg, stg) : null, act, price, note, tung, hung, now, now, "2026-01-01");
        rate("theo", "kiem_cuoi", "cong_doan", 900, "B\u1ED9 th\u1EBBo ho\xE0n thi\u1EC7n \u0111\u1EA1t QC \u2014 \u0111\xE3 g\u1ED3m bu\u1ED9c th\u1EBBo, \u0111\xF3ng h\u1ED9p, d\xE1n tem");
        rate("phao", "son", "cong_doan", 150, "S\u01A1n phao");
        rate("phao", "lap_rap", "cong_doan", 180, "L\u1EAFp r\xE1p phao");
        const LB = require_labor_core();
        for (const r of db.prepare(`SELECT p.id, o.status FROM production_reports p JOIN production_orders o ON o.id = p.order_id WHERE p.status = 'da_nghiem_thu'`).all()) {
          const eid = LB.fromReport(db, r.id);
          if (eid && ["hoan_thanh", "cho_quyet_toan", "da_dong"].includes(r.status)) db.prepare(`UPDATE labor_entries SET status = 'da_duyet', approved_by = ?, approved_at = ? WHERE id = ?`).run(tung, now, eid);
        }
        for (const k of db.prepare("SELECT id FROM packings").all()) {
          const eid = LB.fromPacking(db, k.id);
          if (eid) db.prepare(`UPDATE labor_entries SET status = 'da_duyet', approved_by = ?, approved_at = ? WHERE id = ?`).run(tung, now, eid);
        }
        let ck = 0;
        const cycle = (m, qty, recv, team2, start, end, close) => {
          const code = `CKVT-${yymm}-${String(++ck).padStart(4, "0")}`;
          const cid = db.prepare(`INSERT INTO consumable_cycles (code, material_id, warehouse_id, issued_qty, giver_id, receiver_id, team_id, start_date, created_at, lot_no) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, m, K[X01], qty, chau, recv, team2, day(start), now, "L" + yymm + ck).lastInsertRowid;
          const mid = move("xuat", K[X01], m, qty, chau, recv, { ref: code });
          db.prepare("UPDATE stock_moves SET cycle_id = ? WHERE id = ?").run(cid, mid);
          db.prepare("UPDATE consumable_cycles SET move_id = ? WHERE id = ?").run(mid, cid);
          if (close) {
            const [rem, out, ab] = close, cons = qty - rem;
            db.prepare(`UPDATE consumable_cycles SET status = 'da_ket_thuc', end_date = ?, remaining_qty = ?, returned_qty = 0, output_qty = ?, output_note = 'S\u1EA3n l\u01B0\u1EE3ng \u0111\u1EA1t QC c\u1EE7a nh\xF3m', consumed_qty = ?, rate_per_unit = ?, abnormal = ?, abnormal_reason = ?, closed_by = ?, closed_at = ? WHERE id = ?`).run(day(end), rem, out, cons, cons / out, ab ? 1 : 0, ab || null, recv, new Date(Date.now() + end * 864e5).toISOString(), cid);
          }
        };
        cycle(M.KE, 2, hoa, T.PHAO, -30, -21, [0.1, 1e3]);
        cycle(M.KE, 2, hoa, T.PHAO, -20, -11, [0.2, 950]);
        cycle(M.KE, 2, hoa, T.PHAO, -10, -2, [0, 700, "Tu\xFDp keo b\u1ECB kh\xF4 m\u1ED9t ph\u1EA7n, \u0111\xE3 b\xE1o k\u1EF9 thu\u1EADt ki\u1EC3m tra"]);
        cycle(M.KE, 2, hoa, T.PHAO, -1, null, null);
        cycle(M.DD, 120, an, T.THEO, -5, null, null);
        W.setQty(db, l2, l2.qty - 120);
        W.event(db, l2.id, "tach_lo", -120, { reason: "Nghi ng\u1EDD cong th\xE2n", user: { id: lan } });
        W.newLot(db, { order_id: o8.id, stage_id: l2.stage_id, workshop_id: o8.workshop_id, team_id: T.PHAO, holder_id: hoa, location: "Khu QC", qty: 120, qc_status: "tam_giu", parent_lot_id: l2.id }, { id: lan }, { ref: l2.code, reason: "Nghi ng\u1EDD cong th\xE2n" });
        const ketoan = user("ngan", "Tr\u1ECBnh Thu Ng\xE2n");
        role(ketoan, "ke_toan");
        const muahang = user("phuong", "\u0110\u1ED7 Th\u1ECB Ph\u01B0\u01A1ng");
        role(muahang, "mua_hang");
        const kinhdoanh = user("khoa", "L\xFD Minh Khoa");
        role(kinhdoanh, "kinh_doanh");
        db.prepare(`UPDATE customers SET kind = 'khach_hang', pay_days = 45, tax_code = '0301112223', address = 'TP. H\u1ED3 Ch\xED Minh' WHERE code = 'HL'`).run();
        const partner = (c, n2, kind, tax, days, addr) => db.prepare("INSERT INTO customers (code, name, kind, tax_code, pay_days, address) VALUES (?, ?, ?, ?, ?, ?)").run(c, n2, kind, tax, days, addr).lastInsertRowid;
        const P = {
          LUOI: partner("NCC-LUOI", "C\xF4ng ty TNHH L\u01B0\u1EE1i c\xE2u Ph\u01B0\u01A1ng Nam", "ncc", "0312223334", 30, "B\xECnh D\u01B0\u01A1ng"),
          CUOC: partner("NCC-CUOC", "C\xF4ng ty D\xE2y c\u01B0\u1EDBc Sao Mai", "ncc", "0313334445", 30, "Long An"),
          BB: partner("NCC-BAOBI", "C\xF4ng ty Bao b\xEC Minh Ph\xE1t", "ncc", "0314445556", 15, "TP. H\u1ED3 Ch\xED Minh"),
          DL: partner("KH-DL01", "\u0110\u1EA1i l\xFD C\xE2u c\xE1 H\u1ED3ng H\xE0", "khach_hang", "0105556667", 30, "H\xE0 N\u1ED9i"),
          TA: partner("KH-TA02", "C\u1EEDa h\xE0ng Ng\u01B0 c\u1EE5 T\xE2n An", "khach_hang", "0316667778", 15, "C\u1EA7n Th\u01A1"),
          TA_NCC: partner("NCC-TA02", "C\u1EEDa h\xE0ng Ng\u01B0 c\u1EE5 T\xE2n An", "ncc", "0316667778", 15, "C\u1EA7n Th\u01A1")
          // cùng công ty, hồ sơ nhà cung cấp riêng
        };
        const btp = (c, n2, u, g) => db.prepare(`INSERT INTO materials (code, name, unit, group_name, min_stock, unit_price, category, consume_method) VALUES (?, ?, ?, ?, 0, NULL, 'ban_thanh_pham', 'dinh_muc')`).run(c, n2, u, g).lastInsertRowid;
        btp("BTP-THEO-RS6", "Th\u1EBBo RS #6 \u0111\xE3 bu\u1ED9c l\u01B0\u1EE1i, ch\u01B0a ho\xE0n thi\u1EC7n", "b\u1ED9", "B\xE1n th\xE0nh ph\u1EA9m th\u1EBBo");
        btp("BTP-THAN-PHAO", "Th\xE2n phao \u0111\xE3 t\u1EA1o h\xECnh, ch\u01B0a s\u01A1n", "c\xE1i", "B\xE1n th\xE0nh ph\u1EA9m phao");
        const hh = db.prepare(`INSERT INTO skus (code, name, product_group, unit, kind) VALUES ('HH-HOP-PK', 'H\u1ED9p \u0111\u1EF1ng th\u1EBBo c\xE2u (h\xE0ng kinh doanh)', 'theo', 'c\xE1i', 'hang_hoa')`).run().lastInsertRowid;
        const K03 = id("warehouses", "K03");
        db.prepare(`INSERT INTO fg_moves (code, warehouse_id, sku_id, qty, move_type, unit_cost, ref_type, doc_date, created_by, created_at) VALUES (?, ?, ?, 500, 'nhap_mua', 12000, 'ton_dau', ?, ?, ?)`).run(`TDK-${yymm}-0001`, K03, hh, day(-20), chau, now);
        const V8 = require_v28_core();
        const pr = db.prepare(`INSERT INTO purchase_requests (code, need_date, reason, status, created_by, approved_by, created_at, approved_at) VALUES (?, ?, 'B\u1ED5 sung l\u01B0\u1EE1i #6 cho k\u1EBF ho\u1EA1ch th\xE1ng', 'da_dat', ?, ?, ?, ?)`).run(`DNM-${yymm}-0001`, day(10), tung, hung, now, now).lastInsertRowid;
        db.prepare("INSERT INTO purchase_request_lines (request_id, material_id, qty) VALUES (?, ?, ?)").run(pr, M.L06, 1e5);
        const po = db.prepare(`INSERT INTO purchase_orders (code, supplier_id, request_id, order_date, expected_date, warehouse_id, status, created_by, approved_by, created_at, approved_at) VALUES (?, ?, ?, ?, ?, ?, 'da_duyet', ?, ?, ?, ?)`).run(`DMH-${yymm}-0001`, P.LUOI, pr, day(-6), day(4), K[X01], muahang, hung, now, now).lastInsertRowid;
        const pol = db.prepare("INSERT INTO purchase_order_lines (po_id, material_id, qty, price) VALUES (?, ?, 100000, 350)").run(po, M.L06).lastInsertRowid;
        const pin = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, note, created_by, receiver_id, status, signed_at, created_at, received_qty, supplier_id, po_line_id, doc_date)
    VALUES (?, 'nhap', ?, ?, 60000, 350, ?, ?, 'H\xF3a \u0111\u01A1n 0001234', ?, ?, 'da_ky_nhan', ?, ?, 60000, ?, ?, ?)`).run(`PN-${yymm}-${String(++seq).padStart(4, "0")}`, K[X01], M.L06, cur, `DMH-${yymm}-0001`, muahang, chau, now, now, P.LUOI, pol, day(-2)).lastInsertRowid;
        V8.afterMove(db, pin, { id: chau });
        db.prepare(`UPDATE stock_moves SET source = 'mua_ngoai' WHERE id = ?`).run(pin);
        db.prepare(`UPDATE stock_moves SET source = 'ton_dau_ky' WHERE move_type = 'nhap' AND ref = 'T\u1ED3n \u0111\u1EA7u k\u1EF3' AND source IS NULL`).run();
        const po2 = db.prepare(`INSERT INTO purchase_orders (code, supplier_id, order_date, expected_date, warehouse_id, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, 'cho_duyet', ?, ?)`).run(`DMH-${yymm}-0002`, P.BB, day(-1), day(7), K[X01], muahang, now).lastInsertRowid;
        db.prepare("INSERT INTO purchase_order_lines (po_id, material_id, qty, price) VALUES (?, ?, 3000, 1800), (?, ?, 3000, 300)").run(po2, M.HP, po2, M.TE);
        const dv = db.prepare(`INSERT INTO deliveries (code, customer_id, contract_ref, warehouse_id, delivery_date, status, created_by, shipped_by, created_at, shipped_at) VALUES (?, ?, 'H\u0110-DL01/2026', ?, ?, 'da_giao', ?, ?, ?, ?)`).run(`PGH-${yymm}-0001`, P.DL, KTP, day(-3), kinhdoanh, duy, now, now).lastInsertRowid;
        db.prepare("INSERT INTO delivery_lines (delivery_id, sku_id, qty, price) VALUES (?, ?, 2000, 1500)").run(dv, S.RS6);
        db.prepare(`INSERT INTO fg_moves (code, warehouse_id, sku_id, qty, move_type, ref_type, ref_id, doc_date, created_by, created_at) VALUES (?, ?, ?, -2000, 'giao_hang', 'delivery', ?, ?, ?, ?)`).run(`PGH-${yymm}-0001`, KTP, S.RS6, dv, day(-3), duy, now);
        V8.addLedger(db, { partner_id: P.DL, side: "phai_thu", doc_type: "giao_hang", doc_code: `PGH-${yymm}-0001`, doc_date: day(-3), due_date: day(27), amount: 3e6, note: "H\u1EE3p \u0111\u1ED3ng H\u0110-DL01/2026", source_type: "delivery", source_id: dv, created_by: duy });
        V8.addLedger(db, { partner_id: P.DL, side: "phai_thu", doc_type: "thanh_toan", doc_code: `PT-${yymm}-0001`, doc_date: day(-1), amount: -1e6, note: "Kh\xE1ch chuy\u1EC3n kho\u1EA3n \u0111\u1EE3t 1", source_type: "manual", source_id: 1, created_by: ketoan });
        db.prepare(`INSERT INTO product_standards (code, sku_id, version, items_json, effective_from, status, created_by, approved_by, created_at, approved_at) VALUES (?, ?, 1, ?, '2026-01-01', 'da_duyet', ?, ?, ?, ?)`).run("QC-THEO-RS-06-v1", S.RS6, JSON.stringify([{ criterion: "Chi\u1EC1u d\xE0i th\u1EBBo", value: "10 cm", tolerance: "\xB1 0,3 cm", method: "Th\u01B0\u1EDBc \u0111o" }, { criterion: "L\u1EF1c k\xE9o n\xFAt bu\u1ED9c", value: "\u2265 3 kg", tolerance: "", method: "L\u1EF1c k\u1EBF, 5 m\u1EABu/l\xF4" }, { criterion: "S\u1ED1 l\u01B0\u1EE1i / b\u1ED9", value: "2", tolerance: "0", method: "\u0110\u1EBFm" }]), tung, hung, now, now);
        const npd = (c, n2, g, st2, owner, target) => {
          const pid = db.prepare(`INSERT INTO npd_projects (code, name, product_group, owner_id, stage, target_date, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(c, n2, g, owner, st2, target, owner, now, now).lastInsertRowid;
          db.prepare("INSERT INTO npd_events (project_id, from_stage, to_stage, note, user_id, at) VALUES (?, NULL, ?, ?, ?, ?)").run(pid, st2, "T\u1EA1o d\u1EF1 \xE1n", owner, now);
        };
        npd(`SPM-${yymm}-0001`, "Th\u1EBBo ch\u1ED1ng xo\u1EAFn l\u01B0\u1EE1i \u0111\xF4i #7", "theo", "thu_nghiem", tung, day(30));
        npd(`SPM-${yymm}-0002`, "Phao nano si\xEAu nh\u1EA1y 3 n\u1EA5c", "phao", "lam_mau", mai, day(45));
        db.prepare(`INSERT INTO cost_pools (code, period, kind, amount, basis, note, created_by, created_at) VALUES (?, ?, 'dien_nuoc', 4500000, 'san_luong', '\u0110i\u1EC7n n\u01B0\u1EDBc x\u01B0\u1EDFng th\xE1ng n\xE0y', ?, ?)`).run(`CPC-${yymm}-0001`, cur, ketoan, now);
        for (const [t, l, m2] of [["vat_tu", "LUOI-06", "NVL.LUOI06"], ["vat_tu", "LUOI-08", "NVL.LUOI08"], ["thanh_pham", "THEO-RS-06", "TP.THEORS6"], ["kho", "K01", "KVT"], ["kho", "K02", "KTP"], ["nha_cung_cap", "NCC-LUOI", "NCC0001"], ["khach_hang", "KH-DL01", "KH0001"], ["dvt", "b\u1ED9", "Bo"], ["dvt", "c\xE1i", "Cai"]])
          db.prepare("INSERT INTO misa_map (object_type, local_code, misa_code, updated_by, updated_at) VALUES (?, ?, ?, ?, ?)").run(t, l, m2, ketoan, now);
        db.prepare(`UPDATE plan_lines SET contract_code = 'H\u0110-DL01/2026', customer_id = ? WHERE source = 'don_hang'`).run(P.DL);
        db.prepare(`UPDATE production_orders SET purpose = COALESCE((SELECT source FROM plan_lines l WHERE l.id = production_orders.plan_line_id), CASE WHEN order_type = 'oem' THEN 'oem' ELSE 'kinh_doanh' END) WHERE purpose IS NULL`).run();
        db.prepare(`UPDATE production_orders SET contract_code = (SELECT contract_code FROM plan_lines l WHERE l.id = production_orders.plan_line_id), customer_id = COALESCE(customer_id, (SELECT customer_id FROM plan_lines l WHERE l.id = production_orders.plan_line_id)) WHERE plan_line_id IS NOT NULL AND contract_code IS NULL`).run();
        db.prepare(`UPDATE production_orders SET purpose = 'don_hang', contract_code = '\u0110H-TA-1203, \u0110H-TA-1207', customer_id = ? WHERE code = ?`).run(P.TA, `LSX-${yymm}-0012`);
        for (const [c, br, pr2] of [["NCC-LUOI", "Owner, Gamakatsu", "L\u01B0\u1EE1i c\xE2u s\u1ED1 6, s\u1ED1 8"], ["NCC-CUOC", "Sao Mai", "D\xE2y c\u01B0\u1EDBc th\u1EBBo, d\xE2y tr\u1EE5c"], ["NCC-BAOBI", "Minh Ph\xE1t", "H\u1ED9p nh\u1EF1a 10 b\u1ED9 / 20 b\u1ED9, tem nh\xE3n"], ["NCC-TA02", "T\xE2n An", "Phao th\xF4, khoen inox"]])
          db.prepare("UPDATE customers SET supply_brands = ?, supply_products = ? WHERE code = ?").run(br, pr2, c);
        {
          const SI = require_supplier_items(), mid = (c) => db.prepare("SELECT id FROM materials WHERE code = ?").get(c).id, sid = (c) => db.prepare("SELECT id FROM customers WHERE code = ?").get(c).id, at = (/* @__PURE__ */ new Date()).toISOString();
          const link = db.prepare("INSERT INTO supplier_items (supplier_id, material_id, supplier_item_code, supplier_item_name, supplier_brand, is_main, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
          for (const [s, m, code, name, brand, main] of [
            ["NCC-LUOI", "LUOI-06", "PN-H06", "L\u01B0\u1EE1i Owner size 6", "Owner", 1],
            ["NCC-LUOI", "LUOI-08", "PN-H08", "L\u01B0\u1EE1i Owner size 8", "Owner", 1],
            ["NCC-CUOC", "CUOC-PE03", "SM-PE03", "C\u01B0\u1EDBc PE 0.3 cu\u1ED9n 100 m", "Sao Mai", 1],
            ["NCC-CUOC", "CUOC-THEO-M", "SM-PE03-M", "C\u01B0\u1EDBc PE 0.3 b\xE1n theo m\xE9t", "Sao Mai", 1],
            ["NCC-CUOC", "DAY-TRUC-20", "SM-DT20", "D\xE2y tr\u1EE5c 0.20", "Sao Mai", 1],
            ["NCC-BAOBI", "HOP-THEO", "MP-H10", "H\u1ED9p nh\u1EF1a 10 b\u1ED9", "Minh Ph\xE1t", 1],
            ["NCC-BAOBI", "TEM-SP", "MP-TEM", "Tem decal s\u1EA3n ph\u1EA9m", "Minh Ph\xE1t", 1]
          ]) link.run(sid(s), mid(m), code, name, brand, main, at);
          db.prepare(`UPDATE purchase_order_lines SET supplier_item_code = (SELECT si.supplier_item_code FROM supplier_items si JOIN purchase_orders p ON p.supplier_id = si.supplier_id WHERE p.id = purchase_order_lines.po_id AND si.material_id = purchase_order_lines.material_id)`).run();
          SI.buildReview(db);
        }
        {
          const uidOf = (u) => db.prepare("SELECT id FROM users WHERE username = ?").get(u).id, gd = uidOf("hung"), tp = uidOf("bao");
          const hlId = db.prepare(`SELECT id FROM customers WHERE code = 'HL'`).get().id, at = (/* @__PURE__ */ new Date()).toISOString(), far = (y) => `${(/* @__PURE__ */ new Date()).getFullYear() + y}-12-31`;
          db.prepare(`UPDATE brands SET uid = 'TH-' || substr('00000' || id, -5) WHERE uid IS NULL`).run();
          const set = db.prepare(`UPDATE brands SET short_name = ?, kind = ?, owner_type = ?, owner_name = ?, owner_customer_id = ?, manager_id = ?, approval_status = 'da_duyet', approved_by = ?, approved_at = ?, created_by = ?, created_at = ?, valid_from = ?, note = ? WHERE code = ?`);
          set.run("YG", "noi_bo", "cong_ty", "C\xF4ng ty King Fishing", null, gd, tp, at, gd, at, "2024-01-01", "Th\u01B0\u01A1ng hi\u1EC7u ch\xEDnh c\u1EE7a c\xF4ng ty (minh h\u1ECDa)", "YG");
          set.run("RS", "noi_bo", "cong_ty", "C\xF4ng ty King Fishing", null, gd, tp, at, gd, at, "2024-06-01", "D\xF2ng th\u1EBBo cao c\u1EA5p (minh h\u1ECDa)", "RS");
          set.run("KF", "oem", "doi_tac", "C\xF4ng ty H\u1EA3i Long", hlId, gd, tp, at, gd, at, "2025-01-01", "Th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch gia c\xF4ng (minh h\u1ECDa)", "KFPRO");
          const bid = (c) => db.prepare("SELECT id FROM brands WHERE code = ?").get(c).id;
          db.prepare(`INSERT INTO brand_partners (brand_id, customer_id, relation, valid_from, valid_to, note, created_by, created_at) VALUES (?, ?, 'so_huu', '2025-01-01', NULL, 'Ch\u1EE7 s\u1EDF h\u1EEFu', ?, ?)`).run(bid("KFPRO"), hlId, gd, at);
          db.prepare(`INSERT INTO brand_partners (brand_id, customer_id, relation, valid_from, valid_to, note, created_by, created_at) VALUES (?, ?, 'duoc_phep', '2026-01-01', ?, '\u0110\u1EA1i l\xFD ph\xE2n ph\u1ED1i \u0111\u1ED9c quy\u1EC1n (minh h\u1ECDa)', ?, ?)`).run(bid("YG"), P.DL, far(1), gd, at);
          const doc = db.prepare(`INSERT INTO brand_docs (brand_id, kind, number, issued_date, expiry_date, title, created_by, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'Tr\u1EA7n Minh H\xF9ng', ?)`);
          for (const c of ["YG", "RS"]) {
            doc.run(bid(c), "ho_so_dang_ky", `\u0110K-${c}-2024`, "2024-01-15", null, `\u0110\u01A1n \u0111\u0103ng k\xFD nh\xE3n hi\u1EC7u ${c} (s\u1ED1 minh h\u1ECDa)`, gd, at);
            doc.run(bid(c), "van_bang", `VB-${c}-0001`, "2025-03-01", far(9), `V\u0103n b\u1EB1ng b\u1EA3o h\u1ED9 nh\xE3n hi\u1EC7u ${c} (s\u1ED1 minh h\u1ECDa)`, gd, at);
          }
          db.prepare(`INSERT INTO brand_history (brand_id, field, old_value, new_value, reason, user_id, user_name, at) SELECT id, 'tao_moi', NULL, name, 'D\u1EEF li\u1EC7u ban \u0111\u1EA7u', ?, 'Tr\u1EA7n Minh H\xF9ng', ? FROM brands`).run(gd, at);
          for (const o of db.prepare(`SELECT o.id, b.uid, b.code, b.name, b.short_name, b.kind, b.owner_name FROM production_orders o JOIN brands b ON b.id = o.brand_id WHERE o.status NOT IN ('nhap','cho_duyet','huy')`).all())
            db.prepare("UPDATE production_orders SET brand_snapshot = ? WHERE id = ?").run(JSON.stringify({ uid: o.uid, code: o.code, name: o.name, short_name: o.short_name, kind: o.kind, owner_name: o.owner_name, at }), o.id);
        }
        {
          const Q = require_iqc();
          const uidOf = (u) => db.prepare("SELECT id FROM users WHERE username = ?").get(u).id, gd = uidOf("hung"), qc = uidOf("lan"), kho = uidOf("chau"), ql = uidOf("tung");
          const at = (/* @__PURE__ */ new Date()).toISOString(), mid = (c) => db.prepare("SELECT id FROM materials WHERE code = ?").get(c).id, pid = (c) => db.prepare("SELECT id FROM customers WHERE code = ?").get(c).id;
          const stdIns = db.prepare(`INSERT INTO iqc_standards (code, name, material_id, group_name, version, criteria_json, sample_rule, valid_days, status, note, created_by, approved_by, created_at, approved_at) VALUES (?, ?, NULL, ?, 1, ?, ?, ?, 'da_duyet', ?, ?, ?, ?, ?)`);
          const C2 = (list) => JSON.stringify(list.map(([code, name, unit, method]) => ({ code, name, unit: unit || "", method: method || "", min: null, max: null })));
          const RULE = "Minh h\u1ECDa: l\u1EA5y ng\u1EABu nhi\xEAn t\u1ED1i thi\u1EC3u 10 m\u1EABu/l\xF4 (l\xF4 nh\u1ECF h\u01A1n 10 th\xEC ki\u1EC3m to\xE0n b\u1ED9). Ch\u1EDD c\xF4ng ty duy\u1EC7t k\u1EBF ho\u1EA1ch l\u1EA5y m\u1EABu th\u1EADt.";
          stdIns.run("TCVT-LUOI", "L\u01B0\u1EE1i c\xE2u \u2014 ki\u1EC3m tra \u0111\u1EA7u v\xE0o", "L\u01B0\u1EE1i", C2([
            ["KT", "K\xEDch th\u01B0\u1EDBc", "mm", "Th\u01B0\u1EDBc k\u1EB9p"],
            ["TL", "Tr\u1ECDng l\u01B0\u1EE3ng", "g", "C\xE2n ti\u1EC3u ly"],
            ["DS", "\u0110\u1ED9 s\u1EAFc", "", "Th\u1EED tr\xEAn gi\u1EA5y / da m\u1EABu"],
            ["DC", "\u0110\u1ED9 c\u1EE9ng", "", "U\u1ED1n th\u1EED"],
            ["CL", "Kh\u1EA3 n\u0103ng ch\u1ECBu l\u1EF1c", "kgf", "L\u1EF1c k\u1EBF k\xE9o t\u0129nh"],
            ["BD", "Bi\u1EBFn d\u1EA1ng", "", "Quan s\xE1t sau th\u1EED l\u1EF1c"],
            ["GS", "G\u1EC9 s\xE9t", "", "Quan s\xE1t"],
            ["HD", "Quy c\xE1ch v\xE0 h\xECnh d\xE1ng", "", "So m\u1EABu chu\u1EA9n"]
          ]), RULE, 180, "Ng\u01B0\u1EE1ng s\u1ED1 \u0111o ch\u1EDD c\xF4ng ty duy\u1EC7t (minh h\u1ECDa)", qc, gd, at, at);
          stdIns.run("TCVT-DAY", "D\xE2y th\u1EBBo / c\u01B0\u1EDBc \u2014 ki\u1EC3m tra \u0111\u1EA7u v\xE0o", "D\xE2y", C2([
            ["DK", "\u0110\u01B0\u1EDDng k\xEDnh", "mm", "Th\u01B0\u1EDBc \u0111o vi sai"],
            ["LT", "L\u1EF1c t\u1EA3i t\u0129nh", "kgf", "L\u1EF1c k\u1EBF k\xE9o t\u0129nh"],
            ["LN", "L\u1EF1c t\u1EA3i n\xFAt th\u1EAFt", "kgf", "Th\u1EAFt n\xFAt chu\u1EA9n r\u1ED3i k\xE9o"],
            ["CG", "\u0110\u1ED9 co gi\xE3n", "%", "K\xE9o \u0111\u1EBFn \u0111\u1EE9t, \u0111o \u0111\u1ED9 d\xE0i"],
            ["DX", "\u0110\u1ED9 xo\u0103n", "", "Th\u1EA3 t\u1EF1 do 1 m"],
            ["CX", "Kh\u1EA3 n\u0103ng ch\u1ED1ng x\u01B0\u1EDBc, m\xE0i m\xF2n", "", "Ch\xE0 th\u1EED"],
            ["BM", "Ch\u1EA5t l\u01B0\u1EE3ng b\u1EC1 m\u1EB7t", "", "Quan s\xE1t"]
          ]), RULE, 180, "Ng\u01B0\u1EE1ng s\u1ED1 \u0111o ch\u1EDD c\xF4ng ty duy\u1EC7t (minh h\u1ECDa)", qc, gd, at, at);
          stdIns.run(
            "TCVT-BAOBI",
            "H\u1ED9p, tem nh\xE3n \u2014 ki\u1EC3m tra \u0111\u1EA7u v\xE0o",
            "Bao b\xEC",
            C2([["QC", "\u0110\xFAng quy c\xE1ch, k\xEDch th\u01B0\u1EDBc", "", "So m\u1EABu"], ["ND", "\u0110\xFAng n\u1ED9i dung, th\u01B0\u01A1ng hi\u1EC7u, m\xE3", "", "\u0110\u1ED1i chi\u1EBFu b\u1EA3n duy\u1EC7t"], ["IN", "Ch\u1EA5t l\u01B0\u1EE3ng in, m\xE0u", "", "Quan s\xE1t"], ["NV", "Nguy\xEAn v\u1EB9n, kh\xF4ng m\xF3p r\xE1ch", "", "Quan s\xE1t"]]),
            "Minh h\u1ECDa: ki\u1EC3m to\xE0n b\u1ED9 s\u1ED1 th\xF9ng, m\u1EDF ng\u1EABu nhi\xEAn 2 th\xF9ng.",
            null,
            "Minh h\u1ECDa",
            qc,
            gd,
            at,
            at
          );
          stdIns.run("TCVT-PHU", "V\u1EADt t\u01B0 ph\u1EE5 (keo, d\xE2y d\xF9\u2026) \u2014 ki\u1EC3m tra \u0111\u1EA7u v\xE0o", "V\u1EADt t\u01B0 ph\u1EE5", C2([["QC", "\u0110\xFAng quy c\xE1ch", "", "So m\u1EABu"], ["HSD", "H\u1EA1n s\u1EED d\u1EE5ng c\xF2n \u0111\u1EE7", "", "Xem nh\xE3n"], ["BB", "Bao b\xEC nguy\xEAn v\u1EB9n", "", "Quan s\xE1t"]]), "Minh h\u1ECDa: ki\u1EC3m to\xE0n b\u1ED9.", null, "Minh h\u1ECDa", qc, gd, at, at);
          const par = db.prepare(`INSERT INTO control_params (code, param_key, scope_type, scope_ref, value, value_text, unit, note, valid_from, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
          par.run("TSKS-0001", "ty_le_loi_sx", "nhom", "theo", 1, null, "%", "\u0110\u1EC1 xu\u1EA5t ban \u0111\u1EA7u: l\u1ED7i s\u1EA3n xu\u1EA5t th\u1EBBo l\u1EA7n \u0111\u1EA7u t\u1ED1i \u0111a 1%, \xE1p d\u1EE5ng sau khi gi\xE1m \u0111\u1ED1c duy\u1EC7t", at.slice(0, 10), ql, at);
          par.run("TSKS-0002", "doi_chieu_vat_tu", "chung", null, null, "Cu\u1ED1i ng\xE0y l\xE0m vi\u1EC7c", "", "\u0110\u1EC1 xu\u1EA5t ban \u0111\u1EA7u", at.slice(0, 10), ql, at);
          par.run("TSKS-0003", "ngay_chua_doi_chieu", "chung", null, 1, null, "ng\xE0y", "\u0110\u1EC1 xu\u1EA5t ban \u0111\u1EA7u (s\u1ED1 ng\xE0y do gi\xE1m \u0111\u1ED1c ch\u1ED1t)", at.slice(0, 10), ql, at);
          par.run("TSKS-0004", "ngay_bo_le_ton_lau", "nhom", "theo", 7, null, "ng\xE0y", "\u0110\u1EC1 xu\u1EA5t ban \u0111\u1EA7u: b\u1ED9 l\u1EBB th\u1EBBo t\u1ED3n qu\xE1 7 ng\xE0y", at.slice(0, 10), ql, at);
          const K01 = db.prepare(`SELECT id FROM warehouses WHERE code = 'K01'`).get().id, ym = at.slice(2, 7).replace("-", "");
          let n2 = 0;
          const recv = (mat2, qty, lot, sup, ref, daysAgo) => {
            const t = new Date(Date.now() - daysAgo * 864e5).toISOString();
            const code = `PN-${ym}-${String(900 + ++n2)}`;
            const id2 = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, note, created_by, receiver_id, created_at, status, signed_at, received_qty, source, supplier_id, lot_no, doc_date)
        VALUES (?, 'nhap', ?, ?, ?, (SELECT unit_price FROM materials WHERE id = ?), ?, ?, 'H\xE0ng mua v\u1EC1 (minh h\u1ECDa)', ?, ?, ?, 'da_ky_nhan', ?, ?, 'mua_ngoai', ?, ?, ?)`).run(code, K01, mid(mat2), qty, mid(mat2), t.slice(0, 7), ref, ql, kho, t, t, qty, pid(sup), lot, t.slice(0, 10)).lastInsertRowid;
            return Q.onReceipt(db, id2);
          };
          recv("LUOI-06", 220, "L2612-A01", "NCC-LUOI", "H\u0110 0001234 (minh h\u1ECDa)", 2);
          const d = recv("CUOC-THEO-M", 150, "D2612-01", "NCC-CUOC", "H\u0110 0004567 (minh h\u1ECDa)", 3);
          const h = recv("HOP-THEO", 12, "H2612-01", "NCC-BAOBI", "H\u0110 0007890 (minh h\u1ECDa)", 3);
          const ok = (s) => JSON.stringify(JSON.parse(s.criteria_json).map((c) => ({ code: c.code, name: c.name, unit: c.unit, min: null, max: null, value: null, ok: true, note: "" })));
          const insp = db.prepare(`INSERT INTO iqc_inspections (code, lot_id, kind, standard_id, standard_label, base_qty, sample_qty, destroyed_qty, results_json, q_dat, q_cach_ly, q_cho_tra, q_loai_bo, conclusion, note, location, inspector_id, inspected_at, status, approved_by, approved_at, created_at)
      VALUES (?, ?, 'lan_dau', ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, 'da_duyet', ?, ?, ?)`);
          const sDay = db.prepare(`SELECT * FROM iqc_standards WHERE code = 'TCVT-DAY'`).get(), sBb = db.prepare(`SELECT * FROM iqc_standards WHERE code = 'TCVT-BAOBI'`).get();
          const lotD = db.prepare("SELECT * FROM material_lots WHERE id = ?").get(d), lotH = db.prepare("SELECT * FROM material_lots WHERE id = ?").get(h);
          insp.run(`IQ-${ym}-0001`, d, sDay.id, `${sDay.code} v1 \xB7 ${sDay.name}`, 150, 10, 2, ok(sDay), 148, 0, "dat", "Minh h\u1ECDa: 2 m d\xE2y d\xF9ng th\u1EED k\xE9o \u0111\u1EE9t (m\u1EABu ph\xE1 h\u1EE7y)", "K\u1EC7 A1", qc, at, gd, at, at);
          Q.shift(db, lotD, "cho_kiem", "mau_huy", 2, { kind: "ket_qua_bm01", refCode: `IQ-${ym}-0001`, reason: "M\u1EABu th\u1EED ph\xE1 h\u1EE7y (minh h\u1ECDa)", user: { id: gd } });
          Q.shift(db, lotD, "cho_kiem", "dat", 148, { kind: "ket_qua_bm01", refCode: `IQ-${ym}-0001`, user: { id: gd } });
          const hb = JSON.parse(ok(sBb));
          hb[3] = { ...hb[3], ok: false, note: "2 h\u1ED9p m\xF3p g\xF3c" };
          insp.run(`IQ-${ym}-0002`, h, sBb.id, `${sBb.code} v1 \xB7 ${sBb.name}`, 12, 12, 0, JSON.stringify(hb), 10, 2, "mot_phan", "Minh h\u1ECDa: 2 h\u1ED9p m\xF3p, \u0111\u1EC3 khu c\xE1ch ly ch\u1EDD quy\u1EBFt \u0111\u1ECBnh", "Khu c\xE1ch ly B", qc, at, gd, at, at);
          Q.shift(db, lotH, "cho_kiem", "dat", 10, { kind: "ket_qua_bm01", refCode: `IQ-${ym}-0002`, user: { id: gd } });
          Q.shift(db, lotH, "cho_kiem", "cach_ly", 2, { kind: "ket_qua_bm01", refCode: `IQ-${ym}-0002`, reason: "2 h\u1ED9p m\xF3p g\xF3c", user: { id: gd } });
          db.prepare(`UPDATE material_lots SET qc_valid_until = ?, location = 'K\u1EC7 A1' WHERE id = ?`).run(Q.addDays(at.slice(0, 10), 180), d);
          db.prepare(`UPDATE material_lots SET location = 'Khu c\xE1ch ly B' WHERE id = ?`).run(h);
        }
      }
      module.exports = { seed };
    }
  });

  // demo/alias-path.js
  var require_alias_path = __commonJS({
    "demo/alias-path.js"(exports, module) {
      module.exports = require_shims().path;
    }
  });

  // demo/alias-express.js
  var require_alias_express = __commonJS({
    "demo/alias-express.js"(exports, module) {
      module.exports = require_shims().express;
    }
  });

  // src/routes/catalog.js
  var require_catalog = __commonJS({
    "src/routes/catalog.js"(exports, module) {
      "use strict";
      var { can, stripSensitive } = require_permissions();
      var { audit } = require_audit();
      var CODE_RE = /^[A-Za-z0-9._-]{1,30}$/;
      var CATALOGS = {
        departments: { label: "B\u1ED9 ph\u1EADn", table: "departments", fields: { code: "code", name: "text" } },
        workshops: { label: "\u0110\u1ECBa \u0111i\u1EC3m s\u1EA3n xu\u1EA5t", table: "workshops", fields: { code: "code", name: "text", department_id: "ref:departments", manager_id: "ref:users", warehouse_id: "ref:warehouses" }, scopeCol: "id" },
        // V2.4: kho quản lý theo chức năng, vị trí, chủ sở hữu, người chịu trách nhiệm (không gắn với nhóm sản xuất)
        warehouses: { label: "Kho", table: "warehouses", fields: { code: "code", name: "text", function: "enum:vat_tu|thanh_pham|ban_thanh_pham|kinh_doanh|oem", location: "opt", owner: "opt", keeper_id: "ref:users", workshop_id: "ref:workshops" }, scopeCol: "workshop_id" },
        materials: { label: "V\u1EADt t\u01B0", table: "materials", fields: { code: "code", name: "text", unit: "text", category: "enum:chinh|phu|bao_bi|ban_thanh_pham", consume_method: "enum:dinh_muc|chu_ky|dong_goi", use_unit: "opt", conv_factor: "num", group_name: "opt", min_stock: "num", unit_price: "money" } },
        brands: { label: "Th\u01B0\u01A1ng hi\u1EC7u", table: "brands", fields: { code: "code", name: "text" }, managedAt: "09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u" },
        // V2.11: chỉ xem ở đây
        customers: { managedAt: "09 \u2192 Nh\xE0 cung c\u1EA5p / Kh\xE1ch h\xE0ng", label: "\u0110\u1ED1i t\xE1c (kh\xE1ch h\xE0ng / nh\xE0 cung c\u1EA5p)", table: "customers", fields: { code: "code", name: "text", kind: "enum:khach_hang|ncc|ca_hai", tax_code: "opt", address: "opt", phone: "opt", pay_days: "num", is_oem: "bool", brand_id: "ref:brands" } },
        // V2.3 mục 4: tổ thuộc xưởng, có mã riêng, người phụ trách và phạm vi công việc; không cố định số tổ trong mã nguồn
        // V2.4: nhóm sản xuất (cấp 1, gắn quy trình kỹ thuật) và tổ trực thuộc nhóm (có "Thuộc nhóm")
        teams: { label: "Nh\xF3m / t\u1ED5 s\u1EA3n xu\u1EA5t", table: "teams", fields: { code: "code", name: "text", product_group: "opt", parent_id: "ref:teams", leader_id: "ref:users", scope_note: "opt", workshop_id: "need:workshops" }, scopeCol: "workshop_id" },
        machines: { label: "M\xE1y m\xF3c", table: "machines", fields: { code: "code", name: "text", team_id: "ref:teams", note: "opt" } }
      };
      var Bad = class extends Error {
        constructor(status, msg, code) {
          super(msg);
          this.status = status;
          this.code = code;
        }
      };
      function clean(def, body, partial, db) {
        const out = {};
        for (const [f, kind] of Object.entries(def.fields)) {
          if (!(f in body)) {
            if (!partial && (kind === "code" || kind === "text" || kind.startsWith("need:"))) throw new Bad(400, `Thi\u1EBFu tr\u01B0\u1EDDng ${f}.`, "MISSING_FIELD");
            continue;
          }
          let v = body[f];
          if (kind === "code") {
            v = String(v || "").trim().toUpperCase();
            if (!CODE_RE.test(v)) throw new Bad(400, "M\xE3 ch\u1EC9 g\u1ED3m ch\u1EEF, s\u1ED1, d\u1EA5u . _ - (t\u1ED1i \u0111a 30 k\xFD t\u1EF1).", "BAD_CODE");
          } else if (kind === "text") {
            v = String(v || "").trim();
            if (!v || v.length > 200) throw new Bad(400, `Tr\u01B0\u1EDDng ${f} kh\xF4ng h\u1EE3p l\u1EC7.`, "BAD_FIELD");
          } else if (kind === "opt") v = v == null || v === "" ? null : String(v).trim().slice(0, 200);
          else if (kind === "num" || kind === "money") {
            v = v === "" || v == null ? null : Number(v);
            if (v != null && (!Number.isFinite(v) || v < 0)) throw new Bad(400, `Tr\u01B0\u1EDDng ${f} ph\u1EA3i l\xE0 s\u1ED1 kh\xF4ng \xE2m.`, "BAD_FIELD");
            if (kind === "money" && v != null) v = Math.round(v);
            if (kind === "num" && v == null) v = 0;
          } else if (kind === "bool") v = v ? 1 : 0;
          else if (kind.startsWith("enum:")) {
            v = String(v || "").trim();
            if (!kind.slice(5).split("|").includes(v)) throw new Bad(400, `Tr\u01B0\u1EDDng ${f} kh\xF4ng h\u1EE3p l\u1EC7.`, "BAD_FIELD");
          } else if (kind.startsWith("ref:")) v = v === "" || v == null ? null : Number(v);
          if ((kind.startsWith("ref:") || kind.startsWith("need:")) && v != null || kind.startsWith("need:")) {
            v = Number(v);
            const t = kind.split(":")[1];
            if (!v || db && !db.prepare(`SELECT 1 FROM ${t} WHERE id = ?`).get(v)) throw new Bad(400, "Li\xEAn k\u1EBFt t\u1EDBi danh m\u1EE5c kh\xE1c kh\xF4ng h\u1EE3p l\u1EC7.", "BAD_REFERENCE");
          }
          out[f] = v;
        }
        return out;
      }
      module.exports = function catalogRoutes(app, db, { need }) {
        function prepTeams(body, old) {
          const b = { ...body };
          const parentId = "parent_id" in b ? Number(b.parent_id) || null : old ? old.parent_id : null;
          const parent = parentId ? db.prepare("SELECT * FROM teams WHERE id = ?").get(parentId) : null;
          if (parentId && (!parent || parent.parent_id)) throw new Bad(400, "T\u1ED5 ch\u1EC9 \u0111\u01B0\u1EE3c tr\u1EF1c thu\u1ED9c m\u1ED9t nh\xF3m s\u1EA3n xu\u1EA5t (kh\xF4ng l\u1ED3ng nhi\u1EC1u c\u1EA5p).", "BAD_PARENT");
          if (old && parentId === old.id) throw new Bad(400, "Kh\xF4ng ch\u1ECDn ch\xEDnh nh\xF3m n\xE0y l\xE0m nh\xF3m cha.", "BAD_PARENT");
          if (!b.workshop_id && !old) {
            const ws = db.prepare("SELECT id FROM workshops WHERE active = 1").all();
            b.workshop_id = parent ? parent.workshop_id : ws.length === 1 ? ws[0].id : b.workshop_id;
          }
          if (parent) {
            b.product_group = parent.product_group;
            b.workshop_id = parent.workshop_id;
          }
          const pg = "product_group" in b ? String(b.product_group || "").trim() : null;
          if (pg && !db.prepare("SELECT 1 FROM stages WHERE product_group = ?").get(pg)) throw new Bad(400, `Quy tr\xECnh "${pg}" ch\u01B0a c\xF3 c\xF4ng \u0111o\u1EA1n \u0111\u01B0\u1EE3c khai b\xE1o.`, "NO_PROCESS");
          if (!old && !parent && !pg) throw new Bad(400, "Nh\xF3m s\u1EA3n xu\u1EA5t ph\u1EA3i ch\u1ECDn quy tr\xECnh k\u1EF9 thu\u1EADt (th\u1EBBo / tr\u1EE5c / phao \u2026).", "NO_PROCESS");
          return b;
        }
        const prep = (name, body, old) => name === "teams" ? prepTeams(body, old) : body;
        app.get("/api/catalog", need("view"), (req, res) => {
          res.json(Object.entries(CATALOGS).filter(([, c]) => !c.managedAt).map(([key, c]) => ({ key, label: c.label, fields: Object.keys(c.fields).filter((f) => req.ctx.sensitive || c.fields[f] !== "money") })));
        });
        app.get("/api/catalog/:name", need("view"), (req, res) => {
          const def = CATALOGS[req.params.name];
          if (!def) return res.status(404).json({ error: "Kh\xF4ng c\xF3 danh m\u1EE5c n\xE0y." });
          const showAll = req.query.all === "1" && can(req.ctx, "manage_catalog");
          const where = [showAll ? "1=1" : "active = 1"], params = [];
          if (def.scopeCol && req.ctx.workshopId) {
            where.push(`${def.scopeCol} = ?`);
            params.push(req.ctx.workshopId);
          }
          const rows = db.prepare(`SELECT * FROM ${def.table} WHERE ${where.join(" AND ")} ORDER BY code`).all(...params);
          res.json(rows.map((r) => stripSensitive(req.ctx, r)));
        });
        app.post("/api/catalog/:name", need("manage_catalog"), (req, res) => {
          const def = CATALOGS[req.params.name];
          if (!def) return res.status(404).json({ error: "Kh\xF4ng c\xF3 danh m\u1EE5c n\xE0y." });
          if (def.managedAt) return res.status(409).json({ error: `${def.label} qu\u1EA3n l\xFD t\u1EADp trung t\u1EA1i ${def.managedAt}.`, code: "MANAGED_ELSEWHERE" });
          try {
            const v = clean(def, prep(req.params.name, req.body || {}, null), false, db);
            if (def.scopeCol && req.ctx.workshopId && v[def.scopeCol] && v[def.scopeCol] !== req.ctx.workshopId) throw new Bad(403, "Ngo\xE0i ph\u1EA1m vi x\u01B0\u1EDFng \u0111\u01B0\u1EE3c c\u1EA5p.", "OUT_OF_SCOPE");
            if ("unit_price" in v && !req.ctx.sensitive) delete v.unit_price;
            const cols = Object.keys(v);
            const r = db.prepare(`INSERT INTO ${def.table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`).run(...cols.map((c) => v[c]));
            audit(db, { user: req.ctx.user, action: "tao_danh_muc", objectType: def.table, objectCode: v.code, changes: v, ip: req.ip });
            res.status(201).json({ ok: true, id: r.lastInsertRowid });
          } catch (e) {
            if (e instanceof Bad) return res.status(e.status).json({ error: e.message, code: e.code });
            if (/UNIQUE/.test(e.message)) return res.status(409).json({ error: "M\xE3 \u0111\xE3 t\u1ED3n t\u1EA1i.", code: "DUPLICATE_CODE" });
            if (/FOREIGN KEY/.test(e.message)) return res.status(400).json({ error: "Li\xEAn k\u1EBFt t\u1EDBi danh m\u1EE5c kh\xE1c kh\xF4ng h\u1EE3p l\u1EC7.", code: "BAD_REFERENCE" });
            throw e;
          }
        });
        app.patch("/api/catalog/:name/:id", need("manage_catalog"), (req, res) => {
          const def = CATALOGS[req.params.name];
          if (!def) return res.status(404).json({ error: "Kh\xF4ng c\xF3 danh m\u1EE5c n\xE0y." });
          if (def.managedAt) return res.status(409).json({ error: `${def.label} qu\u1EA3n l\xFD t\u1EADp trung t\u1EA1i ${def.managedAt}.`, code: "MANAGED_ELSEWHERE" });
          const old = db.prepare(`SELECT * FROM ${def.table} WHERE id = ?`).get(req.params.id);
          if (!old) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y b\u1EA3n ghi." });
          try {
            const v = clean(def, prep(req.params.name, req.body || {}, old), true, db);
            if ("unit_price" in v && !req.ctx.sensitive) delete v.unit_price;
            if ("active" in (req.body || {})) v.active = req.body.active ? 1 : 0;
            const cols = Object.keys(v);
            if (!cols.length) return res.json({ ok: true });
            db.prepare(`UPDATE ${def.table} SET ${cols.map((c) => c + " = ?").join(", ")} WHERE id = ?`).run(...cols.map((c) => v[c]), old.id);
            const diff = Object.fromEntries(cols.filter((c) => old[c] !== v[c]).map((c) => [c, [old[c], v[c]]]));
            audit(db, { user: req.ctx.user, action: "active" in v && v.active === 0 ? "ngung_danh_muc" : "sua_danh_muc", objectType: def.table, objectCode: old.code, changes: diff, ip: req.ip });
            res.json({ ok: true });
          } catch (e) {
            if (e instanceof Bad) return res.status(e.status).json({ error: e.message, code: e.code });
            if (/UNIQUE/.test(e.message)) return res.status(409).json({ error: "M\xE3 \u0111\xE3 t\u1ED3n t\u1EA1i.", code: "DUPLICATE_CODE" });
            if (/FOREIGN KEY/.test(e.message)) return res.status(400).json({ error: "Li\xEAn k\u1EBFt t\u1EDBi danh m\u1EE5c kh\xE1c kh\xF4ng h\u1EE3p l\u1EC7.", code: "BAD_REFERENCE" });
            throw e;
          }
        });
      };
      module.exports.CATALOGS = CATALOGS;
    }
  });

  // demo/alias-crypto.js
  var require_alias_crypto = __commonJS({
    "demo/alias-crypto.js"(exports, module) {
      module.exports = require_shims().nodeCrypto;
    }
  });

  // src/routes/users.js
  var require_users = __commonJS({
    "src/routes/users.js"(exports, module) {
      "use strict";
      var crypto = require_alias_crypto();
      var { ROLE_DEFS } = require_permissions();
      var { hashPassword, verifyPassword } = require_alias_auth();
      var { audit } = require_audit();
      var USERNAME_RE = /^[a-z0-9._-]{3,40}$/;
      var tempPassword = () => crypto.randomBytes(9).toString("base64url");
      var isDate = (s) => s == null || s === "" || /^\d{4}-\d{2}-\d{2}$/.test(s);
      module.exports = function userRoutes(app, db, { need }) {
        const listUsers = () => {
          const users = db.prepare(`SELECT u.id, u.username, u.full_name, u.active, u.position, u.department_id, u.workshop_id, u.must_change_password,
      d.name AS department_name, w.code AS workshop_code FROM users u
      LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN workshops w ON w.id = u.workshop_id ORDER BY u.username`).all();
          const roles = db.prepare(`SELECT r.*, w.code AS workshop_code FROM user_roles r LEFT JOIN workshops w ON w.id = r.workshop_id`).all();
          return users.map((u) => ({ ...u, roles: roles.filter((r) => r.user_id === u.id).map((r) => ({ ...r, label: (ROLE_DEFS[r.role] || {}).label || r.role })) }));
        };
        app.get("/api/roles", need("view"), (req, res) => {
          res.json(Object.entries(ROLE_DEFS).map(([key, d]) => ({ key, label: d.label, actions: d.actions, sensitive: d.sensitive })));
        });
        app.get("/api/people", need("view"), (req, res) => {
          res.json(db.prepare("SELECT id, full_name, workshop_id FROM users WHERE active = 1 ORDER BY full_name").all());
        });
        app.get("/api/users", need("manage_users"), (req, res) => res.json(listUsers()));
        app.post("/api/users", need("manage_users"), (req, res) => {
          const b = req.body || {};
          const username = String(b.username || "").trim().toLowerCase();
          const full = String(b.full_name || "").trim();
          if (!USERNAME_RE.test(username)) return res.status(400).json({ error: "T\xEAn \u0111\u0103ng nh\u1EADp 3\u201340 k\xFD t\u1EF1: ch\u1EEF th\u01B0\u1EDDng, s\u1ED1, d\u1EA5u . _ -", code: "BAD_USERNAME" });
          if (!full) return res.status(400).json({ error: "Thi\u1EBFu h\u1ECD t\xEAn." });
          const pw = tempPassword();
          try {
            const r = db.prepare(`INSERT INTO users (username, full_name, password_hash, department_id, workshop_id, position, must_change_password) VALUES (?, ?, ?, ?, ?, ?, 1)`).run(username, full, hashPassword(pw), b.department_id || null, b.workshop_id || null, b.position || null);
            audit(db, { user: req.ctx.user, action: "tao_tai_khoan", objectType: "user", objectCode: username, ip: req.ip });
            res.status(201).json({ ok: true, id: r.lastInsertRowid, temp_password: pw });
          } catch (e) {
            if (/UNIQUE/.test(e.message)) return res.status(409).json({ error: "T\xEAn \u0111\u0103ng nh\u1EADp \u0111\xE3 t\u1ED3n t\u1EA1i.", code: "DUPLICATE_USERNAME" });
            if (/FOREIGN KEY/.test(e.message)) return res.status(400).json({ error: "B\u1ED9 ph\u1EADn ho\u1EB7c x\u01B0\u1EDFng kh\xF4ng h\u1EE3p l\u1EC7." });
            throw e;
          }
        });
        app.patch("/api/users/:id", need("manage_users"), (req, res) => {
          const id = Number(req.params.id), b = req.body || {};
          const u = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
          if (!u) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y t\xE0i kho\u1EA3n." });
          if (id === req.ctx.user.id && "active" in b) return res.status(403).json({ error: "Kh\xF4ng t\u1EF1 kh\xF3a ho\u1EB7c m\u1EDF t\xE0i kho\u1EA3n c\u1EE7a ch\xEDnh m\xECnh.", code: "SELF_CHANGE" });
          const v = {};
          if ("full_name" in b) v.full_name = String(b.full_name).trim() || u.full_name;
          if ("position" in b) v.position = b.position || null;
          if ("department_id" in b) v.department_id = b.department_id || null;
          if ("workshop_id" in b) v.workshop_id = b.workshop_id || null;
          if ("active" in b) v.active = b.active ? 1 : 0;
          const cols = Object.keys(v);
          if (cols.length) db.prepare(`UPDATE users SET ${cols.map((c) => c + " = ?").join(", ")} WHERE id = ?`).run(...cols.map((c) => v[c]), id);
          audit(db, { user: req.ctx.user, action: "active" in v ? v.active ? "mo_tai_khoan" : "khoa_tai_khoan" : "sua_tai_khoan", objectType: "user", objectCode: u.username, changes: v, ip: req.ip });
          res.json({ ok: true });
        });
        app.post("/api/users/:id/reset-password", need("manage_users"), (req, res) => {
          const u = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
          if (!u) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y t\xE0i kho\u1EA3n." });
          const pw = tempPassword();
          db.prepare("UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?").run(hashPassword(pw), u.id);
          audit(db, { user: req.ctx.user, action: "cap_lai_mat_khau", objectType: "user", objectCode: u.username, ip: req.ip });
          res.json({ ok: true, temp_password: pw });
        });
        app.post("/api/users/:id/roles", need("manage_users"), (req, res) => {
          const id = Number(req.params.id), b = req.body || {};
          if (id === req.ctx.user.id) return res.status(403).json({ error: "Kh\xF4ng \u0111\u01B0\u1EE3c t\u1EF1 c\u1EA5p ho\u1EB7c thay \u0111\u1ED5i quy\u1EC1n c\u1EE7a ch\xEDnh m\xECnh.", code: "SELF_ELEVATION" });
          const u = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
          if (!u) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y t\xE0i kho\u1EA3n." });
          if (!ROLE_DEFS[b.role]) return res.status(400).json({ error: "Vai tr\xF2 kh\xF4ng h\u1EE3p l\u1EC7.", code: "BAD_ROLE" });
          if (!isDate(b.valid_from) || !isDate(b.valid_to) || b.valid_from && b.valid_to && b.valid_to < b.valid_from) return res.status(400).json({ error: "Th\u1EDDi h\u1EA1n hi\u1EC7u l\u1EF1c kh\xF4ng h\u1EE3p l\u1EC7." });
          const limit = Math.max(0, Math.round(Number(b.approval_limit) || 0));
          if (limit > 0 && !ROLE_DEFS[b.role].actions.includes("approve")) return res.status(400).json({ error: "Vai tr\xF2 n\xE0y kh\xF4ng c\xF3 quy\u1EC1n ph\xEA duy\u1EC7t n\xEAn kh\xF4ng \u0111\u1EB7t h\u1EA1n m\u1EE9c.", code: "LIMIT_WITHOUT_APPROVE" });
          try {
            const r = db.prepare(`INSERT INTO user_roles (user_id, role, company_id, department_id, workshop_id, warehouse_id, approval_limit, valid_from, valid_to) VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?)`).run(id, b.role, b.department_id || null, b.workshop_id || null, b.warehouse_id || null, limit, b.valid_from || null, b.valid_to || null);
            audit(db, { user: req.ctx.user, action: "thay_doi_quyen", objectType: "user", objectCode: u.username, changes: { them_vai_tro: b.role, workshop_id: b.workshop_id || null, approval_limit: limit, valid_from: b.valid_from || null, valid_to: b.valid_to || null }, reason: b.reason || null, ip: req.ip });
            res.status(201).json({ ok: true, id: r.lastInsertRowid });
          } catch (e) {
            if (/FOREIGN KEY/.test(e.message)) return res.status(400).json({ error: "B\u1ED9 ph\u1EADn, x\u01B0\u1EDFng ho\u1EB7c kho kh\xF4ng h\u1EE3p l\u1EC7." });
            throw e;
          }
        });
        app.delete("/api/users/:id/roles/:rid", need("manage_users"), (req, res) => {
          const id = Number(req.params.id);
          if (id === req.ctx.user.id) return res.status(403).json({ error: "Kh\xF4ng \u0111\u01B0\u1EE3c t\u1EF1 thay \u0111\u1ED5i quy\u1EC1n c\u1EE7a ch\xEDnh m\xECnh.", code: "SELF_ELEVATION" });
          const r = db.prepare("SELECT r.*, u.username FROM user_roles r JOIN users u ON u.id = r.user_id WHERE r.id = ? AND r.user_id = ?").get(req.params.rid, id);
          if (!r) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y vai tr\xF2." });
          db.prepare("DELETE FROM user_roles WHERE id = ?").run(r.id);
          audit(db, { user: req.ctx.user, action: "thay_doi_quyen", objectType: "user", objectCode: r.username, changes: { thu_hoi_vai_tro: r.role, workshop_id: r.workshop_id }, reason: (req.body || {}).reason || null, ip: req.ip });
          res.json({ ok: true });
        });
        app.post("/api/me/password", (req, res) => {
          const { old_password, new_password } = req.body || {};
          const u = db.prepare("SELECT * FROM users WHERE id = ?").get(req.ctx.user.id);
          if (!verifyPassword(String(old_password || ""), u.password_hash)) return res.status(400).json({ error: "M\u1EADt kh\u1EA9u hi\u1EC7n t\u1EA1i kh\xF4ng \u0111\xFAng." });
          if (String(new_password || "").length < 8) return res.status(400).json({ error: "M\u1EADt kh\u1EA9u m\u1EDBi t\u1ED1i thi\u1EC3u 8 k\xFD t\u1EF1." });
          db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?").run(hashPassword(String(new_password)), u.id);
          audit(db, { user: req.ctx.user, action: "doi_mat_khau", objectType: "user", objectCode: u.username, ip: req.ip });
          res.json({ ok: true });
        });
      };
    }
  });

  // src/routes/stock.js
  var require_stock = __commonJS({
    "src/routes/stock.js"(exports, module) {
      "use strict";
      var { can, stripSensitive } = require_permissions();
      var { audit } = require_audit();
      var { Denied } = require_approval();
      var currentPeriod = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
      var { BAL, RES, balanceOf: coreBalance, nextCode: coreNextCode } = require_stock_core();
      module.exports = function stockRoutes(app, db, { need, idempotent, hooks = { afterMove() {
      } } }) {
        function scopedWarehouseIds(ctx) {
          if (ctx.warehouseId) return [ctx.warehouseId];
          const rows = ctx.workshopId ? db.prepare("SELECT id FROM warehouses WHERE active = 1 AND workshop_id = ?").all(ctx.workshopId) : db.prepare("SELECT id FROM warehouses WHERE active = 1").all();
          return rows.map((r) => r.id);
        }
        const inList = (ids) => ids.length ? ids.join(",") : "-1";
        const balanceOf = (w, m) => coreBalance(db, w, m);
        function checkMinStock(wh, mat) {
          const b = balanceOf(wh.id, mat.id);
          if (!(mat.min_stock > 0) || b.onHand >= mat.min_stock) return;
          const target = `${mat.code} \xB7 ${wh.code}`;
          const open = db.prepare(`SELECT 1 FROM alerts WHERE group_code = 'vat_tu' AND target = ? AND resolved = 0`).get(target);
          if (open) return;
          db.prepare(`INSERT INTO alerts (code, group_code, priority, content, target, impact, workshop_id, assignee_id, due_date, status)
      VALUES (?, 'vat_tu', 1, ?, ?, 'Nguy c\u01A1 thi\u1EBFu v\u1EADt t\u01B0 cho s\u1EA3n xu\u1EA5t', ?, NULL, NULL, 'moi')`).run("CB-" + String(1e5 + db.prepare("SELECT COALESCE(MAX(id), 0) m FROM alerts").get().m + 1), `T\u1ED3n kho d\u01B0\u1EDBi \u0111\u1ECBnh m\u1EE9c: c\xF2n ${b.onHand} / ${mat.min_stock} ${mat.unit}`, target, wh.workshop_id);
        }
        app.get("/api/stock/balance", need("view"), (req, res) => {
          const ids = scopedWarehouseIds(req.ctx);
          const rows = db.prepare(`SELECT w.id AS warehouse_id, w.code AS warehouse_code, w.name AS warehouse_name,
        m.id AS material_id, m.code AS material_code, m.name AS material_name, m.unit, m.min_stock, m.unit_price,
        ${BAL("s.")} AS on_hand,
        ${RES("s.")} AS reserved
      FROM stock_moves s JOIN warehouses w ON w.id = s.warehouse_id JOIN materials m ON m.id = s.material_id
      WHERE s.warehouse_id IN (${inList(ids)}) ${req.query.warehouse ? "AND w.code = ?" : ""}
      GROUP BY w.id, m.id ORDER BY w.code, m.code`).all(...req.query.warehouse ? [req.query.warehouse] : []);
          res.json(rows.map((r) => stripSensitive(req.ctx, { ...r, available: r.on_hand - r.reserved, below_min: r.min_stock > 0 && r.on_hand < r.min_stock, amount: r.unit_price == null ? null : Math.round(r.on_hand * r.unit_price) })));
        });
        app.get("/api/stock/moves", need("view"), (req, res) => {
          const ids = scopedWarehouseIds(req.ctx);
          const where = [`s.warehouse_id IN (${inList(ids)})`], params = [];
          if (req.ctx.ownOnly) {
            where.push("(s.receiver_id = ? OR s.created_by = ?)");
            params.push(req.ctx.user.id, req.ctx.user.id);
          }
          if (req.query.type) {
            where.push("s.move_type = ?");
            params.push(req.query.type);
          }
          if (req.query.status) {
            where.push("s.status = ?");
            params.push(req.query.status);
          }
          const rows = db.prepare(`SELECT s.*, w.code AS warehouse_code, m.code AS material_code, m.name AS material_name, m.unit,
        c.full_name AS created_by_name, r.full_name AS receiver_name
      FROM stock_moves s JOIN warehouses w ON w.id = s.warehouse_id JOIN materials m ON m.id = s.material_id
      JOIN users c ON c.id = s.created_by JOIN users r ON r.id = s.receiver_id
      WHERE ${where.join(" AND ")} ORDER BY s.id DESC LIMIT 500`).all(...params);
          res.json(rows.map((r) => stripSensitive(req.ctx, { ...r, amount: r.unit_price == null ? null : Math.round(r.quantity * r.unit_price), can_sign: r.status === "cho_ky_nhan" && r.receiver_id === req.ctx.user.id })));
        });
        app.post("/api/stock/moves", need("create"), idempotent((req) => {
          const b = req.body || {}, ctx = req.ctx;
          if (!["nhap", "xuat"].includes(b.move_type)) throw new Denied(400, "BAD_TYPE", "Lo\u1EA1i phi\u1EBFu ph\u1EA3i l\xE0 nh\u1EADp ho\u1EB7c xu\u1EA5t.");
          const qty = Number(b.quantity);
          if (!(qty > 0)) throw new Denied(400, "BAD_QTY", "S\u1ED1 l\u01B0\u1EE3ng ph\u1EA3i l\u1EDBn h\u01A1n 0.");
          const wh = db.prepare("SELECT * FROM warehouses WHERE id = ? AND active = 1").get(b.warehouse_id);
          if (!wh || !scopedWarehouseIds(ctx).includes(wh.id)) throw new Denied(404, "NOT_FOUND", "Kho kh\xF4ng t\u1ED3n t\u1EA1i ho\u1EB7c ngo\xE0i ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          const mat = db.prepare("SELECT * FROM materials WHERE id = ? AND active = 1").get(b.material_id);
          if (!mat) throw new Denied(404, "NOT_FOUND", "V\u1EADt t\u01B0 kh\xF4ng t\u1ED3n t\u1EA1i ho\u1EB7c \u0111\xE3 ng\u1EEBng s\u1EED d\u1EE5ng.");
          const receiver = db.prepare("SELECT * FROM users WHERE id = ? AND active = 1").get(b.receiver_id);
          if (!receiver) throw new Denied(400, "BAD_RECEIVER", "Ng\u01B0\u1EDDi nh\u1EADn kh\xF4ng h\u1EE3p l\u1EC7.");
          if (receiver.id === ctx.user.id) throw new Denied(403, "SOD_SAME_PERSON", "Ng\u01B0\u1EDDi l\u1EADp phi\u1EBFu (ng\u01B0\u1EDDi giao) ph\u1EA3i kh\xE1c ng\u01B0\u1EDDi nh\u1EADn.");
          const period = currentPeriod();
          const p = db.prepare("SELECT locked FROM periods WHERE period = ?").get(period);
          if (p && p.locked) throw new Denied(423, "PERIOD_LOCKED", `K\u1EF3 ${period} \u0111\xE3 kh\xF3a.`);
          if (!p) db.prepare("INSERT INTO periods (period, locked) VALUES (?, 0)").run(period);
          if (b.move_type === "xuat") {
            const bal = balanceOf(wh.id, mat.id);
            if (bal.available < qty) throw new Denied(409, "INSUFFICIENT_STOCK", `Kh\xF4ng \u0111\u1EE7 t\u1ED3n kh\u1EA3 d\u1EE5ng: c\xF2n ${bal.available} ${mat.unit} (\u0111\xE3 tr\u1EEB ${bal.reserved} \u0111ang ch\u1EDD xu\u1EA5t).`);
          }
          const SOURCES = { ton_dau_ky: "Nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3", mua_ngoai: "Nh\u1EADp mua ngo\xE0i", chuyen_noi_bo: "Chuy\u1EC3n t\u1EEB kho kinh doanh n\u1ED9i b\u1ED9", khach_gia_cong: "NVL kh\xE1ch h\xE0ng gia c\xF4ng cung c\u1EA5p", btp_tu_san_xuat: "B\xE1n th\xE0nh ph\u1EA9m t\u1EF1 s\u1EA3n xu\u1EA5t", khac: "Nh\u1EADp kh\xE1c" };
          let source = null, owner = null, orderRef = null, supplierId = null;
          if (b.move_type === "nhap") {
            source = b.source || "khac";
            if (!SOURCES[source]) throw new Denied(400, "BAD_SOURCE", "Ch\u1ECDn lo\u1EA1i nh\u1EADp kho.");
            if (source === "ton_dau_ky") {
              if (db.prepare(`SELECT 1 FROM stock_moves WHERE warehouse_id = ? AND material_id = ? AND source = 'ton_dau_ky' AND status NOT IN ('tu_choi','huy')`).get(wh.id, mat.id))
                throw new Denied(409, "DUPLICATE_OPENING", `${mat.code} \u0111\xE3 c\xF3 phi\u1EBFu nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3 t\u1EA1i kho ${wh.code}. Kh\xF4ng nh\u1EADp tr\xF9ng; ch\xEAnh l\u1EC7ch th\u1EF1c t\u1EBF x\u1EED l\xFD b\u1EB1ng ki\u1EC3m k\xEA / \u0111i\u1EC1u ch\u1EC9nh c\xF3 duy\u1EC7t.`);
              if (db.prepare(`SELECT 1 FROM stock_moves WHERE warehouse_id = ? AND material_id = ? AND status IN ('da_ky_nhan','nhan_thieu','cho_ky_nhan')`).get(wh.id, mat.id))
                throw new Denied(409, "HAS_MOVEMENTS", `${mat.code} t\u1EA1i kho ${wh.code} \u0111\xE3 c\xF3 phi\u1EBFu nh\u1EADp/xu\u1EA5t tr\xEAn h\u1EC7 th\u1ED1ng \u2014 t\u1ED3n \u0111\xE3 \u0111\u01B0\u1EE3c ghi nh\u1EADn, kh\xF4ng nh\u1EADp l\u1EA1i t\u1ED3n \u0111\u1EA7u k\u1EF3.`);
            }
            if (source === "mua_ngoai" && !String(b.ref || "").trim()) throw new Denied(400, "REF_REQUIRED", 'Nh\u1EADp mua ngo\xE0i: ghi s\u1ED1 h\xF3a \u0111\u01A1n / \u0111\u01A1n mua \u1EDF "Ch\u1EE9ng t\u1EEB li\xEAn quan" (khuy\u1EBFn ngh\u1ECB l\u1EADp qua 09 \u2192 \u0110\u01A1n mua h\xE0ng \u2192 H\xE0ng v\u1EC1).');
            if (source === "mua_ngoai") {
              const sup = db.prepare(`SELECT * FROM customers WHERE id = ? AND kind = 'ncc' AND active = 1`).get(Number(b.supplier_id));
              if (!sup) throw new Denied(400, "SUPPLIER_REQUIRED", "Nh\u1EADp mua ngo\xE0i: ch\u1ECDn nh\xE0 cung c\u1EA5p.");
              if (!require_supplier_items().activeLink(db, sup.id, Number(b.material_id))) throw new Denied(409, "NOT_SUPPLIER_ITEM", `M\xE3 h\xE0ng n\xE0y ch\u01B0a li\xEAn k\u1EBFt v\u1EDBi nh\xE0 cung c\u1EA5p ${sup.code}. Th\xEAm \u1EDF 09 \u2192 Nh\xE0 cung c\u1EA5p \u2192 "M\u1EB7t h\xE0ng" ho\u1EB7c ch\u1ECDn \u0111\xFAng size.`);
              supplierId = sup.id;
            }
            if (source === "chuyen_noi_bo") throw new Denied(400, "USE_CONVERSION", 'H\xE0ng chuy\u1EC3n t\u1EEB kho kinh doanh sang s\u1EA3n xu\u1EA5t: l\u1EADp phi\u1EBFu t\u1EA1i 03 \u2192 Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u \u2192 "Chuy\u1EC3n h\xE0ng kinh doanh sang nguy\xEAn v\u1EADt li\u1EC7u" \u0111\u1EC3 k\u1EBF th\u1EEBa ngu\u1ED3n g\u1ED1c v\xE0 gi\xE1 tr\u1ECB.');
            if (source === "khach_gia_cong") {
              owner = Number(b.owner_customer_id) || null;
              const c = owner && db.prepare("SELECT * FROM customers WHERE id = ? AND active = 1").get(owner);
              if (!c) throw new Denied(400, "OWNER_REQUIRED", "NVL kh\xE1ch gia c\xF4ng: ch\u1ECDn kh\xE1ch h\xE0ng l\xE0 ch\u1EE7 s\u1EDF h\u1EEFu v\u1EADt t\u01B0.");
            }
            if (source === "btp_tu_san_xuat") {
              if (mat.category !== "ban_thanh_pham") throw new Denied(400, "NOT_SEMI", 'Lo\u1EA1i "b\xE1n th\xE0nh ph\u1EA9m t\u1EF1 s\u1EA3n xu\u1EA5t" ch\u1EC9 d\xF9ng cho m\xE3 thu\u1ED9c danh m\u1EE5c b\xE1n th\xE0nh ph\u1EA9m.');
              orderRef = Number(b.order_id) || null;
              if (!orderRef || !db.prepare("SELECT 1 FROM production_orders WHERE id = ?").get(orderRef)) throw new Denied(400, "ORDER_REQUIRED", "B\xE1n th\xE0nh ph\u1EA9m t\u1EF1 s\u1EA3n xu\u1EA5t: ch\u1ECDn l\u1EC7nh s\u1EA3n xu\u1EA5t t\u1EA1o ra b\xE1n th\xE0nh ph\u1EA9m.");
            }
          }
          const price = ctx.sensitive && b.unit_price != null && b.unit_price !== "" ? Math.round(Number(b.unit_price)) : mat.unit_price;
          const code = coreNextCode(db, "stock_moves", (b.move_type === "nhap" ? "PN-" : "PX-") + period.replace("-", "").slice(2) + "-");
          const IQ = require_iqc(), lotNo = String(b.lot_no || "").trim().slice(0, 40) || null, paperNo = String(b.paper_no || "").trim() || null;
          if (paperNo) IQ.assertPaper(db, b.move_type === "nhap" ? "PN" : "PX", paperNo);
          const mid = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, note, created_by, receiver_id, created_at, source, owner_customer_id, order_id, supplier_id, lot_no, doc_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, b.move_type, wh.id, mat.id, qty, price ?? null, period, b.ref || null, b.note || null, ctx.user.id, receiver.id, (/* @__PURE__ */ new Date()).toISOString(), source, owner, orderRef, supplierId, lotNo, b.paper_date || null).lastInsertRowid;
          if (b.move_type === "xuat") IQ.allocate(db, mid);
          IQ.recordPaper(db, b.move_type === "nhap" ? "PN" : "PX", paperNo, b.paper_date, "stock_move", mid, code, ctx.user);
          IQ.addAttachments(db, "stock_move", mid, b.attachments, ctx.user);
          audit(db, { user: ctx.user, action: "tao_chung_tu", objectType: "stock_move", objectCode: code, changes: { loai: b.move_type, kho: wh.code, vat_tu: mat.code, so_luong: qty, nguoi_nhan: receiver.username }, ip: req.ip });
          return { ok: true, code };
        }));
        app.post("/api/stock/moves/:id/receive", need("view"), idempotent((req) => {
          const s = db.prepare("SELECT * FROM stock_moves WHERE id = ?").get(req.params.id);
          if (!s || !scopedWarehouseIds(req.ctx).includes(s.warehouse_id) && s.receiver_id !== req.ctx.user.id) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y phi\u1EBFu.");
          if (s.receiver_id !== req.ctx.user.id) throw new Denied(403, "NOT_RECEIVER", "Ch\u1EC9 ng\u01B0\u1EDDi nh\u1EADn \u0111\u01B0\u1EE3c x\xE1c nh\u1EADn. Ng\u01B0\u1EDDi giao kh\xF4ng \u0111\u01B0\u1EE3c x\xE1c nh\u1EADn thay.");
          if (s.status !== "cho_ky_nhan") throw new Denied(409, "INVALID_STATE", "Phi\u1EBFu \u0111\xE3 \u0111\u01B0\u1EE3c x\xE1c nh\u1EADn ho\u1EB7c \u0111\xE3 h\u1EE7y.");
          const p = db.prepare("SELECT locked FROM periods WHERE period = ?").get(s.period);
          if (p && p.locked) throw new Denied(423, "PERIOD_LOCKED", `K\u1EF3 ${s.period} \u0111\xE3 kh\xF3a.`);
          const b = req.body || {}, mode = b.mode || "du", reason = String(b.reason || "").trim(), now = (/* @__PURE__ */ new Date()).toISOString();
          if (mode === "tu_choi") {
            if (!reason) throw new Denied(400, "REASON_REQUIRED", "T\u1EEB ch\u1ED1i ph\u1EA3i c\xF3 l\xFD do.");
            db.prepare(`UPDATE stock_moves SET status = 'tu_choi', reject_reason = ?, signed_at = ? WHERE id = ?`).run(reason, now, s.id);
            audit(db, { user: req.ctx.user, action: "tu_choi_nhan", objectType: "stock_move", objectCode: s.code, reason, ip: req.ip });
            hooks.afterMove(db, s.id, req.ctx.user);
            return { ok: true, status: "tu_choi" };
          }
          let got = s.quantity;
          if (mode === "thieu") {
            got = Number(b.received_qty);
            if (!(got >= 0) || got >= s.quantity) throw new Denied(400, "BAD_QTY", "S\u1ED1 th\u1EF1c nh\u1EADn ph\u1EA3i nh\u1ECF h\u01A1n s\u1ED1 giao v\xE0 kh\xF4ng \xE2m.");
            if (!reason) throw new Denied(400, "REASON_REQUIRED", "Nh\u1EADn thi\u1EBFu ph\u1EA3i ghi l\xFD do.");
          } else if (mode !== "du") throw new Denied(400, "BAD_MODE", "C\xE1ch nh\u1EADn kh\xF4ng h\u1EE3p l\u1EC7.");
          if (s.move_type === "xuat") {
            const bal = balanceOf(s.warehouse_id, s.material_id);
            if (bal.onHand < got) throw new Denied(409, "INSUFFICIENT_STOCK", `T\u1ED3n th\u1EF1c t\u1EBF kh\xF4ng \u0111\u1EE7: c\xF2n ${bal.onHand}.`);
          }
          const short = s.quantity - got;
          db.prepare(`UPDATE stock_moves SET status = ?, received_qty = ?, discrepancy_qty = ?, discrepancy_status = ?, discrepancy_note = ?, signed_at = ? WHERE id = ?`).run(short > 0 ? "nhan_thieu" : "da_ky_nhan", got, short > 0 ? short : null, short > 0 ? "cho_xu_ly" : null, short > 0 ? reason : null, now, s.id);
          audit(db, { user: req.ctx.user, action: short > 0 ? "nhan_thieu" : "ky_nhan", objectType: "stock_move", objectCode: s.code, changes: { giao: s.quantity, thuc_nhan: got, chenh_lech: short }, reason: reason || null, ip: req.ip });
          const wh = db.prepare("SELECT * FROM warehouses WHERE id = ?").get(s.warehouse_id);
          const mat = db.prepare("SELECT * FROM materials WHERE id = ?").get(s.material_id);
          checkMinStock(wh, mat);
          hooks.afterMove(db, s.id, req.ctx.user);
          return { ok: true, status: short > 0 ? "nhan_thieu" : "da_ky_nhan", received_qty: got, discrepancy_qty: short };
        }));
        app.post("/api/stock/moves/:id/resolve", need("stock"), idempotent((req) => {
          const s = db.prepare("SELECT * FROM stock_moves WHERE id = ?").get(req.params.id);
          if (!s || !scopedWarehouseIds(req.ctx).includes(s.warehouse_id)) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y phi\u1EBFu.");
          if (s.discrepancy_status !== "cho_xu_ly") throw new Denied(409, "INVALID_STATE", "Phi\u1EBFu kh\xF4ng c\xF3 ch\xEAnh l\u1EC7ch \u0111ang ch\u1EDD x\u1EED l\xFD.");
          if (s.receiver_id === req.ctx.user.id) throw new Denied(403, "SOD_SELF_RESOLVE", "Ng\u01B0\u1EDDi nh\u1EADn kh\xF4ng t\u1EF1 x\u1EED l\xFD ch\xEAnh l\u1EC7ch c\u1EE7a m\xECnh.");
          const b = req.body || {}, note = String(b.note || "").trim();
          if (!["con_trong_kho", "hao_hut"].includes(b.resolution)) throw new Denied(400, "BAD_RESOLUTION", "Ch\u1ECDn: c\xF2n trong kho ho\u1EB7c hao h\u1EE5t.");
          if (!note) throw new Denied(400, "REASON_REQUIRED", "Ph\u1EA3i ghi bi\xEAn b\u1EA3n/l\xFD do x\u1EED l\xFD.");
          db.prepare("UPDATE stock_moves SET discrepancy_status = ?, discrepancy_note = ? WHERE id = ?").run(b.resolution, (s.discrepancy_note ? s.discrepancy_note + " | " : "") + note, s.id);
          audit(db, { user: req.ctx.user, action: "xu_ly_chenh_lech", objectType: "stock_move", objectCode: s.code, changes: { chenh_lech: s.discrepancy_qty, ket_qua: b.resolution }, reason: note, ip: req.ip });
          hooks.afterMove(db, s.id, req.ctx.user);
          return { ok: true };
        }));
        app.post("/api/stock/moves/:id/sign", need("view"), idempotent((req) => {
          const s = db.prepare("SELECT * FROM stock_moves WHERE id = ?").get(req.params.id);
          if (!s || !scopedWarehouseIds(req.ctx).includes(s.warehouse_id) && s.receiver_id !== req.ctx.user.id) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y phi\u1EBFu.");
          if (s.receiver_id !== req.ctx.user.id) throw new Denied(403, "NOT_RECEIVER", "Ch\u1EC9 ng\u01B0\u1EDDi nh\u1EADn \u0111\u01B0\u1EE3c k\xFD nh\u1EADn. Ng\u01B0\u1EDDi giao kh\xF4ng \u0111\u01B0\u1EE3c x\xE1c nh\u1EADn thay.");
          if (s.status !== "cho_ky_nhan") throw new Denied(409, "INVALID_STATE", "Phi\u1EBFu \u0111\xE3 \u0111\u01B0\u1EE3c k\xFD nh\u1EADn ho\u1EB7c \u0111\xE3 h\u1EE7y.");
          const p = db.prepare("SELECT locked FROM periods WHERE period = ?").get(s.period);
          if (p && p.locked) throw new Denied(423, "PERIOD_LOCKED", `K\u1EF3 ${s.period} \u0111\xE3 kh\xF3a.`);
          if (s.move_type === "xuat") {
            const bal = balanceOf(s.warehouse_id, s.material_id);
            if (bal.onHand < s.quantity) throw new Denied(409, "INSUFFICIENT_STOCK", `T\u1ED3n th\u1EF1c t\u1EBF kh\xF4ng \u0111\u1EE7: c\xF2n ${bal.onHand}.`);
          }
          db.prepare(`UPDATE stock_moves SET status = 'da_ky_nhan', signed_at = ? WHERE id = ?`).run((/* @__PURE__ */ new Date()).toISOString(), s.id);
          audit(db, { user: req.ctx.user, action: "ky_nhan", objectType: "stock_move", objectCode: s.code, changes: { so_luong: s.quantity }, ip: req.ip });
          const wh = db.prepare("SELECT * FROM warehouses WHERE id = ?").get(s.warehouse_id);
          const mat = db.prepare("SELECT * FROM materials WHERE id = ?").get(s.material_id);
          checkMinStock(wh, mat);
          hooks.afterMove(db, s.id, req.ctx.user);
          return { ok: true };
        }));
        app.post("/api/stock/moves/:id/cancel", need("create"), idempotent((req) => {
          const s = db.prepare("SELECT * FROM stock_moves WHERE id = ?").get(req.params.id);
          if (!s || !scopedWarehouseIds(req.ctx).includes(s.warehouse_id)) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y phi\u1EBFu.");
          if (s.created_by !== req.ctx.user.id) throw new Denied(403, "NOT_CREATOR", "Ch\u1EC9 ng\u01B0\u1EDDi l\u1EADp phi\u1EBFu \u0111\u01B0\u1EE3c h\u1EE7y phi\u1EBFu ch\u01B0a k\xFD nh\u1EADn.");
          if (s.status !== "cho_ky_nhan") throw new Denied(409, "INVALID_STATE", "Ch\u1EC9 h\u1EE7y \u0111\u01B0\u1EE3c phi\u1EBFu \u0111ang ch\u1EDD k\xFD nh\u1EADn.");
          const reason = String((req.body || {}).reason || "").trim();
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Ph\u1EA3i nh\u1EADp l\xFD do h\u1EE7y.");
          db.prepare(`UPDATE stock_moves SET status = 'da_huy' WHERE id = ?`).run(s.id);
          audit(db, { user: req.ctx.user, action: "huy_chung_tu", objectType: "stock_move", objectCode: s.code, reason, ip: req.ip });
          return { ok: true };
        }));
      };
    }
  });

  // src/routes/products.js
  var require_products = __commonJS({
    "src/routes/products.js"(exports, module) {
      "use strict";
      var { can, stripSensitive } = require_permissions();
      var { audit } = require_audit();
      var { Denied } = require_approval();
      var GROUPS = { theo: "Th\u1EBBo", truc: "Tr\u1EE5c", phao: "Phao" };
      module.exports = function productRoutes(app, db, { need, idempotent }) {
        app.get("/api/products/skus", need("view"), (req, res) => {
          const skus = db.prepare(`SELECT k.*, b.name AS brand_name,
        (SELECT version FROM boms WHERE sku_id = k.id AND status = 'da_duyet' ORDER BY version DESC LIMIT 1) AS bom_version
      FROM skus k LEFT JOIN brands b ON b.id = k.brand_id ORDER BY k.code`).all();
          res.json({ groups: GROUPS, skus });
        });
        app.post("/api/products/skus", need("manage_catalog"), (req, res) => {
          const b = req.body || {}, code = String(b.code || "").trim().toUpperCase(), name = String(b.name || "").trim();
          if (!/^[A-Z0-9._#-]{1,40}$/.test(code) || !name) return res.status(400).json({ error: "M\xE3 SKU (ch\u1EEF, s\u1ED1, . _ # -) v\xE0 t\xEAn l\xE0 b\u1EAFt bu\u1ED9c." });
          if (!GROUPS[b.product_group]) return res.status(400).json({ error: "Ch\u1ECDn nh\xF3m s\u1EA3n ph\u1EA9m: th\u1EBBo, tr\u1EE5c ho\u1EB7c phao." });
          if (!String(b.unit || "").trim()) return res.status(400).json({ error: "Thi\u1EBFu \u0111\u01A1n v\u1ECB t\xEDnh." });
          if (b.brand_id && !db.prepare(`SELECT 1 FROM brands WHERE id = ? AND active = 1 AND approval_status != 'tu_choi'`).get(Number(b.brand_id))) return res.status(400).json({ error: "Th\u01B0\u01A1ng hi\u1EC7u kh\xF4ng h\u1EE3p l\u1EC7 ho\u1EB7c \u0111\xE3 ng\u1EEBng d\xF9ng.", code: "BAD_BRAND" });
          try {
            const r = db.prepare("INSERT INTO skus (code, name, product_group, unit, brand_id, spec) VALUES (?, ?, ?, ?, ?, ?)").run(code, name, b.product_group, String(b.unit).trim(), Number(b.brand_id) || null, b.spec || null);
            audit(db, { user: req.ctx.user, action: "tao_danh_muc", objectType: "skus", objectCode: code, changes: { name, nhom: b.product_group }, ip: req.ip });
            res.status(201).json({ ok: true, id: r.lastInsertRowid });
          } catch (e) {
            if (/UNIQUE/.test(e.message)) return res.status(409).json({ error: "M\xE3 SKU \u0111\xE3 t\u1ED3n t\u1EA1i.", code: "DUPLICATE_CODE" });
            throw e;
          }
        });
        app.patch("/api/products/skus/:id", need("manage_catalog"), (req, res) => {
          const k = db.prepare("SELECT * FROM skus WHERE id = ?").get(req.params.id);
          if (!k) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y SKU." });
          const b = req.body || {}, v = {};
          if ("safety_stock" in b) {
            const x = Number(b.safety_stock);
            if (!(x >= 0)) return res.status(400).json({ error: "T\u1ED3n kho an to\xE0n ph\u1EA3i l\xE0 s\u1ED1 kh\xF4ng \xE2m." });
            v.safety_stock = x;
          }
          if ("no_restock" in b) v.no_restock = b.no_restock ? 1 : 0;
          if ("brand_id" in b && (Number(b.brand_id) || null) !== (k.brand_id || null)) {
            const used = ["plan_lines", "production_orders", "fg_receipts", "delivery_lines"].some((t) => {
              try {
                return !!db.prepare(`SELECT 1 FROM ${t} WHERE sku_id = ? LIMIT 1`).get(k.id);
              } catch {
                return false;
              }
            });
            if (used) return res.status(409).json({ error: `SKU ${k.code} \u0111\xE3 c\xF3 giao d\u1ECBch: kh\xF4ng \u0111\u1ED5i th\u01B0\u01A1ng hi\u1EC7u. T\u1EA1o SKU m\u1EDBi cho th\u01B0\u01A1ng hi\u1EC7u kh\xE1c.`, code: "SKU_HAS_TRANSACTIONS" });
            if (b.brand_id && !db.prepare(`SELECT 1 FROM brands WHERE id = ? AND active = 1 AND approval_status != 'tu_choi'`).get(Number(b.brand_id))) return res.status(400).json({ error: "Th\u01B0\u01A1ng hi\u1EC7u kh\xF4ng h\u1EE3p l\u1EC7.", code: "BAD_BRAND" });
            v.brand_id = Number(b.brand_id) || null;
          }
          const cols = Object.keys(v);
          if (!cols.length) return res.json({ ok: true });
          db.prepare(`UPDATE skus SET ${cols.map((c) => c + " = ?").join(", ")} WHERE id = ?`).run(...cols.map((c) => v[c]), k.id);
          audit(db, { user: req.ctx.user, action: "sua_thong_so_sku", objectType: "skus", objectCode: k.code, changes: Object.fromEntries(cols.map((c) => [c, [k[c], v[c]]])), ip: req.ip });
          res.json({ ok: true });
        });
        app.get("/api/products/skus/:id/boms", need("view"), (req, res) => {
          const boms = db.prepare(`SELECT b.*, u.full_name AS created_by_name, a.full_name AS approved_by_name FROM boms b JOIN users u ON u.id = b.created_by LEFT JOIN users a ON a.id = b.approved_by WHERE b.sku_id = ? ORDER BY b.version DESC`).all(req.params.id);
          const items = boms.length ? db.prepare(`SELECT i.*, m.code AS material_code, m.name AS material_name, m.unit, m.unit_price, m.category, m.consume_method, (SELECT name FROM stages WHERE id = i.stage_id) AS stage_name FROM bom_items i JOIN materials m ON m.id = i.material_id WHERE i.bom_id IN (${boms.map((b) => b.id).join(",")})`).all() : [];
          res.json(boms.map((b) => ({
            ...b,
            items: items.filter((i) => i.bom_id === b.id).map((i) => stripSensitive(req.ctx, i)),
            can_approve: b.status === "nhap" && (can(req.ctx, "approve") || can(req.ctx, "check")) && b.created_by !== req.ctx.user.id
          })));
        });
        app.post("/api/products/boms", need("create"), idempotent((req) => {
          const b = req.body || {}, sku = db.prepare("SELECT * FROM skus WHERE id = ?").get(b.sku_id);
          if (!sku) throw new Denied(400, "BAD_SKU", "SKU kh\xF4ng h\u1EE3p l\u1EC7.");
          const items = Array.isArray(b.items) ? b.items.map((i) => ({ material_id: Number(i.material_id), qty: Number(i.qty_per_unit), loss: Number(i.loss_rate || 0), basis: i.basis === "hop" ? "hop" : "bo", stage_id: Number(i.stage_id) || null })) : [];
          if (!items.length || items.some((i) => !(i.qty > 0) || !(i.loss >= 0) || i.loss > 0.5)) throw new Denied(400, "BAD_ITEMS", "M\u1ED7i d\xF2ng BOM c\u1EA7n l\u01B0\u1EE3ng d\xF9ng > 0 v\xE0 hao h\u1EE5t 0\u201350%.");
          if (new Set(items.map((i) => i.material_id)).size !== items.length) throw new Denied(400, "DUP_MATERIAL", "M\u1ED9t v\u1EADt t\u01B0 ch\u1EC9 xu\u1EA5t hi\u1EC7n m\u1ED9t d\xF2ng (kh\xF4ng t\xEDnh hao h\u1EE5t hai l\u1EA7n).");
          for (const i of items) if (!db.prepare("SELECT 1 FROM materials WHERE id = ? AND active = 1").get(i.material_id)) throw new Denied(400, "BAD_MATERIAL", "V\u1EADt t\u01B0 kh\xF4ng h\u1EE3p l\u1EC7.");
          const version = db.prepare("SELECT COALESCE(MAX(version), 0) + 1 v FROM boms WHERE sku_id = ?").get(sku.id).v;
          const id = db.prepare("INSERT INTO boms (sku_id, version, note, created_by, effective_from, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(sku.id, version, b.note || null, req.ctx.user.id, b.effective_from || null, (/* @__PURE__ */ new Date()).toISOString()).lastInsertRowid;
          for (const i of items) db.prepare("INSERT INTO bom_items (bom_id, material_id, qty_per_unit, loss_rate, basis, stage_id) VALUES (?, ?, ?, ?, ?, ?)").run(id, i.material_id, i.qty, i.loss, i.basis, i.stage_id);
          audit(db, { user: req.ctx.user, action: "tao_chung_tu", objectType: "bom", objectCode: `${sku.code} v${version}`, changes: { so_dong: items.length }, ip: req.ip });
          return { ok: true, id, version };
        }));
        app.post("/api/products/boms/:id/approve", need("view"), idempotent((req) => {
          const b = db.prepare("SELECT b.*, k.code FROM boms b JOIN skus k ON k.id = b.sku_id WHERE b.id = ?").get(req.params.id);
          if (!b) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y BOM.");
          if (!can(req.ctx, "approve") && !can(req.ctx, "check")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n duy\u1EC7t BOM.");
          if (b.status !== "nhap") throw new Denied(409, "INVALID_STATE", "BOM \u0111\xE3 \u0111\u01B0\u1EE3c duy\u1EC7t ho\u1EB7c ng\u1EEBng.");
          if (b.created_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVAL", "Ng\u01B0\u1EDDi l\u1EADp BOM kh\xF4ng t\u1EF1 duy\u1EC7t.");
          db.prepare(`UPDATE boms SET status = 'da_duyet', approved_by = ?, approved_at = ? WHERE id = ?`).run(req.ctx.user.id, (/* @__PURE__ */ new Date()).toISOString(), b.id);
          audit(db, { user: req.ctx.user, action: "duyet_bom", objectType: "bom", objectCode: `${b.code} v${b.version}`, ip: req.ip });
          return { ok: true };
        }));
      };
    }
  });

  // src/routes/production.js
  var require_production = __commonJS({
    "src/routes/production.js"(exports, module) {
      "use strict";
      var { can, ROLE_DEFS } = require_permissions();
      var { audit } = require_audit();
      var { Denied } = require_approval();
      var { balanceOf, nextCode: coreNextCode } = require_stock_core();
      var C = require_production_core();
      var W = require_wip_core();
      var { stripSensitive } = require_permissions();
      var yymm = () => C.today().slice(2, 7).replace("-", "");
      var nextCode = (db, table, prefix) => coreNextCode(db, table, `${prefix}-${yymm()}-`);
      var num = (v) => v === "" || v == null ? null : Number(v);
      var isDate = (s) => !s || /^\d{4}-\d{2}-\d{2}$/.test(s);
      module.exports = function productionRoutes(app, db, { need, idempotent }) {
        function scope(ctx, a = "o") {
          const w = [], p = [];
          if (ctx.workshopId) {
            w.push(`${a}.workshop_id = ?`);
            p.push(ctx.workshopId);
          }
          if (ctx.teamId) {
            w.push(`${a}.team_id IN (?, COALESCE((SELECT parent_id FROM teams WHERE id = ?), -1))`);
            p.push(ctx.teamId, ctx.teamId);
          }
          if (ctx.ownOnly) {
            const u = ctx.user.id;
            w.push(`(${a}.manager_id = ? OR ${a}.id IN (SELECT order_id FROM tasks WHERE assignee_id = ?) OR ${a}.id IN (SELECT order_id FROM production_reports WHERE reported_by = ?) OR ${a}.id IN (SELECT order_id FROM schedules WHERE worker_id = ?)
        OR ${a}.id IN (SELECT order_id FROM wip_lots WHERE holder_id = ?) OR ${a}.id IN (SELECT l.order_id FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id WHERE t.receiver_id = ?))`);
            p.push(u, u, u, u, u, u);
          }
          return { sql: w.length ? w.join(" AND ") : "1=1", params: p };
        }
        const ORDER_SELECT = `SELECT o.*, k.code AS sku_code, k.name AS sku_name, k.unit, k.product_group, (SELECT sets_per_pack FROM pack_specs WHERE id = o.pack_spec_id) AS pack_size, (SELECT name FROM pack_specs WHERE id = o.pack_spec_id) AS pack_name, w.code AS workshop_code, w.name AS workshop_name, b.name AS brand_name,
      cu.name AS customer_name, m.full_name AS manager_name, bm.version AS bom_version, tm.code AS team_code, tm.name AS team_name,
      opp.id AS plan_id, opp.code AS plan_code, opp.period AS plan_period, opo.code AS parent_code
    FROM production_orders o JOIN skus k ON k.id = o.sku_id JOIN workshops w ON w.id = o.workshop_id LEFT JOIN brands b ON b.id = o.brand_id LEFT JOIN teams tm ON tm.id = o.team_id
    LEFT JOIN customers cu ON cu.id = o.customer_id LEFT JOIN users m ON m.id = o.manager_id LEFT JOIN boms bm ON bm.id = o.bom_id
    LEFT JOIN plan_lines opl ON opl.id = o.plan_line_id LEFT JOIN production_plans opp ON opp.id = opl.plan_id
    LEFT JOIN production_orders opo ON opo.id = o.parent_order_id`;
        function loadOrder(ctx, id) {
          const s = scope(ctx);
          const o = db.prepare(`${ORDER_SELECT} WHERE o.id = ? AND ${s.sql}`).get(id, ...s.params);
          if (!o) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y l\u1EC7nh s\u1EA3n xu\u1EA5t trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          return o;
        }
        function myTeams(userId) {
          const d = C.today();
          const ids = db.prepare(`SELECT id FROM teams WHERE leader_id = ? AND active = 1 UNION SELECT team_id FROM team_members WHERE user_id = ?
      AND (valid_from IS NULL OR valid_from <= ?) AND (valid_to IS NULL OR valid_to >= ?)`).all(userId, userId, d, d).map((r) => r.id);
          const parents = ids.length ? db.prepare(`SELECT DISTINCT parent_id FROM teams WHERE parent_id IS NOT NULL AND id IN (${ids.join(",")})`).all().map((r) => r.parent_id) : [];
          return [.../* @__PURE__ */ new Set([...ids, ...parents])];
        }
        const groupOf = (t) => t && t.parent_id ? db.prepare("SELECT * FROM teams WHERE id = ?").get(t.parent_id) : t;
        const activeSites = () => db.prepare("SELECT id, code, name FROM workshops WHERE active = 1 ORDER BY code").all();
        function resolveGroup(ctx, teamId, sku, workshopId) {
          let t = teamId ? checkTeam(ctx, teamId, workshopId) : ctx.teamId ? checkTeam(ctx, ctx.teamId, workshopId) : null;
          if (!t) {
            const cands = db.prepare(`SELECT * FROM teams WHERE active = 1 AND parent_id IS NULL AND product_group = ? ${workshopId ? "AND workshop_id = " + Number(workshopId) : ""}`).all(sku.product_group);
            if (cands.length === 1) t = cands[0];
            else if (cands.length > 1) throw new Denied(400, "GROUP_REQUIRED", "Ch\u1ECDn nh\xF3m s\u1EA3n xu\u1EA5t cho SKU n\xE0y.");
            else return null;
          }
          const g = groupOf(t);
          if (g.product_group && g.product_group !== sku.product_group) throw new Denied(400, "SKU_GROUP_MISMATCH", `SKU ${sku.code} kh\xF4ng thu\u1ED9c quy tr\xECnh c\u1EE7a ${g.name}.`);
          if (!db.prepare("SELECT 1 FROM stages WHERE product_group = ?").get(sku.product_group)) throw new Denied(400, "NO_PROCESS", `SKU ${sku.code} ch\u01B0a c\xF3 quy tr\xECnh k\u1EF9 thu\u1EADt (c\xF4ng \u0111o\u1EA1n) \u0111\u01B0\u1EE3c khai b\xE1o.`);
          return t;
        }
        function checkTeam(ctx, teamId, workshopId) {
          if (!teamId) return null;
          const t = db.prepare("SELECT * FROM teams WHERE id = ? AND active = 1").get(teamId);
          if (!t) throw new Denied(400, "BAD_TEAM", "T\u1ED5 s\u1EA3n xu\u1EA5t kh\xF4ng t\u1ED3n t\u1EA1i ho\u1EB7c \u0111\xE3 ng\u1EEBng.");
          if (workshopId && t.workshop_id !== Number(workshopId)) throw new Denied(400, "TEAM_NOT_IN_WORKSHOP", `T\u1ED5 ${t.code} kh\xF4ng thu\u1ED9c x\u01B0\u1EDFng \u0111\xE3 ch\u1ECDn.`);
          if (ctx.teamId && t.id !== ctx.teamId && t.parent_id !== ctx.teamId) throw new Denied(403, "OUT_OF_SCOPE", "Nh\xF3m/t\u1ED5 ngo\xE0i ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          if (ctx.workshopId && t.workshop_id !== ctx.workshopId) throw new Denied(403, "OUT_OF_SCOPE", "T\u1ED5 ngo\xE0i ph\u1EA1m vi x\u01B0\u1EDFng \u0111\u01B0\u1EE3c c\u1EA5p.");
          return t;
        }
        function teamInOrder(ctx, teamId, o) {
          if (!teamId) return null;
          const t = checkTeam(ctx.teamId ? { ...ctx, teamId: null } : ctx, teamId, o.workshop_id);
          if (o.team_id && t.id !== o.team_id && t.parent_id !== o.team_id) throw new Denied(400, "TEAM_NOT_IN_GROUP", `${t.name} kh\xF4ng thu\u1ED9c nh\xF3m s\u1EA3n xu\u1EA5t c\u1EE7a l\u1EC7nh ${o.code}.`);
          return t;
        }
        const decorate = (o, m) => {
          const d = C.derive(o, m);
          return { ...o, ...d, status_label: C.STATUS[o.status], tab: C.tabOf(o.status), priority_label: C.PRIORITY[o.priority] || "", purpose_label: PURPOSES[o.purpose] || "", purpose_short: PURPOSE_SHORT[o.purpose] || "" };
        };
        app.get("/api/production/meta", need("view"), (req, res) => {
          res.json({
            statuses: C.STATUS,
            tabs: Object.fromEntries(Object.entries(C.TABS).map(([k, v]) => [k, v.label])),
            priorities: C.PRIORITY,
            stages: db.prepare("SELECT * FROM stages ORDER BY product_group, seq").all(),
            skus: db.prepare(`SELECT k.id, k.code, k.name, k.unit, k.product_group, k.brand_id, k.kind,
          (SELECT id FROM boms WHERE sku_id = k.id AND status = 'da_duyet' ORDER BY version DESC LIMIT 1) AS bom_id FROM skus k WHERE k.active = 1 ORDER BY k.code`).all(),
            brands: (() => {
              const d = C.today(), rights = db.prepare(`SELECT brand_id, customer_id FROM brand_partners WHERE active = 1 AND (valid_from IS NULL OR valid_from <= ?) AND (valid_to IS NULL OR valid_to >= ?)`).all(d, d);
              return db.prepare(`SELECT id, uid, code, name, short_name, kind, approval_status, owner_customer_id FROM brands WHERE active = 1 AND approval_status != 'tu_choi' ORDER BY name`).all().map((x) => ({ ...x, customers: [...new Set([x.owner_customer_id, ...rights.filter((r) => r.brand_id === x.id).map((r) => r.customer_id)].filter(Boolean))] }));
            })(),
            brand_perms: { propose: can(req.ctx, "submit") || can(req.ctx, "sell") || can(req.ctx, "purchase") || can(req.ctx, "manage_catalog") },
            customers: db.prepare("SELECT id, code, name FROM customers WHERE active = 1 AND is_oem = 1 ORDER BY name").all(),
            managers: db.prepare(`SELECT DISTINCT u.id, u.full_name FROM users u JOIN user_roles r ON r.user_id = u.id WHERE u.active = 1 AND r.role IN ('quan_ly_xuong','truong_phong','giam_doc') ORDER BY u.full_name`).all(),
            workshops: db.prepare(`SELECT id, code, name FROM workshops WHERE active = 1 ${req.ctx.workshopId ? "AND id = " + Number(req.ctx.workshopId) : ""} ORDER BY code`).all(),
            singleSite: activeSites().length <= 1,
            // một địa điểm: ẩn trường Xưởng trên giao diện (V2.4 mục 3)
            teams: db.prepare(`SELECT t.id, t.code, t.name, t.workshop_id, w.code AS workshop_code, t.leader_id, u.full_name AS leader_name, t.parent_id, COALESCE(t.product_group, p.product_group) AS product_group
        FROM teams t JOIN workshops w ON w.id = t.workshop_id LEFT JOIN teams p ON p.id = t.parent_id LEFT JOIN users u ON u.id = t.leader_id WHERE t.active = 1
        ${req.ctx.workshopId ? "AND t.workshop_id = " + Number(req.ctx.workshopId) : ""} ${req.ctx.teamId ? `AND (t.id = ${Number(req.ctx.teamId)} OR t.parent_id = ${Number(req.ctx.teamId)})` : ""} ORDER BY COALESCE(p.code, t.code), t.parent_id IS NOT NULL, t.code`).all(),
            machines: db.prepare("SELECT id, code, name, team_id FROM machines WHERE active = 1 ORDER BY code").all(),
            norms: db.prepare("SELECT team_id, stage_id, qty_per_shift FROM stage_norms").all(),
            purposes: PURPOSES,
            partners: db.prepare(`SELECT id, code, name, is_oem FROM customers WHERE active = 1 AND kind = 'khach_hang' ORDER BY name`).all(),
            warehouses: db.prepare("SELECT id, code, name, workshop_id FROM warehouses WHERE active = 1 ORDER BY code").all(),
            wipQc: W.QC_LABEL,
            myTeams: myTeams(req.ctx.user.id)
          });
        });
        function listOrders(ctx, q) {
          const s = scope(ctx), w = [s.sql], p = [...s.params];
          const text = String(q.q || "").trim();
          if (text) {
            w.push("(o.code LIKE ? OR k.code LIKE ? OR k.name LIKE ?)");
            p.push(`%${text}%`, `%${text}%`, `%${text}%`);
          }
          if (q.workshop) {
            if (/^\d+$/.test(q.workshop)) {
              w.push("o.workshop_id = ?");
              p.push(Number(q.workshop));
            } else {
              w.push("w.code = ?");
              p.push(q.workshop);
            }
          }
          if (q.team) {
            w.push("o.team_id = ?");
            p.push(Number(q.team));
          }
          if (q.sku) {
            w.push("o.sku_id = ?");
            p.push(Number(q.sku));
          }
          if (q.customer) {
            w.push("o.customer_id = ?");
            p.push(Number(q.customer));
          }
          if (q.brand) {
            w.push("o.brand_id = ?");
            p.push(Number(q.brand));
          }
          if (q.priority) {
            w.push("o.priority = ?");
            p.push(Number(q.priority));
          }
          if (q.manager) {
            w.push("o.manager_id = ?");
            p.push(Number(q.manager));
          }
          if (q.type) {
            w.push("o.order_type = ?");
            p.push(q.type);
          }
          if (q.status) {
            w.push("o.status = ?");
            p.push(q.status);
          }
          if (q.contract) {
            w.push("o.contract_code LIKE ?");
            p.push(`%${String(q.contract).trim()}%`);
          }
          if (q.purpose) {
            w.push("o.purpose = ?");
            p.push(q.purpose);
          }
          if (q.plan === "ngoai") w.push("o.plan_line_id IS NULL");
          else if (/^\d+$/.test(q.plan || "")) {
            w.push("o.plan_line_id IN (SELECT id FROM plan_lines WHERE plan_id = ?)");
            p.push(Number(q.plan));
          }
          if (q.due === "qua_han") {
            w.push(`o.due_date < ? AND o.status NOT IN ('hoan_thanh','da_dong','huy')`);
            p.push(C.today());
          }
          if (q.due === "7_ngay") {
            w.push("o.due_date BETWEEN ? AND ?");
            p.push(C.today(), new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10));
          }
          const rows = db.prepare(`${ORDER_SELECT} WHERE ${w.join(" AND ")}`).all(...p);
          const mm = C.metricsMap(db, rows.map((r) => r.id));
          return rows.map((o) => decorate(o, mm[o.id]));
        }
        const SORTS = {
          due: (a, b) => (a.due_date || "9999").localeCompare(b.due_date || "9999") || a.code.localeCompare(b.code),
          code: (a, b) => a.code.localeCompare(b.code),
          progress: (a, b) => (a.progress ?? -1) - (b.progress ?? -1) || a.code.localeCompare(b.code),
          default: (a, b) => (a.risk === "qua_han" ? 0 : a.risk === "nguy_co" ? 1 : 2) - (b.risk === "qua_han" ? 0 : b.risk === "nguy_co" ? 1 : 2) || a.priority - b.priority || (a.due_date || "9999").localeCompare(b.due_date || "9999") || a.code.localeCompare(b.code)
        };
        app.get("/api/production/orders", need("view"), (req, res) => {
          const base = listOrders(req.ctx, req.query);
          const tab = req.query.tab || "";
          const rows = base.filter((o) => !tab || o.tab === tab).sort(SORTS[req.query.sort] || SORTS.default);
          const pageSize = [10, 20, 50, 100].includes(Number(req.query.pageSize)) ? Number(req.query.pageSize) : 20;
          const pages = Math.max(1, Math.ceil(rows.length / pageSize));
          const page = Math.min(Math.max(Number(req.query.page) || 1, 1), pages);
          const tabs = Object.fromEntries(Object.keys(C.TABS).map((k) => [k, base.filter((o) => o.tab === k).length]));
          res.json({
            kpi: { total: base.length, ...tabs, qua_han: base.filter((o) => o.risk === "qua_han").length, nguy_co: base.filter((o) => o.risk === "nguy_co").length },
            tabs,
            tabLabels: Object.fromEntries(Object.entries(C.TABS).map(([k, v]) => [k, v.label])),
            total: rows.length,
            page,
            pages,
            pageSize,
            items: rows.slice((page - 1) * pageSize, page * pageSize)
          });
        });
        app.get("/api/production/orders/export.csv", need("export"), (req, res) => {
          const rows = listOrders(req.ctx, req.query).filter((o) => !req.query.tab || o.tab === req.query.tab).sort(SORTS.default);
          const cols = [
            ["code", "M\xE3 l\u1EC7nh"],
            ["plan_code", "M\xE3 KHSX (tr\u1ED1ng = ngo\xE0i k\u1EBF ho\u1EA1ch)"],
            ["purpose_label", "M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t"],
            ["contract_code", "S\u1ED1 h\u1EE3p \u0111\u1ED3ng / M\xE3 \u0111\u01A1n h\xE0ng"],
            ["customer_name", "Kh\xE1ch h\xE0ng / \u0110\u1ED1i t\xE1c"],
            ["origin_reason", "L\xFD do ngo\xE0i k\u1EBF ho\u1EA1ch"],
            ["sku_code", "SKU"],
            ["sku_name", "S\u1EA3n ph\u1EA9m"],
            ["workshop_code", "X\u01B0\u1EDFng"],
            ["team_name", "T\u1ED5"],
            ["unit", "\u0110VT"],
            ["plan_qty", "K\u1EBF ho\u1EA1ch"],
            ["qc_pass", "\u0110\u1EA1t QC"],
            ["imported", "\u0110\xE3 nh\u1EADp kho"],
            ["missing_qc", "C\xF2n thi\u1EBFu \u0111\u1EA1t QC"],
            ["waiting_import", "C\xF2n ch\u1EDD nh\u1EADp kho"],
            ["progress", "Ti\u1EBFn \u0111\u1ED9 %"],
            ["due_date", "H\u1EA1n ho\xE0n th\xE0nh"],
            ["manager_name", "Ph\u1EE5 tr\xE1ch"],
            ["status_label", "Tr\u1EA1ng th\xE1i"]
          ];
          const esc = (v) => v == null ? "" : `"${String(v).replace(/"/g, '""')}"`;
          audit(db, { user: req.ctx.user, action: "xuat_bao_cao", objectType: "production_orders", objectCode: `${rows.length} d\xF2ng`, changes: { filter: req.query }, ip: req.ip });
          res.type("text/csv").attachment("lenh-san-xuat.csv").send("\uFEFF" + cols.map((c) => c[1]).join(",") + "\n" + rows.map((r) => cols.map((c) => esc(r[c[0]])).join(",")).join("\n"));
        });
        app.get("/api/production/orders/:id", need("view"), (req, res) => {
          let o;
          try {
            o = loadOrder(req.ctx, req.params.id);
          } catch (e) {
            return res.status(e.status).json({ error: e.message });
          }
          const d = decorate(o, C.metricsMap(db, [o.id])[o.id]);
          const issued = C.materialIssued(db, o.id);
          const materials = C.materialNeeds(db, o).map((n) => ({ ...n, received: (issued[n.material_id] || {}).received || 0, pending: (issued[n.material_id] || {}).pending || 0, open_diff: (issued[n.material_id] || {}).open_diff || 0 }));
          res.json({
            order: d,
            materials,
            requests: db.prepare(`SELECT q.*, u.full_name AS created_by_name FROM material_requests q JOIN users u ON u.id = q.created_by WHERE q.order_id = ? ORDER BY q.id DESC`).all(o.id),
            reports: db.prepare(`SELECT r.*, s.name AS stage_name, s.is_final, u.full_name AS reported_by_name FROM production_reports r LEFT JOIN stages s ON s.id = r.stage_id JOIN users u ON u.id = r.reported_by WHERE r.order_id = ? ORDER BY r.id DESC`).all(o.id),
            receipts: db.prepare(`SELECT f.*, u.full_name AS requested_by_name FROM fg_receipts f JOIN users u ON u.id = f.requested_by WHERE f.order_id = ? ORDER BY f.id DESC`).all(o.id),
            tasks: db.prepare(`SELECT t.*, s.name AS stage_name, u.full_name AS assignee_name FROM tasks t LEFT JOIN stages s ON s.id = t.stage_id JOIN users u ON u.id = t.assignee_id WHERE t.order_id = ? ORDER BY t.id DESC`).all(o.id),
            schedules: db.prepare(`SELECT sc.*, u.full_name AS worker_name FROM schedules sc LEFT JOIN users u ON u.id = sc.worker_id WHERE sc.order_id = ? ORDER BY sc.work_date, sc.shift`).all(o.id),
            settlement: db.prepare("SELECT * FROM order_settlements WHERE order_id = ? ORDER BY id DESC LIMIT 1").get(o.id) || null,
            wip: db.prepare(`SELECT l.*, s.name AS stage_name, t.name AS team_name, u.full_name AS holder_name FROM wip_lots l JOIN stages s ON s.id = l.stage_id LEFT JOIN teams t ON t.id = l.team_id
        LEFT JOIN users u ON u.id = l.holder_id WHERE l.order_id = ? AND l.status = 'ton' ORDER BY s.seq, l.id`).all(o.id).map((l) => stripSensitive(req.ctx, l)),
            history: db.prepare(`SELECT at, username, action, changes, reason FROM audit_log WHERE object_type = 'production_order' AND object_code = ? ORDER BY id DESC LIMIT 50`).all(o.code),
            actions: allowedActions(req.ctx, o, d),
            adjustments: db.prepare(`SELECT a.*, u.full_name AS created_by_name, x.full_name AS decided_by_name FROM qty_adjustments a JOIN users u ON u.id = a.created_by LEFT JOIN users x ON x.id = a.decided_by
        WHERE a.target_type = 'order' AND a.target_id = ? ORDER BY a.id DESC`).all(o.id).map((a) => ({
              ...a,
              kind_label: ADJ_KIND[a.kind],
              checks: JSON.parse(a.checks_json),
              result: a.result_json ? JSON.parse(a.result_json) : null,
              can_decide: a.status === "cho_duyet" && can(req.ctx, "approve") && a.created_by !== req.ctx.user.id
            })),
            children: db.prepare("SELECT id, code, plan_qty, status FROM production_orders WHERE parent_order_id = ?").all(o.id).map((x) => ({ ...x, status_label: C.STATUS[x.status] })),
            parent: o.parent_order_id ? db.prepare("SELECT id, code FROM production_orders WHERE id = ?").get(o.parent_order_id) : null
          });
        });
        function createOrder(ctx, b, ip) {
          const sku = db.prepare("SELECT * FROM skus WHERE id = ? AND active = 1").get(b.sku_id);
          if (!sku) throw new Denied(400, "BAD_SKU", "SKU kh\xF4ng t\u1ED3n t\u1EA1i ho\u1EB7c \u0111\xE3 ng\u1EEBng.");
          const preTeam = Number(b.team_id) ? db.prepare("SELECT * FROM teams WHERE id = ?").get(Number(b.team_id)) : null;
          const sites = activeSites();
          const ws = Number(b.workshop_id) || preTeam && preTeam.workshop_id || ctx.workshopId || (sites.length === 1 ? sites[0].id : null);
          if (!ws || ctx.workshopId && ws !== ctx.workshopId) throw new Denied(403, "OUT_OF_SCOPE", "X\u01B0\u1EDFng ngo\xE0i ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          const plan = Number(b.plan_qty);
          if (!(plan > 0)) throw new Denied(400, "BAD_QTY", "S\u1ED1 l\u01B0\u1EE3ng k\u1EBF ho\u1EA1ch ph\u1EA3i l\u1EDBn h\u01A1n 0.");
          if (!isDate(b.start_date) || !isDate(b.due_date) || b.start_date && b.due_date && b.due_date < b.start_date) throw new Denied(400, "BAD_DATE", "Ng\xE0y b\u1EAFt \u0111\u1EA7u/h\u1EA1n kh\xF4ng h\u1EE3p l\u1EC7.");
          const bom = effectiveBom(sku.id);
          if (!bom) throw new Denied(400, "NO_BOM", "SKU ch\u01B0a c\xF3 BOM \u0111\u01B0\u1EE3c duy\u1EC7t. Ch\u1EC9 d\xF9ng quy chu\u1EA9n \u0111\xE3 duy\u1EC7t.");
          const purpose = PURPOSES[b.purpose] ? b.purpose : b.order_type === "oem" ? "oem" : "kinh_doanh";
          const pu = b._purpose_checked ? { contract_code: b.contract_code || null, customer_id: Number(b.customer_id) || null, purpose_note: b.purpose_note || null } : purposeRules(purpose, b);
          if (purpose === "oem") {
            b.order_type = "oem";
            b.customer_id = pu.customer_id;
          } else if (b.order_type === "oem" && purpose !== "oem") b.order_type = "noi_bo";
          if (pu.contract_code) b.contract_code = pu.contract_code;
          const type = b.order_type === "oem" ? "oem" : "noi_bo";
          const brandId = resolveBrand(sku, b.brand_id, "", { purpose, customer_id: pu.customer_id });
          if (type === "oem" && !b.customer_id) throw new Denied(400, "NO_CUSTOMER", "L\u1EC7nh OEM ph\u1EA3i g\u1EAFn kh\xE1ch h\xE0ng OEM.");
          if (type === "noi_bo" && sku.no_restock) throw new Denied(409, "NO_RESTOCK", `SKU ${sku.code} thu\u1ED9c ch\xEDnh s\xE1ch x\u1EA3 t\u1ED3n kh\xF4ng nh\u1EADp l\u1EA1i, kh\xF4ng l\u1EADp l\u1EC7nh s\u1EA3n xu\u1EA5t b\u1ED5 sung.`);
          const team = resolveGroup(ctx, Number(b.team_id) || null, sku, ws);
          const packSpec = "pack_spec_id" in b ? Number(b.pack_spec_id) || null : sku.default_pack_spec_id || null;
          if (packSpec && !db.prepare("SELECT 1 FROM pack_specs WHERE id = ? AND sku_id = ? AND active = 1").get(packSpec, sku.id)) throw new Denied(400, "BAD_PACK_SPEC", "Quy c\xE1ch \u0111\xF3ng g\xF3i kh\xF4ng thu\u1ED9c SKU n\xE0y.");
          const code = nextCode(db, "production_orders", "LSX");
          const r = db.prepare(`INSERT INTO production_orders (code, sku_id, workshop_id, team_id, brand_id, order_type, customer_id, contract_code, bom_id, sop_version, machine_params, plan_line_id, plan_qty, start_date, due_date, priority, manager_id, status, note, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'nhap', ?, ?, ?)`).run(
            code,
            sku.id,
            ws,
            team ? team.id : null,
            brandId,
            type,
            type === "oem" ? Number(b.customer_id) : null,
            b.contract_code || null,
            bom.id,
            b.sop_version || null,
            b.machine_params || null,
            b.plan_line_id || null,
            plan,
            b.start_date || null,
            b.due_date || null,
            [1, 2, 3].includes(Number(b.priority)) ? Number(b.priority) : 2,
            Number(b.manager_id) || team && team.leader_id || ctx.user.id,
            b.note || null,
            ctx.user.id,
            C.nowIso()
          );
          if (packSpec) db.prepare("UPDATE production_orders SET pack_spec_id = ? WHERE id = ?").run(packSpec, r.lastInsertRowid);
          db.prepare("UPDATE production_orders SET purpose = ?, purpose_note = ?, customer_id = COALESCE(customer_id, ?) WHERE id = ?").run(purpose, pu.purpose_note, pu.customer_id, r.lastInsertRowid);
          audit(db, { user: ctx.user, action: "tao_chung_tu", objectType: "production_order", objectCode: code, changes: { sku: sku.code, to: team ? team.code : null, ke_hoach: plan, han: b.due_date || null }, ip });
          return { id: r.lastInsertRowid, code };
        }
        const lineOrdered = (lineId) => db.prepare(`SELECT COALESCE(SUM(plan_qty), 0) v FROM production_orders WHERE plan_line_id = ? AND status != 'huy'`).get(lineId).v;
        const lineRemaining = (l) => r3(Math.max(0, (l.decided_qty ?? l.need_qty ?? 0) - lineOrdered(l.id)));
        function openPlanLines(ctx) {
          const w = [`p.status = 'da_duyet'`], prm = [];
          if (ctx.workshopId) {
            w.push("l.workshop_id = ?");
            prm.push(ctx.workshopId);
          }
          if (ctx.teamId) {
            w.push("(l.team_id = ? OR l.team_id IS NULL OR l.team_id IN (SELECT id FROM teams WHERE parent_id = ?))");
            prm.push(ctx.teamId, ctx.teamId);
          }
          return db.prepare(`SELECT l.*, p.code AS plan_code, p.period, p.approved_by, k.code AS sku_code, k.name AS sku_name, k.unit, tm.name AS team_name, cu.name AS customer_name, br.name AS brand_name
      FROM plan_lines l JOIN production_plans p ON p.id = l.plan_id JOIN skus k ON k.id = l.sku_id LEFT JOIN teams tm ON tm.id = l.team_id LEFT JOIN customers cu ON cu.id = l.customer_id LEFT JOIN brands br ON br.id = COALESCE(l.brand_id, k.brand_id) WHERE ${w.join(" AND ")} ORDER BY p.id DESC, l.id`).all(...prm).map((l) => ({ ...l, brand_id: l.brand_id || db.prepare("SELECT brand_id FROM skus WHERE id = ?").get(l.sku_id).brand_id, decided_qty: l.decided_qty ?? l.need_qty, ordered_qty: r3(lineOrdered(l.id)), remaining_qty: lineRemaining(l), purpose: purposeOf(l.source), purpose_label: PURPOSES[purposeOf(l.source)] }));
        }
        app.get("/api/production/plan-links", need("view"), (req, res) => {
          const lines = openPlanLines(req.ctx);
          const plans = db.prepare(`SELECT id, code, period FROM production_plans WHERE status = 'da_duyet' ORDER BY id DESC`).all();
          res.json({ plans, lines: lines.filter((l) => l.remaining_qty > 0) });
        });
        app.post("/api/production/orders", need("submit"), idempotent((req) => {
          const b = { ...req.body || {} }, ctx = req.ctx, origin = b.origin;
          if (!["ke_hoach", "ngoai_ke_hoach"].includes(origin)) throw new Denied(400, "ORIGIN_REQUIRED", "Ch\u1ECDn ngu\u1ED3n g\u1ED1c l\u1EC7nh s\u1EA3n xu\u1EA5t: theo k\u1EBF ho\u1EA1ch s\u1EA3n xu\u1EA5t ho\u1EB7c ph\xE1t sinh ngo\xE0i k\u1EBF ho\u1EA1ch.");
          if (origin === "ngoai_ke_hoach") {
            const reason = String(b.origin_reason || "").trim();
            if (!reason) throw new Denied(400, "REASON_REQUIRED", "L\u1EC7nh ph\xE1t sinh ngo\xE0i k\u1EBF ho\u1EA1ch: nh\u1EADp l\xFD do ph\xE1t sinh (VD: \u0111\u01A1n g\u1EA5p kh\xE1ch VIP, b\xF9 h\xE0ng l\u1ED7i QC\u2026).");
            delete b.plan_line_id;
            const r2 = createOrder(ctx, b, req.ip);
            db.prepare("UPDATE production_orders SET origin_reason = ? WHERE id = ?").run(reason, r2.id);
            const o2 = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(r2.id);
            C.setStatus(db, o2, "cho_duyet", ctx.user, "L\u1EC7nh ngo\xE0i k\u1EBF ho\u1EA1ch: " + reason);
            return { ok: true, ...r2, status: "cho_duyet" };
          }
          const l = db.prepare(`SELECT l.*, p.status AS plan_status, p.code AS plan_code, p.approved_by FROM plan_lines l JOIN production_plans p ON p.id = l.plan_id WHERE l.id = ?`).get(Number(b.plan_line_id));
          if (!l) throw new Denied(400, "PLAN_REQUIRED", "Ch\u1ECDn m\xE3 k\u1EBF ho\u1EA1ch s\u1EA3n xu\u1EA5t (KHSX).");
          if (l.plan_status !== "da_duyet") throw new Denied(409, "PLAN_NOT_APPROVED", `K\u1EBF ho\u1EA1ch ${l.plan_code} ch\u01B0a \u0111\u01B0\u1EE3c duy\u1EC7t \u2014 ch\u1EC9 l\u1EADp l\u1EC7nh t\u1EEB k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t.`);
          const remaining = lineRemaining(l), qty = Number(b.plan_qty);
          if (remaining <= 0) throw new Denied(409, "PLAN_FULFILLED", `K\u1EBF ho\u1EA1ch ${l.plan_code} \u0111\xE3 l\xEAn l\u1EC7nh \u0111\u1EE7 s\u1ED1 l\u01B0\u1EE3ng quy\u1EBFt \u0111\u1ECBnh.`);
          if (qty > remaining) throw new Denied(409, "PLAN_EXCEEDED", `S\u1ED1 l\u01B0\u1EE3ng ${qty} v\u01B0\u1EE3t s\u1ED1 c\xF2n l\u1EA1i ch\u01B0a l\xEAn l\u1EC7nh c\u1EE7a k\u1EBF ho\u1EA1ch ${l.plan_code} (${remaining}). Ph\u1EA7n v\u01B0\u1EE3t l\u1EADp l\u1EC7nh "Ph\xE1t sinh ngo\xE0i k\u1EBF ho\u1EA1ch" c\xF3 l\xFD do.`);
          const lp = purposeOf(l.source);
          const r = createOrder(ctx, {
            ...b,
            sku_id: l.sku_id,
            workshop_id: l.workshop_id,
            team_id: l.team_id || b.team_id,
            plan_line_id: l.id,
            purpose: lp,
            contract_code: l.contract_code,
            customer_id: l.customer_id,
            purpose_note: l.purpose_note,
            brand_id: l.brand_id,
            _purpose_checked: true,
            order_type: lp === "oem" ? "oem" : "noi_bo",
            manager_id: b.manager_id || l.manager_id,
            due_date: b.due_date || l.due_date,
            start_date: b.start_date || l.start_date
          }, req.ip);
          if (!l.order_id) db.prepare("UPDATE plan_lines SET order_id = ? WHERE id = ?").run(r.id, l.id);
          const eb = effectiveBom(l.sku_id);
          db.prepare("UPDATE production_orders SET approved_by = ?, bom_id = COALESCE(?, bom_id), bom_locked_at = ? WHERE id = ?").run(l.approved_by, eb ? eb.id : null, C.nowIso(), r.id);
          const o = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(r.id);
          if (brandPending(o)) {
            db.prepare("UPDATE production_orders SET approved_by = NULL WHERE id = ?").run(o.id);
            return { ok: true, ...r, status: "nhap", brand_pending: true, remaining: r3(remaining - qty) };
          }
          releaseBrand(o);
          C.setStatus(db, o, "cho_vat_tu", ctx.user, `Ph\xE1t h\xE0nh theo k\u1EBF ho\u1EA1ch ${l.plan_code} \u0111\xE3 duy\u1EC7t`);
          return { ok: true, ...r, status: "cho_vat_tu", remaining: r3(remaining - qty) };
        }));
        app.patch("/api/production/orders/:id", need("edit_draft"), (req, res) => {
          let o;
          try {
            o = loadOrder(req.ctx, req.params.id);
          } catch (e) {
            return res.status(e.status).json({ error: e.message });
          }
          if (o.status !== "nhap") return res.status(409).json({ error: "Ch\u1EC9 s\u1EEDa \u0111\u01B0\u1EE3c l\u1EC7nh nh\xE1p. L\u1EC7nh \u0111\xE3 g\u1EEDi ph\u1EA3i \u0111i\u1EC1u ch\u1EC9nh c\xF3 l\xFD do v\xE0 ph\xEA duy\u1EC7t.", code: "INVALID_STATE" });
          const b = req.body || {}, v = {};
          if (b.plan_qty != null) {
            if (!(Number(b.plan_qty) > 0)) return res.status(400).json({ error: "S\u1ED1 l\u01B0\u1EE3ng k\u1EBF ho\u1EA1ch ph\u1EA3i l\u1EDBn h\u01A1n 0." });
            v.plan_qty = Number(b.plan_qty);
          }
          for (const f of ["start_date", "due_date"]) if (f in b) {
            if (!isDate(b[f])) return res.status(400).json({ error: "Ng\xE0y kh\xF4ng h\u1EE3p l\u1EC7." });
            v[f] = b[f] || null;
          }
          if ("priority" in b) v.priority = [1, 2, 3].includes(Number(b.priority)) ? Number(b.priority) : 2;
          if ("manager_id" in b) v.manager_id = Number(b.manager_id) || null;
          if ("note" in b) v.note = b.note || null;
          if ("team_id" in b) {
            try {
              const t = checkTeam(req.ctx, Number(b.team_id) || null, o.workshop_id);
              v.team_id = t ? t.id : null;
            } catch (e) {
              return res.status(e.status).json({ error: e.message, code: e.code });
            }
          }
          for (const f of ["sop_version", "machine_params", "contract_code"]) if (f in b) v[f] = b[f] || null;
          const cols = Object.keys(v);
          if (cols.length) db.prepare(`UPDATE production_orders SET ${cols.map((c) => c + " = ?").join(", ")} WHERE id = ?`).run(...cols.map((c) => v[c]), o.id);
          audit(db, { user: req.ctx.user, action: "chinh_sua", objectType: "production_order", objectCode: o.code, changes: Object.fromEntries(cols.map((c) => [c, [o[c], v[c]]])), ip: req.ip });
          res.json({ ok: true });
        });
        function blockersToClose(o) {
          const b = [];
          if (db.prepare(`SELECT 1 FROM material_requests WHERE order_id = ? AND status IN ('cho_kho','dang_ban_giao')`).get(o.id)) b.push("C\xF2n y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0 ch\u01B0a giao/nh\u1EADn xong");
          if (db.prepare(`SELECT 1 FROM stock_moves WHERE order_id = ? AND discrepancy_status = 'cho_xu_ly'`).get(o.id)) b.push("C\xF2n ch\xEAnh l\u1EC7ch v\u1EADt t\u01B0 ch\u01B0a x\u1EED l\xFD");
          if (db.prepare(`SELECT 1 FROM production_reports WHERE order_id = ? AND status = 'cho_nghiem_thu'`).get(o.id)) b.push("C\xF2n b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng ch\u01B0a QC/nghi\u1EC7m thu");
          if (db.prepare(`SELECT 1 FROM fg_receipts WHERE order_id = ? AND status IN ('cho_kho_xac_nhan','nhap_mot_phan')`).get(o.id)) b.push("C\xF2n y\xEAu c\u1EA7u nh\u1EADp th\xE0nh ph\u1EA9m ch\u1EDD kho x\xE1c nh\u1EADn");
          if (db.prepare(`SELECT 1 FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id WHERE l.order_id = ? AND (t.status = 'cho_nhan' OR t.diff_status = 'cho_xu_ly')`).get(o.id)) b.push("C\xF2n b\xE0n giao b\xE1n th\xE0nh ph\u1EA9m ch\u01B0a nh\u1EADn ho\u1EB7c ch\xEAnh l\u1EC7ch ch\u01B0a x\u1EED l\xFD");
          if (db.prepare(`SELECT 1 FROM wip_lots WHERE order_id = ? AND status = 'ton' AND qty > 0 AND phase = 'cong_doan'`).get(o.id)) b.push("C\xF2n b\xE1n th\xE0nh ph\u1EA9m t\u1ED3n t\u1EA1i t\u1ED5 ch\u01B0a x\u1EED l\xFD");
          if (db.prepare(`SELECT 1 FROM wip_lots WHERE order_id = ? AND status = 'ton' AND qty > 0 AND phase = 'cho_dong_hop'`).get(o.id)) b.push("C\xF2n b\u1ED9 \u0111\u1EA1t QC ch\u01B0a \u0111\xF3ng h\u1ED9p");
          if (db.prepare(`SELECT 1 FROM packings WHERE order_id = ? AND status = 'cho_nhap'`).get(o.id)) b.push("C\xF2n th\xE0nh ph\u1EA9m \u0111\xE3 \u0111\xF3ng h\u1ED9p ch\u01B0a \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho");
          return b;
        }
        function allowedActions(ctx, o, d) {
          const a = [], mine = o.created_by === ctx.user.id;
          if (o.status === "nhap" && can(ctx, "submit")) a.push("submit");
          if (o.status === "cho_duyet" && can(ctx, "approve") && !mine) a.push("approve", "reject");
          if (["nhap", "cho_duyet", "cho_vat_tu"].includes(o.status) && can(ctx, "submit")) a.push("cancel");
          if (["cho_vat_tu", "da_cap_vat_tu", "dang_san_xuat"].includes(o.status) && can(ctx, "submit")) a.push("request_material");
          if (["da_cap_vat_tu", "dang_san_xuat"].includes(o.status) && can(ctx, "submit")) a.push("assign");
          if (["da_cap_vat_tu", "dang_san_xuat"].includes(o.status) && can(ctx, "create")) a.push("report");
          if (o.status === "dang_san_xuat" && can(ctx, "submit")) a.push("send_qc", "pause");
          if (o.status === "tam_dung" && can(ctx, "submit")) a.push("resume");
          if (["dang_san_xuat", "cho_qc", "cho_nhap_kho"].includes(o.status) && d.can_request_import > 0 && can(ctx, "submit")) a.push("request_import");
          if (o.status === "cho_quyet_toan" && can(ctx, "submit")) a.push("settle");
          if (o.status === "hoan_thanh" && (can(ctx, "submit") || can(ctx, "approve"))) a.push("close");
          if (ADJ_ORDER_OPEN.includes(o.status) && can(ctx, "submit")) a.push("adjust");
          return a;
        }
        function effectiveBom(skuId) {
          return db.prepare(`SELECT id, version FROM boms WHERE sku_id = ? AND status = 'da_duyet' AND COALESCE(effective_from, '0000') <= ? ORDER BY version DESC LIMIT 1`).get(skuId, C.today()) || db.prepare(`SELECT id, version FROM boms WHERE sku_id = ? AND status = 'da_duyet' ORDER BY version DESC LIMIT 1`).get(skuId);
        }
        function doAction(ctx, id, action, b, ip) {
          const o = loadOrder(ctx, id), mine = o.created_by === ctx.user.id, reason = String(b.reason || "").trim();
          const need2 = (act) => {
            if (!can(ctx, act)) throw new Denied(403, "FORBIDDEN", "Vai tr\xF2 hi\u1EC7n t\u1EA1i kh\xF4ng c\xF3 quy\u1EC1n th\u1EF1c hi\u1EC7n thao t\xE1c n\xE0y.");
          };
          const from = (...st) => {
            if (!st.includes(o.status)) throw new Denied(409, "INVALID_STATE", `L\u1EC7nh ${o.code} \u0111ang \u1EDF tr\u1EA1ng th\xE1i "${C.STATUS[o.status]}", kh\xF4ng th\u1EF1c hi\u1EC7n \u0111\u01B0\u1EE3c.`);
          };
          switch (action) {
            case "submit":
              need2("submit");
              from("nhap");
              C.setStatus(db, o, "cho_duyet", ctx.user);
              break;
            case "approve":
              need2("approve");
              from("cho_duyet");
              if (mine) throw new Denied(403, "SOD_SELF_APPROVAL", "Ng\u01B0\u1EDDi duy\u1EC7t l\u1EC7nh ph\u1EA3i kh\xE1c ng\u01B0\u1EDDi l\u1EADp l\u1EC7nh, k\u1EC3 c\u1EA3 khi ki\xEAm nhi\u1EC7m.");
              releaseBrand(o);
              {
                const eb = effectiveBom(o.sku_id);
                db.prepare("UPDATE production_orders SET approved_by = ?, bom_id = COALESCE(?, bom_id), bom_locked_at = ? WHERE id = ?").run(ctx.user.id, eb ? eb.id : null, C.nowIso(), o.id);
              }
              C.setStatus(db, o, "cho_vat_tu", ctx.user, "Duy\u1EC7t l\u1EC7nh");
              break;
            case "reject":
              need2("approve");
              from("cho_duyet");
              if (mine) throw new Denied(403, "SOD_SELF_APPROVAL", "Ng\u01B0\u1EDDi l\u1EADp kh\xF4ng t\u1EF1 x\u1EED l\xFD duy\u1EC7t l\u1EC7nh c\u1EE7a m\xECnh.");
              if (!reason) throw new Denied(400, "REASON_REQUIRED", "T\u1EEB ch\u1ED1i ph\u1EA3i c\xF3 l\xFD do.");
              C.setStatus(db, o, "nhap", ctx.user, reason);
              break;
            case "pause":
              need2("submit");
              from("dang_san_xuat");
              if (!reason) throw new Denied(400, "REASON_REQUIRED", "T\u1EA1m d\u1EEBng ph\u1EA3i c\xF3 l\xFD do.");
              C.setStatus(db, o, "tam_dung", ctx.user, reason);
              break;
            case "resume":
              need2("submit");
              from("tam_dung");
              C.setStatus(db, o, "dang_san_xuat", ctx.user, reason || "Ti\u1EBFp t\u1EE5c s\u1EA3n xu\u1EA5t");
              C.advance(db, o.id, ctx.user);
              break;
            case "send_qc":
              need2("submit");
              from("dang_san_xuat");
              C.setStatus(db, o, "cho_qc", ctx.user, "Ho\xE0n t\u1EA5t s\u1EA3n xu\u1EA5t, ch\u1EDD QC");
              C.advance(db, o.id, ctx.user);
              break;
            case "cancel": {
              need2("submit");
              from("nhap", "cho_duyet", "cho_vat_tu");
              if (!reason) throw new Denied(400, "REASON_REQUIRED", "H\u1EE7y l\u1EC7nh ph\u1EA3i c\xF3 l\xFD do.");
              if (db.prepare(`SELECT 1 FROM stock_moves WHERE order_id = ? AND status IN ('cho_ky_nhan','da_ky_nhan','nhan_thieu')`).get(o.id)) throw new Denied(409, "HAS_MATERIAL", "L\u1EC7nh \u0111\xE3 giao v\u1EADt t\u01B0, kh\xF4ng h\u1EE7y \u0111\u01B0\u1EE3c; ph\u1EA3i tr\u1EA3 v\u1EADt t\u01B0 v\xE0 quy\u1EBFt to\xE1n.");
              db.prepare(`UPDATE material_requests SET status = 'huy' WHERE order_id = ? AND status = 'cho_kho'`).run(o.id);
              C.setStatus(db, o, "huy", ctx.user, reason);
              break;
            }
            case "close": {
              from("hoan_thanh");
              if (!can(ctx, "submit") && !can(ctx, "approve")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n \u0111\xF3ng l\u1EC7nh.");
              const bl = blockersToClose(o), ex = String(b.exception_reason || "").trim();
              if (bl.length) {
                if (!ex) throw new Denied(409, "CANNOT_CLOSE", "Ch\u01B0a \u0111\xF3ng \u0111\u01B0\u1EE3c l\u1EC7nh: " + bl.join("; ") + ".");
                if (!can(ctx, "approve") || mine) throw new Denied(403, "EXCEPTION_NOT_ALLOWED", "Ngo\u1EA1i l\u1EC7 \u0111\xF3ng l\u1EC7nh ph\u1EA3i do ng\u01B0\u1EDDi c\xF3 quy\u1EC1n duy\u1EC7t, kh\xE1c ng\u01B0\u1EDDi l\u1EADp l\u1EC7nh.");
                audit(db, { user: ctx.user, action: "duyet_ngoai_le", objectType: "production_order", objectCode: o.code, changes: { ton_tai: bl }, reason: ex, ip });
              }
              db.prepare("UPDATE production_orders SET closed_at = ?, close_note = ? WHERE id = ?").run(C.nowIso(), ex || null, o.id);
              C.setStatus(db, o, "da_dong", ctx.user, ex || "\u0110\xF3ng l\u1EC7nh");
              break;
            }
            default:
              throw new Denied(400, "BAD_ACTION", "Thao t\xE1c kh\xF4ng h\u1EE3p l\u1EC7.");
          }
          return { ok: true, status: o.status };
        }
        app.post("/api/production/orders/:id/action", need("view"), idempotent((req) => doAction(req.ctx, req.params.id, (req.body || {}).action, req.body || {}, req.ip)));
        app.post("/api/production/orders/bulk", need("view"), idempotent((req) => {
          const b = req.body || {}, ids = Array.isArray(b.ids) ? b.ids.slice(0, 200) : [];
          const results = [];
          for (const id of ids) {
            const sp = "bulk_" + Number(id);
            db.exec(`SAVEPOINT ${sp}`);
            try {
              let r;
              if (b.action === "request_material") r = createRequest(req.ctx, { order_id: id }, req.ip);
              else if (b.action === "request_import") {
                const o = loadOrder(req.ctx, id);
                r = createReceipt(req.ctx, { order_id: id, qty: C.orderMetrics(db, o).can_request_import }, req.ip);
              } else r = doAction(req.ctx, id, b.action, b, req.ip);
              db.exec(`RELEASE ${sp}`);
              results.push({ id, ok: true, ...r });
            } catch (e) {
              db.exec(`ROLLBACK TO ${sp}`);
              db.exec(`RELEASE ${sp}`);
              if (!(e instanceof Denied)) throw e;
              results.push({ id, ok: false, error: e.message, code: e.code });
            }
          }
          return { ok: true, done: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results };
        }));
        app.get("/api/production/plans", need("view"), (req, res) => {
          const plans = db.prepare(`SELECT p.*, u.full_name AS created_by_name FROM production_plans p JOIN users u ON u.id = p.created_by ORDER BY p.id DESC`).all();
          const w = [], prm = [];
          if (req.ctx.workshopId) {
            w.push("l.workshop_id = ?");
            prm.push(req.ctx.workshopId);
          }
          if (req.ctx.teamId) {
            w.push("(l.team_id = ? OR l.team_id IS NULL)");
            prm.push(req.ctx.teamId);
          }
          if (req.query.team) {
            w.push("l.team_id = ?");
            prm.push(Number(req.query.team));
          }
          const lines = db.prepare(`SELECT l.*, k.code AS sku_code, k.name AS sku_name, k.unit, k.no_restock, b.name AS brand_name, w.code AS workshop_code, tm.name AS team_name, mg.full_name AS manager_name, (SELECT name FROM customers WHERE id = l.customer_id) AS customer_name,
      (SELECT GROUP_CONCAT(code, ', ') FROM production_orders WHERE plan_line_id = l.id AND status != 'huy') AS order_code
      FROM plan_lines l JOIN skus k ON k.id = l.sku_id LEFT JOIN brands b ON b.id = COALESCE(l.brand_id, k.brand_id) LEFT JOIN users mg ON mg.id = l.manager_id
      JOIN workshops w ON w.id = l.workshop_id LEFT JOIN teams tm ON tm.id = l.team_id LEFT JOIN production_orders o ON o.id = l.order_id WHERE ${w.length ? w.join(" AND ") : "1=1"} ORDER BY l.id`).all(...prm);
          const scoped = !!(req.ctx.workshopId || req.query.team);
          res.json(plans.map((p) => ({ ...p, lines: lines.filter((l) => l.plan_id === p.id).map((l) => ({ ...l, purpose: purposeOf(l.source), purpose_label: PURPOSES[purposeOf(l.source)], decided_qty: l.decided_qty ?? l.need_qty, ordered_qty: r3(lineOrdered(l.id)), remaining_qty: lineRemaining(l) })) })).filter((p) => p.lines.length || !scoped));
        });
        const PURPOSES = {
          kinh_doanh: "S\u1EA3n xu\u1EA5t b\xE1n & l\u01B0u kho (H\xE0ng c\xF4ng ty)",
          don_hang: "S\u1EA3n xu\u1EA5t s\u1EA3n ph\u1EA9m th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a c\xF4ng ty theo \u0111\u01A1n s\u1EC9 / H\u1EE3p \u0111\u1ED3ng (H\xE0ng c\xF4ng ty)",
          oem: "S\u1EA3n xu\u1EA5t gia c\xF4ng OEM (Th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch h\xE0ng)",
          thu_nghiem: "S\u1EA3n xu\u1EA5t h\xE0ng m\u1EABu / Th\u1EED nghi\u1EC7m (R&D)"
        };
        const PURPOSE_SHORT = { kinh_doanh: "B\xE1n & l\u01B0u kho", don_hang: "\u0110\u01A1n s\u1EC9 / H\u0110 c\xF4ng ty", oem: "Gia c\xF4ng OEM", thu_nghiem: "M\u1EABu / R&D" };
        const BC = require_brand_core();
        function resolveBrand(sku, brandId, at = "", { purpose, customer_id } = {}) {
          const id = Number(brandId) || sku.brand_id || null;
          if (!id) {
            if (sku.kind === "thanh_pham") throw new Denied(400, "BRAND_REQUIRED", at + 'Ch\u1ECDn th\u01B0\u01A1ng hi\u1EC7u (ho\u1EB7c b\u1EA5m "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi").');
            return null;
          }
          const br = db.prepare("SELECT * FROM brands WHERE id = ?").get(id);
          if (!br) throw new Denied(400, "BAD_BRAND", at + "Th\u01B0\u01A1ng hi\u1EC7u kh\xF4ng t\u1ED3n t\u1EA1i.");
          if (!br.active) throw new Denied(409, "BRAND_INACTIVE", at + `Th\u01B0\u01A1ng hi\u1EC7u "${br.name}" \u0111\xE3 ng\u1EEBng s\u1EED d\u1EE5ng.`);
          if (br.approval_status === "tu_choi") throw new Denied(409, "BRAND_REJECTED", at + `Th\u01B0\u01A1ng hi\u1EC7u "${br.name}" \u0111\xE3 b\u1ECB t\u1EEB ch\u1ED1i.`);
          if (sku.brand_id && sku.brand_id !== id) throw new Denied(409, "SKU_BRAND_MISMATCH", at + `SKU ${sku.code} thu\u1ED9c th\u01B0\u01A1ng hi\u1EC7u kh\xE1c \u2014 ch\u1ECDn \u0111\xFAng th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a SKU ho\u1EB7c ch\u1ECDn SKU kh\xE1c.`);
          if (purpose === "oem" && customer_id && !BC.rightOf(db, id, customer_id)) throw new Denied(409, "BRAND_NOT_ALLOWED", at + `Kh\xE1ch h\xE0ng ch\u01B0a c\xF3 quy\u1EC1n s\u1EED d\u1EE5ng h\u1EE3p l\u1EC7 v\u1EDBi th\u01B0\u01A1ng hi\u1EC7u "${br.name}". B\u1ED5 sung quy\u1EC1n \u1EDF 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u.`);
          return id;
        }
        function releaseBrand(o) {
          const pr = BC.releaseProblems(db, o.brand_id, { purpose: o.purpose, customer_id: o.customer_id });
          if (pr.length) throw new Denied(409, pr[0].code, `L\u1EC7nh ${o.code}: ${pr[0].msg}`);
          const br = o.brand_id && db.prepare("SELECT uid, code, name, short_name, kind, owner_name FROM brands WHERE id = ?").get(o.brand_id);
          if (br) db.prepare("UPDATE production_orders SET brand_snapshot = ? WHERE id = ?").run(JSON.stringify({ ...br, at: C.nowIso() }), o.id);
        }
        const brandPending = (o) => BC.releaseProblems(db, o.brand_id, { purpose: o.purpose, customer_id: o.customer_id }).every((p) => p.code === "BRAND_NOT_APPROVED") && BC.releaseProblems(db, o.brand_id, {}).length > 0;
        function purposeRules(purpose, b, at = "") {
          const contracts = String(b.contract_code || "").split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
          const out = { contract_code: null, customer_id: null, purpose_note: null };
          if (purpose === "don_hang" || purpose === "oem") {
            if (!contracts.length) throw new Denied(400, "CONTRACT_REQUIRED", at + 'Nh\u1EADp "S\u1ED1 h\u1EE3p \u0111\u1ED3ng / M\xE3 \u0111\u01A1n h\xE0ng" (nhi\u1EC1u m\xE3 c\xE1ch nhau b\u1EB1ng d\u1EA5u ph\u1EA9y n\u1EBFu g\u1ED9p \u0111\u01A1n).');
            const c = Number(b.customer_id) && db.prepare("SELECT * FROM customers WHERE id = ? AND active = 1").get(Number(b.customer_id));
            if (!c) throw new Denied(400, "CUSTOMER_REQUIRED", at + 'Ch\u1ECDn "T\xEAn kh\xE1ch h\xE0ng / \u0110\u1ED1i t\xE1c".');
            if (purpose === "oem" && !c.is_oem) throw new Denied(400, "NOT_OEM_CUSTOMER", at + `${c.name} ch\u01B0a \u0111\u01B0\u1EE3c \u0111\xE1nh d\u1EA5u l\xE0 kh\xE1ch gia c\xF4ng OEM.`);
            out.contract_code = [...new Set(contracts)].join(", ");
            out.customer_id = c.id;
          }
          if (purpose === "thu_nghiem") {
            const n = String(b.purpose_note || "").trim();
            if (!n) throw new Denied(400, "PURPOSE_NOTE_REQUIRED", at + 'Nh\u1EADp "Ghi ch\xFA m\u1EE5c \u0111\xEDch th\u1EED nghi\u1EC7m / Ng\u01B0\u1EDDi y\xEAu c\u1EA7u m\u1EABu".');
            out.purpose_note = n;
          }
          return out;
        }
        const purposeOf = (v) => PURPOSES[v] ? v : { "\u0110\u01A1n h\xE0ng": "don_hang", "OEM": "oem", "D\u1EF1 b\xE1o": "kinh_doanh", "T\u1ED3n an to\xE0n": "kinh_doanh", "H\xE0ng m\u1EABu": "thu_nghiem", "Thay th\u1EBF / b\u1EA3o h\xE0nh": "don_hang" }[v] || "don_hang";
        const r3 = (x) => Math.round(x * 1e3) / 1e3;
        function availability(skuId, dueDate, opt = {}) {
          const stockRows = db.prepare(`SELECT wh.code AS warehouse_code, wh.name AS warehouse_name, COALESCE(SUM(f.received_qty), 0) qty FROM fg_receipts f JOIN production_orders o ON o.id = f.order_id
      JOIN warehouses wh ON wh.id = f.warehouse_id WHERE o.sku_id = ? AND f.status IN ('da_nhap','nhap_thieu','nhap_mot_phan') AND o.order_type = 'noi_bo' GROUP BY wh.id`).all(skuId);
          const fg = stockRows.reduce((a, r) => a + r.qty, 0);
          const open = db.prepare(`SELECT * FROM production_orders WHERE sku_id = ? AND order_type = 'noi_bo' AND plan_line_id IS NULL AND status NOT IN ('nhap','cho_duyet','hoan_thanh','da_dong','huy')`).all(skuId);
          const mm = C.metricsMap(db, open.map((o) => o.id));
          let wip = 0;
          const orders = [];
          for (const o of open) {
            const d = C.derive(o, mm[o.id]);
            const elapsed = Math.max(1, C.days(o.start_date || o.created_at.slice(0, 10), C.today()) + 1), rate = mm[o.id].qc_pass / elapsed;
            const eta = d.missing_qc <= 0 ? C.today() : rate > 0 ? new Date(Date.now() + Math.ceil(d.missing_qc / rate) * 864e5).toISOString().slice(0, 10) : null;
            const inTime = !dueDate || (o.due_date ? o.due_date <= dueDate : eta && eta <= dueDate);
            let counted = 0, why = "";
            if (!inTime) why = "H\u1EA1n l\u1EC7nh sau h\u1EA1n c\u1EA7n";
            else if (d.risk === "qua_han") why = "L\u1EC7nh \u0111\xE3 qu\xE1 h\u1EA1n";
            else {
              counted = d.risk ? Math.min(d.missing_qc, Math.floor(rate * (Math.max(0, d.days_left) + 1))) : d.missing_qc;
              why = d.risk ? "Ch\u1EC9 t\xEDnh ph\u1EA7n d\u1EF1 ki\u1EBFn k\u1ECBp h\u1EA1n" : "D\u1EF1 ki\u1EBFn \u0111\xFAng h\u1EA1n";
            }
            counted += d.waiting_import;
            wip += counted;
            orders.push({ code: o.code, plan_qty: o.plan_qty, qc_pass: mm[o.id].qc_pass, imported: mm[o.id].imported, missing_qc: d.missing_qc, waiting_import: d.waiting_import, due_date: o.due_date, eta, counted, note: why });
          }
          const used = db.prepare(`SELECT l.id, p.code AS plan_code, l.alloc_stock, l.alloc_wip, pr.code AS order_code FROM plan_lines l JOIN production_plans p ON p.id = l.plan_id
      LEFT JOIN production_orders pr ON pr.id = l.order_id
      WHERE l.sku_id = ? AND p.status IN ('nhap','cho_duyet','da_duyet') AND (l.order_id IS NULL OR pr.status NOT IN ('hoan_thanh','da_dong','huy')) AND (l.alloc_stock > 0 OR l.alloc_wip > 0) ${opt.excludeLine ? "AND l.id != " + Number(opt.excludeLine) : ""}`).all(skuId);
          const rs = used.reduce((a, u) => a + u.alloc_stock, 0), rw = used.reduce((a, u) => a + u.alloc_wip, 0);
          return {
            available: r3(Math.max(0, fg - rs)),
            wip: r3(Math.max(0, wip - rw)),
            total_stock: r3(fg),
            total_wip: r3(wip),
            reserved_stock: r3(rs),
            reserved_wip: r3(rw),
            detail: { stock: stockRows, orders, reserved: used }
          };
        }
        function propose(purpose, demand, av) {
          if (purpose === "thu_nghiem") return { from_stock: 0, from_wip: 0, proposed: 0 };
          const fs = Math.min(demand, av.available), fw = Math.min(demand - fs, av.wip);
          return { from_stock: r3(fs), from_wip: r3(fw), proposed: r3(Math.max(0, demand - av.available - av.wip)) };
        }
        app.get("/api/production/plans/preview", need("view"), (req, res) => {
          const sku = db.prepare("SELECT k.*, b.name AS brand_name FROM skus k LEFT JOIN brands b ON b.id = k.brand_id WHERE k.id = ?").get(Number(req.query.sku_id));
          if (!sku) return res.status(400).json({ error: "SKU kh\xF4ng h\u1EE3p l\u1EC7." });
          const purpose = purposeOf(req.query.purpose || "don_hang"), av = availability(sku.id, req.query.due_date || null), demand = Math.max(0, Number(req.query.demand) || 0);
          const pr = propose(purpose, demand, av);
          const suggest = purpose === "kinh_doanh" && sku.safety_stock > 0 ? r3(Math.max(0, sku.safety_stock - av.available - av.wip) + Math.min(sku.safety_stock, av.available + av.wip)) : null;
          res.json({
            brand_name: sku.brand_name,
            unit: sku.unit,
            no_restock: !!sku.no_restock,
            purpose,
            safety_stock: sku.safety_stock || 0,
            suggest_demand: suggest,
            demand,
            available: av.available,
            wip: av.wip,
            total_stock: av.total_stock,
            total_wip: av.total_wip,
            reserved_stock: av.reserved_stock,
            reserved_wip: av.reserved_wip,
            ...pr,
            need: pr.proposed,
            surplus: r3(Math.max(0, av.available + av.wip - demand)),
            detail: av.detail
          });
        });
        app.post("/api/production/plans", need("submit"), idempotent((req) => {
          const b = req.body || {}, lines = Array.isArray(b.lines) ? b.lines : [];
          if (!/^\d{4}-\d{2}$/.test(b.period || "")) throw new Denied(400, "BAD_PERIOD", "K\u1EF3 k\u1EBF ho\u1EA1ch d\u1EA1ng th\xE1ng/n\u0103m.");
          if (!lines.length) throw new Denied(400, "NO_LINES", "K\u1EBF ho\u1EA1ch ph\u1EA3i c\xF3 \xEDt nh\u1EA5t m\u1ED9t d\xF2ng.");
          const code = nextCode(db, "production_plans", "KHSX");
          const pid = db.prepare(`INSERT INTO production_plans (code, period, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)`).run(code, b.period, b.note || null, req.ctx.user.id, C.nowIso()).lastInsertRowid;
          lines.forEach((l, i) => {
            const at = lines.length > 1 ? `D\xF2ng ${i + 1}: ` : "";
            const sku = db.prepare("SELECT * FROM skus WHERE id = ?").get(l.sku_id);
            if (!sku) throw new Denied(400, "BAD_SKU", at + "SKU kh\xF4ng h\u1EE3p l\u1EC7.");
            if (!sku.active) throw new Denied(400, "SKU_STOPPED", `${at}SKU ${sku.code} \u0111\xE3 ng\u1EEBng, kh\xF4ng \u0111\u1EC1 xu\u1EA5t s\u1EA3n xu\u1EA5t.`);
            const purpose = purposeOf(l.purpose || l.source || "kinh_doanh");
            if (sku.no_restock && purpose === "kinh_doanh") throw new Denied(409, "NO_RESTOCK", `${at}SKU ${sku.code} \u0111ang x\u1EA3 t\u1ED3n, kh\xF4ng nh\u1EADp l\u1EA1i: kh\xF4ng s\u1EA3n xu\u1EA5t b\u1ED5 sung h\xE0ng kinh doanh.`);
            const preTeam = Number(l.team_id) ? db.prepare("SELECT * FROM teams WHERE id = ?").get(Number(l.team_id)) : null;
            const sites = activeSites();
            const ws = Number(l.workshop_id) || preTeam && preTeam.workshop_id || req.ctx.workshopId || (sites.length === 1 ? sites[0].id : null);
            if (!ws || req.ctx.workshopId && ws !== req.ctx.workshopId) throw new Denied(403, "OUT_OF_SCOPE", at + "Ngo\xE0i ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
            let team;
            try {
              team = resolveGroup(req.ctx, Number(l.team_id) || null, sku, ws);
            } catch (e) {
              e.message = at + e.message;
              throw e;
            }
            for (const f of ["start_date", "due_date"]) if (l[f] && !isDate(l[f])) throw new Denied(400, "BAD_DATE", at + "Ng\xE0y kh\xF4ng h\u1EE3p l\u1EC7.");
            if (l.start_date && l.due_date && l.due_date < l.start_date) throw new Denied(400, "BAD_DATE", at + "H\u1EA1n ho\xE0n th\xE0nh ph\u1EA3i sau ng\xE0y b\u1EAFt \u0111\u1EA7u.");
            const mgr = Number(l.manager_id) || team && team.leader_id || null;
            if (mgr && !db.prepare("SELECT 1 FROM users WHERE id = ? AND active = 1").get(mgr)) throw new Denied(400, "BAD_USER", at + "Ng\u01B0\u1EDDi qu\u1EA3n l\xFD kh\xF4ng h\u1EE3p l\u1EC7.");
            const demand = purpose === "thu_nghiem" ? Math.max(0, Number(l.demand_qty) || 0) : Number(l.demand_qty);
            if (purpose !== "thu_nghiem" && !(demand > 0)) throw new Denied(400, "BAD_QTY", at + "S\u1ED1 l\u01B0\u1EE3ng c\u1EA7n \u0111\xE1p \u1EE9ng ph\u1EA3i l\u1EDBn h\u01A1n 0.");
            if (purpose === "thu_nghiem" && (l.decided_qty === void 0 || l.decided_qty === null || l.decided_qty === "") && demand > 0) l.decided_qty = demand;
            const av = availability(sku.id, l.due_date || null), pr = propose(purpose, demand, av);
            const hasDec = l.decided_qty !== void 0 && l.decided_qty !== null && l.decided_qty !== "";
            const decided = hasDec ? Number(l.decided_qty) : pr.proposed;
            if (!(decided >= 0) || purpose === "thu_nghiem" && !(decided > 0)) throw new Denied(400, "BAD_DECISION", at + (purpose === "thu_nghiem" ? "S\u1EA3n xu\u1EA5t th\u1EED nghi\u1EC7m: nh\u1EADp s\u1ED1 l\u01B0\u1EE3ng s\u1EA3n xu\u1EA5t th\u1EED nghi\u1EC7m (l\u1EDBn h\u01A1n 0)." : "S\u1ED1 l\u01B0\u1EE3ng quy\u1EBFt \u0111\u1ECBnh kh\xF4ng h\u1EE3p l\u1EC7."));
            const dnote = String(l.decision_note || "").trim();
            if (purpose !== "thu_nghiem" && decided !== pr.proposed && !dnote) throw new Denied(400, "DECISION_REASON_REQUIRED", `${at}S\u1ED1 quy\u1EBFt \u0111\u1ECBnh (${decided}) kh\xE1c s\u1ED1 \u0111\u1EC1 xu\u1EA5t (${pr.proposed}): ghi l\xFD do.`);
            const pu = purposeRules(purpose, l, at), brand = resolveBrand(sku, l.brand_id, at, { purpose, customer_id: pu.customer_id });
            db.prepare(`INSERT INTO plan_lines (plan_id, sku_id, workshop_id, team_id, demand_qty, available_qty, wip_qty, need_qty, due_date, source, manager_id, start_date, note, alloc_stock, alloc_wip, decided_qty, decision_note, decided_by, contract_code, customer_id, purpose_note, brand_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(pid, sku.id, ws, team ? team.id : null, demand, av.available, av.wip, pr.proposed, l.due_date || null, purpose, mgr, l.start_date || null, l.note || null, pr.from_stock, pr.from_wip, decided, dnote || null, req.ctx.user.id, pu.contract_code, pu.customer_id, pu.purpose_note, brand);
          });
          audit(db, { user: req.ctx.user, action: "tao_chung_tu", objectType: "production_plan", objectCode: code, changes: { ky: b.period, so_dong: lines.length }, ip: req.ip });
          return { ok: true, code, id: pid };
        }));
        app.get("/api/production/plans/purposes", need("view"), (req, res) => res.json(PURPOSES));
        app.post("/api/production/plans/:id/:action", need("view"), idempotent((req) => {
          if (!["submit", "approve", "reject", "generate"].includes(req.params.action)) throw new Denied(404, "NOT_FOUND", "Thao t\xE1c kh\xF4ng h\u1EE3p l\u1EC7.");
          const p = db.prepare("SELECT * FROM production_plans WHERE id = ?").get(req.params.id);
          if (!p) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y k\u1EBF ho\u1EA1ch.");
          const act = req.params.action, ctx = req.ctx, b = req.body || {}, reason = String(b.reason || "").trim();
          const set = (s, why) => {
            db.prepare("UPDATE production_plans SET status = ? WHERE id = ?").run(s, p.id);
            audit(db, { user: ctx.user, action: "chuyen_trang_thai", objectType: "production_plan", objectCode: p.code, changes: { tu: p.status, sang: s }, reason: why || null, ip: req.ip });
          };
          if (act === "submit") {
            if (!can(ctx, "submit")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n g\u1EEDi duy\u1EC7t.");
            if (p.status !== "nhap") throw new Denied(409, "INVALID_STATE", "Ch\u1EC9 g\u1EEDi duy\u1EC7t k\u1EBF ho\u1EA1ch nh\xE1p.");
            set("cho_duyet");
            return { ok: true };
          }
          if (act === "approve" || act === "reject") {
            if (!can(ctx, "approve")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n duy\u1EC7t k\u1EBF ho\u1EA1ch.");
            if (p.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "K\u1EBF ho\u1EA1ch kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
            if (p.created_by === ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVAL", "Ng\u01B0\u1EDDi duy\u1EC7t k\u1EBF ho\u1EA1ch ph\u1EA3i kh\xE1c ng\u01B0\u1EDDi l\u1EADp.");
            if (act === "reject" && !reason) throw new Denied(400, "REASON_REQUIRED", "T\u1EEB ch\u1ED1i ph\u1EA3i c\xF3 l\xFD do.");
            for (const x of act === "approve" && Array.isArray(b.lines) ? b.lines : []) {
              const l = db.prepare("SELECT * FROM plan_lines WHERE id = ? AND plan_id = ?").get(x.id, p.id);
              if (!l || x.decided_qty == null || Number(x.decided_qty) === l.decided_qty) continue;
              if (!(Number(x.decided_qty) >= 0)) throw new Denied(400, "BAD_DECISION", "S\u1ED1 quy\u1EBFt \u0111\u1ECBnh kh\xF4ng h\u1EE3p l\u1EC7.");
              if (!reason) throw new Denied(400, "REASON_REQUIRED", "\u0110\u1ED5i s\u1ED1 quy\u1EBFt \u0111\u1ECBnh khi duy\u1EC7t ph\u1EA3i c\xF3 l\xFD do.");
              db.prepare("UPDATE plan_lines SET decided_qty = ?, decision_note = ?, decided_by = ? WHERE id = ?").run(Number(x.decided_qty), reason, ctx.user.id, l.id);
              audit(db, { user: ctx.user, action: "chot_so_quyet_dinh", objectType: "production_plan", objectCode: p.code, changes: { dong: l.id, truoc: l.decided_qty, sau: Number(x.decided_qty) }, reason, ip: req.ip });
            }
            db.prepare("UPDATE production_plans SET approved_by = ? WHERE id = ?").run(act === "approve" ? ctx.user.id : null, p.id);
            set(act === "approve" ? "da_duyet" : "nhap", reason);
            return { ok: true };
          }
          if (!can(ctx, "submit")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n l\u1EADp l\u1EC7nh.");
          if (p.status !== "da_duyet") throw new Denied(409, "INVALID_STATE", "Ch\u1EC9 ph\xE1t h\xE0nh l\u1EC7nh t\u1EEB k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t.");
          const made = [], skipped = [];
          for (const l of db.prepare("SELECT * FROM plan_lines WHERE plan_id = ? AND COALESCE(decided_qty, need_qty) > 0").all(p.id)) {
            if (ctx.workshopId && l.workshop_id !== ctx.workshopId) continue;
            const rest = lineRemaining(l);
            if (!(rest > 0)) continue;
            const sp = "gen_" + l.id;
            db.exec(`SAVEPOINT ${sp}`);
            try {
              const r = createOrder(ctx, {
                sku_id: l.sku_id,
                workshop_id: l.workshop_id,
                team_id: l.team_id,
                plan_qty: rest,
                start_date: l.start_date,
                due_date: l.due_date,
                manager_id: l.manager_id,
                note: l.note,
                plan_line_id: l.id,
                purpose: purposeOf(l.source),
                contract_code: l.contract_code,
                purpose_note: l.purpose_note,
                brand_id: l.brand_id,
                _purpose_checked: true,
                order_type: purposeOf(l.source) === "oem" ? "oem" : "noi_bo",
                customer_id: l.customer_id
              }, req.ip);
              if (!l.order_id) db.prepare("UPDATE plan_lines SET order_id = ? WHERE id = ?").run(r.id, l.id);
              const o = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(r.id);
              if (brandPending(o)) {
                db.exec(`RELEASE ${sp}`);
                made.push(r.code + " (nh\xE1p \u2014 th\u01B0\u01A1ng hi\u1EC7u ch\u1EDD duy\u1EC7t)");
                continue;
              }
              db.prepare("UPDATE production_orders SET approved_by = ? WHERE id = ?").run(p.approved_by, o.id);
              releaseBrand(o);
              C.setStatus(db, o, "cho_vat_tu", ctx.user, `Ph\xE1t h\xE0nh theo k\u1EBF ho\u1EA1ch ${p.code} \u0111\xE3 duy\u1EC7t`);
              db.exec(`RELEASE ${sp}`);
              made.push(r.code);
            } catch (e) {
              db.exec(`ROLLBACK TO ${sp}`);
              db.exec(`RELEASE ${sp}`);
              if (!(e instanceof Denied)) throw e;
              skipped.push(e.message);
            }
          }
          return { ok: true, made, skipped };
        }));
        const ADJ_KIND = { tang: "B\u1ED5 sung s\u1ED1 l\u01B0\u1EE3ng", giam: "Gi\u1EA3m s\u1ED1 l\u01B0\u1EE3ng", bo_sung_lenh: "T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t b\u1ED5 sung", doi_han: "\u0110i\u1EC1u ch\u1EC9nh th\u1EDDi gian ho\xE0n th\xE0nh", huy_con_lai: "H\u1EE7y ph\u1EA7n s\u1ED1 l\u01B0\u1EE3ng ch\u01B0a th\u1EF1c hi\u1EC7n" };
        const ADJ_ORDER_OPEN = ["nhap", "cho_duyet", "cho_vat_tu", "da_cap_vat_tu", "dang_san_xuat", "tam_dung", "cho_qc", "cho_nhap_kho"];
        function adjTarget(ctx, type, id) {
          if (type === "order") {
            const o = loadOrder(ctx, id);
            return { type, o, code: o.code };
          }
          if (type === "plan_line") {
            const l = db.prepare(`SELECT l.*, p.code AS plan_code, p.status AS plan_status, k.code AS sku_code, k.unit FROM plan_lines l JOIN production_plans p ON p.id = l.plan_id JOIN skus k ON k.id = l.sku_id WHERE l.id = ?`).get(id);
            if (!l || ctx.workshopId && l.workshop_id !== ctx.workshopId || ctx.teamId && l.team_id && l.team_id !== ctx.teamId) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y d\xF2ng k\u1EBF ho\u1EA1ch trong ph\u1EA1m vi.");
            return { type, l, code: `${l.plan_code}/${l.sku_code}` };
          }
          throw new Denied(400, "BAD_TARGET", "\u0110\u1ED1i t\u01B0\u1EE3ng \u0111i\u1EC1u ch\u1EC9nh kh\xF4ng h\u1EE3p l\u1EC7.");
        }
        function adjChecks(t, kind, qty, newDue) {
          const out = { warnings: [], blockers: [] };
          if (t.type === "plan_line") {
            const l = t.l, cur = l.decided_qty ?? l.need_qty;
            out.current = { decided_qty: cur, due_date: l.due_date, plan_status: l.plan_status, order_id: l.order_id };
            if (l.order_id && kind !== "doi_han") out.blockers.push("D\xF2ng k\u1EBF ho\u1EA1ch \u0111\xE3 ph\xE1t h\xE0nh l\u1EC7nh: \u0111i\u1EC1u ch\u1EC9nh s\u1ED1 l\u01B0\u1EE3ng t\u1EA1i l\u1EC7nh s\u1EA3n xu\u1EA5t.");
            if (kind === "bo_sung_lenh") out.blockers.push("T\u1EA1o l\u1EC7nh b\u1ED5 sung th\u1EF1c hi\u1EC7n t\u1EA1i l\u1EC7nh s\u1EA3n xu\u1EA5t.");
            if (kind === "giam" && qty > cur) out.blockers.push(`Kh\xF4ng gi\u1EA3m qu\xE1 s\u1ED1 \u0111ang quy\u1EBFt \u0111\u1ECBnh (${cur}).`);
            out.new_qty = kind === "tang" ? cur + qty : kind === "giam" ? cur - qty : kind === "huy_con_lai" ? 0 : cur;
            if (l.order_id && kind === "doi_han") out.warnings.push("D\xF2ng \u0111\xE3 c\xF3 l\u1EC7nh: h\u1EA1n c\u1EE7a l\u1EC7nh kh\xF4ng t\u1EF1 \u0111\u1ED5i, c\u1EA7n \u0111i\u1EC1u ch\u1EC9nh ri\xEAng t\u1EA1i l\u1EC7nh.");
            return out;
          }
          const o = t.o, m = C.orderMetrics(db, o);
          const floor = Math.max(m.qc_pass, m.done_final, r3(m.imported + m.pending_import));
          out.current = { plan_qty: o.plan_qty, due_date: o.due_date, status: o.status, qc_pass: m.qc_pass, done_final: m.done_final, imported: m.imported, pending_import: m.pending_import, wip: r3(m.wip_lots + m.wip_transit), reports_waiting: m.reports_waiting, floor };
          if (!ADJ_ORDER_OPEN.includes(o.status)) out.blockers.push(`L\u1EC7nh \u0111ang "${C.STATUS[o.status]}": kh\xF4ng \u0111i\u1EC1u ch\u1EC9nh \u0111\u01B0\u1EE3c.`);
          let newQty = o.plan_qty;
          if (kind === "tang" || kind === "bo_sung_lenh") {
            if (!(qty > 0)) out.blockers.push("S\u1ED1 l\u01B0\u1EE3ng ph\u1EA3i l\u1EDBn h\u01A1n 0.");
            newQty = kind === "tang" ? o.plan_qty + qty : o.plan_qty;
          }
          if (kind === "giam") {
            if (!(qty > 0)) out.blockers.push("S\u1ED1 l\u01B0\u1EE3ng gi\u1EA3m ph\u1EA3i l\u1EDBn h\u01A1n 0.");
            newQty = o.plan_qty - qty;
            if (newQty < floor) out.blockers.push(`Kh\xF4ng gi\u1EA3m d\u01B0\u1EDBi s\u1EA3n l\u01B0\u1EE3ng \u0111\xE3 th\u1EF1c hi\u1EC7n/\u0111\u1EA1t QC/\u0111\xE3 \u0111\u1EC1 ngh\u1ECB nh\u1EADp (${floor}).`);
          }
          if (kind === "huy_con_lai") {
            newQty = floor;
            if (floor <= 0) out.blockers.push("L\u1EC7nh ch\u01B0a th\u1EF1c hi\u1EC7n \u0111\u01B0\u1EE3c s\u1EA3n l\u01B0\u1EE3ng n\xE0o: d\xF9ng ch\u1EE9c n\u0103ng H\u1EE7y l\u1EC7nh (c\xF3 l\xFD do) thay cho h\u1EE7y ph\u1EA7n c\xF2n l\u1EA1i.");
            if (floor >= o.plan_qty) out.blockers.push("Kh\xF4ng c\xF2n ph\u1EA7n ch\u01B0a th\u1EF1c hi\u1EC7n \u0111\u1EC3 h\u1EE7y.");
          }
          if (m.wip_lots + m.wip_transit > 0 && (kind === "giam" || kind === "huy_con_lai")) out.warnings.push(`C\xF2n ${r3(m.wip_lots + m.wip_transit)} b\xE1n th\xE0nh ph\u1EA9m c\u1EE7a l\u1EC7nh: ph\u1EA3i x\u1EED l\xFD (ho\xE0n thi\u1EC7n, nh\u1EADp l\u1EA1i kho ho\u1EB7c h\u1EE7y c\xF3 l\xFD do) tr\u01B0\u1EDBc khi \u0111\xF3ng l\u1EC7nh.`);
          if (m.reports_waiting > 0) out.warnings.push(`C\xF2n ${m.reports_waiting} b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng ch\u01B0a QC; s\u1ED1 \u0111\xE3 th\u1EF1c hi\u1EC7n c\xF3 th\u1EC3 t\u0103ng.`);
          out.new_qty = newQty;
          if (out.blockers.length) return out;
          const issued = C.materialIssued(db, o.id), base = kind === "bo_sung_lenh" ? qty : newQty;
          out.materials = C.materialNeeds(db, o, base).map((n) => {
            const got = kind === "bo_sung_lenh" ? 0 : ((issued[n.material_id] || {}).received || 0) + ((issued[n.material_id] || {}).pending || 0);
            const bal = db.prepare("SELECT warehouse_id FROM workshops WHERE id = ?").get(o.workshop_id);
            const stock = bal && bal.warehouse_id ? balanceOf(db, bal.warehouse_id, n.material_id).available : null;
            return { code: n.code, name: n.name, unit: n.unit, need: n.need, issued: r3(got), diff: r3(n.need - got), stock };
          });
          for (const x of out.materials) {
            if (x.diff > 0 && x.stock != null && x.stock < x.diff) out.warnings.push(`Thi\u1EBFu v\u1EADt t\u01B0 ${x.code}: c\u1EA7n th\xEAm ${x.diff} ${x.unit}, t\u1ED3n kh\u1EA3 d\u1EE5ng ${x.stock}.`);
            if (x.diff < 0) out.warnings.push(`D\u01B0 ${-x.diff} ${x.unit} ${x.code} so v\u1EDBi \u0111\u1ECBnh m\u1EE9c m\u1EDBi: tr\u1EA3 kho ho\u1EB7c gi\u1EA3i tr\xECnh khi quy\u1EBFt to\xE1n.`);
          }
          const due = kind === "doi_han" ? newDue : o.due_date;
          const fin = db.prepare("SELECT id FROM stages WHERE product_group = ? AND is_final = 1").get(o.product_group);
          const norm = o.team_id && fin ? (db.prepare("SELECT qty_per_shift FROM stage_norms WHERE team_id = ? AND stage_id = ?").get(o.team_id, fin.id) || {}).qty_per_shift : null;
          const remain = Math.max(0, (kind === "bo_sung_lenh" ? qty : newQty) - (kind === "bo_sung_lenh" ? 0 : m.qc_pass));
          if (due) {
            const daysLeft = Math.max(0, C.days(C.today(), due) + 1);
            out.capacity = { remaining: r3(remain), days_left: daysLeft, norm_per_shift: norm || null, capacity: norm ? norm * daysLeft : null };
            if (norm && remain > norm * daysLeft) out.warnings.push(`V\u01B0\u1EE3t n\u0103ng l\u1EF1c: c\xF2n ${r3(remain)} trong ${daysLeft} ng\xE0y, \u0111\u1ECBnh m\u1EE9c ${norm}/ca (\u2248 ${norm * daysLeft}).`);
            if (daysLeft === 0 && remain > 0) out.warnings.push("\u0110\xE3 \u0111\u1EBFn/qu\xE1 h\u1EA1n m\xE0 v\u1EABn c\xF2n s\u1ED1 l\u01B0\u1EE3ng ph\u1EA3i l\xE0m.");
          }
          if (kind === "doi_han") {
            if (!newDue || !isDate(newDue)) out.blockers.push("Ch\u1ECDn ng\xE0y ho\xE0n th\xE0nh m\u1EDBi.");
            else if (o.start_date && newDue < o.start_date) out.blockers.push("H\u1EA1n m\u1EDBi ph\u1EA3i sau ng\xE0y b\u1EAFt \u0111\u1EA7u.");
            if (newDue && o.due_date && newDue > o.due_date) out.warnings.push(o.order_type === "oem" ? `L\u1EC7nh OEM (${o.customer_name || ""}${o.contract_code ? ", " + o.contract_code : ""}): l\xF9i h\u1EA1n c\xF3 th\u1EC3 vi ph\u1EA1m h\u1EE3p \u0111\u1ED3ng \u2014 c\u1EA7n x\xE1c nh\u1EADn v\u1EDBi kh\xE1ch.` : "L\xF9i h\u1EA1n ho\xE0n th\xE0nh: ki\u1EC3m tra \u0111\u01A1n h\xE0ng / k\u1EBF ho\u1EA1ch b\xE1n h\xE0ng li\xEAn quan.");
          }
          out.related = {
            plan: o.plan_line_id ? db.prepare("SELECT p.code, l.decided_qty, l.due_date FROM plan_lines l JOIN production_plans p ON p.id = l.plan_id WHERE l.id = ?").get(o.plan_line_id) || null : null,
            customer: o.order_type === "oem" ? { name: o.customer_name, contract: o.contract_code } : null,
            children: db.prepare("SELECT code, plan_qty, status FROM production_orders WHERE parent_order_id = ?").all(o.id).map((x) => ({ ...x, status_label: C.STATUS[x.status] })),
            requests_open: db.prepare(`SELECT COUNT(*) n FROM material_requests WHERE order_id = ? AND status IN ('cho_kho','dang_ban_giao')`).get(o.id).n
          };
          if (out.related.requests_open) out.warnings.push(`C\xF2n ${out.related.requests_open} y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0 \u0111ang m\u1EDF theo s\u1ED1 c\u0169.`);
          return out;
        }
        function adjInput(b) {
          const kind = b.kind;
          if (!ADJ_KIND[kind]) throw new Denied(400, "BAD_KIND", "Lo\u1EA1i \u0111i\u1EC1u ch\u1EC9nh kh\xF4ng h\u1EE3p l\u1EC7.");
          return { kind, qty: b.qty === "" || b.qty == null ? null : Number(b.qty), newDue: b.new_due || null };
        }
        app.post("/api/production/adjustments/preview", need("view"), (req, res) => {
          try {
            const b = req.body || {}, x = adjInput(b), t = adjTarget(req.ctx, b.target_type, b.target_id);
            res.json({ kind_label: ADJ_KIND[x.kind], ...adjChecks(t, x.kind, x.qty, x.newDue) });
          } catch (e) {
            if (!(e instanceof Denied)) throw e;
            res.status(e.status).json({ error: e.message, code: e.code });
          }
        });
        app.post("/api/production/adjustments", need("submit"), idempotent((req) => {
          const b = req.body || {}, x = adjInput(b), t = adjTarget(req.ctx, b.target_type, b.target_id), reason = String(b.reason || "").trim();
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "\u0110i\u1EC1u ch\u1EC9nh ph\u1EA3i c\xF3 l\xFD do.");
          const ck = adjChecks(t, x.kind, x.qty, x.newDue);
          if (ck.blockers.length) throw new Denied(409, "ADJUST_BLOCKED", ck.blockers.join(" "));
          if (db.prepare(`SELECT 1 FROM qty_adjustments WHERE target_type = ? AND target_id = ? AND status = 'cho_duyet'`).get(t.type, Number(b.target_id))) throw new Denied(409, "PENDING", "\u0110ang c\xF3 m\u1ED9t \u0111\u1EC1 ngh\u1ECB \u0111i\u1EC1u ch\u1EC9nh ch\u1EDD duy\u1EC7t cho \u0111\u1ED1i t\u01B0\u1EE3ng n\xE0y.");
          const code = nextCode(db, "qty_adjustments", "DC");
          const id = db.prepare(`INSERT INTO qty_adjustments (code, target_type, target_id, kind, qty, new_due, reason, before_json, checks_json, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, t.type, Number(b.target_id), x.kind, x.qty, x.newDue, reason, JSON.stringify(ck.current), JSON.stringify(ck), req.ctx.user.id, C.nowIso()).lastInsertRowid;
          audit(db, { user: req.ctx.user, action: "de_nghi_dieu_chinh", objectType: t.type === "order" ? "production_order" : "production_plan", objectCode: t.code, changes: { ma: code, loai: ADJ_KIND[x.kind], so_luong: x.qty, han_moi: x.newDue }, reason, ip: req.ip });
          return { ok: true, id, code, warnings: ck.warnings };
        }));
        app.get("/api/production/adjustments", need("view"), (req, res) => {
          const w = [], p = [];
          if (req.query.status) {
            w.push("a.status = ?");
            p.push(req.query.status);
          }
          if (req.query.target_type && req.query.target_id) {
            w.push("a.target_type = ? AND a.target_id = ?");
            p.push(req.query.target_type, Number(req.query.target_id));
          }
          const rows = db.prepare(`SELECT a.*, u.full_name AS created_by_name, d.full_name AS decided_by_name FROM qty_adjustments a JOIN users u ON u.id = a.created_by LEFT JOIN users d ON d.id = a.decided_by
      ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY a.id DESC LIMIT 200`).all(...p);
          const out = [];
          for (const a of rows) {
            let t;
            try {
              t = adjTarget(req.ctx, a.target_type, a.target_id);
            } catch {
              continue;
            }
            out.push({
              ...a,
              target_code: t.code,
              order_id: a.target_type === "order" ? a.target_id : null,
              kind_label: ADJ_KIND[a.kind],
              checks: JSON.parse(a.checks_json),
              before: JSON.parse(a.before_json),
              result: a.result_json ? JSON.parse(a.result_json) : null,
              can_decide: a.status === "cho_duyet" && can(req.ctx, "approve") && a.created_by !== req.ctx.user.id
            });
          }
          res.json(out);
        });
        app.post("/api/production/adjustments/:id/decide", need("view"), idempotent((req) => {
          const a = db.prepare("SELECT * FROM qty_adjustments WHERE id = ?").get(req.params.id);
          if (!a || a.status !== "cho_duyet") throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 \u0111\u1EC1 ngh\u1ECB \u0111i\u1EC1u ch\u1EC9nh ch\u1EDD duy\u1EC7t.");
          if (!can(req.ctx, "approve")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n duy\u1EC7t \u0111i\u1EC1u ch\u1EC9nh.");
          if (a.created_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVAL", "Ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB \u0111i\u1EC1u ch\u1EC9nh kh\xF4ng t\u1EF1 duy\u1EC7t.");
          const b = req.body || {}, okd = !!b.approve, note = String(b.note || "").trim();
          if (!okd && !note) throw new Denied(400, "REASON_REQUIRED", "Kh\xF4ng duy\u1EC7t ph\u1EA3i ghi l\xFD do.");
          const t = adjTarget(req.ctx, a.target_type, a.target_id);
          let result = null;
          if (okd) {
            const ck = adjChecks(t, a.kind, a.qty, a.new_due);
            if (ck.blockers.length) throw new Denied(409, "ADJUST_BLOCKED", "Kh\xF4ng c\xF2n h\u1EE3p l\u1EC7: " + ck.blockers.join(" "));
            result = applyAdjustment(req.ctx, t, a, ck);
          }
          db.prepare("UPDATE qty_adjustments SET status = ?, decided_by = ?, decided_at = ?, decision_note = ?, result_json = ? WHERE id = ?").run(okd ? "da_duyet" : "tu_choi", req.ctx.user.id, C.nowIso(), note || null, result ? JSON.stringify(result) : null, a.id);
          audit(db, { user: req.ctx.user, action: okd ? "duyet_dieu_chinh" : "tu_choi_dieu_chinh", objectType: t.type === "order" ? "production_order" : "production_plan", objectCode: t.code, changes: { ma: a.code, ket_qua: result }, reason: note || null, ip: req.ip });
          return { ok: true, result };
        }));
        function applyAdjustment(ctx, t, a, ck) {
          if (t.type === "plan_line") {
            const l = t.l;
            if (a.kind === "doi_han") {
              db.prepare("UPDATE plan_lines SET due_date = ? WHERE id = ?").run(a.new_due, l.id);
              return { truoc: { han: l.due_date }, sau: { han: a.new_due } };
            }
            db.prepare("UPDATE plan_lines SET decided_qty = ?, decision_note = ?, decided_by = ? WHERE id = ?").run(ck.new_qty, `\u0110i\u1EC1u ch\u1EC9nh ${a.code}: ${a.reason}`, ctx.user.id, l.id);
            return { truoc: { so_quyet_dinh: l.decided_qty ?? l.need_qty }, sau: { so_quyet_dinh: ck.new_qty } };
          }
          const o = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(t.o.id);
          if (a.kind === "doi_han") {
            db.prepare("UPDATE production_orders SET due_date = ? WHERE id = ?").run(a.new_due, o.id);
            return { truoc: { han: o.due_date }, sau: { han: a.new_due } };
          }
          if (a.kind === "bo_sung_lenh") {
            const r = createOrder(ctx, {
              sku_id: o.sku_id,
              workshop_id: o.workshop_id,
              team_id: o.team_id,
              plan_qty: a.qty,
              start_date: C.today(),
              due_date: a.new_due || o.due_date,
              manager_id: o.manager_id,
              order_type: o.order_type,
              customer_id: o.customer_id,
              contract_code: o.contract_code,
              sop_version: o.sop_version,
              machine_params: o.machine_params,
              note: `B\u1ED5 sung cho ${o.code} (${a.code})`,
              purpose: o.purpose,
              purpose_note: o.purpose_note,
              brand_id: o.brand_id,
              _purpose_checked: true
            }, null);
            db.prepare("UPDATE production_orders SET parent_order_id = ?, approved_by = ? WHERE id = ?").run(o.id, ctx.user.id, r.id);
            const n = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(r.id);
            releaseBrand(n);
            C.setStatus(db, n, "cho_vat_tu", ctx.user, `L\u1EC7nh b\u1ED5 sung theo ${a.code}`);
            return { lenh_bo_sung: r.code, so_luong: a.qty };
          }
          db.prepare("UPDATE production_orders SET plan_qty = ? WHERE id = ?").run(ck.new_qty, o.id);
          audit(db, { user: ctx.user, action: "dieu_chinh_so_luong", objectType: "production_order", objectCode: o.code, changes: { truoc: o.plan_qty, sau: ck.new_qty, theo: a.code }, reason: a.reason });
          const fresh = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(o.id), m = C.orderMetrics(db, fresh);
          if (a.kind === "tang" && fresh.status === "cho_nhap_kho" && m.qc_pass < fresh.plan_qty) C.setStatus(db, fresh, "dang_san_xuat", ctx.user, `B\u1ED5 sung s\u1ED1 l\u01B0\u1EE3ng theo ${a.code}`);
          else C.advance(db, o.id, ctx.user);
          return { truoc: { ke_hoach: o.plan_qty }, sau: { ke_hoach: ck.new_qty } };
        }
        const SHIFTS = ["Ca 1", "Ca 2", "Ca 3", "H\xE0nh ch\xEDnh"];
        function scheduleRows(ctx, q) {
          const s = scope(ctx), w = [s.sql], p = [...s.params];
          const from = q.from || C.today(), to = q.to || new Date(Date.now() + 13 * 864e5).toISOString().slice(0, 10);
          w.push("sc.work_date BETWEEN ? AND ?");
          p.push(from, to);
          if (q.workshop) {
            w.push("o.workshop_id = ?");
            p.push(Number(q.workshop));
          }
          if (q.team) {
            w.push("COALESCE(sc.team_id, o.team_id) = ?");
            p.push(Number(q.team));
          }
          if (q.worker) {
            w.push("sc.worker_id = ?");
            p.push(Number(q.worker));
          }
          if (q.stage) {
            w.push("sc.stage_id = ?");
            p.push(Number(q.stage));
          }
          if (q.order) {
            w.push("o.code LIKE ?");
            p.push(`%${q.order}%`);
          }
          if (q.machine) {
            w.push("LOWER(sc.machine) LIKE ?");
            p.push(`%${String(q.machine).toLowerCase()}%`);
          }
          const rows = db.prepare(`SELECT sc.*, o.code AS order_code, o.workshop_id, o.due_date AS order_due, o.status AS order_status, w.code AS workshop_code, k.name AS sku_name, u.full_name AS worker_name,
        tm.name AS team_name, st.name AS stage_name FROM schedules sc JOIN production_orders o ON o.id = sc.order_id JOIN workshops w ON w.id = o.workshop_id
      JOIN skus k ON k.id = o.sku_id LEFT JOIN users u ON u.id = sc.worker_id LEFT JOIN teams tm ON tm.id = COALESCE(sc.team_id, o.team_id) LEFT JOIN stages st ON st.id = sc.stage_id
      WHERE ${w.join(" AND ")} ORDER BY sc.work_date, sc.shift, o.code`).all(...p);
          return { from, to, rows };
        }
        app.get("/api/production/schedules", need("view"), (req, res) => {
          const { from, to, rows } = scheduleRows(req.ctx, req.query);
          const all = db.prepare("SELECT id, work_date, shift, worker_id, machine FROM schedules WHERE work_date BETWEEN ? AND ?").all(from, to);
          const key = (r, f) => `${r.work_date}|${r.shift}|${f}:${f === "w" ? r.worker_id : (r.machine || "").trim().toLowerCase()}`;
          const cnt = {};
          for (const r of all) {
            if (r.worker_id) cnt[key(r, "w")] = (cnt[key(r, "w")] || 0) + 1;
            if (r.machine) cnt[key(r, "m")] = (cnt[key(r, "m")] || 0) + 1;
          }
          const orders = [...new Set(rows.map((r) => r.order_id))];
          const ords = orders.length ? db.prepare(`SELECT * FROM production_orders WHERE id IN (${orders.join(",")})`).all() : [];
          const mm = C.metricsMap(db, orders), risk = Object.fromEntries(ords.map((o) => [o.id, C.derive(o, mm[o.id]).risk]));
          const norms = Object.fromEntries(db.prepare("SELECT team_id, stage_id, qty_per_shift FROM stage_norms").all().map((n) => [n.team_id + ":" + n.stage_id, n.qty_per_shift]));
          const grp = Object.fromEntries(db.prepare("SELECT id, COALESCE(parent_id, id) g FROM teams").all().map((t) => [t.id, t.g]));
          const normOf = (r) => {
            const t = r.team_id || ords.find((o) => o.id === r.order_id)?.team_id;
            return t ? norms[t + ":" + r.stage_id] ?? norms[grp[t] + ":" + r.stage_id] : void 0;
          };
          const items = rows.map((r) => ({ ...r, norm: normOf(r) ?? null, conflicts: [
            r.planned_qty && normOf(r) && r.planned_qty > normOf(r) ? `V\u01B0\u1EE3t \u0111\u1ECBnh m\u1EE9c (${normOf(r)}/ca)` : null,
            r.worker_id && cnt[key(r, "w")] > 1 ? "Tr\xF9ng ng\u01B0\u1EDDi c\xF9ng ca" : null,
            r.machine && cnt[key(r, "m")] > 1 ? "Tr\xF9ng m\xE1y c\xF9ng ca" : null,
            !r.worker_id && !r.team_id ? "Thi\u1EBFu nh\xE2n s\u1EF1" : null,
            r.order_due && r.work_date > r.order_due ? "Sau h\u1EA1n l\u1EC7nh" : null,
            risk[r.order_id] ? "Nguy c\u01A1 ch\u1EADm" : null
          ].filter(Boolean) }));
          res.json({ from, to, items, history: db.prepare(`SELECT c.*, u.full_name AS changed_by_name FROM schedule_changes c JOIN users u ON u.id = c.changed_by WHERE c.schedule_id IN (${items.map((i) => i.id).join(",") || 0}) ORDER BY c.id DESC`).all() });
        });
        function checkSchedule(ctx, o, b) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(b.work_date || "") || !SHIFTS.includes(b.shift)) throw new Denied(400, "BAD_INPUT", "Ng\xE0y ho\u1EB7c ca kh\xF4ng h\u1EE3p l\u1EC7.");
          const team = Number(b.team_id) ? teamInOrder(ctx, Number(b.team_id), o) : o.team_id ? db.prepare("SELECT * FROM teams WHERE id = ?").get(o.team_id) : null;
          if (b.stage_id && !db.prepare("SELECT 1 FROM stages WHERE id = ? AND product_group = ?").get(b.stage_id, o.product_group)) throw new Denied(400, "BAD_STAGE", "C\xF4ng \u0111o\u1EA1n kh\xF4ng thu\u1ED9c nh\xF3m s\u1EA3n ph\u1EA9m c\u1EE7a l\u1EC7nh.");
          return team;
        }
        app.post("/api/production/schedules", need("submit"), idempotent((req) => {
          const b = req.body || {}, o = loadOrder(req.ctx, b.order_id);
          if (C.DONE.includes(o.status)) throw new Denied(409, "INVALID_STATE", "L\u1EC7nh \u0111\xE3 k\u1EBFt th\xFAc.");
          const team = checkSchedule(req.ctx, o, b);
          const r = db.prepare("INSERT INTO schedules (order_id, work_date, shift, machine, worker_id, planned_qty, created_by, team_id, stage_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(o.id, b.work_date, b.shift, b.machine || null, Number(b.worker_id) || null, num(b.planned_qty), req.ctx.user.id, team ? team.id : null, Number(b.stage_id) || null);
          audit(db, { user: req.ctx.user, action: "xep_lich", objectType: "production_order", objectCode: o.code, changes: { ngay: b.work_date, ca: b.shift, to: team ? team.code : null, may: b.machine || null, nguoi: b.worker_id || null }, ip: req.ip });
          return { ok: true, id: r.lastInsertRowid };
        }));
        app.post("/api/production/schedules/:id/change", need("submit"), idempotent((req) => {
          const sc = db.prepare("SELECT * FROM schedules WHERE id = ?").get(req.params.id);
          if (!sc) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y l\u1ECBch.");
          const o = loadOrder(req.ctx, sc.order_id), b = { ...sc, ...req.body || {} }, reason = String((req.body || {}).reason || "").trim();
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Thay \u0111\u1ED5i l\u1ECBch ph\u1EA3i ghi l\xFD do.");
          const team = checkSchedule(req.ctx, o, b);
          const after = { work_date: b.work_date, shift: b.shift, machine: b.machine || null, worker_id: Number(b.worker_id) || null, planned_qty: num(b.planned_qty), team_id: team ? team.id : null, stage_id: Number(b.stage_id) || null };
          const before = Object.fromEntries(Object.keys(after).map((k) => [k, sc[k]]));
          db.prepare(`UPDATE schedules SET ${Object.keys(after).map((k) => k + " = ?").join(", ")} WHERE id = ?`).run(...Object.values(after), sc.id);
          db.prepare("INSERT INTO schedule_changes (schedule_id, before, after, reason, changed_by, at) VALUES (?, ?, ?, ?, ?, ?)").run(sc.id, JSON.stringify(before), JSON.stringify(after), reason, req.ctx.user.id, C.nowIso());
          audit(db, { user: req.ctx.user, action: "doi_lich", objectType: "production_order", objectCode: o.code, changes: { truoc: before, sau: after }, reason, ip: req.ip });
          return { ok: true };
        }));
        function createRequest(ctx, b, ip) {
          if (!can(ctx, "submit")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n l\u1EADp y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0.");
          const o = loadOrder(ctx, b.order_id);
          if (!["cho_vat_tu", "da_cap_vat_tu", "dang_san_xuat"].includes(o.status)) throw new Denied(409, "INVALID_STATE", `L\u1EC7nh ${o.code} ch\u01B0a \u0111\u01B0\u1EE3c duy\u1EC7t ho\u1EB7c \u0111\xE3 k\u1EBFt th\xFAc.`);
          const wh = Number(b.warehouse_id) || (db.prepare("SELECT warehouse_id FROM workshops WHERE id = ?").get(o.workshop_id) || {}).warehouse_id || (db.prepare(`SELECT id FROM warehouses WHERE active = 1 AND function = 'vat_tu' AND (workshop_id = ? OR workshop_id IS NULL) ORDER BY id LIMIT 1`).get(o.workshop_id) || {}).id;
          if (!wh) throw new Denied(400, "NO_WAREHOUSE", "Ch\u01B0a c\xF3 kho v\u1EADt t\u01B0 s\u1EA3n xu\u1EA5t \u0111\u1EC3 c\u1EA5p.");
          const recv = Number(b.receiver_id) || ctx.user.id;
          if (recv !== ctx.user.id) {
            const ok = db.prepare("SELECT 1 FROM users WHERE id = ? AND active = 1").get(recv);
            const inGroup = o.team_id ? db.prepare("SELECT leader_id FROM teams WHERE id = ?").get(o.team_id).leader_id === recv || myTeams(recv).includes(o.team_id) : true;
            if (!ok || !inGroup) throw new Denied(400, "BAD_RECEIVER", "Ng\u01B0\u1EDDi nh\u1EADn v\u1EADt t\u01B0 ph\u1EA3i l\xE0 qu\u1EA3n l\xFD ho\u1EB7c nh\xE2n vi\xEAn c\u1EE7a nh\xF3m s\u1EA3n xu\u1EA5t th\u1EF1c hi\u1EC7n l\u1EC7nh.");
          }
          let lines = Array.isArray(b.lines) && b.lines.length ? b.lines.map((l) => ({ material_id: Number(l.material_id), qty: Number(l.qty) })) : null;
          if (!lines) {
            const issued = C.materialIssued(db, o.id);
            const forPack = b.purpose === "dong_goi";
            lines = C.materialNeeds(db, o).filter((n) => forPack ? n.basis === "hop" : n.basis !== "hop").map((n) => ({ material_id: n.material_id, qty: Math.max(0, n.need - ((issued[n.material_id] || {}).received || 0) - ((issued[n.material_id] || {}).pending || 0)) })).filter((l) => l.qty > 0);
          }
          lines = lines.filter((l) => l.qty > 0);
          if (!lines.length) throw new Denied(409, "NOTHING_TO_REQUEST", `L\u1EC7nh ${o.code} \u0111\xE3 \u0111\u1EE7 v\u1EADt t\u01B0 theo \u0111\u1ECBnh m\u1EE9c.`);
          const code = nextCode(db, "material_requests", "YCVT");
          if (b.stage_id && !db.prepare("SELECT 1 FROM stages WHERE id = ? AND product_group = ?").get(b.stage_id, o.product_group)) throw new Denied(400, "BAD_STAGE", "C\xF4ng \u0111o\u1EA1n kh\xF4ng thu\u1ED9c nh\xF3m s\u1EA3n ph\u1EA9m c\u1EE7a l\u1EC7nh.");
          const rid = db.prepare("INSERT INTO material_requests (code, order_id, warehouse_id, note, created_by, created_at, stage_id, team_id, receiver_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(code, o.id, wh, b.note || null, ctx.user.id, C.nowIso(), Number(b.stage_id) || null, o.team_id || null, recv).lastInsertRowid;
          for (const l of lines) db.prepare("INSERT INTO material_request_lines (request_id, material_id, requested_qty) VALUES (?, ?, ?)").run(rid, l.material_id, l.qty);
          audit(db, { user: ctx.user, action: "tao_chung_tu", objectType: "material_request", objectCode: code, changes: { lenh: o.code, so_dong: lines.length }, ip });
          return { request_id: rid, code };
        }
        app.post("/api/production/material-requests", need("submit"), idempotent((req) => ({ ok: true, ...createRequest(req.ctx, req.body || {}, req.ip) })));
        app.get("/api/production/material-requests", need("view"), (req, res) => {
          const s = scope(req.ctx);
          const own = req.ctx.ownOnly ? ` OR q.created_by = ${Number(req.ctx.user.id)}` : "";
          const f = [], fp = [];
          if (req.query.team) {
            f.push("o.team_id = ?");
            fp.push(Number(req.query.team));
          }
          if (req.query.status) {
            f.push("q.status = ?");
            fp.push(req.query.status);
          }
          if (req.query.order) {
            f.push("o.code LIKE ?");
            fp.push(`%${req.query.order}%`);
          }
          const rows = db.prepare(`SELECT q.*, o.code AS order_code, k.name AS sku_name, w.code AS warehouse_code, u.full_name AS created_by_name, rv.full_name AS receiver_name, st.name AS stage_name, tm.name AS team_name FROM material_requests q LEFT JOIN users rv ON rv.id = COALESCE(q.receiver_id, q.created_by)
      JOIN production_orders o ON o.id = q.order_id JOIN skus k ON k.id = o.sku_id JOIN warehouses w ON w.id = q.warehouse_id JOIN users u ON u.id = q.created_by
      LEFT JOIN stages st ON st.id = q.stage_id LEFT JOIN teams tm ON tm.id = o.team_id
      WHERE (${s.sql}${own}) ${f.length ? "AND " + f.join(" AND ") : ""} ORDER BY q.id DESC LIMIT 300`).all(...s.params, ...fp);
          const lines = rows.length ? db.prepare(`SELECT l.*, m.code AS material_code, m.name AS material_name, m.unit, s.code AS move_code, s.status AS move_status, s.received_qty, s.lot_no, s.discrepancy_qty, s.discrepancy_status, s.receiver_id, s.quantity AS issued_qty
      FROM material_request_lines l JOIN materials m ON m.id = l.material_id LEFT JOIN stock_moves s ON s.id = l.move_id WHERE l.request_id IN (${rows.map((r) => r.id).join(",")})`).all() : [];
          const OKS = ["da_ky_nhan", "nhan_thieu"];
          res.json(rows.map((r) => {
            const ls = lines.filter((l) => l.request_id === r.id).map((l) => ({ ...l, can_receive: l.move_status === "cho_ky_nhan" && l.receiver_id === req.ctx.user.id }));
            const sum = (f2) => Math.round(ls.reduce((a, l) => a + (f2(l) || 0), 0) * 1e3) / 1e3;
            const totals = {
              requested: sum((l) => l.requested_qty),
              issued: sum((l) => l.move_status && l.move_status !== "tu_choi" ? l.issued_qty : 0),
              in_transit: sum((l) => l.move_status === "cho_ky_nhan" ? l.issued_qty : 0),
              received: sum((l) => OKS.includes(l.move_status) ? l.received_qty ?? l.issued_qty : 0),
              diff: sum((l) => l.discrepancy_qty)
            };
            return { ...r, lines: ls, totals, can_issue: r.status === "cho_kho" && can(req.ctx, "stock") && r.created_by !== req.ctx.user.id && (r.receiver_id || r.created_by) !== req.ctx.user.id && (!req.ctx.warehouseId || r.warehouse_id === req.ctx.warehouseId) };
          }));
        });
        app.post("/api/production/material-requests/:id/issue", need("stock"), idempotent((req) => {
          const q = db.prepare("SELECT * FROM material_requests WHERE id = ?").get(req.params.id);
          if (!q) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y y\xEAu c\u1EA7u.");
          const wh = db.prepare("SELECT * FROM warehouses WHERE id = ?").get(q.warehouse_id);
          if (req.ctx.workshopId && wh.workshop_id !== req.ctx.workshopId || req.ctx.warehouseId && wh.id !== req.ctx.warehouseId) throw new Denied(404, "NOT_FOUND", "Y\xEAu c\u1EA7u ngo\xE0i ph\u1EA1m vi kho \u0111\u01B0\u1EE3c c\u1EA5p.");
          if (q.status !== "cho_kho") throw new Denied(409, "INVALID_STATE", "Y\xEAu c\u1EA7u \u0111\xE3 \u0111\u01B0\u1EE3c x\u1EED l\xFD.");
          const receiver = q.receiver_id || q.created_by;
          if (q.created_by === req.ctx.user.id || receiver === req.ctx.user.id) throw new Denied(403, "SOD_SAME_PERSON", "Ng\u01B0\u1EDDi l\u1EADp/nh\u1EADn v\u1EADt t\u01B0 kh\xF4ng t\u1EF1 giao v\u1EADt t\u01B0 cho m\xECnh.");
          const o = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(q.order_id);
          const p = db.prepare("SELECT locked FROM periods WHERE period = ?").get(C.today().slice(0, 7));
          if (p && p.locked) throw new Denied(423, "PERIOD_LOCKED", "K\u1EF3 hi\u1EC7n t\u1EA1i \u0111\xE3 kh\xF3a.");
          if (!p) db.prepare("INSERT INTO periods (period, locked) VALUES (?, 0)").run(C.today().slice(0, 7));
          const qtyBy = Object.fromEntries(((req.body || {}).lines || []).map((l) => [Number(l.line_id), Number(l.qty)]));
          const lotBy = Object.fromEntries(((req.body || {}).lines || []).map((l) => [Number(l.line_id), l.lot_no ? String(l.lot_no).slice(0, 40) : null]));
          const lines = db.prepare("SELECT l.*, m.code, m.unit, m.unit_price FROM material_request_lines l JOIN materials m ON m.id = l.material_id WHERE l.request_id = ?").all(q.id);
          const made = [];
          for (const l of lines) {
            const qty = qtyBy[l.id] != null ? qtyBy[l.id] : l.requested_qty;
            if (!(qty > 0)) continue;
            const bal = balanceOf(db, q.warehouse_id, l.material_id);
            if (bal.available < qty) throw new Denied(409, "INSUFFICIENT_STOCK", `Kh\xF4ng \u0111\u1EE7 t\u1ED3n kh\u1EA3 d\u1EE5ng ${l.code}: c\xF2n ${bal.available} ${l.unit}, y\xEAu c\u1EA7u ${qty}.`);
            const code = nextCode(db, "stock_moves", "PX");
            const mid = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, note, created_by, receiver_id, created_at, order_id, lot_no)
        VALUES (?, 'xuat', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, q.warehouse_id, l.material_id, qty, l.unit_price, C.today().slice(0, 7), o.code, `C\u1EA5p theo ${q.code}`, req.ctx.user.id, receiver, C.nowIso(), o.id, lotBy[l.id] || null).lastInsertRowid;
            require_iqc().allocate(db, mid);
            db.prepare("UPDATE material_request_lines SET move_id = ? WHERE id = ?").run(mid, l.id);
            made.push(code);
          }
          if (!made.length) throw new Denied(400, "NOTHING_ISSUED", "Kh\xF4ng c\xF3 d\xF2ng n\xE0o \u0111\u01B0\u1EE3c giao.");
          db.prepare(`UPDATE material_requests SET status = 'dang_ban_giao', issued_by = ? WHERE id = ?`).run(req.ctx.user.id, q.id);
          audit(db, { user: req.ctx.user, action: "giao_vat_tu", objectType: "material_request", objectCode: q.code, changes: { phieu: made }, ip: req.ip });
          return { ok: true, moves: made };
        }));
        app.get("/api/production/assignments", need("view"), (req, res) => {
          const s = scope(req.ctx), f = [], fp = [];
          const u = Number(req.ctx.user.id);
          const own = req.ctx.ownOnly ? ` OR t.assignee_id = ${u} OR t.co_workers LIKE '%,${u},%'` : "";
          if (req.query.workshop) {
            f.push("o.workshop_id = ?");
            fp.push(Number(req.query.workshop));
          }
          if (req.query.team) {
            f.push("t.team_id = ?");
            fp.push(Number(req.query.team));
          }
          if (req.query.worker) {
            f.push(`(t.assignee_id = ? OR t.co_workers LIKE ?)`);
            fp.push(Number(req.query.worker), `%,${Number(req.query.worker)},%`);
          }
          if (req.query.stage) {
            f.push("t.stage_id = ?");
            fp.push(Number(req.query.stage));
          }
          const rows = db.prepare(`SELECT t.*, o.code AS order_code, k.name AS sku_name, st.name AS stage_name, a.full_name AS assignee_name, g.full_name AS assigned_by_name, tm.name AS team_name, q.code AS material_request_code
      FROM tasks t JOIN production_orders o ON o.id = t.order_id JOIN skus k ON k.id = o.sku_id LEFT JOIN stages st ON st.id = t.stage_id LEFT JOIN teams tm ON tm.id = t.team_id
      LEFT JOIN material_requests q ON q.id = t.material_request_id
      JOIN users a ON a.id = t.assignee_id JOIN users g ON g.id = t.assigned_by WHERE t.order_id IS NOT NULL AND (${s.sql}${own}) ${f.length ? "AND " + f.join(" AND ") : ""} ORDER BY t.id DESC LIMIT 300`).all(...s.params, ...fp);
          const names = Object.fromEntries(db.prepare("SELECT id, full_name FROM users").all().map((x) => [x.id, x.full_name]));
          res.json(rows.map((t) => ({ ...t, co_worker_names: String(t.co_workers || "").split(",").filter(Boolean).map((i) => names[i]).filter(Boolean), can_sign: t.status === "cho_ky_nhan" && t.assignee_id === req.ctx.user.id })));
        });
        app.post("/api/production/assignments", need("submit"), idempotent((req) => {
          const b = req.body || {}, o = loadOrder(req.ctx, b.order_id);
          if (!["da_cap_vat_tu", "dang_san_xuat"].includes(o.status)) throw new Denied(409, "INVALID_STATE", "Ch\u1EC9 ph\xE2n c\xF4ng khi l\u1EC7nh \u0111\xE3 c\xF3 v\u1EADt t\u01B0 ho\u1EB7c \u0111ang s\u1EA3n xu\u1EA5t.");
          const st = db.prepare("SELECT * FROM stages WHERE id = ? AND product_group = ?").get(b.stage_id, o.product_group);
          if (!st) throw new Denied(400, "BAD_STAGE", "C\xF4ng \u0111o\u1EA1n kh\xF4ng thu\u1ED9c nh\xF3m s\u1EA3n ph\u1EA9m c\u1EE7a l\u1EC7nh.");
          const team = teamInOrder(req.ctx, Number(b.team_id) || null, o) || (o.team_id ? db.prepare("SELECT * FROM teams WHERE id = ?").get(o.team_id) : null);
          const mainId = Number(b.assignee_id) || team && team.leader_id;
          const u = mainId && db.prepare("SELECT * FROM users WHERE id = ? AND active = 1").get(mainId);
          if (!u) throw new Denied(400, "BAD_USER", "Ph\u1EA3i ch\u1ECDn nh\xE2n vi\xEAn ho\u1EB7c t\u1ED5 c\xF3 t\u1ED5 tr\u01B0\u1EDFng l\xE0m ng\u01B0\u1EDDi ph\u1EE5 tr\xE1ch ch\xEDnh.");
          const co = [...new Set((Array.isArray(b.co_workers) ? b.co_workers : []).map(Number).filter((x) => x && x !== u.id))];
          for (const c of co) if (!db.prepare("SELECT 1 FROM users WHERE id = ? AND active = 1").get(c)) throw new Denied(400, "BAD_USER", "Ng\u01B0\u1EDDi ph\u1ED1i h\u1EE3p kh\xF4ng h\u1EE3p l\u1EC7.");
          let mr = null;
          if (b.material_request_id) {
            mr = db.prepare("SELECT * FROM material_requests WHERE id = ? AND order_id = ?").get(b.material_request_id, o.id);
            if (!mr) throw new Denied(400, "BAD_REQUEST_LINK", "Phi\u1EBFu c\u1EA5p v\u1EADt t\u01B0 kh\xF4ng thu\u1ED9c l\u1EC7nh n\xE0y.");
          }
          const code = nextCode(db, "tasks", "PC");
          db.prepare(`INSERT INTO tasks (code, title, workshop_id, assigned_by, assignee_id, order_id, stage_id, machine, target_qty, due_date, created_at, team_id, co_workers, sop_ref, video_url, qc_standard, skill_note, material_request_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
            code,
            `${st.name} \u2013 ${o.code}`,
            o.workshop_id,
            req.ctx.user.id,
            u.id,
            o.id,
            st.id,
            b.machine || null,
            num(b.target_qty),
            b.due_date || o.due_date,
            C.nowIso(),
            team ? team.id : null,
            co.length ? "," + co.join(",") + "," : null,
            b.sop_ref || o.sop_version || null,
            b.video_url || null,
            b.qc_standard || null,
            b.skill_note || null,
            mr ? mr.id : null
          );
          audit(db, { user: req.ctx.user, action: "giao_viec", objectType: "production_order", objectCode: o.code, changes: { ma: code, cong_doan: st.name, to: team ? team.code : null, phu_trach: u.username, phoi_hop: co, san_luong: num(b.target_qty) }, ip: req.ip });
          return { ok: true, code };
        }));
        app.get("/api/production/reports", need("view"), (req, res) => {
          const s = scope(req.ctx), f = [], fp = [];
          const own = req.ctx.ownOnly ? ` OR r.reported_by = ${Number(req.ctx.user.id)}` : "";
          if (req.query.workshop) {
            f.push("o.workshop_id = ?");
            fp.push(Number(req.query.workshop));
          }
          if (req.query.team) {
            f.push("r.team_id = ?");
            fp.push(Number(req.query.team));
          }
          if (req.query.worker) {
            f.push("r.reported_by = ?");
            fp.push(Number(req.query.worker));
          }
          if (req.query.stage) {
            f.push("r.stage_id = ?");
            fp.push(Number(req.query.stage));
          }
          if (req.query.status) {
            f.push("r.status = ?");
            fp.push(req.query.status);
          }
          if (req.query.from) {
            f.push("r.work_date >= ?");
            fp.push(req.query.from);
          }
          if (req.query.to) {
            f.push("r.work_date <= ?");
            fp.push(req.query.to);
          }
          res.json(db.prepare(`SELECT r.*, o.code AS order_code, k.name AS sku_name, k.unit, st.name AS stage_name, st.is_final, u.full_name AS reported_by_name, a.full_name AS accepted_by_name,
        tm.name AS team_name, il.code AS input_lot_code
      FROM production_reports r JOIN production_orders o ON o.id = r.order_id JOIN skus k ON k.id = o.sku_id LEFT JOIN stages st ON st.id = r.stage_id LEFT JOIN teams tm ON tm.id = r.team_id
      LEFT JOIN wip_lots il ON il.id = r.input_lot_id
      JOIN users u ON u.id = r.reported_by LEFT JOIN users a ON a.id = r.accepted_by WHERE r.order_id IS NOT NULL AND (${s.sql}${own}) ${f.length ? "AND " + f.join(" AND ") : ""} ORDER BY r.id DESC LIMIT 300`).all(...s.params, ...fp).map((r) => ({ ...r, can_accept: r.status === "cho_nghiem_thu" && can(req.ctx, "accept") && r.reported_by !== req.ctx.user.id })));
        });
        app.get("/api/production/report-form", need("view"), (req, res) => {
          let o;
          try {
            o = loadOrder(req.ctx, req.query.order_id);
          } catch (e) {
            return res.status(e.status).json({ error: e.message });
          }
          const V = require_v27(), led = V.ledger(db, o.id, req.ctx.user.id);
          const task = db.prepare("SELECT target_qty AS qty FROM tasks WHERE order_id = ? AND (assignee_id = ? OR co_workers LIKE ?) AND (stage_id = ? OR stage_id IS NULL) ORDER BY id DESC LIMIT 1").get(o.id, req.ctx.user.id, `%,${req.ctx.user.id},%`, Number(req.query.stage_id) || 0);
          res.json({ assigned_qty: task ? task.qty : null, unit: o.unit, materials: V.stageNorms(db, o, Number(req.query.stage_id)).map((nm) => ({ material_id: nm.material_id, code: nm.code, name: nm.name, unit: nm.unit, per_set: nm.qty_per_unit, loss_rate: nm.loss_rate, balance: (led[nm.material_id] || {}).balance || 0 })) });
        });
        app.post("/api/production/reports", need("create"), idempotent((req) => {
          if (req.body && (req.body.boxes_done || req.body.loose_sets) && (req.body.qty_done == null || req.body.qty_done === "")) {
            const o0 = db.prepare("SELECT pack_spec_id FROM production_orders WHERE id = ?").get(Number(req.body.order_id));
            const size = o0 && o0.pack_spec_id ? db.prepare("SELECT sets_per_pack FROM pack_specs WHERE id = ?").get(o0.pack_spec_id).sets_per_pack : null;
            if (!size) throw new Denied(400, "NO_PACK_SPEC", "L\u1EC7nh n\xE0y kh\xF4ng \u0111\xF3ng h\u1ED9p, h\xE3y nh\u1EADp s\u1ED1 l\u01B0\u1EE3ng th\u1EF1c hi\u1EC7n.");
            const bx = Number(req.body.boxes_done || 0), ls = Number(req.body.loose_sets || 0);
            if (!(bx >= 0) || Math.floor(bx) !== bx || !(ls >= 0)) throw new Denied(400, "BAD_QTY", "S\u1ED1 h\u1ED9p ph\u1EA3i l\xE0 s\u1ED1 nguy\xEAn, b\u1ED9 l\u1EBB kh\xF4ng \xE2m.");
            req.body.qty_done = bx * size + ls;
          }
          const b = req.body || {}, o = loadOrder(req.ctx, b.order_id);
          if (!["da_cap_vat_tu", "dang_san_xuat"].includes(o.status)) throw new Denied(409, "INVALID_STATE", `L\u1EC7nh ${o.code} kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i nh\u1EADn b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng.`);
          const st = db.prepare("SELECT * FROM stages WHERE id = ? AND product_group = ?").get(b.stage_id, o.product_group);
          if (!st) throw new Denied(400, "BAD_STAGE", "C\xF4ng \u0111o\u1EA1n kh\xF4ng thu\u1ED9c nh\xF3m s\u1EA3n ph\u1EA9m c\u1EE7a l\u1EC7nh.");
          const done = Number(b.qty_done), wip = Number(b.qty_wip || 0), def = Number(b.qty_defect || 0), rew = Number(b.qty_rework || 0);
          if (!(done >= 0) || !(wip >= 0) || !(def >= 0) || !(rew >= 0) || done + wip + def + rew <= 0) throw new Denied(400, "BAD_QTY", "S\u1ED1 l\u01B0\u1EE3ng kh\xF4ng h\u1EE3p l\u1EC7.");
          const held = b.material_held == null || b.material_held === "" ? null : Number(b.material_held);
          if (held != null && !(held >= 0)) throw new Denied(400, "BAD_QTY", "V\u1EADt t\u01B0 c\xF2n gi\u1EEF kh\xF4ng h\u1EE3p l\u1EC7.");
          const task = db.prepare("SELECT team_id FROM tasks WHERE order_id = ? AND (assignee_id = ? OR co_workers LIKE ?) AND team_id IS NOT NULL ORDER BY (stage_id = ?) DESC, id DESC LIMIT 1").get(o.id, req.ctx.user.id, `%,${req.ctx.user.id},%`, st.id);
          const tid = Number(b.team_id) || task && task.team_id || o.team_id || null;
          const team = tid ? Number(b.team_id) ? teamInOrder(req.ctx, tid, o) : db.prepare("SELECT * FROM teams WHERE id = ?").get(tid) : null;
          let lot = null, input = null;
          if (b.input_lot_id) {
            input = Number(b.qty_input);
            lot = db.prepare("SELECT l.*, s.seq FROM wip_lots l JOIN stages s ON s.id = l.stage_id WHERE l.id = ?").get(b.input_lot_id);
            if (!lot || lot.order_id !== o.id) throw new Denied(400, "BAD_LOT", "L\xF4 \u0111\u1EA7u v\xE0o kh\xF4ng thu\u1ED9c l\u1EC7nh n\xE0y.");
            if (lot.status !== "ton" || lot.qc_status !== "dat") throw new Denied(409, "LOT_NOT_AVAILABLE", `L\xF4 ${lot.code} kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i \u0111\u1EA1t, s\u1EB5n s\xE0ng cho c\xF4ng \u0111o\u1EA1n sau.`);
            if (lot.seq >= st.seq) throw new Denied(400, "BAD_LOT", "L\xF4 \u0111\u1EA7u v\xE0o ph\u1EA3i thu\u1ED9c c\xF4ng \u0111o\u1EA1n tr\u01B0\u1EDBc.");
            if (lot.next_stage_id && lot.next_stage_id !== st.id) throw new Denied(400, "BAD_LOT", `L\xF4 ${lot.code} \u0111\xE3 \u0111\u01B0\u1EE3c b\xE0n giao cho c\xF4ng \u0111o\u1EA1n kh\xE1c.`);
            if (!(input > 0) || input > lot.qty) throw new Denied(409, "OVER_LOT", `S\u1ED1 \u0111\u1EA7u v\xE0o v\u01B0\u1EE3t t\u1ED3n l\xF4 ${lot.code}: c\xF2n ${lot.qty}.`);
            if (req.ctx.ownOnly && lot.holder_id !== req.ctx.user.id && !myTeams(req.ctx.user.id).includes(lot.team_id)) throw new Denied(403, "NOT_HOLDER", "Ch\u1EC9 d\xF9ng l\xF4 do m\xECnh ho\u1EB7c t\u1ED5 m\xECnh \u0111ang gi\u1EEF.");
          }
          const code = nextCode(db, "production_reports", "BCSL");
          db.prepare(`INSERT INTO production_reports (code, order_code, quantity, workshop_id, reported_by, order_id, stage_id, work_date, shift, qty_wip, qty_defect, qty_rework, note, created_at, team_id, qty_input, input_lot_id, material_held)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
            code,
            o.code,
            done,
            o.workshop_id,
            req.ctx.user.id,
            o.id,
            st.id,
            b.work_date || C.today(),
            b.shift || null,
            wip,
            def,
            rew,
            b.note || null,
            C.nowIso(),
            team ? team.id : null,
            input,
            lot ? lot.id : null,
            held
          );
          if (lot) W.consume(db, lot, input, code, req.ctx.user);
          const rep = db.prepare("SELECT * FROM production_reports WHERE code = ?").get(code);
          const assigned = b.assigned_qty == null || b.assigned_qty === "" ? null : Number(b.assigned_qty);
          if (assigned != null && !(assigned >= 0)) throw new Denied(400, "BAD_QTY", "S\u1ED1 \u0111\u01B0\u1EE3c giao kh\xF4ng h\u1EE3p l\u1EC7.");
          db.prepare("UPDATE production_reports SET assigned_qty = ?, diff_note = ?, boxes_done = ?, loose_sets = ? WHERE id = ?").run(assigned, b.diff_note || null, b.boxes_done ? Number(b.boxes_done) : null, b.loose_sets ? Number(b.loose_sets) : null, rep.id);
          const mats = require_v27().recordReportMaterials(db, rep, o, Array.isArray(b.materials) ? b.materials : null, req.ctx.user, b.diff_note);
          audit(db, { user: req.ctx.user, action: "bao_cao_san_luong", objectType: "production_order", objectCode: o.code, changes: { cong_doan: st.name, to: team ? team.code : null, dau_vao: input, lo: lot ? lot.code : null, thuc_hien: done, ban_thanh_pham: wip, loi: def, lam_lai: rew }, ip: req.ip });
          C.advance(db, o.id, req.ctx.user);
          return { ok: true, code, materials: mats.lines };
        }));
        function createReceipt(ctx, b, ip) {
          if (!can(ctx, "submit")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho.");
          const o = loadOrder(ctx, b.order_id);
          if (!["dang_san_xuat", "cho_qc", "cho_nhap_kho"].includes(o.status)) throw new Denied(409, "INVALID_STATE", `L\u1EC7nh ${o.code} kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho.`);
          const m = C.orderMetrics(db, o);
          let qty = Number(b.qty), packs = null, packList = [];
          if (o.pack_spec_id) {
            const ids = Array.isArray(b.packing_ids) && b.packing_ids.length ? b.packing_ids.map(Number) : db.prepare(`SELECT id FROM packings WHERE order_id = ? AND status = 'cho_nhap' ORDER BY id`).all(o.id).map((x) => x.id);
            packList = ids.map((i) => db.prepare(`SELECT * FROM packings WHERE id = ? AND order_id = ? AND status = 'cho_nhap'`).get(i, o.id));
            if (!packList.length || packList.some((x) => !x)) throw new Denied(409, "NO_PACKING", "Ch\u01B0a c\xF3 phi\u1EBFu \u0111\xF3ng h\u1ED9p ch\u1EDD nh\u1EADp kho (b\u1ED9 \u0111\u1EA1t QC ph\u1EA3i \u0111\xF3ng h\u1ED9p tr\u01B0\u1EDBc).");
            const bad = require_labor_core().packingIncluded(o.product_group) ? packList.find((x) => x.partial_sets > 0) : null;
            if (bad) throw new Denied(409, "PARTIAL_BOX_NOT_ALLOWED", `Phi\u1EBFu ${bad.code} c\xF3 h\u1ED9p ch\u01B0a \u0111\u1EE7 b\u1ED9 (${bad.partial_sets} b\u1ED9 l\u1EBB). Th\u1EBBo ch\u1EC9 nh\u1EADp kho h\u1ED9p \u0111\u1EE7 b\u1ED9: h\u1EE7y phi\u1EBFu n\xE0y \u0111\u1EC3 b\u1ED9 l\u1EBB tr\u1EDF v\u1EC1 ch\u1EDD gh\xE9p h\u1ED9p.`);
            qty = packList.reduce((a, x) => a + x.sets_total, 0);
            packs = packList.reduce((a, x) => a + x.boxes_full + (x.partial_sets > 0 ? 1 : 0), 0);
          } else {
            if (!(qty > 0)) throw new Denied(400, "BAD_QTY", "S\u1ED1 l\u01B0\u1EE3ng \u0111\u1EC1 ngh\u1ECB nh\u1EADp ph\u1EA3i l\u1EDBn h\u01A1n 0.");
            if (qty > m.can_request_import) throw new Denied(409, "OVER_QC", `Ch\u1EC9 \u0111\u1EC1 ngh\u1ECB nh\u1EADp h\xE0ng \u0111\u1EA1t QC ch\u01B0a nh\u1EADp: t\u1ED1i \u0111a ${m.can_request_import}.`);
          }
          const whOf = (fn) => (db.prepare(`SELECT id FROM warehouses WHERE active = 1 AND function = ? AND (workshop_id = ? OR workshop_id IS NULL) ORDER BY id LIMIT 1`).get(fn, o.workshop_id) || {}).id;
          const wh = Number(b.warehouse_id) || o.order_type === "oem" && whOf("oem") || whOf("thanh_pham") || (db.prepare("SELECT warehouse_id FROM workshops WHERE id = ?").get(o.workshop_id) || {}).warehouse_id;
          if (!wh) throw new Denied(400, "NO_WAREHOUSE", "Ch\u01B0a c\xF3 kho th\xE0nh ph\u1EA9m \u0111\u1EC3 nh\u1EADn h\xE0ng.");
          const code = nextCode(db, "fg_receipts", "NTP");
          const rid = db.prepare("INSERT INTO fg_receipts (code, order_id, warehouse_id, requested_qty, requested_by, created_at, packs_requested, pack_spec_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(code, o.id, wh, qty, ctx.user.id, C.nowIso(), packs, o.pack_spec_id || null).lastInsertRowid;
          for (const x of packList) db.prepare(`UPDATE packings SET status = 'da_de_nghi', receipt_id = ? WHERE id = ?`).run(rid, x.id);
          audit(db, { user: ctx.user, action: "tao_chung_tu", objectType: "fg_receipt", objectCode: code, changes: { lenh: o.code, so_luong: qty, oem: o.order_type === "oem" ? o.customer_name : null }, ip });
          return { code };
        }
        app.post("/api/production/fg-receipts", need("submit"), idempotent((req) => ({ ok: true, ...createReceipt(req.ctx, req.body || {}, req.ip) })));
        app.get("/api/production/fg-receipts", need("view"), (req, res) => {
          const s = scope(req.ctx), f = [], fp = [];
          if (req.query.team) {
            f.push("o.team_id = ?");
            fp.push(Number(req.query.team));
          }
          if (req.query.status) {
            f.push("f.status = ?");
            fp.push(req.query.status);
          }
          const rows = db.prepare(`SELECT f.*, o.code AS order_code, o.order_type, cu.name AS customer_name, k.code AS sku_code, k.name AS sku_name, k.unit, w.code AS warehouse_code, u.full_name AS requested_by_name, c.full_name AS confirmed_by_name, tm.name AS team_name
      FROM fg_receipts f JOIN production_orders o ON o.id = f.order_id JOIN skus k ON k.id = o.sku_id JOIN warehouses w ON w.id = f.warehouse_id LEFT JOIN customers cu ON cu.id = o.customer_id LEFT JOIN teams tm ON tm.id = o.team_id
      JOIN users u ON u.id = f.requested_by LEFT JOIN users c ON c.id = f.confirmed_by WHERE ${s.sql} ${f.length ? "AND " + f.join(" AND ") : ""} ORDER BY f.id DESC LIMIT 300`).all(...s.params, ...fp);
          const conf = rows.length ? db.prepare(`SELECT x.*, u.full_name AS by_name FROM fg_receipt_confirms x JOIN users u ON u.id = x.confirmed_by WHERE x.receipt_id IN (${rows.map((r) => r.id).join(",")}) ORDER BY x.id`).all() : [];
          res.json(rows.map((f2) => ({
            ...f2,
            remaining: Math.max(0, f2.requested_qty - (f2.received_qty || 0)),
            confirms: conf.filter((x) => x.receipt_id === f2.id),
            can_confirm: ["cho_kho_xac_nhan", "nhap_mot_phan"].includes(f2.status) && can(req.ctx, "stock") && f2.requested_by !== req.ctx.user.id && (!req.ctx.warehouseId || f2.warehouse_id === req.ctx.warehouseId)
          })));
        });
        app.get("/api/production/fg-flow", need("view"), (req, res) => {
          const rows = listOrders(req.ctx, req.query).filter((o) => !["nhap", "cho_duyet", "huy"].includes(o.status));
          const waitingQc = rows.length ? Object.fromEntries(db.prepare(`SELECT r.order_id, COALESCE(SUM(r.quantity), 0) q FROM production_reports r JOIN stages s ON s.id = r.stage_id
      WHERE s.is_final = 1 AND r.status = 'cho_nghiem_thu' AND r.order_id IN (${rows.map((r) => r.id).join(",")}) GROUP BY r.order_id`).all().map((r) => [r.order_id, r.q])) : {};
          const items = rows.map((o) => ({
            id: o.id,
            code: o.code,
            sku_name: o.sku_name,
            unit: o.unit,
            team_name: o.team_name,
            workshop_code: o.workshop_code,
            order_type: o.order_type,
            customer_name: o.customer_name,
            plan: o.plan_qty,
            produced: o.done_final,
            waiting_qc: waitingQc[o.id] || 0,
            qc_pass: o.qc_pass,
            defect: o.defect,
            requested: Math.round((o.imported + o.pending_import) * 1e3) / 1e3,
            pending_import: o.pending_import,
            imported: o.imported,
            missing_qc: o.missing_qc,
            waiting_import: o.waiting_import,
            can_request_import: o.can_request_import,
            status_label: o.status_label
          }));
          const tot = (k) => Math.round(items.reduce((a, i) => a + (i[k] || 0), 0) * 1e3) / 1e3;
          res.json({ totals: Object.fromEntries(["plan", "produced", "waiting_qc", "qc_pass", "defect", "requested", "pending_import", "imported", "missing_qc", "waiting_import"].map((k) => [k, tot(k)])), items });
        });
        app.post("/api/production/fg-receipts/:id/confirm", need("stock"), idempotent((req) => {
          const f = db.prepare("SELECT * FROM fg_receipts WHERE id = ?").get(req.params.id);
          if (!f) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y phi\u1EBFu.");
          const wh = db.prepare("SELECT * FROM warehouses WHERE id = ?").get(f.warehouse_id);
          if (req.ctx.workshopId && wh.workshop_id !== req.ctx.workshopId || req.ctx.warehouseId && wh.id !== req.ctx.warehouseId) throw new Denied(404, "NOT_FOUND", "Phi\u1EBFu ngo\xE0i ph\u1EA1m vi kho.");
          if (!["cho_kho_xac_nhan", "nhap_mot_phan"].includes(f.status)) throw new Denied(409, "INVALID_STATE", "Phi\u1EBFu \u0111\xE3 \u0111\u01B0\u1EE3c x\u1EED l\xFD.");
          if (f.requested_by === req.ctx.user.id) throw new Denied(403, "SOD_SAME_PERSON", "Ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB nh\u1EADp kh\xF4ng t\u1EF1 x\xE1c nh\u1EADn nh\u1EADp kho.");
          const b = req.body || {}, mode = b.mode || "du", reason = String(b.reason || "").trim();
          const before = f.received_qty || 0, remaining = Math.round((f.requested_qty - before) * 1e3) / 1e3;
          let qty, st;
          const packs = f.packs_requested != null ? db.prepare("SELECT * FROM packings WHERE receipt_id = ? ORDER BY partial_sets ASC, id").all(f.id) : [];
          const setsOfBoxes = (n) => {
            let left = n, sets = 0;
            for (const p of packs) {
              const full = Math.min(left, p.boxes_full);
              sets += full * p.sets_per_pack;
              left -= full;
            }
            for (const p of packs) if (left > 0 && p.partial_sets > 0) {
              sets += p.partial_sets;
              left--;
            }
            return sets;
          };
          if (packs.length && b.received_packs != null && b.received_packs !== "" && mode !== "du" && mode !== "tu_choi") {
            const rp = Number(b.received_packs), before_p = f.packs_received || 0;
            if (!(rp >= 0) || rp + before_p > f.packs_requested || Math.floor(rp) !== rp) throw new Denied(400, "BAD_QTY", `S\u1ED1 h\u1ED9p th\u1EF1c nh\u1EADn kh\xF4ng h\u1EE3p l\u1EC7 (\u0111\u1EC1 ngh\u1ECB ${f.packs_requested}, \u0111\xE3 nh\u1EADn ${before_p}).`);
            b.received_qty = setsOfBoxes(before_p + rp) - setsOfBoxes(before_p);
            b._packs = rp;
          }
          if (mode === "du") {
            qty = remaining;
            st = "da_nhap";
          } else if (mode === "mot_phan") {
            qty = Number(b.received_qty);
            if (!(qty > 0) || qty >= remaining) throw new Denied(400, "BAD_QTY", `Nh\u1EADn m\u1ED9t ph\u1EA7n: s\u1ED1 nh\u1EADn ph\u1EA3i l\u1EDBn h\u01A1n 0 v\xE0 nh\u1ECF h\u01A1n s\u1ED1 c\xF2n l\u1EA1i (${remaining}).`);
            st = "nhap_mot_phan";
          } else if (mode === "thieu") {
            qty = Number(b.received_qty);
            if (!(qty >= 0) || qty >= remaining) throw new Denied(400, "BAD_QTY", "S\u1ED1 th\u1EF1c nh\u1EADn ph\u1EA3i nh\u1ECF h\u01A1n s\u1ED1 \u0111\u1EC1 ngh\u1ECB c\xF2n l\u1EA1i.");
            if (!reason) throw new Denied(400, "REASON_REQUIRED", "Nh\u1EADn thi\u1EBFu ph\u1EA3i ghi l\xFD do.");
            st = "nhap_thieu";
          } else if (mode === "tu_choi") {
            if (!reason) throw new Denied(400, "REASON_REQUIRED", "T\u1EEB ch\u1ED1i ph\u1EA3i c\xF3 l\xFD do.");
            qty = 0;
            st = before > 0 ? "nhap_thieu" : "tu_choi";
          } else throw new Denied(400, "BAD_MODE", "C\xE1ch x\xE1c nh\u1EADn kh\xF4ng h\u1EE3p l\u1EC7.");
          const total = Math.round((before + qty) * 1e3) / 1e3;
          db.prepare("UPDATE fg_receipts SET status = ?, received_qty = ?, reason = COALESCE(?, reason), confirmed_by = ?, confirmed_at = ? WHERE id = ?").run(st, st === "tu_choi" ? null : total, reason || null, req.ctx.user.id, C.nowIso(), f.id);
          db.prepare("INSERT INTO fg_receipt_confirms (receipt_id, mode, qty, reason, confirmed_by, at) VALUES (?, ?, ?, ?, ?, ?)").run(f.id, mode, qty, reason || null, req.ctx.user.id, C.nowIso());
          try {
            const oc = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(f.order_id);
            const uc = require_v28_core().costOf(db, oc).unit_cost;
            if (uc != null) db.prepare("UPDATE fg_receipts SET unit_cost = ? WHERE id = ?").run(uc, f.id);
          } catch (e) {
          }
          if (packs.length) {
            const pr = mode === "du" ? f.packs_requested : mode === "tu_choi" ? f.packs_received || 0 : (f.packs_received || 0) + (b._packs != null ? b._packs : 0);
            db.prepare("UPDATE fg_receipts SET packs_received = ? WHERE id = ?").run(pr, f.id);
            if (["da_nhap", "nhap_thieu"].includes(st)) db.prepare(`UPDATE packings SET status = 'da_nhap' WHERE receipt_id = ?`).run(f.id);
            if (st === "tu_choi") db.prepare(`UPDATE packings SET status = 'cho_nhap', receipt_id = NULL WHERE receipt_id = ?`).run(f.id);
          }
          audit(db, { user: req.ctx.user, action: st === "tu_choi" ? "tu_choi_nhap" : "xac_nhan_nhap_kho", objectType: "fg_receipt", objectCode: f.code, changes: { de_nghi: f.requested_qty, lan_nay: qty, luy_ke: total, cach: mode }, reason: reason || null, ip: req.ip });
          C.advance(db, f.order_id, req.ctx.user);
          return { ok: true, status: st, received_qty: total };
        }));
        app.post("/api/production/orders/:id/settlement", need("submit"), idempotent((req) => {
          const o = loadOrder(req.ctx, req.params.id);
          if (o.status !== "cho_quyet_toan") throw new Denied(409, "INVALID_STATE", "L\u1EC7nh ch\u01B0a \u1EDF b\u01B0\u1EDBc quy\u1EBFt to\xE1n.");
          if (db.prepare(`SELECT 1 FROM order_settlements WHERE order_id = ? AND status = 'cho_duyet'`).get(o.id)) throw new Denied(409, "PENDING", "\u0110\xE3 c\xF3 b\u1EA3n quy\u1EBFt to\xE1n ch\u1EDD duy\u1EC7t.");
          const m = C.orderMetrics(db, o), issued = C.materialIssued(db, o.id);
          const packsDone = db.prepare(`SELECT COALESCE(SUM(boxes_full + CASE WHEN partial_sets > 0 THEN 1 ELSE 0 END), 0) v FROM packings WHERE order_id = ? AND status != 'huy'`).get(o.id).v;
          const lines = C.materialNeeds(db, o, m.qc_pass, { packs: packsDone }).map((n) => {
            const got = (issued[n.material_id] || {}).received || 0;
            return { material: n.code, name: n.name, unit: n.unit, da_nhan: got, dinh_muc_theo_dat_qc: n.need, chenh_lech: Math.round((got - n.need) * 1e3) / 1e3 };
          });
          const explanation = String((req.body || {}).explanation || "").trim();
          if (lines.some((l) => l.chenh_lech !== 0) && !explanation) throw new Denied(400, "EXPLANATION_REQUIRED", "C\xF3 ch\xEAnh l\u1EC7ch so v\u1EDBi \u0111\u1ECBnh m\u1EE9c: ph\u1EA3i gi\u1EA3i tr\xECnh (hao h\u1EE5t, tr\u1EA3 l\u1EA1i, c\xF2n gi\u1EEF\u2026).");
          const r = db.prepare("INSERT INTO order_settlements (order_id, lines, explanation, submitted_by, created_at) VALUES (?, ?, ?, ?, ?)").run(o.id, JSON.stringify(lines), explanation || null, req.ctx.user.id, C.nowIso());
          audit(db, { user: req.ctx.user, action: "gui_quyet_toan", objectType: "production_order", objectCode: o.code, changes: lines, reason: explanation || null, ip: req.ip });
          return { ok: true, id: r.lastInsertRowid, lines };
        }));
        app.post("/api/production/settlements/:id/decide", need("view"), idempotent((req) => {
          const s = db.prepare("SELECT * FROM order_settlements WHERE id = ?").get(req.params.id);
          if (!s || s.status !== "cho_duyet") throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 b\u1EA3n quy\u1EBFt to\xE1n ch\u1EDD duy\u1EC7t.");
          const o = loadOrder(req.ctx, s.order_id);
          if (!can(req.ctx, "approve") && !can(req.ctx, "check")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n duy\u1EC7t quy\u1EBFt to\xE1n.");
          if (s.submitted_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVAL", "Ng\u01B0\u1EDDi l\u1EADp quy\u1EBFt to\xE1n kh\xF4ng t\u1EF1 duy\u1EC7t.");
          const ok = !!(req.body || {}).approve, note = String((req.body || {}).note || "").trim();
          if (!ok && !note) throw new Denied(400, "REASON_REQUIRED", "Kh\xF4ng duy\u1EC7t ph\u1EA3i ghi l\xFD do.");
          db.prepare("UPDATE order_settlements SET status = ?, approved_by = ?, decided_at = ?, decision_note = ? WHERE id = ?").run(ok ? "da_duyet" : "tu_choi", req.ctx.user.id, C.nowIso(), note || null, s.id);
          audit(db, { user: req.ctx.user, action: ok ? "duyet_quyet_toan" : "tu_choi_quyet_toan", objectType: "production_order", objectCode: o.code, reason: note || null, ip: req.ip });
          if (ok) C.setStatus(db, o, "hoan_thanh", req.ctx.user, "Quy\u1EBFt to\xE1n \u0111\u01B0\u1EE3c duy\u1EC7t");
          return { ok: true };
        }));
        function lotScope(ctx) {
          const s = scope(ctx, "o");
          if (!ctx.ownOnly) return s;
          const t = myTeams(ctx.user.id);
          return { sql: `${s.sql} AND (l.holder_id = ? ${t.length ? `OR l.team_id IN (${t.join(",")})` : ""} OR l.id IN (SELECT lot_id FROM wip_transfers WHERE sender_id = ?))`, params: [...s.params, ctx.user.id, ctx.user.id] };
        }
        function transferScope(ctx) {
          const s = scope(ctx, "o");
          if (!ctx.ownOnly) return s;
          const t = myTeams(ctx.user.id);
          return { sql: `${s.sql} AND (t.sender_id = ? OR t.receiver_id = ? ${t.length ? `OR l.team_id IN (${t.join(",")}) OR t.to_team_id IN (${t.join(",")})` : ""})`, params: [...s.params, ctx.user.id, ctx.user.id] };
        }
        const LOT_SELECT = `SELECT l.*, o.code AS order_code, o.order_type, o.sku_id, k.code AS sku_code, k.name AS sku_name, k.unit, k.product_group, b.name AS brand_name, cu.name AS customer_name,
      s.name AS stage_name, s.seq AS stage_seq, COALESCE((SELECT n.name FROM stages n WHERE n.id = l.next_stage_id), (SELECT n.name FROM stages n WHERE n.product_group = s.product_group AND n.seq > s.seq ORDER BY n.seq LIMIT 1)) AS next_stage_name,
      w.code AS workshop_code, t.code AS team_code, t.name AS team_name, u.full_name AS holder_name,
      CAST(julianday('now') - julianday(l.created_at) AS INTEGER) AS age_days,
      ROUND(l.qty * COALESCE((SELECT SUM(bi.qty_per_unit * COALESCE(m.unit_price, 0)) FROM bom_items bi JOIN materials m ON m.id = bi.material_id WHERE bi.bom_id = o.bom_id), 0)) AS value
    FROM wip_lots l JOIN production_orders o ON o.id = l.order_id JOIN skus k ON k.id = o.sku_id LEFT JOIN brands b ON b.id = o.brand_id LEFT JOIN customers cu ON cu.id = l.customer_id
    JOIN stages s ON s.id = l.stage_id JOIN workshops w ON w.id = l.workshop_id LEFT JOIN teams t ON t.id = l.team_id LEFT JOIN users u ON u.id = l.holder_id`;
        function loadLot(ctx, id) {
          const s = lotScope(ctx);
          const l = db.prepare(`${LOT_SELECT} WHERE l.id = ? AND ${s.sql}`).get(id, ...s.params);
          if (!l) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y l\xF4 b\xE1n th\xE0nh ph\u1EA9m trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          return l;
        }
        const isLeaderOf = (userId, teamId) => !!teamId && !!db.prepare("SELECT 1 FROM teams WHERE id = ? AND leader_id = ?").get(teamId, userId);
        app.get("/api/production/wip", need("view"), (req, res) => {
          const q = req.query, s = lotScope(req.ctx), w = [s.sql, "l.status = 'ton'"], p = [...s.params];
          if (q.workshop) {
            w.push("l.workshop_id = ?");
            p.push(Number(q.workshop));
          }
          if (q.team) {
            w.push("l.team_id = ?");
            p.push(Number(q.team));
          }
          if (q.stage) {
            w.push("l.stage_id = ?");
            p.push(Number(q.stage));
          }
          if (q.sku) {
            w.push("o.sku_id = ?");
            p.push(Number(q.sku));
          }
          if (q.brand) {
            w.push("o.brand_id = ?");
            p.push(Number(q.brand));
          }
          if (q.qc) {
            w.push("l.qc_status = ?");
            p.push(q.qc);
          }
          if (q.phase) {
            w.push("l.phase = ?");
            p.push(q.phase);
          }
          if (q.holder) {
            w.push("l.holder_id = ?");
            p.push(Number(q.holder));
          }
          if (q.old === "1") {
            w.push(`julianday('now') - julianday(l.created_at) > ${W.WIP_MAX_DAYS}`);
          }
          const text = String(q.q || "").trim();
          if (text) {
            w.push("(l.code LIKE ? OR o.code LIKE ? OR k.name LIKE ?)");
            p.push(`%${text}%`, `%${text}%`, `%${text}%`);
          }
          const rows = db.prepare(`${LOT_SELECT} WHERE ${w.join(" AND ")} ORDER BY l.created_at, l.id`).all(...p).map((l) => stripSensitive(req.ctx, l));
          const pageSize = [10, 20, 50, 100].includes(Number(q.pageSize)) ? Number(q.pageSize) : 20;
          const pages = Math.max(1, Math.ceil(rows.length / pageSize)), page = Math.min(Math.max(Number(q.page) || 1, 1), pages);
          const tw = transferScope(req.ctx);
          const transfers = db.prepare(`SELECT t.*, l.code AS lot_code, o.code AS order_code, k.name AS sku_name, fs.name AS from_stage, ts.name AS to_stage, ft.name AS from_team, tt.name AS to_team,
        su.full_name AS sender_name, ru.full_name AS receiver_name
      FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id JOIN production_orders o ON o.id = l.order_id JOIN skus k ON k.id = o.sku_id JOIN stages fs ON fs.id = l.stage_id JOIN stages ts ON ts.id = t.to_stage_id
      LEFT JOIN teams ft ON ft.id = l.team_id LEFT JOIN teams tt ON tt.id = t.to_team_id JOIN users su ON su.id = t.sender_id JOIN users ru ON ru.id = t.receiver_id
      WHERE ${tw.sql} AND (t.status = 'cho_nhan' OR t.diff_status = 'cho_xu_ly' OR t.created_at >= ?) ORDER BY t.id DESC LIMIT 100`).all(...tw.params, new Date(Date.now() - 14 * 864e5).toISOString()).map((t) => ({
            ...t,
            can_receive: t.status === "cho_nhan" && t.receiver_id === req.ctx.user.id,
            can_resolve: t.diff_status === "cho_xu_ly" && (can(req.ctx, "approve") || can(req.ctx, "check")) && ![t.sender_id, t.receiver_id].includes(req.ctx.user.id)
          }));
          const sum = (f) => Math.round(rows.reduce((a, r) => a + (f(r) || 0), 0) * 1e3) / 1e3;
          res.json({
            kpi: {
              lots: rows.length,
              qty: sum((r) => r.qty),
              dat: sum((r) => r.qc_status === "dat" && r.phase !== "cho_dong_hop" ? r.qty : 0),
              cho_dong_hop: sum((r) => r.phase === "cho_dong_hop" ? r.qty : 0),
              tam_giu: sum((r) => r.qc_status === "tam_giu" ? r.qty : 0),
              lam_lai: sum((r) => r.qc_status === "lam_lai" ? r.qty : 0),
              loi: sum((r) => r.qc_status === "loi" ? r.qty : 0),
              old: rows.filter((r) => r.age_days > W.WIP_MAX_DAYS).length,
              transit: transfers.filter((t) => t.status === "cho_nhan").length,
              transit_qty: Math.round(transfers.filter((t) => t.status === "cho_nhan").reduce((a, t) => a + t.sent_qty, 0) * 1e3) / 1e3,
              diff: transfers.filter((t) => t.diff_status === "cho_xu_ly").length,
              ...req.ctx.sensitive ? { value: sum((r) => r.value) } : {}
            },
            maxDays: W.WIP_MAX_DAYS,
            total: rows.length,
            page,
            pages,
            pageSize,
            items: rows.slice((page - 1) * pageSize, page * pageSize),
            transfers
          });
        });
        app.get("/api/production/wip/lots/:id", need("view"), (req, res) => {
          let l;
          try {
            l = loadLot(req.ctx, req.params.id);
          } catch (e) {
            return res.status(e.status).json({ error: e.message });
          }
          const chain = [];
          let cur = l;
          for (let i = 0; i < 20 && cur; i++) {
            const from = cur.source_transfer_id ? db.prepare("SELECT t.*, x.code AS lot_code FROM wip_transfers t JOIN wip_lots x ON x.id = t.lot_id WHERE t.id = ?").get(cur.source_transfer_id) : null;
            const parentId = from ? from.lot_id : cur.parent_lot_id;
            if (!parentId) break;
            cur = db.prepare("SELECT l.id, l.code, l.qty, l.qc_status, s.name AS stage_name FROM wip_lots l JOIN stages s ON s.id = l.stage_id WHERE l.id = ?").get(parentId);
            if (cur) chain.push({ ...cur, via: from ? from.code : "tach_lo" });
            if (cur) cur = db.prepare("SELECT * FROM wip_lots WHERE id = ?").get(cur.id);
          }
          res.json({
            lot: stripSensitive(req.ctx, l),
            chain,
            events: db.prepare("SELECT e.*, u.full_name AS user_name FROM wip_events e LEFT JOIN users u ON u.id = e.user_id WHERE e.lot_id = ? ORDER BY e.id").all(l.id),
            transfers: db.prepare(`SELECT t.*, ts.name AS to_stage, su.full_name AS sender_name, ru.full_name AS receiver_name FROM wip_transfers t JOIN stages ts ON ts.id = t.to_stage_id
        JOIN users su ON su.id = t.sender_id JOIN users ru ON ru.id = t.receiver_id WHERE t.lot_id = ? OR t.new_lot_id = ? ORDER BY t.id`).all(l.id, l.id),
            report: l.source_report_id ? db.prepare("SELECT code, quantity, qc_pass, qc_defect, work_date FROM production_reports WHERE id = ?").get(l.source_report_id) : null
          });
        });
        app.post("/api/production/wip/transfers", need("view"), idempotent((req) => {
          const b = req.body || {}, l = loadLot(req.ctx, b.lot_id), u = req.ctx.user;
          if (!(l.holder_id === u.id || isLeaderOf(u.id, l.team_id) || can(req.ctx, "submit"))) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 ng\u01B0\u1EDDi \u0111ang gi\u1EEF l\xF4, t\u1ED5 tr\u01B0\u1EDFng ho\u1EB7c qu\u1EA3n l\xFD m\u1EDBi b\xE0n giao \u0111\u01B0\u1EE3c.");
          if (l.status !== "ton" || l.qc_status !== "dat") throw new Denied(409, "LOT_NOT_AVAILABLE", "Ch\u1EC9 b\xE0n giao l\xF4 \u0111\u1EA1t, \u0111ang t\u1ED3n. H\xE0ng t\u1EA1m gi\u1EEF/l\u1ED7i/l\xE0m l\u1EA1i ph\u1EA3i x\u1EED l\xFD tr\u01B0\u1EDBc.");
          const qty = Number(b.qty);
          if (!(qty > 0) || qty > l.qty) throw new Denied(409, "OVER_LOT", `S\u1ED1 b\xE0n giao ph\u1EA3i l\u1EDBn h\u01A1n 0 v\xE0 kh\xF4ng v\u01B0\u1EE3t t\u1ED3n l\xF4 (${l.qty}).`);
          const to = db.prepare("SELECT * FROM stages WHERE id = ? AND product_group = ?").get(b.to_stage_id, l.product_group);
          if (!to || to.seq < l.stage_seq || to.seq === l.stage_seq && l.phase !== "cho_dong_hop" && to.id !== l.next_stage_id) throw new Denied(400, "BAD_STAGE", "C\xF4ng \u0111o\u1EA1n nh\u1EADn ph\u1EA3i l\xE0 c\xF4ng \u0111o\u1EA1n sau (ho\u1EB7c c\xF9ng c\xF4ng \u0111o\u1EA1n khi chuy\u1EC3n ng\u01B0\u1EDDi), c\xF9ng quy tr\xECnh.");
          const team = b.to_team_id ? db.prepare("SELECT * FROM teams WHERE id = ? AND active = 1").get(b.to_team_id) : null;
          if (b.to_team_id && (!team || team.workshop_id !== l.workshop_id)) throw new Denied(400, "BAD_TEAM", "T\u1ED5 nh\u1EADn kh\xF4ng thu\u1ED9c \u0111\u1ECBa \u0111i\u1EC3m c\u1EE7a l\xF4.");
          const lotGroup = l.team_id ? groupOf(db.prepare("SELECT * FROM teams WHERE id = ?").get(l.team_id)) : null;
          if (team && lotGroup && groupOf(team).id !== lotGroup.id) throw new Denied(400, "TEAM_NOT_IN_GROUP", "Ch\u1EC9 b\xE0n giao trong c\xF9ng nh\xF3m s\u1EA3n xu\u1EA5t c\u1EE7a l\xF4.");
          const rid = Number(b.receiver_id);
          if (!rid || rid === u.id) throw new Denied(403, "SOD_SAME_PERSON", "Ng\u01B0\u1EDDi nh\u1EADn ph\u1EA3i kh\xE1c ng\u01B0\u1EDDi giao; ng\u01B0\u1EDDi giao kh\xF4ng k\xFD thay ng\u01B0\u1EDDi nh\u1EADn.");
          if (!db.prepare("SELECT 1 FROM users WHERE id = ? AND active = 1").get(rid)) throw new Denied(400, "BAD_USER", "Ng\u01B0\u1EDDi nh\u1EADn kh\xF4ng h\u1EE3p l\u1EC7.");
          const target = team || lotGroup;
          if (target && target.leader_id !== rid && !myTeams(rid).includes(target.id)) throw new Denied(400, "RECEIVER_NOT_IN_TEAM", `Ng\u01B0\u1EDDi nh\u1EADn kh\xF4ng thu\u1ED9c ${target.name}.`);
          const code = W.code(db, "wip_transfers", "BG");
          const tid = db.prepare(`INSERT INTO wip_transfers (code, lot_id, to_stage_id, to_team_id, location, sent_qty, sender_id, receiver_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, l.id, to.id, team ? team.id : null, b.location || null, qty, u.id, rid, C.nowIso()).lastInsertRowid;
          W.setQty(db, l, Math.round((l.qty - qty) * 1e3) / 1e3);
          W.event(db, l.id, "ban_giao", -qty, { ref: code, user: u });
          audit(db, { user: u, action: "ban_giao_ban_thanh_pham", objectType: "wip_lot", objectCode: l.code, changes: { phieu: code, so_luong: qty, cong_doan_nhan: to.name, to_nhan: team ? team.code : null, nguoi_nhan: rid }, ip: req.ip });
          return { ok: true, code, id: tid };
        }));
        app.post("/api/production/wip/transfers/:id/receive", need("view"), idempotent((req) => {
          const t = db.prepare("SELECT * FROM wip_transfers WHERE id = ?").get(req.params.id);
          if (!t) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y phi\u1EBFu b\xE0n giao.");
          if (t.receiver_id !== req.ctx.user.id) throw new Denied(403, "NOT_RECEIVER", "Ch\u1EC9 ng\u01B0\u1EDDi nh\u1EADn \u0111\u01B0\u1EE3c ch\u1EC9 \u0111\u1ECBnh m\u1EDBi k\xFD nh\u1EADn; ng\u01B0\u1EDDi giao kh\xF4ng k\xFD thay.");
          if (t.status !== "cho_nhan") throw new Denied(409, "INVALID_STATE", "Phi\u1EBFu b\xE0n giao \u0111\xE3 \u0111\u01B0\u1EE3c x\u1EED l\xFD.");
          const src = db.prepare("SELECT * FROM wip_lots WHERE id = ?").get(t.lot_id);
          const b = req.body || {}, mode = b.mode || "du", reason = String(b.reason || "").trim();
          if (mode === "tu_choi") {
            if (!reason) throw new Denied(400, "REASON_REQUIRED", "T\u1EEB ch\u1ED1i nh\u1EADn ph\u1EA3i c\xF3 l\xFD do.");
            W.setQty(db, src, src.qty + t.sent_qty);
            W.event(db, src.id, "tra_ve", t.sent_qty, { ref: t.code, reason, user: req.ctx.user });
            db.prepare(`UPDATE wip_transfers SET status = 'tu_choi', reason = ?, received_at = ? WHERE id = ?`).run(reason, C.nowIso(), t.id);
            audit(db, { user: req.ctx.user, action: "tu_choi_ban_giao", objectType: "wip_transfer", objectCode: t.code, reason, ip: req.ip });
            return { ok: true, status: "tu_choi" };
          }
          let got = t.sent_qty;
          if (mode === "thieu") {
            got = Number(b.received_qty);
            if (!(got >= 0) || got >= t.sent_qty) throw new Denied(400, "BAD_QTY", "S\u1ED1 th\u1EF1c nh\u1EADn ph\u1EA3i nh\u1ECF h\u01A1n s\u1ED1 giao.");
            if (!reason) throw new Denied(400, "REASON_REQUIRED", "Nh\u1EADn thi\u1EBFu ph\u1EA3i ghi l\xFD do.");
          } else if (mode !== "du") throw new Denied(400, "BAD_MODE", "C\xE1ch nh\u1EADn kh\xF4ng h\u1EE3p l\u1EC7.");
          const diff = Math.round((t.sent_qty - got) * 1e3) / 1e3;
          const nl = got > 0 ? W.newLot(db, {
            phase: src.phase,
            performer_id: src.performer_id,
            order_id: src.order_id,
            stage_id: src.stage_id,
            next_stage_id: src.phase === "cho_dong_hop" ? null : t.to_stage_id,
            workshop_id: src.workshop_id,
            team_id: t.to_team_id || src.team_id,
            holder_id: req.ctx.user.id,
            location: b.location || t.location,
            qty: got,
            qc_status: "dat",
            source_transfer_id: t.id,
            customer_id: src.customer_id
          }, req.ctx.user, { ref: t.code }) : null;
          db.prepare(`UPDATE wip_transfers SET status = ?, received_qty = ?, diff_qty = ?, diff_status = ?, reason = ?, received_at = ?, new_lot_id = ? WHERE id = ?`).run(diff > 0 ? "nhan_thieu" : "da_nhan", got, diff || null, diff > 0 ? "cho_xu_ly" : null, reason || null, C.nowIso(), nl ? nl.id : null, t.id);
          audit(db, { user: req.ctx.user, action: "nhan_ban_giao", objectType: "wip_transfer", objectCode: t.code, changes: { giao: t.sent_qty, nhan: got, chenh_lech: diff, lo_moi: nl ? nl.code : null }, reason: reason || null, ip: req.ip });
          return { ok: true, status: diff > 0 ? "nhan_thieu" : "da_nhan", lot: nl ? nl.code : null };
        }));
        app.post("/api/production/wip/transfers/:id/resolve", need("view"), idempotent((req) => {
          const t = db.prepare("SELECT * FROM wip_transfers WHERE id = ?").get(req.params.id);
          if (!t || t.diff_status !== "cho_xu_ly") throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 ch\xEAnh l\u1EC7ch ch\u1EDD x\u1EED l\xFD.");
          if ([t.sender_id, t.receiver_id].includes(req.ctx.user.id)) throw new Denied(403, "SOD_SAME_PERSON", "Ng\u01B0\u1EDDi giao/nh\u1EADn kh\xF4ng t\u1EF1 x\u1EED l\xFD ch\xEAnh l\u1EC7ch c\u1EE7a phi\u1EBFu m\xECnh.");
          if (!can(req.ctx, "approve") && !can(req.ctx, "check")) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n x\u1EED l\xFD ch\xEAnh l\u1EC7ch.");
          loadLot(req.ctx, t.lot_id);
          const b = req.body || {}, note = String(b.note || "").trim();
          if (!note) throw new Denied(400, "REASON_REQUIRED", "X\u1EED l\xFD ch\xEAnh l\u1EC7ch ph\u1EA3i ghi l\xFD do.");
          if (!["tim_thay", "hao_hut"].includes(b.resolution)) throw new Denied(400, "BAD_MODE", "C\xE1ch x\u1EED l\xFD kh\xF4ng h\u1EE3p l\u1EC7.");
          if (b.resolution === "tim_thay") {
            let lot = t.new_lot_id && db.prepare("SELECT * FROM wip_lots WHERE id = ?").get(t.new_lot_id);
            if (lot) {
              W.setQty(db, lot, lot.qty + t.diff_qty);
              W.event(db, lot.id, "tim_thay", t.diff_qty, { ref: t.code, reason: note, user: req.ctx.user });
            } else {
              const src = db.prepare("SELECT * FROM wip_lots WHERE id = ?").get(t.lot_id);
              lot = W.newLot(db, { phase: src.phase, performer_id: src.performer_id, order_id: src.order_id, stage_id: src.stage_id, next_stage_id: src.phase === "cho_dong_hop" ? null : t.to_stage_id, workshop_id: src.workshop_id, team_id: t.to_team_id || src.team_id, holder_id: t.receiver_id, location: t.location, qty: t.diff_qty, source_transfer_id: t.id, customer_id: src.customer_id }, req.ctx.user, { ref: t.code, reason: note });
              db.prepare("UPDATE wip_transfers SET new_lot_id = ? WHERE id = ?").run(lot.id, t.id);
            }
          } else W.event(db, t.new_lot_id || t.lot_id, "hao_hut", -t.diff_qty, { ref: t.code, reason: note, user: req.ctx.user });
          db.prepare("UPDATE wip_transfers SET diff_status = ?, resolved_by = ?, resolve_note = ? WHERE id = ?").run(b.resolution, req.ctx.user.id, note, t.id);
          audit(db, { user: req.ctx.user, action: "xu_ly_chenh_lech_ban_giao", objectType: "wip_transfer", objectCode: t.code, changes: { so_luong: t.diff_qty, cach: b.resolution }, reason: note, ip: req.ip });
          return { ok: true };
        }));
        const LOT_ACTIONS = {
          tam_giu: { to: "tam_giu", from: ["dat"], who: (c) => can(c, "accept") || can(c, "submit") },
          lam_lai: { to: "lam_lai", from: ["dat", "tam_giu", "loi"], who: (c) => can(c, "accept") || can(c, "submit") },
          loi: { to: "loi", from: ["dat", "tam_giu", "lam_lai"], who: (c) => can(c, "accept") },
          giai_phong: { to: "dat", from: ["tam_giu", "lam_lai"], who: (c) => can(c, "accept") },
          huy: { to: null, from: ["loi"], who: (c) => can(c, "approve") }
        };
        app.post("/api/production/wip/lots/:id/action", need("view"), idempotent((req) => {
          const b = req.body || {}, l = loadLot(req.ctx, req.params.id), A = LOT_ACTIONS[b.action], reason = String(b.reason || "").trim();
          if (!A) throw new Denied(400, "BAD_ACTION", "Thao t\xE1c kh\xF4ng h\u1EE3p l\u1EC7.");
          if (!A.who(req.ctx)) throw new Denied(403, "FORBIDDEN", "Vai tr\xF2 hi\u1EC7n t\u1EA1i kh\xF4ng c\xF3 quy\u1EC1n th\u1EF1c hi\u1EC7n thao t\xE1c n\xE0y v\u1EDBi b\xE1n th\xE0nh ph\u1EA9m.");
          if (l.status !== "ton" || !A.from.includes(l.qc_status)) throw new Denied(409, "INVALID_STATE", `L\xF4 ${l.code} \u0111ang "${W.QC_LABEL[l.qc_status]}", kh\xF4ng th\u1EF1c hi\u1EC7n \u0111\u01B0\u1EE3c.`);
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Ph\u1EA3i ghi l\xFD do.");
          if (b.action === "giai_phong") {
            const last = db.prepare(`SELECT user_id FROM wip_events WHERE lot_id = ? AND action IN ('tam_giu','lam_lai') ORDER BY id DESC LIMIT 1`).get(l.id);
            if (last && last.user_id === req.ctx.user.id) throw new Denied(403, "SOD_SAME_PERSON", "Ng\u01B0\u1EDDi \u0111\u01B0a h\xE0ng v\xE0o t\u1EA1m gi\u1EEF/l\xE0m l\u1EA1i kh\xF4ng t\u1EF1 gi\u1EA3i ph\xF3ng.");
          }
          const qty = b.qty == null || b.qty === "" ? l.qty : Number(b.qty);
          if (!(qty > 0) || qty > l.qty) throw new Denied(409, "OVER_LOT", `S\u1ED1 l\u01B0\u1EE3ng ph\u1EA3i l\u1EDBn h\u01A1n 0 v\xE0 kh\xF4ng v\u01B0\u1EE3t t\u1ED3n l\xF4 (${l.qty}).`);
          let target = l;
          if (A.to && qty < l.qty) {
            W.setQty(db, l, Math.round((l.qty - qty) * 1e3) / 1e3);
            W.event(db, l.id, "tach_lo", -qty, { reason, user: req.ctx.user });
            const nl = W.newLot(db, { phase: l.phase, performer_id: l.performer_id, order_id: l.order_id, stage_id: l.stage_id, next_stage_id: l.next_stage_id, workshop_id: l.workshop_id, team_id: l.team_id, holder_id: l.holder_id, location: b.location || l.location, qty, qc_status: A.to, parent_lot_id: l.id, customer_id: l.customer_id }, req.ctx.user, { ref: l.code, reason });
            target = { id: nl.id, code: nl.code };
          } else if (A.to) db.prepare("UPDATE wip_lots SET qc_status = ?, updated_at = ? WHERE id = ?").run(A.to, C.nowIso(), l.id);
          else {
            W.setQty(db, l, Math.round((l.qty - qty) * 1e3) / 1e3);
            if (l.qty - qty <= 0) db.prepare(`UPDATE wip_lots SET status = 'huy' WHERE id = ?`).run(l.id);
          }
          W.event(db, target.id, b.action, A.to ? qty : -qty, { ref: l.code, reason, user: req.ctx.user });
          audit(db, { user: req.ctx.user, action: "btp_" + b.action, objectType: "wip_lot", objectCode: l.code, changes: { so_luong: qty, lo: target.code }, reason, ip: req.ip });
          return { ok: true, lot: target.code };
        }));
        app.get("/api/production/progress", need("view"), (req, res) => {
          const by = req.query.by === "order" ? "order" : "team";
          const rows = listOrders(req.ctx, req.query).filter((o) => !["nhap", "huy", "da_dong"].includes(o.status));
          const ids = rows.map((o) => o.id);
          const sched = ids.length ? Object.fromEntries(db.prepare(`SELECT order_id, COUNT(*) n FROM schedules WHERE work_date >= ? AND order_id IN (${ids.join(",")}) GROUP BY order_id`).all(C.today()).map((r) => [r.order_id, r.n])) : {};
          const items = rows.map((o) => {
            const elapsed = Math.max(1, C.days(o.start_date || o.created_at.slice(0, 10), C.today()) + 1);
            const daysLeft = o.due_date ? Math.max(0, C.days(C.today(), o.due_date) + 1) : null;
            const forecast = daysLeft == null ? null : Math.round(o.qc_pass + o.qc_pass / elapsed * daysLeft);
            const shortage = forecast == null ? null : Math.max(0, Math.round(o.plan_qty - forecast));
            const issued = C.materialIssued(db, o.id);
            const reasons = [];
            if (["cho_vat_tu"].includes(o.status) || C.materialNeeds(db, o, Math.max(0, o.plan_qty)).some((n) => ((issued[n.material_id] || {}).received || 0) + ((issued[n.material_id] || {}).pending || 0) < n.need * 0.999)) reasons.push("Thi\u1EBFu NVL");
            if (shortage > 0 && !sched[o.id]) reasons.push("Ch\u01B0a x\u1EBFp l\u1ECBch/ca");
            if (o.reports_waiting > 0) reasons.push("Ch\u1EDD QC nghi\u1EC7m thu");
            if (o.wip_hold > 0) reasons.push("B\xE1n th\xE0nh ph\u1EA9m t\u1EA1m gi\u1EEF/l\u1ED7i");
            if (o.wip_transit > 0) reasons.push("\u0110ang b\xE0n giao c\xF4ng \u0111o\u1EA1n");
            if (o.waiting_import > 0 && o.pending_import === 0) reasons.push("Ch\u1EDD \u0111\xF3ng g\xF3i/\u0111\u1EC1 ngh\u1ECB nh\u1EADp");
            if (o.status === "tam_dung") reasons.push("L\u1EC7nh t\u1EA1m d\u1EEBng");
            return {
              id: o.id,
              code: o.code,
              sku_name: o.sku_name,
              unit: o.unit,
              workshop_code: o.workshop_code,
              team_id: o.team_id,
              team_name: o.team_name || "(Ch\u01B0a g\u1EAFn nh\xF3m)",
              plan: o.plan_qty,
              qc_pass: o.qc_pass,
              imported: o.imported,
              missing_qc: o.missing_qc,
              waiting_import: o.waiting_import,
              wip: o.wip_lots + o.wip_transit,
              progress: o.progress,
              due_date: o.due_date,
              days_left: o.days_left,
              risk: o.risk,
              forecast,
              shortage,
              reasons,
              status_label: o.status_label
            };
          });
          if (by === "order") return res.json({ by, items });
          const g = {};
          for (const i of items) {
            const k = i.team_name;
            const x = g[k] = g[k] || { team_id: i.team_id, team_name: k, orders: 0, plan: 0, qc_pass: 0, imported: 0, missing_qc: 0, waiting_import: 0, wip: 0, shortage: 0, late: 0, at_risk: 0 };
            x.orders++;
            for (const f of ["plan", "qc_pass", "imported", "missing_qc", "waiting_import", "wip", "shortage"]) x[f] += i[f] || 0;
            if (i.risk === "qua_han") x.late++;
            if (i.risk === "nguy_co") x.at_risk++;
          }
          res.json({ by, items: Object.values(g).map((x) => ({ ...x, progress: x.plan > 0 ? Math.round(x.qc_pass / x.plan * 1e3) / 10 : null })), orders: items });
        });
        app.get("/api/dashboard", need("view"), (req, res) => {
          const ctx = req.ctx, me = ctx.user.id, orders = listOrders(ctx, {});
          const active = orders.filter((o) => !["nhap", "huy", "da_dong", "hoan_thanh"].includes(o.status));
          const sum = (arr, f) => Math.round(arr.reduce((a, x) => a + (x[f] || 0), 0) * 1e3) / 1e3;
          const groups = {};
          for (const o of active) {
            const k = o.team_name || "Ch\u01B0a g\u1EAFn nh\xF3m", g = groups[k] = groups[k] || { team_id: o.team_id, name: k, orders: 0, plan: 0, qc_pass: 0, late: 0, risk: 0, units: /* @__PURE__ */ new Set() };
            g.orders++;
            g.plan += o.plan_qty;
            g.qc_pass += o.qc_pass;
            g.units.add(o.unit);
            if (o.risk === "qua_han") g.late++;
            if (o.risk === "nguy_co") g.risk++;
          }
          const s = scope(ctx), ws = ctx.workshopId;
          const cnt = (sql, ...p) => db.prepare(`SELECT COUNT(*) n FROM (${sql})`).get(...p).n;
          const inScope = (alias = "o") => {
            const x = scope(ctx, alias);
            return { sql: x.sql, p: x.params };
          };
          const o1 = inScope();
          const mine = {
            // Việc cần CHÍNH người dùng làm (ký nhận / nhận việc)
            moves_to_sign: cnt(`SELECT 1 FROM stock_moves WHERE status = 'cho_ky_nhan' AND receiver_id = ?`, me),
            tasks_to_sign: cnt(`SELECT 1 FROM tasks WHERE status = 'cho_ky_nhan' AND assignee_id = ?`, me),
            transfers_to_receive: cnt(`SELECT 1 FROM wip_transfers WHERE status = 'cho_nhan' AND receiver_id = ?`, me),
            // Việc theo quyền của vai trò đang dùng, trong phạm vi, không phải chứng từ của chính mình
            reports_to_accept: can(ctx, "accept") ? cnt(`SELECT 1 FROM production_reports r JOIN production_orders o ON o.id = r.order_id WHERE r.status = 'cho_nghiem_thu' AND r.reported_by != ? AND ${o1.sql}`, me, ...o1.p) : 0,
            requests_to_issue: can(ctx, "stock") ? cnt(`SELECT 1 FROM material_requests q JOIN production_orders o ON o.id = q.order_id WHERE q.status = 'cho_kho' AND q.created_by != ? AND COALESCE(q.receiver_id, q.created_by) != ? ${ctx.warehouseId ? "AND q.warehouse_id = " + Number(ctx.warehouseId) : ""} AND ${o1.sql}`, me, me, ...o1.p) : 0,
            fg_to_confirm: can(ctx, "stock") ? cnt(`SELECT 1 FROM fg_receipts f JOIN production_orders o ON o.id = f.order_id WHERE f.status IN ('cho_kho_xac_nhan','nhap_mot_phan') AND f.requested_by != ? ${ctx.warehouseId ? "AND f.warehouse_id = " + Number(ctx.warehouseId) : ""} AND ${o1.sql}`, me, ...o1.p) : 0,
            orders_to_approve: can(ctx, "approve") ? orders.filter((o) => o.status === "cho_duyet" && o.created_by !== me).length : 0,
            plans_to_approve: can(ctx, "approve") ? cnt(`SELECT 1 FROM production_plans WHERE status = 'cho_duyet' AND created_by != ?`, me) : 0,
            settlements_to_approve: can(ctx, "approve") || can(ctx, "check") ? cnt(`SELECT 1 FROM order_settlements t JOIN production_orders o ON o.id = t.order_id WHERE t.status = 'cho_duyet' AND t.submitted_by != ? AND ${o1.sql}`, me, ...o1.p) : 0,
            docs_to_approve: can(ctx, "approve") ? cnt(`SELECT 1 FROM documents WHERE status = 'cho_duyet' AND created_by != ? ${ws ? "AND workshop_id = " + Number(ws) : ""}`, me) : 0,
            adjustments_to_approve: can(ctx, "approve") ? db.prepare(`SELECT target_type, target_id FROM qty_adjustments WHERE status = 'cho_duyet' AND created_by != ?`).all(me).filter((a) => {
              try {
                adjTarget(ctx, a.target_type, a.target_id);
                return true;
              } catch {
                return false;
              }
            }).length : 0,
            wip_diff_to_resolve: can(ctx, "approve") || can(ctx, "check") ? cnt(`SELECT 1 FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id JOIN production_orders o ON o.id = l.order_id WHERE t.diff_status = 'cho_xu_ly' AND t.sender_id != ? AND t.receiver_id != ? AND ${o1.sql}`, me, me, ...o1.p) : 0
          };
          void s;
          const wip = W.wipTotals(db, o1.sql, o1.p);
          res.json({
            kpi: {
              active: active.length,
              late: active.filter((o) => o.risk === "qua_han").length,
              at_risk: active.filter((o) => o.risk === "nguy_co").length,
              waiting_material: orders.filter((o) => o.status === "cho_vat_tu").length,
              waiting_qc: sum(active, "reports_waiting"),
              // Không cộng số lượng khác đơn vị tính (bộ / cây / cái): đếm số lệnh, số lô
              waiting_import_orders: active.filter((o) => o.waiting_import > 0).length,
              missing_orders: active.filter((o) => o.missing_qc > 0).length,
              wip_lots: wip.lots,
              wip_hold_lots: db.prepare(`SELECT COUNT(*) n FROM wip_lots l JOIN production_orders o ON o.id = l.order_id WHERE l.status = 'ton' AND l.qc_status != 'dat' AND ${o1.sql}`).get(...o1.p).n,
              wip_old: wip.old,
              transit: wip.transit
            },
            groups: Object.values(groups).map((g) => ({ ...g, units: [...g.units], progress: g.plan > 0 && g.units.size === 1 ? Math.round(g.qc_pass / g.plan * 1e3) / 10 : null })),
            attention: active.filter((o) => o.risk).sort((a, b) => (a.risk === "qua_han" ? 0 : 1) - (b.risk === "qua_han" ? 0 : 1) || (a.days_left ?? 0) - (b.days_left ?? 0)).slice(0, 8).map((o) => ({ id: o.id, code: o.code, sku_name: o.sku_name, team_name: o.team_name, unit: o.unit, plan_qty: o.plan_qty, qc_pass: o.qc_pass, missing_qc: o.missing_qc, progress: o.progress, due_date: o.due_date, days_left: o.days_left, risk: o.risk, status_label: o.status_label, manager_name: o.manager_name })),
            mine
          });
        });
        app.get("/api/stock/fg-balance", need("view"), (req, res) => {
          const w = ["f.status IN ('da_nhap','nhap_thieu','nhap_mot_phan')"], p = [];
          if (req.ctx.workshopId) {
            w.push("wh.workshop_id = ?");
            p.push(req.ctx.workshopId);
          }
          if (req.ctx.warehouseId) {
            w.push("wh.id = ?");
            p.push(req.ctx.warehouseId);
          }
          const rows = db.prepare(`SELECT wh.code AS warehouse_code, wh.name AS warehouse_name, k.code AS sku_code, k.name AS sku_name, k.unit, b.name AS brand_name,
        COALESCE(SUM(f.received_qty), 0) AS on_hand,
        COALESCE(SUM(CASE WHEN o.order_type = 'oem' THEN f.received_qty END), 0) AS oem_owned,
        GROUP_CONCAT(DISTINCT CASE WHEN o.order_type = 'oem' THEN cu.name END) AS oem_customers, COUNT(DISTINCT f.id) AS receipts
      FROM fg_receipts f JOIN production_orders o ON o.id = f.order_id JOIN skus k ON k.id = o.sku_id JOIN warehouses wh ON wh.id = f.warehouse_id
      LEFT JOIN brands b ON b.id = o.brand_id LEFT JOIN customers cu ON cu.id = o.customer_id WHERE ${w.join(" AND ")} GROUP BY wh.id, k.id ORDER BY wh.code, k.code`).all(...p);
          for (const r of rows) {
            const mv = db.prepare("SELECT COALESCE(SUM(m.qty), 0) v FROM fg_moves m JOIN warehouses w ON w.id = m.warehouse_id JOIN skus k ON k.id = m.sku_id WHERE w.code = ? AND k.code = ?").get(r.warehouse_code, r.sku_code).v;
            r.moved = mv;
            r.on_hand = Math.round((r.on_hand + mv) * 1e3) / 1e3;
          }
          res.json(rows.map((r) => ({ ...r, available_sale: Math.max(0, r.on_hand - r.oem_owned) })));
        });
        app.get("/api/production/teams", need("view"), (req, res) => {
          const w = ["t.active = 1"], p = [];
          if (req.ctx.workshopId) {
            w.push("t.workshop_id = ?");
            p.push(req.ctx.workshopId);
          }
          const teams = db.prepare(`SELECT t.*, COALESCE(t.product_group, pt.product_group) AS product_group, pt.name AS parent_name, w.code AS workshop_code, w.name AS workshop_name, u.full_name AS leader_name
      FROM teams t JOIN workshops w ON w.id = t.workshop_id LEFT JOIN teams pt ON pt.id = t.parent_id LEFT JOIN users u ON u.id = t.leader_id
      WHERE ${w.join(" AND ")} ORDER BY w.code, t.code`).all(...p);
          const mem = db.prepare(`SELECT m.*, u.full_name, u.username FROM team_members m JOIN users u ON u.id = m.user_id ORDER BY u.full_name`).all();
          const d = C.today();
          const norms = db.prepare("SELECT n.*, s.name AS stage_name, s.seq FROM stage_norms n JOIN stages s ON s.id = n.stage_id ORDER BY s.seq").all();
          const machines = db.prepare("SELECT * FROM machines WHERE active = 1 ORDER BY code").all();
          const stages = db.prepare("SELECT * FROM stages ORDER BY product_group, seq").all();
          res.json(teams.map((t) => ({
            ...t,
            members: mem.filter((m) => m.team_id === t.id).map((m) => ({ ...m, active: (!m.valid_from || m.valid_from <= d) && (!m.valid_to || m.valid_to >= d) })),
            stages: stages.filter((s) => s.product_group === t.product_group),
            norms: norms.filter((n) => n.team_id === t.id),
            machines: machines.filter((m) => m.team_id === t.id)
          })));
        });
        app.post("/api/production/teams/:id/norms", need("view"), idempotent((req) => {
          const t = db.prepare("SELECT * FROM teams WHERE id = ?").get(req.params.id);
          if (!t) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y nh\xF3m.");
          if (!can(req.ctx, "manage_catalog") && !(can(req.ctx, "submit") && (!req.ctx.teamId || req.ctx.teamId === t.id))) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n s\u1EEDa \u0111\u1ECBnh m\u1EE9c.");
          const b = req.body || {}, q = Number(b.qty_per_shift);
          const pg = t.product_group || (groupOf(t) || {}).product_group;
          if (!db.prepare("SELECT 1 FROM stages WHERE id = ? AND product_group = ?").get(b.stage_id, pg)) throw new Denied(400, "BAD_STAGE", "C\xF4ng \u0111o\u1EA1n kh\xF4ng thu\u1ED9c quy tr\xECnh c\u1EE7a nh\xF3m.");
          if (!(q > 0)) throw new Denied(400, "BAD_QTY", "\u0110\u1ECBnh m\u1EE9c ph\u1EA3i l\u1EDBn h\u01A1n 0.");
          const old = db.prepare("SELECT * FROM stage_norms WHERE team_id = ? AND stage_id = ?").get(t.id, b.stage_id);
          db.prepare("INSERT INTO stage_norms (team_id, stage_id, qty_per_shift, note) VALUES (?, ?, ?, ?) ON CONFLICT(team_id, stage_id) DO UPDATE SET qty_per_shift = excluded.qty_per_shift, note = excluded.note").run(t.id, b.stage_id, q, b.note || null);
          audit(db, { user: req.ctx.user, action: "sua_dinh_muc", objectType: "team", objectCode: t.code, changes: { cong_doan: b.stage_id, truoc: old ? old.qty_per_shift : null, sau: q }, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/production/teams/:id/members", need("view"), idempotent((req) => {
          const t = db.prepare("SELECT * FROM teams WHERE id = ?").get(req.params.id);
          if (!t) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y t\u1ED5.");
          if (!can(req.ctx, "manage_catalog") && !(can(req.ctx, "submit") && (!req.ctx.workshopId || req.ctx.workshopId === t.workshop_id) && (!req.ctx.teamId || req.ctx.teamId === t.id || req.ctx.teamId === t.parent_id))) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n ph\xE2n b\u1ED5 nh\xE2n s\u1EF1 v\xE0o nh\xF3m/t\u1ED5 n\xE0y.");
          const b = req.body || {}, uid = Number(b.user_id);
          if (!db.prepare("SELECT 1 FROM users WHERE id = ? AND active = 1").get(uid)) throw new Denied(400, "BAD_USER", "Nh\xE2n vi\xEAn kh\xF4ng h\u1EE3p l\u1EC7.");
          if (!isDate(b.valid_from) || !isDate(b.valid_to) || b.valid_from && b.valid_to && b.valid_to < b.valid_from) throw new Denied(400, "BAD_DATE", "Th\u1EDDi h\u1EA1n kh\xF4ng h\u1EE3p l\u1EC7.");
          const r = db.prepare("INSERT INTO team_members (team_id, user_id, valid_from, valid_to, note) VALUES (?, ?, ?, ?, ?)").run(t.id, uid, b.valid_from || C.today(), b.valid_to || null, b.note || null);
          audit(db, { user: req.ctx.user, action: "phan_bo_to", objectType: "team", objectCode: t.code, changes: { nhan_vien: uid, tu: b.valid_from || C.today(), den: b.valid_to || null }, ip: req.ip });
          return { ok: true, id: r.lastInsertRowid };
        }));
        app.post("/api/production/teams/:id/members/:mid/end", need("view"), idempotent((req) => {
          const t = db.prepare("SELECT * FROM teams WHERE id = ?").get(req.params.id);
          const m = t && db.prepare("SELECT * FROM team_members WHERE id = ? AND team_id = ?").get(req.params.mid, t.id);
          if (!m) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y ph\xE2n b\u1ED5.");
          if (!can(req.ctx, "manage_catalog") && !(can(req.ctx, "submit") && (!req.ctx.workshopId || req.ctx.workshopId === t.workshop_id) && !req.ctx.teamId)) throw new Denied(403, "FORBIDDEN", "Kh\xF4ng c\xF3 quy\u1EC1n.");
          const end = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
          db.prepare("UPDATE team_members SET valid_to = ? WHERE id = ?").run(end, m.id);
          audit(db, { user: req.ctx.user, action: "ket_thuc_phan_bo_to", objectType: "team", objectCode: t.code, changes: { nhan_vien: m.user_id, den: end }, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/production/stats", need("view"), (req, res) => {
          const s = scope(req.ctx);
          const from = req.query.from || new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10), to = req.query.to || C.today();
          const by = ["workshop", "team", "sku", "order", "worker", "brand", "stage", "oem"].includes(req.query.by) ? req.query.by : "workshop";
          const period = ["day", "week", "month", "all"].includes(req.query.period) ? req.query.period : "all";
          const KEY = {
            workshop: ["w.code", "w.name"],
            sku: ["k.code", "k.name"],
            order: ["o.code", "k.name"],
            worker: ["u.username", "u.full_name"],
            brand: ["COALESCE(b.code,'-')", "COALESCE(b.name,'Kh\xF4ng th\u01B0\u01A1ng hi\u1EC7u')"],
            stage: ["st.code", "st.name"],
            team: ["COALESCE(tm.code,'-')", "COALESCE(tm.name,'Ch\u01B0a g\u1EAFn nh\xF3m')"],
            oem: ["CASE WHEN o.order_type = 'oem' THEN COALESCE(cu.code,'OEM') ELSE 'NB' END", "CASE WHEN o.order_type = 'oem' THEN 'OEM \xB7 ' || COALESCE(cu.name,'') ELSE 'H\xE0ng n\u1ED9i b\u1ED9' END"]
          }[by];
          const f = [], fp = [];
          if (req.query.team) {
            f.push("r.team_id = ?");
            fp.push(Number(req.query.team));
          }
          if (req.query.workshop) {
            f.push("o.workshop_id = ?");
            fp.push(Number(req.query.workshop));
          }
          const P = { day: "r.work_date", week: "strftime('%Y-W%W', r.work_date)", month: "substr(r.work_date, 1, 7)", all: "'To\xE0n k\u1EF3'" }[period];
          const rows = db.prepare(`SELECT ${P} AS period, ${KEY[0]} AS key, ${KEY[1]} AS label,
        COALESCE(SUM(CASE WHEN r.status != 'tra_lai' THEN r.quantity END), 0) AS qty_done,
        COALESCE(SUM(CASE WHEN r.status = 'da_nghiem_thu' AND st.is_final = 1 THEN r.qc_pass END), 0) AS qc_pass_final,
        COALESCE(SUM(CASE WHEN r.status != 'tra_lai' THEN r.qty_defect + COALESCE(r.qc_defect, 0) END), 0) AS defect,
        COALESCE(SUM(CASE WHEN r.status != 'tra_lai' THEN r.qty_rework END), 0) AS rework,
        COUNT(DISTINCT r.reported_by || '|' || r.work_date) AS worker_days, GROUP_CONCAT(DISTINCT k.unit) AS units,
        COUNT(*) AS reports, GROUP_CONCAT(DISTINCT o.code) AS orders, GROUP_CONCAT(DISTINCT r.code) AS docs
      FROM production_reports r JOIN production_orders o ON o.id = r.order_id JOIN skus k ON k.id = o.sku_id JOIN workshops w ON w.id = o.workshop_id
      LEFT JOIN brands b ON b.id = o.brand_id LEFT JOIN customers cu ON cu.id = o.customer_id JOIN users u ON u.id = r.reported_by LEFT JOIN stages st ON st.id = r.stage_id LEFT JOIN teams tm ON tm.id = r.team_id
      WHERE r.work_date BETWEEN ? AND ? AND ${s.sql} ${f.length ? "AND " + f.join(" AND ") : ""} GROUP BY 1, 2, 3 ORDER BY 1, 2`).all(from, to, ...s.params, ...fp);
          const loss = db.prepare(`SELECT COALESCE(-SUM(e.qty), 0) v FROM wip_events e JOIN wip_lots l ON l.id = e.lot_id JOIN production_orders o ON o.id = l.order_id
      WHERE e.action IN ('hao_hut','huy') AND substr(e.at, 1, 10) BETWEEN ? AND ? AND ${s.sql}`).get(from, to, ...s.params).v;
          res.json({ from, to, by, period, wip_loss: loss, rows: rows.map((r) => ({
            ...r,
            units: r.units ? r.units.split(",") : [],
            mixed_units: !!(r.units && r.units.includes(",")),
            productivity: r.worker_days ? Math.round(r.qty_done / r.worker_days * 10) / 10 : null,
            defect_rate: r.qty_done ? Math.round(r.defect / r.qty_done * 1e3) / 10 : null,
            orders: r.orders ? r.orders.split(",") : [],
            docs: r.docs ? r.docs.split(",").slice(0, 30) : []
          })) });
        });
        app.get("/api/production/workers", need("view"), (req, res) => {
          const ws = req.ctx.workshopId, d = C.today();
          const rows = db.prepare(`SELECT DISTINCT u.id, u.full_name FROM users u JOIN user_roles r ON r.user_id = u.id WHERE u.active = 1 AND (? IS NULL OR r.workshop_id = ? OR r.workshop_id IS NULL) ORDER BY u.full_name`).all(ws || null, ws || null);
          const mem = db.prepare(`SELECT user_id, team_id FROM team_members WHERE (valid_from IS NULL OR valid_from <= ?) AND (valid_to IS NULL OR valid_to >= ?) UNION SELECT leader_id, id FROM teams WHERE leader_id IS NOT NULL AND active = 1`).all(d, d);
          const out = rows.map((u) => ({ ...u, teams: mem.filter((m) => m.user_id === u.id).map((m) => m.team_id) }));
          res.json(req.query.team ? out.filter((u) => u.teams.includes(Number(req.query.team))) : out);
        });
        void ROLE_DEFS;
      };
    }
  });

  // src/routes/v28.js
  var require_v28 = __commonJS({
    "src/routes/v28.js"(exports, module) {
      "use strict";
      var { can, stripSensitive } = require_permissions();
      var { audit } = require_audit();
      var { Denied } = require_approval();
      var { balanceOf, nextCode: coreNextCode } = require_stock_core();
      var C = require_production_core();
      var V = require_v28_core();
      var yymm = (d) => String(d || C.today()).slice(2, 7).replace("-", "");
      var nextCode = (db, table, prefix, d) => coreNextCode(db, table, `${prefix}-${yymm(d)}-`);
      var r0 = (x) => Math.round(x || 0);
      var r3 = (x) => Math.round((x || 0) * 1e3) / 1e3;
      var isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
      var KIND_LABEL = { khach_hang: "Kh\xE1ch h\xE0ng", ncc: "Nh\xE0 cung c\u1EA5p" };
      var NPD_STAGES = { y_tuong: "\xDD t\u01B0\u1EDFng", lam_mau: "L\xE0m m\u1EABu", thu_nghiem: "Th\u1EED nghi\u1EC7m", cho_duyet: "Ch\u1EDD duy\u1EC7t", chuyen_san_xuat: "Chuy\u1EC3n s\u1EA3n xu\u1EA5t", dung: "D\u1EEBng" };
      var NPD_NEXT = { y_tuong: ["lam_mau", "dung"], lam_mau: ["thu_nghiem", "y_tuong", "dung"], thu_nghiem: ["cho_duyet", "lam_mau", "dung"], cho_duyet: ["chuyen_san_xuat", "thu_nghiem", "dung"], chuyen_san_xuat: [], dung: [] };
      var POOL_KIND = { dien_nuoc: "\u0110i\u1EC7n, n\u01B0\u1EDBc", khau_hao: "Kh\u1EA5u hao m\xE1y m\xF3c", chung: "Chi ph\xED s\u1EA3n xu\u1EA5t chung kh\xE1c", khac: "Kh\xE1c" };
      var POOL_BASIS = { san_luong: "Theo s\u1EA3n l\u01B0\u1EE3ng \u0111\u1EA1t QC", tien_cong: "Theo ti\u1EC1n c\xF4ng \u0111\xE3 duy\u1EC7t", vat_tu: "Theo chi ph\xED v\u1EADt t\u01B0" };
      var MISA_TYPES = { vat_tu: "V\u1EADt t\u01B0 / b\xE1n th\xE0nh ph\u1EA9m", thanh_pham: "Th\xE0nh ph\u1EA9m / h\xE0ng h\xF3a", khach_hang: "Kh\xE1ch h\xE0ng", nha_cung_cap: "Nh\xE0 cung c\u1EA5p", kho: "Kho", dvt: "\u0110\u01A1n v\u1ECB t\xEDnh", chung_tu: "Lo\u1EA1i ch\u1EE9ng t\u1EEB" };
      var DOC_TYPES = { nhap_kho: "Phi\u1EBFu nh\u1EADp kho v\u1EADt t\u01B0", xuat_kho: "Phi\u1EBFu xu\u1EA5t kho v\u1EADt t\u01B0", nhap_tp: "Phi\u1EBFu nh\u1EADp kho th\xE0nh ph\u1EA9m", xuat_ban: "Phi\u1EBFu xu\u1EA5t b\xE1n h\xE0ng", tien_cong: "B\u1EA3ng ti\u1EC1n c\xF4ng s\u1EA3n xu\u1EA5t" };
      var MISA_STATUS = { chua_chuyen: "Ch\u01B0a chuy\u1EC3n", da_chuyen: "\u0110\xE3 chuy\u1EC3n", da_doi_chieu: "\u0110\xE3 \u0111\u1ED1i chi\u1EBFu", chenh_lech: "C\xF3 ch\xEAnh l\u1EC7ch" };
      var SI = require_supplier_items();
      module.exports = function v28Routes(app, db, { need, idempotent }) {
        const strip = (ctx, x) => stripSensitive(ctx, x);
        const any = (...acts) => (req, res, next) => acts.some((a) => can(req.ctx, a)) ? next() : res.status(403).json({ error: "Vai tr\xF2 hi\u1EC7n t\u1EA1i kh\xF4ng c\xF3 quy\u1EC1n th\u1EF1c hi\u1EC7n thao t\xE1c n\xE0y.", code: "FORBIDDEN" });
        const viewAuth = need("view");
        const chain = (...mw) => mw;
        const partner = (id) => db.prepare("SELECT * FROM customers WHERE id = ? AND active = 1").get(Number(id));
        const wh = (id) => db.prepare("SELECT * FROM warehouses WHERE id = ? AND active = 1").get(Number(id));
        const USAGE = [
          ["stock_moves", "phi\u1EBFu nh\u1EADp/xu\u1EA5t kho"],
          ["bom_items", "\u0111\u1ECBnh m\u1EE9c BOM"],
          ["material_request_lines", "y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0"],
          ["purchase_request_lines", "\u0111\u1EC1 ngh\u1ECB mua"],
          ["purchase_order_lines", "\u0111\u01A1n mua"],
          ["report_materials", "b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng"],
          ["consumable_cycles", "chu k\u1EF3 v\u1EADt t\u01B0 ph\u1EE5"],
          ["item_conversions", "phi\u1EBFu chuy\u1EC3n \u0111\u1ED5i"]
        ];
        const usageOf = (mid) => USAGE.map(([t, l]) => [l, db.prepare(`SELECT COUNT(*) n FROM ${t} WHERE material_id = ?`).get(mid).n]).filter((x) => x[1] > 0);
        app.get("/api/catalog03/items", viewAuth, (req, res) => {
          const t = req.query.type === "btp" ? "category = 'ban_thanh_pham'" : "category != 'ban_thanh_pham'";
          const all = req.query.all === "1" && can(req.ctx, "manage_catalog");
          res.json(db.prepare(`SELECT m.*, (SELECT misa_code FROM misa_map WHERE object_type = 'vat_tu' AND local_code = m.code) AS misa_code FROM materials m WHERE ${all ? "1=1" : "active = 1"} AND ${t} ORDER BY active DESC, category, code`).all().map((r) => {
            const u = all ? usageOf(r.id) : [];
            return strip(req.ctx, { ...r, used: u.length > 0, usage: u.map(([l, n]) => `${n} ${l}`) });
          }));
        });
        app.patch("/api/catalog03/items/:id", need("manage_catalog"), (req, res) => {
          const m = db.prepare("SELECT * FROM materials WHERE id = ?").get(Number(req.params.id));
          if (!m) return res.status(404).json({ error: "Kh\xF4ng c\xF3 v\u1EADt t\u01B0 n\xE0y." });
          const b = req.body || {}, v = {}, used = usageOf(m.id);
          const fail = (code, msg) => res.status(409).json({ error: msg, code });
          if ("code" in b) {
            const c = String(b.code || "").trim().toUpperCase();
            if (!/^[A-Z0-9._-]{1,30}$/.test(c)) return res.status(400).json({ error: "M\xE3 ch\u1EC9 g\u1ED3m ch\u1EEF, s\u1ED1, d\u1EA5u . _ - (t\u1ED1i \u0111a 30 k\xFD t\u1EF1).", code: "BAD_CODE" });
            if (c !== m.code) {
              if (used.length) return fail("CODE_LOCKED", `M\xE3 ${m.code} \u0111\xE3 d\xF9ng tr\xEAn ${used.map(([l, n]) => n + " " + l).join(", ")} \u2014 kh\xF4ng \u0111\u1ED5i m\xE3 \u0111\u01B0\u1EE3c (ch\u1EE9ng t\u1EEB c\u0169 s\u1EBD sai). C\xF3 th\u1EC3 s\u1EEDa t\xEAn.`);
              if (db.prepare("SELECT 1 FROM materials WHERE code = ? AND id != ?").get(c, m.id)) return fail("DUPLICATE_CODE", `M\xE3 ${c} \u0111\xE3 c\xF3.`);
              v.code = c;
            }
          }
          if ("name" in b) {
            const n = String(b.name || "").trim();
            if (!n || n.length > 200) return res.status(400).json({ error: "T\xEAn kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EC3 tr\u1ED1ng.", code: "BAD_FIELD" });
            v.name = n;
          }
          if ("unit" in b) {
            const u = String(b.unit || "").trim();
            if (!u) return res.status(400).json({ error: "\u0110\u01A1n v\u1ECB kh\xF4ng \u0111\u01B0\u1EE3c \u0111\u1EC3 tr\u1ED1ng.", code: "BAD_FIELD" });
            if (u !== m.unit && db.prepare("SELECT 1 FROM stock_moves WHERE material_id = ?").get(m.id)) return fail("UNIT_LOCKED", `\u0110\xE3 c\xF3 phi\u1EBFu kho theo \u0111\u01A1n v\u1ECB "${m.unit}", kh\xF4ng \u0111\u1ED5i \u0111\u01A1n v\u1ECB nh\u1EADp kho \u0111\u01B0\u1EE3c. D\xF9ng "\u0110\u01A1n v\u1ECB khi s\u1EED d\u1EE5ng" v\xE0 "H\u1EC7 s\u1ED1 quy \u0111\u1ED5i" n\u1EBFu c\u1EA7n.`);
            v.unit = u;
          }
          if ("category" in b && m.category !== "ban_thanh_pham") {
            if (!["chinh", "phu", "bao_bi"].includes(b.category)) return res.status(400).json({ error: "Nh\xF3m v\u1EADt t\u01B0 kh\xF4ng h\u1EE3p l\u1EC7." });
            v.category = b.category;
          }
          if ("consume_method" in b && m.category !== "ban_thanh_pham") {
            if (!["dinh_muc", "chu_ky", "dong_goi"].includes(b.consume_method)) return res.status(400).json({ error: "C\xE1ch t\xEDnh ti\xEAu hao kh\xF4ng h\u1EE3p l\u1EC7." });
            v.consume_method = b.consume_method;
          }
          for (const k of ["use_unit", "group_name"]) if (k in b) v[k] = b[k] === "" || b[k] == null ? null : String(b[k]).trim().slice(0, 100);
          if ("brand_id" in b) {
            const bid = Number(b.brand_id) || null;
            if (bid && !db.prepare(`SELECT 1 FROM brands WHERE id = ? AND active = 1 AND approval_status != 'tu_choi'`).get(bid)) return res.status(400).json({ error: "Th\u01B0\u01A1ng hi\u1EC7u kh\xF4ng h\u1EE3p l\u1EC7.", code: "BAD_BRAND" });
            if (bid && (v.category || m.category) !== "bao_bi") return res.status(400).json({ error: "Ch\u1EC9 bao b\xEC, tem nh\xE3n m\u1EDBi g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u.", code: "NOT_PACKAGING" });
            v.brand_id = bid;
          }
          for (const k of ["conv_factor", "min_stock"]) if (k in b) {
            const x = b[k] === "" || b[k] == null ? k === "min_stock" ? 0 : null : Number(b[k]);
            if (x != null && !(x >= 0)) return res.status(400).json({ error: "S\u1ED1 kh\xF4ng h\u1EE3p l\u1EC7." });
            v[k] = x;
          }
          if ("unit_price" in b && req.ctx.sensitive) {
            const x = b.unit_price === "" || b.unit_price == null ? null : Math.round(Number(b.unit_price));
            if (x != null && !(x >= 0)) return res.status(400).json({ error: "Gi\xE1 v\u1ED1n kh\xF4ng h\u1EE3p l\u1EC7." });
            v.unit_price = x;
          }
          if ("active" in b) {
            const act = b.active ? 1 : 0;
            if (!act) {
              const onHand = db.prepare(`SELECT COALESCE(SUM((CASE WHEN move_type = 'nhap' THEN 1 ELSE -1 END) * COALESCE(received_qty, quantity)), 0) v FROM stock_moves WHERE material_id = ? AND status IN ('da_ky_nhan','nhan_thieu')`).get(m.id).v;
              if (onHand > 1e-9) return fail("HAS_STOCK", `C\xF2n t\u1ED3n ${Math.round(onHand * 1e3) / 1e3} ${m.unit} trong kho. Xu\u1EA5t h\u1EBFt ho\u1EB7c \u0111i\u1EC1u ch\u1EC9nh t\u1ED3n tr\u01B0\u1EDBc khi ng\u1EEBng s\u1EED d\u1EE5ng.`);
              const bom = db.prepare(`SELECT k.code, b.version FROM bom_items bi JOIN boms b ON b.id = bi.bom_id JOIN skus k ON k.id = b.sku_id WHERE bi.material_id = ? AND b.status = 'da_duyet'
          AND b.id = (SELECT id FROM boms WHERE sku_id = b.sku_id AND status = 'da_duyet' ORDER BY version DESC LIMIT 1)`).all(m.id);
              if (bom.length) return fail("IN_BOM", `\u0110ang c\xF3 trong \u0111\u1ECBnh m\u1EE9c \u0111ang d\xF9ng: ${bom.map((x) => x.code + " v" + x.version).join(", ")}. L\u1EADp BOM m\u1EDBi kh\xF4ng c\xF3 v\u1EADt t\u01B0 n\xE0y tr\u01B0\u1EDBc.`);
            }
            v.active = act;
          }
          const cols = Object.keys(v).filter((k) => v[k] !== m[k]);
          if (!cols.length) return res.json({ ok: true });
          db.prepare(`UPDATE materials SET ${cols.map((c) => c + " = ?").join(", ")} WHERE id = ?`).run(...cols.map((c) => v[c]), m.id);
          if (v.code && v.code !== m.code) db.prepare(`UPDATE misa_map SET local_code = ? WHERE object_type = 'vat_tu' AND local_code = ?`).run(v.code, m.code);
          audit(db, {
            user: req.ctx.user,
            action: "active" in v && cols.includes("active") ? v.active ? "dung_lai_vat_tu" : "ngung_vat_tu" : "sua_vat_tu",
            objectType: "materials",
            objectCode: m.code,
            changes: Object.fromEntries(cols.map((c) => [c, [m[c], v[c]]])),
            reason: b.reason || null,
            ip: req.ip
          });
          res.json({ ok: true });
        });
        app.delete("/api/catalog03/items/:id", need("manage_catalog"), (req, res) => {
          const m = db.prepare("SELECT * FROM materials WHERE id = ?").get(Number(req.params.id));
          if (!m) return res.status(404).json({ error: "Kh\xF4ng c\xF3 v\u1EADt t\u01B0 n\xE0y." });
          const used = usageOf(m.id);
          if (used.length) return res.status(409).json({ error: `Kh\xF4ng x\xF3a \u0111\u01B0\u1EE3c: ${m.code} \u0111\xE3 c\xF3 ${used.map(([l, n]) => n + " " + l).join(", ")}. H\xE3y d\xF9ng "Ng\u1EEBng s\u1EED d\u1EE5ng".`, code: "IN_USE" });
          const reason = String((req.body || {}).reason || "").trim();
          if (!reason) return res.status(400).json({ error: "Ghi l\xFD do x\xF3a.", code: "REASON_REQUIRED" });
          db.prepare(`DELETE FROM misa_map WHERE object_type = 'vat_tu' AND local_code = ?`).run(m.code);
          db.prepare("DELETE FROM materials WHERE id = ?").run(m.id);
          audit(db, { user: req.ctx.user, action: "xoa_vat_tu_tao_nham", objectType: "materials", objectCode: m.code, changes: m, reason, ip: req.ip });
          res.json({ ok: true });
        });
        app.get("/api/catalog03/finished", viewAuth, (req, res) => {
          res.json(db.prepare(`SELECT k.id, k.code, k.name, k.unit, k.kind, k.product_group, k.safety_stock, b.name AS brand_name,
        (SELECT version FROM boms WHERE sku_id = k.id AND status = 'da_duyet' ORDER BY version DESC LIMIT 1) AS bom_version,
        (SELECT COUNT(*) FROM pack_specs WHERE sku_id = k.id AND active = 1) AS pack_specs,
        (SELECT version FROM product_standards WHERE sku_id = k.id AND status = 'da_duyet' ORDER BY version DESC LIMIT 1) AS standard_version,
        (SELECT misa_code FROM misa_map WHERE object_type = 'thanh_pham' AND local_code = k.code) AS misa_code
      FROM skus k LEFT JOIN brands b ON b.id = k.brand_id WHERE k.active = 1 ORDER BY k.kind, k.code`).all());
        });
        app.get("/api/catalog03/boms", viewAuth, (req, res) => {
          const w = req.query.sku_id ? "WHERE b.sku_id = ?" : "";
          res.json(db.prepare(`SELECT b.id, b.sku_id, b.version, b.status, b.effective_from, b.note, b.created_at, b.approved_at, k.code AS sku_code, k.name AS sku_name, k.unit,
        c.full_name AS created_by_name, a.full_name AS approved_by_name, (SELECT COUNT(*) FROM production_orders WHERE bom_id = b.id) AS orders_using, (SELECT COUNT(*) FROM bom_items WHERE bom_id = b.id) AS items
      FROM boms b JOIN skus k ON k.id = b.sku_id JOIN users c ON c.id = b.created_by LEFT JOIN users a ON a.id = b.approved_by ${w} ORDER BY k.code, b.version DESC`).all(...w ? [Number(req.query.sku_id)] : []));
        });
        app.get("/api/standards", viewAuth, (req, res) => {
          const w = req.query.sku_id ? "WHERE s.sku_id = ?" : "";
          res.json(db.prepare(`SELECT s.*, k.code AS sku_code, k.name AS sku_name, c.full_name AS created_by_name, a.full_name AS approved_by_name FROM product_standards s JOIN skus k ON k.id = s.sku_id
      JOIN users c ON c.id = s.created_by LEFT JOIN users a ON a.id = s.approved_by ${w} ORDER BY k.code, s.version DESC`).all(...w ? [Number(req.query.sku_id)] : []).map((s) => ({ ...s, items: JSON.parse(s.items_json), can_approve: s.status === "cho_duyet" && can(req.ctx, "approve") && s.created_by !== req.ctx.user.id })));
        });
        app.post("/api/standards", any("create", "manage_catalog"), idempotent((req) => {
          const b = req.body || {}, sku = db.prepare("SELECT * FROM skus WHERE id = ?").get(Number(b.sku_id));
          if (!sku) throw new Denied(400, "BAD_SKU", "Ch\u01B0a ch\u1ECDn s\u1EA3n ph\u1EA9m.");
          if (req.ctx.ownOnly) throw new Denied(403, "FORBIDDEN", "Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t kh\xF4ng l\u1EADp quy chu\u1EA9n.");
          const items = (Array.isArray(b.items) ? b.items : []).map((i) => ({ criterion: String(i.criterion || "").trim(), value: String(i.value || "").trim(), tolerance: String(i.tolerance || "").trim(), method: String(i.method || "").trim() })).filter((i) => i.criterion);
          if (!items.length) throw new Denied(400, "NO_ITEMS", "Quy chu\u1EA9n ph\u1EA3i c\xF3 \xEDt nh\u1EA5t m\u1ED9t ti\xEAu ch\xED.");
          const v = (db.prepare("SELECT MAX(version) v FROM product_standards WHERE sku_id = ?").get(sku.id).v || 0) + 1;
          const code = `QC-${sku.code}-v${v}`;
          db.prepare("INSERT INTO product_standards (code, sku_id, version, items_json, effective_from, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(code, sku.id, v, JSON.stringify(items), b.effective_from || null, b.note || null, req.ctx.user.id, C.nowIso());
          audit(db, { user: req.ctx.user, action: "tao_quy_chuan", objectType: "product_standard", objectCode: code, changes: { tieu_chi: items.length }, ip: req.ip });
          return { ok: true, code, version: v };
        }));
        app.post("/api/standards/:id/approve", need("approve"), idempotent((req) => {
          const s = db.prepare("SELECT * FROM product_standards WHERE id = ?").get(Number(req.params.id));
          if (!s || s.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "Quy chu\u1EA9n kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
          if (s.created_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi l\u1EADp kh\xF4ng t\u1EF1 duy\u1EC7t quy chu\u1EA9n.");
          db.prepare(`UPDATE product_standards SET status = 'ngung' WHERE sku_id = ? AND status = 'da_duyet'`).run(s.sku_id);
          db.prepare(`UPDATE product_standards SET status = 'da_duyet', approved_by = ?, approved_at = ? WHERE id = ?`).run(req.ctx.user.id, C.nowIso(), s.id);
          audit(db, { user: req.ctx.user, action: "duyet_quy_chuan", objectType: "product_standard", objectCode: s.code, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/npd", viewAuth, (req, res) => {
          const ev = db.prepare("SELECT e.*, u.full_name FROM npd_events e JOIN users u ON u.id = e.user_id WHERE project_id = ? ORDER BY e.id DESC");
          res.json(db.prepare(`SELECT p.*, u.full_name AS owner_name, b.name AS brand_name, c.name AS customer_name, k.code AS sku_code FROM npd_projects p JOIN users u ON u.id = p.owner_id
      LEFT JOIN brands b ON b.id = p.brand_id LEFT JOIN customers c ON c.id = p.customer_id LEFT JOIN skus k ON k.id = p.sku_id ORDER BY p.stage IN ('chuyen_san_xuat','dung'), p.id DESC`).all().map((p) => ({ ...p, stage_label: NPD_STAGES[p.stage], next: NPD_NEXT[p.stage].map((s) => [s, NPD_STAGES[s]]), events: ev.all(p.id) })));
        });
        app.post("/api/npd", any("create", "manage_catalog"), idempotent((req) => {
          const b = req.body || {};
          if (req.ctx.ownOnly) throw new Denied(403, "FORBIDDEN", "Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t kh\xF4ng l\u1EADp d\u1EF1 \xE1n s\u1EA3n ph\u1EA9m m\u1EDBi.");
          if (!String(b.name || "").trim()) throw new Denied(400, "BAD_NAME", "Nh\u1EADp t\xEAn s\u1EA3n ph\u1EA9m / d\u1EF1 \xE1n.");
          const code = nextCode(db, "npd_projects", "SPM"), at = C.nowIso();
          const id = db.prepare(`INSERT INTO npd_projects (code, name, product_group, brand_id, customer_id, owner_id, target_date, note, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, String(b.name).trim(), b.product_group || null, Number(b.brand_id) || null, Number(b.customer_id) || null, Number(b.owner_id) || req.ctx.user.id, b.target_date || null, b.note || null, req.ctx.user.id, at, at).lastInsertRowid;
          db.prepare("INSERT INTO npd_events (project_id, from_stage, to_stage, note, user_id, at) VALUES (?, NULL, ?, ?, ?, ?)").run(id, "y_tuong", "T\u1EA1o d\u1EF1 \xE1n", req.ctx.user.id, at);
          audit(db, { user: req.ctx.user, action: "tao_du_an_spm", objectType: "npd", objectCode: code, ip: req.ip });
          return { ok: true, code };
        }));
        app.post("/api/npd/:id/stage", any("create", "manage_catalog", "approve"), idempotent((req) => {
          const b = req.body || {}, p = db.prepare("SELECT * FROM npd_projects WHERE id = ?").get(Number(req.params.id));
          if (!p) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 d\u1EF1 \xE1n.");
          if (!NPD_NEXT[p.stage].includes(b.to)) throw new Denied(409, "INVALID_STATE", `Kh\xF4ng chuy\u1EC3n \u0111\u01B0\u1EE3c t\u1EEB "${NPD_STAGES[p.stage]}" sang b\u01B0\u1EDBc n\xE0y.`);
          const note = String(b.note || "").trim();
          if ((b.to === "dung" || ["y_tuong", "lam_mau", "thu_nghiem"].includes(b.to) && NPD_NEXT[p.stage][0] !== b.to) && !note) throw new Denied(400, "REASON_REQUIRED", "D\u1EEBng ho\u1EB7c quay l\u1EA1i b\u01B0\u1EDBc tr\u01B0\u1EDBc ph\u1EA3i ghi l\xFD do.");
          let sku = p.sku_id;
          if (b.to === "chuyen_san_xuat") {
            if (!can(req.ctx, "approve")) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 ng\u01B0\u1EDDi c\xF3 quy\u1EC1n ph\xEA duy\u1EC7t \u0111\u01B0\u1EE3c chuy\u1EC3n s\u1EA3n ph\u1EA9m m\u1EDBi sang s\u1EA3n xu\u1EA5t.");
            if (p.created_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi l\u1EADp d\u1EF1 \xE1n kh\xF4ng t\u1EF1 duy\u1EC7t chuy\u1EC3n s\u1EA3n xu\u1EA5t.");
            sku = Number(b.sku_id) || p.sku_id;
            if (!sku || !db.prepare(`SELECT 1 FROM boms WHERE sku_id = ? AND status = 'da_duyet'`).get(sku)) throw new Denied(409, "NO_BOM", "Ph\u1EA3i c\xF3 m\xE3 th\xE0nh ph\u1EA9m v\xE0 \u0111\u1ECBnh m\u1EE9c (BOM) \u0111\xE3 duy\u1EC7t tr\u01B0\u1EDBc khi chuy\u1EC3n s\u1EA3n xu\u1EA5t.");
          }
          db.prepare("UPDATE npd_projects SET stage = ?, sku_id = ?, updated_at = ? WHERE id = ?").run(b.to, sku || null, C.nowIso(), p.id);
          db.prepare("INSERT INTO npd_events (project_id, from_stage, to_stage, note, user_id, at) VALUES (?, ?, ?, ?, ?, ?)").run(p.id, p.stage, b.to, note || null, req.ctx.user.id, C.nowIso());
          audit(db, { user: req.ctx.user, action: "chuyen_buoc_spm", objectType: "npd", objectCode: p.code, changes: { tu: p.stage, sang: b.to }, reason: note || null, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/conversions", viewAuth, (req, res) => {
          res.json(db.prepare(`SELECT c.*, k.code AS sku_code, k.name AS sku_name, k.unit AS sku_unit, m.code AS material_code, m.name AS material_name, m.unit AS material_unit,
        fw.code AS from_wh, tw.code AS to_wh, u.full_name AS created_by_name, a.full_name AS approved_by_name, s.code AS move_code, s.status AS move_status
      FROM item_conversions c JOIN skus k ON k.id = c.sku_id JOIN materials m ON m.id = c.material_id JOIN warehouses fw ON fw.id = c.from_warehouse_id JOIN warehouses tw ON tw.id = c.to_warehouse_id
      JOIN users u ON u.id = c.created_by LEFT JOIN users a ON a.id = c.approved_by LEFT JOIN stock_moves s ON s.id = c.move_id ORDER BY c.id DESC`).all().map((c) => strip(req.ctx, { ...c, value: c.unit_value == null ? null : r0(c.unit_value * c.qty), can_approve: c.status === "cho_duyet" && (can(req.ctx, "approve") || can(req.ctx, "account")) && c.created_by !== req.ctx.user.id })));
        });
        app.post("/api/conversions", any("stock", "create", "account"), idempotent((req) => {
          const b = req.body || {}, ctx = req.ctx;
          if (ctx.ownOnly) throw new Denied(403, "FORBIDDEN", "Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t kh\xF4ng l\u1EADp chuy\u1EC3n \u0111\u1ED5i h\xE0ng h\xF3a.");
          const sku = db.prepare("SELECT * FROM skus WHERE id = ?").get(Number(b.sku_id)), mat = db.prepare("SELECT * FROM materials WHERE id = ? AND active = 1").get(Number(b.material_id));
          const fw = wh(b.from_warehouse_id), tw = wh(b.to_warehouse_id);
          if (!sku || !mat || !fw || !tw) throw new Denied(400, "BAD_INPUT", "Ch\u1ECDn \u0111\u1EE7 m\u1EB7t h\xE0ng, kho xu\u1EA5t, v\u1EADt t\u01B0 nh\u1EADn v\xE0 kho nh\u1EADn.");
          const qty = Number(b.qty), factor = Number(b.factor || 1), reason = String(b.reason || "").trim(), date = b.doc_date || C.today();
          if (!(qty > 0) || !(factor > 0)) throw new Denied(400, "BAD_QTY", "S\u1ED1 l\u01B0\u1EE3ng v\xE0 h\u1EC7 s\u1ED1 quy \u0111\u1ED5i ph\u1EA3i l\u1EDBn h\u01A1n 0.");
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Ghi l\xFD do chuy\u1EC3n \u0111\u1ED5i.");
          V.assertOpen(db, date);
          const bal = V.fgOnHand(db, fw.id, sku.id);
          if (qty > bal.available) throw new Denied(409, "INSUFFICIENT_STOCK", `T\u1ED3n ${sku.code} t\u1EA1i ${fw.code} ch\u1EC9 c\xF2n ${bal.available} ${sku.unit}.`);
          const unitValue = b.unit_value != null && b.unit_value !== "" && ctx.sensitive ? Number(b.unit_value) : V.fgUnitCost(db, sku.id);
          if (unitValue == null) throw new Denied(400, "NO_VALUE", "Ch\u01B0a x\xE1c \u0111\u1ECBnh \u0111\u01B0\u1EE3c gi\xE1 tr\u1ECB h\xE0ng: k\u1EBF to\xE1n nh\u1EADp \u0111\u01A1n gi\xE1 k\u1EBF th\u1EEBa.");
          const origin = String(b.origin || "").trim() || `K\u1EBF th\u1EEBa t\u1EEB t\u1ED3n ${sku.code} t\u1EA1i kho ${fw.code}`;
          const code = nextCode(db, "item_conversions", "CD", date);
          db.prepare(`INSERT INTO item_conversions (code, sku_id, from_warehouse_id, qty, unit_value, material_id, to_warehouse_id, factor, to_qty, origin, reason, created_by, doc_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, sku.id, fw.id, qty, unitValue, mat.id, tw.id, factor, r3(qty * factor), origin, reason, ctx.user.id, date, C.nowIso());
          audit(db, { user: ctx.user, action: "tao_chuyen_doi", objectType: "item_conversion", objectCode: code, changes: { hang: sku.code, so_luong: qty, vat_tu: mat.code, he_so: factor }, reason, ip: req.ip });
          return { ok: true, code };
        }));
        app.post("/api/conversions/:id/decide", any("approve", "account"), idempotent((req) => {
          const b = req.body || {}, c = db.prepare("SELECT * FROM item_conversions WHERE id = ?").get(Number(req.params.id));
          if (!c || c.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "Phi\u1EBFu kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
          if (c.created_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi l\u1EADp kh\xF4ng t\u1EF1 duy\u1EC7t chuy\u1EC3n \u0111\u1ED5i.");
          if (b.decision === "tu_choi") {
            if (!String(b.note || "").trim()) throw new Denied(400, "REASON_REQUIRED", "T\u1EEB ch\u1ED1i ph\u1EA3i c\xF3 l\xFD do.");
            db.prepare(`UPDATE item_conversions SET status = 'tu_choi', approved_by = ?, approved_at = ?, reason = reason || ' | T\u1EEB ch\u1ED1i: ' || ? WHERE id = ?`).run(req.ctx.user.id, C.nowIso(), b.note, c.id);
            return { ok: true };
          }
          V.assertOpen(db, c.doc_date);
          const bal = V.fgOnHand(db, c.from_warehouse_id, c.sku_id);
          if (c.qty > bal.onHand) throw new Denied(409, "INSUFFICIENT_STOCK", "T\u1ED3n h\xE0ng kh\xF4ng c\xF2n \u0111\u1EE7 \u0111\u1EC3 chuy\u1EC3n \u0111\u1ED5i.");
          const at = C.nowIso();
          const fg = db.prepare(`INSERT INTO fg_moves (code, warehouse_id, sku_id, qty, move_type, unit_cost, ref_type, ref_id, doc_date, created_by, created_at) VALUES (?, ?, ?, ?, 'chuyen_doi', ?, 'item_conversion', ?, ?, ?, ?)`).run(c.code, c.from_warehouse_id, c.sku_id, -c.qty, c.unit_value, c.id, c.doc_date, req.ctx.user.id, at).lastInsertRowid;
          const tw = db.prepare("SELECT * FROM warehouses WHERE id = ?").get(c.to_warehouse_id);
          const mv = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, note, created_by, receiver_id, created_at, doc_date, source)
      VALUES (?, 'nhap', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'chuyen_noi_bo')`).run(
            coreNextCode(db, "stock_moves", `PN-${yymm(c.doc_date)}-`),
            tw.id,
            c.material_id,
            c.to_qty,
            r0(c.unit_value * c.qty / c.to_qty),
            V.periodOf(c.doc_date),
            c.code,
            `Chuy\u1EC3n \u0111\u1ED5i t\u1EEB h\xE0ng kinh doanh \u2014 ${c.origin}`,
            req.ctx.user.id,
            tw.keeper_id || req.ctx.user.id,
            at,
            c.doc_date
          ).lastInsertRowid;
          db.prepare(`UPDATE item_conversions SET status = 'da_duyet', approved_by = ?, approved_at = ?, move_id = ?, fg_move_id = ? WHERE id = ?`).run(req.ctx.user.id, at, mv, fg, c.id);
          audit(db, { user: req.ctx.user, action: "duyet_chuyen_doi", objectType: "item_conversion", objectCode: c.code, changes: { gia_tri: r0(c.unit_value * c.qty) }, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/partners", viewAuth, (req, res) => {
          const k = req.query.kind, w = ["c.active = 1"];
          if (k === "ncc" || k === "khach_hang") w.push(`c.kind = '${k}'`);
          const bal = (id, side) => db.prepare("SELECT COALESCE(SUM(amount), 0) v FROM partner_ledger WHERE partner_id = ? AND side = ?").get(id, side).v;
          const items = db.prepare(`SELECT m.code, m.name FROM supplier_items si JOIN materials m ON m.id = si.material_id WHERE si.supplier_id = ? AND si.active = 1 ORDER BY si.is_main DESC, m.code`);
          const pending = db.prepare(`SELECT COUNT(*) n FROM supplier_item_review WHERE supplier_id = ? AND status = 'cho_ra_soat'`);
          res.json(db.prepare(`SELECT c.*, b.name AS brand_name, (SELECT misa_code FROM misa_map WHERE object_type IN ('khach_hang','nha_cung_cap') AND local_code = c.code LIMIT 1) AS misa_code
      FROM customers c LEFT JOIN brands b ON b.id = c.brand_id WHERE ${w.join(" AND ")} ORDER BY c.code`).all().map((c) => strip(req.ctx, { ...c, ...c.kind === "ncc" ? { items: items.all(c.id), review_pending: pending.get(c.id).n } : {}, kind_label: KIND_LABEL[c.kind], debt: req.ctx.sensitive ? { phai_thu: r0(bal(c.id, "phai_thu")), phai_tra: r0(bal(c.id, "phai_tra")) } : void 0 })));
        });
        const partnerFields = (b) => ({
          code: String(b.code || "").trim().toUpperCase(),
          name: String(b.name || "").trim(),
          kind: KIND_LABEL[b.kind] ? b.kind : "khach_hang",
          tax_code: b.tax_code || null,
          address: b.address || null,
          phone: b.phone || null,
          contact: b.contact || null,
          pay_days: b.pay_days === "" || b.pay_days == null ? null : Number(b.pay_days),
          is_oem: b.is_oem ? 1 : 0,
          note: b.note || null,
          supply_brands: String(b.supply_brands || "").trim() || null,
          supply_products: String(b.supply_products || "").trim() || null
        });
        const WHO = { ncc: "nh\xE0 cung c\u1EA5p", khach_hang: "kh\xE1ch h\xE0ng" };
        app.post("/api/partners", any("manage_catalog", "purchase", "sell", "account"), idempotent((req) => {
          const f = partnerFields(req.body || {});
          const who = WHO[f.kind];
          if (!/^[A-Z0-9._-]{1,30}$/.test(f.code) || !f.name) throw new Denied(400, "BAD_FIELD", `Nh\u1EADp m\xE3 ${who} (ch\u1EEF, s\u1ED1, . _ -) v\xE0 t\xEAn ${who}.`);
          if (db.prepare("SELECT 1 FROM customers WHERE code = ?").get(f.code)) throw new Denied(409, "DUPLICATE", `M\xE3 ${f.code} \u0111\xE3 \u0111\u01B0\u1EE3c d\xF9ng.`);
          if (f.tax_code) {
            const d = db.prepare("SELECT code, name FROM customers WHERE tax_code = ? AND kind = ? AND active = 1").get(f.tax_code, f.kind);
            if (d) throw new Denied(409, "DUPLICATE_TAX", `M\xE3 s\u1ED1 thu\u1EBF ${f.tax_code} \u0111\xE3 thu\u1ED9c ${who} ${d.code} \xB7 ${d.name} \u2014 kh\xF4ng t\u1EA1o tr\xF9ng.`);
          }
          const itemIn = f.kind === "ncc" ? normItems((req.body || {}).items) : [];
          if (f.kind === "ncc") {
            f.is_oem = 0;
            if (!itemIn.length) throw new Denied(400, "ITEMS_REQUIRED", "Ch\u1ECDn \xEDt nh\u1EA5t m\u1ED9t m\u1EB7t h\xE0ng cung c\u1EA5p (m\xE3 h\xE0ng / size trong danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u, h\xE0ng h\xF3a).");
          }
          f.supply_brands = null;
          f.supply_products = null;
          const id = db.prepare(`INSERT INTO customers (code, name, kind, tax_code, address, phone, contact, pay_days, is_oem, note, supply_brands, supply_products) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(f.code, f.name, f.kind, f.tax_code, f.address, f.phone, f.contact, f.pay_days, f.is_oem, f.note, f.supply_brands, f.supply_products).lastInsertRowid;
          for (const it of itemIn) addSupplierItem(id, it, req.ctx.user);
          audit(db, { user: req.ctx.user, action: "tao_doi_tac", objectType: "partner", objectCode: f.code, changes: { loai: f.kind }, ip: req.ip });
          return { ok: true, id };
        }));
        app.patch("/api/partners/:id", any("manage_catalog", "purchase", "sell", "account"), (req, res) => {
          const old = db.prepare("SELECT * FROM customers WHERE id = ?").get(Number(req.params.id));
          if (!old) return res.status(404).json({ error: "Kh\xF4ng c\xF3 \u0111\u1ED1i t\xE1c." });
          const f = partnerFields({ ...old, ...req.body, code: old.code, kind: old.kind });
          if (f.tax_code && f.tax_code !== old.tax_code) {
            const d = db.prepare("SELECT code FROM customers WHERE tax_code = ? AND kind = ? AND active = 1 AND id != ?").get(f.tax_code, old.kind, old.id);
            if (d) return res.status(409).json({ error: `M\xE3 s\u1ED1 thu\u1EBF \u0111\xE3 thu\u1ED9c ${WHO[old.kind]} ${d.code}.`, code: "DUPLICATE_TAX" });
          }
          db.prepare("UPDATE customers SET name = ?, tax_code = ?, address = ?, phone = ?, contact = ?, pay_days = ?, note = ? WHERE id = ?").run(f.name, f.tax_code, f.address, f.phone, f.contact, f.pay_days, f.note, old.id);
          audit(db, { user: req.ctx.user, action: "sua_doi_tac", objectType: "partner", objectCode: old.code, changes: req.body, ip: req.ip });
          res.json({ ok: true });
        });
        function normItems(list) {
          return (Array.isArray(list) ? list : []).map((x) => ({
            material_id: Number(x.material_id),
            supplier_item_code: String(x.supplier_item_code || "").trim() || null,
            supplier_item_name: String(x.supplier_item_name || "").trim() || null,
            supplier_brand: String(x.supplier_brand || "").trim() || null,
            is_main: x.is_main ? 1 : 0,
            note: String(x.note || "").trim() || null
          })).filter((x) => x.material_id);
        }
        function addSupplierItem(supplierId, it, user) {
          const m = db.prepare("SELECT * FROM materials WHERE id = ? AND active = 1").get(it.material_id);
          if (!m) throw new Denied(400, "BAD_MATERIAL", "M\xE3 h\xE0ng kh\xF4ng c\xF3 trong danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u / h\xE0ng h\xF3a (ho\u1EB7c \u0111\xE3 ng\u1EEBng d\xF9ng).");
          const ex = db.prepare("SELECT * FROM supplier_items WHERE supplier_id = ? AND material_id = ?").get(supplierId, m.id);
          if (ex && ex.active) throw new Denied(409, "DUPLICATE_ITEM", `Nh\xE0 cung c\u1EA5p \u0111\xE3 c\xF3 m\u1EB7t h\xE0ng ${m.code}.`);
          if (it.supplier_item_code && db.prepare("SELECT 1 FROM supplier_items WHERE supplier_id = ? AND supplier_item_code = ? AND material_id != ?").get(supplierId, it.supplier_item_code, m.id))
            throw new Denied(409, "DUPLICATE_SUPPLIER_CODE", `M\xE3 h\xE0ng c\u1EE7a nh\xE0 cung c\u1EA5p "${it.supplier_item_code}" \u0111\xE3 g\u1EAFn v\u1EDBi m\xE3 h\xE0ng kh\xE1c \u2014 m\u1ED7i size / quy c\xE1ch m\u1ED9t m\xE3 ri\xEAng.`);
          if (ex) db.prepare("UPDATE supplier_items SET active = 1, supplier_item_code = ?, supplier_item_name = ?, supplier_brand = ?, is_main = ?, note = ?, updated_at = ? WHERE id = ?").run(it.supplier_item_code, it.supplier_item_name, it.supplier_brand, it.is_main, it.note, C.nowIso(), ex.id);
          const id = ex ? ex.id : db.prepare("INSERT INTO supplier_items (supplier_id, material_id, supplier_item_code, supplier_item_name, supplier_brand, is_main, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(supplierId, m.id, it.supplier_item_code, it.supplier_item_name, it.supplier_brand, it.is_main, it.note, user.id, C.nowIso()).lastInsertRowid;
          audit(db, { user, action: "lien_ket_hang_ncc", objectType: "partner", objectCode: db.prepare("SELECT code FROM customers WHERE id = ?").get(supplierId).code, changes: { ma_noi_bo: m.code, ma_ncc: it.supplier_item_code }, ip: null });
          return id;
        }
        const supplierOf = (id) => {
          const s = partner(id);
          if (!s || s.kind !== "ncc") throw new Denied(400, "BAD_SUPPLIER", "Kh\xF4ng ph\u1EA3i nh\xE0 cung c\u1EA5p.");
          return s;
        };
        const canSupply = (c) => ["manage_catalog", "purchase"].some((a) => can(c, a));
        app.get("/api/suppliers/:id/items", viewAuth, (req, res) => {
          const s = partner(req.params.id);
          if (!s || s.kind !== "ncc") return res.status(404).json({ error: "Kh\xF4ng c\xF3 nh\xE0 cung c\u1EA5p." });
          res.json({
            supplier: { id: s.id, code: s.code, name: s.name, legacy_text: s.supply_products, legacy_brands: s.supply_brands },
            can_edit: canSupply(req.ctx),
            items: db.prepare(`SELECT si.*, m.code AS material_code, m.name AS material_name, m.unit, m.category FROM supplier_items si JOIN materials m ON m.id = si.material_id WHERE si.supplier_id = ? ORDER BY si.active DESC, si.is_main DESC, m.code`).all(s.id),
            review: db.prepare(`SELECT r.*, m.code AS suggested_code, m.name AS suggested_name FROM supplier_item_review r LEFT JOIN materials m ON m.id = r.suggested_material_id WHERE r.supplier_id = ? ORDER BY r.status, r.id`).all(s.id)
          });
        });
        app.post("/api/suppliers/:id/items", viewAuth, idempotent((req) => {
          if (!canSupply(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 mua h\xE0ng / qu\u1EA3n l\xFD danh m\u1EE5c \u0111\u01B0\u1EE3c li\xEAn k\u1EBFt m\u1EB7t h\xE0ng nh\xE0 cung c\u1EA5p.");
          const s = supplierOf(req.params.id), [it] = normItems([req.body || {}]);
          if (!it) throw new Denied(400, "BAD_MATERIAL", "Ch\u1ECDn m\xE3 h\xE0ng (size / quy c\xE1ch) trong danh m\u1EE5c.");
          return { ok: true, id: addSupplierItem(s.id, it, req.ctx.user) };
        }));
        app.post("/api/suppliers/items/:iid", viewAuth, idempotent((req) => {
          if (!canSupply(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 mua h\xE0ng / qu\u1EA3n l\xFD danh m\u1EE5c \u0111\u01B0\u1EE3c s\u1EEDa m\u1EB7t h\xE0ng nh\xE0 cung c\u1EA5p.");
          const x = db.prepare("SELECT * FROM supplier_items WHERE id = ?").get(Number(req.params.iid));
          if (!x) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 li\xEAn k\u1EBFt n\xE0y.");
          const b = req.body || {}, v = {};
          if ("supplier_item_code" in b) {
            const c = String(b.supplier_item_code || "").trim() || null;
            if (c && db.prepare("SELECT 1 FROM supplier_items WHERE supplier_id = ? AND supplier_item_code = ? AND id != ?").get(x.supplier_id, c, x.id)) throw new Denied(409, "DUPLICATE_SUPPLIER_CODE", `M\xE3 "${c}" \u0111\xE3 g\u1EAFn v\u1EDBi m\xE3 h\xE0ng kh\xE1c.`);
            v.supplier_item_code = c;
          }
          for (const k of ["supplier_item_name", "supplier_brand", "note"]) if (k in b) v[k] = String(b[k] || "").trim() || null;
          if ("is_main" in b) v.is_main = b.is_main ? 1 : 0;
          if ("active" in b) v.active = b.active ? 1 : 0;
          if (!Object.keys(v).length) return { ok: true };
          db.prepare(`UPDATE supplier_items SET ${Object.keys(v).map((k) => k + " = ?").join(", ")}, updated_at = ? WHERE id = ?`).run(...Object.values(v), C.nowIso(), x.id);
          audit(db, { user: req.ctx.user, action: "sua_hang_ncc", objectType: "partner", objectCode: db.prepare("SELECT code FROM customers WHERE id = ?").get(x.supplier_id).code, changes: v, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/suppliers-review", viewAuth, (req, res) => {
          res.json(db.prepare(`SELECT r.*, c.code AS supplier_code, c.name AS supplier_name, m.code AS suggested_code, m.name AS suggested_name, si.supplier_item_code, lm.code AS linked_code
      FROM supplier_item_review r JOIN customers c ON c.id = r.supplier_id LEFT JOIN materials m ON m.id = r.suggested_material_id LEFT JOIN supplier_items si ON si.id = r.linked_item_id LEFT JOIN materials lm ON lm.id = si.material_id
      WHERE (? = '' OR r.status = ?) ORDER BY r.status, c.code, r.id`).all(req.query.status || "", req.query.status || ""));
        });
        app.post("/api/suppliers-review/:rid", viewAuth, idempotent((req) => {
          if (!canSupply(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 mua h\xE0ng / qu\u1EA3n l\xFD danh m\u1EE5c \u0111\u01B0\u1EE3c r\xE0 so\xE1t.");
          const r = db.prepare("SELECT * FROM supplier_item_review WHERE id = ?").get(Number(req.params.rid));
          if (!r || r.status !== "cho_ra_soat") throw new Denied(409, "INVALID_STATE", "D\xF2ng n\xE0y \u0111\xE3 r\xE0 so\xE1t.");
          const b = req.body || {};
          if (b.action === "bo_qua") {
            const note = String(b.note || "").trim();
            if (!note) throw new Denied(400, "REASON_REQUIRED", "Ghi l\xFD do b\u1ECF qua (VD: kh\xF4ng c\xF2n mua).");
            db.prepare(`UPDATE supplier_item_review SET status = 'bo_qua', note = ?, resolved_by = ?, resolved_at = ? WHERE id = ?`).run(note, req.ctx.user.id, C.nowIso(), r.id);
            return { ok: true };
          }
          const [it] = normItems([{ ...b, supplier_item_name: b.supplier_item_name || r.raw_text }]);
          if (!it) throw new Denied(400, "BAD_MATERIAL", "Ch\u1ECDn m\xE3 h\xE0ng (size / quy c\xE1ch) \u0111\xFAng trong danh m\u1EE5c.");
          const ex = db.prepare("SELECT * FROM supplier_items WHERE supplier_id = ? AND material_id = ? AND active = 1").get(r.supplier_id, it.material_id);
          const iid = ex ? ex.id : addSupplierItem(r.supplier_id, it, req.ctx.user);
          db.prepare(`UPDATE supplier_item_review SET status = 'da_lien_ket', linked_item_id = ?, resolved_by = ?, resolved_at = ? WHERE id = ?`).run(iid, req.ctx.user.id, C.nowIso(), r.id);
          return { ok: true };
        }));
        app.get("/api/purchase-requests", viewAuth, (req, res) => {
          const lines = db.prepare(`SELECT l.*, m.code, m.name, m.unit, m.unit_price FROM purchase_request_lines l JOIN materials m ON m.id = l.material_id WHERE l.request_id = ?`);
          res.json(db.prepare(`SELECT r.*, u.full_name AS created_by_name, a.full_name AS approved_by_name, o.code AS order_code FROM purchase_requests r JOIN users u ON u.id = r.created_by LEFT JOIN users a ON a.id = r.approved_by
      LEFT JOIN production_orders o ON o.id = r.order_id ORDER BY r.id DESC LIMIT 200`).all().map((r) => ({ ...r, lines: lines.all(r.id).map((l) => strip(req.ctx, l)), can_approve: r.status === "cho_duyet" && can(req.ctx, "approve") && r.created_by !== req.ctx.user.id })));
        });
        app.post("/api/purchase-requests", any("create", "purchase", "stock"), idempotent((req) => {
          const b = req.body || {};
          if (req.ctx.ownOnly) throw new Denied(403, "FORBIDDEN", "Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t kh\xF4ng l\u1EADp \u0111\u1EC1 ngh\u1ECB mua h\xE0ng.");
          const lines = (Array.isArray(b.lines) ? b.lines : []).map((l) => ({ material_id: Number(l.material_id), qty: Number(l.qty), note: l.note || null })).filter((l) => l.material_id && l.qty > 0);
          if (!lines.length) throw new Denied(400, "NO_LINES", "\u0110\u1EC1 ngh\u1ECB mua ph\u1EA3i c\xF3 \xEDt nh\u1EA5t m\u1ED9t v\u1EADt t\u01B0.");
          if (!String(b.reason || "").trim()) throw new Denied(400, "REASON_REQUIRED", "Ghi l\xFD do / m\u1EE5c \u0111\xEDch mua.");
          const code = nextCode(db, "purchase_requests", "DNM");
          const id = db.prepare("INSERT INTO purchase_requests (code, need_date, reason, order_id, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(code, b.need_date || null, String(b.reason).trim(), Number(b.order_id) || null, req.ctx.user.id, C.nowIso()).lastInsertRowid;
          for (const l of lines) db.prepare("INSERT INTO purchase_request_lines (request_id, material_id, qty, note) VALUES (?, ?, ?, ?)").run(id, l.material_id, l.qty, l.note);
          audit(db, { user: req.ctx.user, action: "tao_de_nghi_mua", objectType: "purchase_request", objectCode: code, changes: { dong: lines.length }, ip: req.ip });
          return { ok: true, code, id };
        }));
        app.post("/api/purchase-requests/:id/decide", need("approve"), idempotent((req) => {
          const b = req.body || {}, r = db.prepare("SELECT * FROM purchase_requests WHERE id = ?").get(Number(req.params.id));
          if (!r || r.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "\u0110\u1EC1 ngh\u1ECB kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
          if (r.created_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB kh\xF4ng t\u1EF1 duy\u1EC7t.");
          const ok = b.decision !== "tu_choi", note = String(b.note || "").trim();
          if (!ok && !note) throw new Denied(400, "REASON_REQUIRED", "T\u1EEB ch\u1ED1i ph\u1EA3i c\xF3 l\xFD do.");
          db.prepare("UPDATE purchase_requests SET status = ?, approved_by = ?, approved_at = ?, decided_note = ? WHERE id = ?").run(ok ? "da_duyet" : "tu_choi", req.ctx.user.id, C.nowIso(), note || null, r.id);
          audit(db, { user: req.ctx.user, action: ok ? "duyet_de_nghi_mua" : "tu_choi_de_nghi_mua", objectType: "purchase_request", objectCode: r.code, reason: note || null, ip: req.ip });
          return { ok: true };
        }));
        const poRows = (where, params, ctx) => {
          const lines = db.prepare(`SELECT l.*, m.code, m.name, m.unit, (SELECT COALESCE(SUM(quantity), 0) FROM stock_moves WHERE po_line_id = l.id AND status = 'cho_ky_nhan') AS pending FROM purchase_order_lines l JOIN materials m ON m.id = l.material_id WHERE l.po_id = ?`);
          return db.prepare(`SELECT p.*, s.code AS supplier_code, s.name AS supplier_name, w.code AS warehouse_code, u.full_name AS created_by_name, a.full_name AS approved_by_name, r.code AS request_code
      FROM purchase_orders p JOIN customers s ON s.id = p.supplier_id JOIN warehouses w ON w.id = p.warehouse_id JOIN users u ON u.id = p.created_by LEFT JOIN users a ON a.id = p.approved_by LEFT JOIN purchase_requests r ON r.id = p.request_id
      WHERE ${where} ORDER BY p.id DESC LIMIT 200`).all(...params).map((p) => {
            const ls = lines.all(p.id);
            const total = ls.reduce((a, l) => a + l.qty * l.price, 0);
            return {
              ...p,
              lines: ls.map((l) => ctx.sensitive ? { ...l, amount: r0(l.qty * l.price) } : { ...l, price: void 0 }),
              total: ctx.sensitive ? r0(total) : void 0,
              can_approve: p.status === "cho_duyet" && can(ctx, "approve") && p.created_by !== ctx.user.id,
              can_receive: ["da_duyet", "dang_nhan"].includes(p.status) && (can(ctx, "stock") || can(ctx, "purchase"))
            };
          });
        };
        app.get("/api/purchase-orders", viewAuth, (req, res) => res.json(poRows("1=1", [], req.ctx)));
        app.post("/api/purchase-orders", need("purchase"), idempotent((req) => {
          const b = req.body || {}, s = partner(b.supplier_id), w = wh(b.warehouse_id);
          if (!s || s.kind !== "ncc") throw new Denied(400, "BAD_SUPPLIER", "Ch\u1ECDn nh\xE0 cung c\u1EA5p trong danh m\u1EE5c \u0111\u1ED1i t\xE1c.");
          if (!w) throw new Denied(400, "BAD_WAREHOUSE", "Ch\u1ECDn kho nh\u1EADn h\xE0ng.");
          const date = b.order_date || C.today();
          V.assertOpen(db, date);
          const reqRow = b.request_id ? db.prepare("SELECT * FROM purchase_requests WHERE id = ?").get(Number(b.request_id)) : null;
          if (b.request_id && (!reqRow || reqRow.status !== "da_duyet")) throw new Denied(409, "REQUEST_NOT_APPROVED", "\u0110\u1EC1 ngh\u1ECB mua ch\u01B0a \u0111\u01B0\u1EE3c duy\u1EC7t ho\u1EB7c \u0111\xE3 \u0111\u1EB7t h\xE0ng.");
          let lines = (Array.isArray(b.lines) ? b.lines : []).map((l) => ({ material_id: Number(l.material_id), qty: Number(l.qty), price: Number(l.price) })).filter((l) => l.material_id && l.qty > 0);
          if (!lines.length && reqRow) lines = db.prepare("SELECT material_id, qty FROM purchase_request_lines WHERE request_id = ?").all(reqRow.id).map((l) => ({ ...l, price: (db.prepare("SELECT unit_price FROM materials WHERE id = ?").get(l.material_id) || {}).unit_price || 0 }));
          if (!lines.length) throw new Denied(400, "NO_LINES", "\u0110\u01A1n mua ph\u1EA3i c\xF3 \xEDt nh\u1EA5t m\u1ED9t d\xF2ng.");
          if (lines.some((l) => !(l.price >= 0))) throw new Denied(400, "BAD_PRICE", "\u0110\u01A1n gi\xE1 kh\xF4ng h\u1EE3p l\u1EC7.");
          for (const l of lines) {
            const lk = SI.activeLink(db, s.id, l.material_id);
            if (!lk) {
              const m = db.prepare("SELECT code FROM materials WHERE id = ?").get(l.material_id) || {};
              throw new Denied(409, "NOT_SUPPLIER_ITEM", `M\xE3 h\xE0ng ${m.code || ""} ch\u01B0a li\xEAn k\u1EBFt v\u1EDBi nh\xE0 cung c\u1EA5p ${s.code}. Th\xEAm \u1EDF 09 \u2192 Nh\xE0 cung c\u1EA5p \u2192 "M\u1EB7t h\xE0ng".`);
            }
            l.supplier_item_code = lk.supplier_item_code;
          }
          const code = nextCode(db, "purchase_orders", "DMH", date);
          const id = db.prepare("INSERT INTO purchase_orders (code, supplier_id, request_id, order_date, expected_date, warehouse_id, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(code, s.id, reqRow ? reqRow.id : null, date, b.expected_date || null, w.id, b.note || null, req.ctx.user.id, C.nowIso()).lastInsertRowid;
          for (const l of lines) db.prepare("INSERT INTO purchase_order_lines (po_id, material_id, qty, price, supplier_item_code) VALUES (?, ?, ?, ?, ?)").run(id, l.material_id, l.qty, l.price, l.supplier_item_code || null);
          if (reqRow) db.prepare(`UPDATE purchase_requests SET status = 'da_dat' WHERE id = ?`).run(reqRow.id);
          audit(db, { user: req.ctx.user, action: "tao_don_mua", objectType: "purchase_order", objectCode: code, changes: { ncc: s.code, dong: lines.length }, ip: req.ip });
          return { ok: true, code, id };
        }));
        app.post("/api/purchase-orders/:id/approve", need("approve"), idempotent((req) => {
          const p = db.prepare("SELECT * FROM purchase_orders WHERE id = ?").get(Number(req.params.id));
          if (!p || p.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "\u0110\u01A1n mua kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
          if (p.created_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi l\u1EADp \u0111\u01A1n mua kh\xF4ng t\u1EF1 duy\u1EC7t.");
          db.prepare(`UPDATE purchase_orders SET status = 'da_duyet', approved_by = ?, approved_at = ? WHERE id = ?`).run(req.ctx.user.id, C.nowIso(), p.id);
          audit(db, { user: req.ctx.user, action: "duyet_don_mua", objectType: "purchase_order", objectCode: p.code, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/purchase-orders/:id/receive", any("stock", "purchase"), idempotent((req) => {
          const b = req.body || {}, p = db.prepare("SELECT * FROM purchase_orders WHERE id = ?").get(Number(req.params.id));
          if (!p || !["da_duyet", "dang_nhan"].includes(p.status)) throw new Denied(409, "INVALID_STATE", "\u0110\u01A1n mua ch\u01B0a duy\u1EC7t ho\u1EB7c \u0111\xE3 nh\u1EADn \u0111\u1EE7.");
          const date = b.doc_date || C.today();
          if (!isDate(date)) throw new Denied(400, "BAD_DATE", "Ng\xE0y ch\u1EE9ng t\u1EEB kh\xF4ng h\u1EE3p l\u1EC7.");
          V.assertOpen(db, date);
          const w = db.prepare("SELECT * FROM warehouses WHERE id = ?").get(p.warehouse_id);
          const keeper = w.keeper_id && w.keeper_id !== req.ctx.user.id ? w.keeper_id : null;
          if (!keeper) throw new Denied(409, "NO_KEEPER", `Kho ${w.code} ch\u01B0a c\xF3 th\u1EE7 kho kh\xE1c ng\u01B0\u1EDDi l\u1EADp phi\u1EBFu \u0111\u1EC3 k\xFD nh\u1EADn.`);
          const lines = (Array.isArray(b.lines) ? b.lines : []).map((l) => ({ id: Number(l.line_id), qty: Number(l.qty), lot: String(l.lot_no || "").trim().slice(0, 40) || null })).filter((l) => l.qty > 0);
          if (b.paper_no) require_iqc().assertPaper(db, "PN", b.paper_no);
          if (!lines.length) throw new Denied(400, "NO_LINES", "Nh\u1EADp s\u1ED1 l\u01B0\u1EE3ng h\xE0ng v\u1EC1.");
          const codes = [];
          for (const l of lines) {
            const pl = db.prepare(`SELECT l.*, (SELECT COALESCE(SUM(quantity), 0) FROM stock_moves WHERE po_line_id = l.id AND status = 'cho_ky_nhan') pending FROM purchase_order_lines l WHERE l.id = ? AND l.po_id = ?`).get(l.id, p.id);
            if (!pl) throw new Denied(400, "BAD_LINE", "D\xF2ng h\xE0ng kh\xF4ng thu\u1ED9c \u0111\u01A1n mua n\xE0y.");
            const left = r3(pl.qty - pl.received_qty - pl.pending);
            if (l.qty > left + 1e-9) throw new Denied(409, "OVER_ORDER", `V\u01B0\u1EE3t s\u1ED1 c\xF2n ph\u1EA3i nh\u1EADn c\u1EE7a \u0111\u01A1n mua (c\xF2n ${left}).`);
            const code = coreNextCode(db, "stock_moves", `PN-${yymm(date)}-`);
            const mid = db.prepare(`INSERT INTO stock_moves (code, move_type, warehouse_id, material_id, quantity, unit_price, period, ref, note, created_by, receiver_id, created_at, supplier_id, po_line_id, doc_date, source, lot_no)
        VALUES (?, 'nhap', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'mua_ngoai', ?)`).run(code, w.id, pl.material_id, l.qty, r0(pl.price), V.periodOf(date), p.code, b.invoice_no ? `H\xF3a \u0111\u01A1n ${b.invoice_no}` : "Nh\u1EADp theo \u0111\u01A1n mua", req.ctx.user.id, keeper, C.nowIso(), p.supplier_id, pl.id, date, l.lot).lastInsertRowid;
            if (b.paper_no && !codes.length) require_iqc().recordPaper(db, "PN", b.paper_no, b.paper_date, "stock_move", mid, code, req.ctx.user);
            codes.push(code);
          }
          audit(db, { user: req.ctx.user, action: "lap_phieu_nhap_mua", objectType: "purchase_order", objectCode: p.code, changes: { phieu: codes }, ip: req.ip });
          return { ok: true, codes };
        }));
        app.get("/api/deliveries", viewAuth, (req, res) => {
          const lines = db.prepare("SELECT l.*, k.code AS sku_code, k.name AS sku_name, k.unit FROM delivery_lines l JOIN skus k ON k.id = l.sku_id WHERE l.delivery_id = ?");
          res.json(db.prepare(`SELECT d.*, c.code AS customer_code, c.name AS customer_name, w.code AS warehouse_code, u.full_name AS created_by_name FROM deliveries d JOIN customers c ON c.id = d.customer_id
      JOIN warehouses w ON w.id = d.warehouse_id JOIN users u ON u.id = d.created_by ORDER BY d.id DESC LIMIT 200`).all().map((d) => {
            const ls = lines.all(d.id);
            return {
              ...d,
              lines: ls.map((l) => req.ctx.sensitive ? { ...l, amount: r0(l.qty * l.price) } : { ...l, price: void 0 }),
              total: req.ctx.sensitive ? r0(ls.reduce((a, l) => a + l.qty * l.price, 0)) : void 0,
              can_ship: d.status === "cho_xuat" && can(req.ctx, "stock") && (!req.ctx.warehouseId || req.ctx.warehouseId === d.warehouse_id),
              can_accept: d.status === "da_giao" && can(req.ctx, "sell")
            };
          }));
        });
        app.get("/api/fg-available", viewAuth, (req, res) => {
          const rows = [];
          for (const w of db.prepare(`SELECT id, code FROM warehouses WHERE active = 1 AND function IN ('thanh_pham','kinh_doanh','oem')`).all())
            for (const k of db.prepare("SELECT id, code, name, unit FROM skus WHERE active = 1").all()) {
              const b = V.fgOnHand(db, w.id, k.id);
              if (b.onHand > 0 || b.reserved > 0) rows.push({ warehouse_id: w.id, warehouse_code: w.code, sku_id: k.id, sku_code: k.code, sku_name: k.name, unit: k.unit, ...b });
            }
          res.json(rows);
        });
        app.post("/api/deliveries", need("sell"), idempotent((req) => {
          const b = req.body || {}, c = partner(b.customer_id), w = wh(b.warehouse_id);
          if (!c || c.kind !== "khach_hang") throw new Denied(400, "BAD_CUSTOMER", "Ch\u1ECDn kh\xE1ch h\xE0ng trong danh m\u1EE5c \u0111\u1ED1i t\xE1c.");
          if (!w) throw new Denied(400, "BAD_WAREHOUSE", "Ch\u1ECDn kho xu\u1EA5t.");
          const date = b.delivery_date || C.today();
          V.assertOpen(db, date);
          const lines = (Array.isArray(b.lines) ? b.lines : []).map((l) => ({ sku_id: Number(l.sku_id), qty: Number(l.qty), price: Number(l.price || 0) })).filter((l) => l.sku_id && l.qty > 0);
          if (!lines.length) throw new Denied(400, "NO_LINES", "Phi\u1EBFu giao ph\u1EA3i c\xF3 \xEDt nh\u1EA5t m\u1ED9t m\u1EB7t h\xE0ng.");
          for (const l of lines) {
            const bal = V.fgOnHand(db, w.id, l.sku_id), k = db.prepare("SELECT code, unit FROM skus WHERE id = ?").get(l.sku_id);
            if (l.qty > bal.available) throw new Denied(409, "INSUFFICIENT_STOCK", `${k.code} t\u1EA1i ${w.code} ch\u1EC9 c\xF2n kh\u1EA3 d\u1EE5ng ${bal.available} ${k.unit} (b\u1ED9 ch\u1EDD \u0111\xF3ng h\u1ED9p kh\xF4ng t\xEDnh).`);
          }
          const code = nextCode(db, "deliveries", "PGH", date);
          const id = db.prepare("INSERT INTO deliveries (code, customer_id, contract_ref, warehouse_id, delivery_date, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(code, c.id, b.contract_ref || null, w.id, date, b.note || null, req.ctx.user.id, C.nowIso()).lastInsertRowid;
          for (const l of lines) db.prepare("INSERT INTO delivery_lines (delivery_id, sku_id, qty, price) VALUES (?, ?, ?, ?)").run(id, l.sku_id, l.qty, l.price);
          audit(db, { user: req.ctx.user, action: "tao_phieu_giao", objectType: "delivery", objectCode: code, changes: { khach: c.code, dong: lines.length }, ip: req.ip });
          return { ok: true, code, id };
        }));
        app.post("/api/deliveries/:id/ship", need("stock"), idempotent((req) => {
          const d = db.prepare("SELECT * FROM deliveries WHERE id = ?").get(Number(req.params.id));
          if (!d || d.status !== "cho_xuat") throw new Denied(409, "INVALID_STATE", "Phi\u1EBFu giao kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD xu\u1EA5t.");
          if (req.ctx.warehouseId && req.ctx.warehouseId !== d.warehouse_id) throw new Denied(403, "OUT_OF_SCOPE", "Th\u1EE7 kho ch\u1EC9 xu\u1EA5t kho m\xECnh ph\u1EE5 tr\xE1ch.");
          if (d.created_by === req.ctx.user.id) throw new Denied(403, "SOD_SAME_PERSON", "Ng\u01B0\u1EDDi l\u1EADp phi\u1EBFu giao kh\xF4ng t\u1EF1 x\xE1c nh\u1EADn xu\u1EA5t kho.");
          V.assertOpen(db, d.delivery_date);
          const lines = db.prepare("SELECT * FROM delivery_lines WHERE delivery_id = ?").all(d.id);
          for (const l of lines) if (l.qty > V.fgOnHand(db, d.warehouse_id, l.sku_id).onHand) throw new Denied(409, "INSUFFICIENT_STOCK", "T\u1ED3n th\u1EF1c t\u1EBF kh\xF4ng \u0111\u1EE7 \u0111\u1EC3 xu\u1EA5t.");
          const at = C.nowIso();
          for (const l of lines) db.prepare(`INSERT INTO fg_moves (code, warehouse_id, sku_id, qty, move_type, unit_cost, ref_type, ref_id, doc_date, created_by, created_at) VALUES (?, ?, ?, ?, 'giao_hang', ?, 'delivery', ?, ?, ?, ?)`).run(d.code, d.warehouse_id, l.sku_id, -l.qty, V.fgUnitCost(db, l.sku_id), d.id, d.delivery_date, req.ctx.user.id, at);
          db.prepare(`UPDATE deliveries SET status = 'da_giao', shipped_by = ?, shipped_at = ? WHERE id = ?`).run(req.ctx.user.id, at, d.id);
          const total = lines.reduce((a, l) => a + l.qty * l.price, 0), c = db.prepare("SELECT pay_days FROM customers WHERE id = ?").get(d.customer_id);
          if (total > 0) V.addLedger(db, { partner_id: d.customer_id, side: "phai_thu", doc_type: "giao_hang", doc_code: d.code, doc_date: d.delivery_date, due_date: V.addDays(d.delivery_date, c && c.pay_days || 30), amount: total, note: d.contract_ref ? `H\u1EE3p \u0111\u1ED3ng ${d.contract_ref}` : null, source_type: "delivery", source_id: d.id, created_by: req.ctx.user.id });
          audit(db, { user: req.ctx.user, action: "xuat_giao_hang", objectType: "delivery", objectCode: d.code, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/deliveries/:id/accept", need("sell"), idempotent((req) => {
          const d = db.prepare("SELECT * FROM deliveries WHERE id = ?").get(Number(req.params.id));
          if (!d || d.status !== "da_giao") throw new Denied(409, "INVALID_STATE", "Ch\u1EC9 ghi nghi\u1EC7m thu cho phi\u1EBFu \u0111\xE3 giao.");
          db.prepare(`UPDATE deliveries SET status = 'da_nghiem_thu', accepted_note = ? WHERE id = ?`).run(String((req.body || {}).note || "Kh\xE1ch \u0111\xE3 nghi\u1EC7m thu"), d.id);
          audit(db, { user: req.ctx.user, action: "khach_nghiem_thu", objectType: "delivery", objectCode: d.code, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/deliveries/:id/cancel", need("sell"), idempotent((req) => {
          const d = db.prepare("SELECT * FROM deliveries WHERE id = ?").get(Number(req.params.id)), reason = String((req.body || {}).reason || "").trim();
          if (!d || d.status !== "cho_xuat") throw new Denied(409, "INVALID_STATE", "Ch\u1EC9 h\u1EE7y phi\u1EBFu ch\u01B0a xu\u1EA5t kho.");
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "H\u1EE7y ph\u1EA3i c\xF3 l\xFD do.");
          db.prepare(`UPDATE deliveries SET status = 'huy', note = COALESCE(note || ' | ', '') || ? WHERE id = ?`).run("H\u1EE7y: " + reason, d.id);
          return { ok: true };
        }));
        app.get("/api/debts", need("view"), (req, res) => {
          if (!req.ctx.sensitive) return res.status(403).json({ error: "Vai tr\xF2 hi\u1EC7n t\u1EA1i kh\xF4ng \u0111\u01B0\u1EE3c xem c\xF4ng n\u1EE3.", code: "FORBIDDEN" });
          const side = req.query.side === "phai_tra" ? "phai_tra" : "phai_thu", today = C.today();
          res.json(db.prepare(`SELECT c.id, c.code, c.name, c.kind, COALESCE(SUM(l.amount), 0) AS balance,
        COALESCE(SUM(CASE WHEN l.amount > 0 THEN l.amount END), 0) AS increased, COALESCE(-SUM(CASE WHEN l.amount < 0 THEN l.amount END), 0) AS paid, MIN(CASE WHEN l.amount > 0 THEN l.due_date END) AS first_due, COUNT(l.id) AS docs
      FROM partner_ledger l JOIN customers c ON c.id = l.partner_id WHERE l.side = ? GROUP BY c.id ORDER BY balance DESC`).all(side).map((r) => ({ ...r, balance: r0(r.balance), overdue: r.balance > 0 && r.first_due && r.first_due < today })));
        });
        app.get("/api/debts/:partnerId", need("view"), (req, res) => {
          if (!req.ctx.sensitive) return res.status(403).json({ error: "Vai tr\xF2 hi\u1EC7n t\u1EA1i kh\xF4ng \u0111\u01B0\u1EE3c xem c\xF4ng n\u1EE3.", code: "FORBIDDEN" });
          const side = req.query.side === "phai_tra" ? "phai_tra" : "phai_thu";
          let run = 0;
          res.json(db.prepare(`SELECT l.*, u.full_name AS created_by_name FROM partner_ledger l JOIN users u ON u.id = l.created_by WHERE l.partner_id = ? AND l.side = ? ORDER BY l.doc_date, l.id`).all(Number(req.params.partnerId), side).map((l) => ({ ...l, running: (run += l.amount, r0(run)) })));
        });
        app.post("/api/debts/entries", need("account"), idempotent((req) => {
          const b = req.body || {}, p = partner(b.partner_id), side = b.side === "phai_tra" ? "phai_tra" : "phai_thu";
          const type = ["thanh_toan", "so_du_dau", "dieu_chinh"].includes(b.doc_type) ? b.doc_type : "thanh_toan";
          const amount = Number(b.amount), date = b.doc_date || C.today();
          if (!p) throw new Denied(400, "BAD_PARTNER", "Ch\u1ECDn \u0111\u1ED1i t\xE1c.");
          if (side === "phai_tra" !== (p.kind === "ncc")) throw new Denied(400, "WRONG_SIDE", side === "phai_tra" ? "C\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 ch\u1EC9 ghi cho nh\xE0 cung c\u1EA5p." : "C\xF4ng n\u1EE3 ph\u1EA3i thu ch\u1EC9 ghi cho kh\xE1ch h\xE0ng.");
          if (!(amount > 0)) throw new Denied(400, "BAD_AMOUNT", "S\u1ED1 ti\u1EC1n ph\u1EA3i l\u1EDBn h\u01A1n 0.");
          if (type === "dieu_chinh" && !String(b.note || "").trim()) throw new Denied(400, "REASON_REQUIRED", "\u0110i\u1EC1u ch\u1EC9nh c\xF4ng n\u1EE3 ph\u1EA3i ghi l\xFD do.");
          V.assertOpen(db, date);
          const sid = (db.prepare(`SELECT MAX(source_id) v FROM partner_ledger WHERE source_type = 'manual'`).get().v || 0) + 1;
          const sign = type === "thanh_toan" || type === "dieu_chinh" && b.direction === "giam" ? -1 : 1;
          const pre = `${type === "thanh_toan" ? side === "phai_thu" ? "PT" : "PC" : "DC"}-${yymm(date)}-`;
          const last = db.prepare("SELECT doc_code FROM partner_ledger WHERE doc_code LIKE ? ORDER BY doc_code DESC LIMIT 1").get(pre + "%");
          const code = String(b.doc_code || "").trim() || pre + String((last ? Number(last.doc_code.slice(pre.length)) || 0 : 0) + 1).padStart(4, "0");
          V.addLedger(db, { partner_id: p.id, side, doc_type: type, doc_code: code, doc_date: date, amount: sign * amount, note: b.note || null, source_type: "manual", source_id: sid, created_by: req.ctx.user.id });
          audit(db, { user: req.ctx.user, action: "ghi_cong_no", objectType: "partner", objectCode: p.code, changes: { loai: type, ben: side, so_tien: sign * amount, chung_tu: code }, reason: b.note || null, ip: req.ip });
          return { ok: true, code };
        }));
        function ordersIn(q) {
          let from = q.from || null, to = q.to || null;
          if (q.period) {
            from = q.period + "-01";
            to = q.period + "-31";
          }
          const w = ["o.status NOT IN ('huy')"], p = [];
          if (from || to) {
            const f = from || "0000-01-01", t = to || "9999-12-31";
            w.push(`(substr(o.created_at, 1, 10) BETWEEN ? AND ? OR EXISTS (SELECT 1 FROM stock_moves s WHERE s.order_id = o.id AND substr(COALESCE(s.signed_at, s.created_at), 1, 10) BETWEEN ? AND ?)
        OR EXISTS (SELECT 1 FROM production_reports r WHERE r.order_id = o.id AND r.work_date BETWEEN ? AND ?) OR EXISTS (SELECT 1 FROM fg_receipts f WHERE f.order_id = o.id AND substr(COALESCE(f.confirmed_at, f.created_at), 1, 10) BETWEEN ? AND ?))`);
            p.push(f, t, f, t, f, t, f, t);
          }
          if (q.team_id) {
            w.push("(o.team_id = ? OR o.team_id IN (SELECT id FROM teams WHERE parent_id = ?))");
            p.push(Number(q.team_id), Number(q.team_id));
          }
          if (q.sku_id) {
            w.push("o.sku_id = ?");
            p.push(Number(q.sku_id));
          }
          if (q.brand_id) {
            w.push("o.brand_id = ?");
            p.push(Number(q.brand_id));
          }
          if (q.contract) {
            w.push("o.contract_code LIKE ?");
            p.push("%" + q.contract + "%");
          }
          if (q.product_group) {
            w.push("k.product_group = ?");
            p.push(q.product_group);
          }
          return db.prepare(`SELECT o.*, k.code AS sku_code, k.name AS sku_name, k.unit, k.product_group, t.name AS team_name, b.name AS brand_name, bm.version AS bom_version
      FROM production_orders o JOIN skus k ON k.id = o.sku_id LEFT JOIN teams t ON t.id = o.team_id LEFT JOIN brands b ON b.id = o.brand_id LEFT JOIN boms bm ON bm.id = o.bom_id
      WHERE ${w.join(" AND ")} ORDER BY o.code DESC LIMIT 500`).all(...p);
        }
        const accView = (req, res, next) => can(req.ctx, "account") || can(req.ctx, "approve") || can(req.ctx, "lock") || req.ctx.sensitive ? next() : res.status(403).json({ error: "Ch\u1EC9 k\u1EBF to\xE1n / qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c xem s\u1ED1 li\u1EC7u gi\xE1 th\xE0nh.", code: "FORBIDDEN" });
        app.get("/api/accounting/orders", viewAuth, accView, (req, res) => {
          res.json(ordersIn(req.query).map((o) => {
            const c = V.costOf(db, o);
            return {
              id: o.id,
              code: o.code,
              status: o.status,
              status_label: C.STATUS[o.status],
              sku_code: o.sku_code,
              sku_name: o.sku_name,
              unit: o.unit,
              team_name: o.team_name,
              brand_name: o.brand_name,
              contract_code: o.contract_code,
              bom_version: o.bom_version,
              plan_qty: o.plan_qty,
              qc_pass: c.qc_pass,
              imported: c.imported,
              created: o.created_at.slice(0, 10),
              standard_total: c.standard_total,
              actual_total: c.actual_total,
              variance_total: c.variance_total,
              wip_cost: c.wip_cost,
              finished_cost: c.finished_cost,
              unit_cost: c.unit_cost
            };
          }));
        });
        app.get("/api/accounting/orders/:id/dossier", viewAuth, accView, (req, res) => {
          const o = db.prepare(`SELECT o.*, k.code AS sku_code, k.name AS sku_name, k.unit, t.name AS team_name, b.name AS brand_name, cu.name AS customer_name FROM production_orders o JOIN skus k ON k.id = o.sku_id
      LEFT JOIN teams t ON t.id = o.team_id LEFT JOIN brands b ON b.id = o.brand_id LEFT JOIN customers cu ON cu.id = o.customer_id WHERE o.id = ?`).get(Number(req.params.id));
          if (!o) return res.status(404).json({ error: "Kh\xF4ng c\xF3 l\u1EC7nh." });
          const bom = db.prepare(`SELECT b.*, c.full_name AS created_by_name, a.full_name AS approved_by_name FROM boms b JOIN users c ON c.id = b.created_by LEFT JOIN users a ON a.id = b.approved_by WHERE b.id = ?`).get(o.bom_id);
          const latest = db.prepare(`SELECT version FROM boms WHERE sku_id = ? AND status = 'da_duyet' ORDER BY version DESC LIMIT 1`).get(o.sku_id);
          const moves = db.prepare(`SELECT s.id, s.code, s.move_type, s.quantity, s.received_qty, s.status, s.unit_price, s.created_at, s.signed_at, s.doc_date, s.ref, s.note, m.code AS material_code, m.name AS material_name, m.unit, m.category,
        r.full_name AS receiver_name, c.full_name AS created_by_name, w.code AS warehouse_code FROM stock_moves s JOIN materials m ON m.id = s.material_id JOIN users r ON r.id = s.receiver_id JOIN users c ON c.id = s.created_by JOIN warehouses w ON w.id = s.warehouse_id
      WHERE s.order_id = ? ORDER BY s.id`).all(o.id).map((s) => strip(req.ctx, { ...s, actual_date: (s.signed_at || s.doc_date || s.created_at).slice(0, 10), value: s.unit_price == null ? null : r0((s.received_qty != null ? s.received_qty : s.quantity) * s.unit_price) }));
          const m = C.orderMetrics(db, o);
          const consumed = C.materialNeeds(db, o, m.qc_pass).map((n) => {
            const net = moves.filter((s) => s.material_code === n.code && ["da_ky_nhan", "nhan_thieu"].includes(s.status)).reduce((a, s) => a + (s.move_type === "xuat" ? 1 : -1) * (s.received_qty != null ? s.received_qty : s.quantity), 0);
            return { code: n.code, name: n.name, unit: n.unit, basis: n.basis, norm_for_output: n.need, net_issued: r3(net), diff: r3(net - n.need) };
          });
          const reports = db.prepare(`SELECT r.code, r.work_date, r.shift, r.quantity, r.qty_wip, r.qty_defect, r.qty_rework, r.qc_pass, r.qc_defect, r.status, s.name AS stage_name, s.is_final, u.full_name AS reporter, a.full_name AS accepted_by_name
      FROM production_reports r JOIN stages s ON s.id = r.stage_id JOIN users u ON u.id = r.reported_by LEFT JOIN users a ON a.id = r.accepted_by WHERE r.order_id = ? ORDER BY r.work_date, r.id`).all(o.id);
          const returns = db.prepare(`SELECT rm.*, m.code, m.unit, p.code AS report_code FROM report_materials rm JOIN materials m ON m.id = rm.material_id JOIN production_reports p ON p.id = rm.report_id WHERE p.order_id = ? AND (rm.returned > 0 OR rm.loss > 0 OR rm.flagged = 1)`).all(o.id);
          const requests = db.prepare(`SELECT q.code, q.status, q.created_at, u.full_name AS requester, rc.full_name AS receiver FROM material_requests q JOIN users u ON u.id = q.created_by LEFT JOIN users rc ON rc.id = q.receiver_id WHERE q.order_id = ? ORDER BY q.id`).all(o.id);
          const lots = db.prepare(`SELECT l.code, l.qty, l.qc_status, l.status, l.phase, s.name AS stage_name, h.full_name AS holder FROM wip_lots l JOIN stages s ON s.id = l.stage_id LEFT JOIN users h ON h.id = l.holder_id WHERE l.order_id = ? ORDER BY l.id`).all(o.id);
          const transfers = db.prepare(`SELECT t.code, t.sent_qty, t.received_qty, t.status, t.created_at, f.full_name AS from_name, r.full_name AS to_name FROM wip_transfers t JOIN wip_lots l ON l.id = t.lot_id JOIN users f ON f.id = t.sender_id LEFT JOIN users r ON r.id = t.receiver_id WHERE l.order_id = ? ORDER BY t.id`).all(o.id);
          const losses = db.prepare(`SELECT e.action, e.qty, e.reason, e.at, l.code AS lot_code FROM wip_events e JOIN wip_lots l ON l.id = e.lot_id WHERE l.order_id = ? AND e.action IN ('hao_hut','huy','loai')`).all(o.id);
          const labor = db.prepare(`SELECT e.*, u.full_name AS user_name FROM labor_entries e JOIN users u ON u.id = e.user_id WHERE e.order_id = ? ORDER BY e.work_date`).all(o.id).map((e) => ({ ...e, pay: e.amount }));
          const fg = db.prepare(`SELECT f.code, f.requested_qty, f.received_qty, f.status, f.packs_requested, f.packs_received, f.created_at, f.confirmed_at, f.unit_cost, w.code AS warehouse_code FROM fg_receipts f JOIN warehouses w ON w.id = f.warehouse_id WHERE f.order_id = ? ORDER BY f.id`).all(o.id).map((f) => strip(req.ctx, { ...f, actual_date: (f.confirmed_at || f.created_at).slice(0, 10) }));
          const packings = db.prepare("SELECT code, boxes_full, partial_sets, sets_total, status, created_at FROM packings WHERE order_id = ? ORDER BY id").all(o.id);
          const allocations = db.prepare("SELECT p.code, p.period, p.kind, a.amount, a.basis_value FROM cost_allocations a JOIN cost_pools p ON p.id = a.pool_id WHERE a.order_id = ?").all(o.id).map((a) => ({ ...a, kind_label: POOL_KIND[a.kind] }));
          res.json({
            order: { ...o, status_label: C.STATUS[o.status] },
            metrics: m,
            bom: bom ? {
              id: bom.id,
              version: bom.version,
              effective_from: bom.effective_from,
              created_by_name: bom.created_by_name,
              approved_by_name: bom.approved_by_name,
              approved_at: bom.approved_at,
              locked_at: o.bom_locked_at || o.created_at,
              newer_version: latest && latest.version > bom.version ? latest.version : null,
              items: C.materialNeeds(db, o, 1, { includeCycle: true }).map((n) => ({ code: n.code, name: n.name, unit: n.unit, category: n.category, basis: n.basis, qty_per_unit: n.qty_per_unit, loss_rate: n.loss_rate }))
            } : null,
            moves,
            consumed,
            requests,
            reports,
            returns,
            lots,
            transfers,
            losses,
            labor,
            fg,
            packings,
            allocations,
            cost: V.costOf(db, o)
          });
        });
        app.get("/api/cost-pools", viewAuth, accView, (req, res) => {
          res.json(db.prepare(`SELECT p.*, u.full_name AS created_by_name, (SELECT COUNT(*) FROM cost_allocations WHERE pool_id = p.id) AS orders FROM cost_pools p JOIN users u ON u.id = p.created_by ORDER BY p.period DESC, p.id DESC`).all().map((p) => ({ ...p, kind_label: POOL_KIND[p.kind], basis_label: POOL_BASIS[p.basis], allocations: db.prepare("SELECT a.*, o.code AS order_code FROM cost_allocations a JOIN production_orders o ON o.id = a.order_id WHERE a.pool_id = ? ORDER BY o.code").all(p.id) })));
        });
        app.post("/api/cost-pools", need("account"), idempotent((req) => {
          const b = req.body || {}, amount = Number(b.amount), period = String(b.period || "").slice(0, 7);
          if (!/^\d{4}-\d{2}$/.test(period)) throw new Denied(400, "BAD_PERIOD", "Ch\u1ECDn k\u1EF3 (th\xE1ng).");
          if (!POOL_KIND[b.kind] || !POOL_BASIS[b.basis || "san_luong"]) throw new Denied(400, "BAD_KIND", "Ch\u1ECDn lo\u1EA1i chi ph\xED v\xE0 ti\xEAu th\u1EE9c ph\xE2n b\u1ED5.");
          if (!(amount > 0)) throw new Denied(400, "BAD_AMOUNT", "S\u1ED1 ti\u1EC1n ph\u1EA3i l\u1EDBn h\u01A1n 0.");
          V.assertOpen(db, period + "-01");
          const code = nextCode(db, "cost_pools", "CPC", period + "-01");
          db.prepare("INSERT INTO cost_pools (code, period, kind, amount, basis, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(code, period, b.kind, amount, b.basis || "san_luong", b.note || null, req.ctx.user.id, C.nowIso());
          audit(db, { user: req.ctx.user, action: "tao_chi_phi_chung", objectType: "cost_pool", objectCode: code, changes: { ky: period, so_tien: amount }, ip: req.ip });
          return { ok: true, code };
        }));
        const basisValues = (pool) => {
          const f = pool.period + "-01", t = pool.period + "-31";
          if (pool.basis === "tien_cong") return db.prepare(`SELECT order_id, SUM(amount) v FROM labor_entries WHERE status = 'da_duyet' AND work_date BETWEEN ? AND ? GROUP BY order_id`).all(f, t);
          if (pool.basis === "vat_tu") return db.prepare(`SELECT s.order_id, SUM((CASE WHEN s.move_type = 'xuat' THEN 1 ELSE -1 END) * COALESCE(s.received_qty, s.quantity) * COALESCE(s.unit_price, 0)) v FROM stock_moves s
      WHERE s.order_id IS NOT NULL AND s.cycle_id IS NULL AND s.status IN ('da_ky_nhan','nhan_thieu') AND substr(COALESCE(s.signed_at, s.created_at), 1, 10) BETWEEN ? AND ? GROUP BY s.order_id`).all(f, t);
          return db.prepare(`SELECT r.order_id, SUM(r.qc_pass) v FROM production_reports r JOIN stages s ON s.id = r.stage_id WHERE s.is_final = 1 AND r.status = 'da_nghiem_thu' AND r.work_date BETWEEN ? AND ? GROUP BY r.order_id`).all(f, t);
        };
        app.get("/api/cost-pools/:id/preview", viewAuth, accView, (req, res) => {
          const p = db.prepare("SELECT * FROM cost_pools WHERE id = ?").get(Number(req.params.id));
          if (!p) return res.status(404).json({ error: "Kh\xF4ng c\xF3 kho\u1EA3n chi ph\xED." });
          const rows = basisValues(p).filter((r) => r.v > 0), sum = rows.reduce((a, r) => a + r.v, 0);
          res.json(rows.map((r) => ({ order_code: db.prepare("SELECT code FROM production_orders WHERE id = ?").get(r.order_id).code, basis_value: r3(r.v), amount: sum ? r0(p.amount * r.v / sum) : 0 })));
        });
        app.post("/api/cost-pools/:id/allocate", need("account"), idempotent((req) => {
          const p = db.prepare("SELECT * FROM cost_pools WHERE id = ?").get(Number(req.params.id));
          if (!p || p.status !== "chua_phan_bo") throw new Denied(409, "INVALID_STATE", "Kho\u1EA3n chi ph\xED \u0111\xE3 ph\xE2n b\u1ED5.");
          V.assertOpen(db, p.period + "-01");
          const rows = basisValues(p).filter((r) => r.v > 0), sum = rows.reduce((a, r) => a + r.v, 0);
          if (!sum) throw new Denied(409, "NO_BASIS", "K\u1EF3 n\xE0y ch\u01B0a c\xF3 s\u1ED1 li\u1EC7u theo ti\xEAu th\u1EE9c \u0111\xE3 ch\u1ECDn \u0111\u1EC3 ph\xE2n b\u1ED5.");
          let left = r0(p.amount);
          rows.forEach((r, i) => {
            const amt = i === rows.length - 1 ? left : r0(p.amount * r.v / sum);
            left -= amt;
            db.prepare("INSERT INTO cost_allocations (pool_id, order_id, basis_value, amount) VALUES (?, ?, ?, ?)").run(p.id, r.order_id, r.v, amt);
          });
          db.prepare(`UPDATE cost_pools SET status = 'da_phan_bo', allocated_by = ?, allocated_at = ? WHERE id = ?`).run(req.ctx.user.id, C.nowIso(), p.id);
          audit(db, { user: req.ctx.user, action: "phan_bo_chi_phi", objectType: "cost_pool", objectCode: p.code, changes: { lenh: rows.length, tieu_thuc: p.basis }, ip: req.ip });
          return { ok: true, orders: rows.length };
        }));
        app.post("/api/cost-pools/:id/unallocate", need("account"), idempotent((req) => {
          const p = db.prepare("SELECT * FROM cost_pools WHERE id = ?").get(Number(req.params.id)), reason = String((req.body || {}).reason || "").trim();
          if (!p || p.status !== "da_phan_bo") throw new Denied(409, "INVALID_STATE", "Kho\u1EA3n chi ph\xED ch\u01B0a ph\xE2n b\u1ED5.");
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "H\u1EE7y ph\xE2n b\u1ED5 ph\u1EA3i c\xF3 l\xFD do.");
          V.assertOpen(db, p.period + "-01");
          db.prepare("DELETE FROM cost_allocations WHERE pool_id = ?").run(p.id);
          db.prepare(`UPDATE cost_pools SET status = 'chua_phan_bo' WHERE id = ?`).run(p.id);
          audit(db, { user: req.ctx.user, action: "huy_phan_bo", objectType: "cost_pool", objectCode: p.code, reason, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/accounting/order-check", viewAuth, accView, (req, res) => {
          res.json(ordersIn(req.query).map((o) => {
            const m = C.orderMetrics(db, o), issues = [];
            const needs = C.materialNeeds(db, o, m.qc_pass);
            for (const n of needs) {
              const net = db.prepare(`SELECT COALESCE(SUM((CASE WHEN move_type = 'xuat' THEN 1 ELSE -1 END) * COALESCE(received_qty, quantity)), 0) v FROM stock_moves WHERE order_id = ? AND material_id = ? AND status IN ('da_ky_nhan','nhan_thieu') AND cycle_id IS NULL`).get(o.id, n.material_id).v;
              if (m.qc_pass > 0 && n.need > 0 && Math.abs(net - n.need) / n.need > 0.05 && ["cho_quyet_toan", "hoan_thanh", "da_dong"].includes(o.status)) issues.push(`${n.code}: th\u1EF1c xu\u1EA5t ${r3(net)} / \u0111\u1ECBnh m\u1EE9c ${n.need}`);
            }
            const labQty = db.prepare(`SELECT COALESCE(SUM(e.qty), 0) v FROM labor_entries e JOIN stages s ON s.id = e.stage_id WHERE e.order_id = ? AND e.source_type = 'report' AND s.is_final = 1 AND e.status != 'tu_choi'`).get(o.id).v;
            const hasRate = db.prepare(`SELECT 1 FROM labor_rates r JOIN stages s ON s.id = r.stage_id WHERE r.status = 'da_duyet' AND s.is_final = 1 AND r.product_group = ?`).get(o.product_group);
            if (hasRate && Math.abs(labQty - m.qc_pass) > 1e-6) issues.push(`Ti\u1EC1n c\xF4ng ${labQty} b\u1ED9 \u2260 \u0111\u1EA1t QC ${m.qc_pass}`);
            if (m.imported > m.qc_pass) issues.push(`Nh\u1EADp kho ${m.imported} > \u0111\u1EA1t QC ${m.qc_pass}`);
            if (db.prepare(`SELECT 1 FROM stock_moves WHERE order_id = ? AND discrepancy_status = 'cho_xu_ly'`).get(o.id)) issues.push("C\xF2n ch\xEAnh l\u1EC7ch giao nh\u1EADn v\u1EADt t\u01B0 ch\u01B0a x\u1EED l\xFD");
            if (db.prepare(`SELECT 1 FROM labor_entries WHERE order_id = ? AND status = 'cho_duyet'`).get(o.id)) issues.push("C\xF2n ti\u1EC1n c\xF4ng ch\u1EDD nghi\u1EC7m thu");
            return { id: o.id, code: o.code, status_label: C.STATUS[o.status], sku_name: o.sku_name, bom_version: o.bom_version, plan_qty: o.plan_qty, qc_pass: m.qc_pass, imported: m.imported, labor_qty: labQty, issues, ok: !issues.length };
          }));
        });
        app.get("/api/accounting/stock-ledger", viewAuth, accView, (req, res) => {
          const period = /^\d{4}-\d{2}$/.test(req.query.period || "") ? req.query.period : C.today().slice(0, 7);
          const f = period + "-01", t = period + "-31", w = req.query.warehouse_id ? " AND s.warehouse_id = " + Number(req.query.warehouse_id) : "";
          const dt = "substr(COALESCE(s.doc_date, s.signed_at, s.created_at), 1, 10)", q = "COALESCE(s.received_qty, s.quantity)", val = "COALESCE(s.unit_price, m.unit_price, 0)";
          const mats = db.prepare(`SELECT m.id, m.code, m.name, m.unit, m.category,
        SUM(CASE WHEN ${dt} < ? THEN (CASE WHEN s.move_type = 'nhap' THEN 1 ELSE -1 END) * ${q} ELSE 0 END) AS open_qty,
        SUM(CASE WHEN ${dt} < ? THEN (CASE WHEN s.move_type = 'nhap' THEN 1 ELSE -1 END) * ${q} * ${val} ELSE 0 END) AS open_value,
        SUM(CASE WHEN ${dt} BETWEEN ? AND ? AND s.move_type = 'nhap' THEN ${q} ELSE 0 END) AS in_qty, SUM(CASE WHEN ${dt} BETWEEN ? AND ? AND s.move_type = 'nhap' THEN ${q} * ${val} ELSE 0 END) AS in_value,
        SUM(CASE WHEN ${dt} BETWEEN ? AND ? AND s.move_type = 'xuat' THEN ${q} ELSE 0 END) AS out_qty, SUM(CASE WHEN ${dt} BETWEEN ? AND ? AND s.move_type = 'xuat' THEN ${q} * ${val} ELSE 0 END) AS out_value
      FROM stock_moves s JOIN materials m ON m.id = s.material_id WHERE s.status IN ('da_ky_nhan','nhan_thieu') ${w} GROUP BY m.id ORDER BY m.category, m.code`).all(f, f, f, t, f, t, f, t, f, t).map((r) => {
            const x = { ...r, open_qty: r3(r.open_qty), in_qty: r3(r.in_qty), out_qty: r3(r.out_qty), close_qty: r3(r.open_qty + r.in_qty - r.out_qty), open_value: r0(r.open_value), in_value: r0(r.in_value), out_value: r0(r.out_value), close_value: r0(r.open_value + r.in_value - r.out_value) };
            if (!req.ctx.sensitive) for (const k of ["open_value", "in_value", "out_value", "close_value"]) delete x[k];
            return x;
          });
          const fgs = db.prepare("SELECT id, code, name, unit FROM skus WHERE active = 1 ORDER BY code").all().map((k) => {
            const rec = (a, b) => db.prepare(`SELECT COALESCE(SUM(c.qty), 0) v FROM fg_receipt_confirms c JOIN fg_receipts f ON f.id = c.receipt_id JOIN production_orders o ON o.id = f.order_id WHERE o.sku_id = ? AND substr(c.at, 1, 10) BETWEEN ? AND ? AND c.mode != 'tu_choi'`).get(k.id, a, b).v;
            const mv = (a, b, sign) => db.prepare(`SELECT COALESCE(SUM(qty), 0) v FROM fg_moves WHERE sku_id = ? AND doc_date BETWEEN ? AND ? AND qty ${sign} 0`).get(k.id, a, b).v;
            const open = rec("0000-01-01", V.addDays(f, -1)) + mv("0000-01-01", V.addDays(f, -1), ">") + mv("0000-01-01", V.addDays(f, -1), "<");
            const inq = rec(f, t) + mv(f, t, ">"), outq = -mv(f, t, "<");
            return { ...k, open_qty: r3(open), in_qty: r3(inq), out_qty: r3(outq), close_qty: r3(open + inq - outq) };
          }).filter((k) => k.open_qty || k.in_qty || k.out_qty);
          res.json({ period, materials: mats, finished: fgs });
        });
        app.get("/api/accounting/stock-ledger/:materialId", viewAuth, accView, (req, res) => {
          const period = req.query.period || C.today().slice(0, 7);
          res.json(db.prepare(`SELECT s.code, s.move_type, COALESCE(s.received_qty, s.quantity) AS qty, s.unit_price, s.status, substr(COALESCE(s.doc_date, s.signed_at, s.created_at), 1, 10) AS doc_date, s.ref, s.note, w.code AS warehouse_code, o.code AS order_code, c.name AS supplier_name
      FROM stock_moves s JOIN warehouses w ON w.id = s.warehouse_id LEFT JOIN production_orders o ON o.id = s.order_id LEFT JOIN customers c ON c.id = s.supplier_id
      WHERE s.material_id = ? AND s.status IN ('da_ky_nhan','nhan_thieu') AND substr(COALESCE(s.doc_date, s.signed_at, s.created_at), 1, 7) = ? ORDER BY doc_date, s.id`).all(Number(req.params.materialId), period).map((r) => strip(req.ctx, r)));
        });
        app.get("/api/accounting/costs", viewAuth, accView, (req, res) => {
          const period = /^\d{4}-\d{2}$/.test(req.query.period || "") ? req.query.period : C.today().slice(0, 7);
          const rows = ordersIn({ ...req.query, period: null, to: period + "-31" }).filter((o) => o.status !== "nhap" && o.status !== "cho_duyet").map((o) => {
            const c = V.costOf(db, o, { to: period + "-31" });
            return {
              id: o.id,
              code: o.code,
              status: o.status,
              status_label: C.STATUS[o.status],
              sku_name: o.sku_name,
              unit: o.unit,
              elements: c.elements,
              actual_total: c.actual_total,
              standard_total: c.standard_total,
              variance_total: c.variance_total,
              qc_pass: c.qc_pass,
              imported: c.imported,
              wip_qty: c.wip_qty,
              unit_cost: c.unit_cost,
              wip_cost: c.wip_cost,
              finished_cost: c.finished_cost,
              labor_pending: c.labor_pending,
              consumables_basis: c.consumables_basis
            };
          }).filter((r) => r.actual_total > 0 || r.standard_total > 0);
          const sum = (k) => r0(rows.reduce((a, r) => a + (r[k] || 0), 0));
          res.json({
            period,
            method: "D\u1EDF dang theo s\u1EA3n l\u01B0\u1EE3ng t\u01B0\u01A1ng \u0111\u01B0\u01A1ng (b\u1ED9 \u0111ang d\u1EDF t\xEDnh 50%); v\u1EADt t\u01B0 ph\u1EE5 t\u1EA1m t\xEDnh theo \u0111\u1ECBnh m\u1EE9c th\u1EF1c t\u1EBF b\xECnh qu\xE2n",
            rows,
            totals: { actual: sum("actual_total"), standard: sum("standard_total"), variance: sum("variance_total"), wip: sum("wip_cost"), finished: sum("finished_cost") },
            by_element: Object.keys(V.ELEMENTS).map((k) => ({ key: k, label: V.ELEMENTS[k], actual: r0(rows.reduce((a, r) => a + r.elements.find((e) => e.key === k).actual, 0)), standard: r0(rows.reduce((a, r) => a + (r.elements.find((e) => e.key === k).standard || 0), 0)) }))
          });
        });
        const localObjects = (type) => {
          if (type === "vat_tu") return db.prepare("SELECT code, name FROM materials WHERE active = 1 ORDER BY code").all();
          if (type === "thanh_pham") return db.prepare("SELECT code, name FROM skus WHERE active = 1 ORDER BY code").all();
          if (type === "khach_hang") return db.prepare(`SELECT code, name FROM customers WHERE active = 1 AND kind = 'khach_hang' ORDER BY code`).all();
          if (type === "nha_cung_cap") return db.prepare(`SELECT code, name FROM customers WHERE active = 1 AND kind = 'ncc' ORDER BY code`).all();
          if (type === "kho") return db.prepare("SELECT code, name FROM warehouses WHERE active = 1 ORDER BY code").all();
          if (type === "dvt") return db.prepare(`SELECT DISTINCT unit AS code, unit AS name FROM (SELECT unit FROM materials UNION SELECT unit FROM skus UNION SELECT 'h\u1ED9p') ORDER BY code`).all();
          if (type === "chung_tu") return Object.entries(DOC_TYPES).map(([code, name]) => ({ code, name }));
          return [];
        };
        app.get("/api/misa/map", viewAuth, accView, (req, res) => {
          const type = MISA_TYPES[req.query.type] ? req.query.type : "vat_tu";
          const map = new Map(db.prepare("SELECT * FROM misa_map WHERE object_type = ?").all(type).map((r) => [r.local_code, r]));
          res.json({ types: MISA_TYPES, type, rows: localObjects(type).map((o) => ({ ...o, misa_code: (map.get(o.code) || {}).misa_code || null, note: (map.get(o.code) || {}).note || null })) });
        });
        app.put("/api/misa/map", need("account"), (req, res) => {
          const b = req.body || {}, type = b.object_type;
          if (!MISA_TYPES[type]) return res.status(400).json({ error: "Lo\u1EA1i danh m\u1EE5c kh\xF4ng h\u1EE3p l\u1EC7." });
          const rows = Array.isArray(b.rows) ? b.rows : [];
          let n = 0;
          for (const r of rows) {
            const lc = String(r.local_code || "").trim(), mc = String(r.misa_code || "").trim();
            if (!lc) continue;
            if (!mc) {
              db.prepare("DELETE FROM misa_map WHERE object_type = ? AND local_code = ?").run(type, lc);
              continue;
            }
            const dup = db.prepare("SELECT local_code FROM misa_map WHERE object_type = ? AND misa_code = ? AND local_code != ?").get(type, mc, lc);
            if (dup) return res.status(409).json({ error: `M\xE3 MISA ${mc} \u0111\xE3 g\xE1n cho ${dup.local_code}. M\u1ED7i m\xE3 MISA ch\u1EC9 \u1EE9ng v\u1EDBi m\u1ED9t m\xE3 n\u1ED9i b\u1ED9.`, code: "DUPLICATE_MAP" });
            db.prepare(`INSERT INTO misa_map (object_type, local_code, misa_code, note, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(object_type, local_code) DO UPDATE SET misa_code = excluded.misa_code, note = excluded.note, updated_by = excluded.updated_by, updated_at = excluded.updated_at`).run(type, lc, mc, r.note || null, req.ctx.user.id, C.nowIso());
            n++;
          }
          audit(db, { user: req.ctx.user, action: "anh_xa_misa", objectType: "misa_map", objectCode: type, changes: { so_dong: n }, ip: req.ip });
          res.json({ ok: true, saved: n });
        });
        const mcode = (type, code) => (db.prepare("SELECT misa_code FROM misa_map WHERE object_type = ? AND local_code = ?").get(type, code) || {}).misa_code || null;
        const COLS = ["Ng\xE0y h\u1EA1ch to\xE1n", "Ng\xE0y ch\u1EE9ng t\u1EEB", "S\u1ED1 ch\u1EE9ng t\u1EEB", "M\xE3 \u0111\u1ED1i t\u01B0\u1EE3ng", "T\xEAn \u0111\u1ED1i t\u01B0\u1EE3ng", "Di\u1EC5n gi\u1EA3i", "M\xE3 h\xE0ng", "T\xEAn h\xE0ng", "M\xE3 kho", "\u0110VT", "S\u1ED1 l\u01B0\u1EE3ng", "\u0110\u01A1n gi\xE1", "Th\xE0nh ti\u1EC1n", "L\u1EC7nh s\u1EA3n xu\u1EA5t"];
        function docRows(type, period) {
          const out = [];
          const vn = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d.split("-").reverse().join("/") : d;
          const push = (doc, line) => {
            line.row[0] = vn(line.row[0]);
            line.row[1] = vn(line.row[1]);
            out.push({ doc_code: doc.code, doc_date: doc.date, partner: doc.partner || null, amount: line.amount, row: line.row });
          };
          if (type === "nhap_kho" || type === "xuat_kho") {
            for (const s of db.prepare(`SELECT s.*, m.code AS mc, m.name AS mn, m.unit, w.code AS wc, o.code AS oc, c.code AS pc, c.name AS pn, substr(COALESCE(s.doc_date, s.signed_at, s.created_at), 1, 10) AS d
          FROM stock_moves s JOIN materials m ON m.id = s.material_id JOIN warehouses w ON w.id = s.warehouse_id LEFT JOIN production_orders o ON o.id = s.order_id LEFT JOIN customers c ON c.id = s.supplier_id
          WHERE s.move_type = ? AND s.status IN ('da_ky_nhan','nhan_thieu') AND substr(COALESCE(s.doc_date, s.signed_at, s.created_at), 1, 7) = ? ORDER BY d, s.code`).all(type === "nhap_kho" ? "nhap" : "xuat", period)) {
              const q = s.received_qty != null ? s.received_qty : s.quantity, p = s.unit_price || 0;
              push({ code: s.code, date: s.d, partner: s.pc }, { amount: q * p, row: [s.d, s.d, s.code, s.pc ? mcode("nha_cung_cap", s.pc) || s.pc : "", s.pn || "", s.note || s.ref || "", mcode("vat_tu", s.mc) || s.mc, s.mn, mcode("kho", s.wc) || s.wc, mcode("dvt", s.unit) || s.unit, q, p, r0(q * p), s.oc || ""] });
            }
          } else if (type === "nhap_tp") {
            for (const c of db.prepare(`SELECT c.id, c.qty, substr(c.at, 1, 10) d, f.code, f.unit_cost, k.code AS kc, k.name AS kn, k.unit, w.code AS wc, o.code AS oc FROM fg_receipt_confirms c JOIN fg_receipts f ON f.id = c.receipt_id
          JOIN production_orders o ON o.id = f.order_id JOIN skus k ON k.id = o.sku_id JOIN warehouses w ON w.id = f.warehouse_id WHERE c.mode != 'tu_choi' AND c.qty > 0 AND substr(c.at, 1, 7) = ? ORDER BY c.id`).all(period)) {
              const code = `${c.code}/${c.id}`, p = c.unit_cost || 0;
              push({ code, date: c.d }, { amount: c.qty * p, row: [c.d, c.d, code, "", "", `Nh\u1EADp th\xE0nh ph\u1EA9m l\u1EC7nh ${c.oc}`, mcode("thanh_pham", c.kc) || c.kc, c.kn, mcode("kho", c.wc) || c.wc, mcode("dvt", c.unit) || c.unit, c.qty, Math.round(p), r0(c.qty * p), c.oc] });
            }
          } else if (type === "xuat_ban") {
            for (const d of db.prepare(`SELECT d.*, c.code AS cc, c.name AS cn, w.code AS wc FROM deliveries d JOIN customers c ON c.id = d.customer_id JOIN warehouses w ON w.id = d.warehouse_id WHERE d.status IN ('da_giao','da_nghiem_thu') AND substr(d.delivery_date, 1, 7) = ?`).all(period))
              for (const l of db.prepare("SELECT l.*, k.code AS kc, k.name AS kn, k.unit FROM delivery_lines l JOIN skus k ON k.id = l.sku_id WHERE delivery_id = ?").all(d.id))
                push({ code: d.code, date: d.delivery_date, partner: d.cc }, { amount: l.qty * l.price, row: [d.delivery_date, d.delivery_date, d.code, mcode("khach_hang", d.cc) || d.cc, d.cn, d.contract_ref ? "H\u1EE3p \u0111\u1ED3ng " + d.contract_ref : "Giao h\xE0ng", mcode("thanh_pham", l.kc) || l.kc, l.kn, mcode("kho", d.wc) || d.wc, mcode("dvt", l.unit) || l.unit, l.qty, l.price, r0(l.qty * l.price), ""] });
          } else if (type === "tien_cong") {
            for (const e of db.prepare(`SELECT e.user_id, u.username, u.full_name, SUM(e.qty) q, SUM(e.amount) a, MAX(e.work_date) d FROM labor_entries e JOIN users u ON u.id = e.user_id WHERE e.status = 'da_duyet' AND substr(e.work_date, 1, 7) = ? GROUP BY e.user_id`).all(period)) {
              const code = `TC-${period.replace("-", "")}-${e.username}`;
              push({ code, date: period + "-" + String(new Date(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0).getDate()).padStart(2, "0") }, { amount: e.a, row: [e.d, e.d, code, e.username, e.full_name, `Ti\u1EC1n c\xF4ng s\u1EA3n xu\u1EA5t k\u1EF3 ${period}`, "", "", "", "b\u1ED9", e.q, "", r0(e.a), ""] });
            }
          }
          return out;
        }
        const missingMaps = (type, rows) => {
          const miss = /* @__PURE__ */ new Set();
          const need2 = { nhap_kho: [[6, "vat_tu"], [8, "kho"]], xuat_kho: [[6, "vat_tu"], [8, "kho"]], nhap_tp: [[6, "thanh_pham"], [8, "kho"]], xuat_ban: [[6, "thanh_pham"], [8, "kho"], [3, "khach_hang"]] }[type] || [];
          for (const r of rows) for (const [i, t] of need2) {
            const v = r.row[i];
            if (v && !db.prepare("SELECT 1 FROM misa_map WHERE object_type = ? AND misa_code = ?").get(t, v)) miss.add(`${MISA_TYPES[t]}: ${v}`);
          }
          return [...miss];
        };
        app.get("/api/misa/preview", viewAuth, accView, (req, res) => {
          const type = DOC_TYPES[req.query.doc_type] ? req.query.doc_type : "nhap_kho", period = /^\d{4}-\d{2}$/.test(req.query.period || "") ? req.query.period : C.today().slice(0, 7);
          const rows = docRows(type, period);
          const st = new Map(db.prepare("SELECT * FROM misa_docs WHERE doc_type = ?").all(type).map((d) => [d.doc_code, d]));
          res.json({
            doc_type: type,
            label: DOC_TYPES[type],
            period,
            columns: COLS,
            missing_maps: missingMaps(type, rows),
            locked: !!(db.prepare("SELECT locked FROM periods WHERE period = ?").get(period) || {}).locked,
            rows: rows.map((r) => ({ ...r, amount: req.ctx.sensitive ? r0(r.amount) : void 0, status: (st.get(r.doc_code) || {}).status || "chua_chuyen", status_label: MISA_STATUS[(st.get(r.doc_code) || {}).status || "chua_chuyen"] }))
          });
        });
        app.post("/api/misa/export", need("account"), idempotent((req) => {
          const b = req.body || {}, type = b.doc_type, period = String(b.period || "");
          if (!DOC_TYPES[type] || !/^\d{4}-\d{2}$/.test(period)) throw new Denied(400, "BAD_INPUT", "Ch\u1ECDn lo\u1EA1i ch\u1EE9ng t\u1EEB v\xE0 k\u1EF3.");
          const all = docRows(type, period);
          const done = new Set(db.prepare("SELECT doc_code FROM misa_docs WHERE doc_type = ?").all(type).map((d) => d.doc_code));
          const pick = new Set(Array.isArray(b.doc_codes) && b.doc_codes.length ? b.doc_codes : all.map((r) => r.doc_code));
          const rows = all.filter((r) => pick.has(r.doc_code) && !done.has(r.doc_code));
          if (!rows.length) throw new Denied(409, "NOTHING_TO_EXPORT", "Kh\xF4ng c\xF2n ch\u1EE9ng t\u1EEB ch\u01B0a chuy\u1EC3n trong k\u1EF3 (ch\u1ED1ng chuy\u1EC3n tr\xF9ng).");
          const codes = [...new Set(rows.map((r) => r.doc_code))];
          const bc = `MISA-${type.toUpperCase()}-${period.replace("-", "")}-${String((db.prepare("SELECT COUNT(*) n FROM misa_batches WHERE doc_type = ? AND period = ?").get(type, period).n || 0) + 1).padStart(2, "0")}`;
          const bid = db.prepare("INSERT INTO misa_batches (code, doc_type, period, doc_count, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(bc, type, period, codes.length, req.ctx.user.id, C.nowIso()).lastInsertRowid;
          for (const c of codes) db.prepare(`INSERT INTO misa_docs (doc_type, doc_code, period, batch_id, status, amount, updated_by, updated_at) VALUES (?, ?, ?, ?, 'da_chuyen', ?, ?, ?)`).run(type, c, period, bid, r0(rows.filter((r) => r.doc_code === c).reduce((a, r) => a + r.amount, 0)), req.ctx.user.id, C.nowIso());
          audit(db, { user: req.ctx.user, action: "xuat_du_lieu_misa", objectType: "misa_batch", objectCode: bc, changes: { loai: type, ky: period, chung_tu: codes.length }, ip: req.ip });
          return { ok: true, batch: bc, columns: COLS, rows: rows.map((r) => r.row), file_name: `${bc}.xlsx`, missing_maps: missingMaps(type, rows) };
        }));
        app.get("/api/misa/batches", viewAuth, accView, (req, res) => {
          res.json(db.prepare(`SELECT b.*, u.full_name AS created_by_name, (SELECT COUNT(*) FROM misa_docs WHERE batch_id = b.id AND status = 'da_doi_chieu') AS reconciled, (SELECT COUNT(*) FROM misa_docs WHERE batch_id = b.id AND status = 'chenh_lech') AS diffs
      FROM misa_batches b JOIN users u ON u.id = b.created_by ORDER BY b.id DESC LIMIT 100`).all().map((b) => ({ ...b, label: DOC_TYPES[b.doc_type] })));
        });
        app.get("/api/misa/batches/:id/file", viewAuth, accView, (req, res) => {
          const b = db.prepare("SELECT * FROM misa_batches WHERE id = ?").get(Number(req.params.id));
          if (!b) return res.status(404).json({ error: "Kh\xF4ng c\xF3 l\xF4." });
          const codes = new Set(db.prepare("SELECT doc_code FROM misa_docs WHERE batch_id = ?").all(b.id).map((d) => d.doc_code));
          res.json({ batch: b.code, columns: COLS, rows: docRows(b.doc_type, b.period).filter((r) => codes.has(r.doc_code)).map((r) => r.row), file_name: `${b.code}.xlsx` });
        });
        app.get("/api/misa/docs", viewAuth, accView, (req, res) => {
          const w = ["1=1"], p = [];
          if (req.query.status) {
            w.push("d.status = ?");
            p.push(req.query.status);
          }
          if (req.query.period) {
            w.push("d.period = ?");
            p.push(req.query.period);
          }
          res.json(db.prepare(`SELECT d.*, b.code AS batch_code, u.full_name AS updated_by_name FROM misa_docs d LEFT JOIN misa_batches b ON b.id = d.batch_id LEFT JOIN users u ON u.id = d.updated_by WHERE ${w.join(" AND ")} ORDER BY d.id DESC LIMIT 500`).all(...p).map((d) => ({ ...d, label: DOC_TYPES[d.doc_type], status_label: MISA_STATUS[d.status], amount: req.ctx.sensitive ? d.amount : void 0 })));
        });
        app.post("/api/misa/docs/:id/reconcile", need("account"), idempotent((req) => {
          const b = req.body || {}, d = db.prepare("SELECT * FROM misa_docs WHERE id = ?").get(Number(req.params.id));
          if (!d) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 ch\u1EE9ng t\u1EEB \u0111\xE3 chuy\u1EC3n.");
          if (!["da_doi_chieu", "chenh_lech"].includes(b.status)) throw new Denied(400, "BAD_STATUS", "Ch\u1ECDn: \u0111\xE3 \u0111\u1ED1i chi\u1EBFu ho\u1EB7c c\xF3 ch\xEAnh l\u1EC7ch.");
          if (b.status === "chenh_lech" && !String(b.note || "").trim()) throw new Denied(400, "REASON_REQUIRED", "C\xF3 ch\xEAnh l\u1EC7ch ph\u1EA3i ghi n\u1ED9i dung (s\u1ED1 MISA, s\u1ED1 ERP, nguy\xEAn nh\xE2n).");
          db.prepare("UPDATE misa_docs SET status = ?, note = ?, updated_by = ?, updated_at = ? WHERE id = ?").run(b.status, b.note || null, req.ctx.user.id, C.nowIso(), d.id);
          audit(db, { user: req.ctx.user, action: "doi_chieu_misa", objectType: "misa_doc", objectCode: `${d.doc_type}:${d.doc_code}`, changes: { trang_thai: b.status }, reason: b.note || null, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/accounting/period-check", viewAuth, accView, (req, res) => {
          const period = /^\d{4}-\d{2}$/.test(req.query.period || "") ? req.query.period : C.today().slice(0, 7);
          const notSent = Object.keys(DOC_TYPES).map((t) => {
            const rows = docRows(t, period), done = new Set(db.prepare("SELECT doc_code FROM misa_docs WHERE doc_type = ?").all(t).map((d) => d.doc_code));
            return { doc_type: t, label: DOC_TYPES[t], total: new Set(rows.map((r) => r.doc_code)).size, not_sent: new Set(rows.filter((r) => !done.has(r.doc_code)).map((r) => r.doc_code)).size };
          });
          res.json({
            period,
            misa: notSent,
            pending_moves: db.prepare(`SELECT COUNT(*) n FROM stock_moves WHERE period = ? AND status = 'cho_ky_nhan'`).get(period).n,
            pending_labor: db.prepare(`SELECT COUNT(*) n FROM labor_entries WHERE substr(work_date, 1, 7) = ? AND status = 'cho_duyet'`).get(period).n,
            unallocated_pools: db.prepare(`SELECT COUNT(*) n FROM cost_pools WHERE period = ? AND status = 'chua_phan_bo'`).get(period).n,
            misa_diffs: db.prepare(`SELECT COUNT(*) n FROM misa_docs WHERE period = ? AND status = 'chenh_lech'`).get(period).n
          });
        });
      };
    }
  });

  // src/routes/brands.js
  var require_brands = __commonJS({
    "src/routes/brands.js"(exports, module) {
      "use strict";
      var { can } = require_permissions();
      var { audit } = require_audit();
      var { Denied } = require_approval();
      var B = require_brand_core();
      module.exports = function brandRoutes(app, db, { need, idempotent }) {
        const P = {
          propose: (c) => can(c, "submit") || can(c, "sell") || can(c, "purchase") || can(c, "manage_catalog"),
          // đề nghị thêm mới
          create: (c) => can(c, "manage_catalog") || can(c, "sell"),
          // tạo hồ sơ đầy đủ
          edit: (c) => can(c, "manage_catalog"),
          // chỉnh sửa
          approve: (c) => can(c, "approve"),
          // phê duyệt
          deactivate: (c) => can(c, "manage_catalog") || can(c, "approve"),
          // ngừng / dùng lại
          legal: (c) => can(c, "manage_catalog")
          // hồ sơ pháp lý
        };
        const perms = (c) => Object.fromEntries(Object.keys(P).map((k) => [k, P[k](c)]));
        const nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
        const get = (id) => db.prepare("SELECT * FROM brands WHERE id = ?").get(Number(id));
        const must = (id) => {
          const b = get(id);
          if (!b) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 th\u01B0\u01A1ng hi\u1EC7u n\xE0y.");
          return b;
        };
        const usage = (id) => ({
          skus: db.prepare("SELECT COUNT(*) c FROM skus WHERE brand_id = ? AND active = 1").get(id).c,
          plans: db.prepare("SELECT COUNT(*) c FROM plan_lines WHERE brand_id = ?").get(id).c,
          orders: db.prepare(`SELECT COUNT(*) c FROM production_orders WHERE brand_id = ? AND status != 'huy'`).get(id).c,
          materials: db.prepare("SELECT COUNT(*) c FROM materials WHERE brand_id = ? AND active = 1").get(id).c
        });
        const hasTx = (id) => {
          const u = usage(id);
          return u.plans + u.orders > 0;
        };
        const history = (b, field, oldV, newV, reason, user) => db.prepare("INSERT INTO brand_history (brand_id, field, old_value, new_value, reason, user_id, user_name, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(b.id, field, oldV == null ? null : String(oldV), newV == null ? null : String(newV), reason || null, user ? user.id : null, user ? user.full_name : null, nowIso());
        const cleanName = (v) => {
          const s = String(v || "").trim().replace(/\s+/g, " ");
          if (!s) throw new Denied(400, "MISSING_FIELD", "Nh\u1EADp t\xEAn th\u01B0\u01A1ng hi\u1EC7u.");
          if (s.length > 60) throw new Denied(400, "TOO_LONG", "T\xEAn th\u01B0\u01A1ng hi\u1EC7u t\u1ED1i \u0111a 60 k\xFD t\u1EF1.");
          return s;
        };
        const cleanDate = (v, label2) => {
          if (!v) return null;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Denied(400, "BAD_DATE", label2 + " kh\xF4ng h\u1EE3p l\u1EC7.");
          return v;
        };
        const cleanLogo = (v) => {
          if (!v) return null;
          if (!/^data:image\/(png|jpeg|webp);base64,/.test(v) || v.length > 4e5) throw new Denied(400, "BAD_LOGO", "Logo ph\u1EA3i l\xE0 \u1EA3nh PNG, JPG ho\u1EB7c WEBP, t\u1ED1i \u0111a kho\u1EA3ng 300 KB.");
          return v;
        };
        const customer = (id) => {
          const c = Number(id) && db.prepare("SELECT * FROM customers WHERE id = ? AND active = 1").get(Number(id));
          if (!c) throw new Denied(400, "BAD_CUSTOMER", "Kh\xE1ch h\xE0ng / \u0111\u1ED1i t\xE1c kh\xF4ng h\u1EE3p l\u1EC7.");
          return c;
        };
        function dupCheck(name, ownerCustomerId, exceptId) {
          const n = B.norm(name);
          const same = db.prepare("SELECT * FROM brands").all().find((x) => x.id !== exceptId && B.norm(x.name) === n && (x.owner_customer_id || null) === (ownerCustomerId || null));
          if (same) throw new Denied(409, "DUPLICATE_BRAND", `\u0110\xE3 c\xF3 th\u01B0\u01A1ng hi\u1EC7u "${same.name}" (${same.uid}) c\xF9ng ch\u1EE7 s\u1EDF h\u1EEFu${same.active ? "" : ' \u2014 \u0111ang ng\u1EEBng d\xF9ng, c\xF3 th\u1EC3 b\u1EADt "D\xF9ng l\u1EA1i"'}.`);
        }
        function autoCode(name) {
          let code = B.norm(name).toUpperCase().slice(0, 12) || "TH";
          for (let i = 2, base = code; db.prepare("SELECT 1 FROM brands WHERE code = ?").get(code); i++) code = base + i;
          return code;
        }
        const label = (b) => ({ ...b, kind_label: B.KIND[b.kind] || b.kind, approval_label: B.APPROVAL[b.approval_status] || b.approval_status });
        const rowSelect = `SELECT b.*, oc.name AS owner_customer_name, mg.full_name AS manager_name, cu.full_name AS created_by_name, ap.full_name AS approved_by_name
    FROM brands b LEFT JOIN customers oc ON oc.id = b.owner_customer_id LEFT JOIN users mg ON mg.id = b.manager_id LEFT JOIN users cu ON cu.id = b.created_by LEFT JOIN users ap ON ap.id = b.approved_by`;
        const partnersOf = (id) => db.prepare(`SELECT p.*, c.code AS customer_code, c.name AS customer_name FROM brand_partners p JOIN customers c ON c.id = p.customer_id WHERE p.brand_id = ? ORDER BY p.active DESC, c.name`).all(id).map((p) => ({ ...p, relation_label: B.RELATION[p.relation], valid_now: !!p.active && (!p.valid_from || p.valid_from <= B.today()) && (!p.valid_to || p.valid_to >= B.today()) }));
        app.get("/api/brands", need("view"), (req, res) => {
          const q = B.norm(req.query.q || "");
          const rows = db.prepare(rowSelect + " ORDER BY b.active DESC, b.name").all().map(label).filter((b) => (!q || B.norm(`${b.name} ${b.code} ${b.short_name || ""} ${b.uid}`).includes(q)) && (!req.query.kind || b.kind === req.query.kind) && (!req.query.status || b.approval_status === req.query.status) && (req.query.active === void 0 || req.query.active === "" || String(b.active) === String(req.query.active))).map((b) => ({ ...b, logo: b.logo ? true : false, partners: partnersOf(b.id).filter((p) => p.active).map((p) => ({ customer_id: p.customer_id, customer_name: p.customer_name, relation_label: p.relation_label, valid_to: p.valid_to, valid_now: p.valid_now })), usage: usage(b.id) }));
          res.json({ rows, perms: perms(req.ctx), kinds: B.KIND, approvals: B.APPROVAL, relations: B.RELATION, doc_kinds: B.DOC_KIND });
        });
        app.get("/api/brands/options", need("view"), (req, res) => {
          const d = B.today();
          const rights = db.prepare(`SELECT brand_id, customer_id FROM brand_partners WHERE active = 1 AND (valid_from IS NULL OR valid_from <= ?) AND (valid_to IS NULL OR valid_to >= ?)`).all(d, d);
          const rows = db.prepare(`SELECT id, uid, code, name, short_name, kind, approval_status, owner_customer_id, valid_to FROM brands WHERE active = 1 AND approval_status != 'tu_choi' ORDER BY name`).all().map((b) => ({ ...b, customers: [...new Set([b.owner_customer_id, ...rights.filter((r) => r.brand_id === b.id).map((r) => r.customer_id)].filter(Boolean))], expired: !!(b.valid_to && b.valid_to < d) }));
          res.json({ rows, perms: perms(req.ctx) });
        });
        app.get("/api/brands/similar", need("view"), (req, res) => res.json(B.similarBrands(db, req.query.name, req.query.short_name, Number(req.query.except) || null)));
        app.get("/api/brands/:id", need("view"), (req, res) => {
          const b = db.prepare(rowSelect + " WHERE b.id = ?").get(Number(req.params.id));
          if (!b) return res.status(404).json({ error: "Kh\xF4ng c\xF3 th\u01B0\u01A1ng hi\u1EC7u n\xE0y." });
          const pm = perms(req.ctx), seeDocs = pm.legal || req.ctx.sensitive;
          const docs = db.prepare("SELECT * FROM brand_docs WHERE brand_id = ? AND status != ? ORDER BY id DESC").all(b.id, "an").map((x) => ({ ...x, kind_label: B.DOC_KIND[x.kind], data_url: seeDocs ? x.data_url : null, url: seeDocs ? x.url : null }));
          res.json({
            ...label(b),
            partners: partnersOf(b.id),
            docs: seeDocs ? docs : [],
            doc_count: docs.length,
            can_see_docs: seeDocs,
            history: db.prepare("SELECT * FROM brand_history WHERE brand_id = ? ORDER BY id DESC").all(b.id),
            usage: usage(b.id),
            has_transactions: hasTx(b.id),
            perms: pm,
            can_approve: pm.approve && b.approval_status === "cho_duyet" && b.created_by !== req.ctx.user.id,
            can_edit: pm.edit || b.approval_status === "cho_duyet" && b.created_by === req.ctx.user.id
          });
        });
        app.post("/api/brands", need("view"), idempotent((req) => {
          const ctx = req.ctx, b = req.body || {};
          if (!P.propose(ctx)) throw new Denied(403, "FORBIDDEN", "B\u1EA1n kh\xF4ng c\xF3 quy\u1EC1n \u0111\u1EC1 ngh\u1ECB th\xEAm th\u01B0\u01A1ng hi\u1EC7u.");
          const name = cleanName(b.name), short = String(b.short_name || "").trim() || null;
          const kind = b.kind === "oem" ? "oem" : "noi_bo";
          let ownerCustomer = null, ownerName = String(b.owner_name || "").trim() || null;
          if (kind === "oem" || b.owner_type === "doi_tac") {
            if (!b.owner_customer_id) throw new Denied(400, "OWNER_REQUIRED", "Th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch h\xE0ng / \u0111\u1ED1i t\xE1c: ch\u1ECDn ch\u1EE7 s\u1EDF h\u1EEFu.");
            ownerCustomer = customer(b.owner_customer_id);
            ownerName = ownerCustomer.name;
          }
          dupCheck(name, ownerCustomer ? ownerCustomer.id : null);
          let code = String(b.code || "").trim().toUpperCase();
          if (code) {
            if (!/^[A-Z0-9._-]{1,30}$/.test(code)) throw new Denied(400, "BAD_CODE", "M\xE3 th\u01B0\u01A1ng hi\u1EC7u ch\u1EC9 g\u1ED3m ch\u1EEF kh\xF4ng d\u1EA5u, s\u1ED1, d\u1EA5u ch\u1EA5m, g\u1EA1ch.");
            if (db.prepare("SELECT 1 FROM brands WHERE code = ?").get(code)) throw new Denied(409, "DUPLICATE_CODE", `M\xE3 th\u01B0\u01A1ng hi\u1EC7u ${code} \u0111\xE3 c\xF3.`);
          } else code = autoCode(name);
          const sim = B.similarBrands(db, name, short);
          if (sim.length && !b.confirm_similar) throw new Denied(409, "SIMILAR_BRAND", `C\xF3 th\u01B0\u01A1ng hi\u1EC7u t\xEAn t\u01B0\u01A1ng t\u1EF1: ${sim.map((s) => `"${s.name}"`).join(", ")}. Ki\u1EC3m tra l\u1EA1i; n\u1EBFu \u0111\xFAng l\xE0 th\u01B0\u01A1ng hi\u1EC7u kh\xE1c, x\xE1c nh\u1EADn \u0111\u1EC3 t\u1EA1o.`);
          const full = P.create(ctx), legal = P.legal(ctx);
          const r = db.prepare(`INSERT INTO brands (code, name, short_name, logo, kind, owner_type, owner_name, owner_customer_id, manager_id, approval_status, created_by, created_at, valid_from, valid_to, note, active, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'cho_duyet', ?, ?, ?, ?, ?, 1, ?)`).run(
            code,
            name,
            short,
            full ? cleanLogo(b.logo) : null,
            kind,
            ownerCustomer ? "doi_tac" : "cong_ty",
            ownerName || (ownerCustomer ? null : "C\xF4ng ty"),
            ownerCustomer ? ownerCustomer.id : null,
            Number(b.manager_id) || ctx.user.id,
            ctx.user.id,
            nowIso(),
            legal ? cleanDate(b.valid_from, "Ng\xE0y hi\u1EC7u l\u1EF1c") : null,
            legal ? cleanDate(b.valid_to, "Th\u1EDDi h\u1EA1n") : null,
            String(b.note || "").trim() || null,
            nowIso()
          );
          const id = r.lastInsertRowid, uid = "TH-" + String(id).padStart(5, "0");
          db.prepare("UPDATE brands SET uid = ? WHERE id = ?").run(uid, id);
          if (ownerCustomer) db.prepare(`INSERT INTO brand_partners (brand_id, customer_id, relation, created_by, created_at) VALUES (?, ?, 'so_huu', ?, ?)`).run(id, ownerCustomer.id, ctx.user.id, nowIso());
          for (const cid of (Array.isArray(b.customer_ids) ? b.customer_ids : []).map(Number).filter((x) => x && (!ownerCustomer || x !== ownerCustomer.id))) {
            customer(cid);
            db.prepare(`INSERT OR IGNORE INTO brand_partners (brand_id, customer_id, relation, created_by, created_at) VALUES (?, ?, 'duoc_phep', ?, ?)`).run(id, cid, ctx.user.id, nowIso());
          }
          history({ id }, "tao_moi", null, name, b.reason || "\u0110\u1EC1 ngh\u1ECB th\xEAm m\u1EDBi", ctx.user);
          audit(db, { user: ctx.user, action: "de_nghi_thuong_hieu", objectType: "brands", objectCode: uid, changes: { code, name, kind }, ip: req.ip });
          return { ok: true, id, uid, code, name, approval_status: "cho_duyet" };
        }));
        app.post("/api/brands/:id", need("view"), idempotent((req) => {
          const ctx = req.ctx, old = must(req.params.id), b = req.body || {};
          const ownDraft = old.approval_status === "cho_duyet" && old.created_by === ctx.user.id;
          if (!P.edit(ctx) && !ownDraft) throw new Denied(403, "FORBIDDEN", "B\u1EA1n kh\xF4ng c\xF3 quy\u1EC1n s\u1EEDa th\u01B0\u01A1ng hi\u1EC7u.");
          const tx = hasTx(old.id), reason = String(b.reason || "").trim(), ch = {};
          if ("name" in b) {
            const n = cleanName(b.name);
            if (n !== old.name) {
              dupCheck(n, old.owner_customer_id, old.id);
              ch.name = n;
            }
          }
          if ("short_name" in b) {
            const v = String(b.short_name || "").trim() || null;
            if (v !== old.short_name) ch.short_name = v;
          }
          if ("code" in b) {
            const v = String(b.code || "").trim().toUpperCase();
            if (v && v !== old.code) {
              if (tx) throw new Denied(409, "BRAND_HAS_TRANSACTIONS", "Th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 ph\xE1t sinh k\u1EBF ho\u1EA1ch / l\u1EC7nh: kh\xF4ng \u0111\u1ED5i m\xE3 th\u01B0\u01A1ng hi\u1EC7u (tr\xE1nh l\u1EC7ch ch\u1EE9ng t\u1EEB).");
              if (!/^[A-Z0-9._-]{1,30}$/.test(v)) throw new Denied(400, "BAD_CODE", "M\xE3 th\u01B0\u01A1ng hi\u1EC7u ch\u1EC9 g\u1ED3m ch\u1EEF kh\xF4ng d\u1EA5u, s\u1ED1, d\u1EA5u ch\u1EA5m, g\u1EA1ch.");
              if (db.prepare("SELECT 1 FROM brands WHERE code = ? AND id != ?").get(v, old.id)) throw new Denied(409, "DUPLICATE_CODE", `M\xE3 ${v} \u0111\xE3 c\xF3.`);
              ch.code = v;
            }
          }
          if ("kind" in b && b.kind !== old.kind && ["noi_bo", "oem"].includes(b.kind)) {
            if (tx) throw new Denied(409, "BRAND_HAS_TRANSACTIONS", "Th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 ph\xE1t sinh k\u1EBF ho\u1EA1ch / l\u1EC7nh: kh\xF4ng \u0111\u1ED5i ph\xE2n lo\u1EA1i n\u1ED9i b\u1ED9 / OEM.");
            ch.kind = b.kind;
          }
          if ("owner_customer_id" in b && (Number(b.owner_customer_id) || null) !== (old.owner_customer_id || null)) {
            if (tx) throw new Denied(409, "BRAND_HAS_TRANSACTIONS", "Th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 ph\xE1t sinh k\u1EBF ho\u1EA1ch / l\u1EC7nh: kh\xF4ng \u0111\u1ED5i ch\u1EE7 s\u1EDF h\u1EEFu.");
            const c = b.owner_customer_id ? customer(b.owner_customer_id) : null;
            dupCheck(ch.name || old.name, c ? c.id : null, old.id);
            Object.assign(ch, { owner_customer_id: c ? c.id : null, owner_type: c ? "doi_tac" : "cong_ty", owner_name: c ? c.name : String(b.owner_name || "").trim() || "C\xF4ng ty" });
          } else if ("owner_name" in b && !old.owner_customer_id) {
            const v = String(b.owner_name || "").trim() || "C\xF4ng ty";
            if (v !== old.owner_name) ch.owner_name = v;
          }
          if ("manager_id" in b && (Number(b.manager_id) || null) !== old.manager_id) ch.manager_id = Number(b.manager_id) || null;
          if ("note" in b) {
            const v = String(b.note || "").trim() || null;
            if (v !== old.note) ch.note = v;
          }
          if ("logo" in b) {
            const v = cleanLogo(b.logo);
            if (v !== old.logo) ch.logo = v;
          }
          if ("valid_from" in b || "valid_to" in b) {
            if (!P.legal(ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 ng\u01B0\u1EDDi qu\u1EA3n l\xFD h\u1ED3 s\u01A1 ph\xE1p l\xFD \u0111\u01B0\u1EE3c s\u1EEDa ng\xE0y hi\u1EC7u l\u1EF1c, th\u1EDDi h\u1EA1n.");
            if ("valid_from" in b) {
              const v = cleanDate(b.valid_from, "Ng\xE0y hi\u1EC7u l\u1EF1c");
              if (v !== old.valid_from) ch.valid_from = v;
            }
            if ("valid_to" in b) {
              const v = cleanDate(b.valid_to, "Th\u1EDDi h\u1EA1n");
              if (v !== old.valid_to) ch.valid_to = v;
            }
          }
          if (!Object.keys(ch).length) return { ok: true, unchanged: true };
          if ((ch.name || ch.code || ch.kind || ch.owner_customer_id !== void 0) && old.approval_status === "da_duyet" && !reason) throw new Denied(400, "REASON_REQUIRED", "Th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t: nh\u1EADp l\xFD do thay \u0111\u1ED5i.");
          db.prepare(`UPDATE brands SET ${Object.keys(ch).map((k) => k + " = ?").join(", ")}, updated_at = ? WHERE id = ?`).run(...Object.values(ch), nowIso(), old.id);
          for (const [k, v] of Object.entries(ch)) history(old, k, k === "logo" ? old.logo ? "(logo c\u0169)" : null : old[k], k === "logo" ? v ? "(logo m\u1EDBi)" : null : v, reason, ctx.user);
          audit(db, { user: ctx.user, action: "sua_thuong_hieu", objectType: "brands", objectCode: old.uid, changes: Object.fromEntries(Object.keys(ch).filter((k) => k !== "logo").map((k) => [k, [old[k], ch[k]]])), reason, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/brands/:id/approve", need("view"), idempotent((req) => {
          const ctx = req.ctx, b = must(req.params.id), body = req.body || {};
          if (!P.approve(ctx)) throw new Denied(403, "FORBIDDEN", "B\u1EA1n kh\xF4ng c\xF3 quy\u1EC1n ph\xEA duy\u1EC7t th\u01B0\u01A1ng hi\u1EC7u.");
          if (b.approval_status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "Th\u01B0\u01A1ng hi\u1EC7u kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
          if (b.created_by === ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVAL", "Ng\u01B0\u1EDDi ph\xEA duy\u1EC7t ph\u1EA3i kh\xE1c ng\u01B0\u1EDDi t\u1EA1o / \u0111\u1EC1 ngh\u1ECB th\u01B0\u01A1ng hi\u1EC7u.");
          const ok = body.decision !== "tu_choi", reason = String(body.reason || "").trim();
          if (!ok && !reason) throw new Denied(400, "REASON_REQUIRED", "T\u1EEB ch\u1ED1i ph\u1EA3i c\xF3 l\xFD do.");
          db.prepare("UPDATE brands SET approval_status = ?, approved_by = ?, approved_at = ?, reject_reason = ?, updated_at = ? WHERE id = ?").run(ok ? "da_duyet" : "tu_choi", ctx.user.id, nowIso(), ok ? null : reason, nowIso(), b.id);
          history(b, "phe_duyet", B.APPROVAL[b.approval_status], ok ? B.APPROVAL.da_duyet : B.APPROVAL.tu_choi, reason, ctx.user);
          audit(db, { user: ctx.user, action: ok ? "duyet_thuong_hieu" : "tu_choi_thuong_hieu", objectType: "brands", objectCode: b.uid, reason, ip: req.ip });
          return { ok: true, approval_status: ok ? "da_duyet" : "tu_choi" };
        }));
        app.post("/api/brands/:id/active", need("view"), idempotent((req) => {
          const ctx = req.ctx, b = must(req.params.id), act = (req.body || {}).active ? 1 : 0, reason = String((req.body || {}).reason || "").trim();
          if (!P.deactivate(ctx)) throw new Denied(403, "FORBIDDEN", "B\u1EA1n kh\xF4ng c\xF3 quy\u1EC1n ng\u1EEBng / d\xF9ng l\u1EA1i th\u01B0\u01A1ng hi\u1EC7u.");
          if (act === b.active) return { ok: true, unchanged: true };
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Nh\u1EADp l\xFD do.");
          if (!act) {
            const skus = db.prepare("SELECT code FROM skus WHERE brand_id = ? AND active = 1").all(b.id).map((x) => x.code);
            if (skus.length) throw new Denied(409, "BRAND_IN_USE", `Kh\xF4ng ng\u1EEBng d\xF9ng \u0111\u01B0\u1EE3c: ${skus.length} s\u1EA3n ph\u1EA9m \u0111ang g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u n\xE0y (${skus.slice(0, 3).join(", ")}). Ng\u1EEBng s\u1EA3n ph\u1EA9m ho\u1EB7c chuy\u1EC3n th\u01B0\u01A1ng hi\u1EC7u (khi ch\u01B0a c\xF3 giao d\u1ECBch) tr\u01B0\u1EDBc.`);
          }
          db.prepare("UPDATE brands SET active = ?, updated_at = ? WHERE id = ?").run(act, nowIso(), b.id);
          history(b, "trang_thai", b.active ? "\u0110ang d\xF9ng" : "Ng\u1EEBng d\xF9ng", act ? "\u0110ang d\xF9ng" : "Ng\u1EEBng d\xF9ng", reason, ctx.user);
          audit(db, { user: ctx.user, action: act ? "dung_lai_thuong_hieu" : "ngung_thuong_hieu", objectType: "brands", objectCode: b.uid, reason, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/brands/:id/partners", need("view"), idempotent((req) => {
          const ctx = req.ctx, b = must(req.params.id), x = req.body || {};
          if (!P.edit(ctx) && !P.legal(ctx) && !(P.propose(ctx) && b.approval_status === "cho_duyet" && b.created_by === ctx.user.id)) throw new Denied(403, "FORBIDDEN", "B\u1EA1n kh\xF4ng c\xF3 quy\u1EC1n c\u1EA5p quy\u1EC1n s\u1EED d\u1EE5ng th\u01B0\u01A1ng hi\u1EC7u.");
          const c = customer(x.customer_id), rel = x.relation === "so_huu" ? "so_huu" : "duoc_phep";
          const vf = cleanDate(x.valid_from, "Ng\xE0y hi\u1EC7u l\u1EF1c"), vt = cleanDate(x.valid_to, "Th\u1EDDi h\u1EA1n");
          if (vf && vt && vt < vf) throw new Denied(400, "BAD_DATE", "Th\u1EDDi h\u1EA1n ph\u1EA3i sau ng\xE0y hi\u1EC7u l\u1EF1c.");
          if (rel === "so_huu" && b.owner_customer_id && b.owner_customer_id !== c.id) throw new Denied(409, "OWNER_EXISTS", 'Th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 c\xF3 ch\u1EE7 s\u1EDF h\u1EEFu kh\xE1c \u2014 kh\xE1ch n\xE0y ch\u1EC9 c\xF3 th\u1EC3 l\xE0 "\u0110\u01B0\u1EE3c ph\xE9p s\u1EED d\u1EE5ng".');
          const ex = db.prepare("SELECT * FROM brand_partners WHERE brand_id = ? AND customer_id = ?").get(b.id, c.id);
          if (ex) db.prepare("UPDATE brand_partners SET relation = ?, valid_from = ?, valid_to = ?, note = ?, active = 1 WHERE id = ?").run(rel, vf, vt, x.note || null, ex.id);
          else db.prepare("INSERT INTO brand_partners (brand_id, customer_id, relation, valid_from, valid_to, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(b.id, c.id, rel, vf, vt, x.note || null, ctx.user.id, nowIso());
          history(b, "quyen_su_dung", ex ? `${c.name}: ${B.RELATION[ex.relation]} \u0111\u1EBFn ${ex.valid_to || "kh\xF4ng th\u1EDDi h\u1EA1n"}` : null, `${c.name}: ${B.RELATION[rel]} \u0111\u1EBFn ${vt || "kh\xF4ng th\u1EDDi h\u1EA1n"}`, x.note, ctx.user);
          audit(db, { user: ctx.user, action: "quyen_thuong_hieu", objectType: "brands", objectCode: b.uid, changes: { khach: c.code, quan_he: rel, den: vt }, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/brands/partners/:pid/stop", need("view"), idempotent((req) => {
          const ctx = req.ctx, p = db.prepare("SELECT * FROM brand_partners WHERE id = ?").get(Number(req.params.pid));
          if (!p) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 li\xEAn k\u1EBFt n\xE0y.");
          if (!P.edit(ctx) && !P.legal(ctx)) throw new Denied(403, "FORBIDDEN", "B\u1EA1n kh\xF4ng c\xF3 quy\u1EC1n thu h\u1ED3i quy\u1EC1n s\u1EED d\u1EE5ng.");
          const reason = String((req.body || {}).reason || "").trim();
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Nh\u1EADp l\xFD do thu h\u1ED3i.");
          db.prepare("UPDATE brand_partners SET active = 0 WHERE id = ?").run(p.id);
          const c = db.prepare("SELECT name FROM customers WHERE id = ?").get(p.customer_id);
          history(must(p.brand_id), "quyen_su_dung", `${c.name}: ${B.RELATION[p.relation]}`, `${c.name}: thu h\u1ED3i`, reason, ctx.user);
          return { ok: true };
        }));
        app.post("/api/brands/:id/docs", need("view"), idempotent((req) => {
          const ctx = req.ctx, b = must(req.params.id), x = req.body || {};
          if (!P.legal(ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 ng\u01B0\u1EDDi qu\u1EA3n l\xFD h\u1ED3 s\u01A1 ph\xE1p l\xFD \u0111\u01B0\u1EE3c th\xEAm h\u1ED3 s\u01A1.");
          if (!B.DOC_KIND[x.kind]) throw new Denied(400, "BAD_KIND", "Ch\u1ECDn lo\u1EA1i h\u1ED3 s\u01A1.");
          const title = String(x.title || "").trim();
          if (!title) throw new Denied(400, "MISSING_FIELD", "Nh\u1EADp t\xEAn h\u1ED3 s\u01A1.");
          const url = String(x.url || "").trim() || null, data = x.data_url ? String(x.data_url) : null;
          if (url && !/^https?:\/\//.test(url)) throw new Denied(400, "BAD_URL", "\u0110\u01B0\u1EDDng d\u1EABn ph\u1EA3i b\u1EAFt \u0111\u1EA7u b\u1EB1ng http(s)://");
          if (data && (!/^data:(image\/(png|jpeg|webp)|application\/pdf);base64,/.test(data) || data.length > 28e5)) throw new Denied(400, "BAD_FILE", "T\u1EC7p ph\u1EA3i l\xE0 \u1EA3nh ho\u1EB7c PDF, t\u1ED1i \u0111a 2 MB.");
          db.prepare("INSERT INTO brand_docs (brand_id, kind, number, issued_date, expiry_date, title, url, data_url, created_by, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").run(b.id, x.kind, String(x.number || "").trim() || null, cleanDate(x.issued_date, "Ng\xE0y c\u1EA5p"), cleanDate(x.expiry_date, "Ng\xE0y h\u1EBFt h\u1EA1n"), title, url, data, ctx.user.id, ctx.user.full_name, nowIso());
          history(b, "ho_so", null, `${B.DOC_KIND[x.kind]}: ${title}${x.expiry_date ? " (h\u1EBFt h\u1EA1n " + x.expiry_date + ")" : ""}`, null, ctx.user);
          audit(db, { user: ctx.user, action: "ho_so_thuong_hieu", objectType: "brands", objectCode: b.uid, changes: { loai: x.kind, ten: title }, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/brands/docs/:did", need("view"), idempotent((req) => {
          const ctx = req.ctx, d = db.prepare("SELECT * FROM brand_docs WHERE id = ?").get(Number(req.params.did));
          if (!d) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 h\u1ED3 s\u01A1 n\xE0y.");
          if (!P.legal(ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 ng\u01B0\u1EDDi qu\u1EA3n l\xFD h\u1ED3 s\u01A1 ph\xE1p l\xFD \u0111\u01B0\u1EE3c s\u1EEDa h\u1ED3 s\u01A1.");
          const st = (req.body || {}).status;
          if (!["hien_hanh", "can_cap_nhat", "an"].includes(st)) throw new Denied(400, "BAD_STATUS", "Tr\u1EA1ng th\xE1i kh\xF4ng h\u1EE3p l\u1EC7.");
          db.prepare("UPDATE brand_docs SET status = ? WHERE id = ?").run(st, d.id);
          history(must(d.brand_id), "ho_so", `${d.title}: ${d.status}`, `${d.title}: ${st}`, null, ctx.user);
          return { ok: true };
        }));
      };
    }
  });

  // src/routes/iqc.js
  var require_iqc2 = __commonJS({
    "src/routes/iqc.js"(exports, module) {
      "use strict";
      var { can } = require_permissions();
      var { audit } = require_audit();
      var { Denied } = require_approval();
      var { lotsState, nextCode } = require_stock_core();
      var Q = require_iqc();
      module.exports = function iqcRoutes(app, db, { need, idempotent }) {
        const r3 = Q.r3, nowIso = () => (/* @__PURE__ */ new Date()).toISOString(), today = Q.today;
        const yymm = () => today().slice(2, 7).replace("-", "");
        const isQc = (c) => c.role === "qc";
        const P = (c) => ({ inspect: isQc(c), approve: can(c, "approve"), stock: can(c, "stock"), standard: isQc(c) || can(c, "manage_catalog") || can(c, "approve"), param: can(c, "create") || can(c, "approve") });
        const names = () => Object.fromEntries(db.prepare("SELECT id, full_name FROM users").all().map((u) => [u.id, u.full_name]));
        const whScope = (c) => c.warehouseId ? [c.warehouseId] : db.prepare(`SELECT id FROM warehouses WHERE active = 1 ${c.workshopId ? "AND workshop_id = " + Number(c.workshopId) : ""}`).all().map((w) => w.id);
        const std = (id) => id ? db.prepare("SELECT * FROM iqc_standards WHERE id = ?").get(id) : null;
        const parseStd = (s) => s ? { ...s, criteria: JSON.parse(s.criteria_json || "[]") } : null;
        function lotRows(c, where = "1=1", params = []) {
          const wh = whScope(c);
          if (!wh.length) return [];
          const lots = lotsState(db, `${where} AND warehouse_id IN (${wh.join(",")})`, params);
          const mats = Object.fromEntries(db.prepare("SELECT id, code, name, unit, group_name FROM materials").all().map((m) => [m.id, m]));
          const ws = Object.fromEntries(db.prepare("SELECT id, code FROM warehouses").all().map((w) => [w.id, w.code]));
          const ps = Object.fromEntries(db.prepare("SELECT id, code, name FROM customers").all().map((p) => [p.id, p]));
          const nm = names();
          const pend = Object.fromEntries(db.prepare(`SELECT lot_id, code FROM iqc_inspections WHERE status = 'cho_duyet'`).all().map((r) => [r.lot_id, r.code]));
          const mv = Object.fromEntries(db.prepare(`SELECT id, code FROM stock_moves WHERE id IN (${lots.map((l) => l.move_id).join(",") || -1})`).all().map((r) => [r.id, r.code]));
          return lots.map((l) => {
            const m = mats[l.material_id] || {}, s = l.standard_id ? std(l.standard_id) : Q.standardFor(db, l.material_id);
            const state = pend[l.id] ? "cho_duyet" : l.q_cho_kiem > 0 ? "cho_kiem" : l.q_cho_kiem_lai > 0 ? "cho_kiem_lai" : l.q_cach_ly > 0 ? "cach_ly" : l.q_cho_tra > 0 ? "cho_tra" : l.expired ? "het_hieu_luc" : l.usable > 0 ? "dat" : "da_dung_het";
            return {
              ...l,
              material_code: m.code,
              material_name: m.name,
              unit: m.unit,
              group_name: m.group_name,
              warehouse_code: ws[l.warehouse_id],
              move_code: mv[l.move_id],
              supplier: l.supplier_id && ps[l.supplier_id] ? `${ps[l.supplier_id].code} \xB7 ${ps[l.supplier_id].name}` : null,
              owner: l.owner_customer_id && ps[l.owner_customer_id] ? `${ps[l.owner_customer_id].code} \xB7 ${ps[l.owner_customer_id].name}` : null,
              source_label: Q.SOURCE_LABEL[l.source] || l.source,
              giver_name: nm[l.giver_id],
              receiver_name: nm[l.receiver_id],
              pending_code: pend[l.id] || null,
              standard_label: s ? `${s.code} v${s.version} \xB7 ${s.name}` : null,
              state
            };
          });
        }
        const lotOrFail = (c, id) => {
          const l = lotRows(c, "id = ?", [Number(id)])[0];
          if (!l) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y l\xF4 v\u1EADt t\u01B0 trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          return l;
        };
        const inspView = (i, nm) => ({
          ...i,
          results: JSON.parse(i.results_json || "[]"),
          inspector_name: nm[i.inspector_id],
          approved_by_name: nm[i.approved_by],
          attachments: db.prepare("SELECT id, kind, title, url, size, created_at FROM doc_attachments WHERE ref_type = ? AND ref_id = ? ORDER BY id").all("iqc_inspection", i.id)
        });
        app.get("/api/iqc/meta", need("view"), (req, res) => {
          res.json({
            states: Q.STATES,
            perms: P(req.ctx),
            params: Q.PARAMS,
            groups: db.prepare(`SELECT DISTINCT group_name g FROM materials WHERE group_name IS NOT NULL AND active = 1 ORDER BY 1`).all().map((r) => r.g),
            materials: db.prepare(`SELECT id, code, name, unit, group_name, category, iqc_required FROM materials WHERE active = 1 ORDER BY code`).all(),
            skus: db.prepare("SELECT id, code, name, product_group FROM skus WHERE active = 1 ORDER BY code").all()
          });
        });
        app.get("/api/iqc/lots", need("view"), (req, res) => {
          let rows = lotRows(req.ctx);
          if (req.query.state) rows = rows.filter((r) => req.query.state === "can_xu_ly" ? !["dat", "da_dung_het"].includes(r.state) : r.state === req.query.state);
          if (req.query.material_id) rows = rows.filter((r) => r.material_id === Number(req.query.material_id));
          rows.sort((a, b) => b.id - a.id);
          const sum = (k) => r3(rows.reduce((a, r) => a + (r[k] || 0), 0));
          res.json({ rows, counts: Object.fromEntries(["cho_kiem", "cho_duyet", "cach_ly", "cho_kiem_lai", "cho_tra", "het_hieu_luc", "dat"].map((s) => [s, lotRows(req.ctx).filter((r) => r.state === s).length])), held: sum("held"), perms: P(req.ctx) });
        });
        app.get("/api/iqc/lots/:id", need("view"), (req, res) => {
          let l;
          try {
            l = lotOrFail(req.ctx, req.params.id);
          } catch (e) {
            return res.status(e.status).json({ error: e.message, code: e.code });
          }
          const nm = names();
          const s = parseStd(l.standard_id ? std(l.standard_id) : Q.standardFor(db, l.material_id));
          const issues = db.prepare(`SELECT i.qty, s.id AS move_id, s.code, s.status, s.created_at, s.receiver_id, s.order_id, o.code AS order_code, q.code AS request_code FROM lot_issues i JOIN stock_moves s ON s.id = i.move_id
      LEFT JOIN production_orders o ON o.id = s.order_id LEFT JOIN material_request_lines rl ON rl.move_id = s.id LEFT JOIN material_requests q ON q.id = rl.request_id WHERE i.lot_id = ? ORDER BY i.id`).all(l.id).map((x) => ({ ...x, receiver_name: nm[x.receiver_id] }));
          res.json({
            lot: l,
            standard: s,
            events: db.prepare("SELECT * FROM lot_events WHERE lot_id = ? ORDER BY id").all(l.id).map((e) => ({ ...e, user_name: nm[e.user_id], from_label: Q.STATES[e.from_state], to_label: Q.STATES[e.to_state] })),
            inspections: db.prepare("SELECT * FROM iqc_inspections WHERE lot_id = ? ORDER BY id DESC").all(l.id).map((i) => inspView(i, nm)),
            issues,
            perms: P(req.ctx),
            paper: db.prepare(`SELECT * FROM paper_docs WHERE ref_type = 'stock_move' AND ref_id = ?`).get(l.move_id) || null
          });
        });
        const ACTIONS = {
          kiem_lai: { from: ["cach_ly"], to: "cho_kiem_lai", who: (c) => isQc(c) || can(c, "stock"), label: "Chuy\u1EC3n ki\u1EC3m tra l\u1EA1i" },
          kiem_lai_dat: { from: ["dat"], to: "cho_kiem_lai", who: isQc, label: "Ki\u1EC3m tra l\u1EA1i ph\u1EA7n \u0111\u1EA1t (h\u1EBFt hi\u1EC7u l\u1EF1c / nghi ng\u1EDD)" },
          cho_tra: { from: ["cach_ly", "cho_kiem_lai"], to: "cho_tra", who: (c) => isQc(c) || can(c, "approve"), label: "\u0110\u1EC1 ngh\u1ECB tr\u1EA3 nh\xE0 cung c\u1EA5p" },
          tra_ncc: { from: ["cho_tra"], to: "da_tra", who: (c) => can(c, "stock"), label: "\u0110\xE3 tr\u1EA3 nh\xE0 cung c\u1EA5p" },
          loai_bo: { from: ["cach_ly", "cho_tra", "cho_kiem_lai"], to: "loai_bo", who: (c) => can(c, "approve"), label: "Lo\u1EA1i b\u1ECF (ti\xEAu h\u1EE7y)" }
        };
        app.post("/api/iqc/lots/:id/action", need("view"), idempotent((req) => {
          const b = req.body || {}, c = req.ctx, l = lotOrFail(c, req.params.id), A = ACTIONS[b.action];
          if (!A) throw new Denied(400, "BAD_ACTION", "Thao t\xE1c kh\xF4ng h\u1EE3p l\u1EC7.");
          if (!A.who(c)) throw new Denied(403, "FORBIDDEN", `Vai tr\xF2 hi\u1EC7n t\u1EA1i kh\xF4ng \u0111\u01B0\u1EE3c "${A.label}".`);
          const from = b.from && A.from.includes(b.from) ? b.from : A.from.find((f) => (f === "dat" ? l.dat_rem : l["q_" + f]) > 0);
          if (!from) throw new Denied(409, "NOTHING", `L\xF4 ${l.lot_no} kh\xF4ng c\xF3 s\u1ED1 l\u01B0\u1EE3ng \u1EDF tr\u1EA1ng th\xE1i ph\xF9 h\u1EE3p \u0111\u1EC3 "${A.label}".`);
          const qty = Number(b.qty), reason = String(b.reason || "").trim();
          if (!(qty > 0)) throw new Denied(400, "BAD_QTY", "Nh\u1EADp s\u1ED1 l\u01B0\u1EE3ng l\u1EDBn h\u01A1n 0.");
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Ghi l\xFD do / s\u1ED1 bi\xEAn b\u1EA3n.");
          if (b.action === "tra_ncc" && !l.supplier_id && l.source === "mua_ngoai") throw new Denied(409, "NO_SUPPLIER", "L\xF4 kh\xF4ng ghi nh\xE0 cung c\u1EA5p.");
          if (b.action === "tra_ncc" && l.source === "khach_gia_cong") throw new Denied(409, "OEM_OWNER", "V\u1EADt t\u01B0 thu\u1ED9c kh\xE1ch h\xE0ng gia c\xF4ng: l\u1EADp bi\xEAn b\u1EA3n tr\u1EA3 l\u1EA1i kh\xE1ch h\xE0ng s\u1EDF h\u1EEFu, kh\xF4ng tr\u1EA3 nh\xE0 cung c\u1EA5p.");
          if (b.action === "cho_tra" && l.source === "chuyen_noi_bo") throw new Denied(409, "INTERNAL_SOURCE", "V\u1EADt t\u01B0 chuy\u1EC3n t\u1EEB kho kinh doanh n\u1ED9i b\u1ED9: chuy\u1EC3n ki\u1EC3m tra l\u1EA1i ho\u1EB7c lo\u1EA1i b\u1ECF, kh\xF4ng tr\u1EA3 nh\xE0 cung c\u1EA5p.");
          if (b.action === "loai_bo" && c.user.id === l.receiver_id) throw new Denied(403, "SOD", "Ng\u01B0\u1EDDi nh\u1EADn h\xE0ng kh\xF4ng t\u1EF1 duy\u1EC7t lo\u1EA1i b\u1ECF.");
          const mv = Q.shift(db, l, from, A.to, qty, { kind: b.action, reason, refType: "material_lot", refCode: b.doc_ref || null, user: c.user });
          if (b.location) db.prepare("UPDATE material_lots SET location = ? WHERE id = ?").run(String(b.location).slice(0, 80), l.id);
          audit(db, { user: c.user, action: "xu_ly_lo_vat_tu", objectType: "material_lot", objectCode: l.code, changes: { thao_tac: b.action, tu: from, sang: A.to, so_luong: qty, phieu_xuat: mv && mv.code }, reason, ip: req.ip });
          return { ok: true, move_code: mv && mv.code };
        }));
        app.get("/api/iqc/inspections", need("view"), (req, res) => {
          const nm = names(), lots = Object.fromEntries(lotRows(req.ctx).map((l) => [l.id, l]));
          const rows = db.prepare(`SELECT * FROM iqc_inspections ${req.query.status ? "WHERE status = ?" : ""} ORDER BY id DESC LIMIT 300`).all(...req.query.status ? [req.query.status] : []).filter((i) => lots[i.lot_id]).map((i) => ({ ...inspView(i, nm), lot: lots[i.lot_id], can_decide: i.status === "cho_duyet" && can(req.ctx, "approve") && i.inspector_id !== req.ctx.user.id }));
          res.json(rows);
        });
        app.get("/api/iqc/inspections/:id", need("view"), (req, res) => {
          const i = db.prepare("SELECT * FROM iqc_inspections WHERE id = ?").get(Number(req.params.id));
          const l = i && lotRows(req.ctx, "id = ?", [i.lot_id])[0];
          if (!l) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y phi\u1EBFu." });
          res.json({ ...inspView(i, names()), lot: l, standard: parseStd(std(i.standard_id)), paper: db.prepare(`SELECT * FROM paper_docs WHERE ref_type = 'iqc_inspection' AND ref_id = ?`).get(i.id) || null });
        });
        app.get("/api/attachments/:id", need("view"), (req, res) => {
          const a = db.prepare("SELECT * FROM doc_attachments WHERE id = ?").get(Number(req.params.id));
          if (!a) return res.status(404).json({ error: "Kh\xF4ng c\xF3 t\u1EC7p." });
          res.json(a);
        });
        app.post("/api/iqc/inspections", need("view"), idempotent((req) => {
          const b = req.body || {}, c = req.ctx;
          if (!isQc(c)) throw new Denied(403, "QC_ONLY", "Ch\u1EC9 ng\u01B0\u1EDDi ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng (vai tr\xF2 QC) l\u1EADp phi\u1EBFu ki\u1EC3m tra v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o.");
          const l = lotOrFail(c, b.lot_id), kind = b.kind === "kiem_lai" ? "kiem_lai" : "lan_dau";
          if (l.receiver_id === c.user.id) throw new Denied(403, "SOD_RECEIVER_INSPECT", "Ng\u01B0\u1EDDi k\xFD nh\u1EADn h\xE0ng kh\xF4ng t\u1EF1 ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng l\xF4 \u0111\xF3.");
          if (l.pending_code) throw new Denied(409, "PENDING_INSPECTION", `L\xF4 \u0111ang c\xF3 phi\u1EBFu ${l.pending_code} ch\u1EDD ph\xEA duy\u1EC7t.`);
          const base = kind === "lan_dau" ? l.q_cho_kiem : l.q_cho_kiem_lai;
          if (!(base > 0)) throw new Denied(409, "NOTHING_TO_INSPECT", kind === "lan_dau" ? `L\xF4 ${l.lot_no} kh\xF4ng c\xF2n s\u1ED1 l\u01B0\u1EE3ng ch\u1EDD ki\u1EC3m tra.` : `L\xF4 ${l.lot_no} kh\xF4ng c\xF3 s\u1ED1 l\u01B0\u1EE3ng ch\u1EDD ki\u1EC3m tra l\u1EA1i.`);
          const s = parseStd(Q.standardFor(db, l.material_id));
          if (!s) throw new Denied(409, "NO_STANDARD", `Ch\u01B0a c\xF3 ti\xEAu chu\u1EA9n ki\u1EC3m tra \u0111\xE3 duy\u1EC7t cho ${l.material_code} (nh\xF3m ${l.group_name || "\u2014"}). L\u1EADp \u1EDF 05 \u2192 Ti\xEAu chu\u1EA9n ki\u1EC3m tra v\u1EADt t\u01B0.`);
          const sample = Number(b.sample_qty || 0), destroyed = Number(b.destroyed_qty || 0);
          if (!(sample >= 0) || sample > base) throw new Denied(400, "BAD_SAMPLE", `S\u1ED1 m\u1EABu ki\u1EC3m t\u1EEB 0 \u0111\u1EBFn ${base}.`);
          if (s.sample_size && sample < s.sample_size) throw new Denied(400, "SAMPLE_TOO_SMALL", `Ti\xEAu chu\u1EA9n ${s.code} y\xEAu c\u1EA7u ki\u1EC3m \xEDt nh\u1EA5t ${s.sample_size} m\u1EABu (${s.sample_rule || ""}).`);
          if (!(destroyed >= 0) || destroyed > sample) throw new Denied(400, "BAD_DESTROYED", "M\u1EABu th\u1EED ph\xE1 h\u1EE7y kh\xF4ng v\u01B0\u1EE3t s\u1ED1 m\u1EABu ki\u1EC3m.");
          const given = new Map((Array.isArray(b.results) ? b.results : []).map((r) => [r.code, r]));
          const missing = [], results = s.criteria.map((cr) => {
            const r = given.get(cr.code) || {};
            const val = r.value === "" || r.value == null ? null : Number(r.value);
            let ok = r.ok === true || r.ok === "dat" ? true : r.ok === false || r.ok === "khong_dat" ? false : null;
            if (val != null && !Number.isNaN(val) && (cr.min != null || cr.max != null)) ok = (cr.min == null || val >= cr.min) && (cr.max == null || val <= cr.max);
            if (ok == null && r.ok !== "ka") missing.push(cr.name);
            return { code: cr.code, name: cr.name, unit: cr.unit || "", min: cr.min ?? null, max: cr.max ?? null, value: Number.isNaN(val) ? null : val, ok: r.ok === "ka" ? "ka" : ok, note: String(r.note || "").slice(0, 200) };
          });
          if (missing.length) throw new Denied(400, "RESULTS_REQUIRED", `Ch\u01B0a nh\u1EADp k\u1EBFt qu\u1EA3: ${missing.join(", ")}.`);
          const q = { dat: Number(b.q_dat || 0), cach_ly: Number(b.q_cach_ly || 0), cho_tra: Number(b.q_cho_tra || 0), loai_bo: Number(b.q_loai_bo || 0) };
          if (Object.values(q).some((x) => !(x >= 0))) throw new Denied(400, "BAD_QTY", "S\u1ED1 l\u01B0\u1EE3ng k\u1EBFt lu\u1EADn kh\xF4ng \u0111\u01B0\u1EE3c \xE2m.");
          if (l.source === "chuyen_noi_bo" && q.cho_tra > 0) throw new Denied(409, "INTERNAL_SOURCE", "V\u1EADt t\u01B0 chuy\u1EC3n n\u1ED9i b\u1ED9 kh\xF4ng tr\u1EA3 nh\xE0 cung c\u1EA5p: ch\u1ECDn c\xE1ch ly ho\u1EB7c lo\u1EA1i b\u1ECF.");
          const total = r3(q.dat + q.cach_ly + q.cho_tra + q.loai_bo + destroyed);
          if (total !== r3(base)) throw new Denied(400, "QTY_MISMATCH", `\u0110\u1EA1t + c\xE1ch ly + ch\u1EDD tr\u1EA3 + lo\u1EA1i b\u1ECF + m\u1EABu ph\xE1 h\u1EE7y = ${total}, ph\u1EA3i b\u1EB1ng s\u1ED1 \u0111ang ki\u1EC3m ${base} ${l.unit}.`);
          const anyFail = results.some((r) => r.ok === false), note = String(b.note || "").trim();
          if (anyFail && r3(q.dat) === r3(base - destroyed) && !note) throw new Denied(400, "NOTE_REQUIRED", "C\xF3 ti\xEAu ch\xED kh\xF4ng \u0111\u1EA1t nh\u01B0ng k\u1EBFt lu\u1EADn \u0111\u1EA1t to\xE0n b\u1ED9: ghi l\xFD do ch\u1EA5p nh\u1EADn.");
          if (!anyFail && q.dat < r3(base - destroyed) && !note) throw new Denied(400, "NOTE_REQUIRED", "M\u1ECDi ti\xEAu ch\xED \u0111\u1EA1t nh\u01B0ng c\xF3 ph\u1EA7n kh\xF4ng \u0111\u1EA1t: ghi l\xFD do.");
          const conclusion = q.dat === r3(base - destroyed) ? "dat" : q.dat === 0 ? "khong_dat" : "mot_phan";
          const paperNo = String(b.paper_no || "").trim() || null;
          if (paperNo) Q.assertPaper(db, "BM-01", paperNo);
          const code = nextCode(db, "iqc_inspections", `IQ-${yymm()}-`), at = nowIso();
          const id = db.prepare(`INSERT INTO iqc_inspections (code, lot_id, kind, standard_id, standard_label, base_qty, sample_qty, destroyed_qty, results_json, q_dat, q_cach_ly, q_cho_tra, q_loai_bo, conclusion, note, location, inspector_id, inspected_at, paper_no, paper_date, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
            code,
            l.id,
            kind,
            s.id,
            `${s.code} v${s.version} \xB7 ${s.name}`,
            base,
            sample,
            destroyed,
            JSON.stringify(results),
            q.dat,
            q.cach_ly,
            q.cho_tra,
            q.loai_bo,
            conclusion,
            note || null,
            b.location ? String(b.location).slice(0, 80) : null,
            c.user.id,
            b.inspected_at || at,
            paperNo,
            b.paper_date || null,
            at
          ).lastInsertRowid;
          Q.recordPaper(db, "BM-01", paperNo, b.paper_date, "iqc_inspection", id, code, c.user);
          Q.addAttachments(db, "iqc_inspection", id, b.attachments, c.user);
          audit(db, { user: c.user, action: "lap_bm01", objectType: "iqc_inspection", objectCode: code, changes: { lo: l.lot_no, dang_kiem: base, mau: sample, pha_huy: destroyed, dat: q.dat, cach_ly: q.cach_ly, cho_tra: q.cho_tra, loai_bo: q.loai_bo, ket_luan: conclusion, phieu_giay: paperNo }, ip: req.ip });
          return { ok: true, id, code, conclusion };
        }));
        app.post("/api/iqc/inspections/:id/decide", need("approve"), idempotent((req) => {
          const i = db.prepare("SELECT * FROM iqc_inspections WHERE id = ?").get(Number(req.params.id)), c = req.ctx, b = req.body || {};
          if (!i || !lotRows(c, "id = ?", [i.lot_id])[0]) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y phi\u1EBFu.");
          if (i.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "Phi\u1EBFu \u0111\xE3 \u0111\u01B0\u1EE3c x\u1EED l\xFD.");
          if (i.inspector_id === c.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi ki\u1EC3m tra kh\xF4ng t\u1EF1 ph\xEA duy\u1EC7t phi\u1EBFu c\u1EE7a m\xECnh.");
          const l = db.prepare("SELECT * FROM material_lots WHERE id = ?").get(i.lot_id);
          if (b.decision === "tra_lai") {
            const reason = String(b.reason || "").trim();
            if (!reason) throw new Denied(400, "REASON_REQUIRED", "Tr\u1EA3 l\u1EA1i ph\u1EA3i ghi l\xFD do \u0111\u1EC3 QC ki\u1EC3m tra l\u1EA1i.");
            db.prepare(`UPDATE iqc_inspections SET status = 'tra_lai', approved_by = ?, approved_at = ?, return_reason = ? WHERE id = ?`).run(c.user.id, nowIso(), reason, i.id);
            audit(db, { user: c.user, action: "tra_lai_bm01", objectType: "iqc_inspection", objectCode: i.code, reason, ip: req.ip });
            return { ok: true, status: "tra_lai" };
          }
          const from = i.kind === "lan_dau" ? "cho_kiem" : "cho_kiem_lai";
          if (r3(l["q_" + from]) < r3(i.base_qty)) throw new Denied(409, "LOT_CHANGED", `S\u1ED1 l\u01B0\u1EE3ng ${Q.STATES[from].toLowerCase()} c\u1EE7a l\xF4 \u0111\xE3 thay \u0111\u1ED5i (${l["q_" + from]}), tr\u1EA3 l\u1EA1i phi\u1EBFu \u0111\u1EC3 l\u1EADp l\u1EA1i.`);
          const o = { kind: "ket_qua_bm01", refType: "iqc_inspection", refCode: i.code, user: c.user };
          for (const [to, qty] of [["mau_huy", i.destroyed_qty], ["dat", i.q_dat], ["cach_ly", i.q_cach_ly], ["cho_tra", i.q_cho_tra], ["loai_bo", i.q_loai_bo]])
            if (qty > 0) Q.shift(db, l, from, to, qty, { ...o, reason: to === "mau_huy" ? "M\u1EABu th\u1EED ph\xE1 h\u1EE7y theo " + i.code : to === "loai_bo" ? "Lo\u1EA1i b\u1ECF theo k\u1EBFt lu\u1EADn " + i.code : null });
          const s = std(i.standard_id);
          if (i.q_dat > 0) db.prepare("UPDATE material_lots SET qc_valid_until = ?, standard_id = ? WHERE id = ?").run(s && s.valid_days ? Q.addDays(today(), s.valid_days) : null, i.standard_id, l.id);
          if (i.location) db.prepare("UPDATE material_lots SET location = ? WHERE id = ?").run(i.location, l.id);
          db.prepare(`UPDATE iqc_inspections SET status = 'da_duyet', approved_by = ?, approved_at = ? WHERE id = ?`).run(c.user.id, nowIso(), i.id);
          audit(db, { user: c.user, action: "duyet_bm01", objectType: "iqc_inspection", objectCode: i.code, changes: { dat: i.q_dat, cach_ly: i.q_cach_ly, cho_tra: i.q_cho_tra, loai_bo: i.q_loai_bo, pha_huy: i.destroyed_qty }, ip: req.ip });
          return { ok: true, status: "da_duyet" };
        }));
        app.get("/api/iqc/standards", need("view"), (req, res) => {
          const nm = names(), mats = Object.fromEntries(db.prepare("SELECT id, code, name FROM materials").all().map((m) => [m.id, m]));
          res.json(db.prepare("SELECT * FROM iqc_standards ORDER BY code, version DESC").all().map((s) => ({
            ...parseStd(s),
            material: s.material_id ? `${mats[s.material_id].code} \xB7 ${mats[s.material_id].name}` : null,
            created_by_name: nm[s.created_by],
            approved_by_name: nm[s.approved_by],
            can_decide: s.status === "cho_duyet" && can(req.ctx, "approve") && s.created_by !== req.ctx.user.id
          })));
        });
        app.post("/api/iqc/standards", need("view"), idempotent((req) => {
          const b = req.body || {}, c = req.ctx;
          if (!P(c).standard) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 QC, qu\u1EA3n tr\u1ECB danh m\u1EE5c ho\u1EB7c ng\u01B0\u1EDDi duy\u1EC7t l\u1EADp ti\xEAu chu\u1EA9n.");
          const name = String(b.name || "").trim();
          if (!name) throw new Denied(400, "NAME_REQUIRED", "Nh\u1EADp t\xEAn ti\xEAu chu\u1EA9n.");
          const mid = Number(b.material_id) || null, grp = mid ? null : String(b.group_name || "").trim() || null;
          if (!mid && !grp) throw new Denied(400, "SCOPE_REQUIRED", "Ch\u1ECDn m\xE3 v\u1EADt t\u01B0 ho\u1EB7c nh\xF3m v\u1EADt t\u01B0 \xE1p d\u1EE5ng.");
          const crit = (Array.isArray(b.criteria) ? b.criteria : []).map((x, k) => ({
            code: String(x.code || "TC" + (k + 1)).slice(0, 20),
            name: String(x.name || "").trim(),
            method: String(x.method || "").trim(),
            unit: String(x.unit || "").trim(),
            min: x.min === "" || x.min == null ? null : Number(x.min),
            max: x.max === "" || x.max == null ? null : Number(x.max)
          })).filter((x) => x.name);
          if (!crit.length) throw new Denied(400, "CRITERIA_REQUIRED", "Th\xEAm \xEDt nh\u1EA5t m\u1ED9t ti\xEAu ch\xED ki\u1EC3m tra.");
          if (crit.some((x) => x.min != null && Number.isNaN(x.min) || x.max != null && Number.isNaN(x.max))) throw new Denied(400, "BAD_LIMIT", "Gi\u1EDBi h\u1EA1n ph\u1EA3i l\xE0 s\u1ED1.");
          const code = String(b.code || "").trim() || nextCode(db, "iqc_standards", "TCVT-");
          const prev = db.prepare("SELECT MAX(version) v FROM iqc_standards WHERE code = ?").get(code).v || 0;
          const id = db.prepare(`INSERT INTO iqc_standards (code, name, material_id, group_name, version, criteria_json, sample_rule, sample_size, destructive_size, valid_days, note, created_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, name, mid, grp, prev + 1, JSON.stringify(crit), b.sample_rule || null, Number(b.sample_size) || null, Number(b.destructive_size) || null, Number(b.valid_days) || null, b.note || null, c.user.id, nowIso()).lastInsertRowid;
          audit(db, { user: c.user, action: "lap_tieu_chuan_vt", objectType: "iqc_standard", objectCode: `${code} v${prev + 1}`, changes: { tieu_chi: crit.length }, ip: req.ip });
          return { ok: true, id, code, version: prev + 1 };
        }));
        app.post("/api/iqc/standards/:id/decide", need("approve"), idempotent((req) => {
          const s = std(Number(req.params.id)), c = req.ctx, b = req.body || {};
          if (!s || s.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "Ti\xEAu chu\u1EA9n kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
          if (s.created_by === c.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi l\u1EADp kh\xF4ng t\u1EF1 duy\u1EC7t ti\xEAu chu\u1EA9n.");
          if (b.decision === "tu_choi") {
            if (!String(b.reason || "").trim()) throw new Denied(400, "REASON_REQUIRED", "Ghi l\xFD do kh\xF4ng duy\u1EC7t.");
            db.prepare(`UPDATE iqc_standards SET status = 'tu_choi', approved_by = ?, approved_at = ?, note = COALESCE(note, '') || ' | Kh\xF4ng duy\u1EC7t: ' || ? WHERE id = ?`).run(c.user.id, nowIso(), b.reason, s.id);
            return { ok: true };
          }
          db.prepare(`UPDATE iqc_standards SET status = 'ngung' WHERE code = ? AND status = 'da_duyet'`).run(s.code);
          db.prepare(`UPDATE iqc_standards SET status = 'da_duyet', approved_by = ?, approved_at = ? WHERE id = ?`).run(c.user.id, nowIso(), s.id);
          audit(db, { user: c.user, action: "duyet_tieu_chuan_vt", objectType: "iqc_standard", objectCode: `${s.code} v${s.version}`, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/control-params", need("view"), (req, res) => {
          const nm = names();
          res.json({ defs: Q.PARAMS, rows: db.prepare("SELECT * FROM control_params ORDER BY param_key, id DESC").all().map((r) => ({
            ...r,
            label: (Q.PARAMS[r.param_key] || {}).label,
            created_by_name: nm[r.created_by],
            approved_by_name: nm[r.approved_by],
            can_decide: r.status === "cho_duyet" && can(req.ctx, "approve") && r.created_by !== req.ctx.user.id
          })), perms: P(req.ctx) });
        });
        app.post("/api/control-params", need("view"), idempotent((req) => {
          const b = req.body || {}, c = req.ctx, d = Q.PARAMS[b.param_key];
          if (!P(c).param) throw new Denied(403, "FORBIDDEN", "Vai tr\xF2 hi\u1EC7n t\u1EA1i kh\xF4ng \u0111\u1EC1 xu\u1EA5t th\xF4ng s\u1ED1.");
          if (!d) throw new Denied(400, "BAD_KEY", "Ch\u1ECDn th\xF4ng s\u1ED1.");
          const scope = d.scopes.includes(b.scope_type) ? b.scope_type : "chung";
          if (scope !== "chung" && !String(b.scope_ref || "").trim()) throw new Denied(400, "SCOPE_REQUIRED", "Ch\u1ECDn nh\xF3m / m\xE3 \xE1p d\u1EE5ng.");
          const val = d.text ? null : Number(b.value);
          if (!d.text && !(val >= 0)) throw new Denied(400, "BAD_VALUE", "Gi\xE1 tr\u1ECB ph\u1EA3i l\xE0 s\u1ED1 kh\xF4ng \xE2m.");
          if (d.text && !String(b.value_text || b.value || "").trim()) throw new Denied(400, "BAD_VALUE", "Nh\u1EADp gi\xE1 tr\u1ECB.");
          const code = nextCode(db, "control_params", "TSKS-");
          db.prepare(`INSERT INTO control_params (code, param_key, scope_type, scope_ref, value, value_text, unit, note, valid_from, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, b.param_key, scope, scope === "chung" ? null : String(b.scope_ref), val, d.text ? String(b.value_text || b.value) : null, d.unit, b.note || null, b.valid_from || today(), c.user.id, nowIso());
          audit(db, { user: c.user, action: "de_xuat_thong_so", objectType: "control_param", objectCode: code, changes: { thong_so: b.param_key, gia_tri: d.text ? b.value_text : val, pham_vi: scope }, ip: req.ip });
          return { ok: true, code };
        }));
        app.post("/api/control-params/:id/decide", need("approve"), idempotent((req) => {
          const r = db.prepare("SELECT * FROM control_params WHERE id = ?").get(Number(req.params.id)), c = req.ctx, b = req.body || {};
          if (!r || r.status !== "cho_duyet") throw new Denied(409, "INVALID_STATE", "Th\xF4ng s\u1ED1 kh\xF4ng \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t.");
          if (r.created_by === c.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi \u0111\u1EC1 xu\u1EA5t kh\xF4ng t\u1EF1 duy\u1EC7t th\xF4ng s\u1ED1.");
          if (b.decision === "tu_choi") {
            if (!String(b.reason || "").trim()) throw new Denied(400, "REASON_REQUIRED", "Ghi l\xFD do kh\xF4ng duy\u1EC7t.");
            db.prepare(`UPDATE control_params SET status = 'tu_choi', approved_by = ?, approved_at = ?, note = COALESCE(note, '') || ' | Kh\xF4ng duy\u1EC7t: ' || ? WHERE id = ?`).run(c.user.id, nowIso(), b.reason, r.id);
            return { ok: true };
          }
          db.prepare(`UPDATE control_params SET status = 'ngung' WHERE param_key = ? AND scope_type = ? AND COALESCE(scope_ref, '') = COALESCE(?, '') AND status = 'da_duyet' AND COALESCE(valid_from, '') <= COALESCE(?, '')`).run(r.param_key, r.scope_type, r.scope_ref, r.valid_from);
          db.prepare(`UPDATE control_params SET status = 'da_duyet', approved_by = ?, approved_at = ? WHERE id = ?`).run(c.user.id, nowIso(), r.id);
          audit(db, { user: c.user, action: "duyet_thong_so", objectType: "control_param", objectCode: r.code, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/paper-docs", need("view"), (req, res) => {
          const nm = names();
          res.json(db.prepare(`SELECT * FROM paper_docs ${req.query.doc_type ? "WHERE doc_type = ?" : ""} ORDER BY id DESC LIMIT 300`).all(...req.query.doc_type ? [req.query.doc_type] : []).map((p) => ({ ...p, entered_by_name: nm[p.entered_by] })));
        });
        app.get("/api/paper-docs/check", need("view"), (req, res) => {
          const r = db.prepare("SELECT * FROM paper_docs WHERE doc_type = ? AND paper_no = ?").get(String(req.query.doc_type || ""), String(req.query.paper_no || "").trim());
          res.json({ exists: !!r, doc: r || null });
        });
        app.get("/api/dossier", need("view"), (req, res) => {
          const c = req.ctx, me = c.user.id, lots = lotRows(c), cnt = (f) => lots.filter(f).length;
          const one = (sql, ...p) => db.prepare(sql).get(...p).n;
          const D = {
            kho: { no: "01", name: "Qu\u1EA3n l\xFD kho", color: "xanh_la", items: [
              ["Phi\u1EBFu nh\u1EADp ch\u1EDD t\xF4i k\xFD nh\u1EADn (s\u1ED1 th\u1EF1c nh\u1EADn, m\xE3 l\xF4)", one(`SELECT COUNT(*) n FROM stock_moves WHERE move_type = 'nhap' AND status = 'cho_ky_nhan' AND receiver_id = ?`, me), "kho"],
              ["BM-01 \u2014 l\xF4 v\u1EADt t\u01B0 ch\u1EDD QC ki\u1EC3m tra (ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5p ph\xE1t)", cnt((l) => l.state === "cho_kiem"), "kho-lo"],
              ["BM-01 \u2014 phi\u1EBFu ki\u1EC3m tra ch\u1EDD ph\xEA duy\u1EC7t", cnt((l) => l.state === "cho_duyet"), "kho-lo"],
              ["V\u1EADt t\u01B0 c\xE1ch ly / ch\u1EDD ki\u1EC3m tra l\u1EA1i (\u0111\u1EC3 ri\xEAng, ghi v\u1ECB tr\xED)", cnt((l) => ["cach_ly", "cho_kiem_lai"].includes(l.state)), "kho-lo"],
              ["V\u1EADt t\u01B0 ch\u1EDD tr\u1EA3 nh\xE0 cung c\u1EA5p", cnt((l) => l.state === "cho_tra"), "kho-lo"],
              ["BM-01A \u2014 y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0 ch\u1EDD kho giao", one(`SELECT COUNT(*) n FROM material_requests WHERE status = 'cho_kho'`), "kho-giao-nhan"],
              ["BM-10 \u2014 th\xE0nh ph\u1EA9m ch\u1EDD kho nh\u1EADn", one(`SELECT COUNT(*) n FROM fg_receipts WHERE status IN ('cho_kho_xac_nhan','nhap_mot_phan')`), "nhap-tp"]
            ] },
            quan_ly_xuong: { no: "02", name: "Qu\u1EA3n l\xFD nh\xF3m s\u1EA3n xu\u1EA5t tr\u1EE5c, th\u1EBBo", color: "vang", items: [
              ["BM-01A \u2014 v\u1EADt t\u01B0 kho giao ch\u1EDD t\xF4i k\xFD nh\u1EADn", one(`SELECT COUNT(*) n FROM stock_moves WHERE move_type = 'xuat' AND status = 'cho_ky_nhan' AND receiver_id = ?`, me), "kho-giao-nhan"],
              ["Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0 \u0111ang ch\u1EDD kho (c\xF3 th\u1EC3 do v\u1EADt t\u01B0 ch\u1EDD QC)", one(`SELECT COUNT(*) n FROM material_requests WHERE status = 'cho_kho' AND created_by = ?`, me), "cap-vat-tu"],
              ["BM-03 \u2014 b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng ch\u1EDD nghi\u1EC7m thu", one(`SELECT COUNT(*) n FROM production_reports WHERE status = 'cho_nghiem_thu'`), "bao-cao-sl"],
              ["B\u1ED9 l\u1EBB \u0111\u1EA1t QC ch\u1EDD gh\xE9p h\u1ED9p", one(`SELECT COUNT(*) n FROM wip_lots WHERE status = 'ton' AND phase = 'cho_dong_hop'`), "ban-thanh-pham"]
            ] },
            qc: { no: "04", name: "Ng\u01B0\u1EDDi ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng", color: "do", items: [
              ["BM-01 \u2014 v\u1EADt t\u01B0 ch\u1EDD ki\u1EC3m tra \u0111\u1EA7u v\xE0o", cnt((l) => l.state === "cho_kiem"), "qc-dau-vao"],
              ["BM-01 \u2014 v\u1EADt t\u01B0 ch\u1EDD ki\u1EC3m tra l\u1EA1i", cnt((l) => l.state === "cho_kiem_lai"), "qc-dau-vao"],
              ["BM-01 \u2014 phi\u1EBFu b\u1ECB tr\u1EA3 l\u1EA1i c\u1EA7n l\u1EADp l\u1EA1i", one(`SELECT COUNT(*) n FROM iqc_inspections i WHERE status = 'tra_lai' AND inspector_id = ? AND NOT EXISTS (SELECT 1 FROM iqc_inspections j WHERE j.lot_id = i.lot_id AND j.id > i.id)`, me), "qc-dau-vao"],
              ["H\xE0ng c\xE1ch ly ch\u01B0a quy\u1EBFt \u0111\u1ECBnh", cnt((l) => l.state === "cach_ly"), "kho-lo"],
              ["L\xF4 \u0111\u1EA1t nh\u01B0ng h\u1EBFt hi\u1EC7u l\u1EF1c ki\u1EC3m tra", cnt((l) => l.state === "het_hieu_luc"), "qc-dau-vao"],
              ["BM-03 \u2014 b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng ch\u1EDD nghi\u1EC7m thu", one(`SELECT COUNT(*) n FROM production_reports WHERE status = 'cho_nghiem_thu'`), "bao-cao-sl"]
            ] },
            giam_doc: { no: "BG\u0110", name: "Ban gi\xE1m \u0111\u1ED1c \u2014 vi\u1EC7c ch\u1EDD duy\u1EC7t", color: "xam", items: [
              ["BM-01 \u2014 phi\u1EBFu ki\u1EC3m tra v\u1EADt t\u01B0 ch\u1EDD ph\xEA duy\u1EC7t", one(`SELECT COUNT(*) n FROM iqc_inspections WHERE status = 'cho_duyet'`), "qc-dau-vao"],
              ["Ti\xEAu chu\u1EA9n ki\u1EC3m tra v\u1EADt t\u01B0 ch\u1EDD duy\u1EC7t", one(`SELECT COUNT(*) n FROM iqc_standards WHERE status = 'cho_duyet'`), "qc-tieu-chuan"],
              ["Th\xF4ng s\u1ED1 ki\u1EC3m so\xE1t ch\u1EDD duy\u1EC7t", one(`SELECT COUNT(*) n FROM control_params WHERE status = 'cho_duyet'`), "qc-thong-so"]
            ] }
          };
          const key = c.role === "kho" ? "kho" : c.role === "qc" ? "qc" : c.role === "quan_ly_xuong" ? "quan_ly_xuong" : can(c, "approve") ? "giam_doc" : null;
          res.json(key ? { ...D[key], role: key, items: D[key].items.map(([label, count, route]) => ({ label, count, route })) } : null);
        });
      };
    }
  });

  // src/guides-content.js
  var require_guides_content = __commonJS({
    "src/guides-content.js"(exports, module) {
      "use strict";
      var ROLE_LABEL = {
        nhan_vien: "Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t",
        quan_ly_xuong: "Qu\u1EA3n l\xFD x\u01B0\u1EDFng / tr\u01B0\u1EDFng nh\xF3m",
        qc: "Nh\xE2n vi\xEAn QC",
        kho: "Th\u1EE7 kho",
        ke_toan: "K\u1EBF to\xE1n",
        giam_doc: "Gi\xE1m \u0111\u1ED1c",
        mua_hang: "Mua h\xE0ng",
        kinh_doanh: "Kinh doanh",
        quan_tri: "Qu\u1EA3n tr\u1ECB h\u1EC7 th\u1ED1ng",
        ky_thuat: "K\u1EF9 thu\u1EADt",
        truong_phong: "Tr\u01B0\u1EDFng b\u1ED9 ph\u1EADn",
        pho_giam_doc: "Ph\xF3 gi\xE1m \u0111\u1ED1c"
      };
      var ALL = Object.keys(ROLE_LABEL);
      var MGR = ["quan_ly_xuong", "giam_doc", "truong_phong"];
      var MODULE_VERSION = { "01": "V2.6", "02": "V2.12", "03": "V2.8", "04": "V2.12", "05": "V2.12", "06": "\u2014", "07": "V2.9", "08": "V2.12", "09": "V2.11", "10": "V2.8", "11": "V2.8", "12": "V2.4" };
      var MODULE_NAME = {
        "01": "01. T\u1ED5ng quan",
        "02": "02. K\u1EBF ho\u1EA1ch & S\u1EA3n xu\u1EA5t",
        "03": "03. Danh m\u1EE5c s\u1EA3n xu\u1EA5t",
        "04": "04. Kho & V\u1EADt t\u01B0 s\u1EA3n xu\u1EA5t",
        "05": "05. Ch\u1EA5t l\u01B0\u1EE3ng & Hao h\u1EE5t",
        "06": "06. K\u1EF9 thu\u1EADt & M\xE1y m\xF3c",
        "07": "07. Nh\xE2n s\u1EF1 & \u0110\xE0o t\u1EA1o",
        "08": "08. S\u1EA3n l\u01B0\u1EE3ng & Ti\u1EC1n c\xF4ng",
        "09": "09. \u0110\u1ED1i t\xE1c & Gia c\xF4ng",
        "10": "10. Gi\xE1 th\xE0nh & Gi\xE1 b\xE1n",
        "11": "11. K\u1EBF to\xE1n & B\xE1o c\xE1o",
        "12": "12. H\u1EC7 th\u1ED1ng & C\xE0i \u0111\u1EB7t"
      };
      var G = (code, route, module2, title, o) => ({ code, route, module: module2, title, gv: 1, change: "Ban h\xE0nh l\u1EA7n \u0111\u1EA7u theo V2.9", video_status: "chua_co", incomplete: null, ...o, fv: o.fv || MODULE_VERSION[module2] });
      var GUIDES = [
        // ---------------- 01. Tổng quan ----------------
        G("HD-01-01", "dieu-hanh", "01", "B\u1EA3ng \u0111i\u1EC1u h\xE0nh", {
          roles: ALL,
          purpose: "Xem nhanh t\xECnh h\xECnh s\u1EA3n xu\u1EA5t theo nh\xF3m v\xE0 c\xE1c vi\u1EC7c \u0111ang ch\u1EDD ch\xEDnh b\u1EA1n x\u1EED l\xFD.",
          steps: ["M\u1EDF 01. T\u1ED5ng quan \u2192 B\u1EA3ng \u0111i\u1EC1u h\xE0nh.", "Xem c\xE1c \xF4 s\u1ED1 li\u1EC7u: l\u1EC7nh \u0111ang ch\u1EA1y, qu\xE1 h\u1EA1n, ch\u1EDD QC, ch\u1EDD nh\u1EADp kho (\u0111\u1EBFm theo l\u1EC7nh, kh\xF4ng c\u1ED9ng s\u1ED1 l\u01B0\u1EE3ng kh\xE1c \u0111\u01A1n v\u1ECB).", 'Xem khung "Vi\u1EC7c c\u1EE7a t\xF4i": b\u1EA5m t\u1EEBng d\xF2ng \u0111\u1EC3 \u0111i t\u1EDBi \u0111\xFAng m\xE0n h\xECnh c\u1EA7n x\u1EED l\xFD.', 'B\u1EA5m "M\u1EDF C\u1EA3nh b\xE1o & nh\u1EAFc vi\u1EC7c" \u0111\u1EC3 xem chi ti\u1EBFt c\xE1c c\u1EA3nh b\xE1o.'],
          before: ['\u0110\u0103ng nh\u1EADp v\xE0 ch\u1ECDn \u0111\xFAng vai tr\xF2 \u0111ang l\xE0m (\xF4 "Vai tr\xF2 \u0111ang d\xF9ng" tr\xEAn c\xF9ng).'],
          after: ["X\u1EED l\xFD vi\u1EC7c t\u1ED3n \u0111\u1ECDng \u1EDF c\xE1c m\xE0n h\xECnh \u0111\u01B0\u1EE3c d\u1EABn t\u1EDBi."],
          checklist: ["\u0110\u1EA7u ca: m\u1EDF B\u1EA3ng \u0111i\u1EC1u h\xE0nh, xem vi\u1EC7c ch\u1EDD c\u1EE7a m\xECnh.", "Cu\u1ED1i ca: ki\u1EC3m tra kh\xF4ng c\xF2n vi\u1EC7c qu\xE1 h\u1EA1n c\u1EE7a m\xECnh."],
          conditions: ["M\u1ED7i vai tr\xF2 ch\u1EC9 th\u1EA5y s\u1ED1 li\u1EC7u trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p."],
          related: ["canh-bao", "phe-duyet", "lenh-sx", "tien-do"],
          ui_terms: ["B\u1EA3ng \u0111i\u1EC1u h\xE0nh", "M\u1EDF C\u1EA3nh b\xE1o & nh\u1EAFc vi\u1EC7c"]
        }),
        G("HD-01-02", "canh-bao", "01", "C\u1EA3nh b\xE1o & nh\u1EAFc vi\u1EC7c", {
          roles: ALL,
          purpose: "Theo d\xF5i v\xE0 x\u1EED l\xFD c\xE1c c\u1EA3nh b\xE1o nghi\u1EC7p v\u1EE5: ch\u1EADm ti\u1EBFn \u0111\u1ED9, thi\u1EBFu v\u1EADt t\u01B0, l\u1EC7ch \u0111\u1ECBnh m\u1EE9c, ti\u1EC1n c\xF4ng ch\u1EDD duy\u1EC7t, b\u1ED9 ch\u1EDD \u0111\xF3ng h\u1ED9p l\xE2u, th\u01B0\u01A1ng hi\u1EC7u (ch\u01B0a duy\u1EC7t, v\u0103n b\u1EB1ng / quy\u1EC1n s\u1EED d\u1EE5ng s\u1EAFp h\u1EBFt h\u1EA1n, SKU kh\xF4ng kh\u1EDBp th\u01B0\u01A1ng hi\u1EC7u, sai bao b\xEC tem, nguy c\u01A1 tr\xF9ng)\u2026",
          gv: 2,
          fv: "V2.11",
          change: "V2.11: nh\xF3m c\u1EA3nh b\xE1o Th\u01B0\u01A1ng hi\u1EC7u",
          steps: ["M\u1EDF 01. T\u1ED5ng quan \u2192 C\u1EA3nh b\xE1o & nh\u1EAFc vi\u1EC7c.", "L\u1ECDc theo nh\xF3m c\u1EA3nh b\xE1o ho\u1EB7c m\u1EE9c \u01B0u ti\xEAn.", "B\u1EA5m v\xE0o ch\u1EE9ng t\u1EEB g\u1ED1c ghi trong c\u1EA3nh b\xE1o \u0111\u1EC3 ki\u1EC3m tra.", "X\u1EED l\xFD t\u1EA1i m\xE0n h\xECnh nghi\u1EC7p v\u1EE5; c\u1EA3nh b\xE1o t\u1EF1 \u0111\xF3ng khi \u0111i\u1EC1u ki\u1EC7n kh\xF4ng c\xF2n."],
          before: [],
          after: ["Ghi ch\xFA k\u1EBFt qu\u1EA3 x\u1EED l\xFD n\u1EBFu c\u1EA3nh b\xE1o c\u1EA7n gi\u1EA3i tr\xECnh."],
          checklist: ["X\u1EED l\xFD c\u1EA3nh b\xE1o \u01B0u ti\xEAn cao trong ng\xE0y.", "Kh\xF4ng t\u1EF1 k\u1EBFt lu\u1EADn l\u1ED7i c\u1EE7a ng\u01B0\u1EDDi kh\xE1c khi ch\u01B0a x\xE1c minh."],
          conditions: ["C\u1EA3nh b\xE1o ch\u1EC9 n\xEAu vi\u1EC7c c\u1EA7n ki\u1EC3m tra \u2014 ph\u1EA7n m\u1EC1m kh\xF4ng t\u1EF1 quy tr\xE1ch nhi\u1EC7m, kh\xF4ng t\u1EF1 tr\u1EEB ti\u1EC1n c\xF4ng."],
          related: ["dieu-hanh"],
          ui_terms: ["C\u1EA3nh b\xE1o & nh\u1EAFc vi\u1EC7c"]
        }),
        G("HD-01-03", "phe-duyet", "01", "Ph\xEA duy\u1EC7t ch\u1EDD x\u1EED l\xFD", {
          roles: ["giam_doc", "truong_phong", "quan_ly_xuong", "pho_giam_doc"],
          purpose: "Duy\u1EC7t l\u1EC7nh s\u1EA3n xu\u1EA5t, k\u1EBF ho\u1EA1ch, ch\u1EE9ng t\u1EEB \u0111ang ch\u1EDD.",
          steps: ["M\u1EDF 01. T\u1ED5ng quan \u2192 Ph\xEA duy\u1EC7t ch\u1EDD x\u1EED l\xFD.", 'B\u1EA5m "Xem / x\u1EED l\xFD" \u0111\u1EC3 m\u1EDF ch\u1EE9ng t\u1EEB.', 'B\u1EA5m "Duy\u1EC7t" ho\u1EB7c "T\u1EEB ch\u1ED1i" (t\u1EEB ch\u1ED1i ph\u1EA3i ghi l\xFD do).'],
          before: ["Ki\u1EC3m tra s\u1ED1 l\u01B0\u1EE3ng, \u0111\u1ECBnh m\u1EE9c, h\u1EA1n ho\xE0n th\xE0nh tr\u01B0\u1EDBc khi duy\u1EC7t."],
          after: ["Ng\u01B0\u1EDDi l\u1EADp nh\u1EADn k\u1EBFt qu\u1EA3; ch\u1EE9ng t\u1EEB chuy\u1EC3n b\u01B0\u1EDBc ti\u1EBFp theo."],
          checklist: ["Kh\xF4ng duy\u1EC7t ch\u1EE9ng t\u1EEB do ch\xEDnh m\xECnh l\u1EADp (ph\u1EA7n m\u1EC1m ch\u1EB7n)."],
          conditions: ["Ng\u01B0\u1EDDi l\u1EADp ph\u1EA3i kh\xE1c ng\u01B0\u1EDDi duy\u1EC7t, k\u1EC3 c\u1EA3 khi ki\xEAm nhi\u1EC7m."],
          related: ["ke-hoach", "lenh-sx"],
          ui_terms: ["Xem / x\u1EED l\xFD", "Duy\u1EC7t", "T\u1EEB ch\u1ED1i"]
        }),
        G("HD-01-04", "lich", "01", "L\u1ECBch c\xF4ng vi\u1EC7c", {
          roles: ALL,
          purpose: "Vi\u1EC7c v\xE0 h\u1EA1n x\u1EED l\xFD theo ng\xE0y.",
          steps: ['Hi\u1EC7n xem vi\u1EC7c v\xE0 h\u1EA1n t\u1EA1i 01 \u2192 B\u1EA3ng \u0111i\u1EC1u h\xE0nh (khung "Vi\u1EC7c c\u1EE7a t\xF4i") v\xE0 01 \u2192 C\u1EA3nh b\xE1o & nh\u1EAFc vi\u1EC7c.'],
          before: [],
          after: [],
          checklist: [],
          conditions: [],
          related: ["dieu-hanh", "canh-bao"],
          ui_terms: [],
          incomplete: "M\xE0n h\xECnh l\u1ECBch c\xF4ng vi\u1EC7c d\u1EA1ng l\u1ECBch th\xE1ng ch\u01B0a tri\u1EC3n khai."
        }),
        // ---------------- 02. Kế hoạch & Sản xuất ----------------
        G("HD-02-01", "ke-hoach", "02", "K\u1EBF ho\u1EA1ch s\u1EA3n xu\u1EA5t", {
          roles: MGR,
          purpose: "X\xE1c \u0111\u1ECBnh s\u1EA3n xu\u1EA5t m\u1EB7t h\xE0ng g\xEC, bao nhi\xEAu, khi n\xE0o, cho m\u1EE5c \u0111\xEDch g\xEC; sau khi duy\u1EC7t th\xEC t\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t t\u1EEB k\u1EBF ho\u1EA1ch.",
          steps: [
            "M\u1EDF 02 \u2192 K\u1EBF ho\u1EA1ch s\u1EA3n xu\u1EA5t, ch\u1ECDn k\u1EF3 k\u1EBF ho\u1EA1ch.",
            "M\u1ED7i d\xF2ng: ch\u1ECDn nh\xF3m s\u1EA3n xu\u1EA5t, s\u1EA3n ph\u1EA9m / SKU (m\u1ED7i d\xF2ng 1 SKU).",
            'Ch\u1ECDn "Th\u01B0\u01A1ng hi\u1EC7u" (b\u1EAFt bu\u1ED9c, ch\u1ECDn t\u1EEB Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u): h\xE0ng c\xF4ng ty \u01B0u ti\xEAn hi\u1EC7n th\u01B0\u01A1ng hi\u1EC7u c\xF4ng ty; gia c\xF4ng OEM ch\u1ECDn kh\xE1ch tr\u01B0\u1EDBc, ch\u1EC9 hi\u1EC7n th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch \u0111\u01B0\u1EE3c ph\xE9p. Ch\u1ECDn th\u01B0\u01A1ng hi\u1EC7u \u2192 danh s\xE1ch SKU l\u1ECDc theo th\u01B0\u01A1ng hi\u1EC7u; ch\u1ECDn SKU \u0111\xE3 g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u \u2192 t\u1EF1 hi\u1EC7n \u0111\xFAng th\u01B0\u01A1ng hi\u1EC7u (kh\xF4ng ch\u1ECDn kh\xE1c \u0111\u01B0\u1EE3c).',
            'Th\u01B0\u01A1ng hi\u1EC7u ch\u01B0a c\xF3: b\u1EA5m "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi" \u2014 form m\u1EDF ngay trong k\u1EBF ho\u1EA1ch, kh\xF4ng m\u1EA5t d\u1EEF li\u1EC7u \u0111ang nh\u1EADp; th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD duy\u1EC7t: k\u1EBF ho\u1EA1ch, l\u1EC7nh v\u1EABn l\u01B0u \u0111\u01B0\u1EE3c nh\u01B0ng l\u1EC7nh ch\u1EC9 l\xE0 nh\xE1p, ph\xE1t h\xE0nh khi th\u01B0\u01A1ng hi\u1EC7u \u0111\u01B0\u1EE3c duy\u1EC7t. S\u1EEDa, duy\u1EC7t th\u01B0\u01A1ng hi\u1EC7u \u1EDF 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u.',
            'Ch\u1ECDn \u0111\xFAng "M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t" (4 lo\u1EA1i): (1) "S\u1EA3n xu\u1EA5t b\xE1n & l\u01B0u kho (H\xE0ng c\xF4ng ty)" \u2014 l\xE0m h\xE0ng th\u01B0\u01A1ng hi\u1EC7u c\xF4ng ty \u0111\u1EC3 b\xE1n d\u1EA7n / gi\u1EEF t\u1ED3n an to\xE0n, ch\u01B0a c\xF3 \u0111\u01A1n hay h\u1EE3p \u0111\u1ED3ng c\u1EE5 th\u1EC3; (2) "S\u1EA3n xu\u1EA5t s\u1EA3n ph\u1EA9m th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a c\xF4ng ty theo \u0111\u01A1n s\u1EC9 / H\u1EE3p \u0111\u1ED3ng (H\xE0ng c\xF4ng ty)" \u2014 h\xE0ng mang th\u01B0\u01A1ng hi\u1EC7u King Fishing / th\u01B0\u01A1ng hi\u1EC7u c\xF4ng ty, l\xE0m theo \u0111\u01A1n s\u1EC9 ho\u1EB7c h\u1EE3p \u0111\u1ED3ng \u0111\xE3 k\xFD v\u1EDBi \u0111\u1EA1i l\xFD, c\u1EEDa h\xE0ng; (3) "S\u1EA3n xu\u1EA5t gia c\xF4ng OEM (Th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch h\xE0ng)" \u2014 h\xE0ng in th\u01B0\u01A1ng hi\u1EC7u, tem, bao b\xEC c\u1EE7a kh\xE1ch; (4) "S\u1EA3n xu\u1EA5t h\xE0ng m\u1EABu / Th\u1EED nghi\u1EC7m (R&D)" \u2014 l\xE0m m\u1EABu ch\xE0o h\xE0ng, th\u1EED s\u1EA3n ph\u1EA9m m\u1EDBi, th\u1EED v\u1EADt t\u01B0.',
            'Theo m\u1EE5c \u0111\xEDch, ph\u1EA7n m\u1EC1m hi\u1EC7n \xF4 c\u1EA7n nh\u1EADp: (1) kh\xF4ng c\u1EA7n s\u1ED1 h\u1EE3p \u0111\u1ED3ng; (2) v\xE0 (3) b\u1EAFt bu\u1ED9c "S\u1ED1 h\u1EE3p \u0111\u1ED3ng / M\xE3 \u0111\u01A1n h\xE0ng" v\xE0 "T\xEAn kh\xE1ch h\xE0ng / \u0110\u1ED1i t\xE1c" \u2014 g\u1ED9p nhi\u1EC1u \u0111\u01A1n th\xEC nh\u1EADp nhi\u1EC1u m\xE3, c\xE1ch nhau d\u1EA5u ph\u1EA9y; (3) c\xF3 th\xEAm khung cam "L\u01B0u \xFD quy c\xE1ch tem nh\xE3n, bao b\xEC ri\xEAng c\u1EE7a kh\xE1ch h\xE0ng"; (4) b\u1EAFt bu\u1ED9c "Ghi ch\xFA m\u1EE5c \u0111\xEDch th\u1EED nghi\u1EC7m / Ng\u01B0\u1EDDi y\xEAu c\u1EA7u m\u1EABu".',
            'M\u1ED9t h\u1EE3p \u0111\u1ED3ng c\xF3 nhi\u1EC1u SKU ho\u1EB7c nhi\u1EC1u th\u01B0\u01A1ng hi\u1EC7u: b\u1EA5m "+ Th\xEAm s\u1EA3n ph\u1EA9m", m\u1ED7i d\xF2ng 1 SKU + 1 th\u01B0\u01A1ng hi\u1EC7u, nh\u1EADp c\xF9ng m\u1ED9t s\u1ED1 h\u1EE3p \u0111\u1ED3ng \u2014 sau n\xE0y m\u1ED7i d\xF2ng th\xE0nh l\u1EC7nh ri\xEAng nh\u01B0ng tra c\u1EE9u chung b\u1EB1ng s\u1ED1 h\u1EE3p \u0111\u1ED3ng.',
            'Nh\u1EADp s\u1ED1 l\u01B0\u1EE3ng c\u1EA7n \u0111\xE1p \u1EE9ng (\xF4 tr\u1EAFng). Ph\u1EA7n m\u1EC1m t\u1EF1 t\xEDnh t\u1ED3n kh\u1EA3 d\u1EE5ng, \u0111ang s\u1EA3n xu\u1EA5t ch\u01B0a ph\xE2n b\u1ED5, s\u1ED1 \u0111\u1EC1 xu\u1EA5t (\xF4 x\xE1m); b\u1EA5m "Xem chi ti\u1EBFt" \u0111\u1EC3 xem ngu\u1ED3n s\u1ED1 li\u1EC7u. H\xE0ng m\u1EABu / th\u1EED nghi\u1EC7m: s\u1ED1 nh\u1EADp l\xE0 s\u1ED1 l\xE0m m\u1EABu, kh\xF4ng tr\u1EEB t\u1ED3n.',
            "Nh\u1EADp s\u1ED1 l\u01B0\u1EE3ng quy\u1EBFt \u0111\u1ECBnh (\xF4 v\xE0ng); kh\xE1c s\u1ED1 \u0111\u1EC1 xu\u1EA5t ph\u1EA3i ghi l\xFD do.",
            'B\u1EA5m "L\u1EADp k\u1EBF ho\u1EA1ch", r\u1ED3i "G\u1EEDi duy\u1EC7t". Gi\xE1m \u0111\u1ED1c duy\u1EC7t (ng\u01B0\u1EDDi duy\u1EC7t kh\xE1c ng\u01B0\u1EDDi l\u1EADp).',
            'K\u1EBF ho\u1EA1ch "\u0110\xE3 duy\u1EC7t": b\u1EA5m "+ T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t" \u1EDF \u0111\u1EA7u k\u1EBF ho\u1EA1ch ho\u1EB7c \u1EDF t\u1EEBng d\xF2ng \u2014 ph\u1EA7n m\u1EC1m chuy\u1EC3n sang 02. L\u1EC7nh s\u1EA3n xu\u1EA5t, m\u1EDF s\u1EB5n form v\u1EDBi m\xE3 KHSX, s\u1EA3n ph\u1EA9m, th\u01B0\u01A1ng hi\u1EC7u, nh\xF3m, m\u1EE5c \u0111\xEDch, s\u1ED1 h\u1EE3p \u0111\u1ED3ng, kh\xE1ch h\xE0ng v\xE0 s\u1ED1 l\u01B0\u1EE3ng c\xF2n l\u1EA1i ch\u01B0a l\xEAn l\u1EC7nh.',
            'M\u1ED7i l\u1EA7n t\u1EA1o l\u1EC7nh, ph\u1EA7n m\u1EC1m t\u1EF1 tr\u1EEB l\xF9i s\u1ED1 c\xF2n l\u1EA1i c\u1EE7a k\u1EBF ho\u1EA1ch; c\xF3 th\u1EC3 chia nhi\u1EC1u l\u1EC7nh (theo ca, l\xF4, \u0111\u1EE3t giao). C\u1ED9t "L\u1EC7nh" hi\u1EC7n c\xE1c l\u1EC7nh \u0111\xE3 t\u1EA1o, "\u0110\xE3 l\xEAn l\u1EC7nh" v\xE0 "c\xF2n". L\u1EADp m\u1ED9t l\u1EC7nh cho to\xE0n b\u1ED9 s\u1ED1 c\xF2n l\u1EA1i: b\u1EA5m "Ph\xE1t h\xE0nh l\u1EC7nh cho to\xE0n b\u1ED9 s\u1ED1 c\xF2n l\u1EA1i".'
          ],
          before: ["Danh m\u1EE5c th\xE0nh ph\u1EA9m c\xF3 BOM \u0111\xE3 duy\u1EC7t.", "Kh\xE1ch h\xE0ng / \u0111\u1ED1i t\xE1c \u0111\xE3 c\xF3 trong 09. \u0110\u1ED1i t\xE1c (kh\xE1ch OEM ph\u1EA3i \u0111\u01B0\u1EE3c \u0111\xE1nh d\u1EA5u OEM).", "C\xF3 h\u1EE3p \u0111\u1ED3ng / \u0111\u01A1n s\u1EC9 (m\u1EE5c \u0111\xEDch 2, 3) ho\u1EB7c ng\u01B0\u1EDDi y\xEAu c\u1EA7u m\u1EABu (m\u1EE5c \u0111\xEDch 4).", "T\u1ED3n kho an to\xE0n c\u1EE7a SKU \u0111\xE3 khai b\xE1o (n\u1EBFu d\xF9ng g\u1EE3i \xFD cho h\xE0ng b\xE1n & l\u01B0u kho)."],
          after: ["L\u1EC7nh t\u1EA1o theo k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t \u0111\u01B0\u1EE3c ph\xE1t h\xE0nh ngay (ch\u1EDD v\u1EADt t\u01B0) \u2192 l\u1EADp Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0.", "S\u1ED1 c\xF2n l\u1EA1i = s\u1ED1 quy\u1EBFt \u0111\u1ECBnh duy\u1EC7t \u2212 t\u1ED5ng s\u1ED1 l\u01B0\u1EE3ng c\xE1c l\u1EC7nh \u0111\xE3 t\u1EA1o (l\u1EC7nh h\u1EE7y \u0111\u01B0\u1EE3c tr\u1EA3 l\u1EA1i s\u1ED1)."],
          checklist: ["Ch\u1ECDn \u0111\xFAng m\u1EE5c \u0111\xEDch: h\xE0ng c\xF4ng ty l\xE0m s\u1EB5n \u0111\u1EC3 b\xE1n \u2192 m\u1EE5c \u0111\xEDch 1; h\xE0ng th\u01B0\u01A1ng hi\u1EC7u c\xF4ng ty c\xF3 h\u1EE3p \u0111\u1ED3ng \u2192 m\u1EE5c \u0111\xEDch 2; h\xE0ng in th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch \u2192 m\u1EE5c \u0111\xEDch 3.", "Ki\u1EC3m tra \xF4 Th\u01B0\u01A1ng hi\u1EC7u \u0111\xFAng v\u1EDBi tem, h\u1ED9p s\u1EBD in.", "\u0110\u1ED1i chi\u1EBFu s\u1ED1 h\u1EE3p \u0111\u1ED3ng / m\xE3 \u0111\u01A1n h\xE0ng v\u1EDBi h\u1EE3p \u0111\u1ED3ng gi\u1EA5y.", "M\u1ED7i SKU m\u1ED9t d\xF2ng; h\u1EE3p \u0111\u1ED3ng nhi\u1EC1u SKU d\xF9ng chung s\u1ED1 h\u1EE3p \u0111\u1ED3ng.", "Ghi l\xFD do khi s\u1ED1 quy\u1EBFt \u0111\u1ECBnh kh\xE1c \u0111\u1EC1 xu\u1EA5t."],
          conditions: ["\u0110\u1EC1 xu\u1EA5t = MAX(0, c\u1EA7n \u0111\xE1p \u1EE9ng \u2212 t\u1ED3n kh\u1EA3 d\u1EE5ng \u2212 \u0111ang s\u1EA3n xu\u1EA5t \u0111\xFAng h\u1EA1n ch\u01B0a ph\xE2n b\u1ED5) \u2014 \xE1p d\u1EE5ng cho h\xE0ng b\xE1n & l\u01B0u kho, h\xE0ng theo h\u1EE3p \u0111\u1ED3ng v\xE0 OEM.", "M\u1EE5c \u0111\xEDch 2, 3 b\u1EAFt bu\u1ED9c s\u1ED1 h\u1EE3p \u0111\u1ED3ng v\xE0 kh\xE1ch h\xE0ng; m\u1EE5c \u0111\xEDch 4 b\u1EAFt bu\u1ED9c ghi ch\xFA th\u1EED nghi\u1EC7m / ng\u01B0\u1EDDi y\xEAu c\u1EA7u.", "Ng\u01B0\u1EDDi duy\u1EC7t k\u1EBF ho\u1EA1ch kh\xE1c ng\u01B0\u1EDDi l\u1EADp."],
          related: ["lenh-sx", "cap-vat-tu", "tien-do", "dt-de-nghi-mua", "dieu-hanh"],
          ui_terms: ["L\u1EADp k\u1EBF ho\u1EA1ch", "G\u1EEDi duy\u1EC7t", "+ Th\xEAm s\u1EA3n ph\u1EA9m", "Th\u01B0\u01A1ng hi\u1EC7u *", "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi", "G\u1EEDi \u0111\u1EC1 ngh\u1ECB th\u01B0\u01A1ng hi\u1EC7u", "Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u (s\u1EEDa, duy\u1EC7t) \u2197", "M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t", "S\u1ED1 h\u1EE3p \u0111\u1ED3ng / M\xE3 \u0111\u01A1n h\xE0ng", "T\xEAn kh\xE1ch h\xE0ng / \u0110\u1ED1i t\xE1c", "L\u01B0u \xFD quy c\xE1ch tem nh\xE3n, bao b\xEC ri\xEAng c\u1EE7a kh\xE1ch h\xE0ng", "Ghi ch\xFA m\u1EE5c \u0111\xEDch th\u1EED nghi\u1EC7m / Ng\u01B0\u1EDDi y\xEAu c\u1EA7u m\u1EABu", "+ T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t", "Ph\xE1t h\xE0nh l\u1EC7nh cho to\xE0n b\u1ED9 s\u1ED1 c\xF2n l\u1EA1i", "Xem chi ti\u1EBFt"]
        }),
        G("HD-02-02", "lenh-sx", "02", "L\u1EC7nh s\u1EA3n xu\u1EA5t", {
          roles: [...MGR, "qc", "kho", "ke_toan"],
          purpose: "L\u1EADp v\xE0 qu\u1EA3n l\xFD t\u1EEBng l\u1EC7nh: duy\u1EC7t, c\u1EA5p v\u1EADt t\u01B0, s\u1EA3n xu\u1EA5t, QC, nh\u1EADp kho, quy\u1EBFt to\xE1n, \u0111\xF3ng l\u1EC7nh. M\u1ED7i l\u1EC7nh ch\u1EC9 ch\u1EA1y 1 SKU thu\u1ED9c 1 th\u01B0\u01A1ng hi\u1EC7u.",
          steps: [
            'M\u1EDF 02 \u2192 L\u1EC7nh s\u1EA3n xu\u1EA5t. L\u1ECDc theo tr\u1EA1ng th\xE1i, nh\xF3m, "M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t", "S\u1ED1 h\u1EE3p \u0111\u1ED3ng", "Theo k\u1EBF ho\u1EA1ch (KHSX)".',
            'Quy t\u1EAFc t\xE1ch l\u1EC7nh: m\u1ED7i l\u1EC7nh ch\u1EC9 1 m\xE3 SKU v\xE0 1 th\u01B0\u01A1ng hi\u1EC7u. H\u1EE3p \u0111\u1ED3ng c\xF3 nhi\u1EC1u SKU / th\u01B0\u01A1ng hi\u1EC7u \u2192 t\u1EA1o nhi\u1EC1u l\u1EC7nh, m\u1ED7i l\u1EC7nh m\u1ED9t SKU, nh\u1EADp c\xF9ng s\u1ED1 h\u1EE3p \u0111\u1ED3ng; g\xF5 s\u1ED1 h\u1EE3p \u0111\u1ED3ng v\xE0o \xF4 "S\u1ED1 h\u1EE3p \u0111\u1ED3ng" \u0111\u1EC3 xem t\u1EA5t c\u1EA3 l\u1EC7nh c\u1EE7a h\u1EE3p \u0111\u1ED3ng \u0111\xF3.',
            'B\u1EA5m "+ T\u1EA1o l\u1EC7nh", ch\u1ECDn "Ngu\u1ED3n g\u1ED1c l\u1EC7nh s\u1EA3n xu\u1EA5t" (b\u1EAFt bu\u1ED9c).',
            'Theo k\u1EBF ho\u1EA1ch s\u1EA3n xu\u1EA5t: "Ch\u1ECDn m\xE3 KHSX" (ch\u1EC9 hi\u1EC7n k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t c\xF2n s\u1ED1 l\u01B0\u1EE3ng). S\u1EA3n ph\u1EA9m, th\u01B0\u01A1ng hi\u1EC7u, nh\xF3m, m\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t, s\u1ED1 h\u1EE3p \u0111\u1ED3ng, kh\xE1ch h\xE0ng, s\u1ED1 l\u01B0\u1EE3ng c\xF2n l\u1EA1i t\u1EF1 \u0111i\u1EC1n v\xE0 kh\xF3a theo k\u1EBF ho\u1EA1ch; \u0111\u01B0\u1EE3c s\u1EEDa gi\u1EA3m s\u1ED1 l\u01B0\u1EE3ng \u0111\u1EC3 chia nh\u1ECF l\u1EC7nh, kh\xF4ng v\u01B0\u1EE3t s\u1ED1 c\xF2n l\u1EA1i. B\u1EA5m "Ph\xE1t h\xE0nh l\u1EC7nh theo k\u1EBF ho\u1EA1ch" \u2014 s\u1ED1 c\xF2n l\u1EA1i c\u1EE7a k\u1EBF ho\u1EA1ch t\u1EF1 tr\u1EEB l\xF9i.',
            'Ph\xE1t sinh ngo\xE0i k\u1EBF ho\u1EA1ch: nh\u1EADp "L\xFD do ph\xE1t sinh" (VD: \u0111\u01A1n g\u1EA5p kh\xE1ch VIP, b\xF9 h\xE0ng l\u1ED7i QC), ch\u1ECDn s\u1EA3n ph\u1EA9m, "Th\u01B0\u01A1ng hi\u1EC7u" (ch\u1ECDn t\u1EEB danh m\u1EE5c; OEM ch\u1EC9 th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch \u0111\u01B0\u1EE3c ph\xE9p; SKU \u0111\xE3 g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u th\xEC theo SKU; th\u01B0\u01A1ng hi\u1EC7u ch\u01B0a c\xF3 b\u1EA5m "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi"), "M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t" v\xE0 nh\u1EADp \xF4 b\u1EAFt bu\u1ED9c theo m\u1EE5c \u0111\xEDch (gi\u1ED1ng k\u1EBF ho\u1EA1ch). B\u1EA5m "G\u1EEDi duy\u1EC7t l\u1EC7nh ngo\xE0i k\u1EBF ho\u1EA1ch" \u2014 l\u1EC7nh ch\u1EDD Gi\xE1m \u0111\u1ED1c duy\u1EC7t m\u1EDBi ch\u1EA1y.',
            "Nh\u1EADp s\u1ED1 h\u1EE3p \u0111\u1ED3ng: \u0111\u01A1n s\u1EC9 h\xE0ng c\xF4ng ty (m\u1EE5c \u0111\xEDch 2) ghi s\u1ED1 h\u1EE3p \u0111\u1ED3ng / m\xE3 \u0111\u01A1n c\u1EE7a \u0111\u1EA1i l\xFD, c\u1EEDa h\xE0ng; \u0111\u01A1n gia c\xF4ng OEM (m\u1EE5c \u0111\xEDch 3) ghi s\u1ED1 h\u1EE3p \u0111\u1ED3ng gia c\xF4ng v\xE0 ch\u1ECDn kh\xE1ch OEM, ki\u1EC3m tra tem nh\xE3n, bao b\xEC ri\xEAng c\u1EE7a kh\xE1ch. G\u1ED9p nhi\u1EC1u \u0111\u01A1n: c\xE1c m\xE3 c\xE1ch nhau d\u1EA5u ph\u1EA9y.",
            'Tr\xEAn danh s\xE1ch: c\u1ED9t "M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t" c\xF3 nh\xE3n m\xE0u (B\xE1n & l\u01B0u kho (h\xE0ng c\xF4ng ty) / \u0110\u01A1n s\u1EC9 / H\u0110 c\xF4ng ty / Gia c\xF4ng OEM / M\u1EABu / R&D), c\u1ED9t "S\u1ED1 h\u1EE3p \u0111\u1ED3ng", c\u1ED9t "Ngu\u1ED3n g\u1ED1c / M\xE3 KHSX" (b\u1EA5m m\xE3 \u0111\u1EC3 xem k\u1EBF ho\u1EA1ch; nh\xE3n cam "Ngo\xE0i k\u1EBF ho\u1EA1ch" l\xE0 l\u1EC7nh t\u1EA1o \u0111\u1ED9c l\u1EADp).',
            "B\u1EA5m v\xE0o m\xE3 l\u1EC7nh \u0111\u1EC3 m\u1EDF chi ti\u1EBFt: m\u1EE5c \u0111\xEDch, s\u1ED1 h\u1EE3p \u0111\u1ED3ng, kh\xE1ch h\xE0ng, s\u1ED1 \u0111\u1EA1t QC, ch\u1EDD \u0111\xF3ng h\u1ED9p, \u0111\xE3 nh\u1EADp kho, v\u1EADt t\u01B0 theo BOM.",
            'D\xF9ng c\xE1c n\xFAt thao t\xE1c theo b\u01B0\u1EDBc: "G\u1EEDi duy\u1EC7t" \u2192 "Duy\u1EC7t l\u1EC7nh" \u2192 \u2026 \u2192 "\u0110\xF3ng l\u1EC7nh".',
            'C\u1EA7n \u0111\u1ED5i s\u1ED1 l\u01B0\u1EE3ng / th\u1EDDi h\u1EA1n: b\u1EA5m "\u0110i\u1EC1u ch\u1EC9nh s\u1ED1 l\u01B0\u1EE3ng / th\u1EDDi h\u1EA1n" (ph\u1EA3i \u0111\u01B0\u1EE3c duy\u1EC7t).',
            'K\u1EBF to\xE1n: b\u1EA5m "H\u1ED3 s\u01A1 k\u1EBF to\xE1n" \u0111\u1EC3 xem to\xE0n b\u1ED9 ch\u1EE9ng t\u1EEB c\u1EE7a l\u1EC7nh.'
          ],
          before: ["K\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t (theo k\u1EBF ho\u1EA1ch), ho\u1EB7c l\xFD do ph\xE1t sinh r\xF5 r\xE0ng (ngo\xE0i k\u1EBF ho\u1EA1ch).", "H\u1EE3p \u0111\u1ED3ng / \u0111\u01A1n s\u1EC9 (m\u1EE5c \u0111\xEDch 2, 3) ho\u1EB7c ng\u01B0\u1EDDi y\xEAu c\u1EA7u m\u1EABu (m\u1EE5c \u0111\xEDch 4)."],
          after: ["L\u1EC7nh duy\u1EC7t xong ch\u1ED1t phi\xEAn b\u1EA3n BOM \u0111ang hi\u1EC7u l\u1EF1c (BOM m\u1EDBi sau \u0111\xF3 kh\xF4ng \u0111\u1ED5i l\u1EC7nh n\xE0y)."],
          checklist: ["M\u1ED7i l\u1EC7nh 1 SKU, 1 th\u01B0\u01A1ng hi\u1EC7u.", "L\u1EC7nh OEM: ki\u1EC3m tra tem nh\xE3n, bao b\xEC c\u1EE7a kh\xE1ch.", "Ki\u1EC3m tra quy c\xE1ch \u0111\xF3ng g\xF3i c\u1EE7a l\u1EC7nh.", "Kh\xF4ng h\u1EE7y l\u1EC7nh \u0111\xE3 giao v\u1EADt t\u01B0 (ph\u1EA3i tr\u1EA3 v\u1EADt t\u01B0 v\xE0 quy\u1EBFt to\xE1n)."],
          conditions: ["Ng\u01B0\u1EDDi duy\u1EC7t kh\xE1c ng\u01B0\u1EDDi l\u1EADp.", "L\u1EC7nh theo k\u1EBF ho\u1EA1ch kh\xF4ng v\u01B0\u1EE3t s\u1ED1 c\xF2n l\u1EA1i; l\u1EC7nh ngo\xE0i k\u1EBF ho\u1EA1ch ph\u1EA3i c\xF3 l\xFD do v\xE0 \u0111\u01B0\u1EE3c Gi\xE1m \u0111\u1ED1c duy\u1EC7t.", "L\u1EC7nh ch\u1EC9 \u0111\xF3ng khi h\u1EBFt b\xE1n th\xE0nh ph\u1EA9m, h\u1EBFt b\u1ED9 ch\u1EDD \u0111\xF3ng h\u1ED9p, h\u1EBFt phi\u1EBFu \u0111\xF3ng h\u1ED9p ch\u1EDD nh\u1EADp v\xE0 \u0111\xE3 quy\u1EBFt to\xE1n v\u1EADt t\u01B0."],
          related: ["ke-hoach", "cap-vat-tu", "phan-cong", "bao-cao-sl", "ban-thanh-pham", "nhap-tp", "tien-do", "kt-lenh", "gia-thanh"],
          ui_terms: ["+ T\u1EA1o l\u1EC7nh", "Ngu\u1ED3n g\u1ED1c l\u1EC7nh s\u1EA3n xu\u1EA5t", "Ch\u1ECDn m\xE3 KHSX", "L\xFD do ph\xE1t sinh", "Th\u01B0\u01A1ng hi\u1EC7u *", "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi", "G\u1EEDi \u0111\u1EC1 ngh\u1ECB th\u01B0\u01A1ng hi\u1EC7u", "Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u (s\u1EEDa, duy\u1EC7t) \u2197", "M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t", "S\u1ED1 h\u1EE3p \u0111\u1ED3ng / M\xE3 \u0111\u01A1n h\xE0ng", "T\xEAn kh\xE1ch h\xE0ng / \u0110\u1ED1i t\xE1c", "S\u1ED1 h\u1EE3p \u0111\u1ED3ng", "Ph\xE1t h\xE0nh l\u1EC7nh theo k\u1EBF ho\u1EA1ch", "G\u1EEDi duy\u1EC7t l\u1EC7nh ngo\xE0i k\u1EBF ho\u1EA1ch", "Theo k\u1EBF ho\u1EA1ch (KHSX)", "Ngu\u1ED3n g\u1ED1c / M\xE3 KHSX", "Ngo\xE0i k\u1EBF ho\u1EA1ch", "G\u1EEDi duy\u1EC7t", "Duy\u1EC7t l\u1EC7nh", "\u0110\xF3ng l\u1EC7nh", "\u0110i\u1EC1u ch\u1EC9nh s\u1ED1 l\u01B0\u1EE3ng / th\u1EDDi h\u1EA1n", "H\u1ED3 s\u01A1 k\u1EBF to\xE1n"]
        }),
        G("HD-02-03", "lich-sx", "02", "L\u1ECBch s\u1EA3n xu\u1EA5t", {
          roles: MGR,
          purpose: "S\u1EAFp x\u1EBFp l\u1ECBch theo t\u1EEBng nh\xF3m s\u1EA3n xu\u1EA5t, ki\u1EC3m tra v\u01B0\u1EE3t \u0111\u1ECBnh m\u1EE9c ca.",
          steps: ["M\u1EDF 02 \u2192 L\u1ECBch s\u1EA3n xu\u1EA5t, ch\u1ECDn nh\xF3m v\xE0 tu\u1EA7n.", 'Th\xEAm l\u1ECBch cho l\u1EC7nh / c\xF4ng \u0111o\u1EA1n / ca; ph\u1EA7n m\u1EC1m b\xE1o "V\u01B0\u1EE3t \u0111\u1ECBnh m\u1EE9c" n\u1EBFu qu\xE1 n\u0103ng l\u1EF1c ca.', "\u0110i\u1EC1u ch\u1EC9nh l\u1ECBch khi c\xF3 thay \u0111\u1ED5i (l\u01B0u l\u1ECBch s\u1EED thay \u0111\u1ED5i)."],
          before: ["L\u1EC7nh \u0111\xE3 duy\u1EC7t; \u0111\u1ECBnh m\u1EE9c ca c\u1EE7a nh\xF3m \u0111\xE3 khai b\xE1o (12 \u2192 Danh m\u1EE5c n\u1EC1n)."],
          after: ["Ph\xE2n c\xF4ng s\u1EA3n xu\u1EA5t theo l\u1ECBch."],
          checklist: ["Kh\xF4ng x\u1EBFp v\u01B0\u1EE3t \u0111\u1ECBnh m\u1EE9c ca khi ch\u01B0a c\xF3 ph\u01B0\u01A1ng \xE1n t\u0103ng ca."],
          conditions: [],
          related: ["phan-cong", "lenh-sx"],
          ui_terms: ["L\u1ECBch s\u1EA3n xu\u1EA5t"]
        }),
        G("HD-02-04", "cap-vat-tu", "02", "Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0", {
          roles: [...MGR, "kho", "nhan_vien"],
          gv: 2,
          change: "V2.7: th\xEAm lo\u1EA1i c\u1EA5p bao b\xEC cho b\u01B0\u1EDBc \u0111\xF3ng g\xF3i; v\u1EADt t\u01B0 ph\u1EE5 (keo, d\xE2y d\xF9) c\u1EA5p theo chu k\u1EF3",
          purpose: "\u0110\u1EC1 ngh\u1ECB kho c\u1EA5p nguy\xEAn v\u1EADt li\u1EC7u theo l\u1EC7nh / c\xF4ng \u0111o\u1EA1n; qu\u1EA3n l\xFD v\u1EADt t\u01B0 ph\u1EE5 theo chu k\u1EF3.",
          steps: ["M\u1EDF 02 \u2192 Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0.", 'Ch\u1ECDn l\u1EC7nh, c\xF4ng \u0111o\u1EA1n, ng\u01B0\u1EDDi nh\u1EADn v\u1EADt t\u01B0; ch\u1ECDn "Lo\u1EA1i c\u1EA5p": v\u1EADt t\u01B0 s\u1EA3n xu\u1EA5t theo \u0111\u1ECBnh m\u1EE9c b\u1ED9, ho\u1EB7c bao b\xEC cho b\u01B0\u1EDBc \u0111\xF3ng g\xF3i.', 'B\u1EA5m "L\u1EADp y\xEAu c\u1EA7u theo \u0111\u1ECBnh m\u1EE9c BOM" \u2014 s\u1ED1 l\u01B0\u1EE3ng t\u1EF1 t\xEDnh theo \u0111\u1ECBnh m\u1EE9c (bao b\xEC theo s\u1ED1 h\u1ED9p).', "Th\u1EE7 kho giao; ng\u01B0\u1EDDi nh\u1EADn k\xFD s\u1ED1 th\u1EF1c nh\u1EADn (\u0111\u1EE7 / thi\u1EBFu / t\u1EEB ch\u1ED1i) \u1EDF 04. Kho.", 'V\u1EADt t\u01B0 ph\u1EE5: ph\u1EA7n "V\u1EADt t\u01B0 ph\u1EE5 theo chu k\u1EF3 s\u1EED d\u1EE5ng" \u2014 kho b\u1EA5m "C\u1EA5p theo chu k\u1EF3"; ng\u01B0\u1EDDi nh\u1EADn k\xFD; khi h\u1EBFt b\u1EA5m "K\u1EBFt th\xFAc" v\xE0 nh\u1EADp s\u1ED1 c\xF2n l\u1EA1i, tr\u1EA3 l\u1EA1i, s\u1EA3n l\u01B0\u1EE3ng.'],
          before: ["L\u1EC7nh \u0111\xE3 duy\u1EC7t; t\u1ED3n kho \u0111\u1EE7."],
          after: ["V\u1EADt t\u01B0 v\xE0o s\u1ED5 v\u1EADt t\u01B0 c\u1EE7a ng\u01B0\u1EDDi nh\u1EADn; b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng s\u1EBD \u0111\u1ED1i chi\u1EBFu theo s\u1ED5 n\xE0y."],
          checklist: ["Ng\u01B0\u1EDDi nh\u1EADn ph\u1EA3i t\u1EF1 k\xFD, kh\xF4ng k\xFD thay.", "K\u1EBFt th\xFAc chu k\u1EF3 v\u1EADt t\u01B0 ph\u1EE5 khi d\xF9ng h\u1EBFt; ti\xEAu hao v\u01B0\u1EE3t 130% b\xECnh qu\xE2n ph\u1EA3i ghi l\xFD do."],
          conditions: ["Ng\u01B0\u1EDDi giao kh\xE1c ng\u01B0\u1EDDi nh\u1EADn.", "Kh\xF4ng coi s\u1ED1 c\u1EA5p l\xE0 s\u1ED1 \u0111\xE3 d\xF9ng."],
          related: ["lenh-sx", "kho", "bao-cao-sl", "kt-nxt", "gia-thanh", "kt-xuat-misa"],
          ui_terms: ["L\u1EADp y\xEAu c\u1EA7u theo \u0111\u1ECBnh m\u1EE9c BOM", "Lo\u1EA1i c\u1EA5p", "V\u1EADt t\u01B0 ph\u1EE5 theo chu k\u1EF3 s\u1EED d\u1EE5ng", "C\u1EA5p theo chu k\u1EF3", "K\u1EBFt th\xFAc"]
        }),
        G("HD-02-05", "phan-cong", "02", "Ph\xE2n c\xF4ng s\u1EA3n xu\u1EA5t", {
          roles: [...MGR, "nhan_vien"],
          purpose: "Giao vi\u1EC7c theo nh\xE2n vi\xEAn, c\xF4ng \u0111o\u1EA1n, m\xE1y, s\u1ED1 l\u01B0\u1EE3ng, h\u1EA1n; k\xE8m SOP, ti\xEAu chu\u1EA9n QC, video k\u1EF9 thu\u1EADt.",
          steps: ['Qu\u1EA3n l\xFD: m\u1EDF 02 \u2192 Ph\xE2n c\xF4ng s\u1EA3n xu\u1EA5t, ch\u1ECDn l\u1EC7nh, c\xF4ng \u0111o\u1EA1n, ng\u01B0\u1EDDi l\xE0m, s\u1ED1 l\u01B0\u1EE3ng, h\u1EA1n r\u1ED3i b\u1EA5m "Ph\xE2n c\xF4ng".', 'Nh\xE2n vi\xEAn: xem "Vi\u1EC7c c\u1EE7a t\xF4i", b\u1EA5m "Nh\u1EADn vi\u1EC7c".', 'B\u1EA5m "Xem video" (n\u1EBFu c\xF3) \u0111\u1EC3 xem h\u01B0\u1EDBng d\u1EABn k\u1EF9 thu\u1EADt c\u1EE7a c\xF4ng \u0111o\u1EA1n.'],
          before: ["L\u1EC7nh c\xF3 v\u1EADt t\u01B0; nh\xE2n vi\xEAn thu\u1ED9c nh\xF3m."],
          after: ["Nh\xE2n vi\xEAn b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng theo vi\u1EC7c \u0111\u01B0\u1EE3c giao."],
          checklist: ["Ghi r\xF5 s\u1ED1 l\u01B0\u1EE3ng \u0111\u01B0\u1EE3c giao \u0111\u1EC3 \u0111\u1ED1i chi\u1EBFu khi b\xE1o c\xE1o."],
          conditions: [],
          related: ["bao-cao-sl", "lich-sx"],
          ui_terms: ["Ph\xE2n c\xF4ng", "Nh\u1EADn vi\u1EC7c", "Xem video"]
        }),
        G("HD-02-06", "bao-cao-sl", "02", "B\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng", {
          roles: ["nhan_vien", "quan_ly_xuong", "qc"],
          gv: 2,
          change: "V2.7: b\xE1o c\xE1o theo s\u1ED1 b\u1ED9 th\u1EF1c t\u1EBF; nh\u1EADp theo h\u1ED9p \u0111\u1EE7 + b\u1ED9 l\u1EBB; s\u1ED5 v\u1EADt t\u01B0 nh\xE2n vi\xEAn; gi\u1EA3i tr\xECnh ch\xEAnh l\u1EC7ch",
          purpose: "Ghi nh\u1EADn s\u1ED1 b\u1ED9 th\u1EF1c t\u1EBF \u0111\xE3 l\xE0m v\xE0 v\u1EADt t\u01B0 c\xF2n gi\u1EEF; QC / qu\u1EA3n l\xFD nghi\u1EC7m thu.",
          steps: ["M\u1EDF 02 \u2192 B\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng, ch\u1ECDn l\u1EC7nh v\xE0 c\xF4ng \u0111o\u1EA1n.", 'Nh\u1EADp "S\u1ED1 \u0111\u01B0\u1EE3c giao" (t\u1EF1 \u0111i\u1EC1n n\u1EBFu \u0111\xE3 ph\xE2n c\xF4ng).', 'Nh\u1EADp "S\u1ED1 b\u1ED9 ho\xE0n th\xE0nh" \u2014 ho\u1EB7c nh\u1EADp "Ho\u1EB7c nh\u1EADp: s\u1ED1 h\u1ED9p \u0111\u1EE7" v\xE0 "+ s\u1ED1 b\u1ED9 l\u1EBB", ph\u1EA7n m\u1EC1m t\u1EF1 \u0111\u1ED5i ra s\u1ED1 b\u1ED9.', 'Nh\u1EADp "S\u1ED1 b\u1ED9 ch\u01B0a ho\xE0n thi\u1EC7n (l\xE0m ti\u1EBFp sau)", l\u1ED7i s\u1EEDa \u0111\u01B0\u1EE3c / kh\xF4ng s\u1EEDa \u0111\u01B0\u1EE3c.', "B\u1EA3ng v\u1EADt t\u01B0: ch\u1EC9 nh\u1EADp khi c\xF2n l\u1EA1i, tr\u1EA3 l\u1EA1i kho ho\u1EB7c hao h\u1EE5t; b\u1ECF tr\u1ED1ng = d\xF9ng \u0111\xFAng \u0111\u1ECBnh m\u1EE9c.", 'L\u1EC7ch qu\xE1 dung sai: nh\u1EADp "Gi\u1EA3i tr\xECnh ch\xEAnh l\u1EC7ch v\u1EADt t\u01B0 (n\u1EBFu c\xF3)". B\u1EA5m "G\u1EEDi b\xE1o c\xE1o".', 'QC / qu\u1EA3n l\xFD b\u1EA5m "Nghi\u1EC7m thu" (ng\u01B0\u1EDDi b\xE1o c\xE1o kh\xF4ng t\u1EF1 nghi\u1EC7m thu).'],
          before: ["\u0110\xE3 nh\u1EADn v\u1EADt t\u01B0 (k\xFD nh\u1EADn) v\xE0 \u0111\u01B0\u1EE3c ph\xE2n c\xF4ng."],
          after: ['B\u1ED9 \u0111\u1EA1t QC c\xF4ng \u0111o\u1EA1n cu\u1ED1i th\xE0nh "ch\u1EDD \u0111\xF3ng h\u1ED9p"; ti\u1EC1n c\xF4ng 900\u0111/b\u1ED9 \u0111\u1EA1t QC \u0111\u01B0\u1EE3c ghi ch\u1EDD duy\u1EC7t.'],
          checklist: ["B\xE1o c\xE1o \u0111\xFAng s\u1ED1 b\u1ED9 th\u1EF1c t\u1EBF, kh\xF4ng c\u1EA7n \u0111\u1EE7 h\u1ED9p.", "Tr\u1EA3 v\u1EADt t\u01B0 th\u1EEBa b\u1EB1ng ch\u1EE9ng t\u1EEB (ph\u1EA7n m\u1EC1m t\u1EF1 l\u1EADp phi\u1EBFu nh\u1EADp \u0111\u1EC3 th\u1EE7 kho k\xFD)."],
          conditions: ["V\u1EADt t\u01B0 ch\u01B0a d\xF9ng ho\u1EB7c s\u1EA3n l\u01B0\u1EE3ng ch\u01B0a \u0111\u1EE7 h\u1ED9p kh\xF4ng b\u1ECB coi l\xE0 th\u1EA5t tho\xE1t."],
          related: ["phan-cong", "ban-thanh-pham", "nhap-tp", "san-luong", "gia-thanh", "kt-lenh"],
          ui_terms: ["S\u1ED1 \u0111\u01B0\u1EE3c giao", "S\u1ED1 b\u1ED9 ho\xE0n th\xE0nh", "Ho\u1EB7c nh\u1EADp: s\u1ED1 h\u1ED9p \u0111\u1EE7", "+ s\u1ED1 b\u1ED9 l\u1EBB", "S\u1ED1 b\u1ED9 ch\u01B0a ho\xE0n thi\u1EC7n (l\xE0m ti\u1EBFp sau)", "Gi\u1EA3i tr\xECnh ch\xEAnh l\u1EC7ch v\u1EADt t\u01B0 (n\u1EBFu c\xF3)", "G\u1EEDi b\xE1o c\xE1o", "Nghi\u1EC7m thu"]
        }),
        G("HD-02-07", "ban-thanh-pham", "02", "Qu\u1EA3n l\xFD b\xE1n th\xE0nh ph\u1EA9m & \u0111\xF3ng h\u1ED9p", {
          roles: ["nhan_vien", "quan_ly_xuong", "qc"],
          gv: 3,
          change: "V2.12 (bi\u1EC3u m\u1EABu BM-10): th\u1EBBo ch\u1EC9 \u0111\xF3ng h\u1ED9p \u0111\u1EE7 b\u1ED9; b\u1ED9 l\u1EBB \u0111\u1EA1t QC gi\u1EEF l\u1EA1i ch\u1EDD gh\xE9p h\u1ED9p, kh\xF4ng nh\u1EADp kho b\xE1n",
          purpose: "Theo d\xF5i h\xE0ng ch\u01B0a ho\xE0n thi\u1EC7n theo 4 tr\u1EA1ng th\xE1i, b\xE0n giao gi\u1EEFa c\xF4ng \u0111o\u1EA1n, \u0111\xF3ng h\u1ED9p.",
          steps: ["M\u1EDF 02 \u2192 Qu\u1EA3n l\xFD b\xE1n th\xE0nh ph\u1EA9m. Xem 4 \xF4: \u0111ang \u1EDF c\xF4ng \u0111o\u1EA1n \xB7 ho\xE0n thi\u1EC7n ch\u1EDD QC \xB7 \u0111\u1EA1t QC ch\u1EDD \u0111\xF3ng h\u1ED9p \xB7 \u0111\xE3 \u0111\xF3ng h\u1ED9p ch\u1EDD nh\u1EADp kho.", 'B\xE0n giao l\xF4 sang c\xF4ng \u0111o\u1EA1n / ng\u01B0\u1EDDi kh\xE1c: "L\u1EADp phi\u1EBFu b\xE0n giao"; ng\u01B0\u1EDDi nh\u1EADn "K\xFD nh\u1EADn".', 'L\xE0m d\u1EDF chuy\u1EC3n ca: ch\u1ECDn "L\xE0m ti\u1EBFp ca / ng\xE0y sau" (kh\xF4ng \u0111\u1ED5i s\u1ED1, kh\xF4ng t\xEDnh th\xEAm ti\u1EC1n c\xF4ng).', '\u0110\xF3ng h\u1ED9p: b\u1EA5m "\u0110\xF3ng h\u1ED9p" \u1EDF l\u1EC7nh c\xF3 b\u1ED9 ch\u1EDD; nh\u1EADp s\u1ED1 h\u1ED9p \u0111\u1EE7 v\xE0 bao b\xEC th\u1EF1c d\xF9ng; b\u1EA5m "L\u1EADp phi\u1EBFu \u0111\xF3ng h\u1ED9p". Th\u1EBBo ch\u1EC9 \u0111\xF3ng h\u1ED9p \u0111\u1EE7 b\u1ED9: b\u1ED9 l\u1EBB c\xF2n l\u1EA1i \u1EDF \xF4 "\u0111\u1EA1t QC ch\u1EDD \u0111\xF3ng h\u1ED9p", l\u1EA7n sau \u0111\u1EE7 b\u1ED9 th\xEC \u0111\xF3ng ti\u1EBFp.'],
          before: ["B\u1ED9 \u0111\xE3 \u0111\u01B0\u1EE3c QC nghi\u1EC7m thu \u0111\u1EA1t."],
          after: ["Phi\u1EBFu \u0111\xF3ng h\u1ED9p ch\u1EDD \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho (08. Y\xEAu c\u1EA7u nh\u1EADp th\xE0nh ph\u1EA9m)."],
          checklist: ["Ch\u1EC9 gom b\u1ED9 c\xF9ng l\u1EC7nh, c\xF9ng quy c\xE1ch, c\xF9ng ch\u1EE7 h\xE0ng.", "S\u1ED1 b\u1ED9 ph\u1EA3i kh\u1EDBp s\u1ED1 h\u1ED9p \xD7 quy c\xE1ch.", "Th\u1EBBo: kh\xF4ng \u0111\xF3ng h\u1ED9p l\u1EBB; b\u1ED9 l\u1EBB \u0111\u1EA1t QC ghi r\xF5 ng\u01B0\u1EDDi gi\u1EEF v\xE0 \u0111\xE3 t\xEDnh c\xF4ng."],
          conditions: ["\u0110\xF3ng h\u1ED9p kh\xF4ng t\xEDnh ti\u1EC1n c\xF4ng l\u1EA7n n\u1EEFa (900\u0111/b\u1ED9 \u0111\xE3 g\u1ED3m \u0111\xF3ng h\u1ED9p, d\xE1n tem).", "Gh\xE9p b\u1ED9 l\u1EBB c\u0169 v\u1EDBi b\u1ED9 m\u1EDBi th\xE0nh h\u1ED9p: ch\u1EC9 b\u1ED9 m\u1EDBi \u0111\u01B0\u1EE3c t\xEDnh c\xF4ng (khi QC nghi\u1EC7m thu), kh\xF4ng t\xEDnh l\u1EA1i b\u1ED9 l\u1EBB.", "H\u1ED9p ch\u01B0a \u0111\u1EE7 b\u1ED9 kh\xF4ng \u0111\u01B0\u1EE3c nh\u1EADp kho b\xE1n (bi\u1EC3u m\u1EABu BM-10)."],
          related: ["lenh-sx", "phan-cong", "bao-cao-sl", "nhap-tp", "san-luong", "gia-thanh", "kt-lenh"],
          ui_terms: ["L\u1EADp phi\u1EBFu b\xE0n giao", "K\xFD nh\u1EADn", "L\xE0m ti\u1EBFp ca / ng\xE0y sau", "\u0110\xF3ng h\u1ED9p", "L\u1EADp phi\u1EBFu \u0111\xF3ng h\u1ED9p"]
        }),
        G("HD-02-08", "nhap-tp", "02", "Y\xEAu c\u1EA7u nh\u1EADp th\xE0nh ph\u1EA9m", {
          roles: ["quan_ly_xuong", "kho", "giam_doc"],
          gv: 2,
          change: "V2.7: h\xE0ng \u0111\xF3ng h\u1ED9p \u0111\u1EC1 ngh\u1ECB theo phi\u1EBFu \u0111\xF3ng h\u1ED9p; kho x\xE1c nh\u1EADn theo s\u1ED1 h\u1ED9p",
          purpose: "B\xE0n giao th\xE0nh ph\u1EA9m \u0111\u1EA1t QC v\u1EC1 kho; kho x\xE1c nh\u1EADn th\u1EF1c nh\u1EADn.",
          steps: ["M\u1EDF 02 \u2192 Y\xEAu c\u1EA7u nh\u1EADp th\xE0nh ph\u1EA9m, ch\u1ECDn l\u1EC7nh.", 'S\u1EA3n ph\u1EA9m \u0111\xF3ng h\u1ED9p: ph\u1EA7n m\u1EC1m l\u1EA5y to\xE0n b\u1ED9 phi\u1EBFu \u0111\xF3ng h\u1ED9p \u0111ang ch\u1EDD (kh\xF4ng nh\u1EADp s\u1ED1 l\u1EBB b\u1EB1ng tay). B\u1EA5m "\u0110\u1EC1 ngh\u1ECB nh\u1EADp kho".', 'Th\u1EE7 kho b\u1EA5m "Kho x\xE1c nh\u1EADn", ch\u1ECDn \u0111\u1EE7 / m\u1ED9t ph\u1EA7n / thi\u1EBFu / t\u1EEB ch\u1ED1i; h\xE0ng \u0111\xF3ng h\u1ED9p nh\u1EADp "S\u1ED1 h\u1ED9p nh\u1EADn l\u1EA7n n\xE0y".'],
          before: ["\u0110\xE3 \u0111\xF3ng h\u1ED9p (v\u1EDBi s\u1EA3n ph\u1EA9m \u0111\xF3ng h\u1ED9p)."],
          after: ["Th\xE0nh ph\u1EA9m v\xE0o t\u1ED3n kho b\xE1n \u0111\u01B0\u1EE3c; gi\xE1 th\xE0nh \u0111\u01A1n v\u1ECB \u0111\u01B0\u1EE3c ghi \u0111\u1EC3 d\xF9ng cho giao h\xE0ng v\xE0 MISA."],
          checklist: ["Kho \u0111\u1EBFm th\u1EF1c t\u1EBF tr\u01B0\u1EDBc khi x\xE1c nh\u1EADn.", "Kh\xF4ng x\xE1c nh\u1EADn hai l\u1EA7n cho c\xF9ng m\u1ED9t l\xF4 (ph\u1EA7n m\u1EC1m ch\u1EB7n)."],
          conditions: ["B\u1ED9 ch\u1EDD \u0111\xF3ng h\u1ED9p ch\u01B0a ph\u1EA3i t\u1ED3n kho b\xE1n \u0111\u01B0\u1EE3c."],
          related: ["ban-thanh-pham", "kho", "dt-giao-hang", "kt-nxt", "gia-thanh", "kt-xuat-misa"],
          ui_terms: ["\u0110\u1EC1 ngh\u1ECB nh\u1EADp kho", "Kho x\xE1c nh\u1EADn"]
        }),
        G("HD-02-09", "tien-do", "02", "Ti\u1EBFn \u0111\u1ED9 s\u1EA3n xu\u1EA5t", {
          roles: [...MGR, "qc"],
          purpose: "Theo d\xF5i ti\u1EBFn \u0111\u1ED9 t\u1EEBng nh\xF3m, t\u1EEBng l\u1EC7nh; ph\xE1t hi\u1EC7n nguy c\u01A1 ch\u1EADm.",
          steps: ["M\u1EDF 02 \u2192 Ti\u1EBFn \u0111\u1ED9 s\u1EA3n xu\u1EA5t.", "Xem thanh ti\u1EBFn \u0111\u1ED9, ng\xE0y c\xF2n l\u1EA1i, m\u1EE9c r\u1EE7i ro.", "B\u1EA5m v\xE0o l\u1EC7nh \u0111\u1EC3 x\u1EED l\xFD."],
          before: [],
          after: [],
          checklist: ['L\u1EC7nh "nguy c\u01A1 ch\u1EADm": b\xE1o tr\u01B0\u1EDFng nh\xF3m \u0111i\u1EC1u ch\u1EC9nh l\u1ECBch.'],
          conditions: [],
          related: ["lenh-sx", "dieu-hanh"],
          ui_terms: ["Ti\u1EBFn \u0111\u1ED9 s\u1EA3n xu\u1EA5t"]
        }),
        G("HD-02-10", "thong-ke", "02", "Th\u1ED1ng k\xEA s\u1EA3n xu\u1EA5t", {
          roles: [...MGR, "ke_toan"],
          purpose: "T\u1ED5ng h\u1EE3p k\u1EBFt qu\u1EA3 ng\xE0y, tu\u1EA7n, th\xE1ng; xu\u1EA5t Excel.",
          steps: ["M\u1EDF 02 \u2192 Th\u1ED1ng k\xEA s\u1EA3n xu\u1EA5t, ch\u1ECDn k\u1EF3 v\xE0 c\xE1ch xem.", 'B\u1EA5m "Xu\u1EA5t Excel (CSV)" n\u1EBFu c\u1EA7n g\u1EEDi b\xE1o c\xE1o.'],
          before: [],
          after: [],
          checklist: [],
          conditions: [],
          related: [],
          ui_terms: ["Xu\u1EA5t Excel (CSV)"]
        }),
        // ---------------- 03. Danh mục sản xuất ----------------
        G("HD-03-01", "dm-nvl", "03", "Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u", {
          roles: ["giam_doc", "kho", "ke_toan", "quan_ly_xuong", "quan_tri"],
          gv: 2,
          change: "V2.8: s\u1EEDa, x\xF3a v\u1EADt t\u01B0 t\u1EA1o nh\u1EA7m, ng\u1EEBng d\xF9ng / d\xF9ng l\u1EA1i; m\xF4 t\u1EA3 chi ti\u1EBFt t\u1EEBng \xF4",
          purpose: "Khai b\xE1o nguy\xEAn v\u1EADt li\u1EC7u: \u0111\u01A1n v\u1ECB nh\u1EADp, \u0111\u01A1n v\u1ECB d\xF9ng, h\u1EC7 s\u1ED1 quy \u0111\u1ED5i, c\xE1ch t\xEDnh ti\xEAu hao, gi\xE1 v\u1ED1n; chuy\u1EC3n h\xE0ng kinh doanh sang nguy\xEAn v\u1EADt li\u1EC7u.",
          steps: ["M\u1EDF 03 \u2192 Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u.", 'Th\xEAm: \u0111i\u1EC1n c\xE1c \xF4 (\u0111\u1ECDc d\xF2ng m\xF4 t\u1EA3 d\u01B0\u1EDBi m\u1ED7i \xF4) r\u1ED3i b\u1EA5m "Th\xEAm nguy\xEAn v\u1EADt li\u1EC7u".', 'S\u1EEDa: b\u1EA5m "S\u1EEDa" \u1EDF d\xF2ng v\u1EADt t\u01B0 \u2192 "L\u01B0u thay \u0111\u1ED5i". M\xE3 ch\u1EC9 \u0111\u1ED5i \u0111\u01B0\u1EE3c khi ch\u01B0a c\xF3 ch\u1EE9ng t\u1EEB.', 'T\u1EA1o nh\u1EA7m (ch\u01B0a c\xF3 ch\u1EE9ng t\u1EEB): b\u1EA5m "X\xF3a" v\xE0 ghi l\xFD do. \u0110\xE3 c\xF3 ch\u1EE9ng t\u1EEB: b\u1EA5m "Ng\u1EEBng d\xF9ng" (d\xF9ng l\u1EA1i b\u1EB1ng "D\xF9ng l\u1EA1i").', 'Chuy\u1EC3n h\xE0ng kinh doanh: \u0111i\u1EC1n ph\u1EA7n "Chuy\u1EC3n h\xE0ng kinh doanh sang nguy\xEAn v\u1EADt li\u1EC7u", b\u1EA5m "L\u1EADp phi\u1EBFu chuy\u1EC3n \u0111\u1ED5i"; ng\u01B0\u1EDDi kh\xE1c duy\u1EC7t; th\u1EE7 kho k\xFD nh\u1EADn.'],
          before: ["C\xF3 quy\u1EC1n s\u1EEDa danh m\u1EE5c (Gi\xE1m \u0111\u1ED1c / qu\u1EA3n tr\u1ECB)."],
          after: ["V\u1EADt t\u01B0 d\xF9ng \u0111\u01B0\u1EE3c trong BOM, c\u1EA5p v\u1EADt t\u01B0, mua h\xE0ng; n\xEAn \xE1nh x\u1EA1 m\xE3 MISA (11 \u2192 Xu\u1EA5t d\u1EEF li\u1EC7u k\u1EBF to\xE1n)."],
          checklist: ["Kh\xF4ng t\u1EA1o tr\xF9ng m\xE3.", "Kh\xF4ng ng\u1EEBng d\xF9ng v\u1EADt t\u01B0 c\xF2n t\u1ED3n ho\u1EB7c \u0111ang trong BOM \u0111ang d\xF9ng (ph\u1EA7n m\u1EC1m ch\u1EB7n)."],
          conditions: ["M\u1ECDi l\u1EA7n s\u1EEDa / x\xF3a / ng\u1EEBng d\xF9ng \u0111\u01B0\u1EE3c ghi nh\u1EADt k\xFD."],
          related: ["san-pham", "cap-vat-tu", "dt-don-mua", "kt-xuat-misa", "gia-thanh"],
          ui_terms: ["Th\xEAm nguy\xEAn v\u1EADt li\u1EC7u", "S\u1EEDa", "L\u01B0u thay \u0111\u1ED5i", "X\xF3a", "Ng\u1EEBng d\xF9ng", "D\xF9ng l\u1EA1i", "L\u1EADp phi\u1EBFu chuy\u1EC3n \u0111\u1ED5i", "Chuy\u1EC3n h\xE0ng kinh doanh sang nguy\xEAn v\u1EADt li\u1EC7u"]
        }),
        G("HD-03-02", "dm-btp", "03", "Danh m\u1EE5c b\xE1n th\xE0nh ph\u1EA9m", {
          roles: ["giam_doc", "quan_ly_xuong", "ky_thuat", "quan_tri"],
          purpose: "Khai b\xE1o h\xE0ng l\xE0m d\u1EDF c\xF3 m\xE3 ri\xEAng \u0111\u1EC3 d\xF9ng trong \u0111\u1ECBnh m\u1EE9c th\xE0nh ph\u1EA9m.",
          steps: ["M\u1EDF 03 \u2192 Danh m\u1EE5c b\xE1n th\xE0nh ph\u1EA9m.", '\u0110i\u1EC1n m\xE3, t\xEAn (ghi r\xF5 \u0111\xE3 qua c\xF4ng \u0111o\u1EA1n n\xE0o), \u0111\u01A1n v\u1ECB \u2192 "Th\xEAm b\xE1n th\xE0nh ph\u1EA9m".', "S\u1EEDa / X\xF3a / Ng\u1EEBng d\xF9ng nh\u01B0 danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u."],
          before: [],
          after: ["D\xF9ng \u0111\u01B0\u1EE3c trong BOM."],
          checklist: [],
          conditions: [],
          related: ["san-pham", "ban-thanh-pham"],
          ui_terms: ["Th\xEAm b\xE1n th\xE0nh ph\u1EA9m"]
        }),
        G("HD-03-03", "dm-tp", "03", "Danh m\u1EE5c th\xE0nh ph\u1EA9m", {
          roles: ALL,
          purpose: "Xem th\xE0nh ph\u1EA9m s\u1EA3n xu\u1EA5t v\xE0 h\xE0ng kinh doanh; phi\xEAn b\u1EA3n BOM, quy c\xE1ch, quy chu\u1EA9n \u0111ang d\xF9ng.",
          steps: ["M\u1EDF 03 \u2192 Danh m\u1EE5c th\xE0nh ph\u1EA9m.", 'C\u1ED9t "BOM \u0111ang d\xF9ng" b\xE1o \u0111\u1ECF "Ch\u01B0a c\xF3" n\u1EBFu th\xE0nh ph\u1EA9m ch\u01B0a c\xF3 \u0111\u1ECBnh m\u1EE9c.'],
          before: [],
          after: [],
          checklist: [],
          conditions: [],
          related: ["san-pham", "dm-quy-cach", "dm-quy-chuan"],
          ui_terms: ["Danh m\u1EE5c th\xE0nh ph\u1EA9m", "BOM \u0111ang d\xF9ng"]
        }),
        G("HD-03-04", "san-pham", "03", "\u0110\u1ECBnh m\u1EE9c s\u1EA3n ph\u1EA9m (BOM)", {
          roles: ["giam_doc", "quan_ly_xuong", "ky_thuat"],
          purpose: "L\u1EADp \u0111\u1ECBnh m\u1EE9c theo 1 b\u1ED9 (bao b\xEC theo 1 h\u1ED9p), qu\u1EA3n l\xFD phi\xEAn b\u1EA3n, ng\xE0y hi\u1EC7u l\u1EF1c, ng\u01B0\u1EDDi duy\u1EC7t.",
          steps: ['Th\xEAm SKU: nh\u1EADp m\xE3, t\xEAn, nh\xF3m, \u0110VT; ch\u1ECDn "Th\u01B0\u01A1ng hi\u1EC7u *" t\u1EEB Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u (th\xE0nh ph\u1EA9m c\u1EE7a m\u1ED9t th\u01B0\u01A1ng hi\u1EC7u) ho\u1EB7c \u0111\u1EC3 "Ch\u01B0a g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u" (b\xE1n th\xE0nh ph\u1EA9m / h\xE0ng d\xF9ng chung). Ch\u01B0a c\xF3 th\u01B0\u01A1ng hi\u1EC7u: b\u1EA5m "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi". SKU \u0111\xE3 c\xF3 giao d\u1ECBch kh\xF4ng \u0111\u1ED5i th\u01B0\u01A1ng hi\u1EC7u \u0111\u01B0\u1EE3c \u2014 t\u1EA1o SKU m\u1EDBi.', 'M\u1EDF 03 \u2192 \u0110\u1ECBnh m\u1EE9c s\u1EA3n ph\u1EA9m (BOM), ch\u1ECDn SKU \u2192 "Xem BOM".', 'B\u1EA5m "T\u1EA1o phi\xEAn b\u1EA3n BOM m\u1EDBi": th\xEAm t\u1EEBng v\u1EADt t\u01B0, "T\xEDnh theo" 1 b\u1ED9 ho\u1EB7c 1 h\u1ED9p, l\u01B0\u1EE3ng d\xF9ng, hao h\u1EE5t, "Hi\u1EC7u l\u1EF1c t\u1EEB".', 'Ng\u01B0\u1EDDi kh\xE1c b\u1EA5m "Duy\u1EC7t BOM".', 'Khai b\xE1o quy c\xE1ch \u0111\xF3ng g\xF3i c\u1EE7a SKU \u1EDF khung "\u0110\u01A1n v\u1ECB & quy c\xE1ch \u0111\xF3ng g\xF3i".'],
          before: ["V\u1EADt t\u01B0 \u0111\xE3 c\xF3 trong danh m\u1EE5c."],
          after: ["L\u1EC7nh ph\xE1t h\xE0nh sau ng\xE0y hi\u1EC7u l\u1EF1c d\xF9ng BOM m\u1EDBi; l\u1EC7nh c\u0169 gi\u1EEF phi\xEAn b\u1EA3n c\u0169."],
          checklist: ["Kh\xF4ng d\xF9ng BOM c\u1EA3 h\u1ED9p \u0111\u1EC3 quy\u1EBFt to\xE1n b\u1ED9 ch\u01B0a ho\xE0n thi\u1EC7n.", "Bao b\xEC, tem trong BOM ph\u1EA3i l\xE0 c\u1EE7a \u0111\xFAng th\u01B0\u01A1ng hi\u1EC7u SKU (ho\u1EB7c d\xF9ng chung) \u2014 sai s\u1EBD c\xF3 c\u1EA3nh b\xE1o."],
          conditions: ["Ng\u01B0\u1EDDi l\u1EADp BOM kh\xF4ng t\u1EF1 duy\u1EC7t.", "M\u1ED7i SKU th\xE0nh ph\u1EA9m thu\u1ED9c m\u1ED9t th\u01B0\u01A1ng hi\u1EC7u; kh\xF4ng \u0111\u1ED5i th\u01B0\u01A1ng hi\u1EC7u khi SKU \u0111\xE3 c\xF3 k\u1EBF ho\u1EA1ch, l\u1EC7nh, kho, giao h\xE0ng."],
          related: ["dt-thuong-hieu", "ke-hoach", "lenh-sx", "cap-vat-tu", "ban-thanh-pham", "gia-thanh", "kt-lenh"],
          ui_terms: ["Xem BOM", "T\u1EA1o phi\xEAn b\u1EA3n BOM m\u1EDBi", "Duy\u1EC7t BOM", "T\xEDnh theo", "Hi\u1EC7u l\u1EF1c t\u1EEB", "Th\xEAm SKU", "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi"],
          gv: 2,
          fv: "V2.11",
          change: "V2.11: ch\u1ECDn th\u01B0\u01A1ng hi\u1EC7u cho SKU t\u1EEB danh m\u1EE5c; kh\xF3a th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a SKU \u0111\xE3 c\xF3 giao d\u1ECBch; BOM d\xF9ng bao b\xEC \u0111\xFAng th\u01B0\u01A1ng hi\u1EC7u"
        }),
        G("HD-03-05", "dm-quy-cach", "03", "Quy c\xE1ch \u0111\xF3ng g\xF3i", {
          roles: ["giam_doc", "quan_ly_xuong", "kho"],
          purpose: "Khai b\xE1o h\u1ED9p 10, 20 b\u1ED9 ho\u1EB7c quy c\xE1ch kh\xE1c cho t\u1EEBng th\xE0nh ph\u1EA9m.",
          steps: ["M\u1EDF 03 \u2192 Quy c\xE1ch \u0111\xF3ng g\xF3i.", 'Ch\u1ECDn th\xE0nh ph\u1EA9m, nh\u1EADp s\u1ED1 b\u1ED9 / h\u1ED9p, t\xEAn, ch\u1ECDn m\u1EB7c \u0111\u1ECBnh \u2192 "Th\xEAm quy c\xE1ch".'],
          before: [],
          after: ["L\u1EC7nh m\u1EDBi l\u1EA5y quy c\xE1ch m\u1EB7c \u0111\u1ECBnh; ph\u1EA7n m\u1EC1m t\u1EF1 \u0111\u1ED5i b\u1ED9 \u2194 h\u1ED9p."],
          checklist: ["Kh\xF4ng l\xE0m tr\xF2n b\u1ED9 l\u1EBB th\xE0nh h\u1ED9p."],
          conditions: [],
          related: ["lenh-sx", "ban-thanh-pham", "nhap-tp"],
          ui_terms: ["Th\xEAm quy c\xE1ch"]
        }),
        G("HD-03-06", "dm-quy-chuan", "03", "Quy chu\u1EA9n s\u1EA3n ph\u1EA9m", {
          roles: ["ky_thuat", "qc", "giam_doc", "quan_ly_xuong"],
          purpose: "Ti\xEAu ch\xED k\u1EF9 thu\u1EADt v\xE0 ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng theo phi\xEAn b\u1EA3n.",
          steps: ["M\u1EDF 03 \u2192 Quy chu\u1EA9n s\u1EA3n ph\u1EA9m.", 'Ch\u1ECDn th\xE0nh ph\u1EA9m, nh\u1EADp t\u1EEBng ti\xEAu ch\xED (gi\xE1 tr\u1ECB chu\u1EA9n, dung sai, c\xE1ch ki\u1EC3m) \u2192 "L\u1EADp phi\xEAn b\u1EA3n quy chu\u1EA9n".', 'Gi\xE1m \u0111\u1ED1c b\u1EA5m "Duy\u1EC7t phi\xEAn b\u1EA3n n\xE0y".'],
          before: [],
          after: ["QC d\xF9ng quy chu\u1EA9n \u0111ang \xE1p d\u1EE5ng khi nghi\u1EC7m thu."],
          checklist: [],
          conditions: ["Ng\u01B0\u1EDDi l\u1EADp kh\xE1c ng\u01B0\u1EDDi duy\u1EC7t."],
          related: ["bao-cao-sl"],
          ui_terms: ["L\u1EADp phi\xEAn b\u1EA3n quy chu\u1EA9n", "Duy\u1EC7t phi\xEAn b\u1EA3n n\xE0y"]
        }),
        G("HD-03-07", "dm-spm", "03", "Ph\xE1t tri\u1EC3n s\u1EA3n ph\u1EA9m m\u1EDBi", {
          roles: ["ky_thuat", "quan_ly_xuong", "giam_doc"],
          purpose: "Theo d\xF5i s\u1EA3n ph\u1EA9m m\u1EDBi t\u1EEB \xFD t\u01B0\u1EDFng, l\xE0m m\u1EABu, th\u1EED nghi\u1EC7m, ch\u1EDD duy\u1EC7t \u0111\u1EBFn chuy\u1EC3n s\u1EA3n xu\u1EA5t.",
          steps: ['M\u1EDF 03 \u2192 Ph\xE1t tri\u1EC3n s\u1EA3n ph\u1EA9m m\u1EDBi, nh\u1EADp t\xEAn, nh\xF3m, h\u1EA1n \u2192 "T\u1EA1o d\u1EF1 \xE1n".', "B\u1EA5m n\xFAt b\u01B0\u1EDBc k\u1EBF ti\u1EBFp; d\u1EEBng ho\u1EB7c quay l\u1EA1i ph\u1EA3i ghi l\xFD do.", "Chuy\u1EC3n s\u1EA3n xu\u1EA5t: Gi\xE1m \u0111\u1ED1c nh\u1EADp m\xE3 th\xE0nh ph\u1EA9m \u0111\xE3 c\xF3 BOM duy\u1EC7t."],
          before: [],
          after: ["L\u1EADp k\u1EBF ho\u1EA1ch s\u1EA3n xu\u1EA5t th\u1EED nghi\u1EC7m."],
          checklist: [],
          conditions: ["Ng\u01B0\u1EDDi l\u1EADp d\u1EF1 \xE1n kh\xF4ng t\u1EF1 duy\u1EC7t chuy\u1EC3n s\u1EA3n xu\u1EA5t."],
          related: ["dm-tp", "san-pham", "ke-hoach"],
          ui_terms: ["T\u1EA1o d\u1EF1 \xE1n"]
        }),
        // ---------------- 04 / 05 / 06 ----------------
        G("HD-04-01", "kho", "04", "T\u1ED3n kho & phi\u1EBFu kho", {
          roles: ["kho", "nhan_vien", "quan_ly_xuong", "ke_toan"],
          gv: 2,
          change: "V2.12 \u0111\u1EE3t 2: ghi m\xE3 l\xF4 v\u1EADt t\u01B0, s\u1ED1 phi\u1EBFu gi\u1EA5y; phi\u1EBFu nh\u1EADp mua / chuy\u1EC3n n\u1ED9i b\u1ED9 / OEM t\u1EA1o l\xF4 ch\u1EDD ki\u1EC3m tra \u0111\u1EA7u v\xE0o",
          purpose: "L\u1EADp phi\u1EBFu nh\u1EADp / xu\u1EA5t, k\xFD nh\u1EADn, x\u1EED l\xFD ch\xEAnh l\u1EC7ch; xem t\u1ED3n v\u1EADt t\u01B0 v\xE0 t\u1ED3n th\xE0nh ph\u1EA9m.",
          steps: ["M\u1EDF 04 \u2192 T\u1ED3n kho & phi\u1EBFu kho.", 'Th\u1EE7 kho: "L\u1EADp phi\u1EBFu kho" (nh\u1EADp / xu\u1EA5t, ng\u01B0\u1EDDi nh\u1EADn kh\xE1c ng\u01B0\u1EDDi l\u1EADp).', 'Phi\u1EBFu nh\u1EADp: ch\u1ECDn "Lo\u1EA1i nh\u1EADp kho" \u2014 t\u1ED3n \u0111\u1EA7u k\u1EF3 (m\u1ED9t l\u1EA7n), mua ngo\xE0i (ch\u1ECDn nh\xE0 cung c\u1EA5p, v\u1EADt t\u01B0 ch\u1EC9 c\xF2n m\xE3 h\xE0ng / size \u0111\xE3 li\xEAn k\u1EBFt v\u1EDBi nh\xE0 cung c\u1EA5p; ghi s\u1ED1 h\xF3a \u0111\u01A1n / \u0111\u01A1n mua), NVL kh\xE1ch gia c\xF4ng (ch\u1ECDn kh\xE1ch), b\xE1n th\xE0nh ph\u1EA9m t\u1EF1 s\u1EA3n xu\u1EA5t (ch\u1ECDn l\u1EC7nh). H\xE0ng t\u1EEB kho kinh doanh d\xF9ng phi\u1EBFu chuy\u1EC3n \u0111\u1ED5i \u1EDF danh m\u1EE5c NVL. T\u1EA1o danh m\u1EE5c kh\xF4ng t\u1EA1o t\u1ED3n.', 'Ng\u01B0\u1EDDi nh\u1EADn: b\u1EA5m "K\xFD nh\u1EADn" \u2014 nh\u1EADn \u0111\u1EE7 / thi\u1EBFu (ghi l\xFD do) / t\u1EEB ch\u1ED1i.', "Ch\xEAnh l\u1EC7ch: th\u1EE7 kho x\xE1c \u0111\u1ECBnh c\xF2n trong kho hay hao h\u1EE5t (ng\u01B0\u1EDDi nh\u1EADn kh\xF4ng t\u1EF1 x\u1EED l\xFD).", 'Tab "T\u1ED3n th\xE0nh ph\u1EA9m": t\u1ED3n theo phi\u1EBFu nh\u1EADp th\xE0nh ph\u1EA9m \u0111\xE3 x\xE1c nh\u1EADn, tr\u1EEB giao h\xE0ng / chuy\u1EC3n \u0111\u1ED5i.'],
          before: [],
          after: ["S\u1ED1 li\u1EC7u d\xF9ng cho nh\u1EADp xu\u1EA5t t\u1ED3n, gi\xE1 th\xE0nh, xu\u1EA5t MISA."],
          checklist: ["K\xFD nh\u1EADn \u0111\xFAng s\u1ED1 th\u1EF1c nh\u1EADn.", 'Ghi "M\xE3 l\xF4 v\u1EADt t\u01B0" in tr\xEAn h\xE0ng / h\xF3a \u0111\u01A1n.', 'Phi\u1EBFu \u0111\xE3 l\u1EADp tr\xEAn gi\u1EA5y: ghi "S\u1ED1 phi\u1EBFu gi\u1EA5y (n\u1EBFu c\xF3)" \u2014 ph\u1EA7n m\u1EC1m ch\u1EB7n nh\u1EADp l\u1EA1i c\xF9ng s\u1ED1.'],
          conditions: ["K\u1EF3 \u0111\xE3 kh\xF3a kh\xF4ng l\u1EADp / k\xFD phi\u1EBFu c\xF3 ng\xE0y trong k\u1EF3.", 'Phi\u1EBFu nh\u1EADp mua ngo\xE0i, chuy\u1EC3n t\u1EEB kho kinh doanh, v\u1EADt t\u01B0 kh\xE1ch OEM, nh\u1EADp kh\xE1c: khi k\xFD nh\u1EADn t\u1EF1 t\u1EA1o l\xF4 "ch\u1EDD ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng" \u2014 \u0111\xE3 v\xE0o t\u1ED3n nh\u01B0ng \u0111ang gi\u1EEF, ch\u01B0a c\u1EA5p ph\xE1t \u0111\u01B0\u1EE3c (04 \u2192 L\xF4 v\u1EADt t\u01B0 theo tr\u1EA1ng th\xE1i).', 'C\u1ED9t "Kh\u1EA3 d\u1EE5ng" \u0111\xE3 tr\u1EEB ph\u1EA7n \u0111ang gi\u1EEF do ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng.'],
          related: ["kho-lo", "qc-dau-vao", "cap-vat-tu", "nhap-tp", "kt-nxt", "kt-xuat-misa"],
          ui_terms: ["L\u1EADp phi\u1EBFu kho", "K\xFD nh\u1EADn", "Lo\u1EA1i nh\u1EADp kho", "M\xE3 l\xF4 v\u1EADt t\u01B0", "S\u1ED1 phi\u1EBFu gi\u1EA5y (n\u1EBFu c\xF3)"]
        }),
        G("HD-04-02", "kho-lo", "04", "L\xF4 v\u1EADt t\u01B0 theo tr\u1EA1ng th\xE1i ch\u1EA5t l\u01B0\u1EE3ng", {
          roles: ["kho", "qc", "quan_ly_xuong", "ke_toan", "giam_doc"],
          fv: "V2.12",
          change: "V2.12 \u0111\u1EE3t 2: ban h\xE0nh \u2014 l\xF4 v\u1EADt t\u01B0, tr\u1EA1ng th\xE1i ch\u1EA5t l\u01B0\u1EE3ng, x\u1EED l\xFD t\u1EEBng ph\u1EA7n",
          purpose: "Theo d\xF5i t\u1EEBng l\xF4 v\u1EADt t\u01B0 nh\u1EADp v\u1EC1: ch\u1EDD ki\u1EC3m tra, \u0111\u1EA1t (\u0111\u01B0\u1EE3c c\u1EA5p ph\xE1t), c\xE1ch ly, ch\u1EDD ki\u1EC3m tra l\u1EA1i, ch\u1EDD tr\u1EA3 nh\xE0 cung c\u1EA5p, \u0111\xE3 tr\u1EA3, lo\u1EA1i b\u1ECF, m\u1EABu th\u1EED ph\xE1 h\u1EE7y.",
          steps: [
            'M\u1EDF 04 \u2192 L\xF4 v\u1EADt t\u01B0 theo tr\u1EA1ng th\xE1i. Ch\u1ECDn th\u1EBB "C\u1EA7n x\u1EED l\xFD", "Ch\u1EDD ki\u1EC3m tra"\u2026',
            'B\u1EA5m "Chi ti\u1EBFt l\xF4" xem: ngu\u1ED3n, nh\xE0 cung c\u1EA5p / kho giao, ch\u1EE9ng t\u1EEB, m\xE3 l\xF4, \u0110VT, s\u1ED1 th\u1EF1c nh\u1EADn, ng\xE0y gi\u1EDD nh\u1EADn, ng\u01B0\u1EDDi giao v\xE0 ng\u01B0\u1EDDi nh\u1EADn, ch\u1EE7 s\u1EDF h\u1EEFu n\u1EBFu l\xE0 h\xE0ng OEM.',
            'X\u1EED l\xFD ph\u1EA7n c\xE1ch ly: "Chuy\u1EC3n ki\u1EC3m tra l\u1EA1i" (QC / kho), "\u0110\u1EC1 ngh\u1ECB tr\u1EA3 nh\xE0 cung c\u1EA5p" (QC), "Lo\u1EA1i b\u1ECF (ti\xEAu h\u1EE7y)" (ng\u01B0\u1EDDi duy\u1EC7t). Ghi s\u1ED1 l\u01B0\u1EE3ng, l\xFD do / bi\xEAn b\u1EA3n, v\u1ECB tr\xED \u0111\u1EC3 h\xE0ng.',
            'Th\u1EE7 kho tr\u1EA3 h\xE0ng xong: "\u0110\xE3 tr\u1EA3 nh\xE0 cung c\u1EA5p" \u2014 ph\u1EA7n m\u1EC1m t\u1EF1 l\u1EADp m\u1ED9t phi\u1EBFu xu\u1EA5t \u0111\xE3 x\xE1c nh\u1EADn.'
          ],
          before: ["Phi\u1EBFu nh\u1EADp \u0111\xE3 \u0111\u01B0\u1EE3c ng\u01B0\u1EDDi nh\u1EADn k\xFD (04 \u2192 T\u1ED3n kho & phi\u1EBFu kho ho\u1EB7c 09 \u2192 \u0110\u01A1n mua h\xE0ng \u2192 H\xE0ng v\u1EC1)."],
          after: ["QC l\u1EADp phi\u1EBFu BM-01 \u1EDF 05 \u2192 Ki\u1EC3m tra v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o.", "Ph\u1EA7n \u0111\u1EA1t \u0111\u01B0\u1EE3c c\u1EA5p ph\xE1t \u1EDF 02 \u2192 Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0."],
          checklist: ["H\xE0ng ch\u1EDD ki\u1EC3m tra, c\xE1ch ly, ch\u1EDD tr\u1EA3 \u0111\u1EC3 ri\xEAng v\xE0 ghi v\u1ECB tr\xED.", "Cu\u1ED1i ng\xE0y kh\xF4ng c\xF2n l\xF4 ch\u1EDD ki\u1EC3m tra qu\xE1 h\u1EA1n."],
          conditions: ["M\u1ED9t l\xF4 ch\u1EC9 nh\u1EADp kho m\u1ED9t l\u1EA7n; \u0111\u1ED5i tr\u1EA1ng th\xE1i kh\xF4ng nh\u1EADp l\u1EA1i.", "\u0110\xE3 tr\u1EA3 nh\xE0 cung c\u1EA5p, lo\u1EA1i b\u1ECF, m\u1EABu th\u1EED ph\xE1 h\u1EE7y gi\u1EA3m t\u1ED3n b\u1EB1ng m\u1ED9t phi\u1EBFu xu\u1EA5t.", "H\xE0ng chuy\u1EC3n t\u1EEB kho kinh doanh kh\xF4ng tr\u1EA3 nh\xE0 cung c\u1EA5p; h\xE0ng c\u1EE7a kh\xE1ch OEM tr\u1EA3 l\u1EA1i kh\xE1ch ch\u1EE7 s\u1EDF h\u1EEFu.", "Kh\xF4ng x\xF3a l\u1ECBch s\u1EED l\xF4."],
          related: ["kho", "qc-dau-vao", "cap-vat-tu", "kho-giao-nhan"],
          ui_terms: ["L\xF4 v\u1EADt t\u01B0 theo tr\u1EA1ng th\xE1i ch\u1EA5t l\u01B0\u1EE3ng", "Chi ti\u1EBFt l\xF4", "Chuy\u1EC3n ki\u1EC3m tra l\u1EA1i", "\u0110\u1EC1 ngh\u1ECB tr\u1EA3 nh\xE0 cung c\u1EA5p", "\u0110\xE3 tr\u1EA3 nh\xE0 cung c\u1EA5p", "Lo\u1EA1i b\u1ECF (ti\xEAu h\u1EE7y)"]
        }),
        G("HD-04-03", "kho-giao-nhan", "04", "Giao nh\u1EADn v\u1EADt t\u01B0 (BM-01A, BM-02)", {
          roles: ["kho", "quan_ly_xuong", "ke_toan"],
          fv: "V2.12",
          change: "V2.12 \u0111\u1EE3t 2: ban h\xE0nh \u2014 tra c\u1EE9u ch\u1EE9ng t\u1EEB giao nh\u1EADn t\u1EEB ph\xE2n h\u1EC7 04",
          purpose: "Xem v\xE0 \u0111\u1ED1i chi\u1EBFu ch\u1EE9ng t\u1EEB giao nh\u1EADn v\u1EADt t\u01B0: kho \u2192 qu\u1EA3n l\xFD nh\xF3m s\u1EA3n xu\u1EA5t (BM-01A) \u2192 nh\xE2n vi\xEAn (BM-02), k\xE8m m\xE3 l\xF4 \u0111\xE3 c\u1EA5p.",
          steps: ["M\u1EDF 04 \u2192 Giao nh\u1EADn v\u1EADt t\u01B0.", "\u0110\u1ED1i chi\u1EBFu t\u1EEBng y\xEAu c\u1EA7u: v\u1EADt t\u01B0, m\xE3 l\xF4, s\u1ED1 y\xEAu c\u1EA7u \u2192 s\u1ED1 th\u1EF1c nh\u1EADn, tr\u1EA1ng th\xE1i.", "L\u1EADp y\xEAu c\u1EA7u / giao v\u1EADt t\u01B0 v\u1EABn l\xE0m \u1EDF 02 \u2192 Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0 (kh\xF4ng l\u1EADp l\u1EA1i \u1EDF \u0111\xE2y)."],
          before: ["L\u1EC7nh s\u1EA3n xu\u1EA5t \u0111\xE3 duy\u1EC7t, c\xF3 y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0."],
          after: ["Ng\u01B0\u1EDDi nh\u1EADn k\xFD s\u1ED1 th\u1EF1c nh\u1EADn; v\u1EADt t\u01B0 chuy\u1EC3n tr\xE1ch nhi\u1EC7m gi\u1EEF, ch\u01B0a ph\u1EA3i ti\xEAu hao."],
          checklist: ["Phi\u1EBFu giao c\xF3 m\xE3 l\xF4 \u0111\u1EA1t ch\u1EA5t l\u01B0\u1EE3ng."],
          conditions: ["M\u1ED9t ch\u1EE9ng t\u1EEB, m\u1ED9t ngu\u1ED3n d\u1EEF li\u1EC7u: m\xE0n h\xECnh n\xE0y ch\u1EC9 xem.", "BM-02 (qu\u1EA3n l\xFD nh\xF3m c\u1EA5p cho t\u1EEBng nh\xE2n vi\xEAn) tri\u1EC3n khai \u1EDF \u0111\u1EE3t 3."],
          related: ["cap-vat-tu", "kho-lo", "kho"],
          ui_terms: ["Giao nh\u1EADn v\u1EADt t\u01B0: kho \u2192 qu\u1EA3n l\xFD nh\xF3m \u2192 nh\xE2n vi\xEAn"]
        }),
        G("HD-05-01", "qc-dau-vao", "05", "Ki\u1EC3m tra v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o (BM-01)", {
          roles: ["qc", "kho", "giam_doc", "truong_phong"],
          fv: "V2.12",
          gv: 2,
          change: "V2.12 \u0111\u1EE3t 2: phi\u1EBFu BM-01 \u0111i\u1EC7n t\u1EED \u2014 k\u1EBFt qu\u1EA3 theo ti\xEAu chu\u1EA9n, m\u1EABu th\u1EED ph\xE1 h\u1EE7y, x\u1EED l\xFD t\u1EEBng ph\u1EA7n, ph\xEA duy\u1EC7t, in phi\u1EBFu",
          purpose: "Ng\u01B0\u1EDDi ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng (QC) ki\u1EC3m tra t\u1EEBng l\xF4 v\u1EADt t\u01B0 nh\u1EADp v\u1EC1 theo ti\xEAu chu\u1EA9n \u0111\xE3 duy\u1EC7t; ch\u1EC9 ph\u1EA7n \u0111\u1EA1t m\u1EDBi \u0111\u01B0\u1EE3c c\u1EA5p ph\xE1t s\u1EA3n xu\u1EA5t.",
          steps: [
            "M\u1EDF 05 \u2192 Ki\u1EC3m tra v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o (BM-01). Khung tr\xEAn l\xE0 c\xE1c l\xF4 ch\u1EDD ki\u1EC3m tra.",
            'QC b\u1EA5m "L\u1EADp phi\u1EBFu BM-01": ph\u1EA7n m\u1EC1m t\u1EF1 l\u1EA5y v\u1EADt t\u01B0, nh\xE0 cung c\u1EA5p, m\xE3 l\xF4, s\u1ED1 l\u01B0\u1EE3ng, ti\xEAu chu\u1EA9n. Nh\u1EADp s\u1ED1 \u0111o (ph\u1EA7n m\u1EC1m t\u1EF1 \u0111\xE1nh gi\xE1 n\u1EBFu c\xF3 gi\u1EDBi h\u1EA1n) ho\u1EB7c ch\u1ECDn \u0110\u1EA1t / Kh\xF4ng \u0111\u1EA1t / K/A cho t\u1EEBng ti\xEAu ch\xED.',
            "Ghi s\u1ED1 m\u1EABu ki\u1EC3m, m\u1EABu th\u1EED ph\xE1 h\u1EE7y; ph\xE2n lo\u1EA1i s\u1ED1 l\u01B0\u1EE3ng: \u0111\u1EA1t, c\xE1ch ly, ch\u1EDD tr\u1EA3 nh\xE0 cung c\u1EA5p, lo\u1EA1i b\u1ECF (t\u1ED5ng ph\u1EA3i b\u1EB1ng s\u1ED1 \u0111ang ki\u1EC3m). \u0110\xEDnh k\xE8m \u1EA3nh, video, s\u1ED1 li\u1EC7u \u0111o n\u1EBFu c\xF3. Phi\u1EBFu \u0111\xE3 l\u1EADp tr\xEAn gi\u1EA5y: ghi s\u1ED1 phi\u1EBFu gi\u1EA5y.",
            'B\u1EA5m "L\u01B0u phi\u1EBFu BM-01" \u2192 phi\u1EBFu ch\u1EDD ph\xEA duy\u1EC7t.',
            'Ng\u01B0\u1EDDi ph\xEA duy\u1EC7t (gi\xE1m \u0111\u1ED1c / tr\u01B0\u1EDFng b\u1ED9 ph\u1EADn, kh\xE1c ng\u01B0\u1EDDi ki\u1EC3m tra) b\u1EA5m "Duy\u1EC7t" ho\u1EB7c "Tr\u1EA3 l\u1EA1i" (ghi l\xFD do). Khi duy\u1EC7t, l\xF4 \u0111\u1ED5i tr\u1EA1ng th\xE1i.',
            'B\u1EA5m "Xem / in" \u2192 "In phi\u1EBFu c\xF3 s\u1ED1 li\u1EC7u" \u0111\u1EC3 in phi\u1EBFu c\xF3 ch\u1EEF k\xFD.'
          ],
          before: ["Th\u1EE7 kho \u0111\xE3 k\xFD nh\u1EADn phi\u1EBFu nh\u1EADp (l\xF4 \u1EDF tr\u1EA1ng th\xE1i ch\u1EDD ki\u1EC3m tra).", "C\xF3 ti\xEAu chu\u1EA9n ki\u1EC3m tra \u0111\xE3 duy\u1EC7t cho nh\xF3m / m\xE3 v\u1EADt t\u01B0 (05 \u2192 Ti\xEAu chu\u1EA9n ki\u1EC3m tra v\u1EADt t\u01B0)."],
          after: ["Ph\u1EA7n \u0111\u1EA1t \u0111\u01B0\u1EE3c c\u1EA5p ph\xE1t (02 \u2192 Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0).", "Ph\u1EA7n c\xE1ch ly / ch\u1EDD tr\u1EA3 x\u1EED l\xFD \u1EDF 04 \u2192 L\xF4 v\u1EADt t\u01B0 theo tr\u1EA1ng th\xE1i."],
          checklist: ["\u0110\xFAng ti\xEAu chu\u1EA9n v\xE0 phi\xEAn b\u1EA3n \u0111ang \xE1p d\u1EE5ng.", "M\u1EABu \u0111\u1EA1t + m\u1EABu l\u1ED7i = m\u1EABu ki\u1EC3m; m\u1EABu ph\xE1 h\u1EE7y ghi ri\xEAng.", "H\xE0ng ch\u01B0a \u0111\u1EA1t \u0111\u1EC3 ri\xEAng, ghi v\u1ECB tr\xED."],
          conditions: ["Ch\u1EC9 vai tr\xF2 QC l\u1EADp phi\u1EBFu; ng\u01B0\u1EDDi k\xFD nh\u1EADn h\xE0ng kh\xF4ng t\u1EF1 ki\u1EC3m tra l\xF4 \u0111\xF3.", "Ng\u01B0\u1EDDi ki\u1EC3m tra kh\xF4ng t\u1EF1 ph\xEA duy\u1EC7t.", "K\u1EBFt lu\u1EADn kh\xE1c k\u1EBFt qu\u1EA3 t\u1EEBng ti\xEAu ch\xED ph\u1EA3i ghi l\xFD do.", "M\u1EABu th\u1EED ph\xE1 h\u1EE7y gi\u1EA3m t\u1ED3n m\u1ED9t l\u1EA7n, kh\xF4ng ph\u1EA3i l\u1ED7i nh\xE0 cung c\u1EA5p, kh\xF4ng t\xEDnh l\xE0 l\u1ED7i c\u1EE7a nh\xE2n vi\xEAn.", "K\u1EBFt qu\u1EA3 c\xF2n hi\u1EC7u l\u1EF1c th\xEC kh\xF4ng ph\u1EA3i ki\u1EC3m l\u1EA1i khi c\u1EA5p ph\xE1t nhi\u1EC1u l\u1EA7n; h\u1EBFt hi\u1EC7u l\u1EF1c th\xEC t\u1EA1m d\u1EEBng c\u1EA5p ph\xE1t \u0111\u1EBFn khi ki\u1EC3m l\u1EA1i.", "S\u1ED1 phi\u1EBFu gi\u1EA5y \u0111\xE3 nh\u1EADp ERP kh\xF4ng nh\u1EADp l\u1EA1i \u0111\u01B0\u1EE3c."],
          related: ["kho-lo", "qc-tieu-chuan", "kho", "cap-vat-tu", "canh-bao"],
          ui_terms: ["L\u1EADp phi\u1EBFu BM-01", "L\u01B0u phi\u1EBFu BM-01", "Duy\u1EC7t", "Tr\u1EA3 l\u1EA1i", "Xem / in", "In phi\u1EBFu c\xF3 s\u1ED1 li\u1EC7u", "Ki\u1EC3m tra l\u1EA1i"]
        }),
        G("HD-05-02", "qc-tieu-chuan", "05", "Ti\xEAu chu\u1EA9n ki\u1EC3m tra v\u1EADt t\u01B0", {
          roles: ["qc", "giam_doc", "truong_phong", "quan_tri"],
          fv: "V2.12",
          change: "V2.12 \u0111\u1EE3t 2: ban h\xE0nh \u2014 ti\xEAu ch\xED ri\xEAng theo nh\xF3m / m\xE3 v\u1EADt t\u01B0, c\xF3 phi\xEAn b\u1EA3n",
          purpose: "L\u1EADp b\u1ED9 ti\xEAu ch\xED ki\u1EC3m tra ri\xEAng cho t\u1EEBng nh\xF3m ho\u1EB7c m\xE3 v\u1EADt t\u01B0: l\u01B0\u1EE1i c\xE2u, d\xE2y th\u1EBBo, h\u1ED9p v\xE0 tem nh\xE3n, v\u1EADt t\u01B0 ph\u1EE5.",
          steps: ["M\u1EDF 05 \u2192 Ti\xEAu chu\u1EA9n ki\u1EC3m tra v\u1EADt t\u01B0.", 'B\u1EA5m "+ L\u1EADp ti\xEAu chu\u1EA9n / phi\xEAn b\u1EA3n m\u1EDBi". Ch\u1ECDn ti\xEAu chu\u1EA9n c\u0169 \u0111\u1EC3 l\u1EADp phi\xEAn b\u1EA3n m\u1EDBi, ho\u1EB7c ti\xEAu chu\u1EA9n m\u1EDBi.', "Ch\u1ECDn \xE1p d\u1EE5ng theo nh\xF3m v\u1EADt t\u01B0 ho\u1EB7c ri\xEAng m\u1ED9t m\xE3; th\xEAm ti\xEAu ch\xED, ph\u01B0\u01A1ng ph\xE1p, \u0111\u01A1n v\u1ECB, gi\u1EDBi h\u1EA1n t\u1ED1i thi\u1EC3u / t\u1ED1i \u0111a (\u0111\u1EC3 tr\u1ED1ng n\u1EBFu \u0111\xE1nh gi\xE1 theo m\u1EABu chu\u1EA9n).", 'Ghi c\xE1ch l\u1EA5y m\u1EABu, s\u1ED1 m\u1EABu t\u1ED1i thi\u1EC3u, hi\u1EC7u l\u1EF1c k\u1EBFt qu\u1EA3 (ng\xE0y); "G\u1EEDi duy\u1EC7t ti\xEAu chu\u1EA9n".', "Ng\u01B0\u1EDDi kh\xE1c duy\u1EC7t m\u1EDBi \xE1p d\u1EE5ng; phi\xEAn b\u1EA3n c\u0169 gi\u1EEF l\xE0m l\u1ECBch s\u1EED."],
          before: [],
          after: ["Phi\u1EBFu BM-01 m\u1EDBi d\xF9ng ti\xEAu chu\u1EA9n \u0111\xE3 duy\u1EC7t."],
          checklist: ["Gi\u1EDBi h\u1EA1n s\u1ED1 \u0111o l\u1EA5y t\u1EEB ti\xEAu chu\u1EA9n k\u1EF9 thu\u1EADt \u0111\u01B0\u1EE3c c\xF4ng ty duy\u1EC7t; s\u1ED1 li\u1EC7u m\u1EABu ch\u1EC9 \u0111\u1EC3 minh h\u1ECDa."],
          conditions: ["Ti\xEAu chu\u1EA9n ri\xEAng c\u1EE7a m\xE3 v\u1EADt t\u01B0 \u0111\u01B0\u1EE3c \u01B0u ti\xEAn h\u01A1n ti\xEAu chu\u1EA9n c\u1EE7a nh\xF3m.", "Ng\u01B0\u1EDDi l\u1EADp kh\xF4ng t\u1EF1 duy\u1EC7t."],
          related: ["qc-dau-vao", "dm-nvl", "dm-quy-chuan"],
          ui_terms: ["+ L\u1EADp ti\xEAu chu\u1EA9n / phi\xEAn b\u1EA3n m\u1EDBi", "G\u1EEDi duy\u1EC7t ti\xEAu chu\u1EA9n", "Kh\xF4ng duy\u1EC7t"]
        }),
        G("HD-05-03", "qc-thong-so", "05", "Th\xF4ng s\u1ED1 ki\u1EC3m so\xE1t", {
          roles: ["giam_doc", "quan_ly_xuong", "qc", "truong_phong"],
          fv: "V2.12",
          change: "V2.12 \u0111\u1EE3t 2: ban h\xE0nh \u2014 ng\u01B0\u1EE1ng c\u1EA3nh b\xE1o, th\xF4ng s\u1ED1 qu\u1EA3n l\xFD c\xE0i \u0111\u1EB7t \u0111\u01B0\u1EE3c, gi\xE1m \u0111\u1ED1c duy\u1EC7t",
          purpose: "C\xE0i \u0111\u1EB7t ng\u01B0\u1EE1ng l\u1ED7i, th\u1EDDi \u0111i\u1EC3m \u0111\u1ED1i chi\u1EBFu v\u1EADt t\u01B0, s\u1ED1 ng\xE0y c\u1EA3nh b\xE1o\u2026 theo to\xE0n c\xF4ng ty, nh\xF3m s\u1EA3n xu\u1EA5t, m\xE3 s\u1EA3n ph\u1EA9m ho\u1EB7c m\xE3 v\u1EADt t\u01B0 \u2014 kh\xF4ng c\u1ED1 \u0111\u1ECBnh trong ph\u1EA7n m\u1EC1m.",
          steps: ["M\u1EDF 05 \u2192 Th\xF4ng s\u1ED1 ki\u1EC3m so\xE1t.", 'B\u1EA5m "+ \u0110\u1EC1 xu\u1EA5t th\xF4ng s\u1ED1": ch\u1ECDn th\xF4ng s\u1ED1, ph\u1EA1m vi, gi\xE1 tr\u1ECB, ng\xE0y hi\u1EC7u l\u1EF1c, c\u0103n c\u1EE9.', 'Gi\xE1m \u0111\u1ED1c (kh\xE1c ng\u01B0\u1EDDi \u0111\u1EC1 xu\u1EA5t) b\u1EA5m "Duy\u1EC7t" ho\u1EB7c "Kh\xF4ng duy\u1EC7t". Ch\u1EC9 th\xF4ng s\u1ED1 \u0111\xE3 duy\u1EC7t m\u1EDBi \u0111\u01B0\u1EE3c \xE1p d\u1EE5ng.'],
          before: [],
          after: ["C\u1EA3nh b\xE1o d\xF9ng ng\u01B0\u1EE1ng \u0111\xE3 duy\u1EC7t (v\xED d\u1EE5: b\u1ED9 l\u1EBB t\u1ED3n l\xE2u)."],
          checklist: ["Th\xF4ng s\u1ED1 m\u1EDBi thay th\u1EBF th\xF4ng s\u1ED1 c\u0169 c\xF9ng ph\u1EA1m vi; th\xF4ng s\u1ED1 c\u0169 gi\u1EEF l\u1ECBch s\u1EED."],
          conditions: ["Ph\xE2n bi\u1EC7t t\u1EF7 l\u1EC7 l\u1ED7i v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o, l\u1ED7i s\u1EA3n xu\u1EA5t l\u1EA7n \u0111\u1EA7u v\xE0 k\u1EBFt qu\u1EA3 sau s\u1EEDa ch\u1EEFa.", "M\u1EABu th\u1EED ph\xE1 h\u1EE7y kh\xF4ng t\xEDnh l\xE0 l\u1ED7i thao t\xE1c c\u1EE7a nh\xE2n vi\xEAn.", "Kh\xF4ng t\u1EF1 \u0111\u1ED9ng tr\u1EEB ti\u1EC1n c\xF4ng khi c\xF3 ch\xEAnh l\u1EC7ch ho\u1EB7c h\xE0ng l\u1ED7i."],
          related: ["canh-bao", "qc-dau-vao", "ban-thanh-pham"],
          ui_terms: ["+ \u0110\u1EC1 xu\u1EA5t th\xF4ng s\u1ED1", "G\u1EEDi duy\u1EC7t"]
        }),
        G("HD-06-01", "may-moc", "06", "K\u1EF9 thu\u1EADt & m\xE1y m\xF3c", {
          roles: ["ky_thuat", "quan_ly_xuong"],
          purpose: "Quy tr\xECnh, SOP, b\u1EA3o tr\xEC m\xE1y.",
          steps: ["M\xE1y m\xF3c v\xE0 \u0111\u1ECBnh m\u1EE9c ca khai b\xE1o t\u1EA1i 12 \u2192 Danh m\u1EE5c n\u1EC1n v\xE0 nh\xF3m s\u1EA3n xu\u1EA5t."],
          before: [],
          after: [],
          checklist: [],
          conditions: [],
          related: [],
          ui_terms: [],
          incomplete: "M\xE0n h\xECnh ri\xEAng c\u1EE7a nh\xF3m 06 ch\u01B0a tri\u1EC3n khai."
        }),
        // ---------------- 07. Nhân sự & Đào tạo ----------------
        G("HD-07-01", "giao-viec", "07", "Nh\xE2n vi\xEAn & giao vi\u1EC7c", { roles: ALL, purpose: "Nh\u1EADn v\xE0 k\xFD nh\u1EADn nhi\u1EC7m v\u1EE5 \u0111\u01B0\u1EE3c giao.", steps: ["M\u1EDF 07 \u2192 Nh\xE2n vi\xEAn & giao vi\u1EC7c.", 'B\u1EA5m "K\xFD nh\u1EADn" nhi\u1EC7m v\u1EE5 c\u1EE7a m\xECnh (ch\u1EC9 ng\u01B0\u1EDDi nh\u1EADn \u0111\u01B0\u1EE3c k\xFD).'], before: [], after: [], checklist: [], conditions: [], related: ["phan-cong"], ui_terms: ["K\xFD nh\u1EADn"] }),
        G("HD-07-02", "huong-dan", "07", "Trung t\xE2m h\u01B0\u1EDBng d\u1EABn s\u1EED d\u1EE5ng", {
          roles: ALL,
          fv: "V2.9",
          purpose: "Tra c\u1EE9u to\xE0n b\u1ED9 h\u01B0\u1EDBng d\u1EABn hi\u1EC7n h\xE0nh theo nh\xF3m, m\xE0n h\xECnh, v\u1ECB tr\xED; xem l\u1ECBch s\u1EED phi\xEAn b\u1EA3n.",
          steps: ["M\u1EDF 07 \u2192 Trung t\xE2m h\u01B0\u1EDBng d\u1EABn, g\xF5 t\u1EEB kh\xF3a ho\u1EB7c l\u1ECDc theo nh\xF3m / v\u1ECB tr\xED.", 'B\u1EA5m t\xEAn h\u01B0\u1EDBng d\u1EABn \u0111\u1EC3 xem; b\u1EA5m "M\u1EDF m\xE0n h\xECnh" \u0111\u1EC3 \u0111i t\u1EDBi \u0111\xFAng m\xE0n h\xECnh.', 'Tr\xEAn m\u1ECDi m\xE0n h\xECnh: b\u1EA5m n\xFAt "? H\u01B0\u1EDBng d\u1EABn" \u1EDF g\xF3c tr\xEAn \u0111\u1EC3 xem h\u01B0\u1EDBng d\u1EABn c\u1EE7a m\xE0n h\xECnh \u0111\xF3.', 'Ng\u01B0\u1EDDi c\xF3 quy\u1EC1n: "C\u1EADp nh\u1EADt h\u01B0\u1EDBng d\u1EABn" t\u1EA1o phi\xEAn b\u1EA3n m\u1EDBi; ng\u01B0\u1EDDi kh\xE1c "X\xE1c nh\u1EADn \u0111\xE3 ki\u1EC3m tra"; "Kh\xF4i ph\u1EE5c" phi\xEAn b\u1EA3n c\u0169 khi c\u1EA7n.'],
          before: [],
          after: [],
          checklist: ['H\u01B0\u1EDBng d\u1EABn "ch\u1EDD ki\u1EC3m tra" v\u1EABn l\xE0 b\u1EA3n hi\u1EC7n h\xE0nh nh\u01B0ng c\u1EA7n qu\u1EA3n l\xFD x\xE1c nh\u1EADn.'],
          conditions: ["Kh\xF4ng x\xF3a phi\xEAn b\u1EA3n c\u0169; kh\xF4i ph\u1EE5c t\u1EA1o phi\xEAn b\u1EA3n m\u1EDBi."],
          related: ["huong-dan-vi-tri", "dao-tao", "thong-bao-thay-doi"],
          ui_terms: ["M\u1EDF m\xE0n h\xECnh", "? H\u01B0\u1EDBng d\u1EABn", "C\u1EADp nh\u1EADt h\u01B0\u1EDBng d\u1EABn", "X\xE1c nh\u1EADn \u0111\xE3 ki\u1EC3m tra", "Kh\xF4i ph\u1EE5c"]
        }),
        G("HD-07-03", "huong-dan-vi-tri", "07", "H\u01B0\u1EDBng d\u1EABn theo v\u1ECB tr\xED", {
          roles: ALL,
          fv: "V2.9",
          purpose: "Vi\u1EC7c h\u1EB1ng ng\xE0y, checklist v\xE0 c\xE1c m\xE0n h\xECnh c\u1EA7n d\xF9ng c\u1EE7a t\u1EEBng v\u1ECB tr\xED.",
          steps: ["M\u1EDF 07 \u2192 H\u01B0\u1EDBng d\u1EABn theo v\u1ECB tr\xED, ch\u1ECDn v\u1ECB tr\xED (m\u1EB7c \u0111\u1ECBnh l\xE0 vai tr\xF2 \u0111ang d\xF9ng).", "L\xE0m theo checklist \u0111\u1EA7u ca / trong ca / cu\u1ED1i ca; b\u1EA5m t\u1EEBng m\xE0n h\xECnh \u0111\u1EC3 m\u1EDF h\u01B0\u1EDBng d\u1EABn chi ti\u1EBFt."],
          before: [],
          after: [],
          checklist: [],
          conditions: [],
          related: ["huong-dan", "dao-tao"],
          ui_terms: ["H\u01B0\u1EDBng d\u1EABn theo v\u1ECB tr\xED"]
        }),
        G("HD-07-04", "thong-bao-thay-doi", "07", "Th\xF4ng b\xE1o thay \u0111\u1ED5i & x\xE1c nh\u1EADn", {
          roles: ALL,
          fv: "V2.9",
          purpose: "Nh\u1EADn th\xF4ng b\xE1o khi ch\u1EE9c n\u0103ng thay \u0111\u1ED5i; x\xE1c nh\u1EADn \u0111\xE3 \u0111\u1ECDc v\xE0 hi\u1EC3u; l\xE0m b\xE0i ki\u1EC3m tra khi \u0111\u01B0\u1EE3c y\xEAu c\u1EA7u.",
          steps: ["M\u1EDF 07 \u2192 Th\xF4ng b\xE1o thay \u0111\u1ED5i (s\u1ED1 ch\u01B0a \u0111\u1ECDc hi\u1EC7n tr\xEAn \u0111\u1EA7u trang).", '\u0110\u1ECDc "Tr\u01B0\u1EDBc \u0111\xE2y", "T\u1EEB nay", "C\xE1ch l\xE0m", ng\xE0y \xE1p d\u1EE5ng; b\u1EA5m "Xem h\u01B0\u1EDBng d\u1EABn m\u1EDBi".', 'B\u1EA5m "T\xF4i \u0111\xE3 \u0111\u1ECDc v\xE0 hi\u1EC3u".', 'Th\xF4ng b\xE1o c\xF3 ki\u1EC3m tra: b\u1EA5m "L\xE0m b\xE0i ki\u1EC3m tra", tr\u1EA3 l\u1EDDi \u0111\xFAng h\u1EBFt m\u1EDBi "\u0110\u1EA1t ki\u1EC3m tra".', 'Qu\u1EA3n l\xFD: xem ti\u1EBFn \u0111\u1ED9 x\xE1c nh\u1EADn t\u1EEBng ng\u01B0\u1EDDi; b\u1EA5m "Y\xEAu c\u1EA7u h\u1ECDc l\u1EA1i" khi c\u1EA7n.'],
          before: [],
          after: [],
          checklist: ["\u0110\u1ECDc th\xF4ng b\xE1o trong ng\xE0y \xE1p d\u1EE5ng."],
          conditions: ['B\u1EA5m "\u0111\xE3 \u0111\u1ECDc" kh\xF4ng \u0111\u1ED3ng ngh\u0129a \u0111\xE3 th\xE0nh th\u1EA1o; k\u1EBFt qu\u1EA3 ki\u1EC3m tra ghi ri\xEAng.'],
          related: ["huong-dan"],
          ui_terms: ["Xem h\u01B0\u1EDBng d\u1EABn m\u1EDBi", "T\xF4i \u0111\xE3 \u0111\u1ECDc v\xE0 hi\u1EC3u", "L\xE0m b\xE0i ki\u1EC3m tra", "Y\xEAu c\u1EA7u h\u1ECDc l\u1EA1i"]
        }),
        G("HD-07-05", "dao-tao", "07", "T\xE0i li\u1EC7u \u0111\xE0o t\u1EA1o", {
          roles: ALL,
          fv: "V2.9",
          purpose: "T\xE0i li\u1EC7u \u0111\xE0o t\u1EA1o theo v\u1ECB tr\xED, gh\xE9p t\u1EEB c\xE1c h\u01B0\u1EDBng d\u1EABn hi\u1EC7n h\xE0nh; in ho\u1EB7c l\u01B0u PDF.",
          steps: ["M\u1EDF 07 \u2192 T\xE0i li\u1EC7u \u0111\xE0o t\u1EA1o, ch\u1ECDn v\u1ECB tr\xED.", 'B\u1EA5m "In / l\u01B0u PDF" \u0111\u1EC3 in ho\u1EB7c g\u1EEDi cho nh\xE2n vi\xEAn m\u1EDBi.'],
          before: [],
          after: [],
          checklist: ["In l\u1EA1i t\xE0i li\u1EC7u sau m\u1ED7i l\u1EA7n c\xF3 th\xF4ng b\xE1o thay \u0111\u1ED5i."],
          conditions: ["T\xE0i li\u1EC7u lu\xF4n l\u1EA5y phi\xEAn b\u1EA3n h\u01B0\u1EDBng d\u1EABn hi\u1EC7n h\xE0nh."],
          related: ["huong-dan", "huong-dan-vi-tri"],
          ui_terms: ["In / l\u01B0u PDF"]
        }),
        // ---------------- 08 ----------------
        G("HD-08-01", "san-luong", "08", "S\u1EA3n l\u01B0\u1EE3ng & ti\u1EC1n c\xF4ng", {
          roles: ["nhan_vien", "quan_ly_xuong", "giam_doc", "ke_toan"],
          gv: 2,
          change: "V2.7 b\u1EA3n ch\u1ED1t: 900\u0111/b\u1ED9 \u0111\u1EA1t QC, \u0111\xE3 g\u1ED3m bu\u1ED9c th\u1EBBo, \u0111\xF3ng h\u1ED9p, d\xE1n tem; \u0111\xF3ng h\u1ED9p kh\xF4ng t\xEDnh l\u1EA7n n\u1EEFa",
          purpose: "Xem v\xE0 nghi\u1EC7m thu ti\u1EC1n c\xF4ng theo s\u1EA3n l\u01B0\u1EE3ng \u0111\u1EA1t QC; b\u1EA3ng \u0111\u01A1n gi\xE1 c\xF3 ng\xE0y hi\u1EC7u l\u1EF1c.",
          steps: ["M\u1EDF 08. S\u1EA3n l\u01B0\u1EE3ng & Ti\u1EC1n c\xF4ng.", "Nh\xE2n vi\xEAn: xem ti\u1EC1n c\xF4ng c\u1EE7a m\xECnh (\u0111\xE3 duy\u1EC7t / ch\u1EDD).", 'Qu\u1EA3n l\xFD: b\u1EA5m "Duy\u1EC7t" ho\u1EB7c "Ch\u01B0a duy\u1EC7t" (ghi l\xFD do) t\u1EEBng d\xF2ng.', '\u0110\u1ED5i \u0111\u01A1n gi\xE1: nh\u1EADp nh\xF3m, c\xF4ng \u0111o\u1EA1n, \u0111\u01A1n gi\xE1, "Hi\u1EC7u l\u1EF1c t\u1EEB" \u2192 "\u0110\u1EC1 xu\u1EA5t \u0111\u01A1n gi\xE1"; ng\u01B0\u1EDDi kh\xE1c duy\u1EC7t.'],
          before: ["B\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng \u0111\xE3 \u0111\u01B0\u1EE3c nghi\u1EC7m thu."],
          after: ["Ti\u1EC1n c\xF4ng \u0111\xE3 duy\u1EC7t \u0111\u01B0a v\xE0o gi\xE1 th\xE0nh v\xE0 b\u1EA3ng ti\u1EC1n c\xF4ng xu\u1EA5t MISA."],
          checklist: ["B\u1ED9 l\u1EBB v\u1EABn ghi c\xF4ng ngay (3 b\u1ED9 = 2.700\u0111).", "Kh\xF4ng t\u1EF1 tr\u1EEB ti\u1EC1n khi ch\u01B0a x\xE1c minh."],
          conditions: ["Th\u1EBBo: 900\u0111/b\u1ED9 ho\xE0n thi\u1EC7n \u0111\u1EA1t QC (h\u1ED9p 10 = 9.000\u0111, h\u1ED9p 20 = 18.000\u0111).", 'Th\u1EBBo: kh\xF4ng l\u1EADp / duy\u1EC7t \u0111\u01A1n gi\xE1 "\u0110\xF3ng h\u1ED9p" ri\xEAng \u2014 ti\u1EC1n c\xF4ng 900\u0111/b\u1ED9 \u0111\xE3 g\u1ED3m \u0111\xF3ng h\u1ED9p, d\xE1n tem (V2.12).', "M\u1ED7i ch\u1EE9ng t\u1EEB ch\u1EC9 ghi c\xF4ng m\u1ED9t l\u1EA7n; ng\u01B0\u1EDDi l\xE0m kh\xF4ng t\u1EF1 duy\u1EC7t."],
          related: ["bao-cao-sl", "ban-thanh-pham", "gia-thanh", "kt-lenh", "kt-xuat-misa"],
          ui_terms: ["Duy\u1EC7t", "Ch\u01B0a duy\u1EC7t", "\u0110\u1EC1 xu\u1EA5t \u0111\u01A1n gi\xE1", "Hi\u1EC7u l\u1EF1c t\u1EEB"]
        }),
        // ---------------- 09. Đối tác & Gia công ----------------
        G("HD-09-01", "dt-ncc", "09", "Nh\xE0 cung c\u1EA5p", {
          roles: ["mua_hang", "ke_toan", "giam_doc", "kho"],
          gv: 3,
          fv: "V2.11",
          change: "M\u1EB7t h\xE0ng cung c\u1EA5p l\xE0 danh s\xE1ch li\xEAn k\u1EBFt m\xE3 h\xE0ng (m\u1ED7i size m\u1ED9t m\xE3), l\u01B0u ri\xEAng m\xE3 n\u1ED9i b\u1ED9 v\xE0 m\xE3 h\xE0ng NCC; r\xE0 so\xE1t t\xEAn h\xE0ng ghi chung c\u0169",
          purpose: "Danh m\u1EE5c ri\xEAng c\xE1c nh\xE0 cung c\u1EA5p h\xE0ng h\xF3a, nguy\xEAn v\u1EADt li\u1EC7u s\u1EA3n xu\u1EA5t (t\xE1ch ri\xEAng v\u1EDBi kh\xE1ch h\xE0ng). M\u1ED7i nh\xE0 cung c\u1EA5p c\xF3 danh s\xE1ch m\u1EB7t h\xE0ng li\xEAn k\u1EBFt theo m\xE3 h\xE0ng trong danh m\u1EE5c; \u0111\u01A1n mua, nh\u1EADp kho mua ngo\xE0i, c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 ch\u1EC9 d\xF9ng c\xE1c m\xE3 n\xE0y.",
          steps: [
            "M\u1EDF 09 \u2192 Nh\xE0 cung c\u1EA5p.",
            '\u0110i\u1EC1n "M\xE3 nh\xE0 cung c\u1EA5p" (VD: NCC-LUOI), "T\xEAn nh\xE0 cung c\u1EA5p", "M\xE3 s\u1ED1 thu\u1EBF nh\xE0 cung c\u1EA5p", \u0111\u1ECBa ch\u1EC9, \u0111i\u1EC7n tho\u1EA1i, ng\u01B0\u1EDDi li\xEAn h\u1EC7, "H\u1EA1n thanh to\xE1n cho nh\xE0 cung c\u1EA5p (ng\xE0y)".',
            'Ph\u1EA7n "M\u1EB7t h\xE0ng cung c\u1EA5p *": m\u1ED7i d\xF2ng ch\u1ECDn m\u1ED9t "M\xE3 h\xE0ng trong danh m\u1EE5c (\u0111\xFAng size)" (VD: LUOI-06 cho l\u01B0\u1EE1i s\u1ED1 6, LUOI-08 cho l\u01B0\u1EE1i s\u1ED1 8 \u2014 hai d\xF2ng ri\xEAng), ghi "M\xE3 h\xE0ng c\u1EE7a nh\xE0 cung c\u1EA5p", t\xEAn h\xE0ng theo nh\xE0 cung c\u1EA5p, th\u01B0\u01A1ng hi\u1EC7u h\xE0ng c\u1EE7a NCC. B\u1EA5m "+ Th\xEAm d\xF2ng" cho m\u1EB7t h\xE0ng ti\u1EBFp theo. Kh\xF4ng ghi nhi\u1EC1u m\u1EB7t h\xE0ng chung trong m\u1ED9t \xF4.',
            "Ch\u01B0a c\xF3 m\xE3 cho size \u0111\xF3: t\u1EA1o \u1EDF 03 \u2192 Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u tr\u01B0\u1EDBc (m\u1ED7i size / quy c\xE1ch m\u1ED9t m\xE3).",
            'B\u1EA5m "Th\xEAm nh\xE0 cung c\u1EA5p h\xE0ng h\xF3a, nguy\xEAn v\u1EADt li\u1EC7u s\u1EA3n xu\u1EA5t".',
            'Danh s\xE1ch ch\u1EC9 hi\u1EC7n t\xF3m t\u1EAFt m\u1EB7t h\xE0ng li\xEAn k\u1EBFt; b\u1EA5m "M\u1EB7t h\xE0ng" \u0111\u1EC3 xem \u0111\u1EE7, "Li\xEAn k\u1EBFt m\u1EB7t h\xE0ng" th\xEAm m\xE3, "S\u1EEDa m\xE3 NCC", "Ng\u1EEBng cung c\u1EA5p" (kh\xF4ng x\xF3a).',
            'R\xE0 so\xE1t d\u1EEF li\u1EC7u c\u0169: khung "T\xEAn h\xE0ng ghi chung c\u0169 c\u1EA7n r\xE0 so\xE1t" li\u1EC7t k\xEA t\u1EEBng t\xEAn h\xE0ng t\xE1ch t\u1EEB \xF4 ch\u1EEF c\u0169, c\xF3 g\u1EE3i \xFD m\xE3. B\u1EA5m "R\xE0 so\xE1t" \u2192 ch\u1ECDn \u0111\xFAng m\xE3 h\xE0ng / size, m\xE3 NCC \u2192 "Li\xEAn k\u1EBFt"; kh\xF4ng c\xF2n mua th\xEC "B\u1ECF qua" (ghi l\xFD do). \xD4 ch\u1EEF c\u0169 gi\u1EEF nguy\xEAn \u0111\u1EC3 \u0111\u1ED1i chi\u1EBFu.',
            'B\u1EA5m s\u1ED1 "Ph\u1EA3i tr\u1EA3" \u0111\u1EC3 xem t\u1EEBng ch\u1EE9ng t\u1EEB (ghi m\xE3 h\xE0ng, m\xE3 NCC).'
          ],
          fields: [
            ["M\xE3 nh\xE0 cung c\u1EA5p", "M\xE3 ng\u1EAFn kh\xF4ng d\u1EA5u, kh\xF4ng tr\xF9ng."],
            ["T\xEAn nh\xE0 cung c\u1EA5p", "T\xEAn \u0111\u1EA7y \u0111\u1EE7 theo gi\u1EA5y ph\xE9p kinh doanh."],
            ["M\xE3 s\u1ED1 thu\u1EBF nh\xE0 cung c\u1EA5p", "M\u1ED9t m\xE3 s\u1ED1 thu\u1EBF ch\u1EC9 c\xF3 m\u1ED9t h\u1ED3 s\u01A1 nh\xE0 cung c\u1EA5p."],
            ["M\xE3 h\xE0ng trong danh m\u1EE5c (\u0111\xFAng size)", "M\xE3 n\u1ED9i b\u1ED9 c\u1EE7a c\xF4ng ty \u2014 m\u1ED7i size / quy c\xE1ch m\u1ED9t m\xE3. \u0110\u01A1n mua, nh\u1EADp kho, c\xF4ng n\u1EE3 d\xF9ng m\xE3 n\xE0y."],
            ["M\xE3 h\xE0ng c\u1EE7a nh\xE0 cung c\u1EA5p", "M\xE3 in tr\xEAn b\xE1o gi\xE1, h\xF3a \u0111\u01A1n c\u1EE7a nh\xE0 cung c\u1EA5p; m\u1ED9t m\xE3 NCC ch\u1EC9 g\u1EAFn m\u1ED9t m\xE3 n\u1ED9i b\u1ED9."],
            ["Th\u01B0\u01A1ng hi\u1EC7u h\xE0ng c\u1EE7a NCC", "Th\u01B0\u01A1ng hi\u1EC7u in tr\xEAn h\xE0ng c\u1EE7a nh\xE0 cung c\u1EA5p (VD: Owner) \u2014 kh\xF4ng ph\u1EA3i th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a c\xF4ng ty."],
            ["H\u1EA1n thanh to\xE1n cho nh\xE0 cung c\u1EA5p (ng\xE0y)", "S\u1ED1 ng\xE0y c\xF4ng ty \u0111\u01B0\u1EE3c n\u1EE3."]
          ],
          example: "NCC-LUOI \xB7 C\xF4ng ty TNHH L\u01B0\u1EE1i c\xE2u Ph\u01B0\u01A1ng Nam: d\xF2ng 1 LUOI-06 \u2194 m\xE3 NCC PN-H06 (L\u01B0\u1EE1i Owner size 6); d\xF2ng 2 LUOI-08 \u2194 PN-H08 (size 8). \u0110\u1EB7t h\xE0ng size 8 th\xEC ch\u1ECDn LUOI-08 \u2014 \u0111\u01A1n mua, phi\u1EBFu nh\u1EADp, c\xF4ng n\u1EE3 \u0111\u1EC1u ghi LUOI-08 (PN-H08).",
          errors: [
            ['"Ch\u1ECDn \xEDt nh\u1EA5t m\u1ED9t m\u1EB7t h\xE0ng cung c\u1EA5p"', "Th\xEAm d\xF2ng m\u1EB7t h\xE0ng, ch\u1ECDn m\xE3 trong danh m\u1EE5c."],
            ['"M\xE3 h\xE0ng \u2026 ch\u01B0a li\xEAn k\u1EBFt v\u1EDBi nh\xE0 cung c\u1EA5p"', 'Li\xEAn k\u1EBFt m\xE3 \u0111\xF3 \u1EDF "M\u1EB7t h\xE0ng" ho\u1EB7c ch\u1ECDn \u0111\xFAng size \u0111\xE3 li\xEAn k\u1EBFt.'],
            ['"M\xE3 h\xE0ng c\u1EE7a nh\xE0 cung c\u1EA5p \u2026 \u0111\xE3 g\u1EAFn v\u1EDBi m\xE3 h\xE0ng kh\xE1c"', "M\u1ED7i size m\u1ED9t m\xE3 NCC ri\xEAng \u2014 ki\u1EC3m tra l\u1EA1i size."],
            ['"M\xE3 s\u1ED1 thu\u1EBF \u2026 \u0111\xE3 thu\u1ED9c nh\xE0 cung c\u1EA5p \u2026"', "\u0110\xE3 c\xF3 h\u1ED3 s\u01A1 \u2014 d\xF9ng h\u1ED3 s\u01A1 c\u0169, kh\xF4ng t\u1EA1o tr\xF9ng."]
          ],
          next: "L\u1EADp \u0111\u1EC1 ngh\u1ECB mua \u2192 \u0111\u01A1n mua v\u1EDBi nh\xE0 cung c\u1EA5p n\xE0y (ch\u1EC9 ch\u1ECDn \u0111\u01B0\u1EE3c m\u1EB7t h\xE0ng \u0111\xE3 li\xEAn k\u1EBFt).",
          before: ["M\xE3 h\xE0ng cho t\u1EEBng size / quy c\xE1ch \u0111\xE3 c\xF3 trong 03 \u2192 Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u.", "B\xE1o gi\xE1 / h\xF3a \u0111\u01A1n nh\xE0 cung c\u1EA5p (\u0111\u1EC3 l\u1EA5y m\xE3 h\xE0ng c\u1EE7a NCC)."],
          after: ["\u0110\u01A1n mua v\xE0 phi\u1EBFu nh\u1EADp mua ngo\xE0i ch\u1EC9 hi\u1EC7n c\xE1c m\xE3 \u0111\xE3 li\xEAn k\u1EBFt."],
          checklist: ["Ki\u1EC3m tra m\xE3 s\u1ED1 thu\u1EBF tr\u01B0\u1EDBc khi th\xEAm.", "M\u1ED7i size / quy c\xE1ch m\u1ED9t d\xF2ng, m\u1ED9t m\xE3.", "R\xE0 so\xE1t h\u1EBFt danh s\xE1ch t\xEAn h\xE0ng ghi chung c\u0169."],
          conditions: ["Kh\xF4ng tr\xF9ng m\xE3 s\u1ED1 thu\u1EBF trong danh m\u1EE5c nh\xE0 cung c\u1EA5p.", "Kh\xF4ng x\xF3a li\xEAn k\u1EBFt \u2014 ch\u1EC9 ng\u1EEBng cung c\u1EA5p; d\u1EEF li\u1EC7u c\u0169 gi\u1EEF nguy\xEAn.", "C\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 ch\u1EC9 ghi cho nh\xE0 cung c\u1EA5p, theo \u0111\xFAng m\xE3 h\xE0ng nh\u1EADp."],
          related: ["dm-nvl", "dt-de-nghi-mua", "dt-don-mua", "kho", "kt-phai-tra", "kt-xuat-misa"],
          ui_terms: ["M\xE3 nh\xE0 cung c\u1EA5p", "T\xEAn nh\xE0 cung c\u1EA5p", "M\u1EB7t h\xE0ng cung c\u1EA5p *", "M\xE3 h\xE0ng trong danh m\u1EE5c (\u0111\xFAng size)", "M\xE3 h\xE0ng c\u1EE7a nh\xE0 cung c\u1EA5p", "+ Th\xEAm d\xF2ng", "Th\xEAm nh\xE0 cung c\u1EA5p h\xE0ng h\xF3a, nguy\xEAn v\u1EADt li\u1EC7u s\u1EA3n xu\u1EA5t", "M\u1EB7t h\xE0ng", "Li\xEAn k\u1EBFt m\u1EB7t h\xE0ng", "S\u1EEDa m\xE3 NCC", "Ng\u1EEBng cung c\u1EA5p", "T\xEAn h\xE0ng ghi chung c\u0169 c\u1EA7n r\xE0 so\xE1t", "R\xE0 so\xE1t", "Li\xEAn k\u1EBFt", "B\u1ECF qua"]
        }),
        G("HD-09-02", "dt-kh", "09", "Kh\xE1ch h\xE0ng", {
          roles: ["kinh_doanh", "ke_toan", "giam_doc"],
          purpose: "Danh m\u1EE5c ri\xEAng c\xE1c kh\xE1ch h\xE0ng (mua h\xE0ng, \u0111\u1EB7t gia c\xF4ng OEM) v\xE0 s\u1ED1 ph\u1EA3i thu \u2014 t\xE1ch ri\xEAng v\u1EDBi nh\xE0 cung c\u1EA5p.",
          steps: ['M\u1EDF 09 \u2192 Kh\xE1ch h\xE0ng, \u0111i\u1EC1n "M\xE3 kh\xE1ch h\xE0ng", "T\xEAn kh\xE1ch h\xE0ng", "M\xE3 s\u1ED1 thu\u1EBF kh\xE1ch h\xE0ng", \u0111\u1ECBa ch\u1EC9, \u0111i\u1EC7n tho\u1EA1i, ng\u01B0\u1EDDi li\xEAn h\u1EC7, "H\u1EA1n kh\xE1ch h\xE0ng thanh to\xE1n (ng\xE0y)"; kh\xE1ch \u0111\u1EB7t gia c\xF4ng ch\u1ECDn "Kh\xE1ch gia c\xF4ng OEM" = C\xF3 \u2192 "Th\xEAm kh\xE1ch h\xE0ng".', "M\xE3 s\u1ED1 thu\u1EBF \u0111\xE3 c\xF3 h\u1ED3 s\u01A1 kh\xE1ch h\xE0ng th\xEC kh\xF4ng t\u1EA1o tr\xF9ng; c\xF4ng ty v\u1EEBa l\xE0 nh\xE0 cung c\u1EA5p v\u1EEBa l\xE0 kh\xE1ch h\xE0ng c\xF3 2 h\u1ED3 s\u01A1 ri\xEAng.", 'C\u1ED9t "Th\u01B0\u01A1ng hi\u1EC7u" hi\u1EC7n c\xE1c th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch (s\u1EDF h\u1EEFu ho\u1EB7c \u0111\u01B0\u1EE3c ph\xE9p d\xF9ng). B\u1EA5m n\xFAt "Th\u01B0\u01A1ng hi\u1EC7u" \u0111\u1EC3 xem, "Li\xEAn k\u1EBFt th\u01B0\u01A1ng hi\u1EC7u c\xF3 s\u1EB5n" (ch\u1ECDn trong danh m\u1EE5c, ghi h\u1EA1n v\xE0 c\u0103n c\u1EE9) ho\u1EB7c "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi" (th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch \u2014 ch\u1EDD duy\u1EC7t).', "M\u1ED9t kh\xE1ch c\xF3 th\u1EC3 c\xF3 nhi\u1EC1u th\u01B0\u01A1ng hi\u1EC7u; ch\u1EE7 s\u1EDF h\u1EEFu th\u01B0\u01A1ng hi\u1EC7u c\xF3 th\u1EC3 kh\xE1c kh\xE1ch \u0111\u1EB7t h\xE0ng \u2014 kh\xE1ch \u0111\u1EB7t h\xE0ng ph\u1EA3i \u0111\u01B0\u1EE3c c\u1EA5p quy\u1EC1n s\u1EED d\u1EE5ng."],
          before: [],
          after: ["L\u1EC7nh OEM c\u1EE7a kh\xE1ch ch\u1EC9 ch\u1ECDn \u0111\u01B0\u1EE3c th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch \u0111\u01B0\u1EE3c ph\xE9p."],
          checklist: ["Kh\xF4ng g\xF5 t\xEAn th\u01B0\u01A1ng hi\u1EC7u t\u1EF1 do \u2014 lu\xF4n ch\u1ECDn t\u1EEB Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u."],
          conditions: [],
          related: ["dt-thuong-hieu", "dt-giao-hang", "kt-phai-thu"],
          ui_terms: ["M\xE3 kh\xE1ch h\xE0ng", "T\xEAn kh\xE1ch h\xE0ng", "Kh\xE1ch gia c\xF4ng OEM", "Th\xEAm kh\xE1ch h\xE0ng", "Th\u01B0\u01A1ng hi\u1EC7u", "Li\xEAn k\u1EBFt th\u01B0\u01A1ng hi\u1EC7u c\xF3 s\u1EB5n", "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi"],
          gv: 3,
          fv: "V2.11",
          change: "T\xE1ch ri\xEAng danh m\u1EE5c kh\xE1ch h\xE0ng v\u1EDBi nh\xE0 cung c\u1EA5p; t\xEAn t\u1EEBng \xF4 ghi r\xF5; th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch h\xE0ng"
        }),
        G("HD-09-08", "dt-thuong-hieu", "09", "Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u", {
          roles: ["giam_doc", "truong_phong", "quan_ly_xuong", "kinh_doanh", "ke_toan", "mua_hang", "quan_tri"],
          gv: 2,
          fv: "V2.11",
          change: 'Form \u0111\u1EC1 ngh\u1ECB th\u01B0\u01A1ng hi\u1EC7u: \xF4 "D\xF9ng cho s\u1EA3n ph\u1EA9m" c\xF3 g\u1EE3i \xFD theo h\xE0ng s\u1EA3n xu\u1EA5t, \xF4 "Ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB"',
          purpose: "Qu\u1EA3n l\xFD t\u1EADp trung th\u01B0\u01A1ng hi\u1EC7u c\xF4ng ty v\xE0 th\u01B0\u01A1ng hi\u1EC7u \u0111\u1ED1i t\xE1c (OEM): h\u1ED3 s\u01A1, ch\u1EE7 s\u1EDF h\u1EEFu, kh\xE1ch \u0111\u01B0\u1EE3c ph\xE9p d\xF9ng, h\u1ED3 s\u01A1 ph\xE1p l\xFD, ph\xEA duy\u1EC7t, ng\u1EEBng s\u1EED d\u1EE5ng, l\u1ECBch s\u1EED. M\u1ECDi m\xE0n h\xECnh kh\xE1c ch\u1ECDn th\u01B0\u01A1ng hi\u1EC7u t\u1EEB \u0111\xE2y.",
          steps: [
            "M\u1EDF 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u. L\u1ECDc theo t\xEAn, ph\xE2n lo\u1EA1i (c\xF4ng ty / kh\xE1ch h\xE0ng OEM), tr\u1EA1ng th\xE1i ph\xEA duy\u1EC7t, \u0111ang d\xF9ng / ng\u1EEBng d\xF9ng.",
            'Th\xEAm: b\u1EA5m "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi", nh\u1EADp t\xEAn (\u0111\xFAng nh\u01B0 in tr\xEAn tem, h\u1ED9p), t\xEAn vi\u1EBFt t\u1EAFt, ph\xE2n lo\u1EA1i; th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch ch\u1ECDn ch\u1EE7 s\u1EDF h\u1EEFu. \xD4 "D\xF9ng cho s\u1EA3n ph\u1EA9m" ch\u1ECDn nh\xF3m s\u1EA3n ph\u1EA9m trong g\u1EE3i \xFD (Phao c\xE2u, Th\u1EBBo bu\u1ED9c s\u1EB5n, Tr\u1EE5c bu\u1ED9c s\u1EB5n); "Ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB" t\u1EF1 \u0111i\u1EC1n t\xEAn b\u1EA1n. N\u1EBFu ph\u1EA7n m\u1EC1m b\xE1o t\xEAn t\u01B0\u01A1ng t\u1EF1, ki\u1EC3m tra k\u1EF9 \u2014 ch\u1EC9 t\xEDch "T\xF4i \u0111\xE3 ki\u1EC3m tra, \u0111\xE2y l\xE0 th\u01B0\u01A1ng hi\u1EC7u kh\xE1c" khi ch\u1EAFc ch\u1EAFn. B\u1EA5m "G\u1EEDi \u0111\u1EC1 ngh\u1ECB th\u01B0\u01A1ng hi\u1EC7u" \u2192 tr\u1EA1ng th\xE1i "Ch\u1EDD duy\u1EC7t".',
            'Ph\xEA duy\u1EC7t: ng\u01B0\u1EDDi c\xF3 quy\u1EC1n duy\u1EC7t (kh\xE1c ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB) b\u1EA5m "M\u1EDF" \u2192 "Duy\u1EC7t th\u01B0\u01A1ng hi\u1EC7u" ho\u1EB7c "T\u1EEB ch\u1ED1i" (ghi l\xFD do).',
            'S\u1EEDa: "M\u1EDF" \u2192 "S\u1EEDa th\xF4ng tin th\u01B0\u01A1ng hi\u1EC7u". \u0110\u1ED5i t\xEAn, m\xE3, ph\xE2n lo\u1EA1i, ch\u1EE7 s\u1EDF h\u1EEFu c\u1EE7a th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t ph\u1EA3i ghi "L\xFD do thay \u0111\u1ED5i"; ph\u1EA7n m\u1EC1m l\u01B0u t\xEAn c\u0169, t\xEAn m\u1EDBi, ng\u01B0\u1EDDi, th\u1EDDi gian, l\xFD do. Th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 c\xF3 k\u1EBF ho\u1EA1ch / l\u1EC7nh kh\xF4ng \u0111\u1ED5i m\xE3, ph\xE2n lo\u1EA1i, ch\u1EE7 s\u1EDF h\u1EEFu.',
            'Quy\u1EC1n s\u1EED d\u1EE5ng: "C\u1EA5p quy\u1EC1n s\u1EED d\u1EE5ng cho kh\xE1ch / \u0111\u1ED1i t\xE1c" \u2014 ch\u1ECDn kh\xE1ch, quan h\u1EC7 (ch\u1EE7 s\u1EDF h\u1EEFu / \u0111\u01B0\u1EE3c ph\xE9p), hi\u1EC7u l\u1EF1c, c\u0103n c\u1EE9 \u2192 "C\u1EA5p / c\u1EADp nh\u1EADt quy\u1EC1n". H\u1EBFt quy\u1EC1n th\xEC "Thu h\u1ED3i" (ghi l\xFD do).',
            'H\u1ED3 s\u01A1 ph\xE1p l\xFD (ng\u01B0\u1EDDi qu\u1EA3n l\xFD h\u1ED3 s\u01A1): "Th\xEAm h\u1ED3 s\u01A1 ph\xE1p l\xFD" \u2014 h\u1ED3 s\u01A1 \u0111\u0103ng k\xFD nh\xE3n hi\u1EC7u, v\u0103n b\u1EB1ng b\u1EA3o h\u1ED9 (ng\xE0y h\u1EBFt h\u1EA1n), gi\u1EA5y ph\xE9p quy\u1EC1n s\u1EED d\u1EE5ng; \u0111\xE1nh d\u1EA5u "C\u1EA7n c\u1EADp nh\u1EADt" khi c\u0169.',
            'Ng\u1EEBng s\u1EED d\u1EE5ng: "Ng\u1EEBng s\u1EED d\u1EE5ng" (ghi l\xFD do). Kh\xF4ng x\xF3a; d\u1EEF li\u1EC7u c\u0169 gi\u1EEF nguy\xEAn; b\u1EADt l\u1EA1i b\u1EB1ng "D\xF9ng l\u1EA1i". Th\u01B0\u01A1ng hi\u1EC7u \u0111ang g\u1EAFn s\u1EA3n ph\u1EA9m kh\xF4ng ng\u1EEBng \u0111\u01B0\u1EE3c.'
          ],
          fields: [
            ["M\xE3 \u0111\u1ECBnh danh", "Ph\u1EA7n m\u1EC1m t\u1EF1 c\u1EA5p (TH-00001\u2026), kh\xF4ng bao gi\u1EDD \u0111\u1ED5i \u2014 d\xF9ng \u0111\u1EC3 \u0111\u1ED1i chi\u1EBFu l\xE2u d\xE0i."],
            ["D\xF9ng cho s\u1EA3n ph\u1EA9m", "B\u1EAFt bu\u1ED9c khi \u0111\u1EC1 ngh\u1ECB: nh\xF3m s\u1EA3n ph\u1EA9m s\u1EBD in th\u01B0\u01A1ng hi\u1EC7u \u2014 Phao c\xE2u, Th\u1EBBo bu\u1ED9c s\u1EB5n ho\u1EB7c Tr\u1EE5c bu\u1ED9c s\u1EB5n (ch\u1ECDn trong g\u1EE3i \xFD)."],
            ["Ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB", "Ai \u0111\u1EC1 ngh\u1ECB th\u01B0\u01A1ng hi\u1EC7u; t\u1EF1 \u0111i\u1EC1n t\xEAn ng\u01B0\u1EDDi \u0111ang \u0111\u0103ng nh\u1EADp."],
            ["M\xE3 th\u01B0\u01A1ng hi\u1EC7u", "M\xE3 ng\u1EAFn kh\xF4ng d\u1EA5u; t\u1EF1 t\u1EA1o n\u1EBFu \u0111\u1EC3 tr\u1ED1ng; kh\xF4ng \u0111\u1ED5i khi \u0111\xE3 c\xF3 k\u1EBF ho\u1EA1ch / l\u1EC7nh."],
            ["T\xEAn th\u01B0\u01A1ng hi\u1EC7u", "\u0110\xFAng nh\u01B0 in tr\xEAn tem, h\u1ED9p; kh\xF4ng tr\xF9ng t\xEAn c\xF9ng ch\u1EE7 s\u1EDF h\u1EEFu."],
            ["T\xEAn vi\u1EBFt t\u1EAFt", "D\xF9ng \u0111\u1EC3 t\xECm nhanh v\xE0 ki\u1EC3m tra tr\xF9ng."],
            ["Ph\xE2n lo\u1EA1i", "C\xF4ng ty (n\u1ED9i b\u1ED9) ho\u1EB7c Kh\xE1ch h\xE0ng (OEM)."],
            ["Ch\u1EE7 s\u1EDF h\u1EEFu", "C\xF4ng ty ho\u1EB7c kh\xE1ch / \u0111\u1ED1i t\xE1c s\u1EDF h\u1EEFu nh\xE3n hi\u1EC7u \u2014 c\xF3 th\u1EC3 kh\xE1c kh\xE1ch \u0111\u1EB7t h\xE0ng."],
            ["Quy\u1EC1n s\u1EED d\u1EE5ng", "Kh\xE1ch / \u0111\u1ED1i t\xE1c \u0111\u01B0\u1EE3c s\u1EA3n xu\u1EA5t th\u01B0\u01A1ng hi\u1EC7u n\xE0y, c\xF3 hi\u1EC7u l\u1EF1c v\xE0 c\u0103n c\u1EE9."],
            ["Th\u1EDDi h\u1EA1n", "H\u1EBFt th\u1EDDi h\u1EA1n th\xEC kh\xF4ng ph\xE1t h\xE0nh \u0111\u01B0\u1EE3c l\u1EC7nh m\u1EDBi."]
          ],
          example: 'H\u1EA3i Long \u0111\u1EB7t gia c\xF4ng phao mang th\u01B0\u01A1ng hi\u1EC7u "KF Pro" do ch\xEDnh H\u1EA3i Long s\u1EDF h\u1EEFu v\xE0 th\xEAm m\u1EABu "YG" c\u1EE7a c\xF4ng ty: KF Pro ch\u1EE7 s\u1EDF h\u1EEFu H\u1EA3i Long; YG c\u1EA5p quy\u1EC1n "\u0110\u01B0\u1EE3c ph\xE9p s\u1EED d\u1EE5ng" cho H\u1EA3i Long \u0111\u1EBFn 31/12, c\u0103n c\u1EE9 h\u1EE3p \u0111\u1ED3ng gia c\xF4ng.',
          errors: [
            ['"\u0110\xE3 c\xF3 th\u01B0\u01A1ng hi\u1EC7u \u2026 c\xF9ng ch\u1EE7 s\u1EDF h\u1EEFu"', '\u0110\xE3 c\xF3 \u2014 ch\u1ECDn trong danh s\xE1ch; n\u1EBFu \u0111ang ng\u1EEBng d\xF9ng th\xEC "D\xF9ng l\u1EA1i".'],
            ['"C\xF3 th\u01B0\u01A1ng hi\u1EC7u t\xEAn t\u01B0\u01A1ng t\u1EF1"', "Ki\u1EC3m tra danh s\xE1ch g\u1EE3i \xFD tr\u01B0\u1EDBc khi x\xE1c nh\u1EADn t\u1EA1o."],
            ['"Ng\u01B0\u1EDDi ph\xEA duy\u1EC7t ph\u1EA3i kh\xE1c ng\u01B0\u1EDDi t\u1EA1o"', "Nh\u1EDD ng\u01B0\u1EDDi kh\xE1c c\xF3 quy\u1EC1n duy\u1EC7t."],
            ['"Kh\xF4ng ng\u1EEBng d\xF9ng \u0111\u01B0\u1EE3c"', "C\xF2n s\u1EA3n ph\u1EA9m g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u \u2014 ng\u1EEBng s\u1EA3n ph\u1EA9m tr\u01B0\u1EDBc."],
            ['"Th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t: nh\u1EADp l\xFD do thay \u0111\u1ED5i"', 'Ghi l\xFD do v\xE0o \xF4 "L\xFD do thay \u0111\u1ED5i".']
          ],
          next: "Sau khi duy\u1EC7t: g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u cho th\xE0nh ph\u1EA9m (03 \u2192 \u0110\u1ECBnh m\u1EE9c s\u1EA3n ph\u1EA9m), c\u1EA5p quy\u1EC1n cho kh\xE1ch OEM, r\u1ED3i l\u1EADp k\u1EBF ho\u1EA1ch / l\u1EC7nh.",
          before: ["Kh\xE1ch h\xE0ng / \u0111\u1ED1i t\xE1c \u0111\xE3 c\xF3 trong 09 \u2192 Kh\xE1ch h\xE0ng.", "M\u1EABu logo, s\u1ED1 v\u0103n b\u1EB1ng (n\u1EBFu c\xF3)."],
          after: ["Th\u01B0\u01A1ng hi\u1EC7u xu\u1EA5t hi\u1EC7n trong \xF4 ch\u1ECDn \u1EDF k\u1EBF ho\u1EA1ch, l\u1EC7nh, th\xE0nh ph\u1EA9m, kh\xE1ch h\xE0ng."],
          checklist: ["Ki\u1EC3m tra tr\xF9ng t\xEAn tr\u01B0\u1EDBc khi \u0111\u1EC1 ngh\u1ECB.", "\u0110\u1EE7 h\u1ED3 s\u01A1 \u0111\u0103ng k\xFD / v\u0103n b\u1EB1ng cho th\u01B0\u01A1ng hi\u1EC7u c\xF4ng ty.", "C\u1EA5p quy\u1EC1n c\xF3 th\u1EDDi h\u1EA1n cho kh\xE1ch OEM.", "Gia h\u1EA1n v\u0103n b\u1EB1ng, quy\u1EC1n s\u1EED d\u1EE5ng tr\u01B0\u1EDBc khi h\u1EBFt h\u1EA1n (c\xF3 c\u1EA3nh b\xE1o tr\u01B0\u1EDBc 60 ng\xE0y)."],
          conditions: ["Kh\xF4ng x\xF3a th\u01B0\u01A1ng hi\u1EC7u; ch\u1EC9 ng\u1EEBng s\u1EED d\u1EE5ng.", "Ng\u01B0\u1EDDi ph\xEA duy\u1EC7t kh\xE1c ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB.", "L\u1EC7nh ch\xEDnh th\u1EE9c ch\u1EC9 ph\xE1t h\xE0nh khi th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t, c\xF2n hi\u1EC7u l\u1EF1c; l\u1EC7nh OEM c\u1EA7n kh\xE1ch c\xF3 quy\u1EC1n s\u1EED d\u1EE5ng h\u1EE3p l\u1EC7.", "Th\xF4ng tin th\u01B0\u01A1ng hi\u1EC7u ch\u1ED1t v\xE0o l\u1EC7nh t\u1EA1i th\u1EDDi \u0111i\u1EC3m ph\xE1t h\xE0nh \u2014 s\u1EEDa t\xEAn sau n\xE0y kh\xF4ng l\xE0m \u0111\u1ED5i ch\u1EE9ng t\u1EEB c\u0169."],
          related: ["dt-kh", "san-pham", "ke-hoach", "lenh-sx", "canh-bao"],
          ui_terms: ["Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u", "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi", "D\xF9ng cho s\u1EA3n ph\u1EA9m *", "Ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB", "G\u1EEDi \u0111\u1EC1 ngh\u1ECB th\u01B0\u01A1ng hi\u1EC7u", "T\xF4i \u0111\xE3 ki\u1EC3m tra, \u0111\xE2y l\xE0 th\u01B0\u01A1ng hi\u1EC7u kh\xE1c", "Duy\u1EC7t th\u01B0\u01A1ng hi\u1EC7u", "T\u1EEB ch\u1ED1i", "S\u1EEDa th\xF4ng tin th\u01B0\u01A1ng hi\u1EC7u", "L\xFD do thay \u0111\u1ED5i", "C\u1EA5p quy\u1EC1n s\u1EED d\u1EE5ng cho kh\xE1ch / \u0111\u1ED1i t\xE1c", "C\u1EA5p / c\u1EADp nh\u1EADt quy\u1EC1n", "Thu h\u1ED3i", "Th\xEAm h\u1ED3 s\u01A1 ph\xE1p l\xFD", "Ng\u1EEBng s\u1EED d\u1EE5ng", "D\xF9ng l\u1EA1i", "L\u1ECBch s\u1EED thay \u0111\u1ED5i"]
        }),
        G("HD-09-03", "dt-de-nghi-mua", "09", "\u0110\u1EC1 ngh\u1ECB mua h\xE0ng", {
          roles: ["quan_ly_xuong", "kho", "mua_hang", "giam_doc"],
          purpose: "B\u1ED9 ph\u1EADn \u0111\u1EC1 ngh\u1ECB mua v\u1EADt t\u01B0; ng\u01B0\u1EDDi c\xF3 th\u1EA9m quy\u1EC1n duy\u1EC7t.",
          steps: ['M\u1EDF 09 \u2192 \u0110\u1EC1 ngh\u1ECB mua h\xE0ng, ghi l\xFD do, ng\xE0y c\u1EA7n, l\u1EC7nh (n\u1EBFu c\xF3), th\xEAm t\u1EEBng v\u1EADt t\u01B0 \u2192 "G\u1EEDi \u0111\u1EC1 ngh\u1ECB mua".', 'Gi\xE1m \u0111\u1ED1c b\u1EA5m "Duy\u1EC7t" ho\u1EB7c "T\u1EEB ch\u1ED1i".'],
          before: [],
          after: ["Mua h\xE0ng l\u1EADp \u0111\u01A1n mua t\u1EEB \u0111\u1EC1 ngh\u1ECB \u0111\xE3 duy\u1EC7t."],
          checklist: [],
          conditions: ["Ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB kh\xF4ng t\u1EF1 duy\u1EC7t."],
          related: ["dt-don-mua", "ke-hoach"],
          ui_terms: ["G\u1EEDi \u0111\u1EC1 ngh\u1ECB mua"]
        }),
        G("HD-09-04", "dt-don-mua", "09", "\u0110\u01A1n mua h\xE0ng", {
          roles: ["mua_hang", "kho", "giam_doc", "ke_toan"],
          purpose: "\u0110\u1EB7t h\xE0ng nh\xE0 cung c\u1EA5p, nh\u1EADn h\xE0ng, nh\u1EADp kho; c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 t\u1EF1 ghi.",
          steps: ['M\u1EDF 09 \u2192 \u0110\u01A1n mua h\xE0ng, ch\u1ECDn nh\xE0 cung c\u1EA5p, kho nh\u1EADn, \u0111\u1EC1 ngh\u1ECB mua (n\u1EBFu c\xF3). \xD4 "M\xE3 h\xE0ng (\u0111\xFAng size) c\u1EE7a nh\xE0 cung c\u1EA5p" ch\u1EC9 hi\u1EC7n c\xE1c m\xE3 \u0111\xE3 li\xEAn k\u1EBFt v\u1EDBi nh\xE0 cung c\u1EA5p \u0111\xF3, k\xE8m m\xE3 h\xE0ng c\u1EE7a NCC; ch\u1ECDn \u0111\xFAng size, nh\u1EADp s\u1ED1 l\u01B0\u1EE3ng, \u0111\u01A1n gi\xE1 \u2192 "L\u1EADp \u0111\u01A1n mua".', 'Gi\xE1m \u0111\u1ED1c b\u1EA5m "Duy\u1EC7t".', 'H\xE0ng v\u1EC1: b\u1EA5m "H\xE0ng v\u1EC1", nh\u1EADp s\u1ED1 v\u1EC1, s\u1ED1 h\xF3a \u0111\u01A1n \u2192 "L\u1EADp phi\u1EBFu nh\u1EADp (th\u1EE7 kho k\xFD)".', "Th\u1EE7 kho k\xFD s\u1ED1 th\u1EF1c nh\u1EADn \u1EDF 04. Kho \u2192 c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 ghi theo s\u1ED1 th\u1EF1c nh\u1EADn."],
          before: ["Nh\xE0 cung c\u1EA5p c\xF3 trong danh m\u1EE5c, \u0111\xE3 li\xEAn k\u1EBFt m\u1EB7t h\xE0ng."],
          after: ["K\u1EBF to\xE1n theo d\xF5i ph\u1EA3i tr\u1EA3 \u1EDF 11 \u2192 C\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 \u2014 m\u1ED7i d\xF2ng c\xF4ng n\u1EE3 ghi m\xE3 h\xE0ng, m\xE3 NCC, s\u1ED1 l\u01B0\u1EE3ng."],
          checklist: ["Kh\xF4ng nh\u1EADn v\u01B0\u1EE3t s\u1ED1 \u0111\u1EB7t (ph\u1EA7n m\u1EC1m ch\u1EB7n).", "Ch\u1ECDn \u0111\xFAng size: m\u1ED7i size m\u1ED9t m\xE3 h\xE0ng."],
          conditions: ["Ng\u01B0\u1EDDi l\u1EADp \u0111\u01A1n kh\xF4ng t\u1EF1 duy\u1EC7t.", "Ch\u1EC9 mua m\xE3 h\xE0ng \u0111\xE3 li\xEAn k\u1EBFt v\u1EDBi nh\xE0 cung c\u1EA5p."],
          related: ["dt-ncc", "kho", "kt-phai-tra", "kt-nxt", "kt-xuat-misa"],
          ui_terms: ["L\u1EADp \u0111\u01A1n mua", "H\xE0ng v\u1EC1", "L\u1EADp phi\u1EBFu nh\u1EADp (th\u1EE7 kho k\xFD)", "M\xE3 h\xE0ng (\u0111\xFAng size) c\u1EE7a nh\xE0 cung c\u1EA5p"],
          gv: 2,
          fv: "V2.11",
          change: "D\xF2ng \u0111\u01A1n mua ch\u1EC9 ch\u1ECDn m\xE3 h\xE0ng \u0111\xE3 li\xEAn k\u1EBFt v\u1EDBi nh\xE0 cung c\u1EA5p; l\u01B0u m\xE3 h\xE0ng NCC; c\xF4ng n\u1EE3 ghi m\xE3 h\xE0ng"
        }),
        G("HD-09-05", "dt-giao-hang", "09", "Giao h\xE0ng", {
          roles: ["kinh_doanh", "kho", "ke_toan"],
          purpose: "Xu\u1EA5t b\xE1n th\xE0nh ph\u1EA9m cho kh\xE1ch; c\xF4ng n\u1EE3 ph\u1EA3i thu t\u1EF1 ghi; ghi nghi\u1EC7m thu.",
          steps: ['M\u1EDF 09 \u2192 Giao h\xE0ng, ch\u1ECDn kh\xE1ch, kho, h\u1EE3p \u0111\u1ED3ng, c\xE1c d\xF2ng h\xE0ng (ch\u1EC9 h\xE0ng kh\u1EA3 d\u1EE5ng) \u2192 "L\u1EADp phi\u1EBFu giao h\xE0ng".', 'Th\u1EE7 kho b\u1EA5m "X\xE1c nh\u1EADn xu\u1EA5t kho".', 'Kinh doanh b\u1EA5m "Ghi nghi\u1EC7m thu" khi kh\xE1ch nh\u1EADn \u0111\u1EE7.'],
          before: ["Th\xE0nh ph\u1EA9m \u0111\xE3 nh\u1EADp kho (b\u1ED9 ch\u1EDD \u0111\xF3ng h\u1ED9p kh\xF4ng b\xE1n \u0111\u01B0\u1EE3c)."],
          after: ["K\u1EBF to\xE1n theo d\xF5i ph\u1EA3i thu."],
          checklist: [],
          conditions: ["Ng\u01B0\u1EDDi l\u1EADp phi\u1EBFu kh\xF4ng t\u1EF1 x\xE1c nh\u1EADn xu\u1EA5t."],
          related: ["nhap-tp", "kho", "kt-phai-thu", "kt-nxt", "kt-xuat-misa"],
          ui_terms: ["L\u1EADp phi\u1EBFu giao h\xE0ng", "X\xE1c nh\u1EADn xu\u1EA5t kho", "Ghi nghi\u1EC7m thu"]
        }),
        G("HD-09-06", "dt-cong-no", "09", "C\xF4ng n\u1EE3 \u0111\u1ED1i t\xE1c", {
          roles: ["ke_toan", "giam_doc", "mua_hang", "kinh_doanh"],
          purpose: "Ph\u1EA3i thu, ph\u1EA3i tr\u1EA3 theo ch\u1EE9ng t\u1EEB g\u1ED1c.",
          steps: ['M\u1EDF 09 \u2192 C\xF4ng n\u1EE3 \u0111\u1ED1i t\xE1c, b\u1EA5m "Chi ti\u1EBFt" \u0111\u1EC3 xem t\u1EEBng ch\u1EE9ng t\u1EEB.', 'K\u1EBF to\xE1n: ghi thanh to\xE1n / s\u1ED1 d\u01B0 \u0111\u1EA7u k\u1EF3 / \u0111i\u1EC1u ch\u1EC9nh \u2192 "Ghi nh\u1EADn".'],
          before: [],
          after: [],
          checklist: ["\u0110i\u1EC1u ch\u1EC9nh ph\u1EA3i ghi l\xFD do."],
          conditions: ["Kh\xF4ng s\u1EEDa ch\u1EE9ng t\u1EEB c\u0169; h\u1EA1ch to\xE1n ti\u1EC1n v\u1EABn tr\xEAn MISA."],
          related: ["kt-phai-thu", "kt-phai-tra"],
          ui_terms: ["Chi ti\u1EBFt", "Ghi nh\u1EADn"]
        }),
        G("HD-09-07", "oem", "09", "H\u1EE3p \u0111\u1ED3ng & m\u1EABu OEM", {
          roles: ["giam_doc", "kinh_doanh"],
          gv: 2,
          fv: "V2.11",
          change: "V2.11: th\u01B0\u01A1ng hi\u1EC7u, v\u0103n b\u1EB1ng chuy\u1EC3n sang Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u",
          purpose: "H\u1EE3p \u0111\u1ED3ng gia c\xF4ng OEM, duy\u1EC7t m\u1EABu, b\xE1o gi\xE1, ti\u1EBFn \u0111\u1ED9, giao h\xE0ng.",
          steps: ["Th\u01B0\u01A1ng hi\u1EC7u, v\u0103n b\u1EB1ng, quy\u1EC1n s\u1EED d\u1EE5ng c\u1EE7a kh\xE1ch: 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u.", 'Kh\xE1ch OEM khai b\xE1o \u1EDF 09 \u2192 Kh\xE1ch h\xE0ng; k\u1EBF ho\u1EA1ch / l\u1EC7nh OEM ch\u1ECDn m\u1EE5c \u0111\xEDch "S\u1EA3n xu\u1EA5t gia c\xF4ng OEM", nh\u1EADp s\u1ED1 h\u1EE3p \u0111\u1ED3ng; th\u01B0\u01A1ng hi\u1EC7u ch\u1EC9 ch\u1ECDn trong s\u1ED1 kh\xE1ch \u0111\u01B0\u1EE3c ph\xE9p.'],
          before: [],
          after: [],
          checklist: [],
          conditions: [],
          related: ["dt-thuong-hieu", "dt-kh", "lenh-sx"],
          ui_terms: [],
          incomplete: "M\xE0n h\xECnh ri\xEAng cho h\u1EE3p \u0111\u1ED3ng OEM (danh s\xE1ch s\u1EA3n ph\u1EA9m, th\u01B0\u01A1ng hi\u1EC7u trong ph\u1EA1m vi h\u1EE3p \u0111\u1ED3ng), duy\u1EC7t m\u1EABu, b\xE1o gi\xE1 ch\u01B0a tri\u1EC3n khai \u2014 hi\u1EC7n s\u1ED1 h\u1EE3p \u0111\u1ED3ng ghi tr\xEAn k\u1EBF ho\u1EA1ch / l\u1EC7nh."
        }),
        // ---------------- 10 / 11 ----------------
        G("HD-10-01", "gia-thanh", "10", "Gi\xE1 th\xE0nh theo l\u1EC7nh s\u1EA3n xu\u1EA5t", {
          roles: ["ke_toan", "giam_doc"],
          purpose: "Gi\xE1 th\xE0nh \u0111\u1ECBnh m\u1EE9c \u2013 th\u1EF1c t\u1EBF \u2013 ch\xEAnh l\u1EC7ch theo l\u1EC7nh.",
          steps: ["M\u1EDF 10. Gi\xE1 th\xE0nh & Gi\xE1 b\xE1n, ch\u1ECDn k\u1EF3.", 'B\u1EA5m "H\u1ED3 s\u01A1" \u0111\u1EC3 xem chi ti\u1EBFt l\u1EC7nh.'],
          before: [],
          after: [],
          checklist: [],
          conditions: ["Ch\xEAnh l\u1EC7ch ch\u1EC9 k\u1EBFt lu\u1EADn khi l\u1EC7nh quy\u1EBFt to\xE1n."],
          related: ["kt-chi-phi", "kt-do-dang"],
          ui_terms: ["H\u1ED3 s\u01A1"],
          incomplete: "Ph\u1EA7n x\xE2y d\u1EF1ng gi\xE1 b\xE1n ch\u01B0a tri\u1EC3n khai."
        }),
        G("HD-11-01", "kt-lenh", "11", "\u0110\u1ED1i chi\u1EBFu l\u1EC7nh s\u1EA3n xu\u1EA5t", {
          roles: ["ke_toan", "giam_doc"],
          purpose: "Ki\u1EC3m tra t\u1EEBng l\u1EC7nh: v\u1EADt t\u01B0 th\u1EF1c xu\u1EA5t vs \u0111\u1ECBnh m\u1EE9c, ti\u1EC1n c\xF4ng vs s\u1EA3n l\u01B0\u1EE3ng, nh\u1EADp kho vs \u0111\u1EA1t QC; xem h\u1ED3 s\u01A1 \u0111\u1EA7y \u0111\u1EE7.",
          steps: ["M\u1EDF 11 \u2192 \u0110\u1ED1i chi\u1EBFu l\u1EC7nh s\u1EA3n xu\u1EA5t, ch\u1ECDn k\u1EF3, nh\xF3m, s\u1EA3n ph\u1EA9m, h\u1EE3p \u0111\u1ED3ng.", 'D\xF2ng "Kh\u1EDBp" / c\xF3 c\u1EA3nh b\xE1o: r\xEA chu\u1ED9t \u0111\u1EC3 xem l\xFD do.', 'B\u1EA5m "H\u1ED3 s\u01A1 l\u1EC7nh" \u0111\u1EC3 xem BOM \xE1p d\u1EE5ng, phi\u1EBFu xu\u1EA5t (ng\xE0y k\xFD nh\u1EADn), s\u1EA3n l\u01B0\u1EE3ng, QC, ti\u1EC1n c\xF4ng, nh\u1EADp kho, gi\xE1 th\xE0nh.'],
          before: [],
          after: [],
          checklist: ["\u0110\u1ED1i chi\u1EBFu tr\u01B0\u1EDBc khi kh\xF3a k\u1EF3."],
          conditions: ["Ng\xE0y ch\u1EE9ng t\u1EEB l\u1EA5y theo ng\xE0y th\u1EF1c t\u1EBF ph\xE1t sinh, kh\xF4ng l\u1EA5y ng\xE0y l\u1EADp l\u1EC7nh."],
          related: ["lenh-sx", "gia-thanh"],
          ui_terms: ["H\u1ED3 s\u01A1 l\u1EC7nh"]
        }),
        G("HD-11-02", "kt-nxt", "11", "\u0110\u1ED1i chi\u1EBFu nh\u1EADp xu\u1EA5t t\u1ED3n", {
          roles: ["ke_toan", "kho", "giam_doc"],
          purpose: "T\u1ED3n \u0111\u1EA7u \u2013 nh\u1EADp \u2013 xu\u1EA5t \u2013 t\u1ED3n cu\u1ED1i v\u1EADt t\u01B0 v\xE0 th\xE0nh ph\u1EA9m theo k\u1EF3.",
          steps: ["M\u1EDF 11 \u2192 \u0110\u1ED1i chi\u1EBFu nh\u1EADp xu\u1EA5t t\u1ED3n, ch\u1ECDn k\u1EF3.", 'B\u1EA5m "Ch\u1EE9ng t\u1EEB" \u0111\u1EC3 xem t\u1EEBng phi\u1EBFu c\u1EE7a v\u1EADt t\u01B0.'],
          before: [],
          after: [],
          checklist: [],
          conditions: ["Ch\u1EC9 t\xEDnh phi\u1EBFu \u0111\xE3 k\xFD nh\u1EADn."],
          related: ["kho"],
          ui_terms: ["Ch\u1EE9ng t\u1EEB"]
        }),
        G("HD-11-03", "kt-chi-phi", "11", "T\u1EADp h\u1EE3p chi ph\xED s\u1EA3n xu\u1EA5t", {
          roles: ["ke_toan", "giam_doc"],
          purpose: "Chi ph\xED theo kho\u1EA3n m\u1EE5c v\xE0 theo l\u1EC7nh (l\u0169y k\u1EBF \u0111\u1EBFn h\u1EBFt k\u1EF3).",
          steps: ["M\u1EDF 11 \u2192 T\u1EADp h\u1EE3p chi ph\xED s\u1EA3n xu\u1EA5t, ch\u1ECDn k\u1EF3.", 'B\u1EA5m "H\u1ED3 s\u01A1" \u0111\u1EC3 xem chi ti\u1EBFt l\u1EC7nh.'],
          before: ["Ph\xE2n b\u1ED5 chi ph\xED chung c\u1EE7a k\u1EF3."],
          after: [],
          checklist: [],
          conditions: ["V\u1EADt t\u01B0 ph\u1EE5: t\u1EA1m t\xEDnh / ch\u01B0a x\xE1c \u0111\u1ECBnh khi ch\u01B0a \u0111\u1EE7 d\u1EEF li\u1EC7u, kh\xF4ng coi l\xE0 0."],
          related: ["kt-do-dang", "kt-phan-bo"],
          ui_terms: ["H\u1ED3 s\u01A1"]
        }),
        G("HD-11-04", "kt-do-dang", "11", "Chi ph\xED s\u1EA3n xu\u1EA5t d\u1EDF dang", {
          roles: ["ke_toan", "giam_doc"],
          purpose: "D\u1EDF dang cu\u1ED1i k\u1EF3 v\xE0 ph\u1EA7n \u0111\xE3 chuy\u1EC3n th\xE0nh ph\u1EA9m.",
          steps: ["M\u1EDF 11 \u2192 Chi ph\xED s\u1EA3n xu\u1EA5t d\u1EDF dang, ch\u1ECDn k\u1EF3."],
          before: [],
          after: [],
          checklist: [],
          conditions: ["S\u1EA3n l\u01B0\u1EE3ng t\u01B0\u01A1ng \u0111\u01B0\u01A1ng: b\u1ED9 \u0111ang d\u1EDF t\xEDnh 50%."],
          related: ["kt-chi-phi"],
          ui_terms: ["Chi ph\xED s\u1EA3n xu\u1EA5t d\u1EDF dang"]
        }),
        G("HD-11-05", "kt-phan-bo", "11", "Ph\xE2n b\u1ED5 chi ph\xED", {
          roles: ["ke_toan"],
          purpose: "Ph\xE2n b\u1ED5 \u0111i\u1EC7n n\u01B0\u1EDBc, kh\u1EA5u hao, chi ph\xED chung cho c\xE1c l\u1EC7nh.",
          steps: ['M\u1EDF 11 \u2192 Ph\xE2n b\u1ED5 chi ph\xED, nh\u1EADp k\u1EF3, lo\u1EA1i, s\u1ED1 ti\u1EC1n, ti\xEAu th\u1EE9c \u2192 "Th\xEAm kho\u1EA3n chi ph\xED".', 'B\u1EA5m "Xem & ph\xE2n b\u1ED5" \u2192 "X\xE1c nh\u1EADn ph\xE2n b\u1ED5".', 'Sai: "H\u1EE7y ph\xE2n b\u1ED5" (ghi l\xFD do) khi k\u1EF3 ch\u01B0a kh\xF3a.'],
          before: [],
          after: [],
          checklist: [],
          conditions: ["Kh\xF4ng ph\xE2n b\u1ED5 hai l\u1EA7n."],
          related: ["kt-chi-phi", "ky-ke-toan"],
          ui_terms: ["Th\xEAm kho\u1EA3n chi ph\xED", "Xem & ph\xE2n b\u1ED5", "X\xE1c nh\u1EADn ph\xE2n b\u1ED5", "H\u1EE7y ph\xE2n b\u1ED5"]
        }),
        G("HD-11-06", "kt-phai-thu", "11", "C\xF4ng n\u1EE3 ph\u1EA3i thu", { roles: ["ke_toan", "giam_doc"], purpose: "Ph\u1EA3i thu theo kh\xE1ch h\xE0ng v\xE0 ch\u1EE9ng t\u1EEB.", steps: ['M\u1EDF 11 \u2192 C\xF4ng n\u1EE3 ph\u1EA3i thu; "Chi ti\u1EBFt" xem ch\u1EE9ng t\u1EEB; "Ghi nh\u1EADn" khi kh\xE1ch tr\u1EA3.'], before: [], after: [], checklist: [], conditions: [], related: ["dt-giao-hang"], ui_terms: ["Chi ti\u1EBFt", "Ghi nh\u1EADn"] }),
        G("HD-11-07", "kt-phai-tra", "11", "C\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3", { roles: ["ke_toan", "giam_doc"], purpose: "Ph\u1EA3i tr\u1EA3 theo nh\xE0 cung c\u1EA5p v\xE0 ch\u1EE9ng t\u1EEB.", steps: ['M\u1EDF 11 \u2192 C\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3; "Chi ti\u1EBFt"; "Ghi nh\u1EADn" khi tr\u1EA3 ti\u1EC1n.'], before: [], after: [], checklist: [], conditions: [], related: ["dt-don-mua"], ui_terms: ["Chi ti\u1EBFt", "Ghi nh\u1EADn"] }),
        G("HD-11-08", "kt-doi-chieu-misa", "11", "\u0110\u1ED1i chi\u1EBFu MISA", {
          roles: ["ke_toan"],
          purpose: "Ghi k\u1EBFt qu\u1EA3 \u0111\u1ED1i chi\u1EBFu t\u1EEBng ch\u1EE9ng t\u1EEB \u0111\xE3 chuy\u1EC3n sang MISA.",
          steps: ["M\u1EDF 11 \u2192 \u0110\u1ED1i chi\u1EBFu MISA, l\u1ECDc tr\u1EA1ng th\xE1i.", 'B\u1EA5m "Kh\u1EDBp" ho\u1EB7c "C\xF3 ch\xEAnh l\u1EC7ch" (ghi s\u1ED1 MISA, s\u1ED1 ERP, nguy\xEAn nh\xE2n).'],
          before: ["\u0110\xE3 xu\u1EA5t d\u1EEF li\u1EC7u sang MISA."],
          after: [],
          checklist: [],
          conditions: ["Ch\u1EC9 ghi k\u1EBFt qu\u1EA3, kh\xF4ng t\u1EF1 s\u1EEDa s\u1ED1 li\u1EC7u."],
          related: ["kt-xuat-misa"],
          ui_terms: ["Kh\u1EDBp", "C\xF3 ch\xEAnh l\u1EC7ch"]
        }),
        G("HD-11-09", "kt-xuat-misa", "11", "Xu\u1EA5t d\u1EEF li\u1EC7u k\u1EBF to\xE1n (MISA)", {
          roles: ["ke_toan"],
          purpose: "Xu\u1EA5t Excel theo m\u1EABu nh\u1EADp li\u1EC7u MISA; \xE1nh x\u1EA1 m\xE3 ERP \u2194 MISA.",
          steps: ["M\u1EDF 11 \u2192 Xu\u1EA5t d\u1EEF li\u1EC7u k\u1EBF to\xE1n, ch\u1ECDn k\u1EF3 v\xE0 lo\u1EA1i ch\u1EE9ng t\u1EEB.", 'Ki\u1EC3m tra d\xF2ng "Ch\u01B0a \xE1nh x\u1EA1"; khai b\xE1o \u1EDF "B\u1EA3ng \xE1nh x\u1EA1 m\xE3 ERP \u2194 MISA" \u2192 "L\u01B0u \xE1nh x\u1EA1".', 'B\u1EA5m "Xu\u1EA5t Excel \u2026 d\xF2ng ch\u01B0a chuy\u1EC3n"; ch\u1EE9ng t\u1EEB chuy\u1EC3n tr\u1EA1ng th\xE1i "\u0110\xE3 chuy\u1EC3n".', 'C\u1EA7n file l\u1EA1i: "T\u1EA3i l\u1EA1i file" \u1EDF l\xF4 \u0111\xE3 xu\u1EA5t.'],
          before: [],
          after: ["Nh\u1EADp file v\xE0o MISA, sau \u0111\xF3 \u0111\u1ED1i chi\u1EBFu t\u1EA1i 11 \u2192 \u0110\u1ED1i chi\u1EBFu MISA."],
          checklist: ["\u0110\u1ED1i chi\u1EBFu c\u1ED9t v\u1EDBi m\u1EABu c\u1EE7a phi\xEAn b\u1EA3n MISA \u0111ang d\xF9ng."],
          conditions: ["Ch\u1EE9ng t\u1EEB \u0111\xE3 chuy\u1EC3n kh\xF4ng xu\u1EA5t l\u1EA1i."],
          related: ["kt-doi-chieu-misa", "dm-nvl"],
          ui_terms: ["L\u01B0u \xE1nh x\u1EA1", "T\u1EA3i l\u1EA1i file", "B\u1EA3ng \xE1nh x\u1EA1 m\xE3 ERP \u2194 MISA"],
          incomplete: "K\u1EBFt n\u1ED1i t\u1EF1 \u0111\u1ED9ng qua API ch\u01B0a tri\u1EC3n khai (ch\u1EDD t\xE0i li\u1EC7u k\u1EF9 thu\u1EADt MISA). C\u1ED9t Excel c\u1EA7n \u0111\u1ED1i chi\u1EBFu v\u1EDBi m\u1EABu th\u1EADt c\u1EE7a c\xF4ng ty."
        }),
        G("HD-11-10", "ky-ke-toan", "11", "Kh\xF3a k\u1EF3 d\u1EEF li\u1EC7u", {
          roles: ["ke_toan", "giam_doc"],
          purpose: "Ki\u1EC3m tra vi\u1EC7c t\u1ED3n \u0111\u1ECDng v\xE0 kh\xF3a k\u1EF3.",
          steps: ["M\u1EDF 11 \u2192 Kh\xF3a k\u1EF3 d\u1EEF li\u1EC7u, ch\u1ECDn k\u1EF3, xem khung ki\u1EC3m tra (phi\u1EBFu ch\u1EDD k\xFD, ti\u1EC1n c\xF4ng ch\u1EDD duy\u1EC7t, ch\u01B0a ph\xE2n b\u1ED5, ch\u01B0a chuy\u1EC3n MISA).", 'B\u1EA5m "Kh\xF3a k\u1EF3". M\u1EDF l\u1EA1i: "M\u1EDF l\u1EA1i k\u1EF3" (ghi l\xFD do).'],
          before: ["X\u1EED l\xFD h\u1EBFt vi\u1EC7c t\u1ED3n \u0111\u1ECDng."],
          after: [],
          checklist: [],
          conditions: ["K\u1EF3 \u0111\xE3 kh\xF3a kh\xF4ng ghi / s\u1EEDa ch\u1EE9ng t\u1EEB c\xF3 ng\xE0y trong k\u1EF3."],
          related: ["kt-phan-bo", "kt-xuat-misa"],
          ui_terms: ["Kh\xF3a k\u1EF3", "M\u1EDF l\u1EA1i k\u1EF3"]
        }),
        // ---------------- 12 ----------------
        G("HD-12-01", "danh-muc", "12", "Danh m\u1EE5c n\u1EC1n", {
          roles: ["quan_tri", "giam_doc"],
          purpose: "B\u1ED9 ph\u1EADn, \u0111\u1ECBa \u0111i\u1EC3m, kho, th\u01B0\u01A1ng hi\u1EC7u, \u0111\u1ED1i t\xE1c, nh\xF3m s\u1EA3n xu\u1EA5t, m\xE1y m\xF3c.",
          steps: ['M\u1EDF 12 \u2192 Danh m\u1EE5c n\u1EC1n, ch\u1ECDn danh m\u1EE5c, "Th\xEAm m\u1EDBi" ho\u1EB7c s\u1EEDa d\xF2ng.'],
          before: [],
          after: [],
          checklist: [],
          conditions: ["Kh\xF4ng x\xF3a c\u1EE9ng, ch\u1EC9 ng\u1EEBng s\u1EED d\u1EE5ng."],
          related: [],
          ui_terms: ["Th\xEAm m\u1EDBi"]
        }),
        G("HD-12-02", "tai-khoan", "12", "T\xE0i kho\u1EA3n & ph\xE2n quy\u1EC1n", {
          roles: ["quan_tri"],
          purpose: "T\u1EA1o ng\u01B0\u1EDDi d\xF9ng, c\u1EA5p vai tr\xF2 v\xE0 ph\u1EA1m vi.",
          steps: ['M\u1EDF 12 \u2192 T\xE0i kho\u1EA3n & ph\xE2n quy\u1EC1n, "T\u1EA1o t\xE0i kho\u1EA3n" (m\u1EADt kh\u1EA9u t\u1EA1m, b\u1EAFt \u0111\u1ED5i l\u1EA7n \u0111\u1EA7u).', "C\u1EA5p vai tr\xF2, ph\u1EA1m vi x\u01B0\u1EDFng / nh\xF3m / kho, th\u1EDDi h\u1EA1n."],
          before: [],
          after: [],
          checklist: [],
          conditions: [],
          related: [],
          ui_terms: ["T\u1EA1o t\xE0i kho\u1EA3n"]
        }),
        G("HD-12-03", "uy-quyen", "12", "\u1EE6y quy\u1EC1n ph\xEA duy\u1EC7t", { roles: ["giam_doc", "truong_phong"], purpose: "Giao quy\u1EC1n duy\u1EC7t c\xF3 th\u1EDDi h\u1EA1n.", steps: ['M\u1EDF 12 \u2192 \u1EE6y quy\u1EC1n ph\xEA duy\u1EC7t, "T\u1EA1o \u1EE7y quy\u1EC1n".'], before: [], after: [], checklist: [], conditions: [], related: [], ui_terms: ["T\u1EA1o \u1EE7y quy\u1EC1n"] }),
        G("HD-12-04", "nhat-ky", "12", "Nh\u1EADt k\xFD ki\u1EC3m so\xE1t", { roles: ["quan_tri", "giam_doc", "ke_toan"], purpose: "L\u1ECBch s\u1EED m\u1ECDi thao t\xE1c; kh\xF4ng s\u1EEDa, kh\xF4ng x\xF3a \u0111\u01B0\u1EE3c.", steps: ["M\u1EDF 12 \u2192 Nh\u1EADt k\xFD ki\u1EC3m so\xE1t, l\u1ECDc theo ng\u01B0\u1EDDi, th\u1EDDi gian, \u0111\u1ED1i t\u01B0\u1EE3ng."], before: [], after: [], checklist: [], conditions: [], related: [], ui_terms: ["Nh\u1EADt k\xFD ki\u1EC3m so\xE1t"] })
      ];
      var ENRICH = {
        "ke-hoach": {
          gv: 7,
          change: 'M\u1EE5c \u0111\xEDch 1 \u0111\u1ED5i t\xEAn "S\u1EA3n xu\u1EA5t b\xE1n & l\u01B0u kho (H\xE0ng c\xF4ng ty)"; V2.11: th\u01B0\u01A1ng hi\u1EC7u ch\u1ECDn t\u1EEB Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u, l\u1ECDc theo m\u1EE5c \u0111\xEDch / kh\xE1ch / SKU; "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi" (ch\u1EDD duy\u1EC7t) ngay t\u1EA1i form; k\u1EBF th\u1EEBa sang l\u1EC7nh',
          fv: "V2.11",
          fields: [
            ["Th\u01B0\u01A1ng hi\u1EC7u", 'B\u1EAFt bu\u1ED9c, ch\u1ECDn t\u1EEB Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u. L\u1ECDc theo m\u1EE5c \u0111\xEDch v\xE0 kh\xE1ch; SKU \u0111\xE3 g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u th\xEC ph\u1EA3i \u0111\xFAng th\u01B0\u01A1ng hi\u1EC7u \u0111\xF3; th\u01B0\u01A1ng hi\u1EC7u ch\u01B0a c\xF3 b\u1EA5m "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi" (ch\u1EDD duy\u1EC7t). L\u1EC7nh t\u1EA1o t\u1EEB d\xF2ng n\xE0y mang \u0111\xFAng th\u01B0\u01A1ng hi\u1EC7u n\xE0y.'],
            ["M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t", "Ch\u1ECDn 1 trong 4: B\xE1n & l\u01B0u kho (H\xE0ng c\xF4ng ty) / H\xE0ng c\xF4ng ty theo \u0111\u01A1n s\u1EC9, h\u1EE3p \u0111\u1ED3ng / Gia c\xF4ng OEM / H\xE0ng m\u1EABu, th\u1EED nghi\u1EC7m (R&D). Quy\u1EBFt \u0111\u1ECBnh \xF4 n\xE0o b\u1EAFt bu\u1ED9c v\xE0 k\u1EBF th\u1EEBa sang l\u1EC7nh."],
            ["S\u1ED1 h\u1EE3p \u0111\u1ED3ng / M\xE3 \u0111\u01A1n h\xE0ng", "B\u1EAFt bu\u1ED9c v\u1EDBi h\xE0ng c\xF4ng ty theo h\u1EE3p \u0111\u1ED3ng v\xE0 OEM; g\u1ED9p \u0111\u01A1n th\xEC nh\u1EADp nhi\u1EC1u m\xE3, c\xE1ch nhau d\u1EA5u ph\u1EA9y. \u1EA8n v\u1EDBi h\xE0ng b\xE1n & l\u01B0u kho (h\xE0ng c\xF4ng ty)."],
            ["T\xEAn kh\xE1ch h\xE0ng / \u0110\u1ED1i t\xE1c", "B\u1EAFt bu\u1ED9c v\u1EDBi m\u1EE5c \u0111\xEDch 2, 3; m\u1EE5c \u0111\xEDch OEM ch\u1EC9 hi\u1EC7n kh\xE1ch \u0111\xE3 \u0111\xE1nh d\u1EA5u OEM."],
            ["Ghi ch\xFA m\u1EE5c \u0111\xEDch th\u1EED nghi\u1EC7m / Ng\u01B0\u1EDDi y\xEAu c\u1EA7u m\u1EABu", "B\u1EAFt bu\u1ED9c v\u1EDBi h\xE0ng m\u1EABu / R&D: l\xE0m m\u1EABu \u0111\u1EC3 l\xE0m g\xEC, ai y\xEAu c\u1EA7u."],
            ["S\u1ED1 l\u01B0\u1EE3ng c\u1EA7n \u0111\xE1p \u1EE9ng (\xF4 tr\u1EAFng)", "S\u1ED1 kh\xE1ch c\u1EA7n ho\u1EB7c s\u1ED1 mu\u1ED1n c\xF3; ng\u01B0\u1EDDi l\u1EADp nh\u1EADp."],
            ["T\u1ED3n kh\u1EA3 d\u1EE5ng, \u0111ang s\u1EA3n xu\u1EA5t, \u0111\u1EC1 xu\u1EA5t (\xF4 x\xE1m)", "Ph\u1EA7n m\u1EC1m t\u1EF1 t\xEDnh, kh\xF4ng s\u1EEDa tay."],
            ["S\u1ED1 l\u01B0\u1EE3ng quy\u1EBFt \u0111\u1ECBnh (\xF4 v\xE0ng)", "S\u1ED1 s\u1EBD ph\xE1t h\xE0nh l\u1EC7nh; kh\xE1c \u0111\u1EC1 xu\u1EA5t ph\u1EA3i ghi l\xFD do."]
          ],
          example: '\u0110\u1EA1i l\xFD H\u1ED3ng H\xE0 k\xFD H\u0110-DL01/2026 g\u1ED3m 10.000 b\u1ED9 th\u1EBBo RS #6 v\xE0 5.000 phao nano (c\xF9ng th\u01B0\u01A1ng hi\u1EC7u c\xF4ng ty) \u2192 ch\u1ECDn m\u1EE5c \u0111\xEDch 2, l\u1EADp 2 d\xF2ng (m\u1ED7i SKU m\u1ED9t d\xF2ng), c\u1EA3 hai nh\u1EADp s\u1ED1 H\u0110-DL01/2026, kh\xE1ch "\u0110\u1EA1i l\xFD C\xE2u c\xE1 H\u1ED3ng H\xE0". Duy\u1EC7t xong t\u1EA1o 2 l\u1EC7nh ri\xEAng, l\u1ECDc "S\u1ED1 h\u1EE3p \u0111\u1ED3ng" = H\u0110-DL01 \u0111\u1EC3 xem c\u1EA3 hai.',
          errors: [['"Nh\u1EADp S\u1ED1 h\u1EE3p \u0111\u1ED3ng / M\xE3 \u0111\u01A1n h\xE0ng"', 'M\u1EE5c \u0111\xEDch 2 ho\u1EB7c 3 ph\u1EA3i c\xF3 s\u1ED1 h\u1EE3p \u0111\u1ED3ng; n\u1EBFu ch\u01B0a c\xF3 h\u1EE3p \u0111\u1ED3ng m\xE0 ch\u1EC9 l\xE0m h\xE0ng b\xE1n d\u1EA7n \u2192 ch\u1ECDn "S\u1EA3n xu\u1EA5t b\xE1n & l\u01B0u kho (H\xE0ng c\xF4ng ty)".'], ['"Ch\u1ECDn th\u01B0\u01A1ng hi\u1EC7u"', 'Th\xE0nh ph\u1EA9m ch\u01B0a g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u: ch\u1ECDn trong danh s\xE1ch ho\u1EB7c b\u1EA5m "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi".'], ['"SKU \u2026 thu\u1ED9c th\u01B0\u01A1ng hi\u1EC7u kh\xE1c"', "Ch\u1ECDn \u0111\xFAng th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a SKU ho\u1EB7c ch\u1ECDn SKU kh\xE1c."], ['"Kh\xE1ch h\xE0ng ch\u01B0a c\xF3 quy\u1EC1n s\u1EED d\u1EE5ng h\u1EE3p l\u1EC7"', "C\u1EA5p quy\u1EC1n cho kh\xE1ch \u1EDF 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u (ho\u1EB7c ch\u1ECDn th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch)."], ['Th\u01B0\u01A1ng hi\u1EC7u "(ch\u1EDD duy\u1EC7t)"', "L\u01B0u nh\xE1p \u0111\u01B0\u1EE3c; nh\u1EDD ng\u01B0\u1EDDi c\xF3 quy\u1EC1n duy\u1EC7t \u1EDF 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u r\u1ED3i m\u1EDBi ph\xE1t h\xE0nh l\u1EC7nh."], ["\u0110\xE1nh nh\u1EA7m t\xEAn th\u01B0\u01A1ng hi\u1EC7u", "S\u1EEDa \u1EDF 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u (ghi l\xFD do; ch\u1EE9ng t\u1EEB \u0111\xE3 ph\xE1t h\xE0nh gi\u1EEF t\xEAn c\u0169)."], ['"ch\u01B0a \u0111\u01B0\u1EE3c \u0111\xE1nh d\u1EA5u l\xE0 kh\xE1ch gia c\xF4ng OEM"', "M\u1EDF 09. \u0110\u1ED1i t\xE1c, \u0111\xE1nh d\u1EA5u kh\xE1ch l\xE0 OEM, ho\u1EB7c ki\u1EC3m tra l\u1EA1i m\u1EE5c \u0111\xEDch."], ["B\xE1o b\u1EAFt ghi ch\xFA th\u1EED nghi\u1EC7m", "H\xE0ng m\u1EABu / R&D ph\u1EA3i ghi m\u1EE5c \u0111\xEDch v\xE0 ng\u01B0\u1EDDi y\xEAu c\u1EA7u."], ["Kh\xF4ng ch\u1ECDn \u0111\u01B0\u1EE3c s\u1EA3n ph\u1EA9m", "S\u1EA3n ph\u1EA9m ch\u01B0a c\xF3 BOM \u0111\xE3 duy\u1EC7t \u2192 03 \u2192 \u0110\u1ECBnh m\u1EE9c s\u1EA3n ph\u1EA9m (BOM)."], ["B\xE1o b\u1EAFt ghi l\xFD do", "S\u1ED1 quy\u1EBFt \u0111\u1ECBnh kh\xE1c s\u1ED1 \u0111\u1EC1 xu\u1EA5t \u2014 ghi l\xFD do."], ['Kh\xF4ng th\u1EA5y n\xFAt "+ T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t"', "K\u1EBF ho\u1EA1ch ch\u01B0a \u0111\u01B0\u1EE3c duy\u1EC7t, ho\u1EB7c \u0111\xE3 l\xEAn l\u1EC7nh \u0111\u1EE7 s\u1ED1 quy\u1EBFt \u0111\u1ECBnh."]],
          next: 'Sau khi duy\u1EC7t: b\u1EA5m "+ T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t", r\u1ED3i l\u1EADp Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0.'
        },
        "lenh-sx": {
          gv: 7,
          change: "L\u1EC7nh k\u1EBF th\u1EEBa th\u01B0\u01A1ng hi\u1EC7u, m\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t, s\u1ED1 h\u1EE3p \u0111\u1ED3ng t\u1EEB k\u1EBF ho\u1EA1ch; V2.11: th\u01B0\u01A1ng hi\u1EC7u t\u1EEB danh m\u1EE5c; ch\u1EC9 ph\xE1t h\xE0nh khi th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t, c\xF2n hi\u1EC7u l\u1EF1c, OEM \u0111\xFAng quy\u1EC1n; ch\u1ED1t th\xF4ng tin th\u01B0\u01A1ng hi\u1EC7u khi ph\xE1t h\xE0nh",
          fv: "V2.11",
          fields: [
            ["Ngu\u1ED3n g\u1ED1c l\u1EC7nh s\u1EA3n xu\u1EA5t", "Theo k\u1EBF ho\u1EA1ch s\u1EA3n xu\u1EA5t (\u0111\xE3 duy\u1EC7t) ho\u1EB7c Ph\xE1t sinh ngo\xE0i k\u1EBF ho\u1EA1ch \u2014 b\u1EAFt bu\u1ED9c ch\u1ECDn."],
            ["Ch\u1ECDn m\xE3 KHSX", "Ch\u1EC9 k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t c\xF2n s\u1ED1 l\u01B0\u1EE3ng ch\u01B0a l\xEAn l\u1EC7nh; ch\u1ECDn xong t\u1EF1 \u0111i\u1EC1n s\u1EA3n ph\u1EA9m, m\u1EE5c \u0111\xEDch, s\u1ED1 h\u1EE3p \u0111\u1ED3ng, kh\xE1ch h\xE0ng, s\u1ED1 c\xF2n l\u1EA1i."],
            ["L\xFD do ph\xE1t sinh", "B\u1EAFt bu\u1ED9c v\u1EDBi l\u1EC7nh ngo\xE0i k\u1EBF ho\u1EA1ch; Gi\xE1m \u0111\u1ED1c xem khi duy\u1EC7t."],
            ["M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t", "Theo k\u1EBF ho\u1EA1ch: l\u1EA5y t\u1EEB k\u1EBF ho\u1EA1ch (kh\xF3a). Ngo\xE0i k\u1EBF ho\u1EA1ch: ch\u1ECDn 1 trong 4, quy t\u1EAFc nh\u1EADp gi\u1ED1ng k\u1EBF ho\u1EA1ch."],
            ["S\u1ED1 h\u1EE3p \u0111\u1ED3ng / M\xE3 \u0111\u01A1n h\xE0ng", "B\u1EAFt bu\u1ED9c v\u1EDBi h\xE0ng c\xF4ng ty theo h\u1EE3p \u0111\u1ED3ng v\xE0 OEM; nhi\u1EC1u l\u1EC7nh c\u1EE7a m\u1ED9t h\u1EE3p \u0111\u1ED3ng d\xF9ng chung s\u1ED1 n\xE0y."],
            ["T\xEAn kh\xE1ch h\xE0ng / \u0110\u1ED1i t\xE1c", "Kh\xE1ch c\u1EE7a h\u1EE3p \u0111\u1ED3ng; OEM ch\u1EC9 ch\u1ECDn kh\xE1ch OEM."],
            ["S\u1EA3n ph\u1EA9m", "M\xE3 th\xE0nh ph\u1EA9m c\xF3 BOM \u0111\xE3 duy\u1EC7t \u2014 1 l\u1EC7nh 1 SKU."],
            ["Th\u01B0\u01A1ng hi\u1EC7u", 'B\u1EAFt bu\u1ED9c, 1 l\u1EC7nh 1 th\u01B0\u01A1ng hi\u1EC7u. Theo k\u1EBF ho\u1EA1ch: l\u1EA5y t\u1EEB k\u1EBF ho\u1EA1ch (kh\xF3a). Ngo\xE0i k\u1EBF ho\u1EA1ch: ch\u1ECDn t\u1EEB danh m\u1EE5c (OEM ch\u1EC9 th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch \u0111\u01B0\u1EE3c ph\xE9p); th\u01B0\u01A1ng hi\u1EC7u ch\u01B0a c\xF3 b\u1EA5m "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi". Th\u01B0\u01A1ng hi\u1EC7u ch\u1EDD duy\u1EC7t: l\u1EC7nh ch\u1EDD duy\u1EC7t, Gi\xE1m \u0111\u1ED1c ch\u1EC9 duy\u1EC7t \u0111\u01B0\u1EE3c khi th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 \u0111\u01B0\u1EE3c duy\u1EC7t.'],
            ["S\u1ED1 l\u01B0\u1EE3ng k\u1EBF ho\u1EA1ch", "T\xEDnh theo \u0111\u01A1n v\u1ECB s\u1EA3n xu\u1EA5t (b\u1ED9 / c\xE1i / c\xE2y)."],
            ["Quy c\xE1ch \u0111\xF3ng g\xF3i", "L\u1EA5y m\u1EB7c \u0111\u1ECBnh theo SKU; quy\u1EBFt \u0111\u1ECBnh c\xE1ch \u0111\xF3ng h\u1ED9p v\xE0 nh\u1EADp kho."],
            ["H\u1EA1n ho\xE0n th\xE0nh", "D\xF9ng t\xEDnh ti\u1EBFn \u0111\u1ED9 v\xE0 c\u1EA3nh b\xE1o ch\u1EADm."]
          ],
          example: 'H\u1EE3p \u0111\u1ED3ng gia c\xF4ng OEM H\u0110-OEM-26-018 c\u1EE7a H\u1EA3i Long c\xF3 2 m\xE3 phao: t\u1EA1o 2 l\u1EC7nh, m\u1ED7i l\u1EC7nh 1 SKU, c\u1EA3 hai m\u1EE5c \u0111\xEDch "Gia c\xF4ng OEM", c\xF9ng s\u1ED1 H\u0110-OEM-26-018; tr\u01B0\u1EDBc khi \u0111\xF3ng g\xF3i \u0111\u1ED1i chi\u1EBFu tem, h\u1ED9p c\u1EE7a kh\xE1ch.',
          errors: [['"V\u01B0\u1EE3t s\u1ED1 c\xF2n l\u1EA1i c\u1EE7a k\u1EBF ho\u1EA1ch"', 'Gi\u1EA3m s\u1ED1 l\u01B0\u1EE3ng; ph\u1EA7n v\u01B0\u1EE3t l\u1EADp th\xEAm l\u1EC7nh "Ph\xE1t sinh ngo\xE0i k\u1EBF ho\u1EA1ch" c\xF3 l\xFD do.'], ['Kh\xF4ng th\u1EA5y k\u1EBF ho\u1EA1ch trong "Ch\u1ECDn m\xE3 KHSX"', "K\u1EBF ho\u1EA1ch ch\u01B0a duy\u1EC7t ho\u1EB7c \u0111\xE3 l\xEAn l\u1EC7nh \u0111\u1EE7 s\u1ED1."], ["Mu\u1ED1n ch\u1ECDn nhi\u1EC1u SKU trong 1 l\u1EC7nh", "Kh\xF4ng \u0111\u01B0\u1EE3c: m\u1ED7i l\u1EC7nh 1 SKU, 1 th\u01B0\u01A1ng hi\u1EC7u \u2014 t\u1EA1o th\xEAm l\u1EC7nh, d\xF9ng chung s\u1ED1 h\u1EE3p \u0111\u1ED3ng."], ['"Nh\u1EADp S\u1ED1 h\u1EE3p \u0111\u1ED3ng / M\xE3 \u0111\u01A1n h\xE0ng"', "M\u1EE5c \u0111\xEDch 2, 3 b\u1EAFt bu\u1ED9c s\u1ED1 h\u1EE3p \u0111\u1ED3ng v\xE0 kh\xE1ch h\xE0ng."], ['"SKU ch\u01B0a c\xF3 BOM \u0111\u01B0\u1EE3c duy\u1EC7t"', "L\u1EADp v\xE0 duy\u1EC7t BOM tr\u01B0\u1EDBc."], ["Kh\xF4ng h\u1EE7y \u0111\u01B0\u1EE3c l\u1EC7nh", "L\u1EC7nh \u0111\xE3 giao v\u1EADt t\u01B0: tr\u1EA3 v\u1EADt t\u01B0, quy\u1EBFt to\xE1n r\u1ED3i \u0111\xF3ng l\u1EC7nh."], ["Kh\xF4ng \u0111\xF3ng \u0111\u01B0\u1EE3c l\u1EC7nh", "C\xF2n b\xE1n th\xE0nh ph\u1EA9m, b\u1ED9 ch\u1EDD \u0111\xF3ng h\u1ED9p, phi\u1EBFu \u0111\xF3ng h\u1ED9p ch\u1EDD nh\u1EADp ho\u1EB7c ch\u01B0a quy\u1EBFt to\xE1n v\u1EADt t\u01B0."]],
          next: "L\u1EC7nh ph\xE1t h\xE0nh / \u0111\u01B0\u1EE3c duy\u1EC7t \u2192 Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0."
        },
        "cap-vat-tu": {
          change: "V2.9: th\xEAm \xFD ngh\u0129a t\u1EEBng \xF4, v\xED d\u1EE5, l\u1ED7i th\u01B0\u1EDDng g\u1EB7p, b\u01B0\u1EDBc ti\u1EBFp theo",
          fields: [["L\u1EC7nh s\u1EA3n xu\u1EA5t / C\xF4ng \u0111o\u1EA1n", "V\u1EADt t\u01B0 c\u1EA5p cho l\u1EC7nh, c\xF4ng \u0111o\u1EA1n n\xE0o."], ["Ng\u01B0\u1EDDi nh\u1EADn v\u1EADt t\u01B0", "Ng\u01B0\u1EDDi s\u1EBD k\xFD nh\u1EADn v\xE0 ch\u1ECBu tr\xE1ch nhi\u1EC7m s\u1ED1 v\u1EADt t\u01B0 trong s\u1ED5 c\u1EE7a m\xECnh."], ["Lo\u1EA1i c\u1EA5p", "V\u1EADt t\u01B0 s\u1EA3n xu\u1EA5t theo \u0111\u1ECBnh m\u1EE9c b\u1ED9, ho\u1EB7c bao b\xEC cho b\u01B0\u1EDBc \u0111\xF3ng g\xF3i (t\xEDnh theo s\u1ED1 h\u1ED9p)."]],
          example: "L\u1EC7nh 1.000 b\u1ED9 YG #8: l\u01B0\u1EE1i 2 \xD7 1.000 \xD7 1,02 = 2.040 c\xE1i; c\u01B0\u1EDBc 0,26 m \xD7 1.000 \xD7 1,05 = 273 m.",
          errors: [["B\xE1o thi\u1EBFu t\u1ED3n", "Xem 04. Kho ho\u1EB7c l\u1EADp 09 \u2192 \u0110\u1EC1 ngh\u1ECB mua h\xE0ng."], ["Kh\xF4ng th\u1EA5y keo, d\xE2y d\xF9", 'V\u1EADt t\u01B0 ph\u1EE5 c\u1EA5p theo chu k\u1EF3 \u1EDF ph\u1EA7n "V\u1EADt t\u01B0 ph\u1EE5 theo chu k\u1EF3 s\u1EED d\u1EE5ng".']],
          next: "Kho giao, ng\u01B0\u1EDDi nh\u1EADn k\xFD nh\u1EADn \u2192 Ph\xE2n c\xF4ng s\u1EA3n xu\u1EA5t."
        },
        "bao-cao-sl": {
          change: "V2.9: th\xEAm \xFD ngh\u0129a t\u1EEBng \xF4, v\xED d\u1EE5, l\u1ED7i th\u01B0\u1EDDng g\u1EB7p, b\u01B0\u1EDBc ti\u1EBFp theo",
          fields: [["S\u1ED1 \u0111\u01B0\u1EE3c giao", "S\u1ED1 b\u1ED9 \u0111\u01B0\u1EE3c ph\xE2n c\xF4ng cho b\u1EA1n."], ["S\u1ED1 b\u1ED9 ho\xE0n th\xE0nh", "S\u1ED1 b\u1ED9 l\xE0m xong \u1EDF c\xF4ng \u0111o\u1EA1n n\xE0y."], ["Ho\u1EB7c nh\u1EADp: s\u1ED1 h\u1ED9p \u0111\u1EE7 / + s\u1ED1 b\u1ED9 l\u1EBB", "C\xE1ch nh\u1EADp kh\xE1c cho c\xF4ng \u0111o\u1EA1n cu\u1ED1i; ph\u1EA7n m\u1EC1m t\u1EF1 \u0111\u1ED5i ra b\u1ED9."], ["S\u1ED1 b\u1ED9 ch\u01B0a ho\xE0n thi\u1EC7n", "L\xE0m d\u1EDF, l\xE0m ti\u1EBFp ca sau \u2014 kh\xF4ng m\u1EA5t, kh\xF4ng t\xEDnh c\xF4ng."], ["L\u1ED7i s\u1EEDa \u0111\u01B0\u1EE3c / kh\xF4ng s\u1EEDa \u0111\u01B0\u1EE3c", "H\xE0ng l\u1ED7i ph\xE1t hi\u1EC7n \u1EDF c\xF4ng \u0111o\u1EA1n."], ["B\u1EA3ng v\u1EADt t\u01B0", "Ch\u1EC9 nh\u1EADp khi c\xF2n l\u1EA1i, tr\u1EA3 l\u1EA1i ho\u1EB7c hao h\u1EE5t."], ["Gi\u1EA3i tr\xECnh ch\xEAnh l\u1EC7ch v\u1EADt t\u01B0", "B\u1EAFt bu\u1ED9c khi d\xF9ng l\u1EC7ch qu\xE1 dung sai \u0111\u1ECBnh m\u1EE9c."]],
          example: "Giao 20 l\u01B0\u1EE1i + 5 m d\xE2y l\xE0m 10 b\u1ED9; xong 8 b\u1ED9, 2 b\u1ED9 d\u1EDF \u2192 \u0111\u1ECBnh m\u1EE9c 20 l\u01B0\u1EE1i, 5 m (t\xEDnh c\u1EA3 b\u1ED9 d\u1EDF) \u2192 kh\xF4ng l\u1EC7ch.",
          errors: [['"Ph\u1EA3i nh\u1EADp gi\u1EA3i tr\xECnh ch\xEAnh l\u1EC7ch"', "Ghi l\xFD do (r\u01A1i, cong, l\u1ED7i\u2026) v\xE0o \xF4 gi\u1EA3i tr\xECnh."], ['"V\u01B0\u1EE3t s\u1ED1 \u0111ang gi\u1EEF trong s\u1ED5"', "B\u1EA1n nh\u1EADp c\xF2n l\u1EA1i / tr\u1EA3 l\u1EA1i nhi\u1EC1u h\u01A1n s\u1ED1 \u0111\xE3 nh\u1EADn \u2014 ki\u1EC3m tra l\u1EA1i."]],
          next: "QC / qu\u1EA3n l\xFD nghi\u1EC7m thu; b\u1ED9 \u0111\u1EA1t QC c\xF4ng \u0111o\u1EA1n cu\u1ED1i chuy\u1EC3n sang ch\u1EDD \u0111\xF3ng h\u1ED9p."
        },
        "ban-thanh-pham": {
          change: "V2.12: th\u1EBBo ch\u1EC9 \u0111\xF3ng h\u1ED9p \u0111\u1EE7 b\u1ED9; b\u1ED9 l\u1EBB gi\u1EEF l\u1EA1i ch\u1EDD gh\xE9p h\u1ED9p",
          fields: [["S\u1ED1 h\u1ED9p \u0111\u1EE7", "S\u1ED1 h\u1ED9p \u0111\xF3ng \u0111\u1EE7 quy c\xE1ch."], ["B\u1ED9 l\u1EBB", "Th\u1EBBo: kh\xF4ng \u0111\xF3ng h\u1ED9p l\u1EBB, b\u1ED9 l\u1EBB \u1EDF l\u1EA1i ch\u1EDD gh\xE9p h\u1ED9p. Nh\xF3m kh\xE1c: ph\u1EA3i \xEDt h\u01A1n s\u1ED1 b\u1ED9 / h\u1ED9p v\xE0 ghi l\xFD do."], ["Bao b\xEC th\u1EF1c d\xF9ng", "B\u1ECF tr\u1ED1ng = \u0111\xFAng theo s\u1ED1 h\u1ED9p; l\u1EC7ch ph\u1EA3i gi\u1EA3i tr\xECnh."]],
          example: "95 b\u1ED9 \u0111\u1EA1t, h\u1ED9p 10 \u2192 \u0111\xF3ng 9 h\u1ED9p; 5 b\u1ED9 l\u1EBB \u1EDF l\u1EA1i (\u0111\xE3 t\xEDnh 4.500\u0111). H\xF4m sau th\xEAm 5 b\u1ED9 \u0111\u1EA1t (+4.500\u0111) \u2192 \u0111\xF3ng h\u1ED9p th\u1EE9 10, kh\xF4ng t\xEDnh th\xEAm.",
          errors: [['"S\u1ED1 b\u1ED9 l\u1EA5y t\u1EEB c\xE1c l\xF4 kh\xF4ng kh\u1EDBp"', "T\u1ED5ng b\u1ED9 ph\u1EA3i b\u1EB1ng s\u1ED1 h\u1ED9p \xD7 quy c\xE1ch."], ['"Th\u1EBBo ch\u1EC9 \u0111\xF3ng h\u1ED9p \u0111\u1EE7 \u2026 b\u1ED9"', "B\u1ECF \xF4 b\u1ED9 l\u1EBB; s\u1ED1 b\u1ED9 l\u1EBB \u1EDF l\u1EA1i ch\u1EDD gh\xE9p h\u1ED9p sau."], ["Kh\xF4ng th\u1EA5y n\xFAt \u0110\xF3ng h\u1ED9p", "B\u1ED9 ch\u01B0a \u0111\u01B0\u1EE3c QC nghi\u1EC7m thu \u0111\u1EA1t."]],
          next: "\u0110\u1EC1 ngh\u1ECB nh\u1EADp kho \u1EDF 02 \u2192 Y\xEAu c\u1EA7u nh\u1EADp th\xE0nh ph\u1EA9m."
        },
        "nhap-tp": {
          change: "V2.9: th\xEAm \xFD ngh\u0129a t\u1EEBng \xF4, v\xED d\u1EE5, l\u1ED7i th\u01B0\u1EDDng g\u1EB7p, b\u01B0\u1EDBc ti\u1EBFp theo",
          fields: [["L\u1EC7nh", "Ch\u1EC9 hi\u1EC7n l\u1EC7nh c\xF3 h\xE0ng \u0111\u1EA1t QC ch\u01B0a nh\u1EADp."], ["S\u1ED1 h\u1ED9p nh\u1EADn l\u1EA7n n\xE0y (kho)", "S\u1ED1 h\u1ED9p kho \u0111\u1EBFm th\u1EF1c t\u1EBF."]],
          example: "\u0110\u1EC1 ngh\u1ECB 2 h\u1ED9p 20 b\u1ED9 = 40 b\u1ED9; kho nh\u1EADn 1 h\u1ED9p \u2192 ghi 20 b\u1ED9, c\xF2n ch\u1EDD 1 h\u1ED9p.",
          errors: [['"Ch\u01B0a c\xF3 phi\u1EBFu \u0111\xF3ng h\u1ED9p ch\u1EDD nh\u1EADp kho"', "\u0110\xF3ng h\u1ED9p tr\u01B0\u1EDBc \u1EDF Qu\u1EA3n l\xFD b\xE1n th\xE0nh ph\u1EA9m."], ['"Phi\u1EBFu \u2026 c\xF3 h\u1ED9p ch\u01B0a \u0111\u1EE7 b\u1ED9"', "Th\u1EBBo ch\u1EC9 nh\u1EADp h\u1ED9p \u0111\u1EE7 b\u1ED9: h\u1EE7y phi\u1EBFu \u0111\xF3ng h\u1ED9p l\u1EBB c\u0169 \u0111\u1EC3 b\u1ED9 l\u1EBB tr\u1EDF v\u1EC1 ch\u1EDD gh\xE9p h\u1ED9p."]],
          next: "H\xE0ng v\xE0o t\u1ED3n kho b\xE1n \u0111\u01B0\u1EE3c \u2192 Giao h\xE0ng (09)."
        },
        "kho": {
          gv: 2,
          fv: "V2.9",
          change: "V2.9 m\u1EE5c 4: phi\u1EBFu nh\u1EADp ghi r\xF5 lo\u1EA1i nh\u1EADp; danh m\u1EE5c kh\xF4ng t\u1EA1o t\u1ED3n; ch\u1EB7n nh\u1EADp tr\xF9ng t\u1ED3n \u0111\u1EA7u k\u1EF3",
          fields: [["Lo\u1EA1i phi\u1EBFu", "Phi\u1EBFu nh\u1EADp ho\u1EB7c phi\u1EBFu xu\u1EA5t."], ["Lo\u1EA1i nh\u1EADp kho", "T\u1ED3n \u0111\u1EA7u k\u1EF3 / mua ngo\xE0i / NVL kh\xE1ch gia c\xF4ng / b\xE1n th\xE0nh ph\u1EA9m t\u1EF1 s\u1EA3n xu\u1EA5t / chuy\u1EC3n n\u1ED9i b\u1ED9 / kh\xE1c."], ["Ng\u01B0\u1EDDi nh\u1EADn (k\xFD nh\u1EADn)", "Ng\u01B0\u1EDDi kh\xE1c ng\u01B0\u1EDDi l\u1EADp; t\u1ED3n ch\u1EC9 thay \u0111\u1ED5i khi ng\u01B0\u1EDDi nh\u1EADn k\xFD."], ["Ch\u1EE9ng t\u1EEB li\xEAn quan", "S\u1ED1 h\xF3a \u0111\u01A1n, \u0111\u01A1n mua, l\u1EC7nh s\u1EA3n xu\u1EA5t\u2026"]],
          example: "B\u1EAFt \u0111\u1EA7u d\xF9ng ph\u1EA7n m\u1EC1m: nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3 LUOI-06 260.000 c\xE1i t\u1EA1i K01, th\u1EE7 kho Ch\xE2u k\xFD.",
          errors: [['"\u0110\xE3 c\xF3 phi\u1EBFu nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3"', "M\u1ED7i v\u1EADt t\u01B0 / kho ch\u1EC9 nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3 m\u1ED9t l\u1EA7n; ch\xEAnh l\u1EC7ch x\u1EED l\xFD b\u1EB1ng ki\u1EC3m k\xEA \u0111i\u1EC1u ch\u1EC9nh."], ['"Chuy\u1EC3n t\u1EEB kho kinh doanh\u2026"', "L\u1EADp t\u1EA1i 03 \u2192 Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u \u2192 Chuy\u1EC3n h\xE0ng kinh doanh."]],
          next: "Ng\u01B0\u1EDDi nh\u1EADn k\xFD nh\u1EADn; s\u1ED1 li\u1EC7u v\xE0o nh\u1EADp xu\u1EA5t t\u1ED3n."
        },
        "dm-nvl": {
          gv: 3,
          change: "V2.11: bao b\xEC / tem g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u (c\u1EA3nh b\xE1o d\xF9ng sai bao b\xEC, tem)",
          fields: [["Bao b\xEC / tem ri\xEAng c\u1EE7a th\u01B0\u01A1ng hi\u1EC7u", "Ch\u1EC9 v\u1EDBi nh\xF3m Bao b\xEC: ch\u1ECDn th\u01B0\u01A1ng hi\u1EC7u in tr\xEAn h\u1ED9p, tem (S\u1EEDa \u2192 \xF4 n\xE0y). \u0110\u1ECBnh m\u1EE9c c\u1EE7a th\u01B0\u01A1ng hi\u1EC7u kh\xE1c d\xF9ng bao b\xEC n\xE0y s\u1EBD b\u1ECB c\u1EA3nh b\xE1o. \u0110\u1EC3 tr\u1ED1ng = d\xF9ng chung."], ["M\xE3 / T\xEAn / \u0110\u01A1n v\u1ECB nh\u1EADp kho", "Khai b\xE1o, kh\xF4ng c\xF3 s\u1ED1 l\u01B0\u1EE3ng t\u1ED3n."], ["Nh\xF3m v\u1EADt t\u01B0, c\xE1ch t\xEDnh ti\xEAu hao", "Quy\u1EBFt \u0111\u1ECBnh c\xE1ch c\u1EA5p v\xE0 quy\u1EBFt to\xE1n v\u1EADt t\u01B0."]],
          example: "Khai b\xE1o LUOI-06 xong, t\u1ED3n = 0; mu\u1ED1n c\xF3 t\u1ED3n ph\u1EA3i l\u1EADp phi\u1EBFu nh\u1EADp \u1EDF 04. Kho.",
          errors: [["Kh\xF4ng \u0111\u1ED5i \u0111\u01B0\u1EE3c m\xE3", "M\xE3 \u0111\xE3 d\xF9ng tr\xEAn ch\u1EE9ng t\u1EEB."], ["Kh\xF4ng ng\u1EEBng d\xF9ng \u0111\u01B0\u1EE3c", "C\xF2n t\u1ED3n ho\u1EB7c \u0111ang trong BOM \u0111ang d\xF9ng."]],
          next: "Nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3 / mua h\xE0ng, r\u1ED3i d\xF9ng trong BOM."
        },
        "san-luong": {
          change: "V2.9: th\xEAm v\xED d\u1EE5, l\u1ED7i th\u01B0\u1EDDng g\u1EB7p",
          fields: [["\u0110\u01A1n gi\xE1 (\u0111/b\u1ED9)", "Theo nh\xF3m v\xE0 c\xF4ng \u0111o\u1EA1n."], ["Hi\u1EC7u l\u1EF1c t\u1EEB", "Ng\xE0y b\u1EAFt \u0111\u1EA7u \xE1p d\u1EE5ng; gi\xE1 c\u0169 gi\u1EEF l\u1ECBch s\u1EED."]],
          example: "3 b\u1ED9 l\u1EBB = 2.700\u0111; 8 b\u1ED9 h\xF4m nay + 2 b\u1ED9 h\xF4m sau = 9.000\u0111; \u0111\xF3ng h\u1ED9p kh\xF4ng t\xEDnh th\xEAm.",
          errors: [["Kh\xF4ng c\xF3 d\xF2ng ti\u1EC1n c\xF4ng", "B\xE1o c\xE1o ch\u01B0a nghi\u1EC7m thu, ho\u1EB7c ch\u01B0a c\xF3 \u0111\u01A1n gi\xE1 \u0111\xE3 duy\u1EC7t cho c\xF4ng \u0111o\u1EA1n cu\u1ED1i."], ['"Ti\u1EC1n c\xF4ng th\u1EBBo 900\u0111/b\u1ED9 \u0111\u1EA1t QC \u0111\xE3 g\u1ED3m \u0111\xF3ng h\u1ED9p\u2026"', 'Th\u1EBBo kh\xF4ng c\xF3 \u0111\u01A1n gi\xE1 \u0111\xF3ng h\u1ED9p ri\xEAng; ch\u1EC9 s\u1EEDa \u0111\u01A1n gi\xE1 c\xF4ng \u0111o\u1EA1n "Ho\xE0n thi\u1EC7n & QC cu\u1ED1i".']],
          next: "Ti\u1EC1n c\xF4ng \u0111\xE3 duy\u1EC7t v\xE0o gi\xE1 th\xE0nh v\xE0 b\u1EA3ng ti\u1EC1n c\xF4ng xu\u1EA5t MISA."
        },
        "dt-don-mua": {
          change: "V2.9: th\xEAm v\xED d\u1EE5, l\u1ED7i th\u01B0\u1EDDng g\u1EB7p",
          fields: [["Nh\xE0 cung c\u1EA5p, kho nh\u1EADn", "L\u1EA5y t\u1EEB danh m\u1EE5c \u0111\u1ED1i t\xE1c v\xE0 kho."], ["Theo \u0111\u1EC1 ngh\u1ECB mua", "Ch\u1EC9 \u0111\u1EC1 ngh\u1ECB \u0111\xE3 duy\u1EC7t."]],
          example: "\u0110\u1EB7t 100.000 l\u01B0\u1EE1i #6 gi\xE1 350\u0111; v\u1EC1 60.000 \u2192 c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 21.000.000\u0111.",
          errors: [['"V\u01B0\u1EE3t s\u1ED1 c\xF2n ph\u1EA3i nh\u1EADn"', "Kh\xF4ng nh\u1EADn qu\xE1 s\u1ED1 \u0111\u1EB7t."], ['"Kho ch\u01B0a c\xF3 th\u1EE7 kho"', "Khai b\xE1o th\u1EE7 kho \u1EDF 12 \u2192 Danh m\u1EE5c n\u1EC1n."]],
          next: "Th\u1EE7 kho k\xFD s\u1ED1 th\u1EF1c nh\u1EADn \u1EDF 04. Kho."
        },
        "dt-giao-hang": { change: "V2.9: th\xEAm v\xED d\u1EE5, l\u1ED7i th\u01B0\u1EDDng g\u1EB7p", fields: [["Kho xu\u1EA5t / h\xE0ng", "Ch\u1EC9 hi\u1EC7n h\xE0ng c\xF3 t\u1ED3n kh\u1EA3 d\u1EE5ng."]], example: "Giao 2.000 b\u1ED9 RS #6 gi\xE1 1.500\u0111 \u2192 ph\u1EA3i thu 3.000.000\u0111.", errors: [["B\xE1o kh\xF4ng \u0111\u1EE7 kh\u1EA3 d\u1EE5ng", "B\u1ED9 ch\u1EDD \u0111\xF3ng h\u1ED9p ch\u01B0a ph\u1EA3i t\u1ED3n kho b\xE1n \u0111\u01B0\u1EE3c."]], next: "Th\u1EE7 kho x\xE1c nh\u1EADn xu\u1EA5t; kh\xE1ch nghi\u1EC7m thu." },
        "kt-xuat-misa": {
          change: "V2.9: th\xEAm v\xED d\u1EE5, l\u1ED7i th\u01B0\u1EDDng g\u1EB7p",
          fields: [["Lo\u1EA1i ch\u1EE9ng t\u1EEB", "Nh\u1EADp kho, xu\u1EA5t kho, nh\u1EADp th\xE0nh ph\u1EA9m, xu\u1EA5t b\xE1n, b\u1EA3ng ti\u1EC1n c\xF4ng."], ["M\xE3 MISA", "M\xE3 t\u01B0\u01A1ng \u1EE9ng b\xEAn MISA; ch\u01B0a \xE1nh x\u1EA1 th\xEC xu\u1EA5t m\xE3 n\u1ED9i b\u1ED9."]],
          example: "K\u1EF3 12/2026: xu\u1EA5t 18 d\xF2ng phi\u1EBFu nh\u1EADp kho \u2192 file MISA-NHAP_KHO-202612-01.xlsx.",
          errors: [['"Kh\xF4ng c\xF2n ch\u1EE9ng t\u1EEB ch\u01B0a chuy\u1EC3n"', "\u0110\xE3 xu\u1EA5t h\u1EBFt \u2014 t\u1EA3i l\u1EA1i file \u1EDF l\xF4 c\u0169."]],
          next: "Nh\u1EADp v\xE0o MISA, \u0111\u1ED1i chi\u1EBFu \u1EDF 11 \u2192 \u0110\u1ED1i chi\u1EBFu MISA."
        }
      };
      for (const g of GUIDES) {
        const e = ENRICH[g.route];
        if (e) {
          Object.assign(g, { fields: e.fields, example: e.example, errors: e.errors, next: e.next, change: e.change, gv: e.gv || g.gv + 1, fv: e.fv || g.fv });
        }
      }
      var HD0702 = GUIDES.find((g) => g.code === "HD-07-02");
      Object.assign(HD0702, {
        module: "01",
        title: "H\u01B0\u1EDBng d\u1EABn s\u1EED d\u1EE5ng",
        fv: "V2.9",
        gv: 2,
        change: "V2.9 m\u1EE5c 1\u20132: chuy\u1EC3n l\xEAn nh\xF3m 01, chia 10 khu v\u1EF1c, thi\u1EBFt l\u1EADp ban \u0111\u1EA7u 14 b\u01B0\u1EDBc",
        purpose: "H\u01B0\u1EDBng d\u1EABn thi\u1EBFt l\u1EADp v\xE0 l\xE0m vi\u1EC7c t\u1EEBng b\u01B0\u1EDBc: thi\u1EBFt l\u1EADp ban \u0111\u1EA7u, c\xE1c quy tr\xECnh, h\u01B0\u1EDBng d\u1EABn theo v\u1ECB tr\xED, video v\xE0 t\xE0i li\u1EC7u.",
        steps: [
          "M\u1EDF 01. T\u1ED5ng quan \u2192 H\u01B0\u1EDBng d\u1EABn s\u1EED d\u1EE5ng.",
          "Ch\u1ECDn khu v\u1EF1c: Thi\u1EBFt l\u1EADp ban \u0111\u1EA7u, Quy tr\xECnh s\u1EA3n xu\u1EA5t, Kho & v\u1EADt t\u01B0, Ch\u1EA5t l\u01B0\u1EE3ng, Ti\u1EC1n c\xF4ng, Gi\xE1 th\xE0nh & gi\xE1 b\xE1n, Gia c\xF4ng OEM, K\u1EBF to\xE1n & MISA, Theo v\u1ECB tr\xED, Video & t\xE0i li\u1EC7u, ho\u1EB7c Tra c\u1EE9u t\u1EA5t c\u1EA3.",
          'Thi\u1EBFt l\u1EADp ban \u0111\u1EA7u: l\xE0m l\u1EA7n l\u01B0\u1EE3t 14 b\u01B0\u1EDBc; tr\u1EA1ng th\xE1i t\u1EF1 c\u1EADp nh\u1EADt theo d\u1EEF li\u1EC7u; b\u1EA5m "Ti\u1EBFp t\u1EE5c b\u01B0\u1EDBc \u0111ang l\xE0m".',
          'Tr\xEAn m\u1ECDi m\xE0n h\xECnh: b\u1EA5m "? H\u01B0\u1EDBng d\u1EABn" \u0111\u1EC3 xem h\u01B0\u1EDBng d\u1EABn c\u1EE7a m\xE0n h\xECnh \u0111\xF3 (kh\xF4ng m\u1EA5t d\u1EEF li\u1EC7u \u0111ang nh\u1EADp).',
          'Ng\u01B0\u1EDDi c\xF3 quy\u1EC1n: "T\u1EA1o h\u01B0\u1EDBng d\u1EABn m\u1EDBi", "C\u1EADp nh\u1EADt h\u01B0\u1EDBng d\u1EABn", \u0111\xEDnh k\xE8m \u1EA3nh / video / t\xE0i li\u1EC7u, "X\xE1c nh\u1EADn \u0111\xE3 ki\u1EC3m tra".'
        ],
        ui_terms: ["H\u01B0\u1EDBng d\u1EABn s\u1EED d\u1EE5ng", "Ti\u1EBFp t\u1EE5c b\u01B0\u1EDBc \u0111ang l\xE0m", "? H\u01B0\u1EDBng d\u1EABn", "T\u1EA1o h\u01B0\u1EDBng d\u1EABn m\u1EDBi", "C\u1EADp nh\u1EADt h\u01B0\u1EDBng d\u1EABn", "X\xE1c nh\u1EADn \u0111\xE3 ki\u1EC3m tra"]
      });
      var AREAS = [
        ["thiet_lap", "Thi\u1EBFt l\u1EADp ban \u0111\u1EA7u"],
        ["san_xuat", "Quy tr\xECnh s\u1EA3n xu\u1EA5t"],
        ["kho_vat_tu", "Quy tr\xECnh qu\u1EA3n l\xFD kho v\xE0 v\u1EADt t\u01B0"],
        ["chat_luong", "Quy tr\xECnh qu\u1EA3n l\xFD ch\u1EA5t l\u01B0\u1EE3ng"],
        ["tien_cong", "Quy tr\xECnh t\xEDnh ti\u1EC1n c\xF4ng"],
        ["gia_thanh", "Quy tr\xECnh t\xEDnh gi\xE1 th\xE0nh v\xE0 gi\xE1 b\xE1n"],
        ["oem", "Quy tr\xECnh nh\u1EADn gia c\xF4ng OEM"],
        ["ke_toan", "Quy tr\xECnh \u0111\u1ED1i chi\u1EBFu k\u1EBF to\xE1n v\xE0 MISA"],
        ["vi_tri", "H\u01B0\u1EDBng d\u1EABn theo v\u1ECB tr\xED nh\xE2n s\u1EF1"],
        ["video", "Video v\xE0 t\xE0i li\u1EC7u h\u01B0\u1EDBng d\u1EABn"]
      ];
      var S = (t, r) => ({ t, r });
      var Q = (code, area, title, o) => ({ code, area, title, kind: "quy_trinh", route: o.route, module: o.module || "01", gv: o.gv || 1, change: o.change || "Ban h\xE0nh theo V2.9", video_status: "chua_co", fv: "V2.9", incomplete: null, before: [], after: [], checklist: [], conditions: [], related: [], ui_terms: [], ...o });
      var PROCESS_GUIDES = [
        Q("QT-SX-01", "san_xuat", "Quy tr\xECnh s\u1EA3n xu\u1EA5t t\u1EEB k\u1EBF ho\u1EA1ch \u0111\u1EBFn \u0111\xF3ng l\u1EC7nh", {
          route: "lenh-sx",
          gv: 3,
          change: "B\u01B0\u1EDBc 1: 4 m\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t, s\u1ED1 h\u1EE3p \u0111\u1ED3ng; b\u01B0\u1EDBc 3: l\u1EC7nh t\u1EEB k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t (t\u1EF1 tr\u1EEB l\xF9i), l\u1EC7nh ngo\xE0i k\u1EBF ho\u1EA1ch c\xF3 l\xFD do v\xE0 ch\u1EDD duy\u1EC7t",
          roles: [...MGR, "qc", "kho", "nhan_vien", "ke_toan"],
          purpose: "Th\u1EE9 t\u1EF1 l\xE0m vi\u1EC7c chu\u1EA9n cho m\u1ED7i l\u1EC7nh. M\u1ED9t l\u1EC7nh c\xF3 th\u1EC3 l\xE0m nhi\u1EC1u l\u1EA7n theo ca, l\xF4, \u0111\u1EE3t c\u1EA5p v\u1EADt t\u01B0, \u0111\u1EE3t nh\u1EADp kho, \u0111\u1EE3t giao h\xE0ng \u2014 m\u1ED7i l\u1EA7n l\xE0 m\u1ED9t ch\u1EE9ng t\u1EEB ri\xEAng, kh\xF4ng nh\u1EADp l\u1EA1i s\u1ED1 \u0111\xE3 c\xF3.",
          steps: [
            S("1. L\u1EADp k\u1EBF ho\u1EA1ch s\u1EA3n xu\u1EA5t (qu\u1EA3n l\xFD): ch\u1ECDn \u0111\xFAng 1 trong 4 m\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t; h\xE0ng theo h\u1EE3p \u0111\u1ED3ng / OEM nh\u1EADp s\u1ED1 h\u1EE3p \u0111\u1ED3ng v\xE0 kh\xE1ch h\xE0ng; m\u1ED7i SKU m\u1ED9t d\xF2ng.", "ke-hoach"),
            S("2. Ph\xEA duy\u1EC7t k\u1EBF ho\u1EA1ch (gi\xE1m \u0111\u1ED1c).", "phe-duyet"),
            S('3. L\u1EADp l\u1EC7nh s\u1EA3n xu\u1EA5t: tr\xEAn k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t b\u1EA5m "+ T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t" (c\xF3 th\u1EC3 chia nhi\u1EC1u l\u1EC7nh, kh\xF4ng v\u01B0\u1EE3t s\u1ED1 c\xF2n l\u1EA1i). L\u1EC7nh \u0111\u1ED9t xu\u1EA5t ch\u1ECDn "Ph\xE1t sinh ngo\xE0i k\u1EBF ho\u1EA1ch", ghi l\xFD do, ch\u1EDD Gi\xE1m \u0111\u1ED1c duy\u1EC7t.', "lenh-sx"),
            S("4. Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0 theo l\u1EC7nh / c\xF4ng \u0111o\u1EA1n.", "cap-vat-tu"),
            S("5. B\xE0n giao v\u1EADt t\u01B0: kho giao, ng\u01B0\u1EDDi nh\u1EADn k\xFD nh\u1EADn s\u1ED1 th\u1EF1c nh\u1EADn.", "kho"),
            S("6. Ph\xE2n c\xF4ng nh\xE2n vi\xEAn theo c\xF4ng \u0111o\u1EA1n, m\xE1y, h\u1EA1n.", "phan-cong"),
            S("7. S\u1EA3n xu\u1EA5t theo SOP / video c\xF4ng \u0111o\u1EA1n.", "phan-cong"),
            S("8. B\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng theo s\u1ED1 b\u1ED9 th\u1EF1c t\u1EBF, k\xE8m v\u1EADt t\u01B0 c\xF2n gi\u1EEF / tr\u1EA3 l\u1EA1i.", "bao-cao-sl"),
            S("9. QC nghi\u1EC7m thu (ng\u01B0\u1EDDi b\xE1o c\xE1o kh\xF4ng t\u1EF1 nghi\u1EC7m thu).", "bao-cao-sl"),
            S("10. Quy\u1EBFt to\xE1n v\u1EADt t\u01B0: tr\u1EA3 v\u1EADt t\u01B0 th\u1EEBa, gi\u1EA3i tr\xECnh ch\xEAnh l\u1EC7ch.", "lenh-sx"),
            S("11. Qu\u1EA3n l\xFD b\xE1n th\xE0nh ph\u1EA9m: b\xE0n giao c\xF4ng \u0111o\u1EA1n, l\xE0m ti\u1EBFp ca sau, \u0111\xF3ng h\u1ED9p.", "ban-thanh-pham"),
            S("12. Y\xEAu c\u1EA7u nh\u1EADp th\xE0nh ph\u1EA9m theo phi\u1EBFu \u0111\xF3ng h\u1ED9p.", "nhap-tp"),
            S("13. Kho x\xE1c nh\u1EADn nh\u1EADp kho theo s\u1ED1 h\u1ED9p th\u1EF1c nh\u1EADn.", "nhap-tp"),
            S("14. Duy\u1EC7t ti\u1EC1n c\xF4ng; xem gi\xE1 th\xE0nh l\u1EC7nh.", "san-luong"),
            S("15. K\u1EBF to\xE1n \u0111\u1ED1i chi\u1EBFu l\u1EC7nh; qu\u1EA3n l\xFD \u0111\xF3ng l\u1EC7nh.", "kt-lenh")
          ],
          conditions: ["M\u1ED7i b\u01B0\u1EDBc d\xF9ng ch\u1EE9ng t\u1EEB c\u1EE7a b\u01B0\u1EDBc tr\u01B0\u1EDBc l\xE0m ngu\u1ED3n; kh\xF4ng c\xF3 b\u01B0\u1EDBc n\xE0o nh\u1EADp l\u1EA1i s\u1ED1 li\u1EC7u \u0111\xE3 c\xF3.", 'Xem t\xECnh tr\u1EA1ng t\u1EEBng b\u01B0\u1EDBc c\u1EE7a m\u1ED9t l\u1EC7nh c\u1EE5 th\u1EC3 \u1EDF \xF4 "Theo d\xF5i m\u1ED9t l\u1EC7nh" b\xEAn d\u01B0\u1EDBi.']
        }),
        Q("QT-SX-02", "san_xuat", "Th\u1EBBo bu\u1ED9c s\u1EB5n: khai b\xE1o m\xE3, \u0111\u1ECBnh m\u1EE9c, \u0111\xF3ng h\u1ED9p, ti\u1EC1n c\xF4ng", {
          route: "san-pham",
          roles: [...MGR, "ky_thuat", "kho", "nhan_vien", "ke_toan"],
          purpose: "M\u1ED9t b\u1ED9 th\u1EBBo = 2 l\u01B0\u1EE1i c\xE2u + 1 \u0111o\u1EA1n d\xE2y theo \u0111\u1ECBnh m\u1EE9c. \u0110\xF3ng h\u1ED9p 10 b\u1ED9, 20 b\u1ED9 ho\u1EB7c quy c\xE1ch c\xE0i \u0111\u1EB7t.",
          steps: [
            S("T\u1EA1o m\xE3 l\u01B0\u1EE1i c\xE2u (NVL ch\xEDnh, \u0111\u01A1n v\u1ECB c\xE1i, theo \u0111\u1ECBnh m\u1EE9c t\u1EEBng b\u1ED9). VD: LUOI-06.", "dm-nvl"),
            S("T\u1EA1o m\xE3 d\xE2y th\u1EBBo theo m\xE9t (NVL ch\xEDnh; nh\u1EADp theo m, d\xF9ng theo cm, h\u1EC7 s\u1ED1 100). VD: CUOC-THEO-M.", "dm-nvl"),
            S("T\u1EA1o v\u1EADt t\u01B0 ph\u1EE5 keo, d\xE2y d\xF9 (V\u1EADt t\u01B0 ph\u1EE5, theo chu k\u1EF3 s\u1EED d\u1EE5ng).", "dm-nvl"),
            S("T\u1EA1o h\u1ED9p, tem nh\xE3n (Bao b\xEC, theo s\u1ED1 h\u1ED9p khi \u0111\xF3ng g\xF3i).", "dm-nvl"),
            S("T\u1EA1o b\xE1n th\xE0nh ph\u1EA9m n\u1EBFu theo d\xF5i ri\xEAng (VD: th\u1EBBo \u0111\xE3 bu\u1ED9c l\u01B0\u1EE1i, ch\u01B0a ho\xE0n thi\u1EC7n).", "dm-btp"),
            S("T\u1EA1o th\xE0nh ph\u1EA9m (\u0111\u01A1n v\u1ECB b\u1ED9). VD: THEO-RS-06.", "san-pham"),
            S("L\u1EADp BOM theo 1 b\u1ED9: 2 l\u01B0\u1EE1i, d\xE2y 0,22 m (+ hao h\u1EE5t); bao b\xEC theo 1 h\u1ED9p: 1 h\u1ED9p + 1 tem. Ng\u01B0\u1EDDi kh\xE1c duy\u1EC7t.", "san-pham"),
            S("Khai b\xE1o quy c\xE1ch h\u1ED9p 10 / 20 b\u1ED9, ch\u1ECDn m\u1EB7c \u0111\u1ECBnh.", "dm-quy-cach"),
            S("\u0110\u01A1n gi\xE1 ti\u1EC1n c\xF4ng: 900\u0111/b\u1ED9 ho\xE0n thi\u1EC7n \u0111\u1EA1t QC (h\u1ED9p 10 = 9.000\u0111, h\u1ED9p 20 = 18.000\u0111), \u0111\xE3 g\u1ED3m \u0111\xF3ng h\u1ED9p v\xE0 d\xE1n tem.", "san-luong"),
            S("C\u1EA5p keo, d\xE2y d\xF9 theo chu k\u1EF3; k\u1EBFt th\xFAc chu k\u1EF3 khi h\u1EBFt.", "cap-vat-tu")
          ],
          conditions: ["B\u1ED9 l\u1EBB \u0111\u1EA1t QC v\u1EABn ghi c\xF4ng 900\u0111/b\u1ED9; gom b\u1ED9 l\u1EBB th\xE0nh h\u1ED9p kh\xF4ng t\xEDnh c\xF4ng l\u1EA7n n\u1EEFa.", "B\u1ED9 ch\u1EDD \u0111\xF3ng h\u1ED9p ch\u01B0a ph\u1EA3i t\u1ED3n kho b\xE1n \u0111\u01B0\u1EE3c."]
        }),
        Q("QT-SX-03", "san_xuat", "Tr\u1EE5c bu\u1ED9c s\u1EB5n", {
          route: "san-pham",
          roles: [...MGR, "ky_thuat", "nhan_vien"],
          purpose: "Khai b\xE1o v\xE0 s\u1EA3n xu\u1EA5t tr\u1EE5c bu\u1ED9c s\u1EB5n theo c\xF9ng nguy\xEAn t\u1EAFc: \u0111\u1ECBnh m\u1EE9c theo \u0111\u01A1n v\u1ECB s\u1EA3n xu\u1EA5t, b\xE1o c\xE1o theo s\u1ED1 th\u1EF1c t\u1EBF.",
          steps: [S("T\u1EA1o d\xE2y tr\u1EE5c, khoen\u2026 (NVL ch\xEDnh) v\xE0 bao b\xEC.", "dm-nvl"), S("T\u1EA1o th\xE0nh ph\u1EA9m tr\u1EE5c (\u0111\u01A1n v\u1ECB c\xE2y / b\u1ED9) v\xE0 BOM.", "san-pham"), S("Khai b\xE1o nh\xF3m s\u1EA3n xu\u1EA5t tr\u1EE5c v\xE0 c\xF4ng \u0111o\u1EA1n.", "danh-muc"), S("L\u1EADp \u0111\u01A1n gi\xE1 ti\u1EC1n c\xF4ng c\xF4ng \u0111o\u1EA1n cu\u1ED1i cho tr\u1EE5c (ch\u01B0a c\xF3 trong d\u1EEF li\u1EC7u m\u1EABu).", "san-luong"), S("S\u1EA3n xu\u1EA5t theo Quy tr\xECnh s\u1EA3n xu\u1EA5t chung.", "lenh-sx")],
          incomplete: "\u0110\u01A1n gi\xE1 ti\u1EC1n c\xF4ng tr\u1EE5c ch\u01B0a \u0111\u01B0\u1EE3c c\xF4ng ty x\xE1c nh\u1EADn; quy c\xE1ch \u0111\xF3ng g\xF3i tr\u1EE5c ch\u01B0a khai b\xE1o."
        }),
        Q("QT-SX-04", "san_xuat", "Phao c\xE2u", {
          route: "san-pham",
          roles: [...MGR, "ky_thuat", "nhan_vien"],
          purpose: "Phao: c\xE1c c\xF4ng \u0111o\u1EA1n t\u1EA1o h\xECnh, m\xE0i, s\u01A1n, l\u1EAFp r\xE1p, c\xE2n ch\u1EC9nh, \u0111\xF3ng g\xF3i & QC cu\u1ED1i l\xE0 c\xF4ng \u0111o\u1EA1n, kh\xF4ng ph\u1EA3i t\u1ED5 ri\xEAng.",
          steps: [S("T\u1EA1o th\xE2n phao, t\u0103m phao (NVL ch\xEDnh), keo epoxy (v\u1EADt t\u01B0 ph\u1EE5 theo chu k\u1EF3).", "dm-nvl"), S("T\u1EA1o th\xE0nh ph\u1EA9m phao (\u0111\u01A1n v\u1ECB c\xE1i) v\xE0 BOM.", "san-pham"), S("B\xE0n giao l\xF4 b\xE1n th\xE0nh ph\u1EA9m gi\u1EEFa c\xF4ng \u0111o\u1EA1n c\xF3 k\xFD nh\u1EADn.", "ban-thanh-pham"), S("\u0110\u01A1n gi\xE1 c\xF4ng \u0111o\u1EA1n (m\u1EABu: s\u01A1n 150\u0111, l\u1EAFp r\xE1p 180\u0111 \u2014 c\u1EA7n c\xF4ng ty x\xE1c nh\u1EADn).", "san-luong")],
          incomplete: "\u0110\u01A1n gi\xE1 ti\u1EC1n c\xF4ng phao l\xE0 s\u1ED1 m\u1EABu, c\u1EA7n c\xF4ng ty x\xE1c nh\u1EADn; ch\u01B0a c\xF3 \u0111\u01A1n gi\xE1 c\xF4ng \u0111o\u1EA1n cu\u1ED1i."
        }),
        Q("QT-KHO-01", "kho_vat_tu", "T\u1EA1o danh m\u1EE5c kh\xE1c nh\u1EADp kho \u2014 5 c\xE1ch ghi nh\u1EADn t\u1ED3n kho", {
          route: "kho",
          roles: ["kho", "ke_toan", "giam_doc", "mua_hang"],
          purpose: "T\u1EA1o danh m\u1EE5c ch\u1EC9 khai b\xE1o m\xE3, t\xEAn, th\xF4ng s\u1ED1, \u0111\u01A1n v\u1ECB, c\xE1ch ti\xEAu hao \u2014 KH\xD4NG t\u1EA1o t\u1ED3n. T\u1ED3n kho ch\u1EC9 c\xF3 khi l\u1EADp ch\u1EE9ng t\u1EEB \u0111\xFAng lo\u1EA1i v\xE0 ng\u01B0\u1EDDi nh\u1EADn k\xFD.",
          steps: [
            S('Nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3: 04. Kho \u2192 L\u1EADp phi\u1EBFu kho \u2192 Lo\u1EA1i nh\u1EADp "Nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3" (m\u1ED7i v\u1EADt t\u01B0 / kho m\u1ED9t l\u1EA7n).', "kho"),
            S("Nh\u1EADp mua ngo\xE0i: 09 \u2192 \u0110\u01A1n mua h\xE0ng \u2192 H\xE0ng v\u1EC1 (t\u1EF1 ghi c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3).", "dt-don-mua"),
            S("H\xE0ng t\u1EEB kho kinh doanh sang s\u1EA3n xu\u1EA5t: 03 \u2192 Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u \u2192 Chuy\u1EC3n h\xE0ng kinh doanh sang nguy\xEAn v\u1EADt li\u1EC7u.", "dm-nvl"),
            S('NVL kh\xE1ch gia c\xF4ng cung c\u1EA5p: 04. Kho \u2192 Lo\u1EA1i nh\u1EADp "NVL kh\xE1ch h\xE0ng gia c\xF4ng cung c\u1EA5p", ch\u1ECDn kh\xE1ch ch\u1EE7 h\xE0ng.', "kho"),
            S('B\xE1n th\xE0nh ph\u1EA9m t\u1EF1 s\u1EA3n xu\u1EA5t: 04. Kho \u2192 Lo\u1EA1i nh\u1EADp "B\xE1n th\xE0nh ph\u1EA9m t\u1EF1 s\u1EA3n xu\u1EA5t", ch\u1ECDn l\u1EC7nh.', "kho")
          ],
          conditions: ["Kh\xF4ng nh\u1EADp tr\xF9ng s\u1ED1 l\u01B0\u1EE3ng \u0111\xE3 c\xF3: v\u1EADt t\u01B0 \u0111\xE3 c\xF3 phi\u1EBFu nh\u1EADp / xu\u1EA5t t\u1EA1i kho th\xEC kh\xF4ng nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3 n\u1EEFa."]
        }),
        Q("QT-KHO-02", "kho_vat_tu", "C\u1EA5p v\u1EADt t\u01B0, s\u1ED5 v\u1EADt t\u01B0 nh\xE2n vi\xEAn, quy\u1EBFt to\xE1n, v\u1EADt t\u01B0 ph\u1EE5 theo chu k\u1EF3", {
          route: "cap-vat-tu",
          roles: ["kho", "quan_ly_xuong", "nhan_vien", "ke_toan"],
          purpose: "V\u1EADt t\u01B0 c\u1EA5p theo ng\u01B0\u1EDDi, l\u1EC7nh, c\xF4ng \u0111o\u1EA1n; ng\u01B0\u1EDDi nh\u1EADn k\xFD; b\xE1o c\xE1o \u0111\u1ED1i chi\u1EBFu theo s\u1ED5 c\u1EE7a t\u1EEBng ng\u01B0\u1EDDi.",
          steps: [S("L\u1EADp y\xEAu c\u1EA7u c\u1EA5p theo \u0111\u1ECBnh m\u1EE9c BOM.", "cap-vat-tu"), S("Kho giao, ng\u01B0\u1EDDi nh\u1EADn k\xFD s\u1ED1 th\u1EF1c nh\u1EADn.", "kho"), S("B\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng ghi v\u1EADt t\u01B0 c\xF2n gi\u1EEF / tr\u1EA3 l\u1EA1i / hao h\u1EE5t; l\u1EC7ch ph\u1EA3i gi\u1EA3i tr\xECnh.", "bao-cao-sl"), S('Bao b\xEC c\u1EA5p \u1EDF b\u01B0\u1EDBc \u0111\xF3ng g\xF3i (lo\u1EA1i c\u1EA5p "Bao b\xEC").', "cap-vat-tu"), S("Keo, d\xE2y d\xF9: c\u1EA5p theo chu k\u1EF3, k\u1EBFt th\xFAc chu k\u1EF3 khi h\u1EBFt.", "cap-vat-tu"), S("Quy\u1EBFt to\xE1n v\u1EADt t\u01B0 tr\u01B0\u1EDBc khi \u0111\xF3ng l\u1EC7nh.", "lenh-sx")],
          conditions: ["Kh\xF4ng coi v\u1EADt t\u01B0 ch\u01B0a d\xF9ng l\xE0 m\u1EA5t.", "Kh\xF4ng t\u1EF1 tr\u1EEB ti\u1EC1n c\xF4ng khi ch\u01B0a x\xE1c minh."]
        }),
        Q("QT-KHO-03", "kho_vat_tu", "Mua h\xE0ng", {
          route: "dt-don-mua",
          roles: ["mua_hang", "kho", "giam_doc", "quan_ly_xuong"],
          purpose: "\u0110\u1EC1 ngh\u1ECB \u2192 duy\u1EC7t \u2192 \u0111\u01A1n mua \u2192 duy\u1EC7t \u2192 h\xE0ng v\u1EC1 \u2192 th\u1EE7 kho k\xFD \u2192 c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3.",
          steps: [S("\u0110\u1EC1 ngh\u1ECB mua h\xE0ng.", "dt-de-nghi-mua"), S("Gi\xE1m \u0111\u1ED1c duy\u1EC7t \u0111\u1EC1 ngh\u1ECB.", "dt-de-nghi-mua"), S("Mua h\xE0ng l\u1EADp \u0111\u01A1n mua; gi\xE1m \u0111\u1ED1c duy\u1EC7t.", "dt-don-mua"), S("H\xE0ng v\u1EC1: l\u1EADp phi\u1EBFu nh\u1EADp theo \u0111\u01A1n mua.", "dt-don-mua"), S("Th\u1EE7 kho k\xFD s\u1ED1 th\u1EF1c nh\u1EADn.", "kho"), S("K\u1EBF to\xE1n theo d\xF5i ph\u1EA3i tr\u1EA3.", "kt-phai-tra")]
        }),
        Q("QT-QC-01", "chat_luong", "Nghi\u1EC7m thu ch\u1EA5t l\u01B0\u1EE3ng v\xE0 x\u1EED l\xFD h\xE0ng l\u1ED7i", {
          route: "bao-cao-sl",
          roles: ["qc", "quan_ly_xuong", "ky_thuat"],
          purpose: "QC nghi\u1EC7m thu theo quy chu\u1EA9n hi\u1EC7n h\xE0nh; h\xE0ng ch\u01B0a \u0111\u1EA1t kh\xF4ng \u0111\u01B0\u1EE3c nh\u1EADp kho.",
          gv: 2,
          change: "V2.12 \u0111\u1EE3t 2: th\xEAm b\u01B0\u1EDBc ki\u1EC3m tra v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o BM-01 tr\u01B0\u1EDBc khi c\u1EA5p ph\xE1t",
          steps: [
            S("\u0110\u1EA7u v\xE0o: th\u1EE7 kho k\xFD nh\u1EADn h\xE0ng \u2192 l\xF4 ch\u1EDD ki\u1EC3m tra; QC l\u1EADp phi\u1EBFu BM-01 theo ti\xEAu chu\u1EA9n \u0111\xE3 duy\u1EC7t; ng\u01B0\u1EDDi ph\xEA duy\u1EC7t duy\u1EC7t.", "qc-dau-vao"),
            S("Ph\u1EA7n c\xE1ch ly / ch\u1EDD tr\u1EA3 nh\xE0 cung c\u1EA5p / lo\u1EA1i b\u1ECF x\u1EED l\xFD theo l\xF4.", "kho-lo"),
            S("Ch\u1EC9 ph\u1EA7n \u0111\u1EA1t \u0111\u01B0\u1EE3c c\u1EA5p ph\xE1t cho s\u1EA3n xu\u1EA5t.", "cap-vat-tu"),
            S("Xem quy chu\u1EA9n \u0111ang \xE1p d\u1EE5ng c\u1EE7a s\u1EA3n ph\u1EA9m.", "dm-quy-chuan"),
            S("Nghi\u1EC7m thu b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng: ghi s\u1ED1 \u0111\u1EA1t, l\u1ED7i s\u1EEDa \u0111\u01B0\u1EE3c / kh\xF4ng s\u1EEDa \u0111\u01B0\u1EE3c.", "bao-cao-sl"),
            S("L\xF4 nghi ng\u1EDD: t\u1EA1m gi\u1EEF, x\u1EED l\xFD \u1EDF Qu\u1EA3n l\xFD b\xE1n th\xE0nh ph\u1EA9m.", "ban-thanh-pham"),
            S("Theo d\xF5i ti\u1EBFn \u0111\u1ED9, c\u1EA3nh b\xE1o ch\u1EA5t l\u01B0\u1EE3ng.", "canh-bao")
          ],
          incomplete: "Phi\u1EBFu ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng th\u1EBBo BM-03 v\xE0 phi\u1EBFu h\xE0ng l\u1ED7i BM-11 \u0111\u1EA7y \u0111\u1EE7 tri\u1EC3n khai \u1EDF \u0111\u1EE3t 4; th\u1ED1ng k\xEA l\u1ED7i, hao h\u1EE5t \u1EDF \u0111\u1EE3t 5."
        }),
        Q("QT-TC-01", "tien_cong", "T\xEDnh ti\u1EC1n c\xF4ng theo s\u1EA3n l\u01B0\u1EE3ng \u0111\u1EA1t QC", {
          route: "san-luong",
          roles: ["quan_ly_xuong", "giam_doc", "ke_toan", "nhan_vien"],
          purpose: "Th\u1EBBo: 900\u0111/b\u1ED9 ho\xE0n thi\u1EC7n \u0111\u1EA1t QC (h\u1ED9p 10 = 9.000\u0111, h\u1ED9p 20 = 18.000\u0111), \u0111\xE3 g\u1ED3m \u0111\xF3ng h\u1ED9p v\xE0 d\xE1n tem.",
          steps: [S("Ki\u1EC3m tra \u0111\u01A1n gi\xE1 \u0111\xE3 duy\u1EC7t, c\xF3 hi\u1EC7u l\u1EF1c.", "san-luong"), S("Nh\xE2n vi\xEAn b\xE1o c\xE1o s\u1ED1 b\u1ED9 th\u1EF1c t\u1EBF; QC nghi\u1EC7m thu \u2192 d\xF2ng ti\u1EC1n c\xF4ng t\u1EF1 ghi.", "bao-cao-sl"), S("Qu\u1EA3n l\xFD duy\u1EC7t / ch\u01B0a duy\u1EC7t (ghi l\xFD do).", "san-luong"), S("K\u1EBF to\xE1n l\u1EA5y ti\u1EC1n c\xF4ng \u0111\xE3 duy\u1EC7t v\xE0o gi\xE1 th\xE0nh, xu\u1EA5t b\u1EA3ng ti\u1EC1n c\xF4ng MISA.", "kt-xuat-misa")],
          conditions: ["3 b\u1ED9 l\u1EBB = 2.700\u0111; 8 b\u1ED9 + 2 b\u1ED9 h\xF4m sau = 9.000\u0111; 1 h\u1ED9p 10 + 3 b\u1ED9 = 11.700\u0111.", "Gom b\u1ED9 l\u1EBB th\xE0nh h\u1ED9p kh\xF4ng t\xEDnh c\xF4ng l\u1EA7n n\u1EEFa; ng\u01B0\u1EDDi \u0111\xF3ng h\u1ED9p kh\xF4ng \u0111\u01B0\u1EE3c c\u1ED9ng th\xEAm."]
        }),
        Q("QT-GT-01", "gia_thanh", "T\xEDnh gi\xE1 th\xE0nh (v\xE0 gi\xE1 b\xE1n)", {
          route: "gia-thanh",
          roles: ["ke_toan", "giam_doc"],
          purpose: "Gi\xE1 th\xE0nh \u0111\u1ECBnh m\u1EE9c \u2013 th\u1EF1c t\u1EBF \u2013 ch\xEAnh l\u1EC7ch theo l\u1EC7nh; d\u1EDF dang cu\u1ED1i k\u1EF3.",
          steps: [S("Ph\xE2n b\u1ED5 chi ph\xED chung c\u1EE7a k\u1EF3.", "kt-phan-bo"), S("Xem chi ph\xED theo kho\u1EA3n m\u1EE5c v\xE0 theo l\u1EC7nh.", "kt-chi-phi"), S("Xem d\u1EDF dang cu\u1ED1i k\u1EF3.", "kt-do-dang"), S("Xem gi\xE1 th\xE0nh t\u1EEBng l\u1EC7nh, h\u1ED3 s\u01A1 ch\u1EE9ng t\u1EEB.", "gia-thanh")],
          incomplete: "Ch\u1EE9c n\u0103ng x\xE2y d\u1EF1ng gi\xE1 b\xE1n ch\u01B0a tri\u1EC3n khai."
        }),
        Q("QT-OEM-01", "oem", "Nh\u1EADn gia c\xF4ng OEM", {
          route: "lenh-sx",
          gv: 3,
          change: "V2.11: th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch h\xE0ng trong Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u; c\u1EA5p quy\u1EC1n s\u1EED d\u1EE5ng; ch\u1EC9 ph\xE1t h\xE0nh khi th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t, kh\xE1ch c\xF2n quy\u1EC1n",
          roles: ["giam_doc", "kinh_doanh", "quan_ly_xuong", "kho"],
          purpose: "S\u1EA3n xu\u1EA5t cho kh\xE1ch OEM: h\xE0ng v\xE0 v\u1EADt t\u01B0 kh\xE1ch g\u1EEDi thu\u1ED9c s\u1EDF h\u1EEFu kh\xE1ch, gi\u1EEF ri\xEAng.",
          steps: [S('Khai b\xE1o kh\xE1ch OEM (\u0111\xE1nh d\u1EA5u "Kh\xE1ch OEM").', "dt-kh"), S('Th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch: 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u \u2014 t\u1EA1o (ch\u1EE7 s\u1EDF h\u1EEFu l\xE0 kh\xE1ch) ho\u1EB7c c\u1EA5p quy\u1EC1n "\u0110\u01B0\u1EE3c ph\xE9p s\u1EED d\u1EE5ng" c\xF3 th\u1EDDi h\u1EA1n; th\xEAm h\u1ED3 s\u01A1 / gi\u1EA5y ph\xE9p; ng\u01B0\u1EDDi kh\xE1c duy\u1EC7t.', "dt-thuong-hieu"), S('Nh\u1EADn v\u1EADt t\u01B0 kh\xE1ch g\u1EEDi: 04. Kho \u2192 Lo\u1EA1i nh\u1EADp "NVL kh\xE1ch h\xE0ng gia c\xF4ng cung c\u1EA5p".', "kho"), S('K\u1EBF ho\u1EA1ch ch\u1ECDn m\u1EE5c \u0111\xEDch "S\u1EA3n xu\u1EA5t gia c\xF4ng OEM (Th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch h\xE0ng)": nh\u1EADp s\u1ED1 h\u1EE3p \u0111\u1ED3ng gia c\xF4ng, ch\u1ECDn kh\xE1ch OEM; \u0111\u1ECDc l\u01B0u \xFD tem nh\xE3n, bao b\xEC ri\xEAng c\u1EE7a kh\xE1ch. H\u1EE3p \u0111\u1ED3ng nhi\u1EC1u m\xE3: m\u1ED7i SKU m\u1ED9t d\xF2ng, c\xF9ng s\u1ED1 h\u1EE3p \u0111\u1ED3ng.', "ke-hoach"), S("T\u1EA1o l\u1EC7nh t\u1EEB k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t: l\u1EC7nh t\u1EF1 mang m\u1EE5c \u0111\xEDch OEM, s\u1ED1 h\u1EE3p \u0111\u1ED3ng, kh\xE1ch h\xE0ng.", "lenh-sx"), S("S\u1EA3n xu\u1EA5t, QC, nh\u1EADp kho; t\u1ED3n OEM kh\xF4ng b\xE1n cho th\u01B0\u01A1ng hi\u1EC7u kh\xE1c.", "nhap-tp"), S("Giao h\xE0ng cho kh\xE1ch OEM.", "dt-giao-hang")],
          incomplete: "H\u1EE3p \u0111\u1ED3ng OEM (ph\u1EA1m vi s\u1EA3n ph\u1EA9m, th\u01B0\u01A1ng hi\u1EC7u), duy\u1EC7t m\u1EABu, b\xE1o gi\xE1 ch\u01B0a c\xF3 m\xE0n h\xECnh ri\xEAng."
        }),
        Q("QT-TH-01", "oem", "Th\u01B0\u01A1ng hi\u1EC7u: t\u1EA1o, ph\xEA duy\u1EC7t, ch\u1ECDn khi t\u1EA1o s\u1EA3n ph\u1EA9m, l\u1EADp k\u1EBF ho\u1EA1ch, l\u1EADp l\u1EC7nh", {
          route: "dt-thuong-hieu",
          gv: 1,
          change: "V2.11",
          roles: ["giam_doc", "truong_phong", "quan_ly_xuong", "kinh_doanh", "ke_toan"],
          purpose: "M\u1ED9t danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u d\xF9ng chung; ch\u1ECDn t\u1EEB danh m\u1EE5c, kh\xF4ng g\xF5 t\xEAn t\u1EF1 do; ch\u1EC9 s\u1EA3n xu\u1EA5t ch\xEDnh th\u1EE9c khi th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t v\xE0 \u0111\xFAng quy\u1EC1n s\u1EED d\u1EE5ng.",
          steps: [
            S('Ki\u1EC3m tra th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 c\xF3 ch\u01B0a (t\xECm theo t\xEAn, vi\u1EBFt t\u1EAFt). Ch\u01B0a c\xF3: "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi" ngay t\u1EA1i m\xE0n h\xECnh \u0111ang l\xE0m ho\u1EB7c \u1EDF Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u \u2192 ch\u1EDD duy\u1EC7t.', "dt-thuong-hieu"),
            S("Ng\u01B0\u1EDDi c\xF3 quy\u1EC1n (kh\xE1c ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB) duy\u1EC7t; th\xEAm h\u1ED3 s\u01A1 \u0111\u0103ng k\xFD, v\u0103n b\u1EB1ng; th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch: c\u1EA5p quy\u1EC1n s\u1EED d\u1EE5ng c\xF3 th\u1EDDi h\u1EA1n.", "dt-thuong-hieu"),
            S("Kh\xE1ch h\xE0ng: li\xEAn k\u1EBFt th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch s\u1EDF h\u1EEFu / \u0111\u01B0\u1EE3c ph\xE9p d\xF9ng.", "dt-kh"),
            S("Th\xE0nh ph\u1EA9m: m\u1ED7i SKU g\u1EAFn \u0111\xFAng m\u1ED9t th\u01B0\u01A1ng hi\u1EC7u; bao b\xEC, tem g\u1EAFn th\u01B0\u01A1ng hi\u1EC7u \u1EDF danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u.", "san-pham"),
            S("K\u1EBF ho\u1EA1ch: ch\u1ECDn m\u1EE5c \u0111\xEDch, kh\xE1ch, th\u01B0\u01A1ng hi\u1EC7u (l\u1ECDc t\u1EF1 \u0111\u1ED9ng), SKU theo th\u01B0\u01A1ng hi\u1EC7u; h\u1EE3p \u0111\u1ED3ng nhi\u1EC1u th\u01B0\u01A1ng hi\u1EC7u \u2192 m\u1ED7i SKU m\u1ED9t d\xF2ng, c\xF9ng s\u1ED1 h\u1EE3p \u0111\u1ED3ng.", "ke-hoach"),
            S("L\u1EC7nh: t\u1EA1o t\u1EEB k\u1EBF ho\u1EA1ch t\u1EF1 t\xE1ch m\u1ED7i l\u1EC7nh 1 SKU 1 th\u01B0\u01A1ng hi\u1EC7u; th\u01B0\u01A1ng hi\u1EC7u ch\u1EDD duy\u1EC7t \u2192 l\u1EC7nh nh\xE1p; ph\xE1t h\xE0nh ch\u1ED1t th\xF4ng tin th\u01B0\u01A1ng hi\u1EC7u l\xFAc \u0111\xF3.", "lenh-sx"),
            S('Theo d\xF5i c\u1EA3nh b\xE1o nh\xF3m "Th\u01B0\u01A1ng hi\u1EC7u": ch\u1EDD duy\u1EC7t, s\u1EAFp h\u1EBFt h\u1EA1n, sai SKU / bao b\xEC, nguy c\u01A1 tr\xF9ng.', "canh-bao")
          ]
        }),
        Q("QT-KT-01", "ke_toan", "K\u1EBF to\xE1n: danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u, th\xE0nh ph\u1EA9m, \u0111\u1ECBnh m\u1EE9c BOM", {
          route: "dm-nvl",
          roles: ["ke_toan"],
          purpose: "Ki\u1EC3m tra danh m\u1EE5c, \u0111\u01A1n v\u1ECB, gi\xE1 v\u1ED1n, phi\xEAn b\u1EA3n BOM \xE1p d\u1EE5ng cho l\u1EC7nh.",
          steps: [S("Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u: \u0111\u01A1n v\u1ECB nh\u1EADp / d\xF9ng, h\u1EC7 s\u1ED1, gi\xE1 v\u1ED1n, m\xE3 MISA.", "dm-nvl"), S("Danh m\u1EE5c th\xE0nh ph\u1EA9m: BOM \u0111ang d\xF9ng, m\xE3 MISA.", "dm-tp"), S("BOM: phi\xEAn b\u1EA3n, hi\u1EC7u l\u1EF1c, ng\u01B0\u1EDDi duy\u1EC7t; l\u1EC7nh gi\u1EEF phi\xEAn b\u1EA3n l\xFAc ph\xE1t h\xE0nh.", "san-pham")]
        }),
        Q("QT-KT-02", "ke_toan", "K\u1EBF to\xE1n: \u0111\u1ED1i chi\u1EBFu ng\xE0y xu\u1EA5t v\u1EADt t\u01B0 th\u1EF1c t\u1EBF v\xE0 l\u1EC7nh s\u1EA3n xu\u1EA5t", {
          route: "kt-lenh",
          roles: ["ke_toan"],
          purpose: "Ng\xE0y ch\u1EE9ng t\u1EEB l\u1EA5y theo ng\xE0y k\xFD nh\u1EADn th\u1EF1c t\u1EBF, kh\xF4ng l\u1EA5y ng\xE0y l\u1EADp l\u1EC7nh.",
          steps: [S("\u0110\u1ED1i chi\u1EBFu l\u1EC7nh theo k\u1EF3, nh\xF3m, s\u1EA3n ph\u1EA9m, h\u1EE3p \u0111\u1ED3ng.", "kt-lenh"), S('M\u1EDF "H\u1ED3 s\u01A1 l\u1EC7nh": phi\u1EBFu xu\u1EA5t (ng\xE0y k\xFD nh\u1EADn), v\u1EADt t\u01B0 ti\xEAu hao so \u0111\u1ECBnh m\u1EE9c, thu h\u1ED3i, hao h\u1EE5t.', "kt-lenh"), S("Nh\u1EADp xu\u1EA5t t\u1ED3n theo k\u1EF3, xem xu\u1ED1ng t\u1EEBng phi\u1EBFu.", "kt-nxt")]
        }),
        Q("QT-KT-03", "ke_toan", "K\u1EBF to\xE1n: d\u1EDF dang, nh\u1EADp kho th\xE0nh ph\u1EA9m, nghi\u1EC7m thu ti\u1EC1n c\xF4ng", {
          route: "kt-do-dang",
          roles: ["ke_toan"],
          purpose: "D\u1EDF dang theo s\u1EA3n l\u01B0\u1EE3ng t\u01B0\u01A1ng \u0111\u01B0\u01A1ng; nh\u1EADp kho theo ng\xE0y kho x\xE1c nh\u1EADn; ti\u1EC1n c\xF4ng ch\u1EC9 t\xEDnh ph\u1EA7n \u0111\xE3 duy\u1EC7t.",
          steps: [S("Chi ph\xED s\u1EA3n xu\u1EA5t d\u1EDF dang.", "kt-do-dang"), S("Phi\u1EBFu nh\u1EADp th\xE0nh ph\u1EA9m v\xE0 gi\xE1 th\xE0nh \u0111\u01A1n v\u1ECB l\xFAc nh\u1EADp.", "nhap-tp"), S("Ti\u1EC1n c\xF4ng \u0111\xE3 duy\u1EC7t / ch\u1EDD duy\u1EC7t.", "san-luong")]
        }),
        Q("QT-KT-04", "ke_toan", "K\u1EBF to\xE1n: t\u1EADp h\u1EE3p, ph\xE2n b\u1ED5 chi ph\xED v\xE0 t\xEDnh gi\xE1 th\xE0nh", {
          route: "kt-chi-phi",
          roles: ["ke_toan"],
          purpose: "T\u1EADp h\u1EE3p theo kho\u1EA3n m\u1EE5c; ph\xE2n b\u1ED5 chi ph\xED chung; gi\xE1 th\xE0nh \u0111\u1ECBnh m\u1EE9c vs th\u1EF1c t\u1EBF.",
          steps: [S("Th\xEAm kho\u1EA3n chi ph\xED chung, xem & ph\xE2n b\u1ED5.", "kt-phan-bo"), S("T\u1EADp h\u1EE3p chi ph\xED theo l\u1EC7nh.", "kt-chi-phi"), S("Gi\xE1 th\xE0nh theo l\u1EC7nh.", "gia-thanh")]
        }),
        Q("QT-KT-05", "ke_toan", "K\u1EBF to\xE1n: c\xF4ng n\u1EE3 ph\u1EA3i thu, ph\u1EA3i tr\u1EA3", {
          route: "kt-phai-thu",
          roles: ["ke_toan"],
          purpose: "C\xF4ng n\u1EE3 theo ch\u1EE9ng t\u1EEB g\u1ED1c; h\u1EA1ch to\xE1n ti\u1EC1n v\u1EABn tr\xEAn MISA.",
          steps: [S("Ph\u1EA3i thu: chi ti\u1EBFt t\u1EEBng phi\u1EBFu giao h\xE0ng, ghi thu ti\u1EC1n.", "kt-phai-thu"), S("Ph\u1EA3i tr\u1EA3: chi ti\u1EBFt t\u1EEBng phi\u1EBFu nh\u1EADp mua, ghi tr\u1EA3 ti\u1EC1n.", "kt-phai-tra")]
        }),
        Q("QT-KT-06", "ke_toan", "K\u1EBF to\xE1n: xu\u1EA5t d\u1EEF li\u1EC7u v\xE0 \u0111\u1ED1i chi\u1EBFu MISA, kh\xF3a k\u1EF3", {
          route: "kt-xuat-misa",
          roles: ["ke_toan"],
          purpose: "\xC1nh x\u1EA1 m\xE3, xu\u1EA5t Excel, \u0111\u1ED1i chi\u1EBFu, kh\xF3a k\u1EF3. Kh\xF4ng x\xE2y l\u1EA1i h\u1EC7 th\u1ED1ng k\u1EBF to\xE1n thu\u1EBF c\u1EE7a MISA.",
          steps: [S("\xC1nh x\u1EA1 m\xE3 ERP \u2194 MISA.", "kt-xuat-misa"), S("Xu\u1EA5t Excel ch\u1EE9ng t\u1EEB ch\u01B0a chuy\u1EC3n.", "kt-xuat-misa"), S("\u0110\u1ED1i chi\u1EBFu t\u1EEBng ch\u1EE9ng t\u1EEB: kh\u1EDBp / c\xF3 ch\xEAnh l\u1EC7ch.", "kt-doi-chieu-misa"), S("Ki\u1EC3m tra vi\u1EC7c t\u1ED3n \u0111\u1ECDng, kh\xF3a k\u1EF3.", "ky-ke-toan")],
          incomplete: "K\u1EBFt n\u1ED1i t\u1EF1 \u0111\u1ED9ng qua API ch\u01B0a tri\u1EC3n khai."
        })
      ];
      for (const g of PROCESS_GUIDES) g.related = [...new Set(g.steps.map((x) => x.r))];
      var ROLE_GUIDES = {
        nhan_vien: { day: ['\u0110\u1EA7u ca: xem 02 \u2192 Ph\xE2n c\xF4ng s\u1EA3n xu\u1EA5t, b\u1EA5m "Nh\u1EADn vi\u1EC7c".', "K\xFD nh\u1EADn v\u1EADt t\u01B0 \u0111\u01B0\u1EE3c giao (04. Kho), ki\u1EC3m \u0111\xFAng s\u1ED1 th\u1EF1c nh\u1EADn."], shift: ["L\xE0m theo SOP / video c\u1EE7a c\xF4ng \u0111o\u1EA1n.", "B\xE1o l\u1ED7i ngay khi ph\xE1t hi\u1EC7n (G\u1EEDi b\xE1o l\u1ED7i)."], end: ["B\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng theo s\u1ED1 b\u1ED9 th\u1EF1c t\u1EBF; ghi v\u1EADt t\u01B0 c\xF2n gi\u1EEF / tr\u1EA3 l\u1EA1i.", 'H\xE0ng l\xE0m d\u1EDF: "L\xE0m ti\u1EBFp ca / ng\xE0y sau" ho\u1EB7c b\xE0n giao c\xF3 k\xFD nh\u1EADn.'], screens: ["phan-cong", "kho", "bao-cao-sl", "ban-thanh-pham", "san-luong", "thong-bao-thay-doi"] },
        quan_ly_xuong: { day: ["V\u1EADt t\u01B0 ch\u1EC9 c\u1EA5p \u0111\u01B0\u1EE3c ph\u1EA7n \u0111\xE3 \u0111\u1EA1t ki\u1EC3m tra \u0111\u1EA7u v\xE0o; y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0 ch\u1EDD l\xE2u: xem 04 \u2192 L\xF4 v\u1EADt t\u01B0 theo tr\u1EA1ng th\xE1i (h\u1ED3 s\u01A1 T\u1EADp 02).", "Xem B\u1EA3ng \u0111i\u1EC1u h\xE0nh v\xE0 c\u1EA3nh b\xE1o c\u1EE7a nh\xF3m.", 'K\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t c\xF2n s\u1ED1 ch\u01B0a l\xEAn l\u1EC7nh: b\u1EA5m "+ T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t" (chia nh\u1ECF theo ca / l\xF4 n\u1EBFu c\u1EA7n).', "Ki\u1EC3m tra l\u1EC7nh ch\u1EDD v\u1EADt t\u01B0, l\u1EADp y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0."], shift: ["Ph\xE2n c\xF4ng theo l\u1ECBch; nghi\u1EC7m thu b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng.", "\u0110\xF3ng h\u1ED9p \u0111\u1EE7 b\u1ED9 cho b\u1ED9 \u0111\u1EA1t QC (th\u1EBBo kh\xF4ng \u0111\xF3ng h\u1ED9p l\u1EBB); \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho."], end: ["Duy\u1EC7t ti\u1EC1n c\xF4ng c\u1EE7a nh\xF3m.", "X\u1EED l\xFD ch\xEAnh l\u1EC7ch v\u1EADt t\u01B0 \u0111\xE3 gi\u1EA3i tr\xECnh."], screens: ["qc-thong-so", "kho-giao-nhan", "dieu-hanh", "lenh-sx", "cap-vat-tu", "phan-cong", "bao-cao-sl", "ban-thanh-pham", "nhap-tp", "san-luong"] },
        qc: { day: ["M\u1EDF 05 \u2192 Ki\u1EC3m tra v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o: l\u1EADp phi\u1EBFu BM-01 cho l\xF4 ch\u1EDD ki\u1EC3m tra theo ti\xEAu chu\u1EA9n \u0111\xE3 duy\u1EC7t (h\u1ED3 s\u01A1 T\u1EADp 04).", "Xem b\xE1o c\xE1o ch\u1EDD nghi\u1EC7m thu."], shift: ["Nghi\u1EC7m thu theo quy chu\u1EA9n s\u1EA3n ph\u1EA9m hi\u1EC7n h\xE0nh; ghi l\u1ED7i s\u1EEDa \u0111\u01B0\u1EE3c / kh\xF4ng s\u1EEDa \u0111\u01B0\u1EE3c."], end: ["Ki\u1EC3m tra l\xF4 t\u1EA1m gi\u1EEF, b\u1ED9 l\u1EBB ch\u1EDD \u0111\xF3ng h\u1ED9p qu\xE1 h\u1EA1n."], screens: ["kho-lo", "qc-dau-vao", "qc-tieu-chuan", "bao-cao-sl", "ban-thanh-pham", "dm-quy-chuan", "tien-do"] },
        kho: { day: ["M\u1EDF 04 \u2192 L\xF4 v\u1EADt t\u01B0 theo tr\u1EA1ng th\xE1i: l\xF4 ch\u1EDD ki\u1EC3m tra, c\xE1ch ly, ch\u1EDD tr\u1EA3 nh\xE0 cung c\u1EA5p (h\u1ED3 s\u01A1 T\u1EADp 01 tr\xEAn B\u1EA3ng \u0111i\u1EC1u h\xE0nh).", "Xem y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0, phi\u1EBFu ch\u1EDD k\xFD."], shift: ["Giao v\u1EADt t\u01B0; k\xFD nh\u1EADn h\xE0ng mua theo s\u1ED1 th\u1EF1c nh\u1EADn; x\xE1c nh\u1EADn nh\u1EADp th\xE0nh ph\u1EA9m theo s\u1ED1 h\u1ED9p \u0111\u1EE7 b\u1ED9 (kh\xF4ng nh\u1EADn b\u1ED9 l\u1EBB v\xE0o kho b\xE1n); xu\u1EA5t giao h\xE0ng."], end: ["X\u1EED l\xFD ch\xEAnh l\u1EC7ch giao nh\u1EADn; ki\u1EC3m tra t\u1ED3n t\u1ED1i thi\u1EC3u."], screens: ["kho-lo", "kho-giao-nhan", "cap-vat-tu", "kho", "nhap-tp", "dt-don-mua", "dt-giao-hang", "dm-nvl"] },
        ke_toan: { day: ["Xem c\xF4ng n\u1EE3 \u0111\u1EBFn h\u1EA1n."], shift: ["\u0110\u1ED1i chi\u1EBFu l\u1EC7nh, nh\u1EADp xu\u1EA5t t\u1ED3n; ghi thanh to\xE1n."], end: ["Cu\u1ED1i k\u1EF3: ph\xE2n b\u1ED5 chi ph\xED, xu\u1EA5t MISA, \u0111\u1ED1i chi\u1EBFu, kh\xF3a k\u1EF3."], screens: ["kt-lenh", "kt-nxt", "kt-chi-phi", "kt-do-dang", "kt-phan-bo", "kt-phai-thu", "kt-phai-tra", "kt-xuat-misa", "kt-doi-chieu-misa", "ky-ke-toan"] },
        giam_doc: { day: ["Xem B\u1EA3ng \u0111i\u1EC1u h\xE0nh, c\u1EA3nh b\xE1o \u01B0u ti\xEAn cao."], shift: ["Duy\u1EC7t phi\u1EBFu BM-01 ki\u1EC3m tra v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o, ti\xEAu chu\u1EA9n ki\u1EC3m tra v\u1EADt t\u01B0, th\xF4ng s\u1ED1 ki\u1EC3m so\xE1t (05).", "Duy\u1EC7t k\u1EBF ho\u1EA1ch, l\u1EC7nh, BOM, \u0111\u01A1n mua, \u0111\u01A1n gi\xE1, quy chu\u1EA9n.", "Duy\u1EC7t th\u01B0\u01A1ng hi\u1EC7u ch\u1EDD duy\u1EC7t (09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u); c\u1EADp nh\u1EADt v\u0103n b\u1EB1ng, quy\u1EC1n s\u1EED d\u1EE5ng s\u1EAFp h\u1EBFt h\u1EA1n.", 'L\u1EC7nh nh\xE3n cam "Ngo\xE0i k\u1EBF ho\u1EA1ch": xem l\xFD do ph\xE1t sinh tr\u01B0\u1EDBc khi duy\u1EC7t.'], end: ["Xem gi\xE1 th\xE0nh, c\xF4ng n\u1EE3."], screens: ["qc-thong-so", "qc-tieu-chuan", "qc-dau-vao", "dieu-hanh", "phe-duyet", "ke-hoach", "san-pham", "dt-don-mua", "san-luong", "gia-thanh"] },
        mua_hang: { day: ["Xem \u0111\u1EC1 ngh\u1ECB mua \u0111\xE3 duy\u1EC7t."], shift: ["L\u1EADp \u0111\u01A1n mua; theo d\xF5i h\xE0ng v\u1EC1; l\u1EADp phi\u1EBFu nh\u1EADp theo \u0111\u01A1n mua."], end: ["\u0110\u1ED1i chi\u1EBFu c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 v\u1EDBi nh\xE0 cung c\u1EA5p."], screens: ["dt-ncc", "dt-de-nghi-mua", "dt-don-mua", "dt-cong-no"] },
        kinh_doanh: { day: ["Xem t\u1ED3n th\xE0nh ph\u1EA9m kh\u1EA3 d\u1EE5ng."], shift: ["L\u1EADp phi\u1EBFu giao h\xE0ng; ghi nghi\u1EC7m thu kh\xE1ch.", "Kh\xE1ch m\u1EDBi c\xF3 th\u01B0\u01A1ng hi\u1EC7u ri\xEAng: \u0111\u1EC1 ngh\u1ECB th\u01B0\u01A1ng hi\u1EC7u, li\xEAn k\u1EBFt v\u1EDBi kh\xE1ch (09 \u2192 Kh\xE1ch h\xE0ng \u2192 Th\u01B0\u01A1ng hi\u1EC7u)."], end: ["Theo d\xF5i ph\u1EA3i thu."], screens: ["dt-kh", "dt-thuong-hieu", "dt-giao-hang", "dt-cong-no", "kho"] },
        quan_tri: { day: ["X\u1EED l\xFD y\xEAu c\u1EA7u t\xE0i kho\u1EA3n."], shift: ["C\u1EA5p vai tr\xF2, ph\u1EA1m vi; c\u1EADp nh\u1EADt danh m\u1EE5c n\u1EC1n."], end: ["Xem nh\u1EADt k\xFD ki\u1EC3m so\xE1t."], screens: ["tai-khoan", "danh-muc", "nhat-ky", "huong-dan"] },
        ky_thuat: { day: ["Xem d\u1EF1 \xE1n s\u1EA3n ph\u1EA9m m\u1EDBi."], shift: ["L\u1EADp BOM, quy chu\u1EA9n; c\u1EADp nh\u1EADt video c\xF4ng \u0111o\u1EA1n."], end: [], screens: ["san-pham", "dm-quy-chuan", "dm-spm", "dm-btp"] },
        truong_phong: { day: ["Xem ph\xEA duy\u1EC7t ch\u1EDD x\u1EED l\xFD."], shift: ["Duy\u1EC7t ch\u1EE9ng t\u1EEB trong h\u1EA1n m\u1EE9c."], end: [], screens: ["phe-duyet", "dieu-hanh"] },
        pho_giam_doc: { day: ["Xem B\u1EA3ng \u0111i\u1EC1u h\xE0nh."], shift: [], end: [], screens: ["dieu-hanh", "phe-duyet", "tien-do"] }
      };
      var CHANGE_NOTICES = [
        {
          code: "TB-V27-01",
          title: "Ti\u1EC1n c\xF4ng th\u1EBBo: 900\u0111/b\u1ED9 ho\xE0n thi\u1EC7n \u0111\u1EA1t QC",
          category: "tai_chinh",
          important: 1,
          guide: "HD-08-01",
          route: "san-luong",
          effective: "2026-12-14",
          roles: ["nhan_vien", "quan_ly_xuong", "ke_toan", "giam_doc"],
          before: "Ti\u1EC1n c\xF4ng chia theo c\xF4ng \u0111o\u1EA1n (bu\u1ED9c 600\u0111, ho\xE0n thi\u1EC7n 200\u0111, \u0111\xF3ng h\u1ED9p 100\u0111).",
          after: "M\u1ED9t m\u1EE9c 900\u0111 cho m\u1ED7i b\u1ED9 ho\xE0n thi\u1EC7n \u0111\u1EA1t QC, \u0111\xE3 g\u1ED3m bu\u1ED9c th\u1EBBo, \u0111\xF3ng h\u1ED9p, d\xE1n tem. B\u1ED9 l\u1EBB v\u1EABn ghi c\xF4ng ngay. \u0110\xF3ng h\u1ED9p kh\xF4ng t\xEDnh th\xEAm.",
          how: 'B\xE1o c\xE1o s\u1ED1 b\u1ED9 th\u1EF1c t\u1EBF \u1EDF c\xF4ng \u0111o\u1EA1n "Ho\xE0n thi\u1EC7n & QC cu\u1ED1i"; sau khi QC nghi\u1EC7m thu, qu\u1EA3n l\xFD duy\u1EC7t ti\u1EC1n c\xF4ng \u1EDF m\u1EE5c 08.',
          quiz: [
            { q: "Nghi\u1EC7m thu 8 b\u1ED9 l\u1EBB \u0111\u1EA1t QC, ch\u01B0a \u0111\u1EE7 h\u1ED9p, \u0111\u01B0\u1EE3c ghi c\xF4ng bao nhi\xEAu?", options: ["0\u0111, ch\u1EDD \u0111\u1EE7 h\u1ED9p", "7.200\u0111", "9.000\u0111"], answer: 1 },
            { q: "Gom 8 b\u1ED9 (\u0111\xE3 ghi c\xF4ng) v\u1EDBi 2 b\u1ED9 \u0111\u1EC3 \u0111\xF3ng 1 h\u1ED9p 10 th\xEC ng\u01B0\u1EDDi \u0111\xF3ng h\u1ED9p \u0111\u01B0\u1EE3c c\u1ED9ng th\xEAm?", options: ["Kh\xF4ng c\u1ED9ng th\xEAm", "1.000\u0111", "9.000\u0111"], answer: 0 }
          ]
        },
        {
          code: "TB-V27-02",
          title: "B\xE1o c\xE1o theo b\u1ED9, s\u1ED5 v\u1EADt t\u01B0 nh\xE2n vi\xEAn v\xE0 \u0111\xF3ng h\u1ED9p",
          category: "vat_tu",
          important: 1,
          guide: "HD-02-06",
          route: "bao-cao-sl",
          effective: "2026-12-13",
          roles: ["nhan_vien", "quan_ly_xuong", "qc", "kho"],
          before: 'B\xE1o c\xE1o ch\u1EC9 ghi t\u1ED5ng s\u1ED1 l\u01B0\u1EE3ng v\xE0 "v\u1EADt t\u01B0 c\xF2n gi\u1EEF".',
          after: "B\xE1o c\xE1o theo s\u1ED1 b\u1ED9 th\u1EF1c t\u1EBF, nh\u1EADp theo h\u1ED9p + b\u1ED9 l\u1EBB \u0111\u01B0\u1EE3c; ghi v\u1EADt t\u01B0 ch\u01B0a d\xF9ng / c\xF2n gi\u1EEF / tr\u1EA3 l\u1EA1i / hao h\u1EE5t; l\u1EC7ch \u0111\u1ECBnh m\u1EE9c ph\u1EA3i gi\u1EA3i tr\xECnh. B\u1ED9 \u0111\u1EA1t QC ph\u1EA3i \u0111\xF3ng h\u1ED9p m\u1EDBi nh\u1EADp kho.",
          how: "Xem h\u01B0\u1EDBng d\u1EABn B\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng v\xE0 Qu\u1EA3n l\xFD b\xE1n th\xE0nh ph\u1EA9m & \u0111\xF3ng h\u1ED9p.",
          quiz: [{ q: "Kh\xF4ng nh\u1EADp g\xEC \u1EDF b\u1EA3ng v\u1EADt t\u01B0 khi b\xE1o c\xE1o th\xEC ph\u1EA7n m\u1EC1m hi\u1EC3u l\xE0?", options: ["\u0110\xE3 m\u1EA5t h\u1EBFt v\u1EADt t\u01B0", "D\xF9ng \u0111\xFAng \u0111\u1ECBnh m\u1EE9c, ph\u1EA7n c\xF2n l\u1EA1i v\u1EABn trong s\u1ED5 c\u1EE7a b\u1EA1n", "B\xE1o c\xE1o b\u1ECB t\u1EEB ch\u1ED1i"], answer: 1 }]
        },
        {
          code: "TB-V28-01",
          title: 'Nh\xF3m 03 \u0111\u1ED5i th\xE0nh "Danh m\u1EE5c s\u1EA3n xu\u1EA5t", nh\xF3m 09 th\xE0nh "\u0110\u1ED1i t\xE1c & Gia c\xF4ng"',
          category: "quy_trinh",
          important: 0,
          guide: "HD-03-01",
          route: "dm-nvl",
          effective: "2026-12-14",
          roles: ALL,
          before: 'Nh\xF3m 03 "S\u1EA3n ph\u1EA9m & Nguy\xEAn v\u1EADt li\u1EC7u" (m\u1ED9t trang); nh\xF3m 09 "Th\u01B0\u01A1ng hi\u1EC7u & OEM".',
          after: "Nh\xF3m 03 c\xF3 7 m\u1EE5c ri\xEAng; nh\xF3m 09 c\xF3 nh\xE0 cung c\u1EA5p, kh\xE1ch h\xE0ng, \u0111\u1EC1 ngh\u1ECB mua, \u0111\u01A1n mua, giao h\xE0ng, c\xF4ng n\u1EE3, OEM; nh\xF3m 11 c\xF3 10 m\u1EE5c k\u1EBF to\xE1n.",
          how: 'M\u1EDF menu m\u1EDBi; m\u1ED7i m\u1EE5c c\xF3 n\xFAt "? H\u01B0\u1EDBng d\u1EABn".',
          quiz: []
        },
        {
          code: "TB-V28-02",
          title: "S\u1EEDa, x\xF3a v\u1EADt t\u01B0 t\u1EA1o nh\u1EA7m, ng\u1EEBng d\xF9ng v\u1EADt t\u01B0",
          category: "vat_tu",
          important: 0,
          guide: "HD-03-01",
          route: "dm-nvl",
          effective: "2026-12-14",
          roles: ["giam_doc", "kho", "ke_toan", "quan_tri"],
          before: "Kh\xF4ng s\u1EEDa / x\xF3a \u0111\u01B0\u1EE3c v\u1EADt t\u01B0 tr\xEAn m\xE0n h\xECnh danh m\u1EE5c.",
          after: 'C\xF3 n\xFAt S\u1EEDa; v\u1EADt t\u01B0 ch\u01B0a c\xF3 ch\u1EE9ng t\u1EEB x\xF3a \u0111\u01B0\u1EE3c (ghi l\xFD do); v\u1EADt t\u01B0 \u0111\xE3 d\xF9ng ch\u1EC9 "Ng\u1EEBng d\xF9ng".',
          how: "Xem h\u01B0\u1EDBng d\u1EABn Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u.",
          quiz: []
        },
        {
          code: "TB-V29-02",
          title: "Nh\u1EADp kho ph\u1EA3i ch\u1ECDn lo\u1EA1i nh\u1EADp; t\u1EA1o danh m\u1EE5c kh\xF4ng t\u1EA1o t\u1ED3n kho",
          category: "vat_tu",
          important: 1,
          guide: "HD-04-01",
          route: "kho",
          effective: "2026-12-14",
          roles: ["kho", "ke_toan", "giam_doc", "mua_hang"],
          before: "Phi\u1EBFu nh\u1EADp kh\xF4ng ghi ngu\u1ED3n; c\xF3 th\u1EC3 nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3 nhi\u1EC1u l\u1EA7n.",
          after: "Phi\u1EBFu nh\u1EADp ch\u1ECDn lo\u1EA1i: t\u1ED3n \u0111\u1EA7u k\u1EF3 / mua ngo\xE0i / NVL kh\xE1ch gia c\xF4ng / b\xE1n th\xE0nh ph\u1EA9m t\u1EF1 s\u1EA3n xu\u1EA5t / chuy\u1EC3n n\u1ED9i b\u1ED9 / kh\xE1c. T\u1ED3n \u0111\u1EA7u k\u1EF3 m\u1ED7i v\u1EADt t\u01B0 / kho ch\u1EC9 m\u1ED9t l\u1EA7n.",
          how: "04. Kho \u2192 L\u1EADp phi\u1EBFu kho \u2192 ch\u1ECDn Lo\u1EA1i nh\u1EADp kho; h\xE0ng t\u1EEB kho kinh doanh l\u1EADp \u1EDF 03 \u2192 Chuy\u1EC3n h\xE0ng kinh doanh sang nguy\xEAn v\u1EADt li\u1EC7u.",
          quiz: [{ q: "V\u1EEBa th\xEAm LUOI-06 v\xE0o danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u th\xEC t\u1ED3n kho l\xE0 bao nhi\xEAu?", options: ["B\u1EB1ng s\u1ED1 \u0111\xE3 khai b\xE1o", "0 \u2014 ph\u1EA3i l\u1EADp phi\u1EBFu nh\u1EADp v\xE0 ng\u01B0\u1EDDi nh\u1EADn k\xFD m\u1EDBi c\xF3 t\u1ED3n"], answer: 1 }]
        },
        {
          code: "TB-V212-02",
          title: "Ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o (BM-01): ch\u1EC9 c\u1EA5p ph\xE1t ph\u1EA7n \u0111\xE3 \u0111\u1EA1t",
          category: "chat_luong",
          important: 1,
          guide: "HD-05-01",
          route: "qc-dau-vao",
          effective: "2026-12-15",
          roles: ["kho", "qc", "quan_ly_xuong", "giam_doc", "truong_phong", "ke_toan", "mua_hang"],
          before: "V\u1EADt t\u01B0 k\xFD nh\u1EADn xong l\xE0 c\u1EA5p ph\xE1t \u0111\u01B0\u1EE3c ngay; kh\xF4ng ghi m\xE3 l\xF4 b\u1EAFt bu\u1ED9c; k\u1EBFt qu\u1EA3 ki\u1EC3m tra \u0111\u1EA7u v\xE0o ghi tr\xEAn gi\u1EA5y.",
          after: 'Phi\u1EBFu nh\u1EADp mua ngo\xE0i, chuy\u1EC3n t\u1EEB kho kinh doanh, v\u1EADt t\u01B0 kh\xE1ch OEM, nh\u1EADp kh\xE1c: k\xFD nh\u1EADn t\u1EA1o l\xF4 "ch\u1EDD ki\u1EC3m tra" \u2014 \u0111\xE3 v\xE0o t\u1ED3n nh\u01B0ng \u0111ang gi\u1EEF. QC l\u1EADp phi\u1EBFu BM-01 theo ti\xEAu chu\u1EA9n \u0111\xE3 duy\u1EC7t, ng\u01B0\u1EDDi kh\xE1c ph\xEA duy\u1EC7t. L\xF4 c\xF3 th\u1EC3 v\u1EEBa \u0111\u1EA1t m\u1ED9t ph\u1EA7n, v\u1EEBa c\xE1ch ly / ch\u1EDD tr\u1EA3 / lo\u1EA1i b\u1ECF. Ch\u1EC9 ph\u1EA7n \u0111\u1EA1t, c\xF2n hi\u1EC7u l\u1EF1c m\u1EDBi c\u1EA5p ph\xE1t. M\u1EABu th\u1EED ph\xE1 h\u1EE7y, h\xE0ng tr\u1EA3 nh\xE0 cung c\u1EA5p, h\xE0ng lo\u1EA1i b\u1ECF gi\u1EA3m t\u1ED3n b\u1EB1ng m\u1ED9t phi\u1EBFu xu\u1EA5t. T\u1ED3n c\u0169 tr\u01B0\u1EDBc ng\xE0y \xE1p d\u1EE5ng v\u1EABn c\u1EA5p ph\xE1t b\xECnh th\u01B0\u1EDDng.',
          how: "04 \u2192 L\xF4 v\u1EADt t\u01B0 theo tr\u1EA1ng th\xE1i; 05 \u2192 Ki\u1EC3m tra v\u1EADt t\u01B0 \u0111\u1EA7u v\xE0o (BM-01), Ti\xEAu chu\u1EA9n ki\u1EC3m tra v\u1EADt t\u01B0, Th\xF4ng s\u1ED1 ki\u1EC3m so\xE1t. Phi\u1EBFu gi\u1EA5y \u0111\xE3 l\u1EADp: ghi s\u1ED1 phi\u1EBFu gi\u1EA5y \u0111\u1EC3 ch\u1ED1ng nh\u1EADp tr\xF9ng.",
          quiz: [
            { q: "L\xF4 500 l\u01B0\u1EE1i v\u1EEBa k\xFD nh\u1EADn, ch\u01B0a c\xF3 phi\u1EBFu BM-01. Qu\u1EA3n l\xFD nh\xF3m xin c\u1EA5p 100 l\u01B0\u1EE1i t\u1EEB l\xF4 n\xE0y th\xEC sao?", options: ["C\u1EA5p \u0111\u01B0\u1EE3c, v\xEC \u0111\xE3 c\xF3 trong kho", "Kh\xF4ng c\u1EA5p \u0111\u01B0\u1EE3c, l\xF4 \u0111ang ch\u1EDD ki\u1EC3m tra ch\u1EA5t l\u01B0\u1EE3ng", "C\u1EA5p \u0111\u01B0\u1EE3c n\u1EBFu ghi l\xFD do"], answer: 1 },
            { q: "Ki\u1EC3m 10 m\u1EABu, k\xE9o \u0111\u1EE9t 2 m\u1EABu \u0111\u1EC3 th\u1EED l\u1EF1c. 2 m\u1EABu n\xE0y ghi th\u1EBF n\xE0o?", options: ["L\xE0 h\xE0ng l\u1ED7i c\u1EE7a nh\xE0 cung c\u1EA5p", "L\xE0 m\u1EABu th\u1EED ph\xE1 h\u1EE7y, gi\u1EA3m t\u1ED3n, kh\xF4ng v\xE0o t\u1ED3n kh\u1EA3 d\u1EE5ng", "Kh\xF4ng c\u1EA7n ghi"], answer: 1 }
          ]
        },
        {
          code: "TB-V212-01",
          title: "Th\u1EBBo ch\u1EC9 \u0111\xF3ng h\u1ED9p \u0111\u1EE7 b\u1ED9; kh\xF4ng c\xF3 \u0111\u01A1n gi\xE1 \u0111\xF3ng h\u1ED9p ri\xEAng",
          category: "tai_chinh",
          important: 1,
          guide: "HD-02-07",
          route: "ban-thanh-pham",
          effective: "2026-12-15",
          roles: ["nhan_vien", "quan_ly_xuong", "qc", "kho", "ke_toan", "giam_doc"],
          before: '\u0110\u01B0\u1EE3c \u0111\xF3ng h\u1ED9p l\u1EBB (ch\u01B0a \u0111\u1EE7 b\u1ED9) n\u1EBFu ghi l\xFD do v\xE0 \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho c\u1EA3 h\u1ED9p l\u1EBB; c\xF3 th\u1EC3 l\u1EADp \u0111\u01A1n gi\xE1 "\u0110\xF3ng h\u1ED9p" ri\xEAng cho th\u1EBBo.',
          after: 'Theo bi\u1EC3u m\u1EABu V02 (BM-10): th\u1EBBo ch\u1EC9 \u0111\xF3ng v\xE0 nh\u1EADp kho h\u1ED9p \u0111\u1EE7 b\u1ED9. B\u1ED9 l\u1EBB \u0111\u1EA1t QC \u1EDF l\u1EA1i "\u0111\u1EA1t QC ch\u1EDD \u0111\xF3ng h\u1ED9p", \u0111\xE3 t\xEDnh c\xF4ng 900\u0111/b\u1ED9, ch\u1EDD gh\xE9p h\u1ED9p l\u1EA7n sau. Kh\xF4ng l\u1EADp / duy\u1EC7t \u0111\u01A1n gi\xE1 \u0111\xF3ng h\u1ED9p ri\xEAng cho th\u1EBBo.',
          how: '02 \u2192 Qu\u1EA3n l\xFD b\xE1n th\xE0nh ph\u1EA9m \u2192 "\u0110\xF3ng h\u1ED9p": ch\u1EC9 nh\u1EADp s\u1ED1 h\u1ED9p \u0111\u1EE7. V\xED d\u1EE5 95 b\u1ED9 \u0111\u1EA1t = 9 h\u1ED9p + 5 b\u1ED9 l\u1EBB (85.500\u0111); th\xEAm 5 b\u1ED9 \u0111\u1EA1t (+4.500\u0111) \u2192 \u0111\xF3ng h\u1ED9p th\u1EE9 10, t\u1ED5ng 90.000\u0111.',
          quiz: [
            { q: "95 b\u1ED9 th\u1EBBo \u0111\u1EA1t QC, h\u1ED9p 10 b\u1ED9. \u0110\xF3ng h\u1ED9p th\u1EBF n\xE0o?", options: ["10 h\u1ED9p, h\u1ED9p cu\u1ED1i 5 b\u1ED9", "9 h\u1ED9p; 5 b\u1ED9 l\u1EBB \u1EDF l\u1EA1i ch\u1EDD gh\xE9p h\u1ED9p", "Ch\u1EDD \u0111\u1EE7 100 b\u1ED9 m\u1EDBi \u0111\xF3ng"], answer: 1 },
            { q: "Gh\xE9p 5 b\u1ED9 l\u1EBB h\xF4m qua v\u1EDBi 5 b\u1ED9 m\u1EDBi th\xE0nh h\u1ED9p th\u1EE9 10. Ti\u1EC1n c\xF4ng c\u1ED9ng th\xEAm?", options: ["9.000\u0111", "4.500\u0111 (ch\u1EC9 5 b\u1ED9 m\u1EDBi, t\xEDnh khi QC nghi\u1EC7m thu)", "0\u0111 cho c\u1EA3 5 b\u1ED9 m\u1EDBi"], answer: 1 }
          ]
        },
        {
          code: "TB-V211-03",
          title: "M\u1EB7t h\xE0ng nh\xE0 cung c\u1EA5p theo m\xE3 h\xE0ng / size; mua, nh\u1EADp kho, c\xF4ng n\u1EE3 ph\u1EA3i ch\u1ECDn \u0111\xFAng m\xE3",
          category: "vat_tu",
          important: 1,
          guide: "HD-09-01",
          route: "dt-ncc",
          effective: "2026-12-14",
          roles: ["giam_doc", "ke_toan", "mua_hang", "kho"],
          before: "M\u1EB7t h\xE0ng v\xE0 size nh\xE0 cung c\u1EA5p ghi chung trong m\u1ED9t \xF4 ch\u1EEF.",
          after: "M\u1ED7i nh\xE0 cung c\u1EA5p c\xF3 danh s\xE1ch m\u1EB7t h\xE0ng li\xEAn k\u1EBFt: m\u1ED7i d\xF2ng m\u1ED9t m\xE3 h\xE0ng (size / quy c\xE1ch) trong danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u, l\u01B0u ri\xEAng m\xE3 n\u1ED9i b\u1ED9 v\xE0 m\xE3 h\xE0ng c\u1EE7a nh\xE0 cung c\u1EA5p. \u0110\u01A1n mua, nh\u1EADp kho mua ngo\xE0i ch\u1EC9 ch\u1ECDn m\xE3 \u0111\xE3 li\xEAn k\u1EBFt; c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 ghi m\xE3 h\xE0ng, m\xE3 NCC. T\xEAn h\xE0ng ghi chung c\u0169 gi\u1EEF nguy\xEAn v\xE0 \u0111\u01B0\u1EE3c t\xE1ch th\xE0nh danh s\xE1ch ch\u1EDD r\xE0 so\xE1t.",
          how: '09 \u2192 Nh\xE0 cung c\u1EA5p \u2192 "M\u1EB7t h\xE0ng" \u0111\u1EC3 xem / li\xEAn k\u1EBFt; khung "T\xEAn h\xE0ng ghi chung c\u0169 c\u1EA7n r\xE0 so\xE1t" \u2192 "R\xE0 so\xE1t".',
          quiz: [{ q: "Nh\xE0 cung c\u1EA5p b\xE1n l\u01B0\u1EE1i size 6 v\xE0 size 8. Khai b\xE1o th\u1EBF n\xE0o?", options: ['M\u1ED9t \xF4 ch\u1EEF "l\u01B0\u1EE1i s\u1ED1 6, s\u1ED1 8"', "Hai d\xF2ng m\u1EB7t h\xE0ng: LUOI-06 v\xE0 LUOI-08, m\u1ED7i d\xF2ng m\xE3 NCC ri\xEAng", "Ch\u1EC9 c\u1EA7n ghi \u1EDF \u0111\u01A1n mua"], answer: 1 }]
        },
        {
          code: "TB-V211-02",
          title: "T\xE1ch ri\xEAng danh m\u1EE5c Nh\xE0 cung c\u1EA5p v\xE0 Kh\xE1ch h\xE0ng",
          category: "quy_trinh",
          important: 1,
          guide: "HD-09-01",
          route: "dt-ncc",
          effective: "2026-12-14",
          roles: ["giam_doc", "ke_toan", "mua_hang", "kinh_doanh", "quan_tri"],
          before: 'M\u1ED9t danh m\u1EE5c \u0111\u1ED1i t\xE1c d\xF9ng chung; c\xF3 lo\u1EA1i "Kh\xE1ch h\xE0ng & nh\xE0 cung c\u1EA5p" hi\u1EC7n \u1EDF c\u1EA3 hai m\xE0n h\xECnh; n\xFAt "Th\xEAm \u0111\u1ED1i t\xE1c".',
          after: 'Nh\xE0 cung c\u1EA5p v\xE0 kh\xE1ch h\xE0ng l\xE0 hai danh m\u1EE5c ri\xEAng. Nh\xE0 cung c\u1EA5p c\xF3 th\xEAm "T\xEAn s\u1EA3n ph\u1EA9m / nguy\xEAn v\u1EADt li\u1EC7u cung c\u1EA5p" v\xE0 "Th\u01B0\u01A1ng hi\u1EC7u h\xE0ng cung c\u1EA5p"; n\xFAt "Th\xEAm nh\xE0 cung c\u1EA5p h\xE0ng h\xF3a, nguy\xEAn v\u1EADt li\u1EC7u s\u1EA3n xu\u1EA5t" / "Th\xEAm kh\xE1ch h\xE0ng". Kh\xF4ng tr\xF9ng m\xE3 s\u1ED1 thu\u1EBF trong c\xF9ng danh m\u1EE5c. \u0110\u1ED1i t\xE1c "c\u1EA3 hai" c\u0169 \u0111\xE3 t\xE1ch th\xE0nh 2 h\u1ED3 s\u01A1 (VD: KH-TA02 v\xE0 NCC-TA02), ch\u1EE9ng t\u1EEB mua v\xE0 c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3 chuy\u1EC3n sang h\u1ED3 s\u01A1 nh\xE0 cung c\u1EA5p.',
          how: "Mua h\xE0ng ch\u1ECDn nh\xE0 cung c\u1EA5p \u1EDF 09 \u2192 Nh\xE0 cung c\u1EA5p; b\xE1n h\xE0ng, OEM ch\u1ECDn \u1EDF 09 \u2192 Kh\xE1ch h\xE0ng.",
          quiz: [{ q: "C\u1EEDa h\xE0ng T\xE2n An v\u1EEBa b\xE1n phao th\xF4 cho c\xF4ng ty, v\u1EEBa mua th\u1EBBo th\xE0nh ph\u1EA9m. C\u1EA7n m\u1EA5y h\u1ED3 s\u01A1?", options: ["M\u1ED9t h\u1ED3 s\u01A1 chung", "Hai h\u1ED3 s\u01A1: m\u1ED9t nh\xE0 cung c\u1EA5p, m\u1ED9t kh\xE1ch h\xE0ng", "Kh\xF4ng c\u1EA7n h\u1ED3 s\u01A1"], answer: 1 }]
        },
        {
          code: "TB-V211-01",
          title: "Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u t\u1EADp trung (09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u): \u0111\u1EC1 ngh\u1ECB, ph\xEA duy\u1EC7t, quy\u1EC1n s\u1EED d\u1EE5ng, h\u1ED3 s\u01A1 ph\xE1p l\xFD",
          category: "quy_trinh",
          important: 1,
          guide: "HD-09-08",
          route: "dt-thuong-hieu",
          effective: "2026-12-14",
          roles: ["giam_doc", "pho_giam_doc", "truong_phong", "quan_ly_xuong", "ke_toan", "kinh_doanh", "mua_hang", "quan_tri"],
          before: "Th\u01B0\u01A1ng hi\u1EC7u th\xEAm / s\u1EEDa nhanh ngay trong form k\u1EBF ho\u1EA1ch; kh\xF4ng c\xF3 ph\xEA duy\u1EC7t, h\u1ED3 s\u01A1 ph\xE1p l\xFD, quy\u1EC1n s\u1EED d\u1EE5ng theo kh\xE1ch.",
          after: 'Th\u01B0\u01A1ng hi\u1EC7u qu\u1EA3n l\xFD t\u1EA1i 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u: m\xE3 \u0111\u1ECBnh danh c\u1ED1 \u0111\u1ECBnh, ph\xE2n lo\u1EA1i c\xF4ng ty / OEM, ch\u1EE7 s\u1EDF h\u1EEFu, kh\xE1ch \u0111\u01B0\u1EE3c ph\xE9p, h\u1ED3 s\u01A1 ph\xE1p l\xFD, ph\xEA duy\u1EC7t (ng\u01B0\u1EDDi duy\u1EC7t kh\xE1c ng\u01B0\u1EDDi \u0111\u1EC1 ngh\u1ECB), ng\u1EEBng s\u1EED d\u1EE5ng kh\xF4ng x\xF3a, l\u1ECBch s\u1EED thay \u0111\u1ED5i. Form k\u1EBF ho\u1EA1ch / l\u1EC7nh / SKU / kh\xE1ch h\xE0ng c\xF3 "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi" (ch\u1EDD duy\u1EC7t). L\u1ECDc th\u01B0\u01A1ng hi\u1EC7u theo m\u1EE5c \u0111\xEDch, kh\xE1ch, SKU. L\u1EC7nh ch\xEDnh th\u1EE9c ch\u1EC9 ph\xE1t h\xE0nh khi th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t, c\xF2n hi\u1EC7u l\u1EF1c, OEM \u0111\xFAng quy\u1EC1n.',
          how: "M\u1EDF 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u; \u1EDF k\u1EBF ho\u1EA1ch / l\u1EC7nh ch\u1ECDn th\u01B0\u01A1ng hi\u1EC7u trong danh s\xE1ch g\u1EE3i \xFD.",
          quiz: [
            { q: "Th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi v\u1EEBa \u0111\u1EC1 ngh\u1ECB (ch\u1EDD duy\u1EC7t) \u2014 l\u1EADp l\u1EC7nh \u0111\u01B0\u1EE3c kh\xF4ng?", options: ["Kh\xF4ng l\u01B0u \u0111\u01B0\u1EE3c g\xEC", "L\u01B0u nh\xE1p \u0111\u01B0\u1EE3c, ph\xE1t h\xE0nh khi th\u01B0\u01A1ng hi\u1EC7u \u0111\u01B0\u1EE3c duy\u1EC7t", "Ph\xE1t h\xE0nh lu\xF4n"], answer: 1 },
            { q: "L\u1EADp l\u1EC7nh OEM cho kh\xE1ch A v\u1EDBi th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch B th\xEC sao?", options: ["\u0110\u01B0\u1EE3c, mi\u1EC5n c\xF3 s\u1ED1 h\u1EE3p \u0111\u1ED3ng", "Ch\u1EC9 \u0111\u01B0\u1EE3c khi kh\xE1ch A \u0111\u01B0\u1EE3c c\u1EA5p quy\u1EC1n s\u1EED d\u1EE5ng c\xF2n hi\u1EC7u l\u1EF1c", "\u0110\u01B0\u1EE3c n\u1EBFu Gi\xE1m \u0111\u1ED1c \u0111\u1ED3ng \xFD mi\u1EC7ng"], answer: 1 },
            { q: "\u0110\xE1nh nh\u1EA7m t\xEAn th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t th\xEC l\xE0m g\xEC?", options: ["X\xF3a v\xE0 t\u1EA1o l\u1EA1i", "S\u1EEDa t\xEAn \u1EDF Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u, ghi l\xFD do; ch\u1EE9ng t\u1EEB c\u0169 gi\u1EEF t\xEAn l\xFAc ph\xE1t h\xE0nh", "G\xF5 t\xEAn \u0111\xFAng v\xE0o ghi ch\xFA l\u1EC7nh"], answer: 1 }
          ]
        },
        {
          code: "TB-V29-07",
          title: "Th\xEAm / s\u1EEDa th\u01B0\u01A1ng hi\u1EC7u ngay t\u1EA1i form k\u1EBF ho\u1EA1ch v\xE0 l\u1EC7nh",
          category: "quy_trinh",
          important: 0,
          guide: "HD-02-01",
          route: "ke-hoach",
          effective: "2026-12-14",
          roles: ["giam_doc", "pho_giam_doc", "truong_phong", "quan_ly_xuong", "ke_toan", "kinh_doanh"],
          before: 'Ch\u1EC9 c\xF3 n\xFAt "+ Th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi" (th\xEAm), kh\xF4ng s\u1EEDa \u0111\u01B0\u1EE3c t\xEAn \u0111\xE3 t\u1EA1o nh\u1EA7m.',
          after: 'N\xFAt "Th\xEAm / s\u1EEDa th\u01B0\u01A1ng hi\u1EC7u" m\u1EDF khung qu\u1EA3n l\xFD ngay trong form: th\xEAm m\u1EDBi, s\u1EEDa t\xEAn ("L\u01B0u t\xEAn"), "Ng\u1EEBng d\xF9ng" / "D\xF9ng l\u1EA1i". Kh\xF4ng x\xF3a th\u01B0\u01A1ng hi\u1EC7u; m\xE3 gi\u1EEF nguy\xEAn; th\u01B0\u01A1ng hi\u1EC7u \u0111ang l\xE0 m\u1EB7c \u0111\u1ECBnh c\u1EE7a s\u1EA3n ph\u1EA9m kh\xF4ng ng\u1EEBng d\xF9ng \u0111\u01B0\u1EE3c.',
          how: 'L\u1EADp k\u1EBF ho\u1EA1ch ho\u1EB7c t\u1EA1o l\u1EC7nh \u2192 d\u01B0\u1EDBi \xF4 Th\u01B0\u01A1ng hi\u1EC7u b\u1EA5m "Th\xEAm / s\u1EEDa th\u01B0\u01A1ng hi\u1EC7u".',
          quiz: []
        },
        {
          code: "TB-V29-06",
          title: "Ch\u1ECDn th\u01B0\u01A1ng hi\u1EC7u khi l\u1EADp k\u1EBF ho\u1EA1ch / l\u1EC7nh; t\u1EA1o th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi ngay t\u1EA1i form",
          category: "quy_trinh",
          important: 0,
          guide: "HD-02-01",
          route: "ke-hoach",
          effective: "2026-12-14",
          roles: ["giam_doc", "pho_giam_doc", "truong_phong", "quan_ly_xuong", "ke_toan", "kinh_doanh"],
          before: 'Th\u01B0\u01A1ng hi\u1EC7u ch\u1EC9 hi\u1EC3n th\u1ECB theo SKU, kh\xF4ng ch\u1ECDn \u0111\u01B0\u1EE3c; m\u1EE5c \u0111\xEDch 1 t\xEAn "S\u1EA3n xu\u1EA5t b\xE1n & l\u01B0u kho".',
          after: '\xD4 "Th\u01B0\u01A1ng hi\u1EC7u *" ch\u1ECDn \u0111\u01B0\u1EE3c (m\u1EB7c \u0111\u1ECBnh theo SKU), c\xF3 n\xFAt "Th\xEAm / s\u1EEDa th\u01B0\u01A1ng hi\u1EC7u"; l\u1EC7nh k\u1EBF th\u1EEBa th\u01B0\u01A1ng hi\u1EC7u t\u1EEB k\u1EBF ho\u1EA1ch. M\u1EE5c \u0111\xEDch 1 \u0111\u1ED5i t\xEAn "S\u1EA3n xu\u1EA5t b\xE1n & l\u01B0u kho (H\xE0ng c\xF4ng ty)".',
          how: 'L\u1EADp k\u1EBF ho\u1EA1ch: ch\u1ECDn SKU \u2192 ki\u1EC3m tra \xF4 Th\u01B0\u01A1ng hi\u1EC7u \u2192 \u0111\u1ED5i, ho\u1EB7c b\u1EA5m "Th\xEAm / s\u1EEDa th\u01B0\u01A1ng hi\u1EC7u" n\u1EBFu c\u1EA7n.',
          quiz: []
        },
        {
          code: "TB-V29-05",
          title: "4 m\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t m\u1EDBi; b\u1EAFt bu\u1ED9c s\u1ED1 h\u1EE3p \u0111\u1ED3ng v\u1EDBi h\xE0ng theo h\u1EE3p \u0111\u1ED3ng v\xE0 OEM; m\u1ED7i l\u1EC7nh 1 SKU, 1 th\u01B0\u01A1ng hi\u1EC7u",
          category: "quy_trinh",
          important: 1,
          guide: "HD-02-01",
          route: "ke-hoach",
          effective: "2026-12-14",
          roles: ["giam_doc", "pho_giam_doc", "truong_phong", "quan_ly_xuong", "ke_toan", "kinh_doanh", "kho"],
          before: "M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t: kinh doanh / \u0111\u01A1n h\xE0ng / OEM / th\u1EED nghi\u1EC7m; kh\xF4ng b\u1EAFt bu\u1ED9c s\u1ED1 h\u1EE3p \u0111\u1ED3ng; l\u1EC7nh kh\xF4ng l\u01B0u m\u1EE5c \u0111\xEDch.",
          after: "4 m\u1EE5c \u0111\xEDch: B\xE1n & l\u01B0u kho (H\xE0ng c\xF4ng ty); H\xE0ng c\xF4ng ty theo \u0111\u01A1n s\u1EC9 / h\u1EE3p \u0111\u1ED3ng; Gia c\xF4ng OEM (th\u01B0\u01A1ng hi\u1EC7u kh\xE1ch); H\xE0ng m\u1EABu / th\u1EED nghi\u1EC7m (R&D). M\u1EE5c \u0111\xEDch 2, 3 b\u1EAFt bu\u1ED9c s\u1ED1 h\u1EE3p \u0111\u1ED3ng v\xE0 kh\xE1ch h\xE0ng; OEM c\xF3 l\u01B0u \xFD tem nh\xE3n, bao b\xEC; R&D b\u1EAFt bu\u1ED9c ghi ch\xFA v\xE0 ng\u01B0\u1EDDi y\xEAu c\u1EA7u. L\u1EC7nh t\u1EA1o t\u1EEB k\u1EBF ho\u1EA1ch k\u1EBF th\u1EEBa m\u1EE5c \u0111\xEDch v\xE0 s\u1ED1 h\u1EE3p \u0111\u1ED3ng; danh s\xE1ch l\u1EC7nh c\xF3 c\u1ED9t, b\u1ED9 l\u1ECDc M\u1EE5c \u0111\xEDch s\u1EA3n xu\u1EA5t v\xE0 S\u1ED1 h\u1EE3p \u0111\u1ED3ng.",
          how: "L\u1EADp k\u1EBF ho\u1EA1ch: ch\u1ECDn m\u1EE5c \u0111\xEDch r\u1ED3i nh\u1EADp c\xE1c \xF4 ph\u1EA7n m\u1EC1m y\xEAu c\u1EA7u. H\u1EE3p \u0111\u1ED3ng nhi\u1EC1u SKU: m\u1ED7i SKU m\u1ED9t d\xF2ng / m\u1ED9t l\u1EC7nh, d\xF9ng chung s\u1ED1 h\u1EE3p \u0111\u1ED3ng.",
          quiz: [
            { q: "\u0110\u1EA1i l\xFD k\xFD h\u1EE3p \u0111\u1ED3ng mua 5.000 b\u1ED9 th\u1EBBo th\u01B0\u01A1ng hi\u1EC7u c\xF4ng ty. Ch\u1ECDn m\u1EE5c \u0111\xEDch n\xE0o?", options: ["S\u1EA3n xu\u1EA5t b\xE1n & l\u01B0u kho (H\xE0ng c\xF4ng ty)", "H\xE0ng c\xF4ng ty theo \u0111\u01A1n s\u1EC9 / h\u1EE3p \u0111\u1ED3ng", "Gia c\xF4ng OEM"], answer: 1 },
            { q: "H\u1EE3p \u0111\u1ED3ng c\xF3 2 SKU kh\xE1c nhau th\xEC t\u1EA1o l\u1EC7nh th\u1EBF n\xE0o?", options: ["M\u1ED9t l\u1EC7nh chung cho 2 SKU", "Hai l\u1EC7nh, m\u1ED7i l\u1EC7nh 1 SKU, c\xF9ng s\u1ED1 h\u1EE3p \u0111\u1ED3ng", "Hai l\u1EC7nh, m\u1ED7i l\u1EC7nh m\u1ED9t s\u1ED1 h\u1EE3p \u0111\u1ED3ng kh\xE1c"], answer: 1 }
          ]
        },
        {
          code: "TB-V29-04",
          title: "L\u1EC7nh s\u1EA3n xu\u1EA5t ph\u1EA3i ch\u1ECDn ngu\u1ED3n g\u1ED1c: theo k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t ho\u1EB7c ngo\xE0i k\u1EBF ho\u1EA1ch",
          category: "quy_trinh",
          important: 1,
          guide: "HD-02-02",
          route: "lenh-sx",
          effective: "2026-12-14",
          roles: ["giam_doc", "pho_giam_doc", "truong_phong", "quan_ly_xuong", "ke_toan"],
          before: "L\u1EC7nh s\u1EA3n xu\u1EA5t l\u1EADp t\u1EF1 do, kh\xF4ng bi\u1EBFt l\u1EC7nh n\xE0o thu\u1ED9c k\u1EBF ho\u1EA1ch n\xE0o; k\u1EBF ho\u1EA1ch ch\u1EC9 ph\xE1t h\xE0nh m\u1ED9t l\u1EC7nh cho m\u1ED7i d\xF2ng.",
          after: 'K\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t c\xF3 n\xFAt "+ T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t", \u0111i\u1EC1n s\u1EB5n m\xE3 KHSX, s\u1EA3n ph\u1EA9m v\xE0 s\u1ED1 c\xF2n l\u1EA1i; \u0111\u01B0\u1EE3c chia nhi\u1EC1u l\u1EC7nh nh\u01B0ng kh\xF4ng v\u01B0\u1EE3t s\u1ED1 quy\u1EBFt \u0111\u1ECBnh. L\u1EC7nh ngo\xE0i k\u1EBF ho\u1EA1ch ph\u1EA3i ghi l\xFD do v\xE0 ch\u1EDD Gi\xE1m \u0111\u1ED1c duy\u1EC7t. Danh s\xE1ch l\u1EC7nh c\xF3 c\u1ED9t "Ngu\u1ED3n g\u1ED1c / M\xE3 KHSX" v\xE0 b\u1ED9 l\u1ECDc "Theo k\u1EBF ho\u1EA1ch (KHSX)".',
          how: 'M\u1EDF 02 \u2192 K\u1EBF ho\u1EA1ch s\u1EA3n xu\u1EA5t, \u1EDF k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t b\u1EA5m "+ T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t"; ho\u1EB7c 02 \u2192 L\u1EC7nh s\u1EA3n xu\u1EA5t \u2192 "+ T\u1EA1o l\u1EC7nh" \u2192 ch\u1ECDn ngu\u1ED3n g\u1ED1c.',
          quiz: [
            { q: "K\u1EBF ho\u1EA1ch quy\u1EBFt \u0111\u1ECBnh 10.000 b\u1ED9, \u0111\xE3 l\xEAn l\u1EC7nh 7.000. L\u1EC7nh m\u1EDBi theo k\u1EBF ho\u1EA1ch t\u1ED1i \u0111a bao nhi\xEAu?", options: ["10.000", "3.000", "Kh\xF4ng gi\u1EDBi h\u1EA1n"], answer: 1 },
            { q: "L\u1EC7nh \u0111\u01A1n g\u1EA5p kh\xF4ng c\xF3 trong k\u1EBF ho\u1EA1ch th\xEC l\xE0m th\u1EBF n\xE0o?", options: ["Ch\u1ECDn k\u1EBF ho\u1EA1ch b\u1EA5t k\u1EF3 c\xF2n s\u1ED1", 'Ch\u1ECDn "Ph\xE1t sinh ngo\xE0i k\u1EBF ho\u1EA1ch", ghi l\xFD do, ch\u1EDD Gi\xE1m \u0111\u1ED1c duy\u1EC7t', "S\u1EEDa s\u1ED1 k\u1EBF ho\u1EA1ch cho \u0111\u1EE7"], answer: 1 }
          ]
        },
        {
          code: "TB-V29-03",
          title: '"H\u01B0\u1EDBng d\u1EABn s\u1EED d\u1EE5ng" \u1EDF nh\xF3m 01: thi\u1EBFt l\u1EADp ban \u0111\u1EA7u, quy tr\xECnh, ki\u1EC3m tra \u0111i\u1EC1u ki\u1EC7n',
          category: "quy_trinh",
          important: 0,
          guide: "HD-07-02",
          route: "huong-dan",
          effective: "2026-12-14",
          roles: ALL,
          before: "Trung t\xE2m h\u01B0\u1EDBng d\u1EABn n\u1EB1m \u1EDF nh\xF3m 07.",
          after: 'M\u1EE5c "H\u01B0\u1EDBng d\u1EABn s\u1EED d\u1EE5ng" \u1EDF nh\xF3m 01 v\u1EDBi 10 khu v\u1EF1c, thi\u1EBFt l\u1EADp ban \u0111\u1EA7u 14 b\u01B0\u1EDBc, theo d\xF5i m\u1ED9t l\u1EC7nh qua 15 b\u01B0\u1EDBc; c\xE1c m\xE0n h\xECnh ch\xEDnh b\xE1o \u0111i\u1EC1u ki\u1EC7n c\xF2n thi\u1EBFu v\xE0 n\xFAt \u0111i t\u1EDBi ch\u1ED7 x\u1EED l\xFD; c\xF3 ch\u1EBF \u0111\u1ED9 h\u01B0\u1EDBng d\u1EABn ng\u01B0\u1EDDi m\u1EDBi.',
          how: "M\u1EDF 01. T\u1ED5ng quan \u2192 H\u01B0\u1EDBng d\u1EABn s\u1EED d\u1EE5ng.",
          quiz: []
        },
        {
          code: "TB-V29-01",
          title: "H\u01B0\u1EDBng d\u1EABn s\u1EED d\u1EE5ng ngay tr\xEAn t\u1EEBng m\xE0n h\xECnh v\xE0 Trung t\xE2m h\u01B0\u1EDBng d\u1EABn",
          category: "quy_trinh",
          important: 0,
          guide: "HD-07-02",
          route: "huong-dan",
          effective: "2026-12-14",
          roles: ALL,
          before: "Ch\u01B0a c\xF3 h\u01B0\u1EDBng d\u1EABn trong ph\u1EA7n m\u1EC1m.",
          after: 'M\u1ED7i m\xE0n h\xECnh c\xF3 n\xFAt "? H\u01B0\u1EDBng d\u1EABn"; nh\xF3m 07 c\xF3 Trung t\xE2m h\u01B0\u1EDBng d\u1EABn, h\u01B0\u1EDBng d\u1EABn theo v\u1ECB tr\xED, th\xF4ng b\xE1o thay \u0111\u1ED5i, t\xE0i li\u1EC7u \u0111\xE0o t\u1EA1o.',
          how: 'B\u1EA5m "? H\u01B0\u1EDBng d\u1EABn" \u1EDF g\xF3c tr\xEAn m\u1ED7i m\xE0n h\xECnh.',
          quiz: []
        }
      ];
      module.exports = { GUIDES, PROCESS_GUIDES, AREAS, ROLE_GUIDES, CHANGE_NOTICES, ROLE_LABEL, MODULE_VERSION, MODULE_NAME };
    }
  });

  // src/setup-guide.js
  var require_setup_guide = __commonJS({
    "src/setup-guide.js"(exports, module) {
      "use strict";
      var STEPS = [
        {
          no: 1,
          key: "co_cau",
          title: "Thi\u1EBFt l\u1EADp c\u01A1 c\u1EA5u c\xF4ng ty",
          owner: "Qu\u1EA3n tr\u1ECB h\u1EC7 th\u1ED1ng / Gi\xE1m \u0111\u1ED1c",
          route: "danh-muc",
          guide: "HD-12-01",
          purpose: "Khai b\xE1o b\u1ED9 ph\u1EADn, \u0111\u1ECBa \u0111i\u1EC3m s\u1EA3n xu\u1EA5t v\xE0 c\xE1c nh\xF3m s\u1EA3n xu\u1EA5t (th\u1EBBo, tr\u1EE5c, phao) \u0111\u1EC3 ph\xE2n quy\u1EC1n v\xE0 theo d\xF5i \u0111\xFAng ph\u1EA1m vi.",
          prepare: ["S\u01A1 \u0111\u1ED3 t\u1ED5 ch\u1EE9c: b\u1ED9 ph\u1EADn, \u0111\u1ECBa \u0111i\u1EC3m, nh\xF3m s\u1EA3n xu\u1EA5t v\xE0 tr\u01B0\u1EDFng nh\xF3m."],
          how: ["M\u1EDF 12 \u2192 Danh m\u1EE5c n\u1EC1n.", 'Ch\u1ECDn "B\u1ED9 ph\u1EADn" \u2192 "Th\xEAm m\u1EDBi" t\u1EEBng b\u1ED9 ph\u1EADn.', 'Ch\u1ECDn "\u0110\u1ECBa \u0111i\u1EC3m s\u1EA3n xu\u1EA5t" \u2192 khai b\xE1o \u0111\u1ECBa \u0111i\u1EC3m.', 'Ch\u1ECDn "Nh\xF3m / t\u1ED5 s\u1EA3n xu\u1EA5t" \u2192 t\u1EA1o nh\xF3m, ch\u1ECDn quy tr\xECnh (th\u1EBBo / tr\u1EE5c / phao) v\xE0 tr\u01B0\u1EDFng nh\xF3m.'],
          example: "B\u1ED9 ph\u1EADn S\u1EA3n xu\u1EA5t, Kho, K\u1EBF to\xE1n; \u0110\u1ECBa \u0111i\u1EC3m X01; Nh\xF3m s\u1EA3n xu\u1EA5t th\u1EBBo (tr\u01B0\u1EDFng nh\xF3m: V\xF5 Thanh T\xF9ng).",
          result: "C\xF3 \xEDt nh\u1EA5t 1 b\u1ED9 ph\u1EADn, 1 \u0111\u1ECBa \u0111i\u1EC3m v\xE0 1 nh\xF3m s\u1EA3n xu\u1EA5t g\u1EAFn quy tr\xECnh."
        },
        {
          no: 2,
          key: "nhan_su",
          title: "Khai b\xE1o nh\xE2n s\u1EF1 v\xE0 ph\xE2n quy\u1EC1n",
          owner: "Qu\u1EA3n tr\u1ECB h\u1EC7 th\u1ED1ng",
          route: "tai-khoan",
          guide: "HD-12-02",
          purpose: "M\u1ED7i ng\u01B0\u1EDDi m\u1ED9t t\xE0i kho\u1EA3n, \u0111\xFAng vai tr\xF2 v\xE0 ph\u1EA1m vi; ng\u01B0\u1EDDi l\u1EADp kh\xE1c ng\u01B0\u1EDDi duy\u1EC7t.",
          prepare: ["Danh s\xE1ch nh\xE2n vi\xEAn, v\u1ECB tr\xED, nh\xF3m l\xE0m vi\u1EC7c."],
          how: ['M\u1EDF 12 \u2192 T\xE0i kho\u1EA3n & ph\xE2n quy\u1EC1n \u2192 "T\u1EA1o t\xE0i kho\u1EA3n".', "C\u1EA5p vai tr\xF2: Gi\xE1m \u0111\u1ED1c, Qu\u1EA3n l\xFD x\u01B0\u1EDFng, Th\u1EE7 kho, QC, K\u1EBF to\xE1n, Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t\u2026", "Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t: g\u1EAFn \u0111\xFAng nh\xF3m s\u1EA3n xu\u1EA5t."],
          example: "Th\u1EE7 kho Ph\u1EA1m Ch\xE2u: vai tr\xF2 Th\u1EE7 kho, ph\u1EA1m vi kho K01.",
          result: "C\xF3 \u0111\u1EE7 c\xE1c vai tr\xF2 ch\xEDnh: Gi\xE1m \u0111\u1ED1c, Qu\u1EA3n l\xFD x\u01B0\u1EDFng, Th\u1EE7 kho, QC, K\u1EBF to\xE1n, Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t."
        },
        {
          no: 3,
          key: "kho",
          title: "Khai b\xE1o danh m\u1EE5c kho",
          owner: "Qu\u1EA3n tr\u1ECB h\u1EC7 th\u1ED1ng / Th\u1EE7 kho",
          route: "danh-muc",
          guide: "HD-12-01",
          purpose: "Kho v\u1EADt t\u01B0, kho th\xE0nh ph\u1EA9m (v\xE0 kho kinh doanh, OEM n\u1EBFu c\xF3), m\u1ED7i kho c\xF3 th\u1EE7 kho ch\u1ECBu tr\xE1ch nhi\u1EC7m k\xFD nh\u1EADn.",
          prepare: ["Danh s\xE1ch kho, v\u1ECB tr\xED, ng\u01B0\u1EDDi gi\u1EEF kho."],
          how: ['M\u1EDF 12 \u2192 Danh m\u1EE5c n\u1EC1n \u2192 "Kho" \u2192 "Th\xEAm m\u1EDBi".', "Ch\u1ECDn ch\u1EE9c n\u0103ng kho (v\u1EADt t\u01B0 / th\xE0nh ph\u1EA9m / kinh doanh / OEM) v\xE0 th\u1EE7 kho."],
          example: "K01 Kho v\u1EADt t\u01B0 s\u1EA3n xu\u1EA5t (th\u1EE7 kho Ch\xE2u), K02 Kho th\xE0nh ph\u1EA9m (th\u1EE7 kho Duy).",
          result: "C\xF3 kho v\u1EADt t\u01B0 v\xE0 kho th\xE0nh ph\u1EA9m, kho n\xE0o c\u0169ng c\xF3 th\u1EE7 kho."
        },
        {
          no: 4,
          key: "ncc",
          title: "T\u1EA1o danh m\u1EE5c nh\xE0 cung c\u1EA5p",
          owner: "Mua h\xE0ng",
          route: "dt-ncc",
          guide: "HD-09-01",
          purpose: "\u0110\u1EC3 l\u1EADp \u0111\u01A1n mua, nh\u1EADp kho theo \u0111\u01A1n mua v\xE0 theo d\xF5i c\xF4ng n\u1EE3 ph\u1EA3i tr\u1EA3.",
          prepare: ["T\xEAn, m\xE3 s\u1ED1 thu\u1EBF, \u0111\u1ECBa ch\u1EC9, h\u1EA1n thanh to\xE1n c\u1EE7a nh\xE0 cung c\u1EA5p."],
          how: ['M\u1EDF 09 \u2192 Nh\xE0 cung c\u1EA5p \u2192 \u0111i\u1EC1n "M\xE3 nh\xE0 cung c\u1EA5p", "T\xEAn nh\xE0 cung c\u1EA5p", m\xE3 s\u1ED1 thu\u1EBF; ph\u1EA7n "M\u1EB7t h\xE0ng cung c\u1EA5p" m\u1ED7i d\xF2ng ch\u1ECDn m\u1ED9t m\xE3 h\xE0ng (\u0111\xFAng size) v\xE0 m\xE3 h\xE0ng c\u1EE7a nh\xE0 cung c\u1EA5p \u2192 "Th\xEAm nh\xE0 cung c\u1EA5p h\xE0ng h\xF3a, nguy\xEAn v\u1EADt li\u1EC7u s\u1EA3n xu\u1EA5t".'],
          example: "NCC-LUOI \xB7 C\xF4ng ty TNHH L\u01B0\u1EE1i c\xE2u Ph\u01B0\u01A1ng Nam \xB7 h\u1EA1n thanh to\xE1n 30 ng\xE0y.",
          result: "C\xF3 \xEDt nh\u1EA5t 1 nh\xE0 cung c\u1EA5p."
        },
        {
          no: 5,
          key: "nvl",
          title: "T\u1EA1o danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u",
          owner: "Th\u1EE7 kho / K\u1EBF to\xE1n / Gi\xE1m \u0111\u1ED1c",
          route: "dm-nvl",
          guide: "HD-03-01",
          purpose: "Khai b\xE1o m\xE3, t\xEAn, th\xF4ng s\u1ED1, \u0111\u01A1n v\u1ECB t\xEDnh, c\xE1ch t\xEDnh ti\xEAu hao. T\u1EA1o danh m\u1EE5c KH\xD4NG t\u1EA1o t\u1ED3n kho.",
          prepare: ["Danh s\xE1ch v\u1EADt t\u01B0: l\u01B0\u1EE1i c\xE2u, d\xE2y th\u1EBBo, keo, d\xE2y d\xF9, h\u1ED9p, tem\u2026"],
          how: ["M\u1EDF 03 \u2192 Danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u.", '\u0110i\u1EC1n t\u1EEBng \xF4 theo d\xF2ng m\xF4 t\u1EA3 \u2192 "Th\xEAm nguy\xEAn v\u1EADt li\u1EC7u".', "Ch\u1ECDn \u0111\xFAng nh\xF3m: NVL ch\xEDnh (l\u01B0\u1EE1i, d\xE2y), v\u1EADt t\u01B0 ph\u1EE5 (keo, d\xE2y d\xF9 \u2014 t\xEDnh theo chu k\u1EF3), bao b\xEC (h\u1ED9p, tem \u2014 t\xEDnh theo s\u1ED1 h\u1ED9p)."],
          example: "LUOI-06 \xB7 L\u01B0\u1EE1i c\xE2u #6 \xB7 c\xE1i \xB7 NVL ch\xEDnh \xB7 theo \u0111\u1ECBnh m\u1EE9c t\u1EEBng b\u1ED9.",
          result: "C\xF3 nguy\xEAn v\u1EADt li\u1EC7u ch\xEDnh v\xE0 bao b\xEC."
        },
        {
          no: 6,
          key: "ton_dau",
          title: "Nh\u1EADp t\u1ED3n kho ban \u0111\u1EA7u",
          owner: "Th\u1EE7 kho (ng\u01B0\u1EDDi l\u1EADp) + ng\u01B0\u1EDDi nh\u1EADn k\xFD",
          route: "kho",
          guide: "HD-04-01",
          purpose: "Ghi nh\u1EADn s\u1ED1 l\u01B0\u1EE3ng, gi\xE1 tr\u1ECB t\u1ED3n th\u1EF1c t\u1EBF khi b\u1EAFt \u0111\u1EA7u d\xF9ng ph\u1EA7n m\u1EC1m, qua phi\u1EBFu nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3.",
          prepare: ["Bi\xEAn b\u1EA3n ki\u1EC3m k\xEA t\u1ED3n th\u1EF1c t\u1EBF t\u1EEBng kho."],
          how: ['M\u1EDF 04. Kho & V\u1EADt t\u01B0 s\u1EA3n xu\u1EA5t \u2192 "L\u1EADp phi\u1EBFu kho".', 'Lo\u1EA1i phi\u1EBFu: Phi\u1EBFu nh\u1EADp; Lo\u1EA1i nh\u1EADp kho: "Nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3"; ch\u1ECDn kho, v\u1EADt t\u01B0, s\u1ED1 l\u01B0\u1EE3ng.', "Ng\u01B0\u1EDDi nh\u1EADn k\xFD nh\u1EADn \u0111\u1EC3 t\u1ED3n kho \u0111\u01B0\u1EE3c ghi."],
          example: "Nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3 LUOI-06: 260.000 c\xE1i t\u1EA1i K01.",
          result: "V\u1EADt t\u01B0 \u0111ang d\xF9ng \u0111\u1EC1u c\xF3 phi\u1EBFu nh\u1EADp (t\u1ED3n \u0111\u1EA7u k\u1EF3 ho\u1EB7c nh\u1EADp mua) \u0111\xE3 k\xFD nh\u1EADn. M\u1ED7i v\u1EADt t\u01B0 / kho ch\u1EC9 nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3 m\u1ED9t l\u1EA7n."
        },
        {
          no: 7,
          key: "btp",
          title: "T\u1EA1o danh m\u1EE5c b\xE1n th\xE0nh ph\u1EA9m",
          owner: "K\u1EF9 thu\u1EADt / Qu\u1EA3n l\xFD x\u01B0\u1EDFng",
          route: "dm-btp",
          guide: "HD-03-02",
          optional: true,
          purpose: "H\xE0ng l\xE0m d\u1EDF c\xF3 m\xE3 ri\xEAng (n\u1EBFu c\u1EA7n theo d\xF5i ho\u1EB7c d\xF9ng trong \u0111\u1ECBnh m\u1EE9c).",
          prepare: ["Danh s\xE1ch h\xE0ng l\xE0m d\u1EDF c\u1EA7n theo d\xF5i."],
          how: ['M\u1EDF 03 \u2192 Danh m\u1EE5c b\xE1n th\xE0nh ph\u1EA9m \u2192 "Th\xEAm b\xE1n th\xE0nh ph\u1EA9m".'],
          example: "BTP-THEO-RS6 \xB7 Th\u1EBBo RS #6 \u0111\xE3 bu\u1ED9c l\u01B0\u1EE1i, ch\u01B0a ho\xE0n thi\u1EC7n \xB7 b\u1ED9.",
          result: "Kh\xF4ng b\u1EAFt bu\u1ED9c. C\xF3 \xEDt nh\u1EA5t 1 m\xE3 n\u1EBFu c\xF4ng ty theo d\xF5i b\xE1n th\xE0nh ph\u1EA9m ri\xEAng."
        },
        {
          no: 8,
          key: "tp",
          title: "T\u1EA1o danh m\u1EE5c th\xE0nh ph\u1EA9m",
          owner: "Gi\xE1m \u0111\u1ED1c / K\u1EF9 thu\u1EADt",
          route: "san-pham",
          guide: "HD-03-04",
          purpose: "M\xE3 th\xE0nh ph\u1EA9m s\u1EA3n xu\u1EA5t (v\xE0 h\xE0ng kinh doanh) \u0111\u1EC3 l\u1EADp k\u1EBF ho\u1EA1ch, l\u1EC7nh, b\xE1n h\xE0ng.",
          prepare: ["Danh s\xE1ch s\u1EA3n ph\u1EA9m, \u0111\u01A1n v\u1ECB (b\u1ED9, c\xE1i, c\xE2y), th\u01B0\u01A1ng hi\u1EC7u."],
          how: ['M\u1EDF 03 \u2192 \u0110\u1ECBnh m\u1EE9c s\u1EA3n ph\u1EA9m (BOM) \u2192 "Th\xEAm SKU s\u1EA3n xu\u1EA5t".', "Xem l\u1EA1i \u1EDF 03 \u2192 Danh m\u1EE5c th\xE0nh ph\u1EA9m."],
          example: "THEO-RS-06 \xB7 Th\u1EBBo ch\xE9p RS #6 (10cm) \xB7 b\u1ED9 \xB7 th\u01B0\u01A1ng hi\u1EC7u RS.",
          result: "C\xF3 \xEDt nh\u1EA5t 1 th\xE0nh ph\u1EA9m s\u1EA3n xu\u1EA5t."
        },
        {
          no: 9,
          key: "bom",
          title: "Thi\u1EBFt l\u1EADp \u0111\u1ECBnh m\u1EE9c s\u1EA3n ph\u1EA9m (BOM)",
          owner: "K\u1EF9 thu\u1EADt l\u1EADp, Gi\xE1m \u0111\u1ED1c duy\u1EC7t",
          route: "san-pham",
          guide: "HD-03-04",
          purpose: "\u0110\u1ECBnh m\u1EE9c theo 1 b\u1ED9 (bao b\xEC theo 1 h\u1ED9p) \u0111\u1EC3 t\xEDnh v\u1EADt t\u01B0 c\u1EA7n c\u1EA5p, quy\u1EBFt to\xE1n v\xE0 gi\xE1 th\xE0nh.",
          prepare: ["\u0110\u1ECBnh m\u1EE9c th\u1EF1c t\u1EBF: s\u1ED1 l\u01B0\u1EE1i / b\u1ED9, chi\u1EC1u d\xE0i d\xE2y c\u1EAFt, hao h\u1EE5t, bao b\xEC / h\u1ED9p."],
          how: ['M\u1EDF 03 \u2192 \u0110\u1ECBnh m\u1EE9c s\u1EA3n ph\u1EA9m (BOM) \u2192 ch\u1ECDn SKU \u2192 "T\u1EA1o phi\xEAn b\u1EA3n BOM m\u1EDBi".', 'Ng\u01B0\u1EDDi kh\xE1c b\u1EA5m "Duy\u1EC7t BOM".', "Khai b\xE1o quy c\xE1ch \u0111\xF3ng g\xF3i (h\u1ED9p 10 / 20 b\u1ED9) \u1EDF 03 \u2192 Quy c\xE1ch \u0111\xF3ng g\xF3i."],
          example: "THEO-RS-06: 2 l\u01B0\u1EE1i / b\u1ED9, 0,22 m d\xE2y / b\u1ED9, 1 h\u1ED9p + 1 tem / h\u1ED9p 10 b\u1ED9.",
          result: "M\u1ECDi th\xE0nh ph\u1EA9m s\u1EA3n xu\u1EA5t \u0111\u1EC1u c\xF3 BOM \u0111\xE3 duy\u1EC7t."
        },
        {
          no: 10,
          key: "cong_doan",
          title: "Thi\u1EBFt l\u1EADp c\xF4ng \u0111o\u1EA1n v\xE0 quy tr\xECnh s\u1EA3n xu\u1EA5t",
          owner: "K\u1EF9 thu\u1EADt / Qu\u1EA3n l\xFD x\u01B0\u1EDFng",
          route: "danh-muc",
          guide: "HD-12-01",
          purpose: "C\xF4ng \u0111o\u1EA1n c\u1EE7a t\u1EEBng quy tr\xECnh (th\u1EBBo, tr\u1EE5c, phao), \u0111\u1ECBnh m\u1EE9c ca, m\xE1y m\xF3c.",
          prepare: ["S\u01A1 \u0111\u1ED3 c\xF4ng \u0111o\u1EA1n, n\u0103ng l\u1EF1c ca c\u1EE7a t\u1EEBng nh\xF3m."],
          how: ["M\u1EDF 12 \u2192 Danh m\u1EE5c n\u1EC1n \u2192 nh\xF3m s\u1EA3n xu\u1EA5t: xem c\xF4ng \u0111o\u1EA1n, m\xE1y, s\u1EEDa \u0111\u1ECBnh m\u1EE9c ca."],
          example: "Th\u1EBBo: chu\u1EA9n b\u1ECB \u2192 c\u1EAFt d\xE2y \u2192 bu\u1ED9c l\u01B0\u1EE1i \u2192 th\u1EAFt \u0111\u1EA7u \u2192 ki\u1EC3m tra \u2192 ho\xE0n thi\u1EC7n & QC cu\u1ED1i.",
          result: "M\u1ED7i nh\xF3m s\u1EA3n ph\u1EA9m \u0111ang s\u1EA3n xu\u1EA5t c\xF3 quy tr\xECnh c\xF4ng \u0111o\u1EA1n v\xE0 c\xF3 nh\xF3m s\u1EA3n xu\u1EA5t ph\u1EE5 tr\xE1ch."
        },
        {
          no: 11,
          key: "qc",
          title: "Thi\u1EBFt l\u1EADp ti\xEAu chu\u1EA9n ch\u1EA5t l\u01B0\u1EE3ng",
          owner: "K\u1EF9 thu\u1EADt / QC l\u1EADp, Gi\xE1m \u0111\u1ED1c duy\u1EC7t",
          route: "dm-quy-chuan",
          guide: "HD-03-06",
          purpose: "Ti\xEAu ch\xED, dung sai, c\xE1ch ki\u1EC3m \u0111\u1EC3 QC nghi\u1EC7m thu th\u1ED1ng nh\u1EA5t.",
          prepare: ["Ti\xEAu chu\u1EA9n k\u1EF9 thu\u1EADt c\u1EE7a t\u1EEBng s\u1EA3n ph\u1EA9m."],
          how: ['M\u1EDF 03 \u2192 Quy chu\u1EA9n s\u1EA3n ph\u1EA9m \u2192 nh\u1EADp ti\xEAu ch\xED \u2192 "L\u1EADp phi\xEAn b\u1EA3n quy chu\u1EA9n".', 'Gi\xE1m \u0111\u1ED1c "Duy\u1EC7t phi\xEAn b\u1EA3n n\xE0y".'],
          example: "Chi\u1EC1u d\xE0i th\u1EBBo 10 cm \xB1 0,3 cm; l\u1EF1c k\xE9o n\xFAt \u2265 3 kg.",
          result: "M\u1ECDi th\xE0nh ph\u1EA9m s\u1EA3n xu\u1EA5t \u0111\u1EC1u c\xF3 quy chu\u1EA9n \u0111\xE3 duy\u1EC7t."
        },
        {
          no: 12,
          key: "tien_cong",
          title: "Thi\u1EBFt l\u1EADp \u0111\u01A1n gi\xE1 ti\u1EC1n c\xF4ng",
          owner: "Qu\u1EA3n l\xFD x\u01B0\u1EDFng \u0111\u1EC1 xu\u1EA5t, Gi\xE1m \u0111\u1ED1c duy\u1EC7t",
          route: "san-luong",
          guide: "HD-08-01",
          purpose: "T\xEDnh ti\u1EC1n c\xF4ng theo s\u1EA3n l\u01B0\u1EE3ng \u0111\u1EA1t QC.",
          prepare: ["B\u1EA3ng \u0111\u01A1n gi\xE1 \u0111\xE3 th\u1ED1ng nh\u1EA5t (th\u1EBBo: 900\u0111/b\u1ED9; h\u1ED9p 10 = 9.000\u0111, h\u1ED9p 20 = 18.000\u0111)."],
          how: ['M\u1EDF 08. S\u1EA3n l\u01B0\u1EE3ng & Ti\u1EC1n c\xF4ng \u2192 nh\u1EADp nh\xF3m, c\xF4ng \u0111o\u1EA1n, \u0111\u01A1n gi\xE1, hi\u1EC7u l\u1EF1c \u2192 "\u0110\u1EC1 xu\u1EA5t \u0111\u01A1n gi\xE1".', 'Ng\u01B0\u1EDDi kh\xE1c b\u1EA5m "Duy\u1EC7t".'],
          example: "Th\u1EBBo \xB7 Ho\xE0n thi\u1EC7n & QC cu\u1ED1i \xB7 900 \u0111/b\u1ED9 \xB7 hi\u1EC7u l\u1EF1c 01/01/2026.",
          result: "M\u1ED7i nh\xF3m s\u1EA3n ph\u1EA9m \u0111ang s\u1EA3n xu\u1EA5t c\xF3 \u0111\u01A1n gi\xE1 \u0111\xE3 duy\u1EC7t \u1EDF c\xF4ng \u0111o\u1EA1n cu\u1ED1i."
        },
        {
          no: 13,
          key: "khach_hang",
          title: "Thi\u1EBFt l\u1EADp kh\xE1ch h\xE0ng v\xE0 th\u01B0\u01A1ng hi\u1EC7u",
          owner: "Kinh doanh / Qu\u1EA3n tr\u1ECB",
          route: "dt-kh",
          guide: "HD-09-02",
          purpose: "\u0110\u1EC3 giao h\xE0ng, ghi c\xF4ng n\u1EE3 ph\u1EA3i thu, s\u1EA3n xu\u1EA5t OEM \u0111\xFAng ch\u1EE7 h\xE0ng.",
          prepare: ["Danh s\xE1ch kh\xE1ch h\xE0ng, kh\xE1ch OEM, th\u01B0\u01A1ng hi\u1EC7u."],
          how: ['M\u1EDF 09 \u2192 Kh\xE1ch h\xE0ng \u2192 \u0111i\u1EC1n "M\xE3 kh\xE1ch h\xE0ng", "T\xEAn kh\xE1ch h\xE0ng", m\xE3 s\u1ED1 thu\u1EBF \u2192 "Th\xEAm kh\xE1ch h\xE0ng".', 'Th\u01B0\u01A1ng hi\u1EC7u: 09 \u2192 Danh m\u1EE5c th\u01B0\u01A1ng hi\u1EC7u \u2192 "+ Th\xEAm th\u01B0\u01A1ng hi\u1EC7u m\u1EDBi"; ng\u01B0\u1EDDi kh\xE1c duy\u1EC7t; th\u01B0\u01A1ng hi\u1EC7u c\u1EE7a kh\xE1ch OEM c\u1EA5p quy\u1EC1n s\u1EED d\u1EE5ng.'],
          example: "KH-DL01 \xB7 \u0110\u1EA1i l\xFD C\xE2u c\xE1 H\u1ED3ng H\xE0; th\u01B0\u01A1ng hi\u1EC7u RS Raison.",
          result: "C\xF3 \xEDt nh\u1EA5t 1 kh\xE1ch h\xE0ng v\xE0 1 th\u01B0\u01A1ng hi\u1EC7u."
        },
        {
          no: 14,
          key: "chay_thu",
          title: "Ki\u1EC3m tra v\xE0 v\u1EADn h\xE0nh th\u1EED",
          owner: "Gi\xE1m \u0111\u1ED1c + Qu\u1EA3n l\xFD x\u01B0\u1EDFng + Kho + QC + K\u1EBF to\xE1n",
          route: "lenh-sx",
          guide: "HD-02-02",
          purpose: "Ch\u1EA1y th\u1EED tr\u1ECDn m\u1ED9t l\u1EC7nh nh\u1ECF: k\u1EBF ho\u1EA1ch \u2192 l\u1EC7nh \u2192 c\u1EA5p v\u1EADt t\u01B0 \u2192 s\u1EA3n xu\u1EA5t \u2192 QC \u2192 \u0111\xF3ng h\u1ED9p \u2192 nh\u1EADp kho \u2192 ti\u1EC1n c\xF4ng \u2192 gi\xE1 th\xE0nh.",
          prepare: ["C\xE1c b\u01B0\u1EDBc 1\u201313 \u0111\xE3 xong."],
          how: ['L\xE0m theo khu v\u1EF1c "Quy tr\xECnh s\u1EA3n xu\u1EA5t" trong H\u01B0\u1EDBng d\u1EABn s\u1EED d\u1EE5ng v\u1EDBi m\u1ED9t l\u1EC7nh th\u1EED nghi\u1EC7m s\u1ED1 l\u01B0\u1EE3ng nh\u1ECF.', "Ki\u1EC3m tra s\u1ED1 li\u1EC7u \u1EDF 11 \u2192 \u0110\u1ED1i chi\u1EBFu l\u1EC7nh s\u1EA3n xu\u1EA5t."],
          example: 'L\u1EC7nh th\u1EED 100 b\u1ED9 th\u1EBBo RS #6, m\u1EE5c \u0111\xEDch "th\u1EED nghi\u1EC7m".',
          result: "C\xF3 \xEDt nh\u1EA5t 1 l\u1EC7nh \u0111\xE3 \u0111\u01B0\u1EE3c kho x\xE1c nh\u1EADn nh\u1EADp th\xE0nh ph\u1EA9m."
        }
      ];
      function evaluate(db) {
        const n = (sql, ...p) => db.prepare(sql).get(...p).c;
        const res = {};
        const set = (key, done, detail, missing = [], partial = false) => {
          res[key] = { status: done ? "xong" : partial ? "dang_lam" : "chua", detail, missing };
        };
        {
          const dep = n("SELECT COUNT(*) c FROM departments WHERE active = 1"), ws = n("SELECT COUNT(*) c FROM workshops WHERE active = 1"), tm = n("SELECT COUNT(*) c FROM teams WHERE active = 1 AND parent_id IS NULL AND product_group IS NOT NULL");
          const miss = [!dep && "Ch\u01B0a c\xF3 b\u1ED9 ph\u1EADn", !ws && "Ch\u01B0a c\xF3 \u0111\u1ECBa \u0111i\u1EC3m s\u1EA3n xu\u1EA5t", !tm && "Ch\u01B0a c\xF3 nh\xF3m s\u1EA3n xu\u1EA5t g\u1EAFn quy tr\xECnh"].filter(Boolean);
          set("co_cau", !miss.length, `${dep} b\u1ED9 ph\u1EADn \xB7 ${ws} \u0111\u1ECBa \u0111i\u1EC3m \xB7 ${tm} nh\xF3m s\u1EA3n xu\u1EA5t`, miss, dep + ws + tm > 0);
        }
        {
          const need = { giam_doc: "Gi\xE1m \u0111\u1ED1c", quan_ly_xuong: "Qu\u1EA3n l\xFD x\u01B0\u1EDFng", kho: "Th\u1EE7 kho", qc: "QC", ke_toan: "K\u1EBF to\xE1n", nhan_vien: "Nh\xE2n vi\xEAn s\u1EA3n xu\u1EA5t" };
          const have = new Set(db.prepare(`SELECT DISTINCT r.role FROM user_roles r JOIN users u ON u.id = r.user_id WHERE u.active = 1`).all().map((r) => r.role));
          const miss = Object.entries(need).filter(([k]) => !have.has(k)).map(([, l]) => "Ch\u01B0a c\xF3 t\xE0i kho\u1EA3n " + l);
          set("nhan_su", !miss.length, `${n("SELECT COUNT(*) c FROM users WHERE active = 1")} t\xE0i kho\u1EA3n \xB7 ${have.size} vai tr\xF2`, miss, have.size > 0);
        }
        {
          const vt = n(`SELECT COUNT(*) c FROM warehouses WHERE active = 1 AND function = 'vat_tu'`), tp = n(`SELECT COUNT(*) c FROM warehouses WHERE active = 1 AND function = 'thanh_pham'`);
          const noKeeper = db.prepare(`SELECT code FROM warehouses WHERE active = 1 AND keeper_id IS NULL`).all().map((w) => w.code);
          const miss = [!vt && "Ch\u01B0a c\xF3 kho v\u1EADt t\u01B0", !tp && "Ch\u01B0a c\xF3 kho th\xE0nh ph\u1EA9m", ...noKeeper.map((c) => `Kho ${c} ch\u01B0a c\xF3 th\u1EE7 kho`)].filter(Boolean);
          set("kho", !miss.length, `${n("SELECT COUNT(*) c FROM warehouses WHERE active = 1")} kho`, miss, vt + tp > 0);
        }
        {
          const c = n(`SELECT COUNT(*) c FROM customers WHERE active = 1 AND kind = 'ncc'`);
          set("ncc", c > 0, `${c} nh\xE0 cung c\u1EA5p`, c ? [] : ["Ch\u01B0a c\xF3 nh\xE0 cung c\u1EA5p"]);
        }
        {
          const main = n(`SELECT COUNT(*) c FROM materials WHERE active = 1 AND category = 'chinh'`), pack = n(`SELECT COUNT(*) c FROM materials WHERE active = 1 AND category = 'bao_bi'`);
          const miss = [!main && "Ch\u01B0a c\xF3 nguy\xEAn v\u1EADt li\u1EC7u ch\xEDnh", !pack && "Ch\u01B0a c\xF3 bao b\xEC"].filter(Boolean);
          set("nvl", !miss.length, `${main} NVL ch\xEDnh \xB7 ${pack} bao b\xEC \xB7 ${n(`SELECT COUNT(*) c FROM materials WHERE active = 1 AND category = 'phu'`)} v\u1EADt t\u01B0 ph\u1EE5`, miss, main + pack > 0);
        }
        {
          const used = db.prepare(`SELECT DISTINCT m.id, m.code FROM bom_items bi JOIN boms b ON b.id = bi.bom_id JOIN materials m ON m.id = bi.material_id WHERE b.status = 'da_duyet' AND m.active = 1`).all();
          const pool = used.length ? used : db.prepare(`SELECT id, code FROM materials WHERE active = 1 AND category != 'ban_thanh_pham'`).all();
          const noStock = pool.filter((m) => !db.prepare(`SELECT 1 FROM stock_moves WHERE material_id = ? AND move_type = 'nhap' AND status IN ('da_ky_nhan','nhan_thieu')`).get(m.id)).map((m) => m.code);
          const opening = n(`SELECT COUNT(*) c FROM stock_moves WHERE source = 'ton_dau_ky'`);
          set("ton_dau", pool.length > 0 && !noStock.length, `${opening} phi\u1EBFu t\u1ED3n \u0111\u1EA7u k\u1EF3 \xB7 ${pool.length - noStock.length}/${pool.length} v\u1EADt t\u01B0 \u0111\xE3 c\xF3 t\u1ED3n ghi nh\u1EADn`, noStock.slice(0, 8).map((c) => `${c} ch\u01B0a c\xF3 phi\u1EBFu nh\u1EADp`), pool.length - noStock.length > 0);
        }
        {
          const c = n(`SELECT COUNT(*) c FROM materials WHERE active = 1 AND category = 'ban_thanh_pham'`);
          res.btp = { status: c ? "xong" : "khong_bat_buoc", detail: `${c} b\xE1n th\xE0nh ph\u1EA9m`, missing: [] };
        }
        {
          const c = n(`SELECT COUNT(*) c FROM skus WHERE active = 1 AND kind = 'thanh_pham'`);
          set("tp", c > 0, `${c} th\xE0nh ph\u1EA9m s\u1EA3n xu\u1EA5t \xB7 ${n(`SELECT COUNT(*) c FROM skus WHERE active = 1 AND kind = 'hang_hoa'`)} h\xE0ng kinh doanh`, c ? [] : ["Ch\u01B0a c\xF3 th\xE0nh ph\u1EA9m"]);
        }
        const skus = db.prepare(`SELECT id, code, product_group FROM skus WHERE active = 1 AND kind = 'thanh_pham'`).all();
        {
          const no = skus.filter((k) => !db.prepare(`SELECT 1 FROM boms WHERE sku_id = ? AND status = 'da_duyet'`).get(k.id)).map((k) => k.code);
          set("bom", skus.length > 0 && !no.length, `${skus.length - no.length}/${skus.length} th\xE0nh ph\u1EA9m c\xF3 BOM \u0111\xE3 duy\u1EC7t`, no.map((c) => `${c} ch\u01B0a c\xF3 BOM \u0111\xE3 duy\u1EC7t`), skus.length - no.length > 0);
        }
        const groups = [...new Set(skus.map((k) => k.product_group))];
        {
          const miss = [];
          for (const g of groups) {
            if (!n("SELECT COUNT(*) c FROM stages WHERE product_group = ?", g)) miss.push(`Quy tr\xECnh "${g}" ch\u01B0a c\xF3 c\xF4ng \u0111o\u1EA1n`);
            if (!n("SELECT COUNT(*) c FROM teams WHERE active = 1 AND product_group = ?", g)) miss.push(`Quy tr\xECnh "${g}" ch\u01B0a c\xF3 nh\xF3m s\u1EA3n xu\u1EA5t`);
          }
          set("cong_doan", groups.length > 0 && !miss.length, `${groups.length} quy tr\xECnh \xB7 ${n("SELECT COUNT(*) c FROM stages")} c\xF4ng \u0111o\u1EA1n`, miss, groups.length > 0);
        }
        {
          const no = skus.filter((k) => !db.prepare(`SELECT 1 FROM product_standards WHERE sku_id = ? AND status = 'da_duyet'`).get(k.id)).map((k) => k.code);
          set("qc", skus.length > 0 && !no.length, `${skus.length - no.length}/${skus.length} th\xE0nh ph\u1EA9m c\xF3 quy chu\u1EA9n \u0111\xE3 duy\u1EC7t`, no.map((c) => `${c} ch\u01B0a c\xF3 quy chu\u1EA9n`), skus.length - no.length > 0);
        }
        {
          const no = groups.filter((g) => !db.prepare(`SELECT 1 FROM labor_rates r LEFT JOIN stages s ON s.id = r.stage_id WHERE r.status = 'da_duyet' AND (r.product_group = ? OR r.sku_id IN (SELECT id FROM skus WHERE product_group = ?)) AND (s.is_final = 1 OR r.activity = 'dong_hop')`).get(g, g));
          set("tien_cong", groups.length > 0 && !no.length, `${groups.length - no.length}/${groups.length} quy tr\xECnh c\xF3 \u0111\u01A1n gi\xE1 \u0111\xE3 duy\u1EC7t`, no.map((g) => `Quy tr\xECnh "${g}" ch\u01B0a c\xF3 \u0111\u01A1n gi\xE1 c\xF4ng \u0111o\u1EA1n cu\u1ED1i`), groups.length - no.length > 0);
        }
        {
          const kh = n(`SELECT COUNT(*) c FROM customers WHERE active = 1 AND kind = 'khach_hang'`), br = n(`SELECT COUNT(*) c FROM brands WHERE active = 1 AND approval_status = 'da_duyet'`), brp = n(`SELECT COUNT(*) c FROM brands WHERE active = 1 AND approval_status = 'cho_duyet'`);
          const miss = [!kh && "Ch\u01B0a c\xF3 kh\xE1ch h\xE0ng", !br && "Ch\u01B0a c\xF3 th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t", brp && `${brp} th\u01B0\u01A1ng hi\u1EC7u ch\u1EDD duy\u1EC7t`].filter(Boolean);
          set("khach_hang", kh > 0 && br > 0 && !brp, `${kh} kh\xE1ch h\xE0ng \xB7 ${br} th\u01B0\u01A1ng hi\u1EC7u \u0111\xE3 duy\u1EC7t${brp ? " \xB7 " + brp + " ch\u1EDD duy\u1EC7t" : ""}`, miss, kh + br + brp > 0);
        }
        {
          const c = n(`SELECT COUNT(DISTINCT order_id) c FROM fg_receipts WHERE status IN ('da_nhap','nhap_thieu','nhap_mot_phan')`);
          set("chay_thu", c > 0, `${c} l\u1EC7nh \u0111\xE3 nh\u1EADp kho th\xE0nh ph\u1EA9m`, c ? [] : ["Ch\u01B0a c\xF3 l\u1EC7nh n\xE0o \u0111i h\u1EBFt quy tr\xECnh \u0111\u1EBFn nh\u1EADp kho"]);
        }
        return res;
      }
      function setupStatus(db) {
        const ev = evaluate(db);
        const steps = STEPS.map((s) => ({ ...s, ...ev[s.key] }));
        const required = steps.filter((s) => !s.optional);
        const done = steps.filter((s) => s.status === "xong" || s.status === "khong_bat_buoc").length;
        const current = steps.find((s) => !["xong", "khong_bat_buoc"].includes(s.status));
        return { steps, done, total: steps.length, required_done: required.filter((s) => s.status === "xong").length, required_total: required.length, current_no: current ? current.no : null, percent: Math.round(done / steps.length * 100) };
      }
      module.exports = { STEPS, setupStatus };
    }
  });

  // src/routes/guides.js
  var require_guides = __commonJS({
    "src/routes/guides.js"(exports, module) {
      "use strict";
      var { can } = require_permissions();
      var { audit } = require_audit();
      var { Denied } = require_approval();
      var K = require_guides_content();
      var nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
      var SYSTEM_NAME = "L\u1EADp tr\xECnh (c\u1EADp nh\u1EADt theo phi\xEAn b\u1EA3n ph\u1EA7n m\u1EC1m)";
      var CONTENT_KEYS = ["purpose", "steps", "before", "after", "checklist", "conditions", "related", "ui_terms", "incomplete", "fields", "example", "errors", "next"];
      var pickContent = (g) => Object.fromEntries(CONTENT_KEYS.map((k) => [k, g[k] == null ? ["incomplete", "purpose", "example", "next"].includes(k) ? null : [] : g[k]]));
      function syncGuides(db) {
        const at = nowIso();
        for (const g of [...K.GUIDES, ...K.PROCESS_GUIDES]) {
          const kind = g.kind || "man_hinh", area = g.area || null;
          let row = db.prepare("SELECT * FROM guides WHERE code = ?").get(g.code);
          if (!row) {
            db.prepare("INSERT INTO guides (code, route, module, title, created_at, kind, area) VALUES (?, ?, ?, ?, ?, ?, ?)").run(g.code, g.route, g.module, g.title, at, kind, area);
            row = db.prepare("SELECT * FROM guides WHERE code = ?").get(g.code);
          } else if (row.route !== g.route || row.title !== g.title || row.module !== g.module || row.kind !== kind || row.area !== area) db.prepare("UPDATE guides SET route = ?, title = ?, module = ?, kind = ?, area = ? WHERE id = ?").run(g.route, g.title, g.module, kind, area, row.id);
          const maxV = db.prepare("SELECT MAX(version) v FROM guide_versions WHERE guide_id = ? AND source = ?").get(row.id, "phan_mem").v || 0;
          if (maxV >= g.gv) continue;
          db.prepare(`UPDATE guide_versions SET status = 'luu_tru' WHERE guide_id = ? AND status = 'hieu_luc'`).run(row.id);
          const v = (db.prepare("SELECT MAX(version) v FROM guide_versions WHERE guide_id = ?").get(row.id).v || 0) + 1;
          const id = db.prepare(`INSERT INTO guide_versions (guide_id, version, function_version, content_json, change_note, roles_json, video_status, status, source, updated_by_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'hieu_luc', 'phan_mem', ?, ?)`).run(row.id, Math.max(v, g.gv), g.fv, JSON.stringify(pickContent(g)), g.change, JSON.stringify(g.roles), g.video_status || "chua_co", SYSTEM_NAME, at).lastInsertRowid;
          db.prepare("UPDATE guides SET current_version_id = ? WHERE id = ?").run(id, row.id);
        }
        for (const n of K.CHANGE_NOTICES) {
          if (db.prepare("SELECT 1 FROM change_notices WHERE code = ?").get(n.code)) continue;
          db.prepare(`INSERT INTO change_notices (code, title, category, important, guide_code, route, effective_date, roles_json, before_text, after_text, how_text, quiz_json, created_by_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(n.code, n.title, n.category, n.important ? 1 : 0, n.guide || null, n.route || null, n.effective, JSON.stringify(n.roles), n.before, n.after, n.how, n.quiz && n.quiz.length ? JSON.stringify(n.quiz) : null, SYSTEM_NAME, at);
        }
      }
      module.exports = function guideRoutes(app, db, { need, idempotent }) {
        syncGuides(db);
        const canManage = (ctx) => can(ctx, "manage_catalog") || can(ctx, "approve");
        const userRoles = (uid) => db.prepare(`SELECT DISTINCT role FROM user_roles WHERE user_id = ? AND (valid_from IS NULL OR valid_from <= date('now')) AND (valid_to IS NULL OR valid_to >= date('now'))`).all(uid).map((r) => r.role);
        const view = (g, v) => {
          const c = JSON.parse(v.content_json);
          const rel = (c.related || []).map((r) => {
            const x = db.prepare("SELECT code, title FROM guides WHERE route = ?").get(r);
            return { route: r, code: x && x.code, title: x ? x.title : r };
          });
          const att = db.prepare(`SELECT id, kind, title, url, data_url, size, status, created_by_name, created_at FROM guide_attachments WHERE guide_id = ? AND status != 'an' ORDER BY id`).all(g.id);
          return {
            code: g.code,
            route: g.route,
            module: g.module,
            module_name: K.MODULE_NAME[g.module],
            title: g.title,
            kind: g.kind,
            area: g.area,
            area_name: (K.AREAS.find((a) => a[0] === g.area) || [])[1] || null,
            restricted: !!g.restricted,
            attachments: att,
            version_id: v.id,
            version: v.version,
            function_version: v.function_version,
            updated_at: v.created_at,
            change_note: v.change_note,
            updated_by_name: v.updated_by_name,
            reviewed: !!v.reviewed_by,
            reviewed_by_name: v.reviewed_by ? (db.prepare("SELECT full_name FROM users WHERE id = ?").get(v.reviewed_by) || {}).full_name : null,
            reviewed_at: v.reviewed_at,
            roles: JSON.parse(v.roles_json),
            role_labels: JSON.parse(v.roles_json).map((r) => K.ROLE_LABEL[r] || r),
            status: v.status,
            video_url: v.video_url,
            video_status: v.video_status,
            ...c,
            related_guides: rel
          };
        };
        const current = (g) => g.current_version_id && db.prepare("SELECT * FROM guide_versions WHERE id = ?").get(g.current_version_id);
        const canSee = (ctx, view2) => !view2.restricted || canManage(ctx) || view2.roles.some((r) => userRoles(ctx.user.id).includes(r));
        const linkOk = (ctx, view2) => canManage(ctx) || view2.roles.some((r) => userRoles(ctx.user.id).includes(r));
        app.get("/api/guides", need("view"), (req, res) => {
          const q = String(req.query.q || "").toLowerCase().trim(), role = req.query.role, mod = req.query.module;
          const area = req.query.area, kind = req.query.kind;
          const rows = db.prepare("SELECT * FROM guides ORDER BY code").all().map((g) => {
            const v = current(g);
            return v ? view(g, v) : null;
          }).filter(Boolean).filter((g) => canSee(req.ctx, g)).filter((g) => (!role || g.roles.includes(role)) && (!mod || g.module === mod) && (!area || g.area === area) && (!kind || g.kind === kind) && (!q || [g.title, g.purpose, ...(g.steps || []).map((x) => typeof x === "string" ? x : x.t)].join(" ").toLowerCase().includes(q))).map((g) => ({ ...g, can_open: linkOk(req.ctx, g) }));
          res.json({ modules: K.MODULE_NAME, roles: K.ROLE_LABEL, areas: K.AREAS, rows, can_manage: canManage(req.ctx), my_roles: userRoles(req.ctx.user.id) });
        });
        app.get("/api/guides/route/:route", need("view"), (req, res) => {
          const g = db.prepare(`SELECT * FROM guides WHERE route = ? AND kind = 'man_hinh' ORDER BY id LIMIT 1`).get(req.params.route);
          if (!g || !current(g)) return res.json(null);
          const v = view(g, current(g));
          if (!canSee(req.ctx, v)) return res.json(null);
          res.json({ ...v, can_open: linkOk(req.ctx, v) });
        });
        app.get("/api/guides/:code", need("view"), (req, res) => {
          const g = db.prepare("SELECT * FROM guides WHERE code = ?").get(req.params.code);
          if (!g) return res.status(404).json({ error: "Kh\xF4ng c\xF3 h\u01B0\u1EDBng d\u1EABn n\xE0y." });
          if (current(g) && !canSee(req.ctx, view(g, current(g)))) return res.status(403).json({ error: "H\u01B0\u1EDBng d\u1EABn n\xE0y ch\u1EC9 d\xE0nh cho v\u1ECB tr\xED \u0111\u01B0\u1EE3c ch\u1EC9 \u0111\u1ECBnh." });
          const hist = db.prepare("SELECT * FROM guide_versions WHERE guide_id = ? ORDER BY version DESC").all(g.id).map((v) => ({ ...view(g, v), id: v.id }));
          res.json({ current: current(g) ? view(g, current(g)) : null, history: hist, can_manage: canManage(req.ctx), me: req.ctx.user.id });
        });
        app.post("/api/guides/:code/versions", need("view"), idempotent((req) => {
          if (!canManage(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c c\u1EADp nh\u1EADt h\u01B0\u1EDBng d\u1EABn.");
          const g = db.prepare("SELECT * FROM guides WHERE code = ?").get(req.params.code);
          if (!g) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 h\u01B0\u1EDBng d\u1EABn n\xE0y.");
          const b = req.body || {}, cur = current(g), old = cur ? JSON.parse(cur.content_json) : {};
          const note = String(b.change_note || "").trim();
          if (!note) throw new Denied(400, "CHANGE_NOTE_REQUIRED", "Ghi n\u1ED9i dung thay \u0111\u1ED5i c\u1EE7a phi\xEAn b\u1EA3n n\xE0y.");
          const lines = (x) => Array.isArray(x) ? x.map((s) => String(s).trim()).filter(Boolean) : String(x || "").split("\n").map((s) => s.trim()).filter(Boolean);
          const c = { ...old };
          for (const k of ["steps", "before", "after", "checklist", "conditions"]) if (k in b) c[k] = lines(b[k]);
          if ("purpose" in b) c.purpose = String(b.purpose || "").trim();
          if ("incomplete" in b) c.incomplete = String(b.incomplete || "").trim() || null;
          if ("example" in b) c.example = String(b.example || "").trim() || null;
          if ("next" in b) c.next = String(b.next || "").trim() || null;
          const pairs = (x) => lines(x).map((l) => {
            const i = l.indexOf(":");
            return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, ""];
          });
          if ("fields" in b) c.fields = pairs(b.fields);
          if ("errors" in b) c.errors = pairs(b.errors);
          if ("restricted" in b) db.prepare("UPDATE guides SET restricted = ? WHERE id = ?").run(b.restricted && b.restricted !== "0" ? 1 : 0, g.id);
          if (!c.steps || !c.steps.length) throw new Denied(400, "NO_STEPS", "H\u01B0\u1EDBng d\u1EABn ph\u1EA3i c\xF3 \xEDt nh\u1EA5t m\u1ED9t b\u01B0\u1EDBc th\u1EF1c hi\u1EC7n.");
          const roles = Array.isArray(b.roles) && b.roles.length ? b.roles.filter((r) => K.ROLE_LABEL[r]) : JSON.parse(cur.roles_json);
          const vs = ["chua_co", "hien_hanh", "can_cap_nhat"].includes(b.video_status) ? b.video_status : cur.video_status;
          const url = "video_url" in b ? String(b.video_url || "").trim() || null : cur.video_url;
          if (url && !/^https?:\/\//.test(url)) throw new Denied(400, "BAD_URL", "\u0110\u01B0\u1EDDng d\u1EABn video ph\u1EA3i b\u1EAFt \u0111\u1EA7u b\u1EB1ng http(s)://");
          db.prepare(`UPDATE guide_versions SET status = 'luu_tru' WHERE guide_id = ? AND status = 'hieu_luc'`).run(g.id);
          const v = (db.prepare("SELECT MAX(version) v FROM guide_versions WHERE guide_id = ?").get(g.id).v || 0) + 1;
          const id = db.prepare(`INSERT INTO guide_versions (guide_id, version, function_version, content_json, change_note, roles_json, video_url, video_status, status, source, updated_by, updated_by_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'hieu_luc', 'nguoi_dung', ?, ?, ?)`).run(g.id, v, b.function_version || cur.function_version, JSON.stringify(c), note, JSON.stringify(roles), url, url ? vs : vs === "can_cap_nhat" ? vs : "chua_co", req.ctx.user.id, req.ctx.user.full_name, nowIso()).lastInsertRowid;
          db.prepare("UPDATE guides SET current_version_id = ? WHERE id = ?").run(id, g.id);
          audit(db, { user: req.ctx.user, action: "cap_nhat_huong_dan", objectType: "guide", objectCode: `${g.code} v${v}`, changes: { noi_dung: note }, ip: req.ip });
          return { ok: true, version: v };
        }));
        app.post("/api/guides/:code/versions/:vid/review", need("view"), idempotent((req) => {
          if (!canManage(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c x\xE1c nh\u1EADn ki\u1EC3m tra h\u01B0\u1EDBng d\u1EABn.");
          const v = db.prepare("SELECT v.*, g.code FROM guide_versions v JOIN guides g ON g.id = v.guide_id WHERE v.id = ? AND g.code = ?").get(Number(req.params.vid), req.params.code);
          if (!v) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 phi\xEAn b\u1EA3n n\xE0y.");
          if (v.reviewed_by) throw new Denied(409, "INVALID_STATE", "Phi\xEAn b\u1EA3n \u0111\xE3 \u0111\u01B0\u1EE3c x\xE1c nh\u1EADn.");
          if (v.updated_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_APPROVE", "Ng\u01B0\u1EDDi c\u1EADp nh\u1EADt kh\xF4ng t\u1EF1 x\xE1c nh\u1EADn ki\u1EC3m tra.");
          db.prepare("UPDATE guide_versions SET reviewed_by = ?, reviewed_at = ? WHERE id = ?").run(req.ctx.user.id, nowIso(), v.id);
          audit(db, { user: req.ctx.user, action: "kiem_tra_huong_dan", objectType: "guide", objectCode: `${v.code} v${v.version}`, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/guides/:code/versions/:vid/restore", need("view"), idempotent((req) => {
          if (!canManage(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c kh\xF4i ph\u1EE5c h\u01B0\u1EDBng d\u1EABn.");
          const g = db.prepare("SELECT * FROM guides WHERE code = ?").get(req.params.code);
          const old = g && db.prepare("SELECT * FROM guide_versions WHERE id = ? AND guide_id = ?").get(Number(req.params.vid), g.id);
          if (!old) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 phi\xEAn b\u1EA3n n\xE0y.");
          if (old.id === g.current_version_id) throw new Denied(409, "INVALID_STATE", "\u0110\xE2y \u0111ang l\xE0 phi\xEAn b\u1EA3n hi\u1EC7n h\xE0nh.");
          const reason = String((req.body || {}).reason || "").trim();
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Ghi l\xFD do kh\xF4i ph\u1EE5c (VD: ph\u1EA7n m\u1EC1m quay l\u1EA1i phi\xEAn b\u1EA3n tr\u01B0\u1EDBc).");
          db.prepare(`UPDATE guide_versions SET status = 'luu_tru' WHERE guide_id = ? AND status = 'hieu_luc'`).run(g.id);
          const v = (db.prepare("SELECT MAX(version) v FROM guide_versions WHERE guide_id = ?").get(g.id).v || 0) + 1;
          const id = db.prepare(`INSERT INTO guide_versions (guide_id, version, function_version, content_json, change_note, roles_json, video_url, video_status, status, source, updated_by, updated_by_name, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'hieu_luc', 'nguoi_dung', ?, ?, ?)`).run(g.id, v, old.function_version, old.content_json, `Kh\xF4i ph\u1EE5c n\u1ED9i dung phi\xEAn b\u1EA3n ${old.version}: ${reason}`, old.roles_json, old.video_url, old.video_status, req.ctx.user.id, req.ctx.user.full_name, nowIso()).lastInsertRowid;
          db.prepare("UPDATE guides SET current_version_id = ? WHERE id = ?").run(id, g.id);
          audit(db, { user: req.ctx.user, action: "khoi_phuc_huong_dan", objectType: "guide", objectCode: `${g.code} v${old.version}\u2192v${v}`, reason, ip: req.ip });
          return { ok: true, version: v };
        }));
        app.get("/api/role-guides/:role", need("view"), (req, res) => {
          const mine = userRoles(req.ctx.user.id), mgr = canManage(req.ctx);
          const allowed = mgr ? Object.keys(K.ROLE_LABEL) : mine.filter((r) => K.ROLE_LABEL[r]);
          const role = allowed.includes(req.params.role) ? req.params.role : allowed.includes(req.ctx.role) ? req.ctx.role : allowed[0];
          const rg = K.ROLE_GUIDES[role] || { day: [], shift: [], end: [], screens: [] };
          const guides = db.prepare("SELECT * FROM guides ORDER BY code").all().map((g) => {
            const v = current(g);
            return v ? view(g, v) : null;
          }).filter((g) => g && g.roles.includes(role) && canSee(req.ctx, g)).map((g) => ({ ...g, can_open: linkOk(req.ctx, g) }));
          const scr = guides.filter((g) => g.kind === "man_hinh");
          res.json({
            role,
            role_label: K.ROLE_LABEL[role],
            roles: Object.fromEntries(allowed.map((r) => [r, K.ROLE_LABEL[r]])),
            my_roles: mine,
            day: rg.day,
            shift: rg.shift,
            end: rg.end,
            main: rg.screens.map((r) => scr.find((g) => g.route === r)).filter(Boolean),
            processes: guides.filter((g) => g.kind !== "man_hinh"),
            others: scr.filter((g) => !rg.screens.includes(g.route)),
            generated_at: nowIso()
          });
        });
        app.post("/api/guides", need("view"), idempotent((req) => {
          if (!canManage(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c t\u1EA1o h\u01B0\u1EDBng d\u1EABn.");
          const b = req.body || {}, title = String(b.title || "").trim();
          if (!title) throw new Denied(400, "MISSING_FIELD", "Nh\u1EADp t\xEAn h\u01B0\u1EDBng d\u1EABn.");
          const lines = (x) => String(x || "").split("\n").map((s) => s.trim()).filter(Boolean);
          const steps = lines(b.steps);
          if (!steps.length) throw new Denied(400, "NO_STEPS", "Nh\u1EADp \xEDt nh\u1EA5t m\u1ED9t b\u01B0\u1EDBc (m\u1ED7i d\xF2ng m\u1ED9t b\u01B0\u1EDBc).");
          const area = K.AREAS.some((a) => a[0] === b.area) ? b.area : "san_xuat";
          const roles = (Array.isArray(b.roles) ? b.roles : []).filter((r) => K.ROLE_LABEL[r]);
          if (!roles.length) throw new Denied(400, "NO_ROLES", "Ch\u1ECDn v\u1ECB tr\xED nh\xE2n s\u1EF1 \xE1p d\u1EE5ng.");
          const route = String(b.route || "huong-dan").trim();
          const last = db.prepare(`SELECT code FROM guides WHERE code LIKE 'HD-CT-%' ORDER BY id DESC LIMIT 1`).get();
          const code = "HD-CT-" + String((last ? Number(last.code.slice(6)) : 0) + 1).padStart(4, "0"), at = nowIso();
          const gid = db.prepare(`INSERT INTO guides (code, route, module, title, created_at, kind, area, restricted) VALUES (?, ?, '01', ?, ?, 'cong_ty', ?, ?)`).run(code, route, title, at, area, b.restricted ? 1 : 0).lastInsertRowid;
          const content = { purpose: String(b.purpose || "").trim() || null, steps, before: lines(b.before), after: lines(b.after), checklist: lines(b.checklist), conditions: [], related: [], ui_terms: [], incomplete: null, fields: [], example: String(b.example || "").trim() || null, errors: [], next: null };
          const vid = db.prepare(`INSERT INTO guide_versions (guide_id, version, function_version, content_json, change_note, roles_json, status, source, updated_by, updated_by_name, created_at) VALUES (?, 1, ?, ?, 'T\u1EA1o m\u1EDBi', ?, 'hieu_luc', 'nguoi_dung', ?, ?, ?)`).run(gid, b.function_version || K.MODULE_VERSION["01"], JSON.stringify(content), JSON.stringify(roles), req.ctx.user.id, req.ctx.user.full_name, at).lastInsertRowid;
          db.prepare("UPDATE guides SET current_version_id = ? WHERE id = ?").run(vid, gid);
          audit(db, { user: req.ctx.user, action: "tao_huong_dan", objectType: "guide", objectCode: code, ip: req.ip });
          return { ok: true, code };
        }));
        app.post("/api/guides/:code/attachments", need("view"), idempotent((req) => {
          if (!canManage(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c \u0111\xEDnh k\xE8m t\xE0i li\u1EC7u.");
          const g = db.prepare("SELECT * FROM guides WHERE code = ?").get(req.params.code);
          if (!g) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 h\u01B0\u1EDBng d\u1EABn n\xE0y.");
          const b = req.body || {}, kind = ["hinh_anh", "video", "tai_lieu"].includes(b.kind) ? b.kind : "tai_lieu", title = String(b.title || "").trim();
          if (!title) throw new Denied(400, "MISSING_FIELD", "Nh\u1EADp t\xEAn t\xE0i li\u1EC7u \u0111\xEDnh k\xE8m.");
          const url = String(b.url || "").trim() || null, data = b.data_url ? String(b.data_url) : null;
          if (!url && !data) throw new Denied(400, "MISSING_FILE", "Nh\u1EADp \u0111\u01B0\u1EDDng d\u1EABn ho\u1EB7c ch\u1ECDn t\u1EC7p.");
          if (url && !/^https?:\/\//.test(url)) throw new Denied(400, "BAD_URL", "\u0110\u01B0\u1EDDng d\u1EABn ph\u1EA3i b\u1EAFt \u0111\u1EA7u b\u1EB1ng http(s)://");
          if (data && (!/^data:(image\/(png|jpeg|gif|webp)|application\/pdf|video\/mp4);base64,/.test(data) || data.length > 28e5)) throw new Denied(400, "BAD_FILE", "T\u1EC7p ph\u1EA3i l\xE0 \u1EA3nh (png, jpg, gif, webp), PDF ho\u1EB7c video mp4, t\u1ED1i \u0111a 2 MB. Video l\u1EDBn: d\xF9ng \u0111\u01B0\u1EDDng d\u1EABn.");
          db.prepare("INSERT INTO guide_attachments (guide_id, kind, title, url, data_url, size, created_by, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(g.id, kind, title, url, data, data ? Math.round(data.length * 0.75) : null, req.ctx.user.id, req.ctx.user.full_name, nowIso());
          audit(db, { user: req.ctx.user, action: "dinh_kem_huong_dan", objectType: "guide", objectCode: g.code, changes: { loai: kind, ten: title }, ip: req.ip });
          return { ok: true };
        }));
        app.post("/api/guides/attachments/:id", need("view"), idempotent((req) => {
          if (!canManage(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c s\u1EEDa t\xE0i li\u1EC7u \u0111\xEDnh k\xE8m.");
          const a = db.prepare("SELECT * FROM guide_attachments WHERE id = ?").get(Number(req.params.id));
          if (!a) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 t\xE0i li\u1EC7u.");
          const st = (req.body || {}).status;
          if (!["hien_hanh", "can_cap_nhat", "an"].includes(st)) throw new Denied(400, "BAD_STATUS", "Tr\u1EA1ng th\xE1i kh\xF4ng h\u1EE3p l\u1EC7.");
          db.prepare("UPDATE guide_attachments SET status = ? WHERE id = ?").run(st, a.id);
          return { ok: true };
        }));
        app.get("/api/setup-status", need("view"), (req, res) => res.json(require_setup_guide().setupStatus(db)));
        app.get("/api/order-flow/:id", need("view"), (req, res) => {
          const C = require_production_core();
          const o = db.prepare("SELECT o.*, k.code AS sku_code, k.name AS sku_name, k.unit FROM production_orders o JOIN skus k ON k.id = o.sku_id WHERE o.id = ?").get(Number(req.params.id));
          if (!o) return res.status(404).json({ error: "Kh\xF4ng c\xF3 l\u1EC7nh." });
          if (req.ctx.workshopId && o.workshop_id !== req.ctx.workshopId) return res.status(403).json({ error: "L\u1EC7nh ngo\xE0i ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p." });
          const m = C.orderMetrics(db, o), q = (sql, ...p) => db.prepare(sql).all(...p);
          const plan = o.plan_line_id ? db.prepare("SELECT p.code, p.status FROM plan_lines l JOIN production_plans p ON p.id = l.plan_id WHERE l.id = ?").get(o.plan_line_id) : null;
          const reqs = q("SELECT code, status FROM material_requests WHERE order_id = ?", o.id);
          const issues = q(`SELECT code, status FROM stock_moves WHERE order_id = ? AND move_type = 'xuat'`, o.id);
          const tasks = q("SELECT code, status FROM tasks WHERE order_id = ?", o.id);
          const reps = q("SELECT code, status FROM production_reports WHERE order_id = ?", o.id);
          const accepted = reps.filter((r) => r.status === "da_nghiem_thu");
          const settle = db.prepare("SELECT status FROM order_settlements WHERE order_id = ? ORDER BY id DESC LIMIT 1").get(o.id);
          const packs = q("SELECT code, status FROM packings WHERE order_id = ?", o.id);
          const fg = q("SELECT code, status FROM fg_receipts WHERE order_id = ?", o.id);
          const labor = q("SELECT status FROM labor_entries WHERE order_id = ?", o.id);
          const after = (st) => !["nhap", "cho_duyet", "huy"].includes(o.status) && (st == null || true);
          const S = (no, title, route, status, docs, note) => ({ no, title, route, status, docs: (docs || []).map((d) => d.code).filter(Boolean).slice(0, 6), note: note || null });
          const steps = [
            S(1, "L\u1EADp k\u1EBF ho\u1EA1ch", "ke-hoach", plan ? "xong" : "khong_ap_dung", plan ? [plan] : [], plan ? null : "L\u1EC7nh l\u1EADp tr\u1EF1c ti\u1EBFp, kh\xF4ng qua k\u1EBF ho\u1EA1ch"),
            S(2, "Ph\xEA duy\u1EC7t", "phe-duyet", o.approved_by ? "xong" : o.status === "cho_duyet" ? "dang_lam" : "chua"),
            S(3, "L\u1EADp l\u1EC7nh s\u1EA3n xu\u1EA5t", "lenh-sx", "xong", [o]),
            S(4, "Y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0", "cap-vat-tu", reqs.length ? "xong" : after() ? "chua" : "chua", reqs),
            S(5, "B\xE0n giao v\u1EADt t\u01B0 (k\xFD nh\u1EADn)", "kho", issues.some((i) => ["da_ky_nhan", "nhan_thieu"].includes(i.status)) ? issues.some((i) => i.status === "cho_ky_nhan") ? "dang_lam" : "xong" : issues.length ? "dang_lam" : "chua", issues),
            S(6, "Ph\xE2n c\xF4ng nh\xE2n vi\xEAn", "phan-cong", tasks.length || reps.length ? "xong" : "chua", tasks, !tasks.length && reps.length ? "Nh\xE2n vi\xEAn b\xE1o c\xE1o tr\u1EF1c ti\u1EBFp theo l\u1EC7nh" : null),
            S(7, "S\u1EA3n xu\u1EA5t", "phan-cong", m.qc_pass + (m.wip || 0) > 0 || reps.length ? "dang_lam" : "chua", [], `${C.STATUS[o.status]}`),
            S(8, "B\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng", "bao-cao-sl", reps.length ? "xong" : "chua", reps),
            S(9, "QC nghi\u1EC7m thu", "bao-cao-sl", accepted.length ? reps.some((r) => r.status === "cho_nghiem_thu") ? "dang_lam" : "xong" : reps.length ? "dang_lam" : "chua", accepted, `\u0110\u1EA1t QC ${m.qc_pass} ${o.unit}`),
            S(10, "Quy\u1EBFt to\xE1n v\u1EADt t\u01B0", "lenh-sx", settle && settle.status === "da_duyet" ? "xong" : settle ? "dang_lam" : "chua"),
            S(11, "Qu\u1EA3n l\xFD b\xE1n th\xE0nh ph\u1EA9m / \u0111\xF3ng h\u1ED9p", "ban-thanh-pham", o.pack_spec_id ? packs.length ? m.waiting_pack > 0 ? "dang_lam" : "xong" : m.qc_pass ? "dang_lam" : "chua" : "khong_ap_dung", packs, o.pack_spec_id ? `Ch\u1EDD \u0111\xF3ng h\u1ED9p ${m.waiting_pack || 0}` : "S\u1EA3n ph\u1EA9m kh\xF4ng \u0111\xF3ng h\u1ED9p"),
            S(12, "Y\xEAu c\u1EA7u nh\u1EADp th\xE0nh ph\u1EA9m", "nhap-tp", fg.length ? "xong" : "chua", fg),
            S(13, "Nh\u1EADp kho (kho x\xE1c nh\u1EADn)", "nhap-tp", m.imported > 0 ? m.pending_import > 0 ? "dang_lam" : "xong" : fg.length ? "dang_lam" : "chua", fg.filter((f) => f.status !== "cho_kho_xac_nhan"), `\u0110\xE3 nh\u1EADp ${m.imported} ${o.unit}`),
            S(14, "Ti\u1EC1n c\xF4ng v\xE0 gi\xE1 th\xE0nh", "san-luong", labor.length ? labor.some((l) => l.status === "cho_duyet") ? "dang_lam" : "xong" : "chua", [], `${labor.filter((l) => l.status === "da_duyet").length}/${labor.length} d\xF2ng ti\u1EC1n c\xF4ng \u0111\xE3 duy\u1EC7t`),
            S(15, "\u0110\u1ED1i chi\u1EBFu v\xE0 \u0111\xF3ng l\u1EC7nh", "kt-lenh", ["da_dong", "hoan_thanh"].includes(o.status) ? "xong" : o.status === "cho_quyet_toan" ? "dang_lam" : "chua")
          ];
          const next = steps.find((s) => ["chua", "dang_lam"].includes(s.status));
          res.json({ order: { id: o.id, code: o.code, sku_name: o.sku_name, status_label: C.STATUS[o.status], plan_qty: o.plan_qty, unit: o.unit }, steps, next_no: next ? next.no : null });
        });
        app.get("/api/prechecks", need("view"), (req, res) => {
          const r = String(req.query.route || ""), out = [], uid = req.ctx.user.id;
          const n = (sql, ...p) => db.prepare(sql).get(...p).c;
          const add = (level, message, reason, action, route) => out.push({ level, message, reason, action, route });
          const skuNoBom = () => db.prepare(`SELECT code FROM skus k WHERE active = 1 AND kind = 'thanh_pham' AND NOT EXISTS (SELECT 1 FROM boms WHERE sku_id = k.id AND status = 'da_duyet')`).all().map((x) => x.code);
          if (["ke-hoach", "lenh-sx", "san-pham"].includes(r)) {
            if (!n(`SELECT COUNT(*) c FROM materials WHERE active = 1 AND category != 'ban_thanh_pham'`)) add("bat_buoc", "Ch\u01B0a c\xF3 nguy\xEAn v\u1EADt li\u1EC7u n\xE0o.", "\u0110\u1ECBnh m\u1EE9c v\xE0 l\u1EC7nh s\u1EA3n xu\u1EA5t c\u1EA7n v\u1EADt t\u01B0 \u0111\xE3 khai b\xE1o.", "T\u1EA1o danh m\u1EE5c nguy\xEAn v\u1EADt li\u1EC7u", "dm-nvl");
            if (!n(`SELECT COUNT(*) c FROM skus WHERE active = 1 AND kind = 'thanh_pham'`)) add("bat_buoc", "Ch\u01B0a c\xF3 th\xE0nh ph\u1EA9m n\xE0o.", "K\u1EBF ho\u1EA1ch, l\u1EC7nh s\u1EA3n xu\u1EA5t l\u1EADp theo m\xE3 th\xE0nh ph\u1EA9m.", "Khai b\xE1o m\xE3 th\xE0nh ph\u1EA9m", "san-pham");
            const nb = skuNoBom();
            if (nb.length && r !== "san-pham") add("canh_bao", `${nb.length} th\xE0nh ph\u1EA9m ch\u01B0a c\xF3 \u0111\u1ECBnh m\u1EE9c \u0111\u01B0\u1EE3c duy\u1EC7t: ${nb.slice(0, 4).join(", ")}.`, "Kh\xF4ng l\u1EADp \u0111\u01B0\u1EE3c l\u1EC7nh cho c\xE1c s\u1EA3n ph\u1EA9m n\xE0y.", "Thi\u1EBFt l\u1EADp BOM", "san-pham");
          }
          if (["lenh-sx", "cap-vat-tu"].includes(r)) {
            const short = db.prepare(`SELECT o.id, o.code FROM production_orders o WHERE o.status = 'cho_vat_tu'`).all().filter((o) => {
              const C = require_production_core();
              const oo = db.prepare("SELECT * FROM production_orders WHERE id = ?").get(o.id);
              return C.materialNeeds(db, oo).some((x) => {
                const have = db.prepare(`SELECT COALESCE(SUM(CASE WHEN move_type = 'nhap' THEN COALESCE(received_qty, quantity) ELSE -COALESCE(received_qty, quantity) END), 0) v FROM stock_moves WHERE material_id = ? AND status IN ('da_ky_nhan','nhan_thieu')`).get(x.material_id).v;
                return x.need > have;
              });
            });
            if (short.length) add("canh_bao", `Thi\u1EBFu v\u1EADt t\u01B0 cho ${short.length} l\u1EC7nh ch\u1EDD v\u1EADt t\u01B0: ${short.slice(0, 3).map((x) => x.code).join(", ")}.`, "T\u1ED3n kho kh\xF4ng \u0111\u1EE7 theo \u0111\u1ECBnh m\u1EE9c.", "L\u1EADp \u0111\u1EC1 ngh\u1ECB mua h\xE0ng", "dt-de-nghi-mua");
          }
          if (r === "bao-cao-sl") {
            const noMat = db.prepare(`SELECT DISTINCT o.code FROM tasks t JOIN production_orders o ON o.id = t.order_id WHERE t.assignee_id = ? AND o.status IN ('cho_vat_tu','dang_san_xuat') AND NOT EXISTS (SELECT 1 FROM stock_moves s WHERE s.order_id = o.id AND s.move_type = 'xuat' AND s.status IN ('da_ky_nhan','nhan_thieu'))`).all(uid).map((x) => x.code);
            if (noMat.length) add("canh_bao", `L\u1EC7nh ${noMat.slice(0, 3).join(", ")} \u0111\u01B0\u1EE3c giao cho b\u1EA1n nh\u01B0ng ch\u01B0a c\u1EA5p v\u1EADt t\u01B0.`, "C\xE1c c\xF4ng \u0111o\u1EA1n c\u1EA7n v\u1EADt t\u01B0 ch\u01B0a n\xEAn l\xE0m khi ch\u01B0a k\xFD nh\u1EADn v\u1EADt t\u01B0.", "Xem y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0", "cap-vat-tu");
            const flagged = n(`SELECT COUNT(*) c FROM report_materials rm JOIN production_reports p ON p.id = rm.report_id WHERE rm.flagged = 1 AND rm.reviewed_by IS NULL AND p.status != 'tra_lai'`);
            if (flagged && (can(req.ctx, "accept") || can(req.ctx, "check"))) add("canh_bao", `${flagged} ch\xEAnh l\u1EC7ch v\u1EADt t\u01B0 \u0111\xE3 gi\u1EA3i tr\xECnh \u0111ang ch\u1EDD qu\u1EA3n l\xFD xem x\xE9t.`, "L\u1EC7ch \u0111\u1ECBnh m\u1EE9c c\u1EA7n x\xE1c minh tr\u01B0\u1EDBc khi quy\u1EBFt to\xE1n; kh\xF4ng t\u1EF1 tr\u1EEB ti\u1EC1n c\xF4ng.", "M\u1EDF c\u1EA3nh b\xE1o", "canh-bao");
          }
          if (r === "nhap-tp") {
            const waiting = n(`SELECT COUNT(*) c FROM production_reports WHERE status = 'cho_nghiem_thu'`);
            if (waiting) add("canh_bao", `${waiting} b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng ch\u01B0a \u0111\u01B0\u1EE3c QC nghi\u1EC7m thu.`, "Ch\u1EC9 h\xE0ng \u0111\u1EA1t QC (v\xE0 \u0111\xE3 \u0111\xF3ng h\u1ED9p v\u1EDBi s\u1EA3n ph\u1EA9m \u0111\xF3ng h\u1ED9p) m\u1EDBi \u0111\u1EC1 ngh\u1ECB nh\u1EADp kho \u0111\u01B0\u1EE3c.", "Nghi\u1EC7m thu b\xE1o c\xE1o", "bao-cao-sl");
          }
          if (["lenh-sx", "kt-lenh"].includes(r)) {
            const unsettled = db.prepare(`SELECT o.code FROM production_orders o WHERE o.status = 'cho_quyet_toan' AND NOT EXISTS (SELECT 1 FROM order_settlements s WHERE s.order_id = o.id AND s.status = 'da_duyet')`).all().map((x) => x.code);
            if (unsettled.length) add("bat_buoc", `L\u1EC7nh ${unsettled.slice(0, 3).join(", ")} ch\u01B0a quy\u1EBFt to\xE1n v\u1EADt t\u01B0.`, "Kh\xF4ng \u0111\xF3ng \u0111\u01B0\u1EE3c l\u1EC7nh khi ch\u01B0a quy\u1EBFt to\xE1n v\u1EADt t\u01B0.", "M\u1EDF l\u1EC7nh \u0111\u1EC3 quy\u1EBFt to\xE1n", "lenh-sx");
          }
          if (["san-luong", "bao-cao-sl"].includes(r)) {
            const groups = db.prepare(`SELECT DISTINCT k.product_group g FROM production_orders o JOIN skus k ON k.id = o.sku_id WHERE o.status IN ('dang_san_xuat','cho_qc','cho_vat_tu')`).all().map((x) => x.g);
            const noRate = groups.filter((g) => !db.prepare(`SELECT 1 FROM labor_rates r JOIN stages s ON s.id = r.stage_id WHERE r.status = 'da_duyet' AND s.is_final = 1 AND (r.product_group = ? OR r.sku_id IN (SELECT id FROM skus WHERE product_group = ?))`).get(g, g));
            const L = { theo: "th\u1EBBo", truc: "tr\u1EE5c", phao: "phao" };
            if (noRate.length) add("canh_bao", `Ch\u01B0a c\xF3 \u0111\u01A1n gi\xE1 ti\u1EC1n c\xF4ng c\xF4ng \u0111o\u1EA1n cu\u1ED1i cho: ${noRate.map((g) => L[g] || g).join(", ")}.`, "B\xE1o c\xE1o \u0111\u01B0\u1EE3c nghi\u1EC7m thu nh\u01B0ng ch\u01B0a ph\xE1t sinh ti\u1EC1n c\xF4ng.", "T\u1EA1o \u0111\u01A1n gi\xE1 ti\u1EC1n c\xF4ng", "san-luong");
          }
          if (r === "kho" && !n(`SELECT COUNT(*) c FROM stock_moves WHERE source = 'ton_dau_ky'`) && can(req.ctx, "stock")) add("canh_bao", "Ch\u01B0a c\xF3 phi\u1EBFu nh\u1EADp t\u1ED3n \u0111\u1EA7u k\u1EF3 n\xE0o.", "B\u1EAFt \u0111\u1EA7u d\xF9ng ph\u1EA7n m\u1EC1m c\u1EA7n nh\u1EADp t\u1ED3n th\u1EF1c t\u1EBF; danh m\u1EE5c kh\xF4ng t\u1EF1 t\u1EA1o t\u1ED3n.", "Xem h\u01B0\u1EDBng d\u1EABn nh\u1EADp t\u1ED3n", "huong-dan");
          res.json(out);
        });
        app.get("/api/my-next", need("view"), (req, res) => {
          const uid = req.ctx.user.id, roles = userRoles(uid), out = [];
          const n = (sql, ...p) => db.prepare(sql).get(...p).c;
          const add = (text, route, count) => {
            if (count == null || count > 0) out.push({ text: count != null ? text.replace("{n}", count) : text, route });
          };
          if (roles.includes("nhan_vien")) {
            add('C\xF3 {n} vi\u1EC7c \u0111\u01B0\u1EE3c giao ch\u01B0a nh\u1EADn \u2014 b\u1EA5m "Nh\u1EADn vi\u1EC7c".', "phan-cong", n(`SELECT COUNT(*) c FROM tasks WHERE assignee_id = ? AND status = 'cho_ky_nhan'`, uid));
            add("C\xF3 {n} phi\u1EBFu v\u1EADt t\u01B0 ch\u1EDD b\u1EA1n k\xFD nh\u1EADn.", "kho", n(`SELECT COUNT(*) c FROM stock_moves WHERE receiver_id = ? AND status = 'cho_ky_nhan'`, uid));
            add("Cu\u1ED1i ca: b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng theo s\u1ED1 b\u1ED9 th\u1EF1c t\u1EBF.", "bao-cao-sl");
          }
          if (roles.some((r) => ["quan_ly_xuong", "qc"].includes(r))) add("C\xF3 {n} b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng ch\u1EDD nghi\u1EC7m thu.", "bao-cao-sl", n(`SELECT COUNT(*) c FROM production_reports WHERE status = 'cho_nghiem_thu' AND reported_by != ?`, uid));
          if (roles.some((r) => ["quan_ly_xuong", "truong_phong"].includes(r))) add(
            'C\xF3 {n} d\xF2ng k\u1EBF ho\u1EA1ch \u0111\xE3 duy\u1EC7t c\xF2n s\u1ED1 l\u01B0\u1EE3ng ch\u01B0a l\xEAn l\u1EC7nh \u2014 b\u1EA5m "+ T\u1EA1o l\u1EC7nh s\u1EA3n xu\u1EA5t".',
            "ke-hoach",
            db.prepare(`SELECT l.id, COALESCE(l.decided_qty, l.need_qty, 0) - COALESCE((SELECT SUM(plan_qty) FROM production_orders WHERE plan_line_id = l.id AND status != 'huy'), 0) rest FROM plan_lines l JOIN production_plans p ON p.id = l.plan_id WHERE p.status = 'da_duyet'`).all().filter((x) => x.rest > 0).length
          );
          if (roles.includes("quan_ly_xuong")) {
            add("C\xF3 {n} l\u1EC7nh ch\u1EDD v\u1EADt t\u01B0 \u2014 l\u1EADp y\xEAu c\u1EA7u c\u1EA5p v\u1EADt t\u01B0.", "cap-vat-tu", n(`SELECT COUNT(*) c FROM production_orders WHERE status = 'cho_vat_tu'`));
            add("C\xF3 {n} d\xF2ng ti\u1EC1n c\xF4ng ch\u1EDD duy\u1EC7t.", "san-luong", n(`SELECT COUNT(*) c FROM labor_entries WHERE status = 'cho_duyet' AND user_id != ?`, uid));
          }
          if (roles.includes("kho")) {
            add("C\xF3 {n} phi\u1EBFu kho ch\u1EDD b\u1EA1n k\xFD nh\u1EADn.", "kho", n(`SELECT COUNT(*) c FROM stock_moves WHERE receiver_id = ? AND status = 'cho_ky_nhan'`, uid));
            add("C\xF3 {n} \u0111\u1EC1 ngh\u1ECB nh\u1EADp th\xE0nh ph\u1EA9m ch\u1EDD kho x\xE1c nh\u1EADn.", "nhap-tp", n(`SELECT COUNT(*) c FROM fg_receipts WHERE status IN ('cho_kho_xac_nhan','nhap_mot_phan')`));
          }
          if (roles.includes("giam_doc")) {
            const st = require_setup_guide().setupStatus(db);
            if (st.current_no) add(`Thi\u1EBFt l\u1EADp doanh nghi\u1EC7p: \u0111\xE3 xong ${st.done}/${st.total} b\u01B0\u1EDBc \u2014 ti\u1EBFp t\u1EE5c b\u01B0\u1EDBc ${st.current_no}.`, "huong-dan");
            add("C\xF3 {n} l\u1EC7nh s\u1EA3n xu\u1EA5t ch\u1EDD duy\u1EC7t.", "phe-duyet", n(`SELECT COUNT(*) c FROM production_orders WHERE status = 'cho_duyet' AND created_by != ?`, uid));
          }
          if (roles.includes("ke_toan")) {
            add("C\xF3 {n} kho\u1EA3n chi ph\xED chung ch\u01B0a ph\xE2n b\u1ED5.", "kt-phan-bo", n(`SELECT COUNT(*) c FROM cost_pools WHERE status = 'chua_phan_bo'`));
            add("\u0110\u1ED1i chi\u1EBFu l\u1EC7nh s\u1EA3n xu\u1EA5t v\xE0 xu\u1EA5t d\u1EEF li\u1EC7u MISA cu\u1ED1i k\u1EF3.", "kt-lenh");
          }
          if (roles.includes("mua_hang")) add("C\xF3 {n} \u0111\u1EC1 ngh\u1ECB mua \u0111\xE3 duy\u1EC7t ch\u1EDD l\u1EADp \u0111\u01A1n mua.", "dt-don-mua", n(`SELECT COUNT(*) c FROM purchase_requests WHERE status = 'da_duyet'`));
          if (roles.includes("kinh_doanh")) add("Ki\u1EC3m tra t\u1ED3n th\xE0nh ph\u1EA9m kh\u1EA3 d\u1EE5ng v\xE0 l\u1EADp phi\u1EBFu giao h\xE0ng.", "dt-giao-hang");
          const unread = myNotices(uid).filter((x) => {
            const a = ackOf(x.id, uid);
            return !a || !a.read_at;
          }).length;
          add("C\xF3 {n} th\xF4ng b\xE1o thay \u0111\u1ED5i ch\u01B0a \u0111\u1ECDc.", "thong-bao-thay-doi", unread);
          res.json({ roles: roles.map((r) => K.ROLE_LABEL[r] || r), items: out });
        });
        const myNotices = (uid) => {
          const roles = userRoles(uid);
          return db.prepare("SELECT * FROM change_notices ORDER BY effective_date DESC, id DESC").all().filter((n) => JSON.parse(n.roles_json).some((r) => roles.includes(r)));
        };
        const ackOf = (nid, uid) => db.prepare("SELECT * FROM notice_acks WHERE notice_id = ? AND user_id = ?").get(nid, uid);
        const noticeView = (n, uid, withAnswers) => {
          const a = ackOf(n.id, uid) || {};
          const quiz = n.quiz_json ? JSON.parse(n.quiz_json) : [];
          return {
            id: n.id,
            code: n.code,
            title: n.title,
            category: n.category,
            important: !!n.important,
            guide_code: n.guide_code,
            route: n.route,
            effective_date: n.effective_date,
            before: n.before_text,
            after: n.after_text,
            how: n.how_text,
            roles: JSON.parse(n.roles_json).map((r) => K.ROLE_LABEL[r] || r),
            created_by_name: n.created_by_name,
            created_at: n.created_at,
            quiz: quiz.map((x) => withAnswers ? x : { q: x.q, options: x.options }),
            has_quiz: quiz.length > 0,
            read_at: a.read_at || null,
            quiz_passed_at: a.quiz_passed_at || null,
            quiz_score: a.quiz_score == null ? null : a.quiz_score,
            quiz_attempts: a.quiz_attempts || 0,
            retrain_required: !!a.retrain_required,
            retrain_note: a.retrain_note || null,
            done: !!a.read_at && (!quiz.length || !!a.quiz_passed_at)
          };
        };
        app.get("/api/notices", need("view"), (req, res) => {
          const list = myNotices(req.ctx.user.id).map((n) => noticeView(n, req.ctx.user.id));
          res.json({ rows: list, pending: list.filter((n) => !n.done).length, can_manage: canManage(req.ctx), all: canManage(req.ctx) ? db.prepare("SELECT id, code, title, effective_date FROM change_notices ORDER BY id DESC").all() : [] });
        });
        const ensureAck = (nid, uid) => {
          if (!ackOf(nid, uid)) db.prepare("INSERT INTO notice_acks (notice_id, user_id) VALUES (?, ?)").run(nid, uid);
          return ackOf(nid, uid);
        };
        const assertMine = (req) => {
          const n = myNotices(req.ctx.user.id).find((x) => x.id === Number(req.params.id));
          if (!n) throw new Denied(404, "NOT_FOUND", "Th\xF4ng b\xE1o kh\xF4ng \xE1p d\u1EE5ng cho b\u1EA1n.");
          return n;
        };
        app.post("/api/notices/:id/ack", need("view"), idempotent((req) => {
          const n = assertMine(req);
          ensureAck(n.id, req.ctx.user.id);
          db.prepare("UPDATE notice_acks SET read_at = ? WHERE notice_id = ? AND user_id = ?").run(nowIso(), n.id, req.ctx.user.id);
          audit(db, { user: req.ctx.user, action: "xac_nhan_doc_huong_dan", objectType: "change_notice", objectCode: n.code, ip: req.ip });
          return { ok: true, need_quiz: !!n.quiz_json };
        }));
        app.post("/api/notices/:id/quiz", need("view"), idempotent((req) => {
          const n = assertMine(req);
          const quiz = n.quiz_json ? JSON.parse(n.quiz_json) : [];
          if (!quiz.length) throw new Denied(400, "NO_QUIZ", "Th\xF4ng b\xE1o n\xE0y kh\xF4ng c\xF3 b\xE0i ki\u1EC3m tra.");
          const ans = Array.isArray((req.body || {}).answers) ? req.body.answers.map(Number) : [];
          const right = quiz.filter((q, i) => ans[i] === q.answer).length, score = Math.round(right / quiz.length * 100);
          const a = ensureAck(n.id, req.ctx.user.id), passed = right === quiz.length;
          db.prepare("UPDATE notice_acks SET quiz_score = ?, quiz_attempts = ?, quiz_passed_at = ?, retrain_required = ? WHERE id = ?").run(score, a.quiz_attempts + 1, passed ? nowIso() : null, passed ? 0 : a.retrain_required, a.id);
          audit(db, { user: req.ctx.user, action: "kiem_tra_hieu_quy_trinh", objectType: "change_notice", objectCode: n.code, changes: { diem: score, dat: passed }, ip: req.ip });
          return { ok: true, score, passed, wrong: quiz.map((q, i) => ans[i] === q.answer ? null : i).filter((i) => i != null) };
        }));
        app.get("/api/notices/:id/progress", need("view"), (req, res) => {
          if (!canManage(req.ctx)) return res.status(403).json({ error: "Ch\u1EC9 qu\u1EA3n l\xFD xem \u0111\u01B0\u1EE3c ti\u1EBFn \u0111\u1ED9 x\xE1c nh\u1EADn." });
          const n = db.prepare("SELECT * FROM change_notices WHERE id = ?").get(Number(req.params.id));
          if (!n) return res.status(404).json({ error: "Kh\xF4ng c\xF3 th\xF4ng b\xE1o." });
          const roles = JSON.parse(n.roles_json);
          const users = db.prepare(`SELECT DISTINCT u.id, u.full_name, u.username FROM users u JOIN user_roles r ON r.user_id = u.id WHERE u.active = 1 AND r.role IN (${roles.map(() => "?").join(",")}) ORDER BY u.full_name`).all(...roles);
          res.json({ notice: noticeView(n, req.ctx.user.id, true), users: users.map((u) => {
            const a = ackOf(n.id, u.id) || {};
            return { ...u, read_at: a.read_at || null, quiz_score: a.quiz_score, quiz_passed_at: a.quiz_passed_at || null, quiz_attempts: a.quiz_attempts || 0, retrain_required: !!a.retrain_required };
          }) });
        });
        app.post("/api/notices/:id/retrain", need("view"), idempotent((req) => {
          if (!canManage(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c y\xEAu c\u1EA7u h\u1ECDc l\u1EA1i.");
          const n = db.prepare("SELECT * FROM change_notices WHERE id = ?").get(Number(req.params.id));
          if (!n) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng c\xF3 th\xF4ng b\xE1o.");
          if (!["ky_thuat", "chat_luong", "vat_tu", "tai_chinh"].includes(n.category)) throw new Denied(409, "NOT_IMPORTANT", "Ch\u1EC9 y\xEAu c\u1EA7u h\u1ECDc l\u1EA1i v\u1EDBi thay \u0111\u1ED5i v\u1EC1 k\u1EF9 thu\u1EADt, ch\u1EA5t l\u01B0\u1EE3ng, v\u1EADt t\u01B0, t\xE0i ch\xEDnh.");
          const b = req.body || {}, ids = (Array.isArray(b.user_ids) ? b.user_ids : []).map(Number).filter(Boolean), note = String(b.note || "").trim();
          if (!ids.length) throw new Denied(400, "NO_USERS", "Ch\u1ECDn nh\xE2n vi\xEAn c\u1EA7n h\u1ECDc l\u1EA1i.");
          for (const uid of ids) {
            ensureAck(n.id, uid);
            db.prepare("UPDATE notice_acks SET retrain_required = 1, retrain_by = ?, retrain_note = ?, retrain_at = ?, read_at = NULL, quiz_passed_at = NULL WHERE notice_id = ? AND user_id = ?").run(req.ctx.user.id, note || null, nowIso(), n.id, uid);
          }
          audit(db, { user: req.ctx.user, action: "yeu_cau_hoc_lai", objectType: "change_notice", objectCode: n.code, changes: { nhan_vien: ids }, reason: note || null, ip: req.ip });
          return { ok: true, count: ids.length };
        }));
        app.post("/api/notices", need("view"), idempotent((req) => {
          if (!canManage(req.ctx)) throw new Denied(403, "FORBIDDEN", "Ch\u1EC9 qu\u1EA3n l\xFD \u0111\u01B0\u1EE3c g\u1EEDi th\xF4ng b\xE1o thay \u0111\u1ED5i.");
          const b = req.body || {};
          for (const k of ["title", "before", "after", "how"]) if (!String(b[k] || "").trim()) throw new Denied(400, "MISSING_FIELD", "Nh\u1EADp \u0111\u1EE7: ch\u1EE9c n\u0103ng thay \u0111\u1ED5i, n\u1ED9i dung tr\u01B0\u1EDBc \u0111\xE2y, n\u1ED9i dung m\u1EDBi, c\xE1ch th\u1EF1c hi\u1EC7n.");
          const roles = (Array.isArray(b.roles) ? b.roles : []).filter((r) => K.ROLE_LABEL[r]);
          if (!roles.length) throw new Denied(400, "NO_ROLES", "Ch\u1ECDn v\u1ECB tr\xED nh\xE2n s\u1EF1 \xE1p d\u1EE5ng.");
          const cat = ["ky_thuat", "chat_luong", "vat_tu", "tai_chinh", "quy_trinh"].includes(b.category) ? b.category : "quy_trinh";
          const quiz = (Array.isArray(b.quiz) ? b.quiz : []).filter((q) => q && q.q && Array.isArray(q.options) && q.options.length >= 2 && q.answer >= 0 && q.answer < q.options.length);
          const last = db.prepare(`SELECT code FROM change_notices WHERE code LIKE 'TB-ND-%' ORDER BY id DESC LIMIT 1`).get();
          const code = "TB-ND-" + String((last ? Number(last.code.slice(6)) : 0) + 1).padStart(4, "0");
          const g = b.guide_code ? db.prepare("SELECT route FROM guides WHERE code = ?").get(b.guide_code) : null;
          db.prepare(`INSERT INTO change_notices (code, title, category, important, guide_code, route, effective_date, roles_json, before_text, after_text, how_text, quiz_json, created_by, created_by_name, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(code, String(b.title).trim(), cat, b.important ? 1 : 0, g ? b.guide_code : null, g ? g.route : null, b.effective_date || nowIso().slice(0, 10), JSON.stringify(roles), String(b.before).trim(), String(b.after).trim(), String(b.how).trim(), quiz.length ? JSON.stringify(quiz) : null, req.ctx.user.id, req.ctx.user.full_name, nowIso());
          audit(db, { user: req.ctx.user, action: "gui_thong_bao_thay_doi", objectType: "change_notice", objectCode: code, ip: req.ip });
          return { ok: true, code };
        }));
      };
      module.exports.syncGuides = syncGuides;
      module.exports.extra = true;
    }
  });

  // src/app.js
  var require_app = __commonJS({
    "src/app.js"(exports, module) {
      "use strict";
      var path = require_alias_path();
      var express = require_alias_express();
      var { verifyPassword, issueToken, verify, readCookie, TTL_MS } = require_alias_auth();
      var { ROLE_DEFS, buildContext, can, stripSensitive, scopeWhere, today } = require_permissions();
      var { audit } = require_audit();
      var { Denied, expireDelegations, ownApprovalLimit, decide } = require_approval();
      var P = require_production_core();
      var GROUPS = {
        vat_tu: "V\u1EADt t\u01B0",
        tien_do: "Ti\u1EBFn \u0111\u1ED9 s\u1EA3n xu\u1EA5t",
        chat_luong: "Ch\u1EA5t l\u01B0\u1EE3ng QC",
        may_moc: "M\xE1y m\xF3c",
        giao_viec: "Giao vi\u1EC7c",
        phe_duyet: "Ph\xEA duy\u1EC7t",
        cong_no: "C\xF4ng n\u1EE3",
        hop_dong_oem: "H\u1EE3p \u0111\u1ED3ng OEM",
        tien_cong: "Ti\u1EC1n c\xF4ng",
        thuong_hieu: "Th\u01B0\u01A1ng hi\u1EC7u"
      };
      var PRIORITY = ["Kh\u1EA9n c\u1EA5p", "Cao", "Trung b\xECnh", "Th\u1EA5p"];
      function dayDiff(due) {
        if (!due) return null;
        return Math.round((Date.parse(due + "T00:00:00Z") - Date.parse(today() + "T00:00:00Z")) / 864e5);
      }
      function dueBucket(diff) {
        return diff === null ? 3 : diff < 0 ? 0 : diff === 0 ? 1 : 2;
      }
      function compareAlerts(a, b) {
        return a.priority - b.priority || a.due_bucket - b.due_bucket || (a.due_bucket === 0 || a.due_bucket === 2 ? a.due_in_days - b.due_in_days : 0) || a.code.localeCompare(b.code);
      }
      function createApp(db) {
        const app = express();
        app.disable("x-powered-by");
        app.set("trust proxy", 1);
        app.use(express.json({ limit: "200kb" }));
        app.use((req, res, next) => {
          res.set({ "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin" });
          next();
        });
        app.post("/api/login", (req, res) => {
          const { username, password } = req.body || {};
          const user = db.prepare("SELECT * FROM users WHERE username = ? AND active = 1").get(String(username || ""));
          if (!user || !verifyPassword(String(password || ""), user.password_hash)) {
            audit(db, { user: user || null, action: "dang_nhap_that_bai", objectType: "user", objectCode: String(username || ""), ip: req.ip });
            return res.status(401).json({ error: "Sai t\xEAn \u0111\u0103ng nh\u1EADp ho\u1EB7c m\u1EADt kh\u1EA9u." });
          }
          const token = issueToken(user.id);
          audit(db, { user, action: "dang_nhap", objectType: "user", objectCode: user.username, ip: req.ip });
          res.cookie("kf_session", token, { httpOnly: true, sameSite: "strict", secure: false, maxAge: TTL_MS });
          res.json({ ok: true, token });
        });
        app.post("/api/logout", (req, res) => {
          res.clearCookie("kf_session");
          res.json({ ok: true });
        });
        app.use("/api", (req, res, next) => {
          const bearer = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
          const p = verify(bearer || readCookie(req, "kf_session"));
          if (!p) return res.status(401).json({ error: "Ch\u01B0a \u0111\u0103ng nh\u1EADp." });
          const user = db.prepare("SELECT id, username, full_name FROM users WHERE id = ? AND active = 1").get(p.uid);
          if (!user) return res.status(401).json({ error: "T\xE0i kho\u1EA3n kh\xF4ng ho\u1EA1t \u0111\u1ED9ng." });
          const ctx = buildContext(db, user, req.headers["x-role"]);
          if (!ctx) return res.status(403).json({ error: "T\xE0i kho\u1EA3n ch\u01B0a \u0111\u01B0\u1EE3c c\u1EA5p vai tr\xF2 c\xF2n hi\u1EC7u l\u1EF1c." });
          req.ctx = ctx;
          expireDelegations(db);
          next();
        });
        const need = (action) => (req, res, next) => can(req.ctx, action) ? next() : res.status(403).json({ error: "Kh\xF4ng c\xF3 quy\u1EC1n th\u1EF1c hi\u1EC7n thao t\xE1c n\xE0y.", code: "FORBIDDEN" });
        const deny = (res, e) => res.status(e.status || 500).json({ error: e.message, code: e.code });
        app.get("/api/me", (req, res) => {
          const c = req.ctx;
          const ws = c.workshopId ? db.prepare("SELECT code, name FROM workshops WHERE id = ?").get(c.workshopId) : null;
          const mc = db.prepare("SELECT must_change_password FROM users WHERE id = ?").get(c.user.id);
          res.json({
            user: c.user,
            role: c.role,
            mustChangePassword: !!(mc && mc.must_change_password),
            roleLabel: c.roleLabel,
            actions: [...c.actions],
            sensitive: c.sensitive,
            // Một địa điểm sản xuất: không hiển thị mã xưởng (V2.4); nhiều địa điểm thì ghi rõ địa điểm
            scope: c.ownOnly ? "D\u1EEF li\u1EC7u c\u1EE7a t\xF4i" : (() => {
              const single = db.prepare("SELECT COUNT(*) n FROM workshops WHERE active = 1").get().n <= 1;
              const tm = c.teamId ? (db.prepare("SELECT name FROM teams WHERE id = ?").get(c.teamId) || {}).name : null;
              const wh = c.warehouseId ? (db.prepare("SELECT name FROM warehouses WHERE id = ?").get(c.warehouseId) || {}).name : null;
              const site = ws ? single ? "B\u1ED9 ph\u1EADn s\u1EA3n xu\u1EA5t" : `X\u01B0\u1EDFng ${ws.code} \xB7 ${ws.name}` : "To\xE0n b\u1ED9 ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p";
              return [site, tm, wh].filter(Boolean).join(" \xB7 ");
            })(),
            teamId: c.teamId,
            roles: c.roles.map((r) => ({ role: r.role, label: ROLE_DEFS[r.role].label, workshop_id: r.workshop_id, team_id: r.team_id, approval_limit: r.approval_limit, valid_to: r.valid_to }))
          });
        });
        app.get("/api/workshops", need("view"), (req, res) => {
          const s = scopeWhere(req.ctx, { workshopCol: "id" });
          res.json(db.prepare(`SELECT id, code, name FROM workshops WHERE active = 1 AND ${s.sql} ORDER BY code`).all(...s.params));
        });
        function scopedAlerts(ctx, q) {
          const s = scopeWhere(ctx, { ownerCol: "a.assignee_id", workshopCol: "a.workshop_id" });
          const rows = db.prepare(`SELECT a.*, w.code AS workshop_code, u.full_name AS assignee_name
      FROM alerts a LEFT JOIN workshops w ON w.id = a.workshop_id LEFT JOIN users u ON u.id = a.assignee_id
      WHERE a.resolved = 0 AND ${s.sql}`).all(...s.params);
          const text = String(q.q || "").trim().toLowerCase();
          return rows.map((a) => {
            const d = dayDiff(a.due_date);
            return { ...a, due_in_days: d, due_bucket: dueBucket(d), priority_label: PRIORITY[a.priority], group_label: GROUPS[a.group_code] || a.group_code };
          }).filter((a) => (q.priority === void 0 || q.priority === "" || a.priority === Number(q.priority)) && (q.due === void 0 || q.due === "" || a.due_bucket === Number(q.due)) && (!q.workshop || a.workshop_code === q.workshop) && (!text || `${a.code} ${a.content} ${a.target}`.toLowerCase().includes(text)));
        }
        app.get("/api/alerts", need("view"), (req, res) => {
          P.syncAlerts(db);
          const base = scopedAlerts(req.ctx, req.query);
          const group = req.query.group || "";
          const rows = base.filter((a) => !group || a.group_code === group).sort(compareAlerts);
          const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 15, 5), 100);
          const pages = Math.max(1, Math.ceil(rows.length / pageSize));
          const page = Math.min(Math.max(Number(req.query.page) || 1, 1), pages);
          const groupCounts = Object.fromEntries(Object.keys(GROUPS).map((g) => [g, base.filter((a) => a.group_code === g).length]));
          res.json({
            kpi: {
              total: base.length,
              urgent: base.filter((a) => a.priority === 0).length,
              overdue: base.filter((a) => a.due_bucket === 0).length,
              today: base.filter((a) => a.due_bucket === 1).length,
              waiting_approval: base.filter((a) => a.status === "cho_phe_duyet").length
            },
            groups: GROUPS,
            groupCounts,
            total: rows.length,
            page,
            pages,
            pageSize,
            sensitive: req.ctx.sensitive,
            items: rows.slice((page - 1) * pageSize, page * pageSize).map((a) => stripSensitive(req.ctx, a))
          });
        });
        app.get("/api/alerts/export.csv", need("export"), (req, res) => {
          const rows = scopedAlerts(req.ctx, req.query).filter((a) => !req.query.group || a.group_code === req.query.group).sort(compareAlerts).map((a) => stripSensitive(req.ctx, a));
          const cols = ["code", "priority_label", "group_label", "content", "target", "impact", "workshop_code", "due_date", "assignee_name", "status"].concat(req.ctx.sensitive ? ["est_value"] : []);
          const esc = (v) => v == null ? "" : `"${String(v).replace(/"/g, '""')}"`;
          const csv = "\uFEFF" + cols.join(",") + "\n" + rows.map((r) => cols.map((c) => esc(r[c])).join(",")).join("\n");
          audit(db, { user: req.ctx.user, action: req.ctx.sensitive ? "xuat_du_lieu_nhay_cam" : "xuat_bao_cao", objectType: "alerts", objectCode: `${rows.length} d\xF2ng`, changes: { role: req.ctx.role, filter: req.query }, ip: req.ip });
          res.type("text/csv").attachment("canh-bao.csv").send(csv);
        });
        app.post("/api/alerts/:id/close", need("view"), (req, res) => {
          const s = scopeWhere(req.ctx, { ownerCol: "assignee_id" });
          const a = db.prepare(`SELECT * FROM alerts WHERE id = ? AND ${s.sql}`).get(req.params.id, ...s.params);
          if (!a) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y c\u1EA3nh b\xE1o trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p." });
          const reason = String((req.body || {}).exception_reason || "").trim();
          if (!a.resolved && !(can(req.ctx, "approve") && reason))
            return res.status(409).json({ error: "Nguy\xEAn nh\xE2n th\u1EF1c t\u1EBF ch\u01B0a \u0111\u01B0\u1EE3c x\u1EED l\xFD. Ch\u1EC9 \u0111\xF3ng khi c\xF3 ngo\u1EA1i l\u1EC7 h\u1EE3p l\u1EC7 \u0111\u01B0\u1EE3c ph\xEA duy\u1EC7t.", code: "NOT_RESOLVED" });
          db.prepare("UPDATE alerts SET resolved = 1, status = ? WHERE id = ?").run("da_dong", a.id);
          audit(db, { user: req.ctx.user, action: "dong_canh_bao", objectType: "alert", objectCode: a.code, reason: reason || "\u0110\xE3 x\u1EED l\xFD nguy\xEAn nh\xE2n", ip: req.ip });
          res.json({ ok: true });
        });
        function loadDoc(ctx, id) {
          const s = scopeWhere(ctx, { ownerCol: "d.created_by", workshopCol: "d.workshop_id" });
          return db.prepare(`SELECT d.*, u.full_name AS created_by_name, w.code AS workshop_code FROM documents d
      JOIN users u ON u.id = d.created_by LEFT JOIN workshops w ON w.id = d.workshop_id WHERE d.id = ? AND ${s.sql}`).get(id, ...s.params);
        }
        app.get("/api/documents", need("view"), (req, res) => {
          const s = scopeWhere(req.ctx, { ownerCol: "d.created_by", workshopCol: "d.workshop_id" });
          const rows = db.prepare(`SELECT d.*, u.full_name AS created_by_name, w.code AS workshop_code FROM documents d
      JOIN users u ON u.id = d.created_by LEFT JOIN workshops w ON w.id = d.workshop_id WHERE ${s.sql} ORDER BY d.code DESC`).all(...s.params);
          res.json(rows.map((d) => stripSensitive(req.ctx, d)));
        });
        app.get("/api/documents/:id", need("view"), (req, res) => {
          const d = loadDoc(req.ctx, req.params.id);
          if (!d) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y ch\u1EE9ng t\u1EEB trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p." });
          res.json(stripSensitive(req.ctx, d));
        });
        app.patch("/api/documents/:id", need("edit_draft"), (req, res) => {
          const d = loadDoc(req.ctx, req.params.id);
          if (!d) return res.status(404).json({ error: "Kh\xF4ng t\xECm th\u1EA5y ch\u1EE9ng t\u1EEB." });
          const p = db.prepare("SELECT locked FROM periods WHERE period = ?").get(d.period);
          if (p && p.locked) return res.status(423).json({ error: `K\u1EF3 ${d.period} \u0111\xE3 kh\xF3a, kh\xF4ng s\u1EEDa tr\u1EF1c ti\u1EBFp. L\u1EADp \u0111\u1EC1 ngh\u1ECB \u0111i\u1EC1u ch\u1EC9nh \u0111\u1EC3 ph\xEA duy\u1EC7t.`, code: "PERIOD_LOCKED" });
          if (d.status !== "nhap") return res.status(409).json({ error: "Ch\u1EC9 s\u1EEDa \u0111\u01B0\u1EE3c ch\u1EE9ng t\u1EEB nh\xE1p.", code: "INVALID_STATE" });
          const title = String((req.body || {}).title || d.title);
          const value = Number.isFinite(+req.body.value) ? Math.round(+req.body.value) : d.value;
          db.prepare("UPDATE documents SET title = ?, value = ?, updated_at = ? WHERE id = ?").run(title, value, (/* @__PURE__ */ new Date()).toISOString(), d.id);
          audit(db, { user: req.ctx.user, action: "chinh_sua", objectType: "document", objectCode: d.code, changes: { title: [d.title, title], value: [d.value, value] }, ip: req.ip });
          res.json({ ok: true });
        });
        function idempotent(handler) {
          return (req, res) => {
            const key = req.headers["idempotency-key"];
            if (!key) return res.status(400).json({ error: "Thi\u1EBFu Idempotency-Key.", code: "NO_IDEMPOTENCY_KEY" });
            const prev = db.prepare("SELECT * FROM idempotency WHERE key = ? AND user_id = ?").get(key, req.ctx.user.id);
            if (prev) return res.status(prev.status).set("Idempotent-Replay", "true").json(JSON.parse(prev.body));
            let status = 200, body;
            try {
              db.transaction(() => {
                body = handler(req);
              })();
            } catch (e) {
              if (!(e instanceof Denied)) throw e;
              status = e.status;
              body = { error: e.message, code: e.code };
              audit(db, { user: req.ctx.user, action: "tu_choi_he_thong", objectType: req.params.kind || "giao_dich", objectCode: req.params.id, changes: { code: e.code }, reason: e.message, ip: req.ip });
            }
            db.prepare("INSERT INTO idempotency (key, user_id, status, body, created_at) VALUES (?, ?, ?, ?, ?)").run(key, req.ctx.user.id, status, JSON.stringify(body), (/* @__PURE__ */ new Date()).toISOString());
            res.status(status).json(body);
          };
        }
        app.post("/api/documents/:id/approve", idempotent((req) => {
          const d = loadDoc(req.ctx, req.params.id);
          if (!d) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y ch\u1EE9ng t\u1EEB trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          const { via } = decide(db, req.ctx, d);
          db.prepare(`UPDATE documents SET status = 'da_duyet', approved_by = ?, approved_via_delegation = ?, updated_at = ? WHERE id = ?`).run(req.ctx.user.id, via ? via.id : null, (/* @__PURE__ */ new Date()).toISOString(), d.id);
          audit(db, {
            user: req.ctx.user,
            action: "phe_duyet",
            objectType: "document",
            objectCode: d.code,
            changes: { status: "cho_duyet \u2192 da_duyet", delegation: via ? via.code : null },
            reason: (req.body || {}).note || null,
            ip: req.ip
          });
          return { ok: true, status: "da_duyet", delegation: via ? via.code : null };
        }));
        app.post("/api/documents/:id/reject", idempotent((req) => {
          const d = loadDoc(req.ctx, req.params.id);
          if (!d) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y ch\u1EE9ng t\u1EEB trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          const reason = String((req.body || {}).reason || "").trim();
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Ph\u1EA3i nh\u1EADp l\xFD do t\u1EEB ch\u1ED1i.");
          decide(db, req.ctx, d);
          db.prepare(`UPDATE documents SET status = 'tu_choi', updated_at = ? WHERE id = ?`).run((/* @__PURE__ */ new Date()).toISOString(), d.id);
          audit(db, { user: req.ctx.user, action: "tu_choi", objectType: "document", objectCode: d.code, changes: { status: "cho_duyet \u2192 tu_choi" }, reason, ip: req.ip });
          return { ok: true, status: "tu_choi" };
        }));
        app.get("/api/periods", need("view"), (req, res) => res.json(db.prepare("SELECT * FROM periods ORDER BY period DESC").all()));
        app.post("/api/periods/:period/lock", need("lock"), (req, res) => {
          const r = db.prepare("UPDATE periods SET locked = 1, locked_by = ?, locked_at = ? WHERE period = ?").run(req.ctx.user.id, (/* @__PURE__ */ new Date()).toISOString(), req.params.period);
          if (!r.changes) return res.status(404).json({ error: "Kh\xF4ng c\xF3 k\u1EF3 n\xE0y." });
          audit(db, { user: req.ctx.user, action: "khoa_ky", objectType: "period", objectCode: req.params.period, ip: req.ip });
          res.json({ ok: true });
        });
        app.post("/api/periods/:period/unlock", need("lock"), (req, res) => {
          const reason = String((req.body || {}).reason || "").trim();
          if (!reason) return res.status(400).json({ error: "M\u1EDF l\u1EA1i k\u1EF3 ph\u1EA3i c\xF3 l\xFD do v\xE0 \u0111\u01B0\u1EE3c l\u01B0u nh\u1EADt k\xFD." });
          const r = db.prepare("UPDATE periods SET locked = 0 WHERE period = ?").run(req.params.period);
          if (!r.changes) return res.status(404).json({ error: "Kh\xF4ng c\xF3 k\u1EF3 n\xE0y." });
          audit(db, { user: req.ctx.user, action: "mo_lai_ky", objectType: "period", objectCode: req.params.period, reason, ip: req.ip });
          res.json({ ok: true });
        });
        app.get("/api/delegations", need("view"), (req, res) => {
          const rows = db.prepare(`SELECT d.*, f.full_name AS from_name, t.full_name AS to_name FROM delegations d
      JOIN users f ON f.id = d.from_user JOIN users t ON t.id = d.to_user
      WHERE d.from_user = ? OR d.to_user = ? OR ? ORDER BY d.code DESC`).all(req.ctx.user.id, req.ctx.user.id, req.ctx.role === "giam_doc" ? 1 : 0);
          res.json(rows);
        });
        app.post("/api/delegations", (req, res) => {
          const b = req.body || {};
          const to = Number(b.to_user), limit = Math.round(Number(b.approval_limit) || 0);
          if (!to || to === req.ctx.user.id) return res.status(400).json({ error: "Ng\u01B0\u1EDDi \u0111\u01B0\u1EE3c \u1EE7y quy\u1EC1n ph\u1EA3i l\xE0 ng\u01B0\u1EDDi kh\xE1c." });
          if (!b.reason || !b.starts_at || !b.ends_at || b.ends_at <= b.starts_at) return res.status(400).json({ error: "Thi\u1EBFu l\xFD do ho\u1EB7c th\u1EDDi gian kh\xF4ng h\u1EE3p l\u1EC7." });
          const own = ownApprovalLimit(db, req.ctx.user.id, { workshop_id: b.workshop_id || null, doc_type: b.doc_type });
          if (own < 0) return res.status(403).json({ error: "B\u1EA1n kh\xF4ng c\xF3 quy\u1EC1n ph\xEA duy\u1EC7t \u0111\u1EC3 \u1EE7y quy\u1EC1n.", code: "NO_PERMISSION" });
          if (limit > own) return res.status(403).json({ error: "H\u1EA1n m\u1EE9c \u1EE7y quy\u1EC1n v\u01B0\u1EE3t qu\xE1 h\u1EA1n m\u1EE9c c\u1EE7a ng\u01B0\u1EDDi \u1EE7y quy\u1EC1n.", code: "OVER_DELEGATOR_LIMIT" });
          const code = "UQ-" + String(db.prepare("SELECT COUNT(*) n FROM delegations").get().n + 1).padStart(3, "0");
          db.prepare(`INSERT INTO delegations (code, from_user, to_user, reason, starts_at, ends_at, doc_type, department_id, workshop_id, approval_limit, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'hieu_luc', ?)`).run(code, req.ctx.user.id, to, String(b.reason), b.starts_at, b.ends_at, String(b.doc_type || "xuat_vat_tu"), b.department_id || null, b.workshop_id || null, limit, (/* @__PURE__ */ new Date()).toISOString());
          audit(db, { user: req.ctx.user, action: "uy_quyen", objectType: "delegation", objectCode: code, changes: { to_user: to, limit, from: b.starts_at, to: b.ends_at }, reason: b.reason, ip: req.ip });
          res.status(201).json({ ok: true, code });
        });
        app.get("/api/tasks", need("view"), (req, res) => {
          const s = scopeWhere(req.ctx, { ownerCol: "assignee_id" });
          res.json(db.prepare(`SELECT * FROM tasks WHERE ${s.sql} ORDER BY code`).all(...s.params));
        });
        app.post("/api/tasks/:id/sign", idempotent((req) => {
          const t = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);
          if (!t) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y nhi\u1EC7m v\u1EE5.");
          if (t.assignee_id !== req.ctx.user.id) throw new Denied(403, "NOT_ASSIGNEE", "Ch\u1EC9 ng\u01B0\u1EDDi nh\u1EADn \u0111\u01B0\u1EE3c k\xFD nh\u1EADn. Ng\u01B0\u1EDDi giao kh\xF4ng \u0111\u01B0\u1EE3c x\xE1c nh\u1EADn thay.");
          if (t.status !== "cho_ky_nhan") throw new Denied(409, "INVALID_STATE", "Nhi\u1EC7m v\u1EE5 \u0111\xE3 \u0111\u01B0\u1EE3c k\xFD nh\u1EADn.");
          db.prepare(`UPDATE tasks SET status = 'da_ky_nhan', signed_at = ? WHERE id = ?`).run((/* @__PURE__ */ new Date()).toISOString(), t.id);
          audit(db, { user: req.ctx.user, action: "ky_nhan", objectType: "task", objectCode: t.code, ip: req.ip });
          return { ok: true };
        }));
        app.get("/api/reports", need("view"), (req, res) => {
          const s = scopeWhere(req.ctx, { ownerCol: "reported_by" });
          res.json(db.prepare(`SELECT * FROM production_reports WHERE ${s.sql} ORDER BY code`).all(...s.params));
        });
        app.post("/api/reports/:id/accept", idempotent((req) => {
          if (!can(req.ctx, "accept")) throw new Denied(403, "FORBIDDEN", "Vai tr\xF2 hi\u1EC7n t\u1EA1i kh\xF4ng c\xF3 quy\u1EC1n nghi\u1EC7m thu.");
          const s = scopeWhere(req.ctx, {});
          const r = db.prepare(`SELECT * FROM production_reports WHERE id = ? AND ${s.sql}`).get(req.params.id, ...s.params);
          if (!r || req.ctx.teamId && r.team_id && r.team_id !== req.ctx.teamId) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y b\xE1o c\xE1o trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          if (r.reported_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_ACCEPT", "Ng\u01B0\u1EDDi b\xE1o c\xE1o s\u1EA3n l\u01B0\u1EE3ng kh\xF4ng \u0111\u01B0\u1EE3c t\u1EF1 nghi\u1EC7m thu.");
          if (r.status !== "cho_nghiem_thu") throw new Denied(409, "INVALID_STATE", "B\xE1o c\xE1o \u0111\xE3 \u0111\u01B0\u1EE3c nghi\u1EC7m thu.");
          const b = req.body || {};
          const pass = b.qc_pass == null || b.qc_pass === "" ? r.quantity : Number(b.qc_pass);
          const fail = b.qc_defect == null || b.qc_defect === "" ? Math.max(0, r.quantity - pass) : Number(b.qc_defect);
          if (!(pass >= 0) || pass > r.quantity || !(fail >= 0) || pass + fail > r.quantity) throw new Denied(400, "BAD_QTY", "S\u1ED1 \u0111\u1EA1t QC + l\u1ED7i QC kh\xF4ng \u0111\u01B0\u1EE3c v\u01B0\u1EE3t s\u1ED1 th\u1EF1c hi\u1EC7n.");
          db.prepare(`UPDATE production_reports SET status = 'da_nghiem_thu', accepted_by = ?, qc_pass = ?, qc_defect = ?, accepted_at = ? WHERE id = ?`).run(req.ctx.user.id, pass, fail, (/* @__PURE__ */ new Date()).toISOString(), r.id);
          audit(db, { user: req.ctx.user, action: "nghiem_thu", objectType: "production_report", objectCode: r.code, changes: { thuc_hien: r.quantity, dat_qc: pass, loi_qc: fail }, ip: req.ip });
          const lots = r.order_id ? require_wip_core().lotsFromReport(db, r.id, req.ctx.user) : [];
          if (r.order_id) P.advance(db, r.order_id, req.ctx.user);
          const labor = r.order_id ? require_labor_core().fromReport(db, r.id) : null;
          return { ok: true, qc_pass: pass, lots, labor_entry: labor };
        }));
        app.post("/api/reports/:id/return", idempotent((req) => {
          if (!can(req.ctx, "accept")) throw new Denied(403, "FORBIDDEN", "Vai tr\xF2 hi\u1EC7n t\u1EA1i kh\xF4ng c\xF3 quy\u1EC1n nghi\u1EC7m thu.");
          const s = scopeWhere(req.ctx, {});
          const r = db.prepare(`SELECT * FROM production_reports WHERE id = ? AND ${s.sql}`).get(req.params.id, ...s.params);
          if (!r || req.ctx.teamId && r.team_id && r.team_id !== req.ctx.teamId) throw new Denied(404, "NOT_FOUND", "Kh\xF4ng t\xECm th\u1EA5y b\xE1o c\xE1o trong ph\u1EA1m vi \u0111\u01B0\u1EE3c c\u1EA5p.");
          if (r.reported_by === req.ctx.user.id) throw new Denied(403, "SOD_SELF_ACCEPT", "Ng\u01B0\u1EDDi b\xE1o c\xE1o kh\xF4ng t\u1EF1 x\u1EED l\xFD b\xE1o c\xE1o c\u1EE7a m\xECnh.");
          if (r.status !== "cho_nghiem_thu") throw new Denied(409, "INVALID_STATE", "B\xE1o c\xE1o \u0111\xE3 \u0111\u01B0\u1EE3c x\u1EED l\xFD.");
          const reason = String((req.body || {}).reason || "").trim();
          if (!reason) throw new Denied(400, "REASON_REQUIRED", "Tr\u1EA3 l\u1EA1i ph\u1EA3i c\xF3 l\xFD do.");
          db.prepare(`UPDATE production_reports SET status = 'tra_lai', accepted_by = ?, note = COALESCE(note || ' | ', '') || ? WHERE id = ?`).run(req.ctx.user.id, "Tr\u1EA3 l\u1EA1i: " + reason, r.id);
          audit(db, { user: req.ctx.user, action: "tra_lai_bao_cao", objectType: "production_report", objectCode: r.code, reason, ip: req.ip });
          require_wip_core().restoreFromReport(db, r, req.ctx.user);
          db.prepare(`DELETE FROM stock_moves WHERE status = 'cho_ky_nhan' AND id IN (SELECT return_move_id FROM report_materials WHERE report_id = ?)`).run(r.id);
          return { ok: true };
        }));
        app.get("/api/prefs", (req, res) => {
          const out = {};
          for (const r of db.prepare("SELECT key, value FROM user_prefs WHERE user_id = ?").all(req.ctx.user.id)) {
            try {
              out[r.key] = JSON.parse(r.value);
            } catch {
            }
          }
          res.json(out);
        });
        app.put("/api/prefs/:key", (req, res) => {
          if (!/^[a-z0-9_.-]{1,40}$/i.test(req.params.key)) return res.status(400).json({ error: "Kh\xF3a c\u1EA5u h\xECnh kh\xF4ng h\u1EE3p l\u1EC7." });
          const v = JSON.stringify((req.body || {}).value ?? null);
          if (v.length > 2e4) return res.status(413).json({ error: "C\u1EA5u h\xECnh qu\xE1 l\u1EDBn." });
          db.prepare(`INSERT INTO user_prefs (user_id, key, value, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`).run(req.ctx.user.id, req.params.key, v, (/* @__PURE__ */ new Date()).toISOString());
          res.json({ ok: true });
        });
        require_catalog()(app, db, { need, idempotent });
        require_users()(app, db, { need, idempotent });
        require_stock()(app, db, { need, idempotent, hooks: P.hooks });
        require_products()(app, db, { need, idempotent });
        require_production()(app, db, { need, idempotent });
        require_v27()(app, db, { need, idempotent });
        require_v28()(app, db, { need, idempotent });
        require_brands()(app, db, { need, idempotent });
        require_iqc2()(app, db, { need, idempotent });
        require_guides()(app, db, { need, idempotent });
        app.get("/api/audit", (req, res) => {
          if (!["giam_doc", "ke_toan", "pho_giam_doc"].includes(req.ctx.role)) return res.status(403).json({ error: "Kh\xF4ng c\xF3 quy\u1EC1n xem nh\u1EADt k\xFD ki\u1EC3m so\xE1t." });
          const limit = Math.min(Number(req.query.limit) || 100, 500);
          res.json(db.prepare("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?").all(limit));
        });
        app.use(express.static(path.join("/", "..", "public"), { index: "index.html" }));
        app.use((err, req, res, next) => {
          console.error(err);
          res.status(500).json({ error: "L\u1ED7i m\xE1y ch\u1EE7." });
        });
        return app;
      }
      module.exports = { createApp, compareAlerts, dueBucket };
    }
  });

  // demo/entry.js
  var require_entry = __commonJS({
    "demo/entry.js"() {
      var { makeRes } = require_shims();
      var STORE = "kf_demo_sqlite_v19";
      var TOKEN = "kf_demo_token";
      var PASSWORD = "demo";
      var toB64 = (u8) => {
        let s = "";
        for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768));
        return btoa(s);
      };
      var fromB64 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
      var ready = (async () => {
        globalThis.__KF_SQL = await globalThis.initSqlJs({ locateFile: (f) => f });
        try {
          const saved = localStorage.getItem(STORE);
          if (saved) globalThis.__KF_DB_BYTES = fromB64(saved);
        } catch {
        }
        const { openDb } = require_db();
        const { seed } = require_seed();
        const { createApp } = require_app();
        const db = openDb("demo");
        seed(db, { password: PASSWORD });
        const app = createApp(db);
        const save = () => {
          try {
            localStorage.setItem(STORE, toB64(db.export()));
          } catch (e) {
            console.warn("Kh\xF4ng l\u01B0u \u0111\u01B0\u1EE3c d\u1EEF li\u1EC7u tr\xECnh di\u1EC5n", e);
          }
        };
        save();
        return { app, save };
      })();
      window.KF_DEMO = { password: PASSWORD };
      window.DEMO_API = async function(path, opts = {}) {
        if (path === "/api/demo/reset") {
          localStorage.removeItem(STORE);
          sessionStorage.removeItem(TOKEN);
          return { ok: true };
        }
        const { app, save } = await ready;
        const [p, qs] = path.split("?");
        const headers = {};
        for (const [k, v] of Object.entries(opts.headers || {})) headers[k.toLowerCase()] = v;
        const tok = sessionStorage.getItem(TOKEN);
        if (tok && !headers.authorization) headers.authorization = "Bearer " + tok;
        const req = { method: opts.method || "GET", path: p, url: path, query: Object.fromEntries(new URLSearchParams(qs || "")), params: {}, body: opts.body || {}, headers, ip: "tr\xECnh duy\u1EC7t" };
        const res = makeRes();
        app.handle(req, res);
        if (req.method !== "GET") save();
        if (p === "/api/login" && res.statusCode === 200) sessionStorage.setItem(TOKEN, res.body.token);
        if (p === "/api/logout") sessionStorage.removeItem(TOKEN);
        if (res.statusCode >= 400) {
          const err = new Error(res.body && res.body.error || "L\u1ED7i");
          err.status = res.statusCode;
          err.code = res.body && res.body.code;
          if (res.statusCode === 401 && p === "/api/login") err.message += ` (B\u1EA3n tr\xECnh di\u1EC5n: m\u1EADt kh\u1EA9u l\xE0 "${PASSWORD}")`;
          throw err;
        }
        return res.body == null ? null : JSON.parse(JSON.stringify(res.body));
      };
    }
  });
  require_entry();
})();
