const $ = (sel) => document.querySelector(sel);
const input = $("#input"), go = $("#go"), statusEl = $("#status");
const out = $("#out"), page = $("#page"), notes = $("#notes");
const endwrap = $("#endwrap"), endnote = $("#endnote"), copy = $("#copy");
const keyInput = $("#apikey"), modelInput = $("#model"), remember = $("#remember"), keybox = $("#keybox");

const MAX_CHARS = 12000;
const KEY_NAME = "marginalia.apiKey";
const KINDS = {
  "character + plot": { label: "Character + Plot", kind: "plot" },
  "authorial choice": { label: "Authorial Choice", kind: "choice" },
  "theme": { label: "Theme", kind: "theme" },
};

let current = { text: "", data: null };

/* ---------- key storage ---------- */
function loadKey() {
  try {
    const saved = localStorage.getItem(KEY_NAME);
    if (saved) {
      keyInput.value = saved;
      remember.checked = true;
      keybox.open = false;
    }
  } catch {}
}
function saveKey() {
  try {
    if (remember.checked && keyInput.value) localStorage.setItem(KEY_NAME, keyInput.value);
    else localStorage.removeItem(KEY_NAME);
  } catch {}
}
keyInput.addEventListener("change", saveKey);
remember.addEventListener("change", saveKey);
loadKey();

/* ---------- annotation logic ---------- */
// Find the quote in the original text so it can be underlined.
// Tolerates whitespace and curly/straight quote differences.
function locate(text, quote) {
  const q = quote.trim();
  if (!q) return null;
  const exact = text.indexOf(q);
  if (exact >= 0) return [exact, exact + q.length];
  const pattern = q
    .split(/\s+/)
    .map((w) =>
      w
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/['’‘]/g, "['’‘]")
        .replace(/["“”]/g, '["“”]')
    )
    .join("\\s+");
  const m = new RegExp(pattern).exec(text);
  return m ? [m.index, m.index + m[0].length] : null;
}

function parseJSON(raw) {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end < 0) throw new Error("The model didn't return annotations. Try again.");
  return JSON.parse(raw.slice(start, end + 1));
}

function clean(text, data) {
  const found = [];
  for (const a of Array.isArray(data.annotations) ? data.annotations : []) {
    const span = locate(text, String(a.quote || ""));
    const cat = KINDS[String(a.category || "").toLowerCase()] || KINDS["theme"];
    if (!span) continue; // drop quotes the model didn't copy exactly
    found.push({
      start: span[0], end: span[1], category: cat.label, kind: cat.kind,
      concrete: String(a.concrete || ""), abstract: String(a.abstract || ""), note: String(a.note || ""),
    });
  }
  found.sort((a, b) => a.start - b.start);
  const annotations = [];
  let last = 0;
  for (const a of found) {
    if (a.start >= last) { annotations.push(a); last = a.end; }
  }
  return { annotations, endNote: String(data.endNote || "") };
}

async function annotate(text, key, model) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model,
      max_tokens: 2000,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: `Annotate this passage:\n\n${text}` }],
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) throw new Error("That API key was rejected. Check it and try again.");
    if (res.status === 429) throw new Error("Rate limit reached. Wait a moment and try again.");
    throw new Error(body?.error?.message || `Request failed (${res.status}).`);
  }
  const raw = (body.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  return clean(text, parseJSON(raw));
}

/* ---------- rendering ---------- */
function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function flash(node) {
  node.scrollIntoView({ behavior: "smooth", block: "center" });
  node.classList.add("flash");
  setTimeout(() => node.classList.remove("flash"), 1200);
}

function render(text, data) {
  page.replaceChildren();
  notes.replaceChildren();
  let pos = 0;

  data.annotations.forEach((a, i) => {
    if (a.start > pos) page.append(text.slice(pos, a.start));

    const mark = el("mark", a.kind, text.slice(a.start, a.end));
    mark.id = `m${i}`;
    mark.tabIndex = 0;
    mark.append(el("sup", "", String(i + 1)));
    const jump = () => flash($(`#n${i}`));
    mark.addEventListener("click", jump);
    mark.addEventListener("keydown", (e) => { if (e.key === "Enter") jump(); });
    page.append(mark);
    pos = a.end;

    const card = el("div", `note ${a.kind}`);
    card.id = `n${i}`;
    card.tabIndex = 0;
    const head = el("div", "head");
    head.append(el("span", "", a.category), el("span", "", `#${i + 1}`));
    card.append(
      head,
      el("p", "quote", `“${text.slice(a.start, a.end)}”`),
      el("p", "pair", `${a.concrete} → ${a.abstract}`),
      el("p", "text", a.note)
    );
    const back = () => flash($(`#m${i}`));
    card.addEventListener("click", back);
    card.addEventListener("keydown", (e) => { if (e.key === "Enter") back(); });
    notes.append(card);
  });

  if (pos < text.length) page.append(text.slice(pos));

  endwrap.hidden = !data.endNote;
  endnote.textContent = data.endNote;
  out.hidden = false;
}

function setStatus(msg, isError = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle("error", isError);
}

go.addEventListener("click", async () => {
  const text = input.value;
  const key = keyInput.value.trim();
  const model = modelInput.value.trim() || "claude-sonnet-5-5";

  if (!key) { keybox.open = true; keyInput.focus(); setStatus("Add your API key first.", true); return; }
  if (text.trim().length < 20) { setStatus("Paste at least a sentence or two.", true); return; }
  if (text.length > MAX_CHARS) { setStatus(`That's too long. Keep it under ${MAX_CHARS.toLocaleString()} characters.`, true); return; }

  saveKey();
  go.disabled = true;
  setStatus("Reading closely…");
  try {
    const data = await annotate(text, key, model);
    if (!data.annotations.length) throw new Error("No annotations came back. Try again.");
    current = { text, data };
    render(text, data);
    setStatus(`${data.annotations.length} annotations`);
    out.scrollIntoView({ behavior: "smooth" });
  } catch (err) {
    setStatus(err instanceof TypeError ? "Couldn't reach the API. Check your connection." : err.message, true);
  } finally {
    go.disabled = false;
  }
});

copy.addEventListener("click", async () => {
  const { text, data } = current;
  if (!data) return;
  const lines = data.annotations.map(
    (a, i) => `${i + 1}. "${text.slice(a.start, a.end)}"\n   [${a.category}] ${a.concrete} → ${a.abstract}\n   ${a.note}`
  );
  if (data.endNote) lines.push(`End note: ${data.endNote}`);
  try {
    await navigator.clipboard.writeText(lines.join("\n\n"));
    copy.textContent = "Copied";
  } catch {
    copy.textContent = "Copy failed";
  }
  setTimeout(() => (copy.textContent = "Copy notes"), 1500);
});
