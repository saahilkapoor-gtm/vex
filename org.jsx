// "Your org": setup, inventory, findings and on-call summary on the user's own data.
// All logic lives in org-core.js. Nothing here makes a network request.

const VO = window.VEX_ORG;
const LIST_DATE = VO.niceDay(window.VEX_KEV.asOf);
const ON_KEV = window.VEX_KEV.cves.filter(c => c.kev).length;

// ── saved state ─────────────────────────────────────────────────
function useOrgStore() {
  const read = () => {
    let text = null;
    try { text = localStorage.getItem(VO.KEY); } catch (e) { return { data: VO.empty(), problem: 'blocked' }; }
    if (!text) return { data: VO.empty(), problem: null };
    let data = null;
    try { data = VO.tidy(JSON.parse(text)); } catch (e) { /* handled below */ }
    if (data) return { data, problem: null };
    // keep what was there, so a bad save is never silently overwritten
    try { localStorage.setItem(VO.KEY + '.unreadable', text); } catch (e) { /* nothing more to try */ }
    return { data: VO.empty(), problem: 'unreadable' };
  };
  const [state, setState] = React.useState(read);
  const latest = React.useRef(state.data);

  const save = (change) => {
    const data = change(latest.current);
    latest.current = data;
    let problem = null;
    try { localStorage.setItem(VO.KEY, JSON.stringify(data)); } catch (e) { problem = 'blocked'; }
    setState({ data, problem });
  };
  const wipe = () => {
    try { localStorage.removeItem(VO.KEY); localStorage.removeItem(VO.KEY + '.unreadable'); } catch (e) { /* storage is off */ }
    latest.current = { ...VO.empty(), mode: 'org' };
    setState({ data: latest.current, problem: null });
  };

  // another tab changed the data
  React.useEffect(() => {
    const on = (e) => {
      if (e.key !== VO.KEY && e.key !== null) return;
      const next = read();
      latest.current = { ...next.data, mode: latest.current.mode };
      setState({ ...next, data: latest.current });
    };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);

  return { ...state, save, wipe };
}

// ── helpers ─────────────────────────────────────────────────────
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileStem = (data) => 'vex-' + (data.org.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'org');

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* try the older way */ }
  const back = document.activeElement;
  const t = document.createElement('textarea');
  t.value = text; t.style.cssText = 'position:fixed;top:0;opacity:0';
  document.body.appendChild(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { /* reported by the caller */ }
  t.remove(); if (back) back.focus();
  return ok;
}

const readFile = (file) => new Promise((done, fail) => {
  const r = new FileReader();
  r.onload = () => done(String(r.result)); r.onerror = fail;
  r.readAsText(file);
});

function useWide() {
  const q = '(min-width: 900px)';
  const [wide, setWide] = React.useState(() => window.matchMedia(q).matches);
  React.useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

function FileButton({ accept, onFile, children }) {
  const ref = React.useRef(null);
  return (
    <>
      <button type="button" className="btn" onClick={() => ref.current.click()}>{children}</button>
      <input ref={ref} type="file" accept={accept} hidden aria-label={typeof children === 'string' ? children : undefined}
        onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) onFile(f); }}/>
    </>
  );
}

const OrgField = ({ id, label, hint, children }) => (
  <div className="org-field"><label htmlFor={id}>{label}</label>{children}{hint && <p className="hint" id={id + '-hint'}>{hint}</p>}</div>
);

// Asks once more before something that can't be undone
function SureButton({ label, sure, onSure }) {
  const [asked, setAsked] = React.useState(false);
  if (!asked) return <button type="button" className="btn" onClick={() => setAsked(true)}>{label}</button>;
  return (
    <div className="sure" role="group" aria-label={sure}>
      <p>{sure}</p>
      <div className="actions">
        <button type="button" className="btn" autoFocus onClick={() => setAsked(false)}>Cancel</button>
        <button type="button" className="btn btn-danger" onClick={() => { setAsked(false); onSure(); }}>{label}</button>
      </div>
    </div>
  );
}

function OrgSheet({ title, sub, onClose, foot, children }) {
  const ref = React.useRef(null);
  React.useEffect(() => { ref.current.focus(); }, []);
  return (
    <section className="sheet" aria-label={title} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <div className="sheet-head">
        <button type="button" className="back" ref={ref} onClick={onClose}><Icon name="back" size={20}/>Back</button>
        <h1>{title}</h1>
        {sub}
      </div>
      <div className="scroll">{children}</div>
      {foot && <div className="sheet-foot">{foot}</div>}
    </section>
  );
}

const nvdLink = (id) => <a className="link" href={VO.nvd(id)} target="_blank" rel="noopener noreferrer">{id} on NVD</a>;

// ── first run ───────────────────────────────────────────────────
const HowItWorks = () => (
  <p className="prose">
    VEX compares the inventory you enter with a built-in list of {window.VEX_KEV.cves.length} CVEs, dated {LIST_DATE}. {ON_KEV} of them are on CISA's list of exploited vulnerabilities.
    It doesn't scan your network, send anything, or watch a live feed. What you enter stays in this browser.
  </p>
);

