// 우리집 공부방 테스트용 가짜 Supabase (메모리 DB + 로그인 + 보안 규칙 흉내 + 사진 저장소)
// window.FAKE_DB = { 표이름: [행...] }, window.FAKE_USERS = { 이메일: { id, password } }, window.FAKE_PARENTS = [uid...]
// 테스트 중에는 실제 스피커로 소리가 나지 않게 (발음 읽기·녹음 재생 막기)
try {
  if (window.speechSynthesis) { window.speechSynthesis.speak = function () {}; window.speechSynthesis.cancel = function () {}; }
  HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
} catch (e) {}
(function () {
  const DB = window.FAKE_DB || (window.FAKE_DB = {});
  const USERS = window.FAKE_USERS || (window.FAKE_USERS = {});
  const PARENTS = window.FAKE_PARENTS || (window.FAKE_PARENTS = []);
  const FAMILY = window.FAKE_FAMILY || (window.FAKE_FAMILY = []);
  const STORE = window.FAKE_STORE || (window.FAKE_STORE = {});
  window.FAKE_CALLS = window.FAKE_CALLS || [];
  let nid = Date.now() % 100000 + 1000;
  const sess = () => { try { return localStorage.getItem("fake_sess") || ""; } catch (e) { return ""; } };
  const me = () => { const e = sess(); return e && USERS[e] ? USERS[e].id : null; };
  const isParent = () => PARENTS.includes(me());
  const isFamily = () => FAMILY.includes(me());
  const myKid = () => { const k = (DB.kids || []).find(k => k.auth_uid === me()); return k ? k.id : null; };
  const OWN = { tasks: "kid_id", points: "kid_id", kid_settings: "kid_id", study_log: "kid_id", game_scores: "kid_id", wrong_notes: "kid_id", practice_log: "kid_id" };
  const UNIQUE = { tasks: ["kid_id", "day", "subject"], points: ["kid_id", "day", "reason"], kid_settings: ["kid_id"], wordbooks: ["name"], kids: ["login_id"] };
  const rlsErr = { data: null, error: { message: "new row violates row-level security policy" } };

  function visible(t, rows) {
    if (!me()) return [];
    if (isParent()) return t === "family_accounts" ? FAMILY.map(uid => ({ uid })) : rows;
    if (t === "family_accounts") return FAMILY.filter(u => u === me()).map(uid => ({ uid }));
    if (isFamily() && (t === "kids" || OWN[t])) return rows;
    if (t === "kids") return rows.filter(r => r.auth_uid === me());
    if (OWN[t]) return rows.filter(r => r[OWN[t]] === myKid());
    if (["family_settings", "wordbooks", "words"].includes(t)) return rows;
    return [];
  }
  function canWrite(t, row, op) {
    if (!me()) return false;
    if (isParent()) return true;
    if (t === "tasks") return (isFamily() || row.kid_id === myKid()) && op !== "delete";
    if (t === "game_scores") return op === "insert" && (isFamily() || row.kid_id === myKid());
    if (t === "points") return op === "insert" && (isFamily() || row.kid_id === myKid()) && Number(row.amount) >= 0 && Number(row.amount) <= 5 && !/^선물/.test(row.reason);
    return false;
  }
  class Q {
    constructor(t) { this.t = t; this.f = []; this.op = "select"; this.ord = null; this.lim = null; this.rng = null; this.one = null; }
    select() { return this; }
    insert(p) { this.op = "insert"; this.payload = p; return this; }
    upsert(p, o) { this.op = "upsert"; this.payload = p; this.uo = o || {}; return this; }
    update(p) { this.op = "update"; this.payload = p; return this; }
    delete() { this.op = "delete"; return this; }
    eq(c, v) { this.f.push(r => String(r[c] ?? "") === String(v)); return this; }
    gte(c, v) { this.f.push(r => String(r[c] ?? "") >= String(v)); return this; }
    lte(c, v) { this.f.push(r => String(r[c] ?? "") <= String(v)); return this; }
    in(c, vs) { const s = new Set(vs.map(String)); this.f.push(r => s.has(String(r[c]))); return this; }
    order(c, o) { this.ord = [c, o && o.ascending === false]; return this; }
    limit(n) { this.lim = n; return this; }
    range(a, b) { this.rng = [a, b]; return this; }
    maybeSingle() { this.one = "maybe"; return this; }
    single() { this.one = "single"; return this; }
    then(res, rej) { return Promise.resolve().then(() => this._exec()).then(res, rej); }
    _exec() {
      window.FAKE_CALLS.push([this.t, this.op]);
      const rows = DB[this.t] || (DB[this.t] = []);
      if (this.op === "select") {
        let m = visible(this.t, rows).filter(r => this.f.every(fn => fn(r)));
        if (this.ord) { const [c, d] = this.ord; m = [...m].sort((a, b) => (typeof a[c] === "number" ? a[c] - b[c] : String(a[c]).localeCompare(String(b[c]))) * (d ? -1 : 1)); }
        if (this.rng) m = m.slice(this.rng[0], this.rng[1] + 1);
        if (this.lim) m = m.slice(0, this.lim);
        m = JSON.parse(JSON.stringify(m));
        if (this.one) return { data: m[0] || null, error: null };
        return { data: m, error: null };
      }
      if (this.op === "insert" || this.op === "upsert") {
        const ps = Array.isArray(this.payload) ? this.payload : [this.payload];
        for (const p of ps) if (!canWrite(this.t, p, "insert")) return rlsErr;
        const key = UNIQUE[this.t];
        for (const p of ps) {
          const dup = key && key.every(k => p[k] != null) && rows.find(r => key.every(k => String(r[k]) === String(p[k])));   // 빈 값은 겹쳐도 됨 (Postgres와 같음)
          if (dup) {
            if (this.op === "insert") return { data: null, error: { message: "duplicate key value violates unique constraint", code: "23505" } };
            if (!this.uo.ignoreDuplicates) Object.assign(dup, p);
            continue;
          }
          const row = { id: nid++, created_at: new Date().toISOString(), ...JSON.parse(JSON.stringify(p)) };
          if (this.t === "tasks") row.status = row.status || "todo";
          rows.push(row);
        }
        return { data: null, error: null };
      }
      const m = visible(this.t, rows).filter(r => this.f.every(fn => fn(r)));
      if (m.some(r => !canWrite(this.t, r, this.op))) return rlsErr;
      if (this.op === "update") { m.forEach(r => Object.assign(r, JSON.parse(JSON.stringify(this.payload)))); return { data: null, error: null }; }
      if (this.op === "delete") {
        DB[this.t] = rows.filter(r => !m.includes(r));
        if (this.t === "wordbooks") DB.words = (DB.words || []).filter(w => !m.some(b => b.id === w.book_id));
        return { data: null, error: null };
      }
    }
  }
  function makeAuth(persist) {
    return {
      async getSession() { const e = sess(); return { data: { session: e && USERS[e] ? { user: { id: USERS[e].id, email: e } } : null }, error: null }; },
      async signInWithPassword({ email, password }) {
        window.FAKE_CALLS.push(["auth", "signIn", email]);
        const u = USERS[email];
        if (!u || u.password !== password) return { data: {}, error: { message: "Invalid login credentials" } };
        localStorage.setItem("fake_sess", email);
        return { data: { session: { user: { id: u.id, email } } }, error: null };
      },
      async signUp({ email, password }) {
        window.FAKE_CALLS.push(["auth", "signUp", email]);
        if (USERS[email]) return { data: {}, error: { message: "User already registered" } };
        const id = "uid-" + (nid++);
        USERS[email] = { id, password };
        if (persist) localStorage.setItem("fake_sess", email);
        return { data: { user: { id, email }, session: { user: { id, email } } }, error: null };
      },
      async signOut() { if (persist) localStorage.removeItem("fake_sess"); return { error: null }; },
    };
  }
  async function rpc(fn, args) {
    window.FAKE_CALLS.push(["rpc", fn, args]);
    if (fn === "is_parent") return { data: isParent(), error: null };
    if (fn === "add_study_secs") {
      if (window.FAKE_NO_STUDY) return { data: null, error: { message: "Could not find the function public.add_study_secs in the schema cache" } };
      if (!(isParent() || isFamily() || args.p_kid === myKid())) return { data: null, error: { message: "권한이 없어요" } };
      const sl = DB.study_log || (DB.study_log = []);
      const s0 = Math.max(0, Math.min(args.p_secs || 0, 120)), g0 = Math.max(0, Math.min(args.p_game_secs || 0, s0));
      let r = sl.find(x => x.kid_id === args.p_kid && x.day === args.p_day);
      if (!r) sl.push(r = { kid_id: args.p_kid, day: args.p_day, secs: 0, game_secs: 0 });
      r.secs += s0; r.game_secs += g0; return { data: null, error: null };
    }
    if (fn === "note_wrong" || fn === "note_clear" || fn === "add_practice") {
      if (window.FAKE_NO_PRACTICE) return { data: null, error: { message: "Could not find the function public." + fn } };
      if (!(isParent() || isFamily() || args.p_kid === myKid())) return { data: null, error: { message: "권한이 없어요" } };
      if (fn === "note_wrong") {
        const W = DB.wrong_notes || (DB.wrong_notes = []);
        const r = W.find(x => x.kid_id === args.p_kid && x.subject === args.p_subject && x.key === args.p_key);
        const td = typeof today === "function" ? today() : new Date().toISOString().slice(0, 10);
        if (r) { r.miss++; r.cleared = false; r.data = args.p_data; r.last_wrong = td; }
        else W.push({ id: nid++, kid_id: args.p_kid, subject: args.p_subject, key: args.p_key, data: args.p_data, miss: 1, cleared: false, last_wrong: td });
      } else if (fn === "note_clear") {
        (DB.wrong_notes || []).forEach(x => { if (x.kid_id === args.p_kid && args.p_ids.includes(x.id)) x.cleared = true; });
      } else {
        const P = DB.practice_log || (DB.practice_log = []);
        const t = Math.max(0, Math.min(args.p_total || 0, 50)), rr = Math.max(0, Math.min(args.p_right || 0, t));
        if (!t) return { data: null, error: null };
        let r = P.find(x => x.kid_id === args.p_kid && x.day === args.p_day && x.subject === args.p_subject);
        if (!r) P.push(r = { kid_id: args.p_kid, day: args.p_day, subject: args.p_subject, right_n: 0, total_n: 0 });
        r.right_n += rr; r.total_n += t;
      }
      return { data: null, error: null };
    }
    if (fn === "is_family") return { data: isFamily(), error: null };
    if (fn === "register_family") {
      if (!isParent()) return { data: null, error: { message: "아빠 계정만 할 수 있어요" } };
      FAMILY.length = 0; FAMILY.push(args.p_uid); return { data: null, error: null };
    }
    if (fn === "set_family_password") {
      if (!isParent()) return { data: null, error: { message: "아빠 계정만 할 수 있어요" } };
      Object.keys(USERS).forEach(e => { if (FAMILY.includes(USERS[e].id)) USERS[e].password = args.p_pw; }); return { data: null, error: null };
    }
    if (fn === "claim_parent") { if (me() && !PARENTS.length) PARENTS.push(me()); return { data: isParent(), error: null }; }
    if (fn === "set_kid_password") {
      if (!isParent()) return { data: null, error: { message: "아빠 계정만 할 수 있어요" } };
      const k = (DB.kids || []).find(k => k.id === args.p_kid);
      const e = Object.keys(USERS).find(e => USERS[e].id === (k && k.auth_uid));
      if (e) USERS[e].password = args.p_pw;
      return { data: null, error: null };
    }
    return { data: null, error: { message: "function " + fn + " does not exist" } };
  }
  const storage = {
    from: () => ({
      async upload(path, blob) { if (!isParent()) return { data: null, error: { message: "row-level security" } }; STORE[path] = blob.size || 1; return { data: { path }, error: null }; },
      async createSignedUrl(path) { return STORE[path] ? { data: { signedUrl: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='10' height='10'><rect width='10' height='10' fill='%23f472b6'/></svg>" }, error: null } : { data: null, error: { message: "not found" } }; },
      async remove(paths) { paths.forEach(p => delete STORE[p]); return { data: null, error: null }; },
    }),
  };
  window.supabase = {
    createClient: (url, key, opts) => {
      const persist = !(opts && opts.auth && opts.auth.persistSession === false);
      return { from: t => new Q(t), auth: makeAuth(persist), rpc, storage };
    },
  };
})();
