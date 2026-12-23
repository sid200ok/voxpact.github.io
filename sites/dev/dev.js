import { ensureSeeded, login, changePassword } from "./auth.js";
const $ = (id) => document.getElementById(id);
const LOG_KEY = "voxvow.dev.logs", LANG_KEY = "voxvow.dev.lang";
const show = (el, on) => { el.hidden = !on; };
function loadLogs(){ try { return JSON.parse(localStorage.getItem(LOG_KEY)) || []; } catch { return []; } }
function renderLogs(){ const box=$("log-ring-buffer"); box.textContent=""; for(const e of loadLogs()){ const d=document.createElement("div"); d.textContent=`[${e.t}] ${e.msg}`; box.appendChild(d);} }
function addLog(msg){ const logs=loadLogs(); logs.unshift({t:new Date().toISOString(),msg}); while(logs.length>100) logs.pop(); localStorage.setItem(LOG_KEY,JSON.stringify(logs)); renderLogs(); }
async function loadAgentNetwork(){ try{ const [m,n]=await Promise.all([fetch("../agent-manifest.json").then(r=>r.json()),fetch("../voxvow_creator.network.json").then(r=>r.json())]); $("manifest-json").textContent=JSON.stringify(m,null,2); $("network-json").textContent=JSON.stringify(n,null,2); return m; }catch(e){ $("manifest-json").textContent="Error: "+e.message; return null; } }
async function loadActions(manifest){ const list=$("actions-list"); list.textContent=""; let defs=[]; try{ const mod=await import("../site-actions.js"); await mod.registerActions({register:(d)=>defs.push(d)}); }catch{ defs=[]; }
  if(defs.length){ for(const d of defs){ const li=document.createElement("li"); li.textContent=`${d.name} (${d.effect})`; const pre=document.createElement("pre"); pre.textContent=JSON.stringify(d.inputSchema||{},null,2); li.appendChild(pre); list.appendChild(li);} }
  else if(manifest?.actions?.agentTools){ for(const name of manifest.actions.agentTools){ const li=document.createElement("li"); li.textContent=name; list.appendChild(li);} }
  else list.textContent="No actions available."; }
function initTabs(){ const tabs=document.querySelectorAll(".tab"), areas=document.querySelectorAll(".content"); tabs.forEach(t=>t.addEventListener("click",()=>{ tabs.forEach(x=>x.classList.toggle("active",x===t)); areas.forEach(a=>{a.hidden=a.id!==t.dataset.tab;}); addLog("Opened "+t.dataset.tab); })); }
function initSettings(){ const lang=$("language-select"); lang.value=localStorage.getItem(LANG_KEY)||"en"; lang.addEventListener("change",()=>{localStorage.setItem(LANG_KEY,lang.value); addLog("Language "+lang.value);}); $("change-pw-open").addEventListener("click",()=>{ show($("console"),false); show($("change"),true); }); }
async function startConsole(){ show($("login"),false); show($("change"),false); show($("console"),true); initTabs(); initSettings(); renderLogs(); const m=await loadAgentNetwork(); await loadActions(m); addLog("Console ready"); }
async function main(){ await ensureSeeded(localStorage);
  $("login-form").addEventListener("submit",async(e)=>{ e.preventDefault(); const r=await login(localStorage,$("login-user").value,$("login-pass").value); if(!r.ok){$("login-error").textContent=r.reason;return;} if(r.mustChange){show($("login"),false);show($("change"),true);} else startConsole(); });
  $("change-form").addEventListener("submit",async(e)=>{ e.preventDefault(); if($("new-pass").value!==$("confirm-pass").value){$("change-error").textContent="Passwords do not match";return;} const r=await changePassword(localStorage,$("cur-pass").value,$("new-pass").value); if(!r.ok){$("change-error").textContent=r.reason;return;} addLog("Demo password changed"); startConsole(); }); }
main();
