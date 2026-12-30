// VEX screens: Scan, Findings, Finding detail, Assets, You

// ============================================================
// SCAN
// ============================================================
const TICK_WORD = { ok: 'Clean', scanning: 'Scanning', pending: 'Queued' };

function ScanScreen({ scan, onStart, onPause, recentScans, openFindings, notBuilt }) {
  const pct = (scan.scanned / scan.total) * 100;
  const eta = Math.max(0, Math.round((scan.total - scan.scanned) * 1.4));
  const clock = `${Math.floor(eta / 60)}:${String(eta % 60).padStart(2, '0')}`;

  return (
    <div className="scroll">
      <header className="head">
        <h1>Scan</h1>
        <p>Prod perimeter, us-east-1</p>
      </header>

      <div className="scan-state">
        <span>{scan.running ? 'Running' : 'Paused'}</span>
        <span className="dim">{scan.running ? `${clock} left` : ''}</span>
      </div>
      <p className="count"><b>{scan.scanned}</b>of {scan.total} assets scanned</p>
      <div className="progress"><b style={{ width: `${pct}%` }}/></div>
      <p className="tally">
        <span><b>{scan.vulns}</b> vulns found</span>
        <span><b className="crit">{scan.crit}</b> critical</span>
      </p>

      <div className="ticker">
        {scan.ticker.slice(0, 5).map((t, i) => {
          const [sev, cve] = t.state === 'hit' ? t.hit.split(/\s+/) : [];
          return (
            <div key={i} data-state={t.state}>
              <span className="host">{t.host}</span>
              {t.state === 'hit'
                ? <span className={'res ' + (sev === 'CRIT' ? 'crit' : 'high')} title={SEV_WORD[sev]}>{cve}</span>
                : <span className="res">{TICK_WORD[t.state]}</span>}
            </div>
          );
        })}
      </div>

      <div className="actions">
        {scan.running
          ? <button type="button" className="btn" onClick={onPause}>Pause scan</button>
          : <button type="button" className="btn btn-primary" onClick={onStart}>Resume scan</button>}
        <button type="button" className="btn" onClick={openFindings}>View findings</button>
      </div>

      <Section title="Scope">
        <p className="prose">184 assets in 10.20.0.0/16, TCP top-1000 plus plugins</p>
      </Section>

      <Section title="Recent scans">
        <ul className="list">
          {recentScans.slice(1).map((s) => {
            const [name, detail] = splitName(s.label);
            return (
              <li key={s.id} className="item">
                <div className="main">
                  <div className="name">{name}{detail && `, ${detail}`}</div>
                  <div className="sub">{plural(s.assets, 'asset')}, {plural(s.vulns, 'vuln')}</div>
                </div>
                <div className="end">{s.when}</div>
              </li>
            );
          })}
        </ul>
      </Section>
      <button type="button" className="btn" style={{ width: '100%', marginTop: 20 }} onClick={notBuilt}>New scan profile</button>
    </div>
  );
}

// ============================================================
// FINDINGS
// ============================================================
function Search({ value, onChange, placeholder }) {
  return (
    <div className="search">
      <Icon name="search" size={18}/>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}/>
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange('')}><Icon name="close" size={16}/></button>
      )}
    </div>
  );
}

