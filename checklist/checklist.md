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
| L1 | Technician landing lists every pour | rows == seeded pours |
| L2 | Newest pour first | pour dates descend down the list |
| L3 | No English admin furniture on the technician screen | no "Import log", "WhatsApp", "Excel", "Send all", "Due today", "Add to home screen" in the page text |
| L4 | No date chips for the technician | `#dateBar` not visible |
| L5 | No install button on the technician screen | `#installBtn` not visible |
| L6 | Nothing floating over the list | `#verChip` and `#escBtn` not visible |
| E1 | Every row opens | tapping row 1 shows `#pgTEntry` |
| E2 | One group per screen, tabs across the top | tab count == groups, labels 1..n |
| E3 | Three cube columns side by side | 3 columns, all on one row |
| E4 | Every column has وزن (جم), حمل (kN), صورة, شكل | labels found in each column |
| E5 | No vertical scrolling at 360 | document height <= viewport height |
| E6 | Nothing clipped horizontally | no element crosses the viewport edge |
| E7 | Save bar inside the screen | save button bottom <= viewport height |
| F1 | الكثافة = grams ÷ 3375 × 1000, shown g/cm³ 2dp | 8100 g reads 2.40 |
| F2 | الإجهاد = load ÷ 22.5 MPa | 500 kN reads 22.2, and المتوسط reads 22.2 |
| P1 | Twelve failure shapes in Arabic, accepted and rejected groups | 12 cells, مقبول and مرفوض headings, Arabic names |
| A1 | Admin home still renders | stats box and due sections present |
| V1 | Admin preview opens without a code | preview strip visible, pour list rendered |
| V2 | Preview row opens the technician entry screen | `#pgTEntry` shown from preview |
| V3 | Preview writes nothing | stored pours byte-identical after a save attempt |
| V4 | Preview returns to the admin home | body out of technician mode, nav back |

## Rules that still need a human

- R1 Report: one A4 page filled to the bottom; weight in grams; density in g/cm³; element printed as recorded (SP10-P02&05); staff line is Supervised By only, no Approved by row; the S1 S2 S3 U1 … U9 strip unchanged.
- Q1 QC: sees approved reports, can write IR/WIR number and a comment, downloads PDF only, never Excel, never enters readings.
- C1 Codes: the app never asks the admin for a code; stored codes are the only truth; the roster shows the code the sign-in accepts.
- U1 The app updates itself on open with no gesture from him.
- D1 Due dates: only pours whose due date matches today appear as due (a tolerance window is proposed, not applied, until he answers).
- N1 Real phone at his real width, real 1,075 pours, keyboard behaviour on his device.
