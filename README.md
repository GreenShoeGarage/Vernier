# VERNIER

Field Instrument 049. A sensor and instrument calibration logbook.

VERNIER is named for Pierre Vernier's 17th-century auxiliary scale, the mechanism that lets a calibrated instrument be read to its tolerance. The name is the job: VERNIER resolves the record of a measurement to the band around its reference.

## Build status

Version 0.3.0, Phase 3. Single-file HTML, dark mode default with three additional themes, no build step, no external dependencies beyond Google Fonts.

Schema is now `vernier/logbook@3`. Older `@1` and `@2` logbooks load and upgrade silently via a migration that backfills empty sticker and photo arrays, default uncertainty objects, blank degrees-of-freedom fields on existing uncertainty contributors, and a default settings block (brass theme, simple decision rule, guard-band multiplier 1, 95% confidence). Phase 1 and Phase 2 backups import without loss.

The Phase 2 deferral list is now closed.

## What's new in Phase 3

- **Standalone certificate document.** Each saved calibration can be opened in a full-screen viewer that renders the certificate as a printable letter-sized sheet on a cream background, distinct from the existing print-stylesheet mode. The same viewer offers a one-click download that produces a self-contained HTML file with embedded styling; that file opens correctly in any browser without needing the rest of VERNIER. The certificate now also records the decision rule (simple or guard-banded) used to evaluate each point.
- **Photo attachments per instrument.** Each instrument carries up to eight photos. Uploads are read client-side and resized via canvas to a longest-dimension cap of 1200 pixels at 0.78 JPEG quality before being stored as base64 data URLs in the logbook. Photos render as a grid on the instrument detail page with hover-to-delete and a fullscreen lightbox viewer. Captions default to the original filename and can be edited later via the JSON export path.
- **Progressive Web App.** A manifest is generated at runtime as a blob URL with an inline SVG icon, the install prompt is wired through the Settings tab when the browser exposes it, and `display-mode: standalone` is detected and reported in the PWA status line. An optional `vernier-sw.js` sidecar ships alongside the main HTML; when present and the page is served over HTTP or HTTPS, it is registered automatically and adds offline caching via network-first for the main document and cache-first for Google Fonts.
- **Four themes.** Brass (default), Slate (cool grays), Copper (warm), and Olive (field). Themes swap CSS variable values via a `data-theme` attribute on body and are persisted with the logbook so a single facility's logbook can have its own visual identity.
- **Welch-Satterthwaite effective degrees of freedom.** Each uncertainty contributor now carries a DoF field, blank by default (interpreted as infinite, which is the Type B default). The uncertainty modal computes effective DoF using `nu_eff = u_c^4 / sum(u_i^4 / nu_i)`, displays it alongside the combined and expanded uncertainty, and uses it to recommend a coverage factor `k` from a Student's t lookup at the configured confidence level. The recommendation is informational; the chosen `k` is not overridden.
- **ILAC G8 guard-banded decision rules.** A facility-wide decision rule setting toggles between simple in-tolerance evaluation and a three-zone guard-banded mode. In guard-banded mode, a point is Pass if its deviation is within `tolerance - g*U`, Fail if it is beyond `tolerance + g*U`, and Conditional otherwise. The guard-band multiplier `g` is configurable (default 1.0, the ILAC G8 starting point). The points editor, calibration history result chips, instrument card border, and standalone certificate all respect the configured rule.

Phase 1 and Phase 2 are unchanged: facility header, instruments inventory, standards inventory, per-instrument calibration form, status calculation, dashboard with stat cards and the vernier-scale recall pip strip, recent calibrations list, JSON export and import, clear-all, mobile-responsive at 768 / 540 / 380, uncertainty budgets per point with six distributions, TUR per point flagged at 4:1, Timeline tab with schedule bars, sticker tracking with seven stamp types, adjustment history panel, inline SVG drift plots per matched setpoint, and print certificate with U and TUR columns.

## Data model

State persisted to localStorage under the key `vernier.logbook.v1`. Schema tag `vernier/logbook@3`.