// a made-up company, so a visitor can try matching without typing anything
const EXAMPLE_ORG = { name: 'Harbor & Pine Logistics (made up)', oncall: 'Sam Rivera' };
const EXAMPLE_ASSETS = [
  ['vpn-01.harborpine.example', 'Ivanti Connect Secure', '22.3R1', 'netsec', 'yes'],
  ['files-01.harborpine.example', 'Progress MOVEit Transfer', '2023.0.1', 'it-shared', 'yes'],
  ['wiki.harborpine.example', 'Atlassian Confluence', '8.5.1', 'devprod', 'yes'],
  ['mail-01.harborpine.example', 'Microsoft Exchange Server', '15.2.1118.7', 'it-shared', 'yes'],
  ['fw-edge.harborpine.example', 'Fortinet FortiOS', '7.4.2', 'netsec', 'yes'],
  ['build-01.harborpine.example', 'JetBrains TeamCity', '2023.11.2', 'devprod', 'no'],
  ['search-01.harborpine.example', 'Apache Log4j 2', '2.14.1', 'platform', 'no'],
  ['bastion.harborpine.example', 'OpenSSH', '9.6p1', 'platform', 'unknown'],
];

function OrgStart({ onDone, onExample, onRestore }) {
  const [name, setName] = React.useState('');
  const [oncall, setOncall] = React.useState('');
  return (
    <form className="scroll" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onDone({ name: VO.cut(name, 80), oncall: VO.cut(oncall, 80) }); }}>
      <div className="narrow">
        <header className="head"><h1>Set up for your org</h1></header>
        <HowItWorks/>
        <div className="fields">
          <OrgField id="org-name" label="Org name"><input id="org-name" className="inp" value={name} maxLength={80} required autoComplete="organization" onChange={(e) => setName(e.target.value)}/></OrgField>
          <OrgField id="org-oncall" label="Who is on call?" hint="You can change this at every handover."><input id="org-oncall" className="inp" value={oncall} maxLength={80} autoComplete="off" aria-describedby="org-oncall-hint" onChange={(e) => setOncall(e.target.value)}/></OrgField>
        </div>
        <div className="stack">
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>Next: add your inventory</button>
          <button type="button" className="btn" onClick={onExample}>Try it with an example company</button>
          <FileButton accept=".json,application/json" onFile={onRestore}>Restore a backup</FileButton>
        </div>
      </div>
    </form>
  );
}

// ── findings ────────────────────────────────────────────────────
const NO_MATCH = `No match only means nothing on this short list fits what you entered. It doesn't mean a system is safe.`;

function OrgFindings({ data, list, current, open, go }) {
  const [query, setQuery] = React.useState('');
  const [verdict, setVerdict] = React.useState('all');
  const [exposed, setExposed] = React.useState(false);
  const [todo, setTodo] = React.useState(false);
  const [shown, setShown] = React.useState(100);
  const pick = (v) => setVerdict(x => (x === v ? 'all' : v));
  const q = query.trim().toLowerCase();
  const rows = list.filter(f =>
    (verdict === 'all' || f.verdict === verdict) && (!exposed || f.asset.exposed === 'yes') && (!todo || !VO.isClosed(f)) &&
    (!q || [f.title, f.asset.host, f.asset.product, f.owner, ...f.cves.map(c => c.id)].some(s => s.toLowerCase().includes(q))));
  const n = (v) => list.filter(f => f.verdict === v && !VO.isClosed(f)).length;

  return (
    <div className="scroll">
      <header className="head">
        <h1>Findings</h1>
        <p>{list.length ? `${n('affected')} with an affected version, ${n('check')} to check` : data.org.name}</p>
        <p>Compared with a list dated {LIST_DATE}</p>
      </header>

      {!data.assets.length ? (
        <div className="blank">
          <p>Add your inventory to see what matches.</p>
          <button type="button" className="btn btn-primary" onClick={() => go('inventory')}>Add inventory</button>
        </div>
      ) : !list.length ? (
        <div className="blank">
          <p>Nothing in your inventory matches the list.</p>
          <p className="dim">{NO_MATCH}</p>
          <button type="button" className="btn" onClick={() => go('inventory')}>View inventory</button>
        </div>
      ) : (
        <>
          <Search value={query} onChange={setQuery} placeholder="Search CVE, host or owner"/>
          <div className="chips" role="group" aria-label="Filter findings">
            <Chip on={verdict === 'affected'} onClick={() => pick('affected')}>Affected version</Chip>
            <Chip on={verdict === 'check'} onClick={() => pick('check')}>Check this</Chip>
            <Chip on={exposed} onClick={() => setExposed(x => !x)}>Internet exposed</Chip>
            <Chip on={todo} onClick={() => setTodo(x => !x)}>Not closed</Chip>
          </div>
          {rows.length === 0
            ? <p className="dim" style={{ padding: '32px 0', textAlign: 'center' }}>No findings fit these filters.</p>
            : <div className="list">{rows.slice(0, shown).map(f => <OrgFindingRow key={f.id} f={f} on={current === f.id} onClick={() => open(f.id)}/>)}</div>}
          {rows.length > shown && <button type="button" className="btn wide" onClick={() => setShown(s => s + 100)}>Show 100 more of {rows.length - shown}</button>}
          <p className="org-note">Order: on CISA KEV, then internet exposed, then EPSS. {NO_MATCH}</p>
          <button type="button" className="btn wide" onClick={() => download(`${fileStem(data)}-findings.csv`, VO.findingsCsv(list), 'text/csv;charset=utf-8')}>Export all as CSV</button>
        </>
      )}
    </div>
  );
}

