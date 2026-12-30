// Main VEX app — navigation, live scan state, tweaks, stage

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "#2DF5FF",
  "theme": "dark",
  "showNotes": true,
  "scanSpeed": 1.0
}/*EDITMODE-END*/;

const ACCENTS = {
  '#2DF5FF': { name: 'signal cyan', ink: '#001214' },
  '#B6FF00': { name: 'acid green',  ink: '#0a1300' },
  '#FF6A1A': { name: 'hot orange',  ink: '#1b0500' },
  '#FF3D43': { name: 'signal red',  ink: '#1b0000' },
};

// ── live scan hook ──────────────────────────────────────────────
function useLiveScan(speed) {
  const queue = window.VEX_DATA.scanQueue;
  const total = 184;

  const [running, setRunning] = React.useState(true);
  const [scanned, setScanned] = React.useState(28);
  const [vulns, setVulns]   = React.useState(11);
  const [crit, setCrit]     = React.useState(4);
  const [ticker, setTicker] = React.useState(() => [
    { host: queue[0], state: 'ok' },
    { host: queue[1], state: 'hit', hit: 'CRIT  CVE-2021-44228' },
    { host: queue[2], state: 'scanning' },
    { host: queue[3], state: 'pending' },
    { host: queue[4], state: 'pending' },
  ]);

  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setScanned(s => Math.min(total, s + 1));
      setTicker(prev => {
        // promote: pending→scanning→ok/hit, shift, append new pending
        const next = [...prev];
        // resolve current scanning row
        const scIdx = next.findIndex(t => t.state === 'scanning');
        if (scIdx >= 0) {
          const hit = Math.random() < 0.18;
          if (hit) {
            const sample = ['CRIT  CVE-2024-21887', 'HIGH  CVE-2023-23397', 'CRIT  CVE-2023-34362', 'CRIT  CVE-2024-3094'];
            next[scIdx] = { host: next[scIdx].host, state: 'hit', hit: sample[Math.floor(Math.random() * sample.length)] };
            setVulns(v => v + 1);
            if (next[scIdx].hit.startsWith('CRIT')) setCrit(c => c + 1);
          } else {
            next[scIdx] = { host: next[scIdx].host, state: 'ok' };
          }
        }
        // promote next pending
        const pIdx = next.findIndex(t => t.state === 'pending');
        if (pIdx >= 0) next[pIdx] = { host: next[pIdx].host, state: 'scanning' };
        // drop oldest if list grew
        next.shift();
        const nextHost = queue[(Math.floor(Math.random() * queue.length))] + (Math.random() < 0.4 ? '.' + Math.floor(Math.random()*99) : '');
        next.push({ host: nextHost, state: 'pending' });
        return next;
      });
    }, Math.max(400, 1400 / speed));
    return () => clearInterval(id);
  }, [running, speed]);

  return {
    running, setRunning, scanned, total, vulns, crit, ticker,
  };
}