```
{
  schema: 'vernier/logbook@3',
  version: '0.3.0',
  facility: { name, address, custodian },
  settings: {                                      // Phase 3
    theme: 'brass' | 'slate' | 'copper' | 'olive',
    decisionRule: 'simple' | 'guard-banded',
    guardBandMultiplier: 1.0,
    confidenceLevel: 95 | 99
  },
  instruments: [
    {
      id, assetTag, category, manufacturer, model, serial, description,
      range, resolution, tolerance, acquired,
      recallIntervalMonths, currentStatus, location, notes,
      stickers: [ { id, type, appliedDate, appliedBy, location, notes } ],
      photos: [ { id, dataUrl, caption, addedDate } ]    // Phase 3
    }
  ],
  standards: [
    { id, assetTag, description, manufacturer, model, serial,
      traceability, certNumber, certDate, certExpiry, uncertainty, notes }
  ],
  calibrations: [
    {
      id, instrumentId, date, technician,
      standardIds: [],
      environment: { temperature, humidity, pressure },
      points: [
        {
          nominal, asFound, asLeft, tolerance, units,
          uncertainty: {
            k,
            contributors: [
              { source, value, distribution, sensitivity, dof }   // dof added in Phase 3
            ]
          }
        }
      ],
      result, adjustment, nextDue, notes, certificateNumber
    }
  ]
}
```

Status enum: `in-spec | due-soon | overdue | out-of-tolerance | in-repair | retired | uncalibrated`.

Categories: electrical, pressure, temperature, mass, dimensional, flow, time, other.

Sticker types: CAL, CAL-VOID, LIMITED USE, FOR REFERENCE ONLY, DO NOT USE, OUT OF SERVICE, OTHER.

Distributions: normal (divisor 1), normal-95 (divisor 2), normal-99 (divisor 2.58), rectangular (divisor sqrt(3)), triangular (divisor sqrt(6)), u-shaped (divisor sqrt(2)).

Themes: brass (default), slate, copper, olive.

Decision rules: simple, guard-banded. Result enum per point: `pass | fail | conditional | none`. The conditional zone exists only in guard-banded mode.

Photo storage is base64 data URLs in localStorage. Max eight per instrument, with each photo resized to a longest-dimension cap of 1200 pixels at 0.78 JPEG quality before storage. Plan accordingly: a facility with twenty instruments and the photo cap will use roughly 5 MB of localStorage, which is typically the browser quota.

## Math

### Uncertainty (simplified GUM-style)

For each contributor i:

    u_i = |c_i * value_i| / divisor(distribution_i)

The sensitivity coefficient `c_i` defaults to 1. The divisor converts the user-supplied half-width into a standard uncertainty assuming the chosen distribution.

Combined standard uncertainty (assumes uncorrelated contributors):

    u_c = sqrt(sum(u_i^2))

Expanded uncertainty at user-chosen coverage factor k:

    U = k * u_c

### Welch-Satterthwaite effective degrees of freedom

    nu_eff = u_c^4 / sum(u_i^4 / nu_i)

Contributors with blank DoF are treated as having infinite degrees of freedom (Type B). Their term contributes zero to the denominator. When all contributors are Type B, `nu_eff` is `Infinity` and the recommended k collapses to the normal value at the chosen confidence (1.960 at 95%, 2.576 at 99%).

The recommended coverage factor is looked up from a Student's t table at the configured confidence level and `nu_eff`, with linear interpolation between table entries. The table covers DoF = 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 120, 200, 500, 1000. For DoF below 1 the value is clamped to the DoF=1 row.

### TUR

    TUR = |tolerance| / U

A 4:1 TUR is the conventional shop threshold below which decision risk becomes high enough to warrant guard-banding or a better reference standard. VERNIER flags but does not enforce this.

### Guard-banded decision rule (ILAC G8 style)

Given a point's expanded uncertainty U, tolerance t, and a guard-band multiplier g:

    acceptance limit = t - g*U      (pass when |reading - nominal| <= this)
    rejection limit  = t + g*U      (fail when |reading - nominal| >  this)
    conditional zone = between the two limits

