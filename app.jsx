// Main VEX app: navigation, live scan state, tweaks

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": "#7ADBE0",
  "theme": "dark",
  "scanSpeed": 1.0
}/*EDITMODE-END*/;

const ACCENTS = {
  '#7ADBE0': { name: 'soft cyan',   ink: '#06191B' },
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

// ── sample text alert ──────────────────────────────────────────
// Slides in once per visit. Nothing is sent and no feed is watched.
const ALERT_DELAY = 3500;   // after opening
const ALERT_STAY = 12000;   // then it leaves by itself, unless hovered or focused

function TextAlert({ blocked }) {
  const [due, setDue] = React.useState(false);
  const [closed, setClosed] = React.useState(false);
  const [held, setHeld] = React.useState(false);
  // blocked: a finding is open, so stay clear of its Back button
  const show = due && !closed && !blocked;

  React.useEffect(() => {
    const id = setTimeout(() => setDue(true), ALERT_DELAY);
    return () => clearTimeout(id);
  }, []);
  React.useEffect(() => {
    if (!show || held) return;
    const id = setTimeout(() => setClosed(true), ALERT_STAY);
    return () => clearTimeout(id);
  }, [show, held]);

  return (
    <div role="status">
      {due && (
        <div className="text-alert" data-show={show}
          onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
          <a href="pitch.html?cve=CVE-2024-21887#out">
            <b>VEX</b>
            <span>New on CISA's exploited list (sample): Ivanti Connect Secure, CVE-2024-21887. Harbor &amp; Pine Logistics may run it. Want the pitch?</span>
            <small>Sample alert. This prototype does not send texts or watch live feeds.</small>
          </a>
          <button type="button" aria-label="Dismiss alert" onClick={() => setClosed(true)}><Icon name="close" size={16}/></button>
        </div>
      )}
    </div>
  );
}

// what a visitor changed in the sample, kept in their browser
const SAMPLE_KEY = 'vex.sample.v1';
function readSample() {
  try { const s = JSON.parse(localStorage.getItem(SAMPLE_KEY)); if (s && s.status && s.owners) return s; } catch (e) { /* start clean */ }
  return { status: {}, owners: {} };
}

// ── main App ────────────────────────────────────────────────────
function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [tab, setTab] = React.useState('scan');
  const [detailId, setDetailId] = React.useState(null);
  const [toast, setToast] = React.useState(null);
  // overrides for finding status (so user actions persist in-session)
  const [statusOverrides, setStatusOverrides] = React.useState(() => readSample().status);

  // owner and due date per finding, saved in this browser like status
  const [assignments, setAssignments] = React.useState(() => readSample().owners);
  React.useEffect(() => {
    try { localStorage.setItem(SAMPLE_KEY, JSON.stringify({ status: statusOverrides, owners: assignments })); } catch (e) { /* storage is off */ }
  }, [statusOverrides, assignments]);
  const wide = useWide();
  const toastTimer = React.useRef(null);

  const scan = useLiveScan(t.scanSpeed);

  const accent = t.accent;
  const accentInk = (ACCENTS[accent] || ACCENTS['#7ADBE0']).ink;

  // apply theme + accent vars to document
  React.useEffect(() => {
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--accent-ink', accentInk);
  }, [accent, accentInk]);

  const findings = window.VEX_DATA.findings;
  const currentFinding = detailId ? findings.find(f => f.id === detailId) : null;

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const assignmentFor = (id) => assignments[id] || { owner: 'platform-edge', due: '72h' };
  const updateAssignment = (id, patch) =>
    setAssignments(all => ({ ...all, [id]: { ...assignmentFor(id), ...patch } }));
  const notBuilt = () => showToast('Not built in this prototype');

  const handleAction = (kind, id) => {
    if (kind === 'triage') {
      setStatusOverrides(o => ({ ...o, [id]: 'triaged' }));
      showToast(id + ' marked triaged');
    } else if (kind === 'open') {
      setStatusOverrides(o => ({ ...o, [id]: 'open' }));
      showToast(id + ' re-opened');
    } else if (kind === 'assign') {
      const a = assignmentFor(id);
      showToast(`Assigned to ${a.owner}, due in ${a.due}`);
    }
  };

  // merge overrides into findings for display
  const displayFindings = findings.map(f =>
    statusOverrides[f.id] ? { ...f, status: statusOverrides[f.id] } : f
  );

  const go = (next) => { setToast(null); setDetailId(null); setTab(next); };
  const openFinding = (id) => { setToast(null); setDetailId(id); };
  // while a finding is open, the screen behind it is out of reach
  const behind = currentFinding && !wide ? { inert: '' } : {};

  return (
    <div className="stage desk-stage">
        <div className={'app desk' + (currentFinding ? ' has-pane' : '') + (t.theme === 'light' ? ' theme-light' : '')}>
          <TextAlert blocked={!!currentFinding}/>

          <div className="screen" {...behind}>
            {tab === 'scan'     && <ScanScreen scan={scan} onStart={() => scan.setRunning(true)} onPause={() => scan.setRunning(false)} recentScans={window.VEX_DATA.recentScans} openFindings={() => go('findings')} notBuilt={notBuilt}/>}
            {tab === 'findings' && <FindingsScreen findings={displayFindings} openFinding={openFinding}/>}
            {tab === 'assets'   && <AssetsScreen assets={window.VEX_DATA.assets}/>}
            {tab === 'you'      && <YouScreen integrations={window.VEX_DATA.integrations} notBuilt={notBuilt}/>}

            <nav className="tab-bar" aria-label="App">
              <TabBtn icon="radar"  label="Scan"     on={tab === 'scan'}     onClick={() => go('scan')}/>
              <TabBtn icon="list"   label="Findings" on={tab === 'findings'} onClick={() => go('findings')}/>
              <TabBtn icon="server" label="Assets"   on={tab === 'assets'}   onClick={() => go('assets')}/>
              <TabBtn icon="user"   label="You"      on={tab === 'you'}      onClick={() => go('you')}/>
            </nav>
          </div>

          {currentFinding && (
            <FindingDetail
              key={currentFinding.id}
              finding={currentFinding}
              statusOverride={statusOverrides[currentFinding.id]}
              assignment={assignmentFor(currentFinding.id)}
              onAssignment={(patch) => updateAssignment(currentFinding.id, patch)}
              onClose={() => setDetailId(null)}
              onAction={handleAction}
            />
          )}

          <div role="status">{toast && <div className="toast" key={toast}>{toast}</div>}</div>
        </div>

      <Tweaks t={t} setTweak={setTweak}/>
    </div>
  );
}

function TabBtn({ icon, label, on, onClick }) {
  return (
    <button type="button" className="tab" aria-current={on ? 'page' : undefined} onClick={onClick}>
      <Icon name={icon} size={22}/>
      {label}
    </button>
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

      <TweakSection label="Live scan"/>
      <TweakSlider label="Tick speed" value={t.scanSpeed}
        min={0.4} max={3.0} step={0.1} unit="×"
        onChange={(v) => setTweak('scanSpeed', v)}/>
    </TweaksPanel>
  );
}

// org.jsx decides whether to show this sample app or the user's own org
window.App = App;
