// DeadlineVault core logic — pure, testable, no network, no bank login.
(function (root) {
  const TYPES = {
    bill: { label: "Bill", icon: "🧾", checklist: ["Confirm amount + due date on official statement", "Check autopay / payment confirmation", "If short: call before due date, ask hardship/extension", "Save confirmation number"] },
    benefit: { label: "Benefit renewal", icon: "🥫", checklist: ["Open official portal/letter", "Gather ID, income, address proofs", "Submit before deadline, screenshot confirmation", "Calendar next recertification"] },
    settlement: { label: "Settlement claim", icon: "⚖️", checklist: ["Verify on official settlement site only", "Check eligibility honestly — never guess", "File before claim deadline", "Save claim ID + confirmation"] },
    freebie: { label: "Freebie / credit expiry", icon: "🎁", checklist: ["Check expiry + restrictions", "Redeem or gift before it dies", "Screenshot code/confirmation"] },
    unclaimed: { label: "Unclaimed money", icon: "🏦", checklist: ["Search official state unclaimed-property site (free)", "Never pay a finder upfront", "File claim with ID/address proof", "Track claim number"] },
    other: { label: "Other deadline", icon: "⏰", checklist: ["Verify date on official source", "Do the action", "Save proof"] },
  };

  function daysUntil(dateStr, now) {
    const d = new Date(dateStr + "T12:00:00");
    const n = now ? new Date(now) : new Date();
    n.setHours(12, 0, 0, 0);
    return Math.round((d - n) / 86400000);
  }

  // Risk = urgency x money at stake. Missing a $600 benefit in 2 days
  // outranks a $5 freebie today. This ranking is the product.
  function riskScore(item, now) {
    if (item.done) return -1;
    const days = daysUntil(item.date, now);
    const amount = Math.max(0, Number(item.amount) || 0);
    const urgency = days < 0 ? 100 : days === 0 ? 60 : days <= 3 ? 40 : days <= 7 ? 25 : days <= 30 ? 12 : 4;
    return Math.round(urgency * (1 + Math.log10(amount + 1)));
  }

  function riskBand(item, now) {
    if (item.done) return "done";
    const days = daysUntil(item.date, now);
    if (days < 0) return "overdue";
    if (days <= 3) return "critical";
    if (days <= 7) return "soon";
    if (days <= 30) return "watch";
    return "later";
  }

  function totals(items, now) {
    const open = items.filter((i) => !i.done);
    const sum = (pred) => open.filter(pred).reduce((s, i) => s + (Number(i.amount) || 0), 0);
    return {
      openCount: open.length,
      atRisk7: sum((i) => daysUntil(i.date, now) <= 7),
      atRisk30: sum((i) => daysUntil(i.date, now) <= 30),
      overdue: open.filter((i) => daysUntil(i.date, now) < 0).length,
    };
  }

  function sortByRisk(items, now) {
    return [...items].sort((a, b) => riskScore(b, now) - riskScore(a, now));
  }

  // Paste-a-notice parser: pull amount, date, and likely type from the
  // letter/email/text people actually receive. Client-side only.
  function parseNotice(text, now) {
    const t = String(text || "");
    const lower = t.toLowerCase();
    let type = "other";
    if (/snap|medicaid|wic|benefit|recertif|renewal|eligibility/.test(lower)) type = "benefit";
    else if (/settlement|class action|claim form|claim deadline/.test(lower)) type = "settlement";
    else if (/unclaimed|missing money|dormant|escheat/.test(lower)) type = "unclaimed";
    else if (/free|credit expires|reward|coupon|gift card/.test(lower)) type = "freebie";
    else if (/bill|due|balance|payment|autopay|shutoff|disconnect/.test(lower)) type = "bill";

    const amountMatch = t.match(/\$\s?([\d,]+(?:\.\d{2})?)/);
    const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, "")) : 0;

    let date = "";
    const iso = t.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    const slash = t.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/);
    const named = t.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/i);
    if (iso) date = iso[0];
    else if (slash) date = `${slash[3]}-${slash[1].padStart(2, "0")}-${slash[2].padStart(2, "0")}`;
    else if (named) {
      const months = ["january","february","march","april","may","june","july","august","september","october","november","december"];
      const m = String(months.indexOf(named[1].toLowerCase()) + 1).padStart(2, "0");
      date = `${named[3]}-${m}-${named[2].padStart(2, "0")}`;
    }
    const firstLine = t.split(/\n/).map((s) => s.trim()).filter(Boolean)[0] || "";
    return { type, amount, date, title: firstLine.slice(0, 80) };
  }

  const REPEATS = { none: 0, monthly: 1, quarterly: 3, semiannual: 6, yearly: 12 };
  // Next occurrence, clamping month-end (Jan 31 monthly -> Feb 28, not Mar 3).
  function nextOccurrence(dateStr, repeat) {
    const months = REPEATS[repeat] || 0;
    if (!months || !dateStr) return dateStr;
    const [y, m, d] = dateStr.split("-").map(Number);
    const target = new Date(Date.UTC(y, m - 1 + months, 1));
    const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
    target.setUTCDate(Math.min(d, lastDay));
    return target.toISOString().slice(0, 10);
  }
  // Completing a recurring deadline rolls it forward; it never just vanishes.
  function completeItem(item) {
    if (item.repeat && item.repeat !== "none") return { ...item, date: nextOccurrence(item.date, item.repeat), done: false, lastCompleted: item.date };
    return { ...item, done: true };
  }

  function toICS(items) {
    const esc = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DeadlineVault//EN"];
    for (const i of items.filter((x) => !x.done && x.date)) {
      const d = i.date.replace(/-/g, "");
      lines.push("BEGIN:VEVENT", `UID:${i.id}@deadlinevault`, `DTSTART;VALUE=DATE:${d}`,
        `SUMMARY:${esc("⏰ " + i.title + (i.amount ? " — $" + i.amount : ""))}`,
        `DESCRIPTION:${esc((TYPES[i.type]?.label || "Deadline") + ". " + (i.action || "") + " " + (i.link || ""))}`,
        ...(i.repeat && REPEATS[i.repeat] ? [`RRULE:FREQ=MONTHLY;INTERVAL=${REPEATS[i.repeat]}`] : []),
        "BEGIN:VALARM", "TRIGGER:-P3D", "ACTION:DISPLAY", "DESCRIPTION:Deadline in 3 days", "END:VALARM",
        "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:Deadline tomorrow", "END:VALARM",
        "END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    return lines.join("\r\n");
  }

  const api = { TYPES, REPEATS, daysUntil, riskScore, riskBand, totals, sortByRisk, parseNotice, nextOccurrence, completeItem, toICS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DeadlineVault = api;
})(typeof window !== "undefined" ? window : globalThis);