function FindingsScreen({ findings, openFinding }) {
  const [query, setQuery] = React.useState('');
  const [filters, setFilters] = React.useState({
    sev: 'all', exploit: false, exposed: false, asset: 'all',
  });
  const pick = (key, val) => setFilters(f => ({ ...f, [key]: f[key] === val ? 'all' : val }));
  const flip = (key) => setFilters(f => ({ ...f, [key]: !f[key] }));

  const filtered = findings.filter(f => {
    if (query) {
      const q = query.toLowerCase();
      if (!f.cve.toLowerCase().includes(q) &&
          !f.name.toLowerCase().includes(q) &&
          !f.cpe.toLowerCase().includes(q) &&
          !f.assets.some(a => a.host.toLowerCase().includes(q))) return false;
    }
    if (filters.sev !== 'all' && f.severity !== filters.sev) return false;
    if (filters.exploit && !f.publicExploit) return false;
    if (filters.exposed && !f.exposed) return false;
    if (filters.asset !== 'all' && f.assetType !== filters.asset) return false;
    return true;
  });

  const counts = {
    crit: findings.filter(f => f.severity === 'CRIT' && f.status !== 'fixed').length,
    high: findings.filter(f => f.severity === 'HIGH' && f.status !== 'fixed').length,
    open: findings.filter(f => f.status === 'open').length,
  };

  return (
    <div className="scroll">
      <header className="head">
        <h1>Findings</h1>
        <p>{counts.crit} critical, {counts.high} high, {counts.open} open</p>
      </header>

      <Search value={query} onChange={setQuery} placeholder="Search CVE, host or CPE"/>

      <div className="chips" role="group" aria-label="Filter findings">
        <Chip on={filters.sev === 'CRIT'} onClick={() => pick('sev', 'CRIT')}>Critical</Chip>
        <Chip on={filters.sev === 'HIGH'} onClick={() => pick('sev', 'HIGH')}>High</Chip>
        <Chip on={filters.exploit} onClick={() => flip('exploit')}>Has exploit</Chip>
        <Chip on={filters.exposed} onClick={() => flip('exposed')}>Internet-exposed</Chip>
        <Chip on={filters.asset === 'web'} onClick={() => pick('asset', 'web')}>Web</Chip>
        <Chip on={filters.asset === 'vpn'} onClick={() => pick('asset', 'vpn')}>VPN</Chip>
        <Chip on={filters.asset === 'host'} onClick={() => pick('asset', 'host')}>Host</Chip>
      </div>

      {filtered.length === 0
        ? <p className="dim" style={{ padding: '32px 0', textAlign: 'center' }}>No findings match. Clear a filter to see more.</p>
        : <div className="list">{filtered.map(f => <FindingRow key={f.id} f={f} onClick={() => openFinding(f.id)}/>)}</div>}
    </div>
  );
}

function FindingRow({ f, onClick }) {
  const [name, detail] = splitName(f.name);
  const signals = [f.kev && 'KEV', f.publicExploit && 'Exploit', f.exposed && 'Exposed'].filter(Boolean).join(', ');
  return (
    <button type="button" className="item finding" onClick={onClick}>
      <div className="main">
        <div className="name">{name}</div>
        <div className="sub">{detail}</div>
        <div className="meta">{f.cve}, {plural(f.assetCount, 'asset')}, {relAge(f.age)}</div>
        <div className="signals"><Status st={f.status}/>{signals && `, ${signals}`}</div>
      </div>
      <Score sev={f.severity} score={f.cvss}/>
    </button>
  );
}

// ============================================================
// FINDING DETAIL
// ============================================================
function FindingDetail({ finding, onClose, onAction, statusOverride, assignment, onAssignment }) {
  const [tab, setTab] = React.useState('evidence');
  const f = finding;
  const status = statusOverride || f.status;
  const [name, detail] = splitName(f.name);

  return (
    <div className="sheet">
      <div className="sheet-head">
        <button type="button" className="back" onClick={onClose} autoFocus><Icon name="back" size={20}/>Back</button>
        <h1>{name}</h1>
        <p>{detail}</p>
        <p>{f.cve}, {f.id}</p>
        <dl className="facts">
          <div><dt>Severity</dt><dd className={f.severity === 'CRIT' ? 'crit' : 'high'}>{f.cvss.toFixed(1)} {SEV_WORD[f.severity]}</dd></div>
          <div><dt>Status</dt><dd><Status st={status}/></dd></div>
          <div><dt>Reach</dt><dd>{f.exposed ? 'Exposed' : 'Internal'}</dd></div>
        </dl>
      </div>

      <div className="tabs" role="tablist">
        {['evidence', 'impact', 'fix'].map(k => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {k[0].toUpperCase() + k.slice(1)}
          </button>
        ))}
      </div>

      <div className="scroll" key={tab} role="tabpanel">
        {tab === 'evidence' && <EvidenceTab f={f}/>}
        {tab === 'impact' && <ImpactTab f={f}/>}
        {tab === 'fix' && <FixTab f={f} assignment={assignment} onAssignment={onAssignment}/>}
      </div>

      <div className="sheet-foot">
        {status === 'open' && <button type="button" className="btn" onClick={() => onAction('triage', f.id)}>Mark triaged</button>}
        {status === 'triaged' && <button type="button" className="btn" onClick={() => onAction('open', f.id)}>Re-open</button>}
        <button type="button" className="btn btn-primary" onClick={() => onAction('assign', f.id)}>Assign</button>
      </div>
    </div>
  );
}

