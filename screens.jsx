// VEX screens: Scan, Findings, Detail, Assets, You

// ============================================================
// SCAN
// ============================================================
function ScanScreen({ scan, onStart, onPause, recentScans, openFindings }) {
  const pct = scan.running ? (scan.scanned / scan.total) * 100 : 0;
  const eta = scan.running
    ? Math.max(0, Math.round((scan.total - scan.scanned) * 1.4))
    : 0;
  const mins = Math.floor(eta / 60);
  const secs = eta % 60;

  return (
    <div className="scroll">
      <header className="h-bar">
        <div>
          <h1>Scan</h1>
          <div className="sub">{scan.running ? 'live · perimeter sweep' : 'idle'}</div>
        </div>
        <div className="ico-btn"><Icon name="bell" size={18}/></div>
      </header>

      {/* live hero */}
      <div className="scan-hero">
        <div className="between" style={{ marginBottom: 16 }}>
          <div className="center gap-8">
            {scan.running && <span className="ticker-dot"/>}
            <div className="mono t-11" style={{ letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--dim)' }}>
              S-2841 · {scan.running ? 'RUNNING' : 'PAUSED'}
            </div>
          </div>
          <div className="mono t-11 dim" style={{ letterSpacing: '0.08em' }}>
            {scan.running ? `${mins.toString().padStart(2,'0')}:${secs.toString().padStart(2,'0')} eta` : '—'}
          </div>
        </div>

        <div className="t-17 fw-500" style={{ marginBottom: 4 }}>Prod perimeter — us-east-1</div>
        <div className="mono t-11 dim" style={{ letterSpacing: '0.06em', marginBottom: 18 }}>
          184 assets · CIDR 10.20.0.0/16 · TCP top-1000 + plugins
        </div>

        <div className="progress lg" style={{ marginBottom: 14 }}>
          <b style={{ width: `${pct}%` }}/>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14, marginBottom: 18 }}>
          <div className="scan-stat">
            <div className="v">{scan.scanned}<span className="dim t-13">/{scan.total}</span></div>
            <div className="l">scanned</div>
          </div>
          <div className="scan-stat">
            <div className="v accent">{scan.vulns}</div>
            <div className="l">vulns found</div>
          </div>
          <div className="scan-stat">
            <div className="v crit">{scan.crit}</div>
            <div className="l">critical</div>
          </div>
        </div>

        {/* live host ticker */}
        <div style={{
          background: 'var(--bg-2)',
          border: '1px solid var(--border)',
          borderRadius: 8,
          padding: '10px 12px',
          maxHeight: 132, overflow: 'hidden',
        }}>
          {scan.ticker.slice(0, 5).map((t, i) => (
            <div key={i} className="live-list">
              <span className={t.state}>
                {t.state === 'ok' ? '✓' : t.state === 'hit' ? '!' : t.state === 'pending' ? '·' : '↻'}
              </span>
              {t.host}
              {t.state === 'hit' && <span className="hit"> — {t.hit}</span>}
              {t.state === 'pending' && <span className="dimmer"> — queued</span>}
              {t.state === 'scanning' && <span className="dim"> — scanning…</span>}
              {t.state === 'ok' && <span className="dim"> — clean</span>}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          {scan.running ? (
            <button className="btn btn-block" onClick={onPause}>
              <Icon name="pause" size={14}/> Pause scan
            </button>
          ) : (
            <button className="btn btn-primary btn-block" onClick={onStart}>
              <Icon name="play" size={14}/> Resume scan
            </button>
          )}
          <button className="btn" style={{ width: 44, padding: 0 }} onClick={openFindings}>
            <Icon name="arrowR" size={16}/>
          </button>
        </div>
      </div>

      {/* CTA */}
      <div style={{ padding: '20px 16px 8px' }}>
        <button className="btn btn-block" style={{ borderStyle: 'dashed' }}>
          <Icon name="plus" size={16}/> New scan profile
        </button>
      </div>

      {/* Recent */}
      <div className="px-20" style={{ paddingTop: 12 }}>
        <Eyebrow>Recent scans</Eyebrow>
      </div>
      <div style={{ margin: '0 16px' }}>
        <div className="panel">
          <div className="row-list">
            {recentScans.slice(1).map((s) => (
              <div key={s.id} className="row">
                <div className="col" style={{ flex: 1, minWidth: 0, gap: 4 }}>
                  <div className="t-14 fw-500" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.label}</div>
                  <div className="mono t-11 dim" style={{ letterSpacing: '0.04em' }}>
                    {s.id} · {s.assets.toLocaleString()} assets · {s.vulns} vulns
                  </div>
                </div>
                <div className="mono t-11 dim" style={{ letterSpacing: '0.04em', whiteSpace: 'nowrap', flexShrink: 0 }}>{s.when}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ height: 120 }}/>
    </div>
  );
}

// ============================================================
// FINDINGS
// ============================================================
function FindingsScreen({ findings, openFinding }) {
  const [query, setQuery] = React.useState('');
  const [filters, setFilters] = React.useState({
    sev: 'all', exploit: false, exposed: false, asset: 'all',
  });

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
      <header className="h-bar">
        <div>
          <h1>Findings</h1>
          <div className="sub">
            <span className="crit">{counts.crit} CRIT</span> · {counts.high} HIGH · {counts.open} OPEN
          </div>
        </div>
        <div className="ico-btn"><Icon name="filter" size={16}/></div>
      </header>

      <div className="search">
        <Icon name="search" size={16} style={{ color: 'var(--dim)' }}/>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="CVE-2021-44228, hostname, cpe:…"
        />
        {query && (
          <div onClick={() => setQuery('')} style={{ cursor: 'pointer', color: 'var(--dim)' }}>
            <Icon name="close" size={14}/>
          </div>
        )}
      </div>

      <div className="chip-strip">
        <Chip on={filters.sev === 'CRIT'} onClick={() => setFilters(f => ({...f, sev: f.sev === 'CRIT' ? 'all' : 'CRIT'}))}>CRIT</Chip>
        <Chip on={filters.sev === 'HIGH'} onClick={() => setFilters(f => ({...f, sev: f.sev === 'HIGH' ? 'all' : 'HIGH'}))}>HIGH</Chip>
        <Chip on={filters.exploit} onClick={() => setFilters(f => ({...f, exploit: !f.exploit}))}>Has exploit</Chip>
        <Chip on={filters.exposed} onClick={() => setFilters(f => ({...f, exposed: !f.exposed}))}>Internet-exposed</Chip>
        <Chip on={filters.asset === 'web'} onClick={() => setFilters(f => ({...f, asset: f.asset === 'web' ? 'all' : 'web'}))}>Web</Chip>
        <Chip on={filters.asset === 'vpn'} onClick={() => setFilters(f => ({...f, asset: f.asset === 'vpn' ? 'all' : 'vpn'}))}>VPN</Chip>
        <Chip on={filters.asset === 'host'} onClick={() => setFilters(f => ({...f, asset: f.asset === 'host' ? 'all' : 'host'}))}>Host</Chip>
      </div>

      <div style={{ margin: '0 16px 16px' }}>
        <div className="panel">
          {filtered.length === 0 ? (
            <div className="pad-20 dim t-13 mono" style={{ textAlign: 'center' }}>
              no findings match
            </div>
          ) : (
            <div className="row-list">
              {filtered.map(f => (
                <div key={f.id} className="finding-row" onClick={() => openFinding(f.id)}>
                  <span className="status-dot" data-st={f.status}/>
                  <div style={{ minWidth: 0 }}>
                    <div className="stem">{f.cve}</div>
                    <div className="name">{f.name}</div>
                    <div className="meta">
                      <span>{f.assetCount} asset{f.assetCount === 1 ? '' : 's'}</span>
                      <span className="pip"/>
                      <span>{relAge(f.age)}</span>
                      {f.kev && <><span className="pip"/><span className="tag-kev">KEV</span></>}
                      {f.publicExploit && <><span className="pip"/><span className="tag-exploit">EXPL</span></>}
                      {f.exposed && <><span className="pip"/><span className="tag-exposed">EXP</span></>}
                      {f.status === 'fixed' && <><span className="pip"/><span className="tag-fixed">FIXED</span></>}
                      {f.status === 'triaged' && <><span className="pip"/><span className="tag-fixed">TRIAGED</span></>}
                    </div>
                  </div>
                  <Sev sev={f.severity} score={f.cvss}/>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ height: 100 }}/>
    </div>
  );
}

// ============================================================
// FINDING DETAIL
// ============================================================
function FindingDetail({ finding, onClose, onAction, statusOverride }) {
  const [tab, setTab] = React.useState('evidence');
  const f = finding;
  const status = statusOverride || f.status;

  return (
    <div className="sheet">
      <div className="sheet-head">
        <div className="back" onClick={onClose}><Icon name="back" size={16}/></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="mono t-11 dim" style={{ letterSpacing: '0.08em', marginBottom: 4 }}>
            {f.cve} · {f.id}
          </div>
          <div className="t-17 fw-500" style={{ lineHeight: 1.25 }}>{f.name}</div>
        </div>
      </div>

      {/* summary strip */}
      <div style={{ padding: '0 16px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <Sev sev={f.severity} score={f.cvss} large/>
        <div className="mono t-11 dim" style={{ letterSpacing: '0.04em', textTransform: 'uppercase' }}>
          {status}
        </div>
        <div className="spacer"/>
        <div className="mono t-11" style={{ letterSpacing: '0.04em', color: f.exposed ? 'var(--accent)' : 'var(--dim)', textTransform: 'uppercase' }}>
          {f.exposed ? 'exposed' : 'internal'}
        </div>
      </div>

      {/* tabs */}
      <div className="dtab-bar">
        <div className={'dtab' + (tab === 'evidence' ? ' on' : '')} onClick={() => setTab('evidence')}>Evidence</div>
        <div className={'dtab' + (tab === 'impact' ? ' on' : '')} onClick={() => setTab('impact')}>Impact</div>
        <div className={'dtab' + (tab === 'fix' ? ' on' : '')} onClick={() => setTab('fix')}>Fix</div>
      </div>

      <div className="scroll" style={{ padding: '16px 16px 120px' }}>
        {tab === 'evidence' && <EvidenceTab f={f}/>}
        {tab === 'impact' && <ImpactTab f={f}/>}
        {tab === 'fix' && <FixTab f={f}/>}
      </div>

      {/* sticky actions */}
      <div style={{
        position: 'absolute', left: 16, right: 16, bottom: 110,
        display: 'flex', gap: 8, zIndex: 5,
      }}>
        {status === 'open' && (
          <button className="btn btn-block" onClick={() => onAction('triage', f.id)}>
            <Icon name="flag" size={14}/> Mark triaged
          </button>
        )}
        {status === 'triaged' && (
          <button className="btn btn-block" onClick={() => onAction('open', f.id)}>
            <Icon name="refresh" size={14}/> Re-open
          </button>
        )}
        <button className="btn btn-primary btn-block" onClick={() => onAction('assign', f.id)}>
          <Icon name="user" size={14}/> Assign
        </button>
      </div>
    </div>
  );
}

function EvidenceTab({ f }) {
  return (
    <>
      <Eyebrow>Affected hosts · {f.assets.length}</Eyebrow>
      {f.assets.map((a, i) => (
        <div className="host-card" key={i}>
          <div className="h">
            <span>{a.host}<span className="port"> :{a.port}</span></span>
            <span className="dim t-11" style={{ letterSpacing: 0 }}>{a.version}</span>
          </div>
          <div className="evidence-block">{a.evidence}</div>
        </div>
      ))}

      <div style={{ height: 20 }}/>
      <Eyebrow>Raw scan output</Eyebrow>
      <div className="evidence-block">{
`vex-scanner v4.2.1 — plugin: ${f.cve}
> target  ${f.assets[0].host}:${f.assets[0].port}
> cpe     ${f.cpe}
> cvss    ${f.cvss}  (${f.vector})
> probe   send crafted payload, await callback
> result  ${f.assets[0].evidence}
> verdict VULNERABLE  confidence: HIGH
> ts      2025-${(new Date()).getMonth()+1}-${String((new Date()).getDate()).padStart(2,'0')}T14:03:${String(Math.floor(Math.random()*60)).padStart(2,'0')}Z`
      }</div>
    </>
  );
}

function ImpactTab({ f }) {
  const epssPct = Math.round(f.epss * 100);
  return (
    <>
      <Eyebrow>Plain English</Eyebrow>
      <div className="t-14" style={{ lineHeight: 1.55, color: 'var(--text-2)', marginBottom: 22 }}>
        {f.impact}
      </div>

      <Eyebrow>Exploitation signal</Eyebrow>
      <div className="panel">
        <div style={{ padding: 16 }}>
          <div className="between" style={{ marginBottom: 8 }}>
            <div className="mono t-11 dim" style={{ letterSpacing: '0.08em', textTransform: 'uppercase' }}>EPSS probability</div>
            <div className="mono t-13 fw-500">{epssPct}<span className="dim">%</span></div>
          </div>
          <div className={'bar ' + (epssPct >= 70 ? 'crit' : epssPct >= 40 ? 'high' : '')}>
            <b style={{ width: `${epssPct}%` }}/>
          </div>
          <div className="mono t-11 dim" style={{ marginTop: 6, letterSpacing: '0.02em' }}>
            FIRST EPSS · probability of exploitation in the next 30 days
          </div>
        </div>
        <div className="divider"/>
        <div className="kv">
          <span>CISA KEV</span>
          <span style={{ color: f.kev ? 'var(--sev-crit)' : 'var(--dim)' }}>
            {f.kev ? `LISTED · added ${f.kevAdded}` : 'not listed'}
          </span>
        </div>
        <div className="divider"/>
        <div className="kv">
          <span>Public exploit</span>
          <span style={{ color: f.publicExploit ? 'var(--sev-high)' : 'var(--dim)' }}>
            {f.publicExploit ? 'AVAILABLE' : 'none known'}
          </span>
        </div>
        <div className="divider"/>
        <div className="kv">
          <span>Observed in wild</span>
          <span style={{ color: f.inTheWild ? 'var(--sev-high)' : 'var(--dim)' }}>
            {f.inTheWild ? 'YES' : 'no telemetry'}
          </span>
        </div>
        {f.ransomware && <>
          <div className="divider"/>
          <div className="kv">
            <span>Ransomware</span>
            <span style={{ color: 'var(--text-2)', textTransform: 'none', letterSpacing: 0, fontSize: 11.5, textAlign: 'right', maxWidth: '60%' }}>
              {f.ransomware}
            </span>
          </div>
        </>}
      </div>

      <div style={{ height: 16 }}/>
      <Eyebrow>CVSS vector</Eyebrow>
      <div className="evidence-block">{f.vector}</div>

      <div style={{ height: 16 }}/>
      <Eyebrow>Weakness</Eyebrow>
      <div className="mono t-12 muted">{f.cwe} · {{
        'CWE-502': 'Deserialization of untrusted data',
        'CWE-77':  'Command injection',
        'CWE-89':  'SQL injection',
        'CWE-294': 'Authentication bypass by capture-replay',
        'CWE-506': 'Embedded malicious code',
      }[f.cwe] || ''}</div>
    </>
  );
}

function FixTab({ f }) {
  const [assignee, setAssignee] = React.useState('platform-edge');
  const [due, setDue] = React.useState('72h');

  return (
    <>
      <Eyebrow>Primary remediation</Eyebrow>
      <div className="t-14" style={{ lineHeight: 1.5, color: 'var(--text-2)', marginBottom: 14 }}>
        {f.patch.primary}
      </div>
      {f.patch.commands.length > 0 && (
        <div className="evidence-block" style={{ marginBottom: 22 }}>
          {f.patch.commands.join('\n')}
        </div>
      )}

      {f.patch.compensating.length > 0 && <>
        <Eyebrow>Compensating controls</Eyebrow>
        <div className="panel">
          <div className="row-list">
            {f.patch.compensating.map((c, i) => (
              <div key={i} className="row" style={{ alignItems: 'flex-start', cursor: 'default' }}>
                <div style={{
                  width: 18, height: 18, borderRadius: 4,
                  border: '1px solid var(--border-2)', flexShrink: 0,
                  marginTop: 1, display: 'grid', placeItems: 'center',
                  color: 'var(--dim)',
                }}>
                  <Icon name="check" size={11}/>
                </div>
                <div className="t-13 muted" style={{ flex: 1, lineHeight: 1.45 }}>{c}</div>
              </div>
            ))}
          </div>
        </div>
      </>}

      <div style={{ height: 24 }}/>
      <Eyebrow>Assignment</Eyebrow>
      <div className="panel">
        <div className="row" style={{ cursor: 'default' }}>
          <div className="mono t-11 dim" style={{ letterSpacing: '0.08em', textTransform: 'uppercase', flex: '0 0 80px' }}>Owner</div>
          <select
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            style={{
              flex: 1, appearance: 'none', background: 'transparent',
              border: 0, color: 'var(--text)', fontFamily: 'var(--mono)',
              fontSize: 13, textAlign: 'right', outline: 0, cursor: 'pointer',
            }}
          >
            <option>platform-edge</option>
            <option>platform-api</option>
            <option>netsec</option>
            <option>it-shared</option>
            <option>devprod</option>
          </select>
          <Icon name="chevron" size={14} style={{ color: 'var(--dim)', transform: 'rotate(90deg)' }}/>
        </div>
        <div className="divider"/>
        <div className="row" style={{ cursor: 'default' }}>
          <div className="mono t-11 dim" style={{ letterSpacing: '0.08em', textTransform: 'uppercase', flex: '0 0 80px' }}>Due</div>
          <div style={{ flex: 1, display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            {['24h', '72h', '1w', '30d'].map(d => (
              <div key={d}
                onClick={() => setDue(d)}
                className="mono t-12"
                style={{
                  padding: '4px 10px',
                  borderRadius: 4,
                  border: '1px solid ' + (due === d ? 'var(--accent)' : 'var(--border)'),
                  color: due === d ? 'var(--accent)' : 'var(--text-2)',
                  cursor: 'pointer',
                }}
              >{d}</div>
            ))}
          </div>
        </div>
      </div>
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
      <header className="h-bar">
        <div>
          <h1>Assets</h1>
          <div className="sub">{assets.length} scanned · <span className="crit">{totals.crit} CRIT</span> · {totals.high} HIGH</div>
        </div>
        <div className="ico-btn"><Icon name="plus" size={16}/></div>
      </header>

      <div className="search">
        <Icon name="search" size={16} style={{ color: 'var(--dim)' }}/>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="hostname, owner, cidr"
        />
      </div>

      <div style={{ margin: '0 16px 16px' }}>
        <div className="panel">
          <div className="row-list">
            {filtered.map(a => (
              <div key={a.host} className="asset-row">
                <div className="ico"><AssetIcon kind={a.kind} size={14}/></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="name">{a.host}</div>
                  <div className="sub">{a.os} · {a.owner} · scanned {a.lastScan}</div>
                </div>
                <div className="vuln-strip">
                  {a.vulns.crit > 0 && <span className="vc crit">{a.vulns.crit}</span>}
                  {a.vulns.high > 0 && <span className="vc high">{a.vulns.high}</span>}
                  {a.vulns.med > 0 && <span className="vc">{a.vulns.med}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ height: 100 }}/>
    </div>
  );
}

// ============================================================
// YOU
// ============================================================
function YouScreen({ integrations: initialIntegrations }) {
  const [integrations, setIntegrations] = React.useState(initialIntegrations);
  const [alerts, setAlerts] = React.useState({ kev: true, exposed: true, exploit: true, all: false });

  const toggleInt = (id) => setIntegrations(arr => arr.map(i => i.id === id ? { ...i, on: !i.on } : i));
  const toggleAlert = (k) => setAlerts(a => ({ ...a, [k]: !a[k] }));

  return (
    <div className="scroll">
      <header className="h-bar">
        <div>
          <h1>You</h1>
          <div className="sub">sec-oncall · primary rotation</div>
        </div>
        <div className="ico-btn"><Icon name="settings" size={16}/></div>
      </header>

      <div className="px-20">
        <Eyebrow>Profile</Eyebrow>
      </div>
      <div style={{ margin: '0 16px 22px' }}>
        <div className="panel">
          <div className="pad-16 flex gap-12 center">
            <div style={{
              width: 44, height: 44, borderRadius: 999,
              background: 'var(--accent)', color: 'var(--accent-ink)',
              display: 'grid', placeItems: 'center',
              fontFamily: 'var(--mono)', fontWeight: 600, fontSize: 14,
            }}>NA</div>
            <div style={{ flex: 1 }}>
              <div className="t-15 fw-500">Nadia Ahmed</div>
              <div className="mono t-11 dim" style={{ letterSpacing: '0.04em' }}>nadia@acme.io · sec-oncall</div>
            </div>
            <div className="mono t-11" style={{ color: 'var(--accent)', letterSpacing: '0.08em' }}>ON CALL</div>
          </div>
        </div>
      </div>

      <div className="px-20"><Eyebrow>Alerts</Eyebrow></div>
      <div style={{ margin: '0 16px 22px' }}>
        <div className="panel">
          <div className="row-list">
            {[
              { k: 'kev',      n: 'KEV catalog hits',         s: 'page when a new finding maps to CISA KEV' },
              { k: 'exposed',  n: 'Internet-exposed criticals', s: 'page on any CRIT visible from the public internet' },
              { k: 'exploit',  n: 'Public exploit released',  s: 'notify when a PoC lands for an existing finding' },
              { k: 'all',      n: 'All new findings',          s: 'noisy — recommended off' },
            ].map(r => (
              <div key={r.k} className="you-row" onClick={() => toggleAlert(r.k)}>
                <div className="ico"><Icon name="bell" size={14}/></div>
                <div style={{ flex: 1 }}>
                  <div className="name">{r.n}</div>
                  <div className="sub">{r.s}</div>
                </div>
                <div className={'toggle' + (alerts[r.k] ? ' on' : '')}><b/></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="px-20"><Eyebrow>Scheduled scans</Eyebrow></div>
      <div style={{ margin: '0 16px 22px' }}>
        <div className="panel">
          <div className="row-list">
            {[
              { n: 'Weekly full-org sweep', s: 'sun 02:00 UTC · 1247 assets', on: true },
              { n: 'DMZ rapid sweep',        s: 'every 6h · 18 assets', on: true },
              { n: 'Corp endpoints',         s: 'nightly · 3420 assets', on: true },
              { n: 'New KEV trigger',        s: 'on CISA KEV update · matched scope', on: true },
            ].map((s, i) => (
              <div key={i} className="you-row" style={{ cursor: 'default' }}>
                <div className="ico"><Icon name="calendar" size={14}/></div>
                <div style={{ flex: 1 }}>
                  <div className="name">{s.n}</div>
                  <div className="sub">{s.s}</div>
                </div>
                <div className="mono t-11" style={{ color: 'var(--accent)', letterSpacing: '0.08em' }}>ON</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="px-20"><Eyebrow>Integrations</Eyebrow></div>
      <div style={{ margin: '0 16px 22px' }}>
        <div className="panel">
          <div className="row-list">
            {integrations.map(i => (
              <div key={i.id} className="you-row" onClick={() => toggleInt(i.id)}>
                <div className="ico">{i.name.slice(0,2).toUpperCase()}</div>
                <div style={{ flex: 1 }}>
                  <div className="name">{i.name} · <span className="dim mono t-11" style={{ fontWeight: 400, letterSpacing: '0.04em' }}>{i.kind}</span></div>
                  <div className="sub">{i.detail}</div>
                </div>
                <div className={'toggle' + (i.on ? ' on' : '')}><b/></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="px-20"><Eyebrow>API tokens</Eyebrow></div>
      <div style={{ margin: '0 16px 16px' }}>
        <div className="panel">
          <div className="row-list">
            {[
              { n: 'ci-runner-prod', s: 'created 2024-11 · last used 12m ago', scope: 'scans:read' },
              { n: 'siem-bridge',    s: 'created 2025-02 · last used 4m ago',  scope: 'findings:read' },
            ].map((t, i) => (
              <div key={i} className="you-row" style={{ cursor: 'default' }}>
                <div className="ico"><Icon name="key" size={14}/></div>
                <div style={{ flex: 1 }}>
                  <div className="name mono" style={{ fontWeight: 500 }}>{t.n}</div>
                  <div className="sub">{t.s} · {t.scope}</div>
                </div>
                <div className="mono t-11 dim">···</div>
              </div>
            ))}
            <div className="you-row" style={{ color: 'var(--accent)' }}>
              <div className="ico" style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }}>
                <Icon name="plus" size={14}/>
              </div>
              <div className="name" style={{ color: 'var(--accent)' }}>Create token</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ height: 100 }}/>
    </div>
  );
}

Object.assign(window, { ScanScreen, FindingsScreen, FindingDetail, AssetsScreen, YouScreen });
