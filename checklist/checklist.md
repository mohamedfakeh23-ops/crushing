# Crushing app — build checklist

Run against the live URL before saying a build is done.

    cd checklist
    npm i puppeteer-core        # once, needs google-chrome on PATH
    node run.mjs https://mohamedfakeh23-ops.github.io/crushing/ 360,412

Every line prints PASS or FAIL with the measured value. Exit code 1 if anything failed.

The app is seeded in the browser only (localStorage `cfg_v4` + `pours_v4`); nothing is written to the repo or to a real phone.

## Rules covered by the runner

| # | Rule | Check |
|---|------|-------|
| L1 | Today shows only unrecorded pours due today (7-day = cast+7, 28-day = cast+28) | rows == the seeded due-today set |
| L2 | Today splits into 7 أيام / 28 يوم, each with its count, when both ages are due | two age heads with counts |
| L3 | The three past days are side-by-side tabs, each with the day, its date and its unrecorded count | 3 tabs, same y, 3 distinct x, counts 2/1/1, first is امبارح |
| L4 | Nothing older than three days, nothing already recorded | the cast-11-days and the fully recorded pours never appear |
| L5 | No English admin furniture on the technician screen | no "Import log", "WhatsApp", "Excel", "Send all", "Due today", "Add to home screen", "Not you? switch user" in the page text |
| L6 | No date chips for the technician | `#dateBar` not visible |
| L7 | No install button on the technician screen | `#installBtn` not visible |
| L8 | Nothing floating over the content | `#verChip` and `#escBtn` not visible |
| L9 | Nothing clipped horizontally | no element crosses the viewport edge |
| E1 | A row opens the entry screen at that row's own age | 28-day row opens with "28 يوم" in the header |
| P1 | Twelve failure shapes in Arabic, accepted and rejected groups | 12 cells, مقبول and مرفوض headings, Arabic names |
| D1 | A day window splits into 7 أيام and 28 يوم, each with its count and pours | two age heads, the day's pours listed, back button present |
| D2 | Recording a pour drops it out of the day count | count falls after the pour is filled in |
| V1 | Admin preview opens without a code | preview strip visible, today rows rendered |
| V2 | Preview row opens the technician entry screen | `#pgTEntry` shown from preview |
| E2 | One group per screen, tabs across the top | tab count == groups, labels 1..n |
| E3 | Three cube columns side by side | 3 columns, all on one row |
| E4 | Every column has وزن (جم), حمل (kN), صورة, شكل | labels found in each column |
| E5 | No vertical scrolling at 360 | document height <= viewport height |
| E6 | Nothing clipped horizontally on the entry screen | no element crosses the viewport edge |
| E7 | Save bar inside the screen | save button bottom <= viewport height |
| F1 | الكثافة = grams ÷ 3375 × 1000, shown g/cm³ 2dp | 8100 g reads 2.40 |
| F2 | الإجهاد = load ÷ 22.5 MPa, and المتوسط is the mean of the cubes | 500 kN reads 22.2, المتوسط equals the mean |
| V3 | Preview writes nothing | stored pours byte-identical after a save attempt |
| V4 | Preview returns to the admin home | body out of technician mode, admin home back |

## Rules that still need a human

- R1 Report: one A4 page filled to the bottom; weight in grams; density in g/cm³; element printed as recorded (SP10-P02&05); staff line is Supervised By only, no Approved by row; the S1 S2 S3 U1 … U9 strip unchanged.
- Q1 QC: sees approved reports, can write IR/WIR number and a comment, downloads PDF only, never Excel, never enters readings.
- C1 Codes: the app never asks the admin for a code; stored codes are the only truth; the roster shows the code the sign-in accepts.
- U1 The app updates itself on open with no gesture from him.
- N1 Real phone at his real width, real 1,075 pours, keyboard behaviour on his device.
- T1 How many past days appear is `TECHDN` in index.html (3 today); changing it must not need a layout change.