function EvidenceTab({ f }) {
  // fixed once per view, so the sample output doesn't flicker while the scan ticks
  const stamp = React.useMemo(() => {
    const d = new Date();
    const two = (n) => String(n).padStart(2, '0');
    return `2025-${two(d.getMonth() + 1)}-${two(d.getDate())}T14:03:${two(Math.floor(Math.random() * 60))}Z`;
  }, [f.id]);

  return (
    <>
      <h2 className="h" style={{ marginBottom: 14 }}>{plural(f.assets.length, 'affected host')}</h2>
      {f.assets.map((a, i) => (
        <div className="host" key={i}>
          <div className="name">{a.host}</div>
          <div className="sub">Port {a.port}, {a.version}</div>
          <div className="code">{a.evidence}</div>
        </div>
      ))}

      <Section title="Raw scan output">
        <div className="code">{
`vex-scanner v4.2.1  plugin: ${f.cve}
> target  ${f.assets[0].host}:${f.assets[0].port}
> cpe     ${f.cpe}
> cvss    ${f.cvss}  (${f.vector})
> probe   send crafted payload, await callback
> result  ${f.assets[0].evidence}
> verdict VULNERABLE  confidence: HIGH
> ts      ${stamp}`
        }</div>
      </Section>
    </>
  );
}

const CWE_WORD = {
  'CWE-502': 'Deserialization of untrusted data',
  'CWE-77':  'Command injection',
  'CWE-89':  'SQL injection',
  'CWE-294': 'Authentication bypass by capture-replay',
  'CWE-506': 'Embedded malicious code',
};

function ImpactTab({ f }) {
  const epssPct = Math.round(f.epss * 100);
  return (
    <>
      <h2 className="h">Plain English</h2>
      <p className="prose">{f.impact}</p>

      <Section title="Exploitation signals">
        <div className="epss">
          <p><span className="dim">EPSS probability</span><b>{epssPct}%</b></p>
          <div className="meter"><i style={{ width: `${epssPct}%` }}/></div>
          <small>FIRST EPSS, chance of exploitation in the next 30 days</small>
        </div>
        <dl className="kv">
          <div><dt>CISA KEV</dt><dd>{f.kev ? `Listed, added ${f.kevAdded}` : 'Not listed'}</dd></div>
          <div><dt>Public exploit</dt><dd>{f.publicExploit ? 'Available' : 'None known'}</dd></div>
          <div><dt>Observed in wild</dt><dd>{f.inTheWild ? 'Yes' : 'No telemetry'}</dd></div>
          {f.ransomware && <div><dt>Ransomware</dt><dd>{f.ransomware}</dd></div>}
          <div><dt>Weakness</dt><dd>{CWE_WORD[f.cwe]}, {f.cwe}</dd></div>
        </dl>
      </Section>

      <Section title="CVSS vector"><div className="code">{f.vector}</div></Section>
    </>
  );
}