// ── main App ────────────────────────────────────────────────────
function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [tab, setTab] = React.useState('scan');
  const [detailId, setDetailId] = React.useState(null);
  const [toast, setToast] = React.useState(null);
  // overrides for finding status (so user actions persist in-session)
  const [statusOverrides, setStatusOverrides] = React.useState({});

  const scan = useLiveScan(t.scanSpeed);

  const accent = t.accent;
  const accentInk = (ACCENTS[accent] || ACCENTS['#2DF5FF']).ink;

  // apply theme + accent vars to document
  React.useEffect(() => {
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--accent-ink', accentInk);
  }, [accent, accentInk]);

  const findings = window.VEX_DATA.findings;
  const currentFinding = detailId ? findings.find(f => f.id === detailId) : null;

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const handleAction = (kind, id) => {
    if (kind === 'triage') {
      setStatusOverrides(o => ({ ...o, [id]: 'triaged' }));
      showToast('FINDING TRIAGED · ' + id);
    } else if (kind === 'open') {
      setStatusOverrides(o => ({ ...o, [id]: 'open' }));
      showToast('RE-OPENED · ' + id);
    } else if (kind === 'assign') {
      showToast('ASSIGNED · platform-edge · due 72h');
    }
  };

  // merge overrides into findings for display
  const displayFindings = findings.map(f =>
    statusOverrides[f.id] ? { ...f, status: statusOverrides[f.id] } : f
  );

  // stage components
  return (
    <div className={'stage' + (t.theme === 'light' ? ' theme-light-stage' : '')}>

      {/* left: wordmark / brand */}
      <aside className="stage-brand">
        <div className="wordmark">
          <span className="bracket">[</span>
          <span className="w-vex">VEX</span>
          <span className="bracket">]</span>
        </div>
        <div className="tag mono">vulnerability<br/>exploitability<br/>exchange</div>
        <div className="brand-rule"/>
        <div className="brand-meta mono">
          <div><span className="dim">build</span> 4.2.1-rc3</div>
          <div><span className="dim">feed </span> kev · epss · nvd</div>
          <div><span className="dim">scope</span> 1247 assets</div>
        </div>
      </aside>

      {/* center: phone */}
      <div className="stage-phone">
        <IOSDevice width={402} height={874} dark={t.theme === 'dark'}>
          <div className={'app' + (t.theme === 'light' ? ' theme-light' : '')}>
            {tab === 'scan'     && <ScanScreen scan={scan} onStart={() => scan.setRunning(true)} onPause={() => scan.setRunning(false)} recentScans={window.VEX_DATA.recentScans} openFindings={() => setTab('findings')}/>}
            {tab === 'findings' && <FindingsScreen findings={displayFindings} openFinding={setDetailId}/>}
            {tab === 'assets'   && <AssetsScreen assets={window.VEX_DATA.assets}/>}
            {tab === 'you'      && <YouScreen integrations={window.VEX_DATA.integrations}/>}

            {currentFinding && (
              <FindingDetail
                finding={currentFinding}
                statusOverride={statusOverrides[currentFinding.id]}
                onClose={() => setDetailId(null)}
                onAction={handleAction}
              />
            )}

            {/* tab bar — 4 tabs (Finding detail is a sub-screen of Findings) */}
            <div className="tab-bar" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
              <TabBtn icon="radar"  label="Scan"     on={tab === 'scan'}     onClick={() => { setDetailId(null); setTab('scan'); }}/>
              <TabBtn icon="list"   label="Findings" on={tab === 'findings'} onClick={() => { setDetailId(null); setTab('findings'); }}/>
              <TabBtn icon="server" label="Assets"   on={tab === 'assets'}   onClick={() => { setDetailId(null); setTab('assets'); }}/>
              <TabBtn icon="user"   label="You"      on={tab === 'you'}      onClick={() => { setDetailId(null); setTab('you'); }}/>
            </div>

            {toast && <div className="toast">{toast}</div>}
          </div>
        </IOSDevice>
      </div>

      {/* right: design notes */}
      {t.showNotes && (
        <aside className="stage-notes">
          <div className="notes-eyebrow mono">design notes</div>
          <div className="notes-block">
            <div className="notes-h">Practitioner, not CISO.</div>
            <p>Surface is built around the on-call analyst on a phone at 02:00 UTC, not a quarterly board slide. Every screen leads with the action: triage, assign, mark fixed.</p>
          </div>
          <div className="notes-block">
            <div className="notes-h">Severity is typography.</div>
            <p>Mono blocks <span className="mono inline-sev">CRIT 9.8</span> read like a register, not a sticker. Color is a signal floor — KEV, EXPL, EXP tags do the actual prioritization work.</p>
          </div>
          <div className="notes-block">
            <div className="notes-h">Real risk signals.</div>
            <p>EPSS, CISA KEV, public exploit availability, and observed-in-wild are first-class — not buried in a "more info" sheet.</p>
          </div>
          <div className="notes-block">
            <div className="notes-h">Try it.</div>
            <ul>
              <li>Watch the live scan ticker — vulns increment as hosts resolve.</li>
              <li>Tap a finding → Evidence / Impact / Fix.</li>
              <li>Mark triaged · row updates, status dot shifts.</li>
              <li>Filter chips on Findings.</li>
            </ul>
          </div>
        </aside>
      )}

      <Tweaks t={t} setTweak={setTweak}/>
    </div>
  );
}

function TabBtn({ icon, label, on, onClick }) {
  return (
    <div className={'tab' + (on ? ' on' : '')} onClick={onClick}>
      <div className="ico"><Icon name={icon} size={20}/></div>
      <div>{label}</div>
    </div>
  );
}

// ── Tweaks panel ────────────────────────────────────────────────
function Tweaks({ t, setTweak }) {
  return (
    <TweaksPanel title="Tweaks">
      <TweakSection label="Theme"/>
      <TweakRadio label="Mode" value={t.theme}
        options={['dark', 'light']}
        onChange={(v) => setTweak('theme', v)}/>
      <TweakColor label="Accent" value={t.accent}
        options={Object.keys(ACCENTS)}
        onChange={(v) => setTweak('accent', v)}/>

      <TweakSection label="Stage"/>
      <TweakToggle label="Design notes" value={t.showNotes}
        onChange={(v) => setTweak('showNotes', v)}/>

      <TweakSection label="Live scan"/>
      <TweakSlider label="Tick speed" value={t.scanSpeed}
        min={0.4} max={3.0} step={0.1} unit="×"
        onChange={(v) => setTweak('scanSpeed', v)}/>
    </TweaksPanel>
  );
}

window.App = App;
ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
