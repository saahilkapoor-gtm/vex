# VEX

A design prototype for a vulnerability scanner built for the person on call, not the dashboard.

**[Live demo](https://saahilkapoorr.github.io/vex/app.html)** · [Landing page](https://saahilkapoorr.github.io/vex/)

![Walkthrough: findings, evidence, impact, fix](docs/demo.gif)

## What you can try

- Watch the simulated scan tick through hosts
- Filter findings and open one to see Evidence, Impact and Fix
- Change status and assignment on a finding

## The idea

Most scanners hand you a dashboard. This one leads with what decides the fix order: CISA KEV listing, EPSS score, public exploit, and whether the host is exposed.

## What is real and what isn't

This is a front-end prototype. Nothing is scanned.

- CVE IDs are real. KEV listings follow the CISA catalog. EPSS values are an illustrative mid-2025 snapshot.
- Hosts, assets, evidence, users, pricing and integrations are made up.

## Run it

No build step, no keys. It loads React from a CDN.

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Designed in Claude Design.
