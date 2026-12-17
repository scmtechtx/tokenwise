const $ = (id) => document.getElementById(id);
const source = $("source"), output = $("output");
const sample = `You are an expert assistant. I would like you to please carefully review the following information and provide a detailed answer.

Your task is to analyze the request. It is important that you do not make assumptions. Please make sure that you preserve all of the requirements.

Requirements:
- Give a clear and concise answer.
- Give a clear and concise answer.
- Explain your reasoning where useful.
- Do not invent facts.
- If information is missing, please explicitly say so.

At the end of the response, provide a short summary of the key points.`;

const replacements = [
  [/\bin order to\b/gi, "to"],
  [/\bdue to the fact that\b/gi, "because"],
  [/\bat this point in time\b/gi, "now"],
  [/\bfor the purpose of\b/gi, "for"],
  [/\bin the event that\b/gi, "if"],
  [/\bhas the ability to\b/gi, "can"],
  [/\bis able to\b/gi, "can"],
  [/\bmake a decision\b/gi, "decide"],
  [/\bprovide an explanation of\b/gi, "explain"],
  [/\bit is important to note that\b/gi, ""],
  [/\bplease be advised that\b/gi, ""],
  [/\bI would like you to\b/gi, ""],
  [/\bI want you to\b/gi, ""],
  [/\bplease make sure that\b/gi, "ensure"],
  [/\bkindly\b/gi, ""],
  [/\bvery unique\b/gi, "unique"],
  [/\bbasically\b/gi, ""],
  [/\bactually\b/gi, ""]
];

function stats(text) {
  const trimmed = text.trim();
  const words = trimmed ? (trimmed.match(/\S+/g) || []).length : 0;
  // Provider-independent estimate only; real tokenization varies by model and text.
  const charEstimate = Math.ceil(text.length / 4);
  const wordEstimate = Math.ceil(words * 1.33);
  return { chars: text.length, words, tokens: Math.ceil((charEstimate * 0.55) + (wordEstimate * 0.45)) };
}
function optimize(text) {
  const changes = [];
  let result = text;
  if ($("cleanup").checked) {
    const before = result;
    result = result.replace(/\r\n?/g, "\n").split("\n").filter((line, i, all) => {
      const t = line.trim();
      if (!t) return true;
      const first = all.findIndex(x => x.trim().toLowerCase() === t.toLowerCase());
      return first === i;
    }).join("\n");
    if (result !== before) changes.push("Removed repeated identical lines.");
    const compacted = result.replace(/[ \t]{2,}/g, " ").replace(/\n[ \t]+/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    if (compacted !== result) changes.push("Normalized excess whitespace.");
    result = compacted;
  }
  if ($("compact").checked) {
    for (const [pattern, replacement] of replacements) {
      const next = result.replace(pattern, replacement);
      if (next !== result) {
        const label = pattern.source.replace(/\\b/g, "").replace(/\\s\+/g, " ");
        changes.push(`Compressed wording: “${label}”.`);
        result = next;
      }
    }
    result = result.replace(/[ \t]{2,}/g, " ").replace(/ +([,.;:!?])/g, "$1").replace(/([.!?])([A-Z])/g, "$1 $2");
  }
  if (!$("preserve").checked) result = result.replace(/\n{2,}/g, "\n").replace(/\n/g, " ");
  return { text: result, changes };
}
function renderStats() {
  const a = stats(source.value), b = stats(output.value);
  $("sourceStats").textContent = `${a.chars.toLocaleString()} characters · ${a.words.toLocaleString()} words`;
  $("outputStats").textContent = `${b.chars.toLocaleString()} characters · ${b.words.toLocaleString()} words`;
  $("originalTokens").textContent = a.tokens.toLocaleString();
  $("optimizedTokens").textContent = b.tokens.toLocaleString();
  const saved = Math.max(0, a.tokens - b.tokens);
  const pct = a.tokens ? Math.round(saved / a.tokens * 100) : 0;
  $("savings").textContent = `${pct}%`;
  $("savedTokens").textContent = `${saved.toLocaleString()} estimated tokens saved`;
}
function runOptimization() {
  const original = stats(source.value);
  const result = optimize(source.value);
  output.value = result.text;
  const after = stats(result.text);
  const budget = Number($("budget").value);
  const over = budget > 0 && after.tokens > budget;
  $("budgetStatus").textContent = budget > 0 ? (over ? `${after.tokens-budget} estimated tokens over budget` : "Within token budget") : "No token budget set";
  $("budgetStatus").style.color = over ? "var(--danger)" : "var(--mint)";
  $("reportLabel").textContent = "Analysis complete";
  const items = result.changes.length ? result.changes.map(x => `<li>${escapeHtml(x)}</li>`).join("") : "<li>No safe cleanup opportunities found with the selected settings.</li>";
  $("report").innerHTML = `<article><b>Changes made</b><ul>${items}</ul></article><article><b>Budget check</b><p>${budget > 0 ? (over ? `Output is approximately ${after.tokens-budget} tokens above your ${budget}-token target. Consider editing manually; this tool will not delete requirements to force a fit.` : `Output is estimated at ${after.tokens} tokens, within your ${budget}-token target.`) : "Set an optional budget to check whether the optimized prompt fits your target."}</p></article><article><b>Estimated reduction</b><p>${original.tokens-after.tokens} tokens (${original.tokens ? Math.round((original.tokens-after.tokens)/original.tokens*100) : 0}%). Estimates are approximate and not model-specific.</p></article><article><b>Review reminder</b><p>Check that every constraint, exception, output requirement, and important nuance remains intact before using the result.</p></article>`;
  renderStats();
}
function escapeHtml(s) { return s.replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function toast(message) { const el=$("toast"); el.textContent=message; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),1800); }
source.addEventListener("input", renderStats);
output.addEventListener("input", renderStats);
$("optimizeBtn").addEventListener("click", runOptimization);
$("sampleBtn").addEventListener("click",()=>{source.value=sample;runOptimization();toast("Sample loaded");});
$("clearBtn").addEventListener("click",()=>{source.value="";output.value="";$("reportLabel").textContent="Awaiting analysis";$("report").innerHTML="<article><b>What this tool checks</b><p>Repeated lines, common filler phrases, verbose expressions, excess whitespace, and token budget.</p></article><article><b>What it will not do</b><p>It will not silently delete unique requirements, invent summaries, or claim exact model token counts.</p></article>";$("budgetStatus").textContent="Ready to optimize";renderStats();});
$("copyBtn").addEventListener("click",async()=>{if(!output.value){toast("Nothing to copy");return;}try{await navigator.clipboard.writeText(output.value);toast("Optimized prompt copied");}catch(e){output.select();document.execCommand("copy");toast("Copied");}});
$("downloadBtn").addEventListener("click",()=>{if(!output.value){toast("Nothing to download");return;}const blob=new Blob([output.value],{type:"text/plain;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="tokenwise-optimized-prompt.txt";a.click();URL.revokeObjectURL(a.href);});
$("budget").addEventListener("input",()=>{if(output.value)runOptimization();});
renderStats();
let deferredPrompt;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("installBtn").classList.remove("hidden");});
$("installBtn").addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("installBtn").classList.add("hidden");});
if("serviceWorker" in navigator && location.protocol.startsWith("http")) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));