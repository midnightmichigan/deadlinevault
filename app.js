const DV = window.DeadlineVault;
const KEY = "deadlinevault-v1";
let items = [];
try { items = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { items = []; }

const $ = (id) => document.getElementById(id);
const money = (n) => "$" + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const save = () => localStorage.setItem(KEY, JSON.stringify(items));
const uid = () => Math.random().toString(36).slice(2, 10);

for (const [k, v] of Object.entries(DV.TYPES)) {
  $("f-type").insertAdjacentHTML("beforeend", `<option value="${k}">${v.icon} ${v.label}</option>`);
  $("filter").insertAdjacentHTML("beforeend", `<option value="${k}">${v.icon} ${v.label}</option>`);
}

function demo() {
  const d = (offset) => { const x = new Date(); x.setDate(x.getDate() + offset); return x.toISOString().slice(0, 10); };
  return [
    { id: uid(), type: "benefit", title: "SNAP recertification", amount: 612, date: d(9), action: "Submit renewal + verifications", link: "", done: false },
    { id: uid(), type: "bill", title: "Electric bill", amount: 121, date: d(2), action: "Pay or call for extension", link: "", done: false },
    { id: uid(), type: "settlement", title: "Privacy settlement claim", amount: 75, date: d(1), action: "File on official settlement site", link: "", done: false },
    { id: uid(), type: "freebie", title: "Free pizza credit expires", amount: 14, date: d(6), action: "Redeem", link: "", done: false },
    { id: uid(), type: "unclaimed", title: "State unclaimed-property search", amount: 100, date: d(21), action: "Search official state site (free)", link: "", done: false },
    { id: uid(), type: "bill", title: "Car payment", amount: 447.10, date: d(20), action: "Confirm payment posted", link: "", done: false },
  ];
}

function render() {
  const t = DV.totals(items);
  $("t-count").textContent = t.openCount;
  $("t-7").textContent = money(t.atRisk7);
  $("t-30").textContent = money(t.atRisk30);
  $("t-over").textContent = t.overdue;
  const f = $("filter").value;
  const shown = DV.sortByRisk(items.filter((i) => !f || i.type === f));
  $("empty").style.display = shown.length ? "none" : "";
  $("list").innerHTML = shown.map((i) => {
    const days = DV.daysUntil(i.date);
    const when = i.done ? "done" : days < 0 ? `${-days}d overdue` : days === 0 ? "TODAY" : days === 1 ? "tomorrow" : `in ${days} days`;
    const checks = (DV.TYPES[i.type]?.checklist || []).map((c) => `<li>${c}</li>`).join("");
    return `<li class="card band-${DV.riskBand(i)} ${i.done ? "done" : ""}">
      <div class="card-head"><span>${DV.TYPES[i.type]?.icon || "⏰"} <strong>${escapeHtml(i.title)}</strong></span>
      <span class="amt">${i.amount ? money(i.amount) : ""}</span></div>
      <div class="meta">${DV.TYPES[i.type]?.label || ""} · ${i.date} · <strong>${when}</strong> · risk ${Math.max(0, DV.riskScore(i))}
      ${i.action ? " · " + escapeHtml(i.action) : ""} ${i.link ? `· <a href="${escapeHtml(i.link)}" target="_blank" rel="noopener">official link</a>` : ""}</div>
      <details><summary>Proof checklist</summary><ul>${checks}</ul></details>
      <div class="actions">
        <button data-act="toggle" data-id="${i.id}">${i.done ? "Reopen" : "✓ Done"}</button>
        <button data-act="del" data-id="${i.id}">Delete</button>
      </div></li>`;
  }).join("");
}
function escapeHtml(s) { return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

$("add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  items.push({ id: uid(), type: $("f-type").value, title: $("f-title").value.trim(),
    amount: Number($("f-amount").value) || 0, date: $("f-date").value,
    action: $("f-action").value.trim(), link: $("f-link").value.trim(), done: false });
  save(); render(); e.target.reset();
});

$("parse-btn").addEventListener("click", () => {
  const p = DV.parseNotice($("paste").value);
  if (!p.date && !p.amount) { $("parse-msg").textContent = "Couldn't find a date or amount — add it manually below."; return; }
  $("f-type").value = p.type; $("f-title").value = p.title;
  $("f-amount").value = p.amount || ""; $("f-date").value = p.date;
  $("parse-msg").textContent = `Extracted: ${DV.TYPES[p.type].label}${p.amount ? ", " + money(p.amount) : ""}${p.date ? ", due " + p.date : ""}. Check it, then Add.`;
  $("f-title").focus();
});

$("list").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-act]"); if (!b) return;
  const item = items.find((i) => i.id === b.dataset.id); if (!item) return;
  if (b.dataset.act === "toggle") item.done = !item.done;
  if (b.dataset.act === "del") items = items.filter((i) => i.id !== item.id);
  save(); render();
});
$("filter").addEventListener("change", render);
$("demo-btn").addEventListener("click", () => { items = demo(); save(); render(); });

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  URL.revokeObjectURL(a.href);
}
$("ics-btn").addEventListener("click", () => download("deadlinevault.ics", DV.toICS(items), "text/calendar"));
$("json-btn").addEventListener("click", () => download("deadlinevault-backup.json", JSON.stringify(items, null, 2), "application/json"));
$("waitlist").addEventListener("submit", (e) => {
  e.preventDefault();
  const list = JSON.parse(localStorage.getItem(KEY + "-waitlist") || "[]");
  list.push(e.target.querySelector("input").value);
  localStorage.setItem(KEY + "-waitlist", JSON.stringify(list));
  $("wait-msg").textContent = "Saved on this device — founding spots open with Family launch.";
  e.target.reset();
});

if (!items.length) { items = demo(); save(); }
render();