The simple rule (the only rule available before Phase 3) is recovered exactly by setting g = 0, or equivalently by selecting "Simple in-tolerance" in Settings.

## Terminology

Used as the metrology community uses them. No paraphrasing.

- **As-found**: the instrument's reading before any adjustment.
- **As-left**: the instrument's reading after any adjustment.
- **Tolerance**: the allowable deviation from the reference value.
- **Traceability**: the unbroken chain of comparisons linking the instrument's reading to a recognized national or international standard.
- **Recall interval**: the time between scheduled calibrations.
- **Standard uncertainty (u)**: an uncertainty expressed as a standard deviation.
- **Combined standard uncertainty (u_c)**: the RSS of the standard uncertainty contributions.
- **Expanded uncertainty (U)**: u_c multiplied by a coverage factor k.
- **Coverage factor (k)**: the multiplier applied to u_c to obtain U at a chosen confidence level.
- **Effective degrees of freedom (nu_eff)**: the Welch-Satterthwaite estimate of the degrees of freedom for the combined uncertainty.
- **TUR**: Test Uncertainty Ratio, tolerance divided by expanded uncertainty.
- **Guard band (g)**: a multiplier on U that shrinks the acceptance zone from the tolerance band, used to bound the probability of an incorrect accept/reject decision.

Pass/fail evaluation uses `|reading - nominal|` against `|tolerance|` for the simple rule, with the guard-banded refinement above when enabled. The as-left value is used when present, falling back to as-found if as-left is blank. A small epsilon (1e-9 of tolerance plus a 1e-12 absolute floor) absorbs IEEE-754 representation noise so readings typed exactly at the tolerance edge evaluate as pass.

## Files

- `vernier.html` is the complete application as a single file. Opens via `file://` or any HTTP origin. No build step.
- `vernier-sw.js` is an optional service worker sidecar. Drop it in the same directory as `vernier.html` when serving over HTTP or HTTPS to enable offline caching. VERNIER detects and registers it automatically. Not needed for file:// use.

## Scope limits

These are honest constraints, not marketing softeners.

- VERNIER is not an ISO 17025 quality management system. It does not enforce procedural controls, document approval workflows, training records, or any other QMS requirements.
- VERNIER does not perform actual measurements. It is a record-keeping tool. The user provides the readings.
- VERNIER does not validate that the standards used are themselves in calibration. The user enters the standard's certificate number, date, and expiry, but VERNIER does not chain back to NIST or any other authority.
- Uncertainty calculations are simplified shop-floor budgets. VERNIER assumes uncorrelated contributors (no covariance terms) and does not derive Type A uncertainty from raw observation series; the user enters the standard uncertainty for that contributor directly. Welch-Satterthwaite is now applied to recommend a coverage factor, but the choice of k is left to the user.
- The Student's t table used for the recommended k is interpolated linearly between 25 published rows. This is acceptable for shop-floor confidence-level estimates but is not the right tool for rigorous statistical inference at small DoF; use a proper statistical package for those cases.
- Pass/fail can be evaluated by simple in-tolerance testing or by an ILAC G8 guard-banded decision rule with a configurable multiplier. The rule applies at the point level; VERNIER does not compute a probability of false accept or false reject.
- Drift plots show as-found versus time with a tolerance band. They do not fit a regression line, project a future drift, or compute reliability metrics. They are visual aids, not statistical inference.
- Photo storage uses localStorage (typically a 5 MB quota). The cap is eight photos per instrument with mandatory canvas resizing, but a fleet of dozens of instruments with many photos each will run out of room. Use the JSON export path for backups and consider trimming the photo set if the quota is approached.
- PWA install requires the page to be served from an HTTP or HTTPS origin. From `file://`, the page still works fully, but the install prompt is not available.
- For binding metrology work, use an accredited calibration laboratory. Look for ISO 17025 accreditation through A2LA, NVLAP, or equivalent.

## Conventions

