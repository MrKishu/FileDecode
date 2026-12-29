const input = document.getElementById("file-upload"), zone = input.parentElement;
const status = document.createElement("p");
status.className = "text-sm text-muted-foreground mt-1";
zone.after(status);
let busy = false;
zone.addEventListener("click", e => { if (e.target !== input && !busy) input.click(); });
zone.addEventListener("dragover", e => e.preventDefault());
zone.addEventListener("drop", e => { e.preventDefault(); run(e.dataTransfer.files[0]); });
input.addEventListener("change", () => run(input.files[0]));

async function api(path, body, blob) {
  const form = body instanceof FormData;
  const r = await fetch("/api/" + path, { method: "POST", body: form ? body : JSON.stringify(body),
    headers: form ? {} : { "Content-Type": "application/json" } });
  if (!r.ok) throw Error((await r.json().catch(() => ({}))).error || "Server error or timeout.");
  return blob ? r.blob() : r.json();
}
async function parts(src, from, count) {
  const out = await PDFLib.PDFDocument.create();
  (await out.copyPages(src, [...Array(count).keys()].map(i => from + i))).forEach(p => out.addPage(p));
  const bytes = await out.save();
  if (bytes.length <= 3500000) return [{ start: from + 1, bytes }];
  if (count === 1) throw Error("Page " + (from + 1) + " is too large to upload.");
  const half = Math.ceil(count / 2);
  return [...await parts(src, from, half), ...await parts(src, from + half, count - half)];
}
async function run(file) {
  if (busy || !file) return;
  busy = true;
  try {
    status.textContent = "Validating PDF...";
    if (!/\.pdf$/i.test(file.name)) throw Error("Only PDF files are allowed.");
    if (!file.size || file.size > 10 * 1024 * 1024) throw Error("The PDF must be between 1 byte and 10 MB.");
    const src = await PDFLib.PDFDocument.load(await file.arrayBuffer()).catch(() => { throw Error("This PDF is damaged or password protected."); });
    const n = src.getPageCount(), pages = [];
    if (n > 150) throw Error("Maximum 150 pages.");
    for (let i = 0; i < n; i += 5) {
      for (const part of await parts(src, i, Math.min(5, n - i))) {
        status.textContent = "Reading pages from " + part.start + " of " + n + " (OCR if needed)...";
        const f = new FormData();
        f.append("file", new Blob([part.bytes]), "part.pdf");
        f.append("start", part.start);
        pages.push(...(await api("extract", f)).pages);
      }
    }
    status.textContent = "Detecting document sections...";
    const { sections } = await api("sections", { pages });
    const context = await api("context", { text: sections.map(s => s.title + "\n" + s.text.slice(0, 600)).join("\n") });
    const done = [];
    for (const [i, section] of sections.entries()) {
      status.textContent = "Explaining and checking section " + (i + 1) + " of " + sections.length + "...";
      done.push(await api("explain", { section, context }));
    }
    status.textContent = "Preparing your report...";
    const end = await api("context", { text: done.map(s => s.title + ": " + s.about).join("\n") });
    show({ overview: context, conclusion: end.conclusion, sections: done, pageCount: n,
      ocr: pages.filter(p => p.ocr).map(p => p.page), notes: pages.filter(p => p.note).map(p => "Page " + p.page + ": " + p.note) });
    status.textContent = "";
  } catch (e) {
    status.textContent = e.message;
  } finally { busy = false; input.value = ""; }
}
function el(tag, cls, text, parent) {
  const e = document.createElement(tag);
  e.className = cls; e.textContent = text || "";
  parent.append(e); return e;
}
function show(r) {
  document.getElementById("report")?.remove();
  const box = el("section", "container mx-auto px-4 max-w-5xl mb-16", "", zone.closest(".pt-24"));
  box.id = "report";

  const panel = el("div", "rounded-xl border bg-card text-card-foreground shadow-sm p-6 md:p-8", "", box);
  const toolbar = el("div", "flex items-center justify-between gap-4 mb-6", "", panel);
  el("h2", "text-2xl font-bold", "PDF Report", toolbar);
  const copyBtn = el("button", "inline-flex items-center justify-center rounded-md font-medium bg-primary text-primary-foreground h-10 px-4 py-2 shrink-0", "Copy report", toolbar);
  copyBtn.type = "button";

  const content = el("article", "filedecode-report space-y-5", "", panel);
  const heading = (kind, text) => {
    if (text) el(kind, kind === "h1" ? "text-3xl font-bold tracking-tight" : kind === "h2" ? "text-xl font-semibold mt-8" : "text-base font-semibold mt-5", text, content);
  };
  const paragraph = text => { if (text) el("p", "text-sm leading-7 text-foreground whitespace-pre-wrap", text, content); };
  const list = items => {
    if (!items?.length) return;
    const ul = el("ul", "list-disc pl-6 space-y-2 text-sm leading-7", "", content);
    items.forEach(item => el("li", "", item, ul));
  };

  const o = r.overview || {};
  heading("h1", o.title || "Document report");
  paragraph("Pages: " + r.pageCount + ". OCR pages: " + ((r.ocr || []).join(", ") || "none"));
  heading("h2", "Overview"); paragraph(o.overview);
  heading("h2", "Main purpose"); paragraph(o.purpose);
  heading("h2", "Important terms"); list(o.terms);
  heading("h2", "Document structure");
  list((r.sections || []).map(s => s.title + " (pages " + s.start + " to " + s.end + ")"));

  (r.sections || []).forEach(s => {
    heading("h2", s.title + " (pages " + s.start + " to " + s.end + ")");
    paragraph(s.about); paragraph(s.why);
    ["points", "definitions", "details", "examples", "data", "inferences"].forEach(k => {
      if (s[k]?.length) {
        heading("h3", k === "inferences" ? "Inferences (not stated in the PDF)" : k[0].toUpperCase() + k.slice(1));
        list(s[k]);
      }
    });
  });
  heading("h2", "Conclusion"); paragraph(r.conclusion);
  heading("h2", "Verification summary");
  paragraph((r.sections || []).length + " sections explained. AI checks can miss errors.");
  (r.sections || []).forEach(s => Object.entries(s.checks || {}).forEach(([k, v]) => {
    if (v?.length) list([s.title + ", check " + k + ": " + v.join(", ")]);
  }));
  list((r.notes || []));

  copyBtn.addEventListener("click", async () => {
    const text = content.innerText.trim();
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = "Copied!";
      setTimeout(() => { copyBtn.textContent = "Copy report"; }, 1800);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      copyBtn.textContent = copied ? "Copied!" : "Copy failed";
      setTimeout(() => { copyBtn.textContent = "Copy report"; }, 1800);
    }
  });
  box.scrollIntoView({ behavior: "smooth" });
}
/* Basic Browser Inspection Restrictions */

(function () {
    "use strict";

    // Disable right-click context menu
    document.addEventListener("contextmenu", function (event) {
        event.preventDefault();
    });

    // Block common inspection shortcuts
    document.addEventListener("keydown", function (event) {
        const key = event.key.toUpperCase();

        // F12
        if (key === "F12") {
            event.preventDefault();
            event.stopPropagation();
            return false;
        }

        // Ctrl + Shift + I
        if (event.ctrlKey && event.shiftKey && key === "I") {
            event.preventDefault();
            event.stopPropagation();
            return false;
        }

        // Ctrl + Shift + J
        if (event.ctrlKey && event.shiftKey && key === "J") {
            event.preventDefault();
            event.stopPropagation();
            return false;
        }

        // Ctrl + Shift + C
        if (event.ctrlKey && event.shiftKey && key === "C") {
            event.preventDefault();
            event.stopPropagation();
            return false;
        }

        // Ctrl + U
        if (event.ctrlKey && key === "U") {
            event.preventDefault();
            event.stopPropagation();
            return false;
        }
    }, true);

})();
