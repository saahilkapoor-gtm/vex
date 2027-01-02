# VEX

Vulnerability triage for the person on call, not the dashboard. Explore it with sample data, or enter your own inventory and match it against a built-in list of known exploited CVEs.

**[Live demo](https://saahilkapoor-gtm.github.io/vex/app.html)** · [Landing page](https://saahilkapoor-gtm.github.io/vex/)

**[Pitch generator](https://saahilkapoor-gtm.github.io/vex/pitch.html)**: for security SDRs and AEs. Pick an exploited CVE, what you sell and who you are writing to, and get a short email. The example company, Harbor & Pine Logistics, is made up, and the emails come from templates.

![Screenshot of the live demo](https://saahilkapoor-gtm.github.io/images/vex-pitch.png)

## What you can try

- Watch the simulated scan tick through hosts
- Filter findings and open one to see Evidence, Impact and Fix
- Get a sample text alert a few seconds after opening the app, and tap it to open the pitch for that CVE
- Change status, owner and due date on a finding (kept in your browser)
- Load a made-up example company under **Set up for your org** to see inventory matching without typing anything

## Set up for your org

Open the app and choose **Set up for your org**.

1. Enter the org name and who is on call.
2. Add assets by hand, or paste or upload a CSV with hostname, product, version, owner and internet exposed.
3. Read the findings: why each one matched, what to do, owner, status and due date.
4. Copy the on-call summary, export a CSV, or download a backup.

How matching works:

- **Affected version**: the version you typed is inside the CVE's published affected range.
- **Check this**: the product matches, but the version is missing, unreadable, not exact, or can't settle it (for example a Linux package with a backported fix).
- No match does not mean a system is safe. The list covers 20 products and 50 CVEs.

Data is saved in this browser's localStorage. There is no server.

### Update the list

The list is `kev-list.js`, dated 2026-12-30. It does not update itself. To add a CVE, copy an entry, set the ranges from the CVE record and vendor advisory, and change `asOf` once you have rechecked the whole list. Sources: [CISA KEV](https://github.com/cisagov/kev-data), [CVE records](https://github.com/CVEProject/cvelistV5), [FIRST EPSS](https://www.first.org/epss/).

## The idea

Most scanners hand you a dashboard. This one leads with what decides the fix order: CISA KEV listing, EPSS score, public exploit, and whether the host is exposed.

## What is real and what isn't

This is a front-end prototype. Nothing is scanned, in either mode.

Your org:

- KEV dates, CVSS scores, EPSS scores and affected ranges are real, as of 2026-12-30.
- Matching only knows what you typed in.

Sample data:

- Text alerts are samples. Nothing is sent and no feed is watched.
- CVE IDs are real. KEV listings follow the CISA catalog. EPSS values are an illustrative mid-2025 snapshot.
- Hosts, assets, evidence, users and integrations are made up.

## Run it

No build step, no keys. It loads React from a CDN.

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Designed in Claude Design.
