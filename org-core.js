// Logic for "Your org": version reading, matching, CSV, storage shape, text output.
// Plain JS with no UI, so it can be tested on its own.
window.VEX_ORG = (function () {
  const LIST = window.VEX_KEV;

  // ── versions ────────────────────────────────────────────────
  // A version becomes a list of numbers. If fewer numbers were given than the
  // product needs ("7.4" for FortiOS), it stands for every release under it.
  const cmp = (a, b) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const d = (a[i] || 0) - (b[i] || 0);
      if (d) return d < 0 ? -1 : 1;
    }
    return 0;
  };
  const nums = (s) => s.split('.').map(Number);
  const bump = (c) => [...c.slice(0, -1), c[c.length - 1] + 1];
  const got = (c, need) => ({ c, partial: c.length < need });
  const hold = (why) => ({ hold: why });
  const UNREADABLE = 'VEX can\'t read this version.';

  // trailing build and date notes: "7.4.2 build2571 (GA)", "23.9.7 (Build 8804)"
  const trim = (s) => s.toLowerCase().trim().replace(/[\s,(]*build[\s:]*[\d.]+\)?(\s*\(ga\))?.*$/, '').trim();
  const dotted = (s) => {
    const m = /^(?:version|ver\.?|release|v)?\s*(\d{1,9}(?:\.\d{1,9}){0,5})(?:\.[x*])?$/.exec(s);
    return m ? nums(m[1]) : null;
  };
  const dots = (need) => (s) => {
    const c = dotted(trim(s));
    return c ? got(c, need) : null;
  };

  // Cumulative updates and the build they start at. A CU says nothing about security updates on top.
  const EXCHANGE_CU = {
    '2013-23': [15, 0, 1497],
    '2016-18': [15, 1, 2106], '2016-19': [15, 1, 2176], '2016-20': [15, 1, 2242], '2016-21': [15, 1, 2308], '2016-22': [15, 1, 2375], '2016-23': [15, 1, 2507],
    '2019-7': [15, 2, 721], '2019-8': [15, 2, 792], '2019-9': [15, 2, 858], '2019-10': [15, 2, 922], '2019-11': [15, 2, 986], '2019-12': [15, 2, 1118], '2019-13': [15, 2, 1258], '2019-14': [15, 2, 1544], '2019-15': [15, 2, 1748],
  };
  const LETTER = (l) => l.charCodeAt(0) - 96;

  const SCHEMES = {
    dots: dots(3),
    dots4: dots(4),
    log4j: (s) => dots(3)(s.toLowerCase().replace(/^log4j2?(-core)?[\s_-]*/, '').replace(/\.jar$/, '')),
    // 15.0.1 and 2023.0.1 are the same MOVEit release
    moveit: (s) => {
      const v = dots(3)(s);
      const year = v && { 11: 2019, 12: 2020, 13: 2021, 14: 2022, 15: 2023, 16: 2024, 17: 2025 }[v.c[0]];
      return year ? { ...v, c: [year, ...v.c.slice(1)] } : v;
    },
    exchange: (s, product = '') => {
      const t = s.toLowerCase().trim();
      let m = /^(?:version\s*)?15\.(\d+)\s*\(build\s*(\d+)\.(\d+)\)$/.exec(t); // as Get-ExchangeServer prints it
      if (m) return got([15, +m[1], +m[2], +m[3]], 4);
      const c = dotted(t);
      if (c && c[0] < 100) return got(c, 4);
      m = /^(?:(2013|2016|2019)\s*)?(?:cu|cumulative update)\s*(\d+)$/.exec(t);
      const year = m && (m[1] || (/\b(2013|2016|2019)\b/.exec(product) || [])[1]);
      const base = year && EXCHANGE_CU[`${year}-${+m[2]}`];
      return base ? got(base, 4) : null;
    },
    netscaler: (s) => {
      const t = s.toLowerCase().trim();
      if (/fips|ndcpp/.test(t)) return hold('FIPS and NDcPP builds use their own numbering, which this list does not cover.');
      const m = /^(?:netscaler\s*)?(?:ns)?\s*(\d+\.\d+)(?:(?:\s*[-:.,]\s*|\s+)(?:build[\s-]*)?(\d+)(?:\.(\d+))?(?:\.nc)?(?:,.*)?)?$/.exec(t);
      if (!m) return null;
      const c = [...nums(m[1]), ...[m[2], m[3]].filter(x => x !== undefined).map(Number)];
      if (c[0] === 13 && c[1] === 1 && c[2] === 37) return hold('Build 13.1-37 is used by the FIPS line, which this list does not cover.');
      return got(c, 4);
    },
    ivanti: (s) => {
      const m = /^(?:v|version\s*|ics\s*)?(\d+\.\d+(?:\.\d+){0,2})(?:\s*r\s*(\d+(?:\.\d+){0,2}))?$/.exec(trim(s));
      return m ? got(nums(m[1] + (m[2] ? '.' + m[2] : '')), 3) : null;
    },
    openssh: (s) => {
      const m = /^(?:openssh[_\s-]*)?v?(\d+\.\d+)(?:\.\d+)?(?:\s*p(\d+))?$/.exec(s.toLowerCase().trim());
      // portable releases start at p1, so "9.8" can't mean anything older than 9.8p1
      return m ? { ...got([...nums(m[1]), ...(m[2] ? [+m[2]] : [])], 3), ...(m[2] ? {} : { lo: [...nums(m[1]), 1] }) } : null;
    },
    vcenter: (s) => {
      const t = trim(s).replace(/[\s-]+$/, '');
      let m = /^v?(\d+)\.(\d+)\s*(?:u|update)\s*(\d+)\s*([a-z])?$/.exec(t);
      if (m) return got([+m[1], +m[2], +m[3], ...(m[4] ? [LETTER(m[4])] : [])], 4);
      const c = dotted(t);
      // before 9.0 the fourth number is not the update letter, so stop at the update
      return c && got(c[0] < 9 ? c.slice(0, 3) : c, 4);
    },
    esxi: (s) => {
      const t = s.toLowerCase().trim();
      const v = /^(?:vmware\s*)?(?:esxi?\s*)?v?(\d+)\.(\d+)/.exec(t);
      if (!v) return null;
      const rest = t.slice(v[0].length);
      if (!/^(\.\d+)*[\s,(-]*((u|update)\s*\d+\s*[a-z]?)?[\s,(-]*(build)?[\s:-]*(\d+)?\)?$/.test(rest)) return null;
      const b = /(?:^|[^\d.])(\d{7,9})\)?$/.exec(rest) || /build[\s:-]*(\d+)\)?$/.exec(rest);
      return got([+v[1], +v[2], ...(b ? [+b[1]] : [])], 3);
    },
    panos: (s) => {
      const m = /^(?:pan-?os\s*)?v?(\d+(?:\.\d+){1,2})(?:-?h(\d+))?$/.exec(s.toLowerCase().trim());
      if (!m) return null;
      const c = nums(m[1]);
      return c.length < 3 && m[2] ? null : got([...c, ...(m[2] ? [+m[2]] : [])], 3);
    },
  };

  const DISTRO = /ubuntu|debian|[+~-]deb|\.el\d|\.fc\d|amzn|rhel|centos|suse|alpine|-r\d+$|-\d+(\.\d+)*ubuntu|^\d+:/i;

  function readVersion(product, text, productText) {
    const raw = String(text || '').trim();
    if (!raw || /^(\?+|n\/?a|none|unknown|not sure|tbd|-+)$/i.test(raw)) return hold('No version was given.');
    const read = SCHEMES[product.scheme];
    if (DISTRO.test(raw)) {
      // keep the upstream part: "1:9.2p1-2+deb12u3" → "9.2p1"
      const up = /(\d+(?:\.\d+)+(?:p\d+)?)/.exec(raw.replace(/^\d+:/, ''));
      const v = up && read(up[1], productText);
      return v && v.c ? { ...v, distro: true, glibc: !/alpine|-r\d+$/i.test(raw) } : hold(UNREADABLE);
    }
    return read(raw, productText) || hold(UNREADABLE);
  }

  // ── matching ────────────────────────────────────────────────
  const byId = Object.fromEntries(LIST.products.map(p => [p.id, p]));
  const parseRange = (product, text) => {
    const [from, below] = text.split(' < ');
    const at = (t) => (t === '0' ? [0] : SCHEMES[product.scheme](t).c);
    return { text, from: at(from), below: at(below), label: from === '0' ? `before ${below}` : `from ${from.replace(/-0\.0$| build 0$/, '')} up to, but not including, ${below}` };
  };
  const RULES = LIST.cves.flatMap(cve => Object.entries(cve.affects).map(([pid, a]) => ({
    cve, pid, a,
    in: a.in.map(r => parseRange(byId[pid], r)),
    maybe: (a.maybe || []).map(r => parseRange(byId[pid], r)),
  })));

  const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9.]+/g, ' ').trim();
  function findProduct(text) {
    const t = clean(text);
    if (!t) return null;
    // "Apache 2.4" or "OpenSSH 9.6p1" typed as the product
    const bare = t.replace(/\s+v?\d+(\.\d+)+\S*$/, '');
    return LIST.products.find(p => [t, bare].some(x => p.is.test(x)) && !p.not.test(t)) || null;
  }

  // → null (outside the listed ranges) or { verdict: 'affected' | 'check', why }
  function judge(rule, v, shown) {
    const lo = v.lo || v.c;
    const hi = v.partial ? bump(v.c) : null;
    const inside = (r) => cmp(r.from, lo) <= 0 && (hi ? cmp(hi, r.below) <= 0 : cmp(lo, r.below) < 0);
    const touches = (r) => cmp(lo, r.below) < 0 && (hi ? cmp(hi, r.from) > 0 : cmp(r.from, lo) <= 0);
    const check = (why) => ({ verdict: 'check', why });
    const { a } = rule;

    if (a.musl && v.glibc) return null; // the package name shows a glibc distribution
    if (rule.maybe.some(touches)) return check(a.maybeWhy);
    const hit = rule.in.find(inside);
    if (hit) {
      if (a.only) return check(a.only);
      if (v.distro) return check(`"${shown}" looks like a Linux distribution package. The upstream version is in the affected range (${hit.label}), but distributions often fix a CVE without changing that number.`);
      if (a.point && v.c.length > 3 && v.c[3] > 0) return check(`"${shown}" is in the affected range (${hit.label}), but it has a hotfix or point release that may already include the fix.`);
      return { verdict: 'affected', why: `Version "${shown}" is in the affected range: ${hit.label}.` };
    }
    const near = rule.in.find(touches);
    if (near) return a.only ? check(a.only) : check(`"${shown}" is not exact enough. Some releases it could mean are affected (${near.label}).`);
    if (a.older === 'check' && rule.in.every(r => cmp(lo, r.from) < 0)) return check(`"${shown}" is older than the versions the CVE record lists. It may be past support and still affected.`);
    return null;
  }

  const sevOf = (n) => (n >= 9 ? 'CRIT' : n >= 7 ? 'HIGH' : n >= 4 ? 'MED' : 'LOW');
  const nvd = (id) => `https://nvd.nist.gov/vuln/detail/${id}`;
  const STATUSES = ['open', 'triaged', 'fixed', 'cleared'];
  const VERDICT_WORD = { affected: 'Affected version', check: 'Check this' };
  const STATUS_TEXT = { open: 'Open', triaged: 'Triaged', fixed: 'Fixed', cleared: 'Not affected' };
  const EXPOSURE_WORD = { yes: 'Internet exposed', no: 'Internal', unknown: 'Exposure not known' };
  const isClosed = (f) => f.status === 'fixed' || f.status === 'cleared';
  const stampOf = (a) => `${a.product}|${a.version}`;

  function assetMatches(asset) {
    const product = findProduct(asset.product);
    if (!product) return { product: null, hits: [] };
    const rules = RULES.filter(r => r.pid === product.id);
    const v = readVersion(product, asset.version, asset.product);
    if (v.hold) return { product, version: v, hits: [{ key: 'version', cves: rules.map(r => r.cve), verdict: 'check', why: v.hold }] };
    const shown = asset.version.trim();
    return {
      product, version: v,
      hits: rules.map(r => ({ r, j: judge(r, v, shown) })).filter(x => x.j)
        .map(({ r, j }) => ({ key: r.cve.id, cves: [r.cve], ...j })),
    };
  }

  const EXPO_RANK = { yes: 0, unknown: 1, no: 2 };
  function findings(data) {
    const out = [];
    for (const asset of data.assets) {
      const { product, hits } = assetMatches(asset);
      for (const h of hits) {
        const id = `${asset.id}:${h.key}`;
        const t = data.track[id] || {};
        // "fixed" and "not affected" were said about one version. If that changed and it still matches, it is open again.
        const stale = (t.status === 'fixed' || t.status === 'cleared') && t.of !== stampOf(asset);
        const cves = [...h.cves].sort((a, b) => !!b.kev - !!a.kev || b.epss - a.epss);
        const cvss = Math.max(...cves.map(c => c.cvss));
        out.push({
          id, asset, product, cves, verdict: h.verdict, why: h.why, noVersion: h.key === 'version',
          title: h.key === 'version' ? `${product.name}: version needed` : cves[0].name,
          kev: cves.some(c => c.kev), epss: Math.max(...cves.map(c => c.epss)), cvss, sev: sevOf(cvss),
          status: stale ? 'open' : t.status || 'open',
          owner: t.owner !== undefined ? t.owner : asset.owner, due: t.due || '',
        });
      }
    }
    return out.sort((a, b) =>
      isClosed(a) - isClosed(b) || b.kev - a.kev || EXPO_RANK[a.asset.exposed] - EXPO_RANK[b.asset.exposed] ||
      b.epss - a.epss || (a.verdict > b.verdict) - (a.verdict < b.verdict) || a.asset.host.localeCompare(b.asset.host));
  }

  // ── CSV ─────────────────────────────────────────────────────
  function parseTable(text) {
    const s = String(text).replace(/^\uFEFF/, '');
    const first = s.split(/\r?\n/).find(l => l.trim()) || '';
    const count = (ch) => first.split(ch).length;
    const sep = ['\t', ';', ','].reduce((best, ch) => (count(ch) > count(best) ? ch : best), ',');
    const rows = []; let row = [], cell = '', quoted = false, line = 1, start = 1;
    const endRow = () => { row.push(cell); if (row.some(c => c.trim())) rows.push({ line: start, cells: row.map(c => c.trim()) }); row = []; cell = ''; };
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '\n') line++;
      if (quoted) {
        if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
        else cell += ch;
      } else if (ch === '"' && !cell.trim()) { quoted = true; cell = ''; }
      else if (ch === sep) { row.push(cell); cell = ''; }
      else if (ch === '\n') { endRow(); start = line; }
      else if (ch !== '\r') cell += ch;
    }
    endRow();
    return { rows, unclosed: quoted };
  }

  const HEADERS = {
    host: /^(host ?name|host|server|asset|asset name|device|device name|name|machine|system|fqdn)$/,
    product: /^(product|software|application|app|product name|service)$/,
    version: /^(version|product version|software version|ver|build|release)$/,
    owner: /^(owner|team|owned by|contact|responsible|owner team)$/,
    exposed: /^(internet exposed|internet exposed yes no|exposed|internet facing|public|external|exposure|exposed to internet)$/,
  };
  const FIELDS = Object.keys(HEADERS);
  const toExposure = (s) => {
    const t = clean(s);
    if (/^(y|yes|true|1|exposed|internet exposed|public|external|internet facing)$/.test(t)) return 'yes';
    if (/^(n|no|false|0|internal|private|not exposed)$/.test(t)) return 'no';
    return 'unknown';
  };
  const cut = (s, n = 200) => String(s === null || s === undefined ? '' : s).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
  const newId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const MAX_ROWS = 5000;

  function readInventory(text) {
    const { rows, unclosed } = parseTable(text);
    const problems = [];
    if (unclosed) problems.push('A quotation mark is never closed, so some rows may have been joined.');
    if (!rows.length) return { assets: [], problems, noHeader: false, examples: 0 };
    const names = rows[0].cells.map(clean);
    const at = {};
    FIELDS.forEach(f => { const i = names.findIndex(n => HEADERS[f].test(n)); if (i >= 0) at[f] = i; });
    const hasHeader = at.host !== undefined && at.product !== undefined;
    if (!hasHeader) {
      // part of a header is a mistake to report, not a row of data
      if (Object.keys(at).length >= 2) {
        const missing = at.host === undefined ? 'hostname' : 'product';
        return { assets: [], problems: [`The header row has no ${missing} column. VEX needs hostname and product.`], noHeader: false, examples: 0 };
      }
      FIELDS.forEach((f, i) => { at[f] = i; });
    }
    const assets = []; let examples = 0;
    rows.slice(hasHeader ? 1 : 0).forEach(({ line, cells }) => {
      const get = (f) => cut(cells[at[f]]);
      const a = { host: get('host'), product: get('product'), version: get('version'), owner: get('owner'), exposed: toExposure(cells[at.exposed]) };
      if (/^example-/i.test(a.host)) { examples++; return; }
      if (!a.host || !a.product) { problems.push(`Line ${line} skipped: no ${a.host ? 'product' : 'hostname'}.`); return; }
      if (assets.length >= MAX_ROWS) { if (assets.length === MAX_ROWS) problems.push(`Only the first ${MAX_ROWS} rows are read.`); return; }
      const said = cut(cells[at.exposed]);
      if (said && a.exposed === 'unknown' && !/^(unknown|not sure|\?+)$/i.test(said)) problems.push(`Line ${line}: "${said}" is not yes or no, so exposure is set to not known.`);
      assets.push(a);
    });
    return { assets, problems, noHeader: !hasHeader, examples };
  }

  // Same host and product means the same asset, so its status, owner and due dates survive a new import.
  const sameAs = (a) => `${a.host.toLowerCase()}|${(findProduct(a.product) || { id: clean(a.product) }).id}`;
  function mergeAssets(current, incoming, replace) {
    const pool = current.map(a => ({ a, used: false }));
    const group = (list, key) => list.reduce((m, x) => m.set(key(x), [...(m.get(key(x)) || []), x]), new Map());
    const byKey = group(pool, p => sameAs(p.a));
    const rows = incoming.map(row => ({ row, key: sameAs(row) }));
    const count = new Map();
    rows.forEach(({ key }) => count.set(key, (count.get(key) || 0) + 1));
    let added = 0, updated = 0;
    const next = [];
    const seen = new Set();
    rows.forEach(({ row, key }) => {
      const exact = `${key}|${row.version.toLowerCase()}`;
      if (seen.has(exact)) return;
      seen.add(exact);
      const twins = (byKey.get(key) || []).filter(p => !p.used);
      const old = twins.find(p => p.a.version === row.version) || (count.get(key) === 1 && twins.length === 1 ? twins[0] : null);
      if (old) { old.used = true; old.a = { ...row, id: old.a.id }; updated++; next.push(old.a); }
      else { added++; next.push({ ...row, id: newId() }); }
    });
    const usedIds = new Set(next.map(a => a.id));
    const kept = pool.map(p => p.a);
    const had = new Set(kept.map(a => a.id));
    const assets = replace ? next : [...kept, ...next.filter(a => !had.has(a.id))];
    return { assets, added, updated, removed: replace ? current.filter(a => !usedIds.has(a.id)).length : 0 };
  }

  // A leading = + - @ can run as a formula when the file is opened in a spreadsheet.
  const csvCell = (v) => {
    let s = String(v === null || v === undefined ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const toCsv = (rows) => '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

  const TEMPLATE = toCsv([
    ['hostname', 'product', 'version', 'owner', 'internet_exposed'],
    ['example-fw-01', 'FortiOS', '7.4.2', 'netsec', 'yes'],
    ['example-wiki-01', 'Confluence', '8.5.3', 'it-apps', 'no'],
    ['example-mail-01', 'Exchange Server 2019', 'CU15', 'it-mail', 'yes'],
  ]);

  const findingsCsv = (list) => toCsv([
    ['order', 'match', 'cve', 'name', 'hostname', 'product', 'version', 'internet_exposed', 'on_cisa_kev', 'kev_added', 'epss', 'cvss', 'owner', 'status', 'due', 'why_it_matched', 'what_to_do', 'nvd', 'list_date'],
    ...list.map((f, i) => [
      i + 1, VERDICT_WORD[f.verdict], f.cves.map(c => c.id).join(' '), f.title, f.asset.host, f.asset.product, f.asset.version, f.asset.exposed,
      f.kev ? 'yes' : 'no', f.noVersion ? '' : f.cves[0].kev || '', f.noVersion ? '' : f.epss, f.noVersion ? '' : f.cvss, f.owner, STATUS_TEXT[f.status], f.due,
      f.why, todo(f), f.cves.map(c => nvd(c.id)).join(' '), LIST.asOf,
    ]),
  ]);
  const inventoryCsv = (assets) => toCsv([
    ['hostname', 'product', 'version', 'owner', 'internet_exposed'],
    ...assets.map(a => [a.host, a.product, a.version, a.owner, a.exposed]),
  ]);

  const todo = (f) => (f.noVersion
    ? `Find the exact version on ${f.asset.host} and add it to the inventory. VEX will then compare it with ${f.cves.length === 1 ? 'the one CVE' : `all ${f.cves.length} CVEs`} listed for this product.`
    : f.cves[0].fix);

  // ── dates and text ──────────────────────────────────────────
  const two = (n) => String(n).padStart(2, '0');
  const isoDay = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const niceDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
  const inDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return isoDay(d); };
  const pct = (n) => (n >= 0.995 ? 'over 99%' : n < 0.01 ? 'under 1%' : `${Math.round(n * 100)}%`);

  function summary(data, list, { limit = 5, now = new Date() } = {}) {
    const open = list.filter(f => !isClosed(f));
    const n = (v) => open.filter(f => f.verdict === v).length;
    const uncovered = data.assets.filter(a => !findProduct(a.product)).length;
    const lines = [
      `VEX on-call summary: ${data.org.name || 'Your org'}`,
      `On call: ${data.org.oncall || 'not set'}`,
      `${niceDay(isoDay(now))}, ${two(now.getHours())}:${two(now.getMinutes())}`,
      '',
      `To do: ${n('affected')} with an affected version, ${n('check')} to check. Assets in the inventory: ${data.assets.length}.`,
    ];
    open.slice(0, limit).forEach((f, i) => {
      const facts = [f.kev ? 'on CISA KEV' : 'not on CISA KEV', EXPOSURE_WORD[f.asset.exposed].toLowerCase(), !f.noVersion && `EPSS ${pct(f.epss)}`].filter(Boolean).join(', ');
      const late = f.due && f.due < isoDay(now) ? ' (overdue)' : '';
      lines.push('',
        `${i + 1}. ${f.asset.host}: ${f.noVersion ? f.title : `${f.cves[0].id} ${f.title}`}`,
        `   ${VERDICT_WORD[f.verdict]}. ${f.asset.product}${f.asset.version ? ` ${f.asset.version}` : ', no version'}. ${facts[0].toUpperCase() + facts.slice(1)}.`,
        `   Owner: ${f.owner || 'none'}. Status: ${STATUS_TEXT[f.status].toLowerCase()}. Due: ${f.due ? niceDay(f.due) + late : 'not set'}.`,
        `   Do: ${todo(f)}`);
      if (!f.noVersion) lines.push(`   ${nvd(f.cves[0].id)}`);
    });
    if (open.length > limit) lines.push('', `Plus ${open.length - limit} more in VEX.`);
    lines.push('');
    if (uncovered) lines.push(`Products this list does not cover: ${uncovered} of ${data.assets.length} assets.`);
    lines.push(`Based on a typed-in inventory and a built-in list of ${LIST.cves.length} CVEs dated ${niceDay(LIST.asOf)}. Not a scan. No match does not mean safe.`);
    return lines.join('\n');
  }

  // ── saved data ──────────────────────────────────────────────
  const KEY = 'vex.org.v1';
  const empty = () => ({ v: 1, mode: 'sample', org: { name: '', oncall: '' }, assets: [], track: {} });
  const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s)) && new Date(s).toISOString().slice(0, 10) === s;

  // Anything read back, from storage or a backup file, is rebuilt field by field.
  function tidy(raw) {
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.assets) || !raw.org || typeof raw.org !== 'object') return null;
    const d = empty();
    d.mode = raw.mode === 'org' ? 'org' : 'sample';
    d.org = { name: cut(raw.org.name, 80), oncall: cut(raw.org.oncall, 80) };
    const ids = new Set();
    raw.assets.forEach(a => {
      if (!a || typeof a !== 'object') return;
      const x = { id: /^[\w-]{1,40}$/.test(a.id) && !ids.has(a.id) ? a.id : newId(), host: cut(a.host), product: cut(a.product), version: cut(a.version), owner: cut(a.owner), exposed: ['yes', 'no'].includes(a.exposed) ? a.exposed : 'unknown' };
      if (!x.host || !x.product) return;
      ids.add(x.id); d.assets.push(x);
    });
    Object.entries(raw.track && typeof raw.track === 'object' ? raw.track : {}).forEach(([k, t]) => {
      if (!t || typeof t !== 'object' || !ids.has(k.split(':')[0])) return;
      const x = {};
      if (STATUSES.includes(t.status)) x.status = t.status;
      if (typeof t.owner === 'string') x.owner = cut(t.owner);
      if (typeof t.due === 'string' && isDay(t.due)) x.due = t.due;
      if (typeof t.of === 'string') x.of = t.of.slice(0, 500);
      d.track[k] = x;
    });
    return d;
  }
  const backup = (data, now = new Date()) => JSON.stringify({ app: 'vex', saved: now.toISOString(), ...data }, null, 2);
  function restore(text) {
    let raw;
    try { raw = JSON.parse(text); } catch (e) { return null; }
    return raw && raw.app === 'vex' ? tidy(raw) : null;
  }

  return {
    findProduct, readVersion, assetMatches, findings, isClosed, stampOf, sevOf, nvd, todo, pct,
    readInventory, mergeAssets, TEMPLATE, findingsCsv, inventoryCsv,
    summary, isoDay, niceDay, inDays, isDay,
    KEY, empty, tidy, backup, restore, newId, cut,
    VERDICT_WORD, STATUS_TEXT, STATUSES, EXPOSURE_WORD, MAX_ROWS,
  };
})();