function OrgFindingRow({ f, on, onClick }) {
  const signals = [f.kev ? 'KEV' : 'Not on KEV', VO.EXPOSURE_WORD[f.asset.exposed], !f.noVersion && `EPSS ${VO.pct(f.epss)}`].filter(Boolean).join(', ');
  return (
    <button type="button" className="item finding" aria-current={on ? 'true' : undefined} onClick={onClick}>
      <div className="main">
        <div className="name">{f.title}</div>
        <div className="sub">{f.asset.host}</div>
        <div className="meta">{f.noVersion ? plural(f.cves.length, 'possible CVE') : f.cves[0].id}, {signals}</div>
        <div className="signals"><Status st={f.status}/>, <span className={f.verdict === 'affected' ? 'crit' : 'high'}>{VO.VERDICT_WORD[f.verdict]}</span>{f.due && `, due ${VO.niceDay(f.due)}`}</div>
      </div>
      {!f.noVersion && <Score sev={f.sev} score={f.cvss}/>}
    </button>
  );
}

function OrgFindingSheet({ f, onClose, onTrack, editAsset, say }) {
  const today = VO.isoDay(new Date());
  const c = f.cves[0];
  const quick = [['24h', 1], ['72h', 3], ['1w', 7], ['30d', 30]];
  return (
    <OrgSheet title={f.title} onClose={onClose}
      sub={<>
        {!f.noVersion && <p>{c.what}</p>}
        <p>{f.asset.host}, {f.asset.product}{f.asset.version && ` ${f.asset.version}`}</p>
        <dl className="facts">
          <div><dt>Match</dt><dd className={f.verdict === 'affected' ? 'crit' : 'high'}>{VO.VERDICT_WORD[f.verdict]}</dd></div>
          <div><dt>Status</dt><dd><Status st={f.status}/></dd></div>
          <div><dt>Reach</dt><dd>{{ yes: 'Exposed', no: 'Internal', unknown: 'Not known' }[f.asset.exposed]}</dd></div>
        </dl>
      </>}
      foot={<button type="button" className="btn" onClick={() => editAsset(f.asset.id)}>{f.noVersion ? 'Add the version' : 'Edit asset'}</button>}>

      <h2 className="h">Why it matched</h2>
      <p className="prose">You listed "{f.asset.product}" on {f.asset.host}, which VEX reads as {f.product.name}. {f.why}</p>
      {!f.noVersion && c.when && <p className="prose">Applies when: {c.when}</p>}

      <Section title="What to do">
        <p className="prose">{VO.todo(f)}</p>
        {!f.noVersion && f.verdict === 'check' && <p className="prose">Confirm the installed version against the vendor's advisory first.</p>}
        {!f.noVersion && <p className="prose">Later CVEs may need a newer release, so check the vendor's current one before you schedule the update.</p>}
      </Section>

      <Section title="Tracking">
        <div className="field">
          <label htmlFor="f-owner">Owner</label>
          <input id="f-owner" className="inline-inp" value={f.owner} maxLength={200} placeholder="No owner" onChange={(e) => onTrack(f, { owner: e.target.value })}/>
        </div>
        <div className="field">
          <label htmlFor="f-status">Status</label>
          <span className="pick">
            <select id="f-status" value={f.status} onChange={(e) => { onTrack(f, { status: e.target.value }); say(`Marked ${VO.STATUS_TEXT[e.target.value].toLowerCase()}`); }}>
              {VO.STATUSES.map(s => <option key={s} value={s}>{VO.STATUS_TEXT[s]}</option>)}
            </select>
            <Icon name="chevron" size={16} style={{ transform: 'rotate(90deg)' }}/>
          </span>
        </div>
        <div className="field">
          <label htmlFor="f-due">Due{f.due && f.due < today && !VO.isClosed(f) && <span className="crit"> (overdue)</span>}</label>
          <input id="f-due" type="date" className="inline-inp" value={f.due} onChange={(e) => { if (!e.target.value || VO.isDay(e.target.value)) onTrack(f, { due: e.target.value }); }}/>
        </div>
        <div className="seg due-quick" role="group" aria-label="Set due date from today">
          {quick.map(([label, days]) => <Chip key={label} on={f.due === VO.inDays(days)} onClick={() => onTrack(f, { due: VO.inDays(days) })}>{label}</Chip>)}
        </div>
      </Section>

      {f.noVersion ? (
        <Section title="CVEs it could be">
          <ul className="list">
            {f.cves.map(x => (
              <li key={x.id} className="item"><div className="main"><div className="name">{x.name}</div><div className="sub">{x.what}</div><div className="sub">{nvdLink(x.id)}</div></div></li>
            ))}
          </ul>
        </Section>
      ) : (
        <Section title="Signals">
          <dl className="kv">
            <div><dt>CISA KEV</dt><dd>{c.kev ? `Added ${VO.niceDay(c.kev)}` : 'Not listed'}</dd></div>
            <div><dt>Ransomware use</dt><dd>{c.ransomware ? 'Known, per CISA' : 'Not known to CISA'}</dd></div>
            <div><dt>EPSS</dt><dd>{VO.pct(c.epss)}, {VO.niceDay(window.VEX_KEV.epssAsOf)}</dd></div>
            <div><dt>CVSS</dt><dd>{c.cvss.toFixed(1)} {SEV_WORD[f.sev]}</dd></div>
            <div><dt>Confirm it</dt><dd>{nvdLink(c.id)}</dd></div>
          </dl>
          <p className="hint">EPSS is the estimated chance of exploitation in the next 30 days.</p>
        </Section>
      )}
    </OrgSheet>
  );
}

// ── inventory ───────────────────────────────────────────────────
function OrgInventory({ data, list, current, open }) {
  const [query, setQuery] = React.useState('');
  const [shown, setShown] = React.useState(100);
  const q = query.trim().toLowerCase();
  const rows = data.assets.filter(a => !q || [a.host, a.product, a.owner].some(s => s.toLowerCase().includes(q)));
  const openBy = React.useMemo(() => {
    const m = {};
    list.forEach(f => { const x = m[f.asset.id] = m[f.asset.id] || { all: 0, affected: 0, check: 0 }; x.all++; if (!VO.isClosed(f)) x[f.verdict]++; });
    return m;
  }, [list]);
  const state = (a) => {
    const x = openBy[a.id];
    if (x && x.affected) return <span className="crit">{x.affected} affected</span>;
    if (x && x.check) return <span className="high">{x.check} to check</span>;
    if (x) return 'All closed';
    return VO.findProduct(a.product) ? 'No match' : 'Not covered';
  };
  const uncovered = data.assets.filter(a => !VO.findProduct(a.product)).length;

  return (
    <div className="scroll">
      <header className="head">
        <h1>Inventory</h1>
        <p>{data.assets.length ? plural(data.assets.length, 'asset') : 'What does your org run?'}{uncovered > 0 && `, ${uncovered} not covered by the list`}</p>
      </header>
      <div className="actions">
        <button type="button" className={'btn' + (data.assets.length ? '' : ' btn-primary')} onClick={() => open('import')}>Import CSV</button>
        <button type="button" className="btn" onClick={() => open('new')}>Add by hand</button>
      </div>
      {!data.assets.length ? (
        <p className="prose" style={{ marginTop: 24 }}>Start with what faces the internet: firewalls, VPNs, mail, file transfer and wikis. A product and its exact version are what matter most.</p>
      ) : (
        <>
          <div style={{ marginTop: 16 }}><Search value={query} onChange={setQuery} placeholder="Search host, product or owner"/></div>
          {rows.length === 0
            ? <p className="dim" style={{ padding: '32px 0', textAlign: 'center' }}>No assets match that search.</p>
            : <div className="list" style={{ marginTop: 8 }}>
                {rows.slice(0, shown).map(a => (
                  <button type="button" key={a.id} className="item" aria-current={current === a.id ? 'true' : undefined} onClick={() => open(a.id)}>
                    <div className="main">
                      <div className="name">{a.host}</div>
                      <div className="sub">{a.product}{a.version ? ` ${a.version}` : ', no version'}</div>
                      <div className="sub">{VO.EXPOSURE_WORD[a.exposed]}{a.owner && `, ${a.owner}`}</div>
                    </div>
                    <div className="end">{state(a)}</div>
                  </button>
                ))}
              </div>}
          {rows.length > shown && <button type="button" className="btn wide" onClick={() => setShown(s => s + 100)}>Show 100 more of {rows.length - shown}</button>}
          <p className="org-note">"Not covered" means this list has nothing on that product, so VEX can't say anything about it.</p>
          <button type="button" className="btn wide" onClick={() => download(`${fileStem(data)}-inventory.csv`, VO.inventoryCsv(data.assets), 'text/csv;charset=utf-8')}>Export inventory as CSV</button>
        </>
      )}
    </div>
  );
}

const COMMON = ['fortios', 'exchange', 'netscaler', 'confluence', 'vcenter', 'openssh'];

function AssetSheet({ asset, onClose, onSave, onDelete }) {
  const blank = { host: '', product: '', version: '', owner: '', exposed: 'unknown' };
  const [a, setA] = React.useState(asset || blank);
  const [tried, setTried] = React.useState(false);
  const hostRef = React.useRef(null);
  const set = (patch) => setA(x => ({ ...x, ...patch }));
  const product = VO.findProduct(a.product);
  const typed = a.product.trim().toLowerCase();
  const all = window.VEX_KEV.products;
  const suggest = product ? [] : typed ? all.filter(p => typed.split(/\s+/).some(w => w.length > 1 && p.name.toLowerCase().includes(w))).slice(0, 5) : COMMON.map(id => all.find(p => p.id === id));
  const v = product && VO.readVersion(product, a.version, a.product);
  const ready = a.host.trim() && a.product.trim();

  const submit = (again) => {
    if (!ready) { setTried(true); return; }
    onSave({ ...a, host: VO.cut(a.host), product: VO.cut(a.product), version: VO.cut(a.version), owner: VO.cut(a.owner) }, again);
    if (again) { setA({ ...blank, owner: a.owner }); setTried(false); hostRef.current.focus(); }
  };
  const productHint = !typed ? null : product ? `VEX reads this as ${product.name}.` : 'This isn\'t on the built-in list. You can still save it, but VEX can\'t match it.';
  const versionHint = !product ? 'As the product shows it.'
    : !a.version.trim() ? `For example ${product.eg}. Without it, this shows as "Check this".`
    : v.hold ? `${v.hold} It will show as "Check this". Try a form like ${product.eg}.`
    : v.partial ? `This isn't exact, so some CVEs may show as "Check this". A full version looks like ${product.eg}.` : 'VEX can read this version.';

  return (
    <OrgSheet title={asset ? 'Edit asset' : 'Add an asset'} onClose={onClose}
      foot={<>
        {!asset && <button type="button" className="btn" onClick={() => submit(true)}>Save, add another</button>}
        <button type="submit" form="asset-form" className="btn btn-primary">Save</button>
      </>}>
      <form id="asset-form" className="fields" noValidate onSubmit={(e) => { e.preventDefault(); submit(false); }}>
        <OrgField id="a-host" label="Hostname" hint={tried && !a.host.trim() ? <span className="crit">Add a hostname.</span> : null}>
          <input id="a-host" ref={hostRef} className="inp" value={a.host} maxLength={200} autoCapitalize="none" autoCorrect="off" spellCheck="false" autoComplete="off" onChange={(e) => set({ host: e.target.value })}/>
        </OrgField>
        <OrgField id="a-product" label="Product" hint={tried && !typed ? <span className="crit">Add a product.</span> : productHint}>
          <input id="a-product" className="inp" value={a.product} maxLength={200} autoComplete="off" autoCorrect="off" spellCheck="false" onChange={(e) => set({ product: e.target.value })}/>
          {suggest.length > 0 && (
            <div className="chips tight" role="group" aria-label="Product suggestions">
              {suggest.map(p => <Chip key={p.id} onClick={() => set({ product: p.name })}>{p.name}</Chip>)}
            </div>
          )}
        </OrgField>
        <OrgField id="a-version" label="Version" hint={versionHint}>
          <input id="a-version" className="inp" value={a.version} maxLength={200} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck="false" aria-describedby="a-version-hint" onChange={(e) => set({ version: e.target.value })}/>
        </OrgField>
        <OrgField id="a-owner" label="Owner"><input id="a-owner" className="inp" value={a.owner} maxLength={200} autoComplete="off" onChange={(e) => set({ owner: e.target.value })}/></OrgField>
        <div className="org-field" role="group" aria-labelledby="a-exposed">
          <span className="label" id="a-exposed">Can the internet reach it?</span>
          <div className="chips tight">
            {[['yes', 'Yes'], ['no', 'No'], ['unknown', 'Not sure']].map(([k, label]) => <Chip key={k} on={a.exposed === k} onClick={() => set({ exposed: k })}>{label}</Chip>)}
          </div>
        </div>
      </form>
      {asset && <div className="stack" style={{ marginTop: 32 }}><SureButton label="Delete asset" sure={`Delete ${asset.host}? Its owner, status and due dates go too.`} onSure={() => onDelete(asset.id)}/></div>}
    </OrgSheet>
  );
}

function ImportSheet({ has, onClose, onImport }) {
  const [text, setText] = React.useState('');
  const [replace, setReplace] = React.useState(false);
  const [error, setError] = React.useState('');
  const got = React.useMemo(() => (text.trim() ? VO.readInventory(text) : null), [text]);
  const known = got ? got.assets.filter(a => VO.findProduct(a.product)).length : 0;
  const n = got ? got.assets.length : 0;

  const load = async (file) => {
    setError('');
    if (/\.(xlsx?|numbers|ods)$/i.test(file.name)) { setError('That is a spreadsheet file. Save it as CSV first, or copy the cells and paste them here.'); return; }
    if (file.size > 3e6) { setError('That file is over 3 MB. Split it into smaller files.'); return; }
    try { setText(await readFile(file)); } catch (e) { setError('That file could not be read.'); }
  };

  return (
    <OrgSheet title="Import CSV" onClose={onClose}
      foot={<button type="button" className="btn btn-primary" disabled={!n} onClick={() => onImport(got.assets, replace)}>{n ? `Import ${plural(n, 'asset')}` : 'Import'}</button>}>
      <p className="prose" style={{ marginTop: 0 }}>Columns: hostname, product, version, owner, internet exposed (yes or no). Cells copied from a spreadsheet work too.</p>
      <div className="actions" style={{ margin: '16px 0' }}>
        <FileButton accept=".csv,.tsv,.txt,text/csv,text/plain" onFile={load}>Choose a file</FileButton>
        <button type="button" className="btn" onClick={() => download('vex-inventory-template.csv', VO.TEMPLATE, 'text/csv;charset=utf-8')}>Get template</button>
      </div>
      <OrgField id="csv" label="Or paste rows here">
        <textarea id="csv" className="inp area" value={text} spellCheck="false" autoCapitalize="none" autoCorrect="off"
          placeholder={'hostname,product,version,owner,internet_exposed\nfw-01,FortiOS,7.4.2,netsec,yes'} onChange={(e) => { setText(e.target.value); setError(''); }}/>
      </OrgField>
      <div role="status">
        {error && <p className="crit">{error}</p>}
        {got && (
          <Section title={n ? `${plural(n, 'asset')} ready to import` : 'Nothing to import yet'}>
            {n > 0 && <p className="prose">{known} on a product the list covers, {n - known} not covered.{got.noHeader && ' No header row was found, so columns are read in the order above.'}</p>}
            {got.examples > 0 && <p className="prose">{plural(got.examples, 'template example')} left out.</p>}
            {got.problems.length > 0 && (
              <ul className="bullets">
                {got.problems.slice(0, 6).map((p, i) => <li key={i}>{p}</li>)}
                {got.problems.length > 6 && <li>And {got.problems.length - 6} more like these.</li>}
              </ul>
            )}
          </Section>
        )}
      </div>
      {n > 0 && (
        <ul className="list" style={{ marginTop: 12 }}>
          {got.assets.slice(0, 5).map((a, i) => (
            <li key={i} className="item"><div className="main"><div className="name">{a.host}</div><div className="sub">{a.product}{a.version ? ` ${a.version}` : ', no version'}</div></div><div className="end">{VO.EXPOSURE_WORD[a.exposed]}</div></li>
          ))}
          {n > 5 && <li className="item"><span className="dim">And {n - 5} more</span></li>}
        </ul>
      )}
      {n > 0 && has && (
        <div className="org-field" role="group" aria-label="How to import" style={{ marginTop: 24 }}>
          <div className="chips tight">
            <Chip on={!replace} onClick={() => setReplace(false)}>Add and update</Chip>
            <Chip on={replace} onClick={() => setReplace(true)}>Replace inventory</Chip>
          </div>
          <p className="hint">{replace ? 'Assets that aren\'t in this file are removed.' : 'The same host and product is updated. Everything else stays.'}</p>
        </div>
      )}
    </OrgSheet>
  );
}

// ── summary ─────────────────────────────────────────────────────
function OrgSummary({ data, list, save, say }) {
  const [every, setEvery] = React.useState(false);
  const text = VO.summary(data, list, { limit: every ? Infinity : 5 });
  return (
    <div className="scroll">
      <header className="head"><h1>On-call summary</h1><p>Copy it into a text, chat or handover note.</p></header>
      <OrgField id="s-oncall" label="On call now"><input id="s-oncall" className="inp" value={data.org.oncall} maxLength={80} autoComplete="off" onChange={(e) => save(d => ({ ...d, org: { ...d.org, oncall: e.target.value } }))}/></OrgField>
      <div className="chips" role="group" aria-label="How much to include">
        <Chip on={!every} onClick={() => setEvery(false)}>Top 5</Chip>
        <Chip on={every} onClick={() => setEvery(true)}>Everything not closed</Chip>
      </div>
      <button type="button" className="btn btn-primary wide" style={{ marginTop: 4 }} onClick={async () => say(await copyText(text) ? 'Summary copied' : 'Couldn\'t copy. Select the text instead.')}>Copy summary</button>
      <pre className="code plain" tabIndex={0} aria-label="Summary text">{text}</pre>
    </div>
  );
}

// ── settings ────────────────────────────────────────────────────
function OrgSettings({ data, save, open, onRestore, onReset, say }) {
  return (
    <div className="scroll">
      <header className="head"><h1>Setup</h1></header>
      <div className="fields">
        <OrgField id="e-name" label="Org name"><input id="e-name" className="inp" value={data.org.name} maxLength={80} autoComplete="organization" onChange={(e) => save(d => ({ ...d, org: { ...d.org, name: e.target.value } }))}/></OrgField>
        <OrgField id="e-oncall" label="On call now"><input id="e-oncall" className="inp" value={data.org.oncall} maxLength={80} autoComplete="off" onChange={(e) => save(d => ({ ...d, org: { ...d.org, oncall: e.target.value } }))}/></OrgField>
      </div>
      <Section title="How it works">
        <HowItWorks/>
        <button type="button" className="btn wide" style={{ marginTop: 16 }} onClick={() => open('list')}>See the CVE list</button>
      </Section>
      <Section title="Your data">
        <p className="prose">Clearing site data also clears this, so keep a backup. A backup holds your full inventory, so store it like one.</p>
        <div className="stack" style={{ marginTop: 16 }}>
          <button type="button" className="btn" onClick={() => { download(`${fileStem(data)}-backup-${VO.isoDay(new Date())}.json`, VO.backup(data), 'application/json'); say('Backup downloaded'); }}>Download backup</button>
          <FileButton accept=".json,application/json" onFile={onRestore}>Restore a backup</FileButton>
          <SureButton label="Reset everything" sure="Delete your org, inventory and tracking from this browser? This can't be undone." onSure={onReset}/>
        </div>
      </Section>
    </div>
  );
}

function ListSheet({ onClose }) {
  const L = window.VEX_KEV;
  const name = Object.fromEntries(L.products.map(p => [p.id, p.name]));
  return (
    <OrgSheet title="The CVE list" onClose={onClose} sub={<p>Dated {LIST_DATE}</p>}>
      <p className="prose" style={{ marginTop: 0 }}>
        {L.cves.length} well-known exploited or high-risk CVEs, a small part of the {L.kevTotal.toLocaleString('en-US')} that CISA had listed on that date.
        {' '}{ON_KEV} are on CISA KEV. The other {L.cves.length - ON_KEV} are marked. Ranges come from the public CVE records, so confirm on NVD or with the vendor before you act.
      </p>
      <ul className="list" style={{ marginTop: 12 }}>
        {L.cves.map(c => (
          <li key={c.id} className="item">
            <div className="main">
              <div className="name">{c.name}</div>
              <div className="sub">{Object.keys(c.affects).map(id => name[id]).join(', ')}</div>
              <div className="sub">{nvdLink(c.id)}, {c.kev ? `KEV ${VO.niceDay(c.kev)}` : 'not on KEV'}</div>
            </div>
          </li>
        ))}
      </ul>
    </OrgSheet>
  );
}

// Restoring over existing data asks first
function RestoreSheet({ next, onClose, onYes }) {
  return (
    <OrgSheet title="Restore this backup?" onClose={onClose}
      foot={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn btn-primary" onClick={onYes}>Replace my data</button></>}>
      <p className="prose" style={{ marginTop: 0 }}>The backup has {next.org.name || 'an unnamed org'} with {plural(next.assets.length, 'asset')}. It replaces everything saved here now.</p>
    </OrgSheet>
  );
}

// ── shell ───────────────────────────────────────────────────────
const ORG_TABS = [['findings', 'list', 'Findings'], ['inventory', 'server', 'Inventory'], ['summary', 'bell', 'Summary'], ['settings', 'settings', 'Setup']];

function OrgApp({ store }) {
  const { data, problem, save, wipe } = store;
  const wide = useWide();
  const [tab, setTab] = React.useState(data.assets.length ? 'findings' : 'inventory');
  const [sheet, setSheet] = React.useState(null); // { kind, id }
  const [pending, setPending] = React.useState(null);
  const [toast, setToast] = React.useState(null);
  const timer = React.useRef(null);
  const opener = React.useRef(null);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  const list = React.useMemo(() => VO.findings(data), [data]);
  const say = (msg) => { setToast(msg); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 2600); };
  const show = (s) => { opener.current = document.activeElement; setToast(null); setSheet(s); };
  const close = () => {
    setSheet(null); setPending(null);
    const el = opener.current;
    setTimeout(() => { if (el && el.isConnected) el.focus(); }, 0);
  };
  const go = (next) => { setToast(null); setSheet(null); setPending(null); setTab(next); };

  const track = (f, patch) => save(d => {
    const stamp = patch.status ? { of: VO.stampOf(f.asset) } : {};
    // a reopened finding keeps showing as open even if only the owner is edited
    return { ...d, track: { ...d.track, [f.id]: { ...d.track[f.id], status: f.status, ...patch, ...stamp } } };
  });

  const matchesFor = (assets, ids) => VO.findings({ ...data, assets }).filter(f => ids.has(f.asset.id) && !VO.isClosed(f)).length;
  const saveAsset = (a, again) => {
    const next = a.id ? a : { ...a, id: VO.newId() };
    const assets = a.id ? data.assets.map(x => (x.id === a.id ? next : x)) : [...data.assets, next];
    save(d => ({ ...d, assets }));
    if (!again) close();
    const n = matchesFor(assets, new Set([next.id]));
    say(`${next.host} saved, ${n ? `${plural(n, 'open finding')}` : 'nothing on the list matched'}`);
  };
  const dropTracks = (assets, track0) => {
    const ids = new Set(assets.map(a => a.id));
    return Object.fromEntries(Object.entries(track0).filter(([k]) => ids.has(k.split(':')[0])));
  };
  const deleteAsset = (id) => {
    save(d => { const assets = d.assets.filter(a => a.id !== id); return { ...d, assets, track: dropTracks(assets, d.track) }; });
    close(); say('Asset deleted');
  };
  const importAssets = (rows, replace) => {
    const r = VO.mergeAssets(data.assets, rows, replace);
    save(d => ({ ...d, assets: r.assets, track: dropTracks(r.assets, d.track) }));
    go('findings');
    say([(r.added || !r.updated) && `${plural(r.added, 'asset')} added`, r.updated && `${r.updated} updated`, r.removed && `${r.removed} removed`].filter(Boolean).join(', '));
  };
  const loadExample = () => {
    const assets = EXAMPLE_ASSETS.map(([host, product, version, owner, exposed]) => ({ id: VO.newId(), host, product, version, owner, exposed }));
    save(d => ({ ...d, org: { ...EXAMPLE_ORG }, assets, track: {} }));
    go('findings'); say('Example company loaded');
  };
  const apply = (next) => { save(() => ({ ...next, mode: 'org' })); go(next.assets.length ? 'findings' : 'inventory'); say('Backup restored'); };
  const restoreFile = async (file) => {
    let next = null;
    try { next = VO.restore(await readFile(file)); } catch (e) { /* reported below */ }
    if (!next) { say('That isn\'t a VEX backup file. Nothing changed.'); return; }
    if (data.assets.length || data.org.name) { setPending(next); show({ kind: 'restore' }); } else apply(next);
  };

  const started = !!data.org.name || data.assets.length > 0 || tab === 'settings';
  const finding = sheet && sheet.kind === 'finding' ? list.find(f => f.id === sheet.id) : null;
  const asset = sheet && sheet.kind === 'asset' ? data.assets.find(a => a.id === sheet.id) : null;
  const openInventory = (id) => show(id === 'import' || id === 'new' ? { kind: id } : { kind: 'asset', id });
  const pane = !started || !sheet ? null
    : finding ? <OrgFindingSheet key={finding.id} f={finding} onClose={close} onTrack={track} say={say} editAsset={(id) => setSheet({ kind: 'asset', id })}/>
    : asset ? <AssetSheet key={asset.id} asset={asset} onClose={close} onSave={saveAsset} onDelete={deleteAsset}/>
    : sheet.kind === 'new' ? <AssetSheet key="new" onClose={close} onSave={saveAsset}/>
    : sheet.kind === 'import' ? <ImportSheet key="import" has={data.assets.length > 0} onClose={close} onImport={importAssets}/>
    : sheet.kind === 'list' ? <ListSheet key="list" onClose={close}/>
    : sheet.kind === 'restore' && pending ? <RestoreSheet key="restore" next={pending} onClose={close} onYes={() => apply(pending)}/>
    : null;

  return (
    <div className="stage desk-stage">
      {problem && (
        <p className="save-problem" role="alert">
          {problem === 'blocked' ? 'This browser isn\'t saving your changes. Download a backup from Setup before you close the page.' : 'Your saved data could not be read, so VEX started empty. A copy of the old data is still in this browser.'}
        </p>
      )}
      <div className={'app desk' + (pane ? ' has-pane' : '')}>
        {!started ? (
          <div className="screen"><OrgStart onDone={(org) => { save(d => ({ ...d, org })); go('inventory'); }} onExample={loadExample} onRestore={restoreFile}/></div>
        ) : (
          <div className="screen" {...(pane && !wide ? { inert: '' } : {})}>
            {tab === 'findings' && <OrgFindings data={data} list={list} current={finding && finding.id} open={(id) => show({ kind: 'finding', id })} go={go}/>}
            {tab === 'inventory' && <OrgInventory data={data} list={list} current={asset && asset.id} open={openInventory}/>}
            {tab === 'summary' && <OrgSummary data={data} list={list} save={save} say={say}/>}
            {tab === 'settings' && <OrgSettings data={data} save={save} open={(kind) => show({ kind })} onRestore={restoreFile} onReset={() => { wipe(); go('inventory'); say('Everything was deleted'); }} say={say}/>}
            <nav className="tab-bar" aria-label="Your org">
              {ORG_TABS.map(([k, icon, label]) => <TabBtn key={k} icon={icon} label={label} on={tab === k} onClick={() => go(k)}/>)}
            </nav>
          </div>
        )}
        {pane}
        <div role="status">{toast && <div className="toast" key={toast}>{toast}</div>}</div>
      </div>
    </div>
  );
}

// ── sample or your org ──────────────────────────────────────────
function Root() {
  const store = useOrgStore();
  const { data, save } = store;
  const org = data.mode === 'org';
  const pick = (mode) => { if (mode !== data.mode) save(d => ({ ...d, mode })); };
  return (
    <>
      {ReactDOM.createPortal(
        <div className="mode" role="group" aria-label="Data shown">
          <button type="button" aria-pressed={!org} onClick={() => pick('sample')}>Sample data</button>
          <button type="button" aria-pressed={org} onClick={() => pick('org')}>{data.org.name ? 'Your org' : 'Set up for your org'}</button>
        </div>, document.getElementById('mode'))}
      {org ? <OrgApp store={store}/> : <App/>}
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<Root/>);
