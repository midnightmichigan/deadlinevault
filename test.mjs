import { createRequire } from "node:module";
import assert from "node:assert";
const DV = createRequire(import.meta.url)("./logic.js");
const now = new Date("2026-12-29T12:00:00");

// Parser: the actual notices people receive
let p = DV.parseNotice("Your SNAP recertification is due January 15, 2027. Monthly benefit $612.");
assert.equal(p.type, "benefit"); assert.equal(p.amount, 612); assert.equal(p.date, "2027-01-15");
p = DV.parseNotice("Settlement claim deadline 12/29/2026 — file your claim form. Estimated $75.00");
assert.equal(p.type, "settlement"); assert.equal(p.amount, 75); assert.equal(p.date, "2026-12-29");
p = DV.parseNotice("Electric bill balance $121.00 due 2027-01-07. Avoid disconnect.");
assert.equal(p.type, "bill"); assert.equal(p.amount, 121); assert.equal(p.date, "2027-01-07");
p = DV.parseNotice("You may have unclaimed property. Search free.");
assert.equal(p.type, "unclaimed");

// Risk ranking: big benefit in 2 days beats tiny freebie today
const items = [
  { id: "a", type: "freebie", title: "Free fries", amount: 5, date: "2026-12-29", done: false },
  { id: "b", type: "benefit", title: "SNAP recert", amount: 612, date: "2026-12-31", done: false },
  { id: "c", type: "bill", title: "Old bill", amount: 90, date: "2026-12-20", done: false },
  { id: "d", type: "bill", title: "Done bill", amount: 999, date: "2026-12-30", done: true },
];
assert.equal(DV.sortByRisk(items, now)[0].id, "c", "overdue first");
assert.ok(DV.riskScore(items[1], now) > DV.riskScore(items[0], now));
assert.equal(DV.riskBand(items[2], now), "overdue");
assert.equal(DV.riskBand(items[0], now), "critical");

// Totals exclude done, window correctly
const t = DV.totals(items, now);
assert.equal(t.openCount, 3); assert.equal(t.overdue, 1);
assert.equal(t.atRisk7, 5 + 612 + 90); assert.equal(t.atRisk30, 5 + 612 + 90);

// ICS export has alarms, excludes done
const ics = DV.toICS(items);
assert.match(ics, /BEGIN:VCALENDAR/); assert.match(ics, /TRIGGER:-P3D/); assert.match(ics, /TRIGGER:-P1D/);
assert.ok(!ics.includes("Done bill")); assert.match(ics, /SNAP recert/);

console.log("ALL TESTS PASS (parser x4, risk ranking, bands, totals, ICS)");
