# VEX

A design prototype for a vulnerability scanner built for the person on call, not the dashboard.

**[Live demo](https://saahilkapoor-gtm.github.io/vex/app.html)** · [Landing page](https://saahilkapoor-gtm.github.io/vex/)

**[Pitch generator](https://saahilkapoor-gtm.github.io/vex/pitch.html)**: for security SDRs and AEs. Pick an exploited CVE, what you sell and who you are writing to, and get a short email. The example company, Harbor & Pine Logistics, is made up, and the emails come from templates.

![Walkthrough: findings, evidence, impact, fix](docs/demo.gif)

## What you can try

- Watch the simulated scan tick through hosts
- Filter findings and open one to see Evidence, Impact and Fix
- Get a sample text alert a few seconds after opening the app, and tap it to open the pitch for that CVE
- Change status, owner and due date on a finding

## The idea

Most scanners hand you a dashboard. This one leads with what decides the fix order: CISA KEV listing, EPSS score, public exploit, and whether the host is exposed.

## What is real and what isn't

This is a front-end prototype. Nothing is scanned.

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