- Single-file HTML for the main application. All CSS and JS inline. Opens via `file://`. No build step.
- Optional `vernier-sw.js` sidecar for PWA offline caching.
- No external dependencies beyond Google Fonts (Fraunces, Oswald, Inter, JetBrains Mono).
- Dark mode default with three additional themes. Print mode flips to white.
- State persisted to localStorage. No backend, no server, no telemetry.
- Mobile-responsive at 768, 540, and 380 breakpoints.
- No em dashes anywhere.

## Validation performed

- Line count: 6324 (vernier.html), 70 (vernier-sw.js)
- Em dash count (U+2014): 0 in both files
- En dash count (U+2013): 0 in both files
- CSS brace balance: 383 open, 383 close
- JS syntax: `node --check` passes on extracted inline script of vernier.html and on vernier-sw.js
- HTML structural balance verified: div (597/597), section (6/6), form (4/4), table (7/7), tbody (7/7), thead (7/7), tr (18/18), button (52/52), script (1/1). The html, head, body, and style counts read as 2/2 each because the standalone certificate generator embeds a full HTML document inside a JS string literal; both copies are balanced.
- Logic test: 87 of 87 assertions pass, broken down as:
  - Phase 1 regression (22): status classification at in-spec / due-soon / overdue boundaries, override statuses, uncalibrated handling, addMonths arithmetic, in-band and edge-of-band pass cases, out-of-band fail cases on both sides of nominal, as-found fallback, as-left precedence, missing-data handling, negative tolerance via absolute value, zero-nominal case.
  - Phase 2 regression (32): all six distribution divisors including unknown fallback, standard uncertainty with sensitivity coefficient, RSS combination of two equal contributors, empty and invalid input handling, expanded uncertainty as k times combined, TUR computation at 2.5:1 and 5:1, NaN behavior when tolerance or uncertainty is missing, drift series binning at 1% within and beyond threshold, series sorting, point count per series, asFound preference, empty result when fewer than two calibrations exist.
  - Phase 3 new (33): Welch-Satterthwaite at single Type A, two equal Type A, all Type B (returns Infinity), mixed Type A and Type B, and empty contributor list; Student's t lookup at nu = 1, 10, 11 (interpolated), and Infinity for both 95% and 99% confidence, and nu = 0.5 clamping to the nu = 1 row; recommendedK chains the two for two-contributor, all-Type-B at both confidence levels, and empty inputs; guard-banded decision rule at deep-in-band Pass, mid-guard-band Conditional, beyond-reject Fail, exactly at the acceptance limit Pass, exactly at the tolerance limit Conditional, g = 0 collapse-to-simple, and graceful fallback to simple when no uncertainty budget exists; schema migration v2 to v3 bumps the schema tag, adds the photos array per instrument, preserves existing stickers, backfills settings with default theme brass / decision rule simple / guard-band multiplier 1 / confidence 95, and adds blank DoF fields to existing contributors; v3 idempotency preserves photos, theme, decision rule, guard-band multiplier, and confidence level on a second migration pass.

Validation that requires browser interaction and was not exercised here: visual rendering of the four themes (the brass default, the cool slate, the warm copper, the olive field theme) including the gradient and accent color swaps; photo upload through the file picker, canvas resize, lightbox display, and delete; the standalone certificate viewer overlay including the cream sheet rendering, the Download as HTML button producing a self-contained file that opens correctly in a fresh browser, and the Print button against a real letter-sized page; the guard-banded decision rule's three-zone Pass/Conditional/Fail rendering in the points editor, calibration result chips, and standalone certificate; the Welch-Satterthwaite recommended-k advisory updating live in the uncertainty modal as contributor DoF values are edited; the PWA install prompt flow including `beforeinstallprompt`, `appinstalled`, and the standalone display-mode detection; service worker registration with and without the optional sidecar present; schema migration applied to a real Phase 1 or Phase 2 JSON backup loaded through the Import path.

## License

GPL-3.0

Copyright M.B. Parks, Green Shoe Garage, Cumberland, Maryland.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU General Public License for more details.