function FixTab({ f, assignment, onAssignment }) {
  return (
    <>
      <h2 className="h">Primary remediation</h2>
      <p className="prose">{f.patch.primary}</p>
      {f.patch.commands.length > 0 && <div className="code">{f.patch.commands.join('\n')}</div>}

      {f.patch.compensating.length > 0 && (
        <Section title="Compensating controls">
          <ul className="bullets">{f.patch.compensating.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </Section>
      )}

      <Section title="Assignment">
        <div className="field">
          <label htmlFor="owner">Owner</label>
          <span className="pick">
            <select id="owner" value={assignment.owner} onChange={(e) => onAssignment({ owner: e.target.value })}>
              <option>platform-edge</option>
              <option>platform-api</option>
              <option>netsec</option>
              <option>it-shared</option>
              <option>devprod</option>
            </select>
            <Icon name="chevron" size={16} style={{ transform: 'rotate(90deg)' }}/>
          </span>
        </div>
        <div className="field">
          <span>Due</span>
          <div className="seg" role="group" aria-label="Due">
            {['24h', '72h', '1w', '30d'].map(d => (
              <Chip key={d} on={assignment.due === d} onClick={() => onAssignment({ due: d })}>{d}</Chip>
            ))}
          </div>
        </div>
      </Section>
    </>
  );
}

// ============================================================
// ASSETS
// ============================================================
function AssetsScreen({ assets }) {
  const [query, setQuery] = React.useState('');
  const filtered = assets.filter(a =>
    !query || a.host.toLowerCase().includes(query.toLowerCase())
        || a.owner.toLowerCase().includes(query.toLowerCase())
  );

  const totals = assets.reduce((acc, a) => ({
    crit: acc.crit + a.vulns.crit,
    high: acc.high + a.vulns.high,
  }), { crit: 0, high: 0 });

  return (
    <div className="scroll">
      <header className="head">
        <h1>Assets</h1>
        <p>{assets.length} scanned, {totals.crit} critical, {totals.high} high</p>
      </header>

      <Search value={query} onChange={setQuery} placeholder="Search host or owner"/>

      {filtered.length === 0
        ? <p className="dim" style={{ padding: '32px 0', textAlign: 'center' }}>No assets match that search.</p>
        : <ul className="list" style={{ marginTop: 8 }}>
            {filtered.map(a => (
              <li key={a.host} className="item">
                <div className="main">
                  <div className="name">{a.host}</div>
                  <div className="sub">{a.os}, {a.owner}</div>
                  <div className="sub">
                    {a.vulns.crit > 0 && <><span className="crit">{a.vulns.crit} critical</span>, </>}
                    {a.vulns.high > 0 && <><span className="high">{a.vulns.high} high</span>, </>}
                    {a.vulns.med} medium
                  </div>
                </div>
                <div className="end">{a.lastScan} ago</div>
              </li>
            ))}
          </ul>}
    </div>
  );
}

// ============================================================
// YOU
// ============================================================
const ALERTS = [
  { k: 'kev',     n: 'KEV catalog hits',           s: 'Page when a new finding maps to CISA KEV' },
  { k: 'exposed', n: 'Internet-exposed criticals', s: 'Page on any critical visible from the public internet' },
  { k: 'exploit', n: 'Public exploit released',    s: 'Notify when a PoC lands for an existing finding' },
  { k: 'all',     n: 'All new findings',           s: 'Noisy, recommended off' },
];
const SCHEDULES = [
  { n: 'Weekly full-org sweep', s: 'Sunday 02:00 UTC, 1,247 assets' },
  { n: 'DMZ rapid sweep',       s: 'Every 6h, 18 assets' },
  { n: 'Corp endpoints',        s: 'Nightly, 3,420 assets' },
  { n: 'New KEV trigger',       s: 'On CISA KEV update, matched scope' },
];
const TOKENS = [
  { n: 'ci-runner-prod', s: 'Created 2024-11, last used 12m ago', scope: 'scans:read' },
  { n: 'siem-bridge',    s: 'Created 2025-02, last used 4m ago',  scope: 'findings:read' },
];

function SwitchRow({ name, sub, on, onClick }) {
  return (
    <button type="button" className="item" role="switch" aria-checked={on} onClick={onClick}>
      <div className="main"><div className="name">{name}</div><div className="sub">{sub}</div></div>
      <span className="toggle"/>
    </button>
  );
}

function YouScreen({ integrations: initialIntegrations, notBuilt }) {
  const [integrations, setIntegrations] = React.useState(initialIntegrations);
  const [alerts, setAlerts] = React.useState({ kev: true, exposed: true, exploit: true, all: false });

  const toggleInt = (id) => setIntegrations(arr => arr.map(i => i.id === id ? { ...i, on: !i.on } : i));
  const toggleAlert = (k) => setAlerts(a => ({ ...a, [k]: !a[k] }));

  return (
    <div className="scroll">
      <header className="head">
        <h1>Nadia Ahmed</h1>
        <p>nadia@acme.io</p>
        <p>On call, sec-oncall primary rotation</p>
      </header>

      <section>
        <h2 className="h">Alerts</h2>
        <div className="list">
          {ALERTS.map(r => <SwitchRow key={r.k} name={r.n} sub={r.s} on={alerts[r.k]} onClick={() => toggleAlert(r.k)}/>)}
        </div>
      </section>

      <Section title="Scheduled scans">
        <ul className="list">
          {SCHEDULES.map(s => (
            <li key={s.n} className="item">
              <div className="main"><div className="name">{s.n}</div><div className="sub">{s.s}</div></div>
              <div className="end">On</div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Integrations">
        <div className="list">
          {integrations.map(i => <SwitchRow key={i.id} name={i.name} sub={`${i.kind}: ${commas(i.detail)}`} on={i.on} onClick={() => toggleInt(i.id)}/>)}
        </div>
      </Section>

      <Section title="API tokens">
        <ul className="list">
          {TOKENS.map(t => (
            <li key={t.n} className="item">
              <div className="main"><div className="name">{t.n}</div><div className="sub">{t.s}</div><div className="sub">{t.scope}</div></div>
            </li>
          ))}
        </ul>
        <button type="button" className="btn" style={{ width: '100%', marginTop: 8 }} onClick={notBuilt}>Create token</button>
      </Section>
    </div>
  );
}

Object.assign(window, { ScanScreen, FindingsScreen, FindingDetail, AssetsScreen, YouScreen });
