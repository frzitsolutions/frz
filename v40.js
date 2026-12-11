/* FRZ v40 add-ons: reset-mail chooser, locked Central URL, menu/click tracking, map + LinkedIn, copyright, A4 letterhead */
(function(){
const $=id=>document.getElementById(id),esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const MAIN=_d("t92YuwWah12ZANnbvlGd1x2bzRXa6JnZ"),val=id=>($(id)&&$(id).value||"").trim();
const user=()=>val("p-username")||val("username")||"frz";

/* 1. Forgot password: code goes ONLY after the full registered email (main or optional) is typed; email never pre-filled or shown */
const okMail=v=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
function need(id,msgId){const v=($(id)&&$(id).value||"").trim();if(!okMail(v)){msg(msgId,"✕ Type your full registered email (main or optional) first.",true);$(id)&&$(id).focus();return "";}return v;}
function forgot(){if(window.__v40f||!$("gate-forgot")||typeof sendRecovery!=="function")return;window.__v40f=1;
 ["pw-rec-email","recovery-email","gate-email"].forEach(i=>{if($(i))$(i).value="";});
 const gu=()=>$("gate-user-wrap")&&!$("gate-user-wrap").classList.contains("hide")?$("gate-user").value.trim():"";
 $("gate-forgot").onclick=e=>{e.preventDefault();$("gate-mail-box").classList.remove("hide");$("gate-forgot-box").classList.add("hide");$("gate-email").value="";msg("gate-msg","");status(true);setTimeout(()=>$("gate-email").focus(),60);};
 $("gate-send").onclick=()=>{const v=need("gate-email","gate-msg");if(v)sendRecovery(gu(),v,"gate-msg",()=>$("gate-forgot-box").classList.remove("hide"));};
 $("forgot-request").onclick=()=>{const v=need("recovery-email","forgot-msg");if(v)sendRecovery(($("username").value||"").trim(),v,"forgot-msg",()=>$("forgot-step2").classList.remove("hide"));};
 $("pw-rec-send").onclick=()=>{const v=need("pw-rec-email","pw-rec-msg");if(v)sendRecovery(user(),v,"pw-rec-msg",()=>$("pw-rec-step2").classList.remove("hide"));};
 const cg=typeof closeGate==="function"&&closeGate;if($("gate-cancel"))$("gate-cancel").addEventListener("click",()=>{$("gate-mail-box").classList.add("hide");$("gate-email").value="";});}

/* Server status (Central / Main / Backup) inside both Forgot boxes */
async function status(force){const boxes=[...document.querySelectorAll("[data-status]")].filter(b=>force||!b.dataset.done);if(!boxes.length||typeof pingAll!=="function")return;
 boxes.forEach(b=>{b.dataset.done=1;b.innerHTML="◌ Checking servers…";});
 const r=await pingAll(),one=(n,t)=>'<span class="'+(t.ok?"ok":"bad")+'">'+(t.ok?"● ":"○ ")+n+": "+(t.ok?"ONLINE "+(t.r.ms||"")+" ms · "+(t.r.apiVersion||"?"):t.text==="not configured"?"not set":"OFFLINE")+"</span>";
 const html='<b>API server status</b>'+one("Central",r.central)+one("Main",r.primary)+one("Backup",r.backup)+'<button type="button" class="btn ghost" data-recheck>↻ Recheck</button>';
 boxes.forEach(b=>{b.innerHTML=html;b.querySelector("[data-recheck]").onclick=()=>status(true);});}
document.addEventListener("toggle",e=>{if(e.target.classList&&e.target.classList.contains("forgot-details")&&e.target.open)status(true);},true);
document.addEventListener("click",e=>{if(e.target.closest("#pw-forgot"))setTimeout(()=>status(true),50);},true);

/* 3. Menu + click tracking (public site only, batched) */
let q=[];const vid=()=>{try{return localStorage.getItem("frz_anon_visitor")||JSON.parse(localStorage.getItem("frz_anon_visitor")||"null");}catch(e){return null;}};
const push=(type,label)=>{label=String(label||"").replace(/\s+/g," ").trim().slice(0,100);if(label)q.push({type,label,page:location.pathname+location.hash});};
const flush=()=>{const id=vid();if(!q.length||!id)return;const events=q.splice(0,40);api("trackEvent",{visitorId:String(id).replace(/"/g,""),events}).catch(()=>{});};
window.addEventListener("hashchange",()=>{if(!/central/.test(location.hash))push("menu",location.hash.slice(1)||"home");});
document.addEventListener("click",e=>{const t=e.target.closest("a,button");if(!t||t.closest("#dash,#login,.login,#central-panel"))return;
 const lb=t.getAttribute("aria-label")||t.textContent||t.getAttribute("href");if(t.closest("#nav"))push("menu",lb);else push("click",lb);},true);
setInterval(flush,15000);addEventListener("pagehide",flush);

/* Admin view of the stats inside Visitor History */
function stats(){const pane=$("visitor-history");if(!pane||$("v38-stats"))return;const d=document.createElement("div");d.id="v38-stats";d.className="v38-box";
 d.innerHTML='<h3>Most active IPs · menus · clicks</h3><button class="btn" type="button" id="v38-load">Load menu & click stats</button><p id="v38-msg"></p><div class="v38-grid" id="v38-out"></div>';pane.prepend(d);
 const num=n=>Number(n||0).toLocaleString("en-US");
 const bars=(title,ico,col,rows,unit)=>{const mx=Math.max(1,...rows.map(r=>r.n));return '<div class="st-card" style="--c:'+col+'"><h4><span>'+ico+'</span>'+title+'</h4>'+(rows.length?rows.map((r,i)=>'<div class="st-row"><i class="st-rank">'+(i+1)+'</i><div class="st-main"><div class="st-top"><b title="'+esc(r.l)+'">'+esc(r.l)+'</b><em>'+num(r.n)+' '+unit+(r.s?' · '+esc(r.s):'')+'</em></div><div class="st-bar"><u style="width:'+Math.max(4,Math.round(r.n/mx*100))+'%"></u></div></div></div>').join(""):'<p class="st-empty">No data yet</p>')+'</div>';};
 const typeCol=t=>/click/i.test(t)?"#f59e0b":/menu|view|page/i.test(t)?"#06b6d4":"#8b5cf6";
 $("v38-load").onclick=async()=>{$("v38-msg").textContent="Loading…";try{const r=await admin("eventStats",{});$("v38-msg").textContent="✓ Loaded "+new Date().toLocaleTimeString("en-GB",{timeZone:"Asia/Dhaka"});
  const ip=r.topIps||[],mn=r.topMenus||[],ck=r.topClicks||[],rc=(r.recent||[]).slice(0,40);
  const sum=(a,k)=>a.reduce((s,x)=>s+Number(x[k]||0),0);
  const chip=(l,n,c,i)=>'<div class="st-chip" style="--c:'+c+'"><span>'+i+'</span><b>'+num(n)+'</b><small>'+l+'</small></div>';
  $("v38-out").innerHTML='<div class="st-chips">'+chip("Visits (top IPs)",sum(ip,"visits"),"#2563eb","👁")+chip("Clicks (top IPs)",sum(ip,"clicks"),"#f59e0b","🖱")+chip("Active IPs",ip.length,"#10b981","🌐")+chip("Menus viewed",sum(mn,"count"),"#06b6d4","📑")+'</div>'+
  '<div class="st-grid">'+bars("Most active IPs","🌐","#2563eb",ip.map(x=>({l:x.ip,n:x.visits,s:num(x.clicks)+" clicks"})),"visits")+bars("Most viewed menus","📑","#06b6d4",mn.map(x=>({l:x.label,n:x.count})),"views")+bars("Most clicked","🖱","#f59e0b",ck.map(x=>({l:x.label,n:x.count})),"clicks")+'</div>'+
  '<div class="st-card st-feed" style="--c:#8b5cf6"><h4><span>⚡</span>Latest activity</h4><div class="st-scroll">'+(rc.length?rc.map(x=>'<div class="st-ev" style="--c:'+typeCol(x.type)+'"><time>'+esc(new Date(x.time).toLocaleString("en-GB",{timeZone:"Asia/Dhaka",day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",second:"2-digit"}))+'</time><code>'+esc(x.ip)+'</code><span class="st-tag">'+esc(x.type)+'</span><b>'+esc(x.label)+'</b></div>').join(""):'<p class="st-empty">No activity yet</p>')+'</div></div>';
 }catch(e){$("v38-msg").textContent="✕ "+(friendly(e)||e.message)+" — paste Code.gs FRZ-SHEET-v38 and deploy a New version.";}};}

/* 4. Contact: Google Map + LinkedIn buttons, editable copyright */
if(typeof applyContact==="function"){const old=applyContact;applyContact=function(p){old(p);if(!p)return;window.__frzP=p;const c=$("contact");
 if(c){let d=$("v38-links");if(!d){d=document.createElement("div");d.id="v38-links";d.className="v38-links";(c.querySelector(".container,.wrap,.inner")||c).appendChild(d);}
  d.innerHTML=(p.companyMap?'<a target="_blank" rel="noopener" href="'+esc(p.companyMap)+'">📍 Google Map location</a>':"")+(p.companyLinkedin?'<a target="_blank" rel="noopener" href="'+esc(p.companyLinkedin)+'">in LinkedIn</a>':"");}
 if(p.copyrightText)document.querySelectorAll(".copyright").forEach(el=>el.innerHTML='<span class="cp-txt">'+esc(p.copyrightText)+"</span>");};}

/* 5. Letterhead: moved to letterhead.js (v48) */
function pad(){if(window.frzLH)window.frzLH.mount();}

const boot=()=>{forgot();stats();pad();};
boot();new MutationObserver(boot).observe(document.body,{childList:true,subtree:true});
})();
