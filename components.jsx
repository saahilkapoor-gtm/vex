// Shared atoms: icons, severity score, status, section, display helpers

// ── icons (inline svg) ──────────────────────────────────────────
const Icon = ({ name, size = 18, ...rest }) => {
  const props = {
    'aria-hidden': true,
    width: size, height: size, viewBox: '0 0 24 24',
    fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
    strokeLinecap: 'round', strokeLinejoin: 'round',
    ...rest,
  };
  const paths = {
    scan:    <><circle cx="12" cy="12" r="3"/><path d="M3 12h2M19 12h2M12 3v2M12 19v2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></>,
    radar:   <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12L19 7"/></>,
    list:    <><path d="M4 6h16M4 12h16M4 18h10"/></>,
    server:  <><rect x="3" y="4"  width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><circle cx="7" cy="7.5" r="0.6" fill="currentColor" stroke="none"/><circle cx="7" cy="16.5" r="0.6" fill="currentColor" stroke="none"/></>,
    user:    <><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6"/></>,
    bell:    <><path d="M6 9a6 6 0 0112 0v4l1.5 3h-15L6 13z"/><path d="M10 19a2 2 0 004 0"/></>,
    search:  <><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></>,
    chevron: <><path d="M9 6l6 6-6 6"/></>,
    back:    <><path d="M15 6l-6 6 6 6"/></>,
    plus:    <><path d="M12 5v14M5 12h14"/></>,
    close:   <><path d="M6 6l12 12M6 18L18 6"/></>,
    play:    <><path d="M7 5l12 7-12 7z" fill="currentColor"/></>,
    pause:   <><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></>,
    pulse:   <><path d="M3 12h4l2-7 4 14 2-7h6"/></>,
    shield:  <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></>,
    fire:    <><path d="M12 3c1 4 5 5 5 10a5 5 0 11-10 0c0-2 1-3 2-4 0 1.5 1 2 1 2 0-3 1-5 2-8z"/></>,
    cloud:   <><path d="M7 18a4 4 0 010-8 5 5 0 019.5-1A4 4 0 0117 18z"/></>,
    globe:   <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18"/></>,
    lock:    <><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 018 0v3"/></>,
    chain:   <><path d="M10 14a4 4 0 01-2.83-6.83l2-2A4 4 0 0114 10"/><path d="M14 10a4 4 0 012.83 6.83l-2 2A4 4 0 0110 14"/></>,
    filter:  <><path d="M3 5h18l-7 9v5l-4 2v-7z"/></>,
    flag:    <><path d="M5 21V4h13l-2 4 2 4H5"/></>,
    check:   <><path d="M5 12l4 4 10-10"/></>,
    arrowR:  <><path d="M5 12h14m-5-6l6 6-6 6"/></>,
    settings:<><circle cx="12" cy="12" r="3"/><path d="M19.4 14a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V20a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H4a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H10a1.7 1.7 0 001-1.5V4a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V10a1.7 1.7 0 001.5 1H20a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></>,
    calendar:<><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></>,
    key:     <><circle cx="8" cy="14" r="4"/><path d="M11 11l9-9m-3 0l3 3m-6 3l3 3"/></>,
    refresh: <><path d="M3 12a9 9 0 0115-6.7L21 8M21 12a9 9 0 01-15 6.7L3 16M21 3v5h-5M3 21v-5h5"/></>,
    moveit:  <><path d="M4 16l5-5 4 4 7-7M20 8h-3m3 0v3"/></>,
    pkg:     <><path d="M21 8L12 3 3 8m18 0v8l-9 5-9-5V8m18 0l-9 5m0 0L3 8m9 5v8"/></>,
    vpn:     <><path d="M3 12c0-5 4-9 9-9s9 4 9 9-4 9-9 9"/><path d="M3 12h11m0 0l-3-3m3 3l-3 3"/></>,
    box:     <><rect x="4" y="4" width="16" height="16" rx="2"/></>,
  };
  return <svg {...props}>{paths[name] || null}</svg>;
};

// ── severity: score first, word second ─────────────────────────
const SEV_WORD = { CRIT: 'Critical', HIGH: 'High', MED: 'Medium', LOW: 'Low' };
const Score = ({ sev, score }) => (
  <div className="score" data-s={sev}><b>{score.toFixed(1)}</b>{SEV_WORD[sev]}</div>
);

// ── small pieces ────────────────────────────────────────────────
const Section = ({ title, children }) => (
  <section className="section"><h2>{title}</h2>{children}</section>
);

const Chip = ({ on, onClick, children }) => (
  <button type="button" className="chip" aria-pressed={!!on} onClick={onClick}>{children}</button>
);

const STATUS_WORD = { open: 'Open', triaged: 'Triaged', fixed: 'Fixed', cleared: 'Not affected' };
const Status = ({ st }) => <span className="status" data-st={st}>{STATUS_WORD[st]}</span>;

// ── display helpers (data.js stays as is) ───────────────────────
// 'Log4Shell — Apache Log4j2 JNDI RCE' → ['Log4Shell', 'Apache Log4j2 JNDI RCE']
const splitName = (name) => {
  const [head, ...rest] = name.split(' — ');
  const tail = rest.join(' ');
  return [head, tail.charAt(0).toUpperCase() + tail.slice(1)];
};
const commas = (s) => s.replace(/ · /g, ', ');
const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

// ── relative time ──────────────────────────────────────────────
const relAge = (days) => {
  if (days < 1)  return 'today';
  if (days < 7)  return `${Math.round(days)}d`;
  if (days < 30) return `${Math.round(days/7)}w`;
  if (days < 365) return `${Math.round(days/30)}mo`;
  const y = days / 365;
  return y >= 4 ? `${y.toFixed(1)}y` : `${Math.round(y * 12)}mo`;
};

Object.assign(window, { Icon, Score, SEV_WORD, Section, Chip, Status, splitName, commas, plural, relAge });
