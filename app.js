// FRZ IT Solutions frontend v23.5 — Main/Backup Apps Script failover, Google Sheet backed.
const DEFAULT_PRIMARY_API="https://script.google.com/macros/s/AKfycbyZarPrxKU0uIvIp1BWQQIbK5T2a43u56Qc3hHynt5hYY0nhDCwjJWAD7LrQ4P_OS3i8Q/exec"; // working v23 deployment (Central + Main)
const DEFAULT_BACKUP_API="https://script.google.com/macros/s/AKfycbxlLQUm3y6yQUt0buXOGzrIQCPlyTu2Xc_EFR0lbL0bQABhNgh_RSeSzNehUQFHZSIr6w/exec";
const SHEET_URL="https://docs.google.com/spreadsheets/d/1AFy66HYRAcmm3ssUN6mBKDZO6CigmYW-3fHBN_5J4ew/edit";
const CONFIG_VERSION="v20";
// Central Web App (the Apps Script created from the Google Sheet). Paste a new "Copy hard-code line" here to change it for brand-new browsers.
const CENTRAL_BAKED="https://script.google.com/macros/s/AKfycbyZarPrxKU0uIvIp1BWQQIbK5T2a43u56Qc3hHynt5hYY0nhDCwjJWAD7LrQ4P_OS3i8Q/exec"; // Central Web App (the sheet's Apps Script)
const store={get:k=>{try{return localStorage.getItem(k);}catch(e){return null;}},set:(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}},del:k=>{try{localStorage.removeItem(k);}catch(e){}}};
// Old builds saved other URLs in the browser; reset them once so the new Main/Backup URLs are used.
if(store.get("frz_config_version")!==CONFIG_VERSION){store.set("frz_apps_script_api_url",DEFAULT_PRIMARY_API);store.set("frz_apps_script_backup_url",DEFAULT_BACKUP_API);store.del("frz_apps_script_extra_url");store.del("frz_central_url");store.set("frz_config_version",CONFIG_VERSION);}
let CENTRAL_URL=store.get("frz_central_url")??CENTRAL_BAKED; // "" = disconnected on this browser
let API_URL=store.get("frz_apps_script_api_url")||DEFAULT_PRIMARY_API, BACKUP_API_URL=store.get("frz_apps_script_backup_url")||DEFAULT_BACKUP_API, EXTRA_API_URL="", token="";
// Safe element lookup: a missing element never stops the rest of the script (this was why buttons/sign-out failed).
// Phone numbers: a leading 0 is restored if the sheet turned the number into a plain number (e.g. 9678800809 -> 09678800809)
function fixPhone(v){const s=String(v==null?"":v).trim();if(/^#(ERROR|N\/A|VALUE|REF|NAME|NUM|DIV)/i.test(s))return "09678800809";const d=s.replace(/\D/g,"");if(/^880\d{10}$/.test(d)&&!/^\+/.test(s))return "0"+d.slice(3);if(/^[19]\d{9}$/.test(d)&&d===s.replace(/[\s-]/g,""))return "0"+d;return s;}
const $=id=>document.getElementById(id)||(console.warn("FRZ: missing element #"+id),document.createElement("div"));
const validApiUrl=u=>/^https:\/\/script\.google\.com\/macros\/s\/[^\s]+\/exec$/.test(String(u||"").trim());
async function apiAt(url,action,data={}){
 let r,raw,j;
 try{
  r=await fetch(url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action,...data}),redirect:"follow"});
  raw=await r.text();
  try{j=JSON.parse(raw);}catch(_){
   const hint=/accounts\.google\.com|ServiceLogin|Sign in/i.test(raw)?"Google is asking for sign-in. In Apps Script deployment set Execute as: Me and Who has access: Anyone.":"The URL did not return the FRZ JSON API response. Deploy the supplied Code.gs as a Web App and use that deployment's /exec URL.";
   const he=Error("API response is not JSON (HTTP "+r.status+"). "+hint);he.http=r.status;throw he;
  }
 }catch(e){
  if(e instanceof TypeError)throw Error("Could not reach Apps Script. Check deployment access (Anyone), the /exec URL, and browser network/CORS restrictions.");
  throw e;
 }
 if(j && (j.success===false) && /fileName|base64/i.test(String(j.message||""))) throw Error("This URL points to a different Apps Script project (file-upload endpoint), not the FRZ Admin API. Paste the supplied Code.gs into the Apps Script project, deploy a NEW version, and use that deployment's /exec URL.");
 if(!r.ok||!j.ok){const err=Error(friendly({message:j.error||j.message||("HTTP "+r.status+" API error")}));err.serverReply=true;err.http=r.status;throw err;}
 return {...j,_httpStatus:r.status};
}
// Try Main first, then Backup. If a server answered with a real error (wrong password, expired session), stop there.
const urlLabel=u=>u===CENTRAL_URL?"Central":u===API_URL?"Main":"Backup";
const api=async(action,data={})=>{let errors=[];for(const url of [...new Set([CENTRAL_URL,API_URL,BACKUP_API_URL].filter(Boolean))]){try{const r=await apiAt(url,action,data);r._via=urlLabel(url);return r;}catch(e){if(e.serverReply)throw e;errors.push(urlLabel(url)+": "+(e.message||e));}}throw Error(errors.join(" | ")||"No Apps Script URL configured.");};
$("year").textContent="2021-2027";
function clock(){$("time").textContent=new Intl.DateTimeFormat("en-BD",{timeZone:"Asia/Dhaka",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:true}).format(new Date());}clock();setInterval(clock,1000);
$("toggle").onclick=()=>$("nav").classList.toggle("open");
document.querySelectorAll("#nav a").forEach(a=>a.addEventListener("click",()=>$("nav").classList.remove("open")));
function safe(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function loadJobs(){try{const r=await api("publicJobs"),jobs=(r.jobs||[]).filter(j=>j.active&&j.title);$("job-count").textContent=jobs.length;$("jobs").innerHTML=jobs.length?jobs.map(j=>`<article class="job"><div><h3>${safe(j.title)}</h3><p>${safe(j.department)} · ${safe(j.type)} · ${safe(j.location)} ${j.deadline?"· Apply by "+safe(j.deadline):""}</p>${j.responsibilities?`<p class="job-responsibilities">${safe(j.responsibilities)}</p>`:""}</div>${j.applyUrl?`<a href="${safe(j.applyUrl)}" target="_blank" rel="noopener">Apply ↗</a>`:""}</article>`).join(""):"No active vacancies are published right now. Please check again later.";}catch(e){}}
loadJobs();
// Visitor & IP tracking: public IP, approximate location, ISP, device. Stored in the Google Sheet (72 h).
function deviceInfo(){const ua=navigator.userAgent;const device=/iPad|Tablet/i.test(ua)?"Tablet":/Mobi|Android|iPhone/i.test(ua)?"Mobile":"Desktop";
 const os=/Windows/i.test(ua)?"Windows":/Android/i.test(ua)?"Android":/iPhone|iPad|iOS/i.test(ua)?"iOS":/Mac OS/i.test(ua)?"macOS":/Linux/i.test(ua)?"Linux":"Other";
 const br=/Edg\//.test(ua)?"Edge":/OPR\//.test(ua)?"Opera":/Chrome\//.test(ua)?"Chrome":/Firefox\//.test(ua)?"Firefox":/Safari\//.test(ua)?"Safari":"Other";
 return {device,browser:br+" / "+os,screen:screen.width+"x"+screen.height,language:navigator.language||"",referrer:document.referrer?new URL(document.referrer).hostname:""};}
async function ipInfo(){
 try{const r=await fetch("https://ipwho.is/",{cache:"no-store"});const j=await r.json();if(j&&j.success!==false&&j.ip)return {ip:j.ip,ipType:j.type||(j.ip.includes(":")?"IPv6":"IPv4"),city:j.city||"",region:j.region||"",country:j.country||"",isp:(j.connection&&(j.connection.isp||j.connection.org))||""};}catch(e){}
 try{const r=await fetch("https://api.ipify.org?format=json");const j=await r.json();return {ip:j.ip,ipType:j.ip.includes(":")?"IPv6":"IPv4"};}catch(e){}
 return {};
}
async function countVisitor(){
 try{let id=store.get("frz_anon_visitor");if(!id){id=(crypto.randomUUID?crypto.randomUUID():"frz-"+Date.now()+Math.random().toString(36).slice(2));store.set("frz_anon_visitor",id);}
 const track={...deviceInfo(),...await ipInfo()};
 const r=await api("recordVisit",{visitorId:id,page:location.pathname+location.hash,track});$("visitors").textContent=r.uniqueVisitors??"—";
 }catch(e){$("visitors").textContent="—";}
}
countVisitor();

const defaultEmployees=[
 {name:"Md Omar Faruq",photoUrl:"assets/emp-omar-faruq.jpg",role:"Chief Executive Officer(CEO)",department:"Ex. Govt. Officer",employeeId:"020",initials:"MO"},
 {name:"Abdullah Al Mahbub",role:"Senior Engineer",department:"Software Department",employeeId:"07",initials:"AM"},
 {name:"Sharmin Zemi",photoUrl:"assets/emp-sharmin-zemi.jpg",role:"Business Executive",department:"Business Development Dept.",employeeId:"04",initials:"SZ"},
 {name:"Md Enayet Hossain",role:"Engineer",department:"Architecture Dept.",employeeId:"09",initials:"ME"},
 {name:"Ferdous Rahman",photoUrl:"assets/emp-ferdous-rahman.jpg",role:"Engineer",department:"IT Dept.",employeeId:"065",initials:"FR"}
];
const defaultClients=[{name:"VetGreen Integrated Livestock & Bioenergy Farm",category:"Integrated Livestock & Bioenergy Farm",description:"",address:"Shahjadpur, Sirajganj, Bangladesh",website:"",imageUrl:"https://www.agaminews.com/media/imgAll/2022January/12-20220620143431.jpg"}];
let employeeData=defaultEmployees,clientData=defaultClients;
// ===== v23.5: Services (editable in Central Control, synced from the Google Sheet) =====
const defaultServices=[{"icon": "✉", "name": "Complete SMS Solutions", "description": "Masking and non-masking SMS, bulk campaigns, SMS marketing, OTPs, transactional messages, customer notifications and service alerts—subject to sender approval, operator availability and applicable regulations."}, {"icon": "▣", "name": "Payment Gateway Integration", "description": "Payment gateway connectivity and integration support for digital transactions."}, {"icon": "⌘", "name": "Website & Web Application Development", "description": "Responsive business websites, landing pages and custom web-based systems designed around practical business workflows."}, {"icon": "⚙", "name": "Custom Software Solutions", "description": "Purpose-built business software, POS and inventory management solutions."}, {"icon": "◎", "name": "CRM & ERP Solutions", "description": "Customer, operations and resource management tools for growing teams."}, {"icon": "⇄", "name": "API Integration", "description": "System connectivity, API integration and workflow automation support."}, {"icon": "🌐", "name": "Domain & Web Hosting", "description": "Domain registration guidance, hosting setup and website deployment support."}, {"icon": "✎", "name": "Graphics & Product Design", "description": "Brand visuals, promotional creatives and product-focused design assets."}, {"icon": "▶", "name": "Animation & Motion Graphics", "description": "2D animation, explainer videos, motion graphics and cartoon animation."}, {"icon": "▧", "name": "Social Media Management", "description": "Page setup, post boosting, page growth support and content planning."}, {"icon": "✍", "name": "Content Writing", "description": "Business copy, promotional content and clear customer-facing communication."}, {"icon": "✧", "name": "AI-Ready Digital Workflows", "description": "Practical AI-assisted automation, data-informed processes and integration readiness."}, {"icon": "🛠", "name": "IT Consultancy & Support", "description": "Technology planning, troubleshooting guidance and requirement-focused IT consultancy."}];
let serviceData=(()=>{try{const c=JSON.parse(store.get("frz_services")||"null");return Array.isArray(c)&&c.length?c:defaultServices;}catch(e){return defaultServices;}})();
const iconSrc=x=>/^(data:image\/|https:\/\/)/.test(String(x.iconData||""))?x.iconData:"";
function renderServices(items){const l=(items&&items.length)?items:defaultServices;
 $("service-list").innerHTML=l.map(x=>`<article>${iconSrc(x)?`<i class="svc-img"><img src="${safe(iconSrc(x))}" alt="" loading="lazy" onerror="this.parentNode.textContent='✦'"></i>`:`<i>${safe(x.icon||"✦")}</i>`}<h3>${safe(x.name)}</h3><p>${safe(x.description)}</p></article>`).join("");}
renderServices(serviceData);
function setServices(list){if(Array.isArray(list)&&list.length){serviceData=list;try{store.set("frz_services",JSON.stringify(list));}catch(e){}}else{serviceData=defaultServices;store.del("frz_services");}renderServices(serviceData);}

function renderEmployees(items){
 const groups=[{title:"Management Team",match:x=>/ceo|chief executive|director|manager/i.test(String(x.role||""))},{title:"Technical Team",match:x=>/engineer|technical|developer|it dept|software/i.test(String(x.role||"")+" "+String(x.department||""))},{title:"Business Development Team",match:x=>/business/i.test(String(x.role||"")+" "+String(x.department||""))}];
 const used=new Set();const card=x=>`<article class="person ${/ceo|chief executive/i.test(String(x.role||""))?"ceo":""}"><small>EMPLOYEE ID / ${safe(x.employeeId||"—")}</small>${x.photoUrl?`<img class="employee-photo" src="${safe(x.photoUrl)}" alt="${safe(x.name)}" loading="lazy" onerror="this.style.display='none'">`:`<div class="initial">${safe(x.initials||((x.name||"FRZ").split(/\s+/).map(z=>z[0]).join("").slice(0,2).toUpperCase()))}</div>`}<h3>${safe(x.name)}</h3><b>${safe(x.role)}</b><p>${safe(x.department)}</p></article>`;
 const html=groups.map(g=>{const arr=(items||[]).filter(x=>!used.has(x)&&g.match(x));arr.forEach(x=>used.add(x));return arr.length?`<div class="people-group"><h3>${g.title}</h3><div class="people-grid">${arr.map(card).join("")}</div></div>`:"";}).join("");
 const other=(items||[]).filter(x=>!used.has(x));$("people-list").innerHTML=html+(other.length?`<div class="people-group"><h3>Our Team</h3><div class="people-grid">${other.map(card).join("")}</div></div>`:"")||"<p>No employee profiles published.</p>";
}
function renderClients(items){$("client-list").innerHTML=(items||[]).map((x,i)=>`<article class="client-card">${x.imageUrl?`<img src="${safe(x.imageUrl)}" alt="Livestock farm" loading="lazy" onerror="this.style.display='none'">`:`<div class="client-mark">${safe((x.name||"FRZ").slice(0,2).toUpperCase())}</div>`}<div><small>CLIENT ${String(i+1).padStart(3,"0")}</small><h3>${safe(x.name)}</h3>${x.address?`<p class="client-address">${safe(x.address)}</p>`:""}${x.description?`<p>${safe(x.description)}</p>`:""}</div></article>`).join("")||"<p>No client profiles published.</p>";}
function editorRow(kind,item={}){
 let d=document.createElement("div");d.className="slot directory-row";
 const imageField=kind==="employee"?"photoUrl":"imageUrl";
 const imageValue=item[imageField]||"";
 d.innerHTML=`<div class="slotgrid">
 <label>Name<input data-f="name" value="${safe(item.name)}"></label>
 <label>${kind==="employee"?"Employee ID":"Client category / ID"}<input data-f="${kind==="employee"?"employeeId":"category"}" value="${safe(item[kind==="employee"?"employeeId":"category"])}"></label>
 <label>${kind==="employee"?"Designation":"Description"}<input data-f="${kind==="employee"?"role":"description"}" value="${safe(item[kind==="employee"?"role":"description"])}"></label>
 <label>${kind==="employee"?"Department":"Website (optional)"}<input data-f="${kind==="employee"?"department":"website"}" value="${safe(item[kind==="employee"?"department":"website"])}"></label>
 ${kind==="employee"?`<label>Profile initials<input data-f="initials" maxlength="4" value="${safe(item.initials||"")}"></label>`:`<label>Client address<input data-f="address" value="${safe(item.address)}"></label>`}
 <label>Photo / Logo URL<input data-f="${imageField}" value="${safe(imageValue)}" placeholder="Uploaded image URL will appear here"></label>
 <label>Upload photo from computer<input type="file" accept="image/*" data-directory-image="${imageField}"></label>
 <div class="image-preview-wrap"><img class="admin-image-preview ${imageValue?"show":""}" data-directory-preview="${imageField}" alt="Image preview" ${imageValue?`src="${safe(imageValue)}"`:""}></div>
 </div><button type="button" class="remove-row">Remove</button>`;
 d.querySelector(".remove-row").onclick=()=>d.remove();return d;
}
async function uploadDirectoryImage(file,input){
 if(!file)return;
 if(!file.type.startsWith("image/"))throw Error("Please choose an image file.");
 if(file.size>5000000)throw Error("Image must be 5 MB or smaller.");
 const reader=new FileReader();
 const data=await new Promise((resolve,reject)=>{reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error("Could not read selected image."));reader.readAsDataURL(file);});
 const row=input.closest(".directory-row"),field=input.dataset.directoryImage;
 const urlField=row.querySelector(`[data-f="${field}"]`),preview=row.querySelector(`[data-directory-preview="${field}"]`);
 const button=input;button.disabled=true;
 try{
  const r=await admin("uploadImage",{fileName:file.name,mimeType:file.type,base64:String(data).split(",")[1]});
  urlField.value=r.url;preview.src=r.url;preview.classList.add("show");
  let status=row.querySelector(".directory-upload-status");
  if(!status){status=document.createElement("small");status.className="directory-upload-status";row.querySelector(".slotgrid").appendChild(status);}
  status.textContent="Image uploaded successfully.";
 }finally{button.disabled=false;}
}
["employee-editors","client-editors"].forEach(id=>$(id).addEventListener("change",async e=>{
 const input=e.target.closest("input[data-directory-image]");if(!input)return;
 try{await uploadDirectoryImage(input.files[0],input);}catch(err){alert(err.message);}
}));
function fillDirectoryEditors(){ $("employee-editors").innerHTML="";employeeData.forEach(x=>$("employee-editors").appendChild(editorRow("employee",x)));$("client-editors").innerHTML="";clientData.forEach(x=>$("client-editors").appendChild(editorRow("client",x))); }
async function loadDirectories(){try{const r=await api("publicDirectory");employeeData=withDefaultTeam(r.employees);if(r.profile)applyContact(r.profile);setServices(r.services);clientData=(r.clients&&r.clients.length)?r.clients:defaultClients;if(r.profile){document.querySelectorAll("[data-company-name]").forEach(x=>x.textContent=r.profile.companyName||"FRZ IT Solutions");document.querySelectorAll("[data-company-location]").forEach(x=>x.textContent=r.profile.companyLocation||"");}}catch(e){employeeData=defaultEmployees;clientData=defaultClients;}renderEmployees(employeeData);renderClients(clientData);}
loadDirectories();


/* ================= Central Control (admin) ================= */
function msg(id,s,err=false){const el=$(id);
 el.innerHTML=String(s==null?"":s).split("\n").map(l=>{let c="";
  if(/OFFLINE|^\s*(✕|○)|failed|not reachable|NOT |does NOT|error/i.test(l))c="c-bad";
  else if(/^\s*◔/.test(l))c="c-wait";
   else if(/^\s*(✓|●)|ONLINE|MATCHES|saved|synced/i.test(l))c="c-ok";
  else if(err)c="c-bad";
  return `<span class="ln ${c}">${safe(l)}</span>`;}).join("");
 el.classList.toggle("err",!!err);}
async function admin(action,data={}){try{return await api(action,{token,...data});}catch(e){if(/session expired/i.test(e.message))forceLogout("Session expired. Please sign in again.");throw e;}}
const initials=n=>String(n||"F").trim().split(/\s+/).map(w=>w[0]).join("").slice(0,2).toUpperCase()||"F";
function setAvatar(el,name,url){el.innerHTML=url?`<img src="${safe(url)}" alt="" onerror="this.remove()">`:"";if(!url)el.textContent="";}
function setStatus(id,state,text){const b=$(id);b.classList.remove("online","offline");if(state)b.classList.add(state);const t=b.querySelector("b");if(t)t.textContent=text;}

// Open / close panel
function panelMode(){$("panel").classList.toggle("login-only",!token);}
$("central").onclick=e=>{e.preventDefault();panelMode();$("panel").classList.add("open");setTimeout(()=>{if(!token)$("password").focus();},60);};
// × closes the panel instantly (the password is asked again when Central Control is reopened). Use "Sign out" to end the session.
function closePanel(){$("panel").classList.remove("open");try{$("nav").classList.remove("open");}catch(e){}}
["click","touchend"].forEach(ev=>document.addEventListener(ev,e=>{if(e.target.closest&&e.target.closest("#close")){e.preventDefault();e.stopPropagation();closePanel();}},true));
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("panel").classList.contains("open"))closePanel();});
$("panel").onclick=e=>{if(e.target===$("panel"))$("panel").classList.remove("open");};

// Tabs
function showTab(name){document.querySelectorAll("#dash .pane").forEach(p=>p.classList.toggle("hide",p.id!==name));document.querySelectorAll("#dash .tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));if(name==="visitor-history")loadVisitorHistory();if(name==="sync"){fillUrlFields();renderSyncState();initCodeEditor();}}
document.querySelectorAll("#dash .tabs button").forEach(b=>b.addEventListener("click",()=>showTab(b.dataset.tab)));

// Ping tests (live, coloured: green = OK, amber = pending / old code, red = failed)
async function pingOne(url){const t0=performance.now();const r=await apiAt(url,"ping",{token});return {...r,ms:Math.round(performance.now()-t0)};}
function oldBackend(r){return r&&r.apiVersion&&!/SHEET-v(2[2-9]|[3-9]\d)/.test(r.apiVersion);}
function tooOldBackend(r){return r&&r.apiVersion&&!/SHEET-v(1[8-9]|[2-9]\d)/.test(r.apiVersion);}
const HTTP_TXT={200:"OK",201:"Created",204:"No Content",301:"Moved",302:"Found",400:"Bad Request",401:"Unauthorized",403:"Forbidden",404:"Not Found",405:"Method Not Allowed",429:"Too Many Requests",500:"Server Error",502:"Bad Gateway",503:"Service Unavailable"};
const httpLine=c=>c?"HTTP "+c+" "+(HTTP_TXT[c]||""):"HTTP — no response (network / CORS / wrong URL)";
async function pingUrl(url){
 if(!url)return {ok:false,state:"bad",text:"not configured"};
 try{const r=await pingOne(url),old=oldBackend(r);
  const text=["ONLINE",r.ms+" ms",httpLine(r._httpStatus||200).trim(),r.apiVersion||"?",r.mailFrom?"server account "+r.mailFrom:"",r.adminInitialized?"admin ready":"admin setup needed",r.sheetConnected?"sheet connected ("+(r.sheetName||"OK")+")":"sheet unlinked"].filter(Boolean).join(" · ")+(old?" · ⚠ old Code.gs — paste the v23 code and deploy a New version":"");
  return {ok:true,r,old,state:(old||!r.sheetConnected)?"wait":"ok",text};}
 catch(e){return {ok:false,state:"bad",text:"OFFLINE · "+httpLine(e.http).trim()+" · "+e.message};}
}
async function pingAll(){const [c,m,b]=await Promise.all([pingUrl(CENTRAL_URL),pingUrl(API_URL),pingUrl(BACKUP_API_URL)]);return {central:c,primary:m,backup:b};}
const ICON={ok:"✓",wait:"⚠",bad:"✕"};
const pingText=res=>[["Central",res.central],["Main",res.primary],["Backup",res.backup]].map(x=>ICON[x[1].state]+" "+x[0]+": "+x[1].text).join("\n");
// Friendly text for old server code (no raw "Unknown action" shown).
function friendly(e){const m=String(e&&e.message||e);if(/admin not set up|admin password is not set/i.test(m))return "Admin password is not set yet. Tap “Forgot password?” below, send the recovery code to your email, then choose your password (first-time setup).";return /unknown action/i.test(m)?"This server runs an older Code.gs. Paste the v23 code in Apps Script and deploy a New version.":m;}
async function loginPing(which){
 const url=which==="Backup"?BACKUP_API_URL:which==="Central"?CENTRAL_URL:API_URL;
 setStatus("login-api-status","",which+": testing…");
 const res=await pingUrl(url);
 setStatus("login-api-status",res.ok?"online":"offline",which+": "+(res.ok?"ONLINE":"OFFLINE"));
 msg("login-msg",ICON[res.state]+" "+which+" URL — "+res.text,!res.ok);
}
$("login-ping").onclick=()=>loginPing("Main");
$("login-ping-backup").onclick=()=>loginPing("Backup");
$("login-ping-central").onclick=()=>loginPing("Central");
let lastPing={};
const LBL={central:"Central (Sheet) URL",primary:"Main URL",backup:"Backup URL"},BUSY={busy:true,ok:false,state:"wait",text:"checking…"};
function pill(id,label,state,text){const el=$(id);el.textContent=(state==="ok"?"● ":state==="wait"?"◔ ":"○ ")+label+": "+text;el.className=state;}
function sheetState(){
 const v=Object.values(lastPing);
 if(!v.length||v.some(p=>p.busy))return {s:"wait",t:"checking…"};
 const up=["central","primary","backup"].filter(k=>lastPing[k]&&lastPing[k].ok);
 if(!up.length)return {s:"bad",t:"unknown — all servers offline"};
 const c=up.find(k=>lastPing[k].r.sheetConnected);
 return c?{s:"ok",t:"connected ("+(lastPing[c].r.sheetName||"OK")+")"}:{s:"bad",t:"not connected"};
}
function mailStatus(){const ks=[["central","Central"],["primary","Main"],["backup","Backup"]],seen={};
 const parts=ks.map(([k,l])=>{const p=lastPing[k];if(!p||p.busy)return {t:l+" ◔ checking",s:l+" ◔",bad:0};if(!p.ok)return {t:l+" ✕ offline",s:l+" ✕",bad:2};
  if(!p.r.mailFrom&&p.r.mailQuota==null)return {t:l+" ⚠ old Code.gs (deploy v23)",s:l+" ⚠",bad:1};
  return {t:l+" ✓ "+(p.r.mailFrom||"ready")+(p.r.mailQuota!=null?" · "+p.r.mailQuota+" mails left today":""),s:l+" ✓",bad:0};});
 const w=Math.max(...parts.map(x=>x.bad));return {t:parts.map(x=>x.t).join("  |  "),short:parts.map(x=>x.s).join(" "),c:w===2?"bad":w===1?"wait":"ok"};}
function renderPings(){
 const ids={central:"st-central",primary:"st-primary",backup:"st-backup"},keys=["central","primary","backup"];
 keys.forEach(k=>{const p=lastPing[k];
  if(!p){pill(ids[k],LBL[k],"wait","checking…");return;}
  pill(ids[k],LBL[k],p.state,p.busy?"checking…":p.ok?(p.old?"online · old Code.gs":"online"):"offline");
  const l=$("live-"+k);l.className="live-line "+p.state;l.textContent=ICON[p.state]+" "+(k==="central"?"Central":k==="primary"?"Main":"Backup")+": "+p.text;});
 const sh=sheetState();pill("st-sheet","Google Sheet",sh.s,sh.t);const ms=mailStatus();pill("st-mail","Email",ms.c,ms.short);
 $("ping-result").innerHTML=keys.filter(k=>lastPing[k]).map(k=>`<div class="live-line ${lastPing[k].state}">${ICON[lastPing[k].state]} ${LBL[k]} — ${safe(lastPing[k].text)}</div>`).join("")+`<div class="live-line ${sh.s}">${ICON[sh.s]} Google Sheet — ${safe(sh.t)}</div>${keys.some(k=>lastPing[k])?`<small class="live-stamp"><i class="live-dot"></i>LIVE · updated ${bdtTime(Date.now())}</small>`:""}`;
}
function showPing(k,res){lastPing[k]=res;renderPings();}
function setAll(res){lastPing={central:res.central,primary:res.primary,backup:res.backup};renderPings();updateTopStatus(res.central.ok||res.primary.ok||res.backup.ok);}
$("sync-ping").onclick=async()=>{lastPing={central:BUSY,primary:BUSY,backup:BUSY};renderPings();setAll(await pingAll());};
$("sync-ping-central").onclick=async()=>{showPing("central",BUSY);showPing("central",await pingUrl(CENTRAL_URL));};
$("sync-ping-main").onclick=async()=>{showPing("primary",BUSY);showPing("primary",await pingUrl(API_URL));};
$("sync-ping-backup").onclick=async()=>{showPing("backup",BUSY);showPing("backup",await pingUrl(BACKUP_API_URL));};
$("sync-failover").onclick=async()=>{msg("url-msg","Testing failover…");try{const r=await api("ping");msg("url-msg",`✓ Failover works. Answered by: ${r._via} URL (${r.apiVersion}). Order: Central → Main → Backup.`);}catch(e){msg("url-msg","Both servers failed: "+e.message,true);}};
function updateTopStatus(ok){setStatus("api-status-top",ok?"online":"offline",ok?"API STATUS: CONNECTED":"API STATUS: OFFLINE");}

// URL settings: editable here, saved in this browser AND pushed to the central sheet so every device uses them
function fillUrlFields(){$("url-primary").value=API_URL;$("url-backup").value=BACKUP_API_URL;}
async function pushUrls(){if(!token)return "Saved in this browser. Sign in to sync it to every device.";try{await admin("setUrls",{main:API_URL,backup:BACKUP_API_URL});return "Saved and synced to every device.";}catch(e){return "Saved in this browser only: "+friendly(e);}}
$("url-save").onclick=async()=>{const p=$("url-primary").value.trim(),b=$("url-backup").value.trim();
 if(!validApiUrl(p))return msg("url-msg","Main URL must be a valid …/exec Apps Script URL.",true);
 if(b&&!validApiUrl(b))return msg("url-msg","Backup URL must be a valid …/exec Apps Script URL.",true);
 API_URL=p;BACKUP_API_URL=b;store.set("frz_apps_script_api_url",p);b?store.set("frz_apps_script_backup_url",b):store.del("frz_apps_script_backup_url");
 msg("url-msg","Testing the URLs…");showPing("primary",BUSY);showPing("backup",BUSY);
 const [m,bk]=await Promise.all([pingUrl(API_URL),pingUrl(BACKUP_API_URL)]);showPing("primary",m);showPing("backup",bk);
 msg("url-msg","✓ "+await pushUrls());};
$("url-reset").onclick=async()=>{API_URL=DEFAULT_PRIMARY_API;BACKUP_API_URL=DEFAULT_BACKUP_API;store.set("frz_apps_script_api_url",API_URL);store.set("frz_apps_script_backup_url",BACKUP_API_URL);fillUrlFields();msg("url-msg","Default URLs restored. "+await pushUrls());autoStatus();};

// Login / logout
$("sign-in").onclick=async()=>{
 const u=$("username").value.trim(),pw=$("password").value;
 if(!pw)return msg("login-msg","Enter the Administrator password.",true);
 const btn=$("sign-in");btn.disabled=true;btn.textContent="Signing in…";msg("login-msg","");
 try{const r=await api("login",{username:u,password:pw});token=r.token;try{sessionStorage.setItem("frz_token",token);}catch(e){}$("password").value="";await enterDashboard(r._via);}
 catch(e){token="";msg("login-msg",friendly(e)||"Sign in failed.",true);if(/not set yet/i.test(e.message)){const d=document.querySelector(".forgot-details");if(d)d.open=true;}}
 finally{btn.disabled=false;btn.textContent="Sign in";}
};
$("password").addEventListener("keydown",e=>{if(e.key==="Enter")$("sign-in").click();});
async function enterDashboard(via){
 $("login").classList.add("hide");$("dash").classList.remove("hide");$("head-user").classList.remove("hide");panelMode();
 showTab("profile");updateTopStatus(true);
 if(via)setStatus("api-status-top","online","API STATUS: CONNECTED ("+via+")");
 await loadAdmin();renderSyncState();flushQueue();
}
function forceLogout(text){
 token="";try{sessionStorage.removeItem("frz_token");}catch(e){}
 $("dash").classList.add("hide");$("head-user").classList.add("hide");$("login").classList.remove("hide");panelMode();
 ["password","old-pass","new-pass","confirm-pass"].forEach(id=>$(id).value="");
 msg("login-msg",text||"Signed out.");try{pwLock();lockUrls();}catch(e){}renderSyncState();$("panel").classList.remove("open");if(/expired|ended|changed/i.test(text||""))setTimeout(()=>openGate(text),80);
}
$("logout").onclick=()=>{const t=token;forceLogout("Signed out successfully.");if(t)api("logoutAll",{token:t}).catch(()=>api("logout",{token:t}).catch(()=>{}));};

// Load everything from the Google Sheet
let adminData={};
async function loadAdmin(){
 try{
  const r=await admin("getAdminData");adminData=r;
  fillProfile(r.profile||{});
  const s=r.settings||{};$("s-company").value=s.companyName||"";$("s-location").value=s.companyLocation||"";$("s-phone").value=fixPhone(s.companyPhone);$("s-email").value=s.companyEmail||"";$("s-website").value=s.companyWebsite||"https://www.frz.itsolutions.cc.cd/";$("s-facebook").value=s.companyFacebook||"https://facebook.com/frzitsolutions/";
  fillJobs(r.jobs||[]);fillMaint(r.maintenance);
  employeeData=withDefaultTeam(r.employees);clientData=r.clients||[];fillDirectoryEditors();if(r.services){setServices(r.services);}fillServiceEditors();
  const su=r.sheetUrl||SHEET_URL;$("sheet-open").href=su;$("track-open").href=su;$("sheet-link").value=su;markSynced();dashDirty=false;Object.keys(paneDirty).forEach(k=>paneDirty[k]=false);
  msg("sheet-result","Loaded from Google Sheet"+(r.sheetName?" “"+r.sheetName+"”":"")+" at "+new Date().toLocaleTimeString("en-BD",{timeZone:"Asia/Dhaka"})+".");
  return true;
 }catch(e){msg("p-msg","Could not load data: "+e.message,true);msg("sheet-result","Load failed: "+e.message,true);return false;}
}
function fillProfile(p){savedUser=p.username||"";if(p.email)store.set("frz_rec_mail",p.email);if(p.username)store.set("frz_admin_user",p.username);$("p-name").value=p.name||"";$("p-username").value=p.username||"";$("p-email").value=p.email||"";$("p-phone").value=fixPhone(p.phone);$("p-photo").value=p.photoUrl||"";setAvatar($("p-avatar"),p.name,p.photoUrl);setAvatar($("head-avatar"),p.name,p.photoUrl);$("head-name").textContent=p.name||p.username||"Admin";}

// Profile
$("p-save").onclick=async()=>{try{msg("p-msg","Saving to Google Sheet…");const r=await syncedSave("saveProfile",{profile:{name:$("p-name").value,username:$("p-username").value,email:$("p-email").value,phone:$("p-phone").value,photoUrl:$("p-photo").value}});fillProfile(r.profile);msg("p-msg","Profile saved to Google Sheet ✓");}catch(e){msg("p-msg",e.message,true);}};
$("change-pass").onclick=async()=>{const o=$("old-pass").value,n=$("new-pass").value,c=$("confirm-pass").value;if(n.length<12)return msg("pass-msg","New password must be at least 12 characters.",true);if(n!==c)return msg("pass-msg","Passwords do not match.",true);try{await admin("changePassword",{currentPassword:o,newPassword:n});forceLogout("✓ Password changed on every URL, browser and device. Every browser is signed out; unlock with the new password.");}catch(e){msg("pass-msg",e.message,true);}};

// Company
$("save-company").onclick=async()=>{try{await syncedSave("saveSettings",{settings:{companyName:$("s-company").value,companyLocation:$("s-location").value,companyPhone:$("s-phone").value,companyEmail:$("s-email").value,companyWebsite:$("s-website").value,companyFacebook:$("s-facebook").value}});msg("company-msg","Company details saved to Google Sheet ✓");loadDirectories();}catch(e){msg("company-msg",e.message,true);}};

// Career
function fillJobs(jobs){$("editors").innerHTML="";for(let i=0;i<3;i++){const j=jobs[i]||{},d=document.createElement("div");d.className="slot";d.innerHTML=`<h4>VACANCY SLOT ${i+1}</h4><label class="check"><input type="checkbox" data-f="active" ${j.active?"checked":""}> Published</label><label>Job title<input data-f="title" value="${safe(j.title)}"></label><div class="slotgrid"><label>Department<input data-f="department" value="${safe(j.department)}"></label><label>Type<input data-f="type" value="${safe(j.type)}"></label><label>Location<input data-f="location" value="${safe(j.location)}"></label><label>Deadline<input data-f="deadline" type="date" value="${safe(j.deadline)}"></label></div><label>Responsibilities<textarea data-f="responsibilities" rows="3">${safe(j.responsibilities)}</textarea></label><label>Apply URL (https)<input data-f="applyUrl" value="${safe(j.applyUrl)}"></label>`;$("editors").appendChild(d);}}
function readJobsForm(){return [...$("editors").children].map(d=>{const o={};d.querySelectorAll("[data-f]").forEach(x=>o[x.dataset.f]=x.type==="checkbox"?x.checked:x.value.trim());return o;});}
$("save-jobs").onclick=async()=>{try{const jobs=readJobsForm();await syncedSave("saveJobs",{jobs});msg("job-msg","Vacancies saved to Google Sheet ✓");loadJobs();}catch(e){msg("job-msg",e.message,true);}};

// Employees / Clients
$("add-employee").onclick=()=>$("employee-editors").appendChild(editorRow("employee"));
$("add-client").onclick=()=>$("client-editors").appendChild(editorRow("client"));
function readRows(id){return [...$(id).querySelectorAll(".directory-row")].map(d=>{const o={};d.querySelectorAll("[data-f]").forEach(x=>o[x.dataset.f]=x.value.trim());return o;}).filter(x=>x.name);}
$("save-employees").onclick=async()=>{try{employeeData=readRows("employee-editors");await syncedSave("saveEmployees",{employees:employeeData});renderEmployees(employeeData);msg("employee-msg","Employees saved to Google Sheet ✓");}catch(e){msg("employee-msg",e.message,true);}};
$("save-clients").onclick=async()=>{try{clientData=readRows("client-editors");await syncedSave("saveClients",{clients:clientData});renderClients(clientData);msg("client-msg","Clients saved to Google Sheet ✓");}catch(e){msg("client-msg",e.message,true);}};

// Services editor
function svcRow(x={}){
 const d=document.createElement("div");d.className="slot directory-row svc-row";const ic=iconSrc(x);
 d.innerHTML=`<div class="slotgrid"><label>Service title<input data-f="name" value="${safe(x.name)}"></label><label>Icon symbol (used if no favicon)<input data-f="icon" maxlength="4" value="${safe(x.icon||"")}" placeholder="e.g. ⚙"></label>
 <label class="svc-wide">Description<textarea data-f="description" rows="3">${safe(x.description)}</textarea></label>
 <label>Upload favicon / icon<input type="file" accept="image/*" data-svc-icon></label>
 <div class="image-preview-wrap"><img class="admin-image-preview ${ic?"show":""}" data-svc-preview alt="Icon preview" ${ic?`src="${safe(ic)}"`:""}><input type="hidden" data-f="iconData" value="${safe(x.iconData||"")}"><button type="button" class="btn ghost svc-clear">Remove icon</button></div></div>
 <div class="svc-tools"><button type="button" class="btn ghost svc-up">↑ Up</button><button type="button" class="btn ghost svc-down">↓ Down</button><button type="button" class="remove-row">Remove</button></div>`;
 d.querySelector(".remove-row").onclick=()=>{d.remove();markDirty("services-admin");};
 d.querySelector(".svc-up").onclick=()=>{if(d.previousElementSibling)d.parentNode.insertBefore(d,d.previousElementSibling);markDirty("services-admin");};
 d.querySelector(".svc-down").onclick=()=>{if(d.nextElementSibling)d.parentNode.insertBefore(d.nextElementSibling,d);markDirty("services-admin");};
 d.querySelector(".svc-clear").onclick=()=>{d.querySelector('[data-f="iconData"]').value="";const p=d.querySelector("[data-svc-preview]");p.removeAttribute("src");p.classList.remove("show");markDirty("services-admin");};
 return d;
}
function fillServiceEditors(){const box=$("service-editors");box.innerHTML="";(serviceData||[]).forEach(x=>box.appendChild(svcRow(x)));}
function resizeIcon(file){return new Promise((res,rej)=>{if(!file.type.startsWith("image/"))return rej(Error("Please choose an image file."));if(file.size>5000000)return rej(Error("Image must be 5 MB or smaller."));
 const fr=new FileReader();fr.onerror=()=>rej(Error("Could not read the image."));fr.onload=()=>{const im=new Image();im.onerror=()=>rej(Error("This image type is not supported."));im.onload=()=>{const S=96,c=document.createElement("canvas");c.width=c.height=S;const x=c.getContext("2d"),k=Math.min(S/im.width,S/im.height),w=im.width*k,h=im.height*k;x.clearRect(0,0,S,S);x.drawImage(im,(S-w)/2,(S-h)/2,w,h);res(c.toDataURL("image/png"));};im.src=fr.result;};fr.readAsDataURL(file);});}
$("service-editors").addEventListener("change",async e=>{const inp=e.target.closest("[data-svc-icon]");if(!inp||!inp.files[0])return;const row=inp.closest(".svc-row");
 try{const u=await resizeIcon(inp.files[0]);if(u.length>29000)throw Error("Icon is too detailed. Use a simpler/smaller image.");row.querySelector('[data-f="iconData"]').value=u;const p=row.querySelector("[data-svc-preview]");p.src=u;p.classList.add("show");markDirty("services-admin");}catch(err){alert(err.message);}inp.value="";});
$("add-service").onclick=()=>{const r=svcRow({});$("service-editors").appendChild(r);r.scrollIntoView({behavior:"smooth",block:"center"});markDirty("services-admin");};
$("reset-services").onclick=()=>{if(!confirm("Replace the list below with the default services? (Press Save to publish.)"))return;serviceData=defaultServices;fillServiceEditors();markDirty("services-admin");};
$("save-services").onclick=async()=>{try{const list=readRows("service-editors");if(!list.length)return msg("service-msg","✕ Add at least one service (a service without a title is ignored).",true);msg("service-msg","⬆ Uploading to Google Sheet…");const r=await syncedSave("saveServices",{services:list});setServices(r.items&&r.items.length?r.items:list);fillServiceEditors();msg("service-msg","✓ Services saved to Google Sheet and published on every device");}catch(e){msg("service-msg",e.message,true);}};

// Google Sheet tools
$("sheet-test").onclick=async()=>{msg("sheet-result","Writing a test row to the Sync_Test tab…");try{const r=await admin("testSheet");msg("sheet-result",r.ok?`✓ Spreadsheet works. Wrote “${r.written}” and read it back. Open the sheet → Sync_Test tab to see it.`:"Write/read mismatch: "+r.readBack,!r.ok);}catch(e){msg("sheet-result","Spreadsheet test failed: "+e.message,true);}};
$("sheet-pull").onclick=async()=>{msg("sheet-result","Pulling latest data from Google Sheet…");if(await loadAdmin()){loadDirectories();loadJobs();}};
$("sheet-push").onclick=async()=>{msg("sheet-result","Pushing all settings to the central sheet…");try{await flushQueue();await saveEverything();await liveCheck(true);msg("sheet-result","✓ All settings pushed at "+bdt(Date.now()));}catch(e){msg("sheet-result",e.message,true);}};

// ===== Central Password & Settings Sync =====
const bdt=d=>new Date(d).toLocaleString("en-GB",{timeZone:"Asia/Dhaka",hour12:false})+" BDT";
const bdtTime=d=>new Date(d).toLocaleTimeString("en-GB",{timeZone:"Asia/Dhaka",hour12:false})+" BDT";
const SYNC_Q="frz_sync_queue";
const queue={get:()=>{try{return JSON.parse(store.get(SYNC_Q)||"[]");}catch(e){return [];}},set:q=>store.set(SYNC_Q,JSON.stringify(q))};
let lastSync=store.get("frz_last_sync")||"",centralOk=null,lastCheck=0,sessionOk=null,cfg={};
let lastSaveErr="",pState="",savedUser="";
const busy={},paneDirty={};let connecting=false;
const ACTION_PANE={saveProfile:"profile",saveSettings:"company",saveJobs:"vacancy",saveEmployees:"employees",saveClients:"clients-admin",saveServices:"services-admin",saveMaintenance:"maintenance"};
const anyBusy=()=>Object.values(busy).some(n=>n>0);
function markDirty(p){paneDirty[p]=true;renderSyncState();}
function markSynced(){lastSaveErr="";lastSync=new Date().toISOString();store.set("frz_last_sync",lastSync);centralOk=true;renderSyncState();}
function syncView(pane){
 const q=queue.get().length;
 if(lastSaveErr)return {c:"bad",t:"🌐 Central sync: ✕ failed — "+lastSaveErr};
 if(pane?busy[pane]>0:anyBusy())return {c:"wait",t:"🌐 Central sync: ⬆ uploading to Google Sheet…"};
 if(pane&&paneDirty[pane])return {c:"wait",t:"🌐 Central sync: ◔ pending — change not uploaded yet"};
 if(!pane&&Object.values(paneDirty).some(Boolean))return {c:"wait",t:"🌐 Central sync: ◔ pending — change not uploaded yet"};
 if(centralOk===false&&connecting)return {c:"wait",t:"🌐 Central sync: ◌ connecting…"+(q?" ("+q+" waiting)":"")};
 if(centralOk===false)return {c:q?"wait":"bad",t:q?"🌐 Central sync: ◔ pending ("+q+") — offline, retrying":"🌐 Central sync: ○ offline — not connected"};
 if(q)return {c:"wait",t:"🌐 Central sync: ◔ pending ("+q+")"};
 if(centralOk===null&&!lastSync||connecting&&centralOk!==true)return {c:"wait",t:"🌐 Central sync: ◌ connecting…"};
 return {c:"ok",t:"🌐 Central sync: ✓ connected · synced "+bdtTime(lastSync||Date.now())};
}
function renderSyncState(){
 const q=queue.get().length,v=syncView();
 $("sync-pill").textContent=v.t;$("sync-pill").className="sync-pill-top "+v.c;
 $("sync-pill-2").textContent=v.t;$("sync-pill-2").className="sync-pill-line "+v.c;
 document.querySelectorAll(".pane-sync").forEach(el=>{const pn=el.closest(".pane"),pv2=syncView(pn?pn.id:""),t=pv2;el.textContent=t.t;el.className="pane-sync sync-pill-line "+t.c;});
 const pv=pState==="bad"?{c:"bad",t:"🌐 Central sync: ✕ profile sync failed"}:pState==="wait"&&!busy.profile?{c:"wait",t:"🌐 Central sync: ◔ pending — waiting to upload profile"}:syncView("profile");
 $("p-live").textContent=pv.t;$("p-live").className="sync-pill-line "+pv.c;
 const row=(l,v,c)=>`<span class="ln">${l}: <b class="c-${c}">${safe(v)}</b></span>`;
 $("cs-state").innerHTML=row("Central connection ",centralOk===null?"○ checking…":centralOk?"✓ connected":"✕ not connected",centralOk===null?"dim":centralOk?"ok":"bad")
  +row("Last successful sync",lastSync?bdt(lastSync):"never",lastSync?"ok":"bad")
  +row("Settings waiting    ",String(q),q?"wait":"ok")
  +row("Login on this browser",!token?"✕ signed out":sessionOk===false?"✕ session expired":"✓ signed in",(!token||sessionOk===false)?"bad":"ok")
  +row("Email status         ",mailStatus().t,mailStatus().c)
  +row("Server mail account  ",(Object.values(lastPing).find(p=>p&&p.ok&&p.r&&p.r.mailFrom)||{r:{}}).r.mailFrom||"— (deploy Code.gs v23)",(Object.values(lastPing).find(p=>p&&p.ok&&p.r&&p.r.mailFrom))?"ok":"dim")
  +row("Answered by         ",(cfg._via||"—")+" URL",cfg._via?"ok":"bad")
  +row("Last checked        ",lastCheck?bdtTime(lastCheck)+" (auto every 20 s)":"—",lastCheck?"ok":"dim");
}
// Every admin save goes through here: if the server is unreachable, keep it and retry later.
async function syncedSave(action,data){
 const pane=ACTION_PANE[action]||"";if(pane){busy[pane]=(busy[pane]||0)+1;lastSaveErr="";renderSyncState();}
 try{try{const r=await admin(action,data);lastSaveErr="";if(pane)paneDirty[pane]=false;markSynced();return r;}finally{if(pane)busy[pane]=Math.max(0,(busy[pane]||1)-1);}}
 catch(e){if(e.serverReply){lastSaveErr=e.message;renderSyncState();throw e;}const q=queue.get().filter(x=>x.action!==action);q.push({action,data,at:Date.now()});queue.set(q);centralOk=false;renderSyncState();throw Error("Server unreachable — change kept in this browser and will retry automatically.");}
}
async function flushQueue(){
 const q=queue.get();if(!q.length||!token)return 0;let left=[];
 for(const item of q){try{await admin(item.action,item.data);}catch(e){if(!e.serverReply)left.push(item);}}
 queue.set(left);if(left.length<q.length)markSynced();else renderSyncState();return q.length-left.length;
}
setInterval(()=>{if(token)flushQueue();},60000);
$("cs-url").value=API_URL;
const csButtons=["cs-save","cs-test-pw","cs-push","cs-pull","cs-sync-all","cs-test-pass"];
$("cs-test-conn").onclick=async()=>{msg("cs-result","Testing connection…");const res=await pingAll();centralOk=res.central.ok||res.primary.ok||res.backup.ok;lastCheck=Date.now();renderSyncState();msg("cs-result",pingText(res),!centralOk);};
$("cs-test-login").onclick=async()=>{if(!token)return msg("cs-result","Not signed in on this browser.",true);msg("cs-result","Checking login session on the central server…");try{const r=await admin("checkSession");centralOk=true;renderSyncState();msg("cs-result",`✓ Login sync OK. Session is valid on the central server for user “${r.username}”. Server time: ${bdt(r.serverTime)}`);}catch(e){msg("cs-result","Login sync failed: "+e.message,true);}};
$("cs-test-pw").onclick=async()=>{const pw=$("cs-test-pass").value;if(!pw)return msg("cs-result","Type a password to test.",true);try{const r=await admin("verifyPassword",{password:pw});msg("cs-result",r.match?"✓ This password MATCHES the central account. Nothing was changed.":"✕ This password does NOT match the central account. Nothing was changed.",!r.match);$("cs-test-pass").value="";}catch(e){msg("cs-result",e.message,true);}};
async function pushAccount(){await syncedSave("saveProfile",{profile:{name:$("p-name").value,username:$("p-username").value,email:$("p-email").value,phone:$("p-phone").value,photoUrl:$("p-photo").value}});}
$("cs-push").onclick=async()=>{msg("cs-result","Pushing this account (profile) to central…");try{await pushAccount();msg("cs-result","✓ Account pushed to central at "+bdt(Date.now()));}catch(e){msg("cs-result",e.message,true);}};
$("cs-pull").onclick=async()=>{msg("cs-result","Pulling account from central…");if(await loadAdmin()){markSynced();msg("cs-result","✓ Account and settings pulled from central at "+bdt(Date.now()));}else msg("cs-result","Pull failed. See Profile tab message.",true);};
$("cs-sync-all").onclick=async()=>{msg("cs-result","Syncing everything…");try{const sent=await flushQueue();await saveEverything();await loadAdmin();loadDirectories();loadJobs();msg("cs-result",`✓ All settings synced at ${bdt(Date.now())}`+(sent?` (${sent} waiting change(s) sent)`:""));}catch(e){msg("cs-result",e.message,true);}};
$("cs-save").onclick=$("cs-sync-all").onclick;
async function saveEverything(){
 await pushAccount();
 await syncedSave("saveSettings",{settings:{companyName:$("s-company").value,companyLocation:$("s-location").value,companyPhone:$("s-phone").value,companyEmail:$("s-email").value,companyWebsite:$("s-website").value,companyFacebook:$("s-facebook").value}});
 await syncedSave("saveJobs",{jobs:readJobsForm()});
 await syncedSave("saveEmployees",{employees:readRows("employee-editors")});
 await syncedSave("saveClients",{clients:readRows("client-editors")});
 if($("service-editors").children.length){const sv=readRows("service-editors");if(sv.length)await syncedSave("saveServices",{services:sv});}
}

// ===== Apps Script code editor =====
let originalCode="";
async function loadOriginalCode(){if(originalCode)return originalCode;if(window.FRZ_CODE_GS){originalCode=window.FRZ_CODE_GS;return originalCode;}try{const r=await fetch("apps-script/Code.gs",{cache:"no-store"});if(!r.ok)throw 0;originalCode=await r.text();}catch(e){originalCode="";}return originalCode;}
const CODE_VER="FRZ-SHEET-v23";
async function initCodeEditor(){
 if(!$("code-live-url").value)$("code-live-url").value=API_URL;
 if($("code-editor").value)return;
 const o=await loadOriginalCode();
 let local=store.get("frz_code_draft_v23")||"";
 if(local&&local.includes(CODE_VER)){$("code-editor").value=local;return msg("code-result","Loaded your saved v23 draft. You can edit the code here.");}
 try{const r=await admin("getCode");if(r.code&&r.code.includes(CODE_VER)){$("code-editor").value=r.code;return msg("code-result","Loaded saved draft from Google Sheet ("+bdt(r.savedAt)+"). You can edit the code here.");}}catch(e){}
 $("code-editor").value=o;msg("code-result",o?"Code.gs (v23) loaded. You can edit it here, then Validate → Save draft → Copy.":"Could not load apps-script/Code.gs — upload the apps-script folder to GitHub too.",!o);
}
$("code-validate").onclick=()=>{const c=$("code-editor").value;if(!c.trim())return msg("code-result","Code is empty.",true);try{new Function(c);const need=["doGet","doPost","setupFrz"].filter(f=>!new RegExp("function\\s+"+f+"\\s*\\(").test(c));msg("code-result",need.length?"⚠ Syntax OK, but missing function(s): "+need.join(", "):"✓ Syntax OK. doGet, doPost and setupFrz found. "+c.length.toLocaleString()+" characters.",!!need.length);}catch(e){msg("code-result","✕ Syntax error: "+e.message,true);}};
$("code-save").onclick=async()=>{const c=$("code-editor").value;if(!c.trim())return msg("code-result","Code is empty.",true);store.set("frz_code_draft_v23",c);msg("code-result","Saved in this browser. Saving to Google Sheet…");try{const r=await syncedSave("saveCode",{code:c,note:"Saved from website"});msg("code-result","✓ Draft saved in this browser and in Google Sheet → Code_Drafts ("+bdt(r.savedAt)+"). To activate, paste it into Apps Script and deploy a New version.");}catch(e){msg("code-result","Saved in this browser only: "+e.message,true);}};
$("code-load").onclick=async()=>{try{const r=await admin("getCode");if(!r.code)return msg("code-result","No draft saved in the Google Sheet yet.",true);$("code-editor").value=r.code;msg("code-result","Loaded draft from Google Sheet ("+bdt(r.savedAt)+").");}catch(e){msg("code-result",e.message,true);}};
$("code-copy").onclick=async()=>{try{await navigator.clipboard.writeText($("code-editor").value);msg("code-result","✓ Code copied. Paste it into Apps Script → Save → Deploy New version.");}catch(e){$("code-editor").select();msg("code-result","Press Ctrl+C to copy the selected code.");}};
$("code-download").onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([$("code-editor").value],{type:"text/plain"}));a.download="Code.gs";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);msg("code-result","Code.gs downloaded.");};
$("code-restore").onclick=async()=>{const o=await loadOriginalCode();if(!o)return msg("code-result","Original apps-script/Code.gs not found on this website.",true);$("code-editor").value=o;store.del("frz_code_draft_v23");msg("code-result","Original code restored (browser draft cleared).");};
function extractExec(t){t=String(t||"");let m=t.match(/https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_\-]+\/exec/);if(m)return m[0];m=t.match(/\bAKfycb[A-Za-z0-9_\-]{20,}/);return m?"https://script.google.com/macros/s/"+m[0]+"/exec":"";}
$("code-paste").onclick=async()=>{try{const t=await navigator.clipboard.readText();const u=extractExec(t);if(!u)return msg("code-result","✕ No Apps Script URL / Deployment ID found in the clipboard text.",true);$("code-live-url").value=u;msg("code-result","✓ Pasted: "+u+"\nNow click “Test live deployment”.");}catch(e){msg("code-result","Browser blocked clipboard access. Click in the box and press Ctrl+V instead.",true);}};
$("code-live-url").addEventListener("input",()=>{const u=extractExec($("code-live-url").value);if(u&&u!==$("code-live-url").value.trim())$("code-live-url").value=u;});
$("code-test-live").onclick=async()=>{const u=extractExec($("code-live-url").value)||API_URL;$("code-live-url").value=u;if(!validApiUrl(u))return msg("code-result","✕ Enter a valid …/exec URL (or paste the Deployment ID).",true);msg("code-result","Testing live deployment…");const r=await pingUrl(u);
 let out=(r.ok?"✓ ":"✕ ")+"Live deployment: "+r.text;
 if(r.ok&&r.r){const same=(r.r.apiVersion||"")===CODE_VER;out+="\n"+(same?"✓ Deployed version matches the Code.gs in this editor ("+CODE_VER+").":"⚠ Deployed version "+(r.r.apiVersion||"?")+" is not "+CODE_VER+" — paste the code, Deploy → New version.");
  out+="\nServer response (JSON): "+JSON.stringify({service:r.r.service,status:r.r.status,apiVersion:r.r.apiVersion,adminInitialized:r.r.adminInitialized,sheetConnected:r.r.sheetConnected,sheetName:r.r.sheetName,serverTime:r.r.time});}
 msg("code-result",out,!r.ok);};

// ===== Visitor & IP tracking (admin) =====
let visitorRows=[];
async function loadVisitorHistory(){
 msg("visitor-msg","Loading…");
 try{const r=await admin("visitorLogs");visitorRows=r.logs||[];if(r.sheetUrl)$("track-open").href=r.sheetUrl;$("track-live").className="live-line ok";$("track-live").textContent=`✓ Central tracking on — ${visitorRows.length} visit(s) in the last 72 hours across all computers.`;
 $("visitor-list").innerHTML=visitorRows.length?visitorRows.map(x=>`<div class="visitor-item"><b>${safe(bdt(x.timestamp))}</b> · ${safe(x.page||"/")}<br>🌐 IP: <b>${safe(x.ip||"—")}</b> (${safe(x.ipType||"?")}) · 📍 ${safe([x.city,x.region,x.country].filter(Boolean).join(", ")||"—")}<br>🏢 ISP: ${safe(x.isp||"—")} · 💻 ${safe(x.device||"—")} · ${safe(x.browser||"")} · ${safe(x.screen||"")}<br><small>Visitor ID: ${safe(x.visitorId)}</small></div>`).join(""):"No visits in the last 72 hours.";
 const ips=new Set(visitorRows.map(x=>x.ip).filter(Boolean)).size;msg("visitor-msg",`${visitorRows.length} visits · ${ips} unique IPs (last 72 hours).`);}catch(e){$("track-live").className="live-line bad";$("track-live").textContent="✕ Central tracking not reachable.";msg("visitor-msg",friendly(e),true);}
}
$("refresh-visitors").onclick=loadVisitorHistory;
$("track-test").onclick=async()=>{msg("visitor-msg","Writing a test visit to Visitor_Tracking…");try{const r=await admin("testTracking");msg("visitor-msg",r.ok?`✓ Test visit written to the Google Sheet and read back (${r.rows??"?"} row(s) in 72 h). Other devices will see this history.`:"Mismatch: "+r.readBack,!r.ok);loadVisitorHistory();}catch(e){msg("visitor-msg","Tracking test failed: "+e.message,true);}};
$("track-export").onclick=()=>{if(!visitorRows.length)return msg("visitor-msg","Click Refresh first.",true);const k=["timestamp","ip","ipType","city","region","country","isp","device","browser","screen","language","referrer","page","visitorId"];const csv=[k.join(",")].concat(visitorRows.map(r=>k.map(x=>'"'+String(r[x]||"").replace(/"/g,'""')+'"').join(","))).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="frz-visitors.csv";a.click();};

// ===== Live status: checks the central server every 60 s and pulls changes made on other devices =====
let dashDirty=false,lastSeenChange="";
$("dash").addEventListener("input",e=>{if(!e.target.closest("#sync"))dashDirty=true;});
["input","change"].forEach(ev=>$("dash").addEventListener(ev,e=>{const pn=e.target.closest(".pane");if(!pn||["sync","profile","visitor-history"].includes(pn.id)||e.target.type==="file")return;markDirty(pn.id);}));
async function liveCheck(force){
 if(centralOk!==true||force){connecting=true;renderSyncState();}
 try{
  const r=await api("syncConfig");cfg=r;centralOk=true;lastCheck=Date.now();lastSync=lastCheck;store.set("frz_last_sync",new Date(lastSync).toISOString());
  // URL pushed from another device → test it, then switch this browser to it.
  if(r.centralUrl&&r.centralUrl!==CENTRAL_URL&&store.get("frz_central_url")!==""&&validApiUrl(r.centralUrl)){const t=await pingUrl(r.centralUrl);if(t.ok){CENTRAL_URL=r.centralUrl;store.set("frz_central_url",CENTRAL_URL);}}
  if(r.mainUrl&&r.mainUrl!==API_URL&&validApiUrl(r.mainUrl)){const t=await pingUrl(r.mainUrl);if(t.ok){API_URL=r.mainUrl;store.set("frz_apps_script_api_url",API_URL);}}
  if(r.backupUrl&&r.backupUrl!==BACKUP_API_URL&&validApiUrl(r.backupUrl)){const t=await pingUrl(r.backupUrl);if(t.ok){BACKUP_API_URL=r.backupUrl;store.set("frz_apps_script_backup_url",BACKUP_API_URL);}}
  if(r.maintenance){if(window.frzMaint)frzMaint.apply(r.maintenance);renderMaintLive(r.maintenance);}
  if(token){try{await admin("checkSession");sessionOk=true;}catch(e){sessionOk=false;}}
  // New change saved on another device → refresh website content (and the admin forms if you are not editing).
  if(r.lastChange&&r.lastChange!==lastSeenChange){const first=!lastSeenChange;lastSeenChange=r.lastChange;if(!first||force){loadDirectories();loadJobs();pullProfile();if(token&&!dashDirty)loadAdmin();}}
  if(queue.get().length&&token)flushQueue();
 }catch(e){centralOk=false;lastCheck=Date.now();cfg={};}
 connecting=false;renderLive();renderSyncState();
}
function renderLive(){
 if(document.activeElement!==$("central-url"))$("central-url").value=CENTRAL_URL||API_URL;
 if(document.activeElement!==$("url-primary"))$("url-primary").value=API_URL;if(document.activeElement!==$("url-backup"))$("url-backup").value=BACKUP_API_URL;
 const ok=centralOk&&cfg.sheetName;
 $("central-reach").textContent=ok?`✓ Web App reachable · Sheet: ${cfg.sheetName} · via ${cfg._via} · checked ${bdtTime(lastCheck||Date.now())}`:centralOk===false?"✕ Web App not reachable":"○ Web App: checking…";
 $("central-reach").className="live-line "+(ok?"ok":centralOk===false?"bad":"");
 $("central-sync-line").textContent=connecting&&!ok?"🌐 Central sync: ◌ connecting…":ok?"🌐 Central sync: ✓ connected — changes apply on every browser and device. · live "+bdtTime(lastCheck||Date.now()):"🌐 Central sync: ✕ not connected — changes are kept in this browser and retried.";
 $("central-sync-line").className="live-line "+(ok?"ok":connecting?"wait":"bad");
 if(cfg.sheetUrl){if(document.activeElement!==$("sheet-link"))$("sheet-link").value=cfg.sheetUrl;$("sheet-open").href=cfg.sheetUrl;$("track-open").href=cfg.sheetUrl;}
 $("sheet-line").textContent=`Linked sheet: ${cfg.sheetName||"—"} · tracking rows: ${cfg.trackingRows??"—"}`;
 $("sheet-count").textContent=`${cfg.settingsCount??"—"} setting item(s) are synchronised across devices.`;
}
setInterval(()=>liveCheck(false),15000);liveCheck(false);

// v23: URLs and the spreadsheet link are read-only until the admin password is entered (10 minutes)
let urlUnlockUntil=0;const EDIT_IDS=["central-url","url-primary","url-backup","sheet-link","p-email","code-live-url"];
function setEditable(on){EDIT_IDS.forEach(id=>{$(id).readOnly=!on;$(id).classList.toggle("is-locked",!on);});document.querySelectorAll(".edit-btn").forEach(b=>{b.textContent=on?"🔒 Lock":"✏ Edit";b.classList.toggle("on",on);});}
function lockUrls(){urlUnlockUntil=0;setEditable(false);}
function askPassword(title){return new Promise(res=>{const w=document.createElement("div");w.className="pw-modal";w.innerHTML='<div class="pw-box"><b>🔐 '+safe(title)+'</b><small>Enter the Administrator password to edit and save.</small><input type="password" autocomplete="current-password" placeholder="Admin password"><p class="pw-err"></p><div class="sync-actions"><button type="button" class="btn ghost c-cancel">Cancel</button><button type="button" class="btn c-save">Unlock</button></div></div>';document.body.appendChild(w);const i=w.querySelector("input"),er=w.querySelector(".pw-err");i.focus();
 const done=v=>{w.remove();res(v);};w.querySelector(".c-cancel").onclick=()=>done(false);
 const go=async()=>{if(!i.value){er.textContent="✕ Enter the password.";return;}er.textContent="Checking…";try{const r=await admin("verifyPassword",{password:i.value});if(!r.match){er.textContent="✕ Wrong password";return;}done(true);}catch(e){er.textContent="✕ "+friendly(e);}};
 w.querySelector(".c-save").onclick=go;i.addEventListener("keydown",e=>{if(e.key==="Enter")go();if(e.key==="Escape")done(false);});});}
async function unlockUrls(title){if(Date.now()<urlUnlockUntil)return true;if(!token)return false;const ok=await askPassword(title||"Unlock editing");if(ok){urlUnlockUntil=Date.now()+600000;setEditable(true);}return ok;}
const requireUnlock=async fn=>{if(await unlockUrls("Password needed to save")){await fn();}else if(!token)msg("central-result","Sign in first.",true);};
document.querySelectorAll(".edit-btn").forEach(b=>b.onclick=async()=>{if(Date.now()<urlUnlockUntil){lockUrls();return;}if(await unlockUrls("Unlock editing"))$(b.dataset.for).focus();});
setInterval(()=>{if(urlUnlockUntil&&Date.now()>urlUnlockUntil)lockUrls();},15000);
setEditable(false);

// ===== Web App URL panel =====

$("central-save").onclick=()=>requireUnlock(async()=>{
 const u=$("central-url").value.trim();if(!validApiUrl(u))return msg("central-result","URL must look like https://script.google.com/macros/s/…/exec",true);
 msg("central-result","1/2 Testing the new URL…");const t=await pingUrl(u);
 if(!t.ok)return msg("central-result","✕ Not saved. The new URL did not answer: "+t.text,true);
 if(tooOldBackend(t.r))return msg("central-result","✕ Not saved. That Web App runs an old Code.gs ("+t.r.apiVersion+"). Paste the new Code.gs there and deploy a New version first.",true);
 CENTRAL_URL=u;store.set("frz_central_url",u);
 msg("central-result","2/2 Pushing the URL to the central sheet so every device switches…");
 try{await admin("setCentralUrl",{url:u});msg("central-result","✓ Saved. "+t.text+"\nOther devices switch automatically within about a minute.");}catch(e){msg("central-result","Saved on this browser, but pushing to other devices failed: "+e.message,true);}
 liveCheck(true);
});
$("central-test").onclick=async()=>{const u=$("central-url").value.trim()||CENTRAL_URL;if(!u)return msg("central-result","No Web App URL on this browser (disconnected).",true);msg("central-result","Testing Web App…");const t=await pingUrl(u);msg("central-result",(t.ok?"✓ Web App reachable · Sheet: "+(t.r.sheetName||"?")+" · ":"")+t.text,!t.ok);};
$("central-disconnect").onclick=()=>{CENTRAL_URL="";store.set("frz_central_url","");msg("central-result","Disconnected on this browser. Requests now use Main → Backup. Paste a URL and click Save URL to connect again.");liveCheck(true);};
$("central-copy").onclick=async()=>{const line=`const CENTRAL_BAKED="${CENTRAL_URL}";`;try{await navigator.clipboard.writeText(line);msg("central-result","✓ Copied:\n"+line+"\nPaste it over the CENTRAL_BAKED line in app.js and upload to GitHub.");}catch(e){msg("central-result","Copy this line:\n"+line);}};

// ===== Google Sheet panel =====

$("sheet-save").onclick=()=>requireUnlock(async()=>{msg("sheet-result","Linking sheet and creating tabs…");try{const r=await admin("setSheet",{sheet:$("sheet-link").value.trim()});cfg={...cfg,...r};await loadAdmin();await liveCheck(true);msg("sheet-result","✓ Linked sheet: "+r.sheetName+" — tabs created. All devices now read and write this sheet.");}catch(e){msg("sheet-result",e.message,true);}});

["url-save","url-reset","central-disconnect"].forEach(id=>{const f=$(id).onclick;$(id).onclick=()=>requireUnlock(()=>f());});
// Password recovery
$("forgot-request").onclick=async()=>{try{const r=await api("requestPasswordReset",{username:$("username").value.trim()||"frz",email:$("recovery-email").value.trim()||"frzitsolutions@gmail.com"});msg("forgot-msg","✓ "+r.message);$("forgot-step2").classList.remove("hide");}catch(e){msg("forgot-msg",e.message,true);}};
$("forgot-submit").onclick=async()=>{try{const r=await api("resetPasswordWithOtp",{username:$("username").value.trim(),email:"",otp:$("recovery-otp").value.trim(),newPassword:$("recovery-new").value});msg("forgot-msg","✓ "+r.message+" Now sign in with username frz.");$("username").value="frz";$("forgot-step2").classList.add("hide");}catch(e){msg("forgot-msg",e.message,true);}};

$("sheet-open").href=SHEET_URL;$("track-open").href=SHEET_URL;$("sheet-link").value=SHEET_URL;
// Restore session after page reload (same tab only)
(function(){let t="";try{t=sessionStorage.getItem("frz_token")||"";}catch(e){}if(t){try{sessionStorage.removeItem("frz_token");}catch(e){}}})();


// ===== v23: Test everything (Web App + Sheet + Tracking) =====
$("sheet-test-all").onclick=async()=>{
 const out=[];msg("sheet-result","Testing Web App, Google Sheet and Tracking…");
 const p=await pingUrl(CENTRAL_URL||API_URL);out.push((p.ok?"✓":"✕")+" Web App: "+p.text);
 try{const r=await admin("testSheet");out.push((r.ok?"✓":"✕")+" Google Sheet write+read"+(r.tabs?" · tabs: "+r.tabs.join(", "):""));}catch(e){out.push("✕ Google Sheet: "+friendly(e));}
 try{const r=await admin("testTracking");out.push((r.ok?"✓":"✕")+" Tracking write+read ("+(r.rows??"?")+" row(s) in 72 h)");}catch(e){out.push("✕ Tracking: "+friendly(e));}
 msg("sheet-result",out.join("\n"),out.some(x=>x[0]==="✕"));
};

// ===== v23: Refresh / Reset / Sign out in every Central Control menu =====
function paneRefresh(id){
 if(id==="sync"){fillUrlFields();liveCheck(true);pingAll().then(setAll);return;}
 if(id==="visitor-history")return loadVisitorHistory();
 return loadAdmin().then(ok=>{if(ok){loadDirectories();loadJobs();}});
}
function paneReset(id){
 if(id==="sync"){
  API_URL=DEFAULT_PRIMARY_API;BACKUP_API_URL=DEFAULT_BACKUP_API;CENTRAL_URL=CENTRAL_BAKED;
  store.set("frz_apps_script_api_url",API_URL);store.set("frz_apps_script_backup_url",BACKUP_API_URL);store.set("frz_central_url",CENTRAL_URL);
  fillUrlFields();$("central-url").value=CENTRAL_URL;$("code-live-url").value=API_URL;$("cs-test-pass").value="";
  ["central-result","sheet-result","cs-result","ping-result"].forEach(x=>$(x).textContent="Reset. Click a test button.");return liveCheck(true);}
 if(id==="visitor-history"){visitorRows=[];$("visitor-list").innerHTML="";msg("visitor-msg","Reset. Click Refresh to load visits.");return;}
 ["old-pass","new-pass","confirm-pass"].forEach(x=>$(x).value="");
 return loadAdmin().then(ok=>{if(ok)msg({profile:"p-msg",company:"company-msg",vacancy:"job-msg",employees:"employee-msg","clients-admin":"client-msg"}[id]||"p-msg","Reset to the saved version from Google Sheet.");});
}
document.querySelectorAll("#dash .pane").forEach(p=>{
 const bar=document.createElement("div");bar.className="pane-tools";
 bar.innerHTML='<span class="pane-sync sync-pill-line"></span><button type="button" class="btn ghost" data-act="refresh">↻ Refresh</button><button type="button" class="btn ghost" data-act="reset">⟲ Reset</button><button type="button" class="btn ghost danger" data-act="signout">⎋ Sign out</button>';
 bar.addEventListener("click",e=>{const b=e.target.closest("button[data-act]");if(!b)return;
  if(b.dataset.act==="refresh")paneRefresh(p.id);else if(b.dataset.act==="reset")paneReset(p.id);else $("logout").click();});
 p.insertBefore(bar,p.firstChild);
});

// ===== v23: if this session was signed out from another browser, sign out here too (every 15 s) =====
setInterval(async()=>{if(!token)return;try{await api("checkSession",{token});sessionOk=true;}catch(e){if(e.serverReply&&/session expired|sign in again/i.test(e.message))forceLogout("Session ended — the password was changed or you signed out on another browser/device. Please sign in again.");}},15000);


// ===== v20: everything live — all URLs are pinged automatically and every status line is coloured =====
let autoBusy=false;
async function autoStatus(){
 if(autoBusy||!$("panel").classList.contains("open"))return;autoBusy=true;
 try{
  const res=await pingAll();setAll(res);
  const any=res.central.ok||res.primary.ok||res.backup.ok;
  centralOk=any;lastCheck=Date.now();if(any)lastSync=lastCheck;
  const first=res.central.ok?"Central":res.primary.ok?"Main":res.backup.ok?"Backup":"";
  setStatus("login-api-status",any?"online":"offline","API: "+(any?"ONLINE ("+first+")":"OFFLINE")+" · live "+bdtTime(Date.now()));
  await liveCheck(false);
 }catch(e){}finally{autoBusy=false;}
}
$("central").addEventListener("click",()=>setTimeout(autoStatus,150));
document.querySelectorAll("#dash .tabs button").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.tab==="sync")setTimeout(autoStatus,150);}));
setInterval(autoStatus,10000);
window.addEventListener("online",autoStatus);
window.addEventListener("offline",()=>{centralOk=false;renderSyncState();});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)autoStatus();});


// ===== v20: "Settings Locked" → Show → Unlock (password) → change Administrator Login password =====
let pwUnlockedUntil=0;
function pwRender(){const open=Date.now()<pwUnlockedUntil;$("pw-lock-bar").classList.toggle("hide",open);$("pw-change-box").classList.toggle("hide",!open);if(open)$("pw-unlock-box").classList.add("hide");}
function pwLock(){pwUnlockedUntil=0;["pw-unlock-pass","old-pass","new-pass","confirm-pass","pw-rec-otp","pw-rec-new"].forEach(id=>$(id).value="");$("pw-unlock-box").classList.add("hide");$("pw-forgot-box").classList.add("hide");pwRender();}
function pwShowBox(){$("pw-unlock-box").classList.remove("hide");$("pw-unlock-msg").textContent="";$("pw-rec-email").value=$("p-email").value||"";$("pw-unlock-pass").focus();}
$("pw-lock-bar").addEventListener("click",pwShowBox);
$("pw-lock-bar").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pwShowBox();}});
$("pw-show-pass").onchange=e=>{$("pw-unlock-pass").type=e.target.checked?"text":"password";};
$("pw-cancel").onclick=()=>{$("pw-unlock-pass").value="";$("pw-unlock-box").classList.add("hide");$("pw-forgot-box").classList.add("hide");$("pw-show-pass").checked=false;$("pw-unlock-pass").type="password";};
$("pw-unlock").onclick=async()=>{
 const pw=$("pw-unlock-pass").value;if(!pw)return msg("pw-unlock-msg","✕ Enter the admin password.",true);
 try{const r=await admin("verifyPassword",{password:pw});
  if(!r.match)return msg("pw-unlock-msg","✕ Wrong password",true);
  pwUnlockedUntil=Date.now()+600000;$("old-pass").value=pw;$("pw-unlock-pass").value="";$("pw-show-pass").checked=false;$("pw-unlock-pass").type="password";msg("pw-unlock-msg","");pwRender();msg("pass-msg","✓ Unlocked for 10 minutes.");
 }catch(e){msg("pw-unlock-msg",friendly(e),true);}
};
$("pw-unlock-pass").addEventListener("keydown",e=>{if(e.key==="Enter")$("pw-unlock").click();});
$("pw-lock").onclick=pwLock;
setInterval(()=>{if(pwUnlockedUntil&&Date.now()>pwUnlockedUntil)pwLock();},15000);
$("pw-forgot").onclick=e=>{e.preventDefault();$("pw-forgot-box").classList.toggle("hide");$("pw-rec-email").value=$("pw-rec-email").value||$("p-email").value||"";};
$("pw-rec-send").onclick=async()=>{try{msg("pw-rec-msg","Sending code…");const r=await api("requestPasswordReset",{username:$("p-username").value.trim(),email:$("pw-rec-email").value.trim()});msg("pw-rec-msg","✓ "+r.message);$("pw-rec-step2").classList.remove("hide");}catch(e){msg("pw-rec-msg",friendly(e),true);}};
$("pw-rec-go").onclick=async()=>{try{const r=await api("resetPasswordWithOtp",{username:$("p-username").value.trim(),email:$("pw-rec-email").value.trim(),otp:$("pw-rec-otp").value.trim(),newPassword:$("pw-rec-new").value});forceLogout("✓ "+r.message+" Sign in with the new password.");}catch(e){msg("pw-rec-msg",friendly(e),true);}};
pwRender();




// ===== v23: Maintenance tool, profile auto-sync, username =====
const maintDefault="Website is under maintenance. Some services may be temporarily unavailable. Thank you for your patience.";
function renderMaintLive(m){if(!m)return;const el=$("maint-live");el.className="live-line "+(m.on?"wait":"ok");el.textContent=m.on?"🛠️ Maintenance is ON — notice is live on every page"+(m.updated?" · since "+bdt(m.updated):""):"✓ Maintenance is OFF — website is running normally";}
function previewMaint(){const t=$("maint-text").value.trim()||maintDefault;$("maint-preview").innerHTML='<span class="mb-tag"><i></i>LIVE · MAINTENANCE</span><div class="mb-track"><div class="mb-move" style="animation-duration:'+Math.max(14,Math.round(t.length*.22))+'s"><span>'+safe(t)+'</span><span>'+safe(t)+'</span></div></div>';}
function fillMaint(m){if(!m)return;$("maint-on").checked=!!m.on;if(document.activeElement!==$("maint-text"))$("maint-text").value=m.text||"";renderMaintLive(m);previewMaint();}
$("maint-text").addEventListener("input",previewMaint);
$("maint-save").onclick=async()=>{try{msg("maint-msg","Saving…");const r=await syncedSave("saveMaintenance",{maint:{on:$("maint-on").checked,text:$("maint-text").value}});fillMaint(r.maintenance);if(window.frzMaint)frzMaint.apply(r.maintenance);msg("maint-msg","✓ Maintenance "+(r.maintenance.on?"ON — saved & live on every page":"OFF — saved & synced"));}catch(e){msg("maint-msg",e.message,true);}};
previewMaint();

let pTimer=0;
const profilePayload=user=>({name:$("p-name").value,username:user,email:$("p-email").value,phone:$("p-phone").value,photoUrl:$("p-photo").value});
async function autoSaveProfile(){
 const em=$("p-email").value.trim();if(em&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){pState="wait";renderSyncState();return;}
 try{const r=await syncedSave("saveProfile",{profile:profilePayload(savedUser)});pState="ok";paneDirty.profile=false;setAvatar($("p-avatar"),r.profile.name,r.profile.photoUrl);setAvatar($("head-avatar"),r.profile.name,r.profile.photoUrl);$("head-name").textContent=r.profile.name||r.profile.username||"Admin";msg("p-msg","");}
 catch(e){pState=e.serverReply?"bad":"wait";msg("p-msg",e.message,true);}
 renderSyncState();
}
["p-name","p-email","p-phone"].forEach(id=>$(id).addEventListener("input",()=>{pState="wait";paneDirty.profile=true;renderSyncState();clearTimeout(pTimer);pTimer=setTimeout(autoSaveProfile,1200);}));
async function pullProfile(){
 if(!token||pState==="wait")return;const a=document.activeElement;if(a&&a.closest&&a.closest("#profile"))return;
 try{const r=await admin("getAdminData");fillProfile(r.profile||{});pState="";renderSyncState();}catch(e){}
}
$("u-save").onclick=async()=>{try{msg("u-msg","Saving username…");const r=await syncedSave("saveProfile",{profile:profilePayload($("p-username").value)});fillProfile(r.profile);pState="";msg("u-msg","✓ Username saved — use it to sign in on every device.");}catch(e){msg("u-msg",e.message,true);}};
renderSyncState();renderPings();


// ===== v23: Forgot-password TEST mail — sent through each app URL, shows which mail receives it =====
async function sendTestMail(label,url){
 try{const t0=performance.now();const r=await apiAt(url,"testRecoveryMail",{token,via:label});const ms=Math.round(performance.now()-t0);
  return {ok:true,text:"✓ "+label+" URL sent a test mail → "+r.to+" · "+httpLine(r._httpStatus||200)+" · "+ms+" ms · "+(r.apiVersion||"?")+" · test code "+r.testCode+(r.quota!=null?" · mail quota left "+r.quota:"")+"\n    via "+url};}
 catch(e){return {ok:false,text:"✕ "+label+" URL could NOT send the test mail → "+(/unknown action/i.test(e.message)?"this server has old code, paste Code.gs v23 and deploy a New version":e.message)+"\n    via "+url};}
}
async function testMailVia(which){
 const all=[["Central",CENTRAL_URL],["Main",API_URL],["Backup",BACKUP_API_URL]].filter(x=>x[1]),pick=which==="all"?all:all.filter(x=>x[0].toLowerCase()===which);
 if(!pick.length)return msg("mail-result","✕ That URL is not configured.",true);
 if(!token)return msg("mail-result","✕ Sign in first.",true);
 const seen={},groups=[];pick.forEach(([l,u])=>{if(seen[u])seen[u].l+=" + "+l;else{seen[u]={l,u};groups.push(seen[u]);}});
 const lines=["Sending test mail from "+groups.length+" app URL(s)… It goes to the saved recovery email ("+($("p-email").value||"frzitsolutions@gmail.com")+")."];msg("mail-result",lines.join("\n"));
 let bad=0;for(let i=0;i<groups.length;i++){if(i)await new Promise(r=>setTimeout(r,1500));const r=await sendTestMail(groups[i].l,groups[i].u);if(!r.ok)bad++;lines.push(r.text);msg("mail-result",lines.join("\n"),!!bad);}
 lines.push(bad?"✕ "+bad+" URL(s) failed.":"✓ Done. Check the inbox (and Spam).");msg("mail-result",lines.join("\n"),!!bad);
}
[["mail-central","central"],["mail-main","main"],["mail-backup","backup"],["mail-all","all"]].forEach(([id,w])=>$(id).onclick=()=>testMailVia(w));
$("mail-forgot").onclick=()=>{showTab("profile");pwShowBox();$("pw-forgot-box").classList.remove("hide");$("pw-rec-email").value=$("p-email").value||"frzitsolutions@gmail.com";$("pw-card").scrollIntoView({behavior:"smooth",block:"center"});};

// ===== v23: every save shows the "Central sync" live status =====
document.querySelectorAll(".sync-feedback,#job-msg,#employee-msg,#client-msg").forEach(el=>{const s=document.createElement("div");s.className="pane-sync save-sync sync-pill-line";el.insertAdjacentElement("afterend",s);});
renderSyncState();
document.addEventListener("click",e=>{const b=e.target.closest("#dash .btn");if(!b)return;b.classList.remove("pressed");void b.offsetWidth;b.classList.add("pressed");setTimeout(()=>b.classList.remove("pressed"),500);});


// ===== v23.1 =====
// Central Control: the Administrator password is asked every time
$("central").onclick=async e=>{e.preventDefault();panelMode();if(token){if(!(await askPassword("Enter the Administrator password")))return;}$("panel").classList.add("open");setTimeout(()=>{if(!token)$("password").focus();},60);};
// Forgot password: live per-URL status, and the code is verified on the same URL that sent it
let recVias=[];
const recFallback=()=>({username:store.get("frz_admin_user")||"frz",email:store.get("frz_rec_mail")||"frzitsolutions@gmail.com"});
async function recApi(u,action,d){try{return await apiAt(u,action,d);}catch(e){if(e.serverReply&&/does not match/i.test(e.message||"")&&(!d.username||!d.email)){const f=recFallback();return await apiAt(u,action,{...d,username:d.username||f.username,email:d.email||f.email});}throw e;}}
async function recReset(d){const list=[...new Set((recVias.length?recVias:[CENTRAL_URL,API_URL,BACKUP_API_URL]).filter(Boolean))];let last=Error("No server answered.");for(const u of list){try{return await recApi(u,"resetPasswordWithOtp",d);}catch(e){last=e;}}throw last;}
async function sendRecovery(username,email,msgId,onOk){
 const seen={},g=[];[["Central",CENTRAL_URL],["Main",API_URL],["Backup",BACKUP_API_URL]].filter(x=>x[1]).forEach(([l,u])=>{if(seen[u])seen[u].l+=" + "+l;else{seen[u]={l,u,s:"◔ sending…"};g.push(seen[u]);}});
 recVias=[];const draw=(h,bad)=>msg(msgId,h+"\n"+g.map(x=>x.s.replace("◔ ","◔ "+x.l+" URL: ").replace(/^(✓|✕) /,"$1 "+x.l+" URL: ")).join("\n"),bad);
 draw("Sending the recovery code through every URL…");const sent=[];
 await Promise.all(g.map(async x=>{try{const t0=performance.now(),r=await recApi(x.u,"requestPasswordReset",{username,email});x.s="✓ code sent · "+httpLine(r._httpStatus||200).trim()+" · "+Math.round(performance.now()-t0)+" ms";sent.push(x);recVias.push(x.u);}catch(e){x.s="✕ "+(e.serverReply?e.message:"failed — "+e.message);}draw("Sending the recovery code through every URL…");}));
 if(!sent.length)return draw("✕ Could not send the code — every URL failed.",true);
 const failed=g.filter(x=>!sent.includes(x));
 draw("✓ Code sent to the registered recovery email through "+sent.map(x=>x.l).join(" and ")+(failed.length?" — ✕ failed: "+failed.map(x=>x.l).join(", "):"")+". Every URL sends the same code.",false);onOk();
}
$("forgot-request").onclick=()=>sendRecovery($("username").value.trim(),"","forgot-msg",()=>$("forgot-step2").classList.remove("hide"));
$("forgot-submit").onclick=async()=>{try{const r=await recReset({username:$("username").value.trim()||"frz",email:$("recovery-email").value.trim()||"frzitsolutions@gmail.com",otp:$("recovery-otp").value.trim(),newPassword:$("recovery-new").value});msg("forgot-msg","✓ "+r.message+" Now sign in.");$("forgot-step2").classList.add("hide");}catch(e){msg("forgot-msg",friendly(e),true);}};
$("pw-rec-send").onclick=()=>sendRecovery($("p-username").value.trim(),$("pw-rec-email").value.trim(),"pw-rec-msg",()=>$("pw-rec-step2").classList.remove("hide"));
$("pw-rec-go").onclick=async()=>{try{const r=await recReset({username:$("p-username").value.trim(),email:$("pw-rec-email").value.trim(),otp:$("pw-rec-otp").value.trim(),newPassword:$("pw-rec-new").value});forceLogout("✓ "+r.message+" Sign in with the new password.");}catch(e){msg("pw-rec-msg",friendly(e),true);}};
// Test the code in the editor against every deployed URL
$("code-test-all").onclick=async()=>{const c=$("code-editor").value;if(!c.trim())return msg("code-editor-test","Code is empty.",true);
 let L=[];try{new Function(c);L.push("✓ Syntax OK · "+c.length.toLocaleString()+" characters");}catch(e){return msg("code-result","✕ Syntax error: "+e.message,true);}
 const ver=(c.match(/API_VERSION\s*=\s*"([^"]+)"/)||[])[1]||"?";L.push("This code is version "+ver);L.push((/testRecoveryMail_/.test(c)?"✓":"✕")+" test-mail function included",(/mailFrom_/.test(c)?"✓":"✕")+" server-account display included");
 msg("code-result",L.join("\n")+"\n◔ Checking the deployed URLs…");
 const seen={},g=[];[["Central",CENTRAL_URL],["Main",API_URL],["Backup",BACKUP_API_URL]].filter(x=>x[1]).forEach(([l,u])=>{if(seen[u])seen[u].l+=" + "+l;else{seen[u]={l,u};g.push(seen[u]);}});
 let bad=0;for(const x of g){const r=await pingUrl(x.u);if(!r.ok){bad++;L.push("✕ "+x.l+" URL: "+r.text);}else if((r.r.apiVersion||"")===ver)L.push("✓ "+x.l+" URL runs this code ("+ver+") · "+r.text);else{bad++;L.push("⚠ "+x.l+" URL runs "+(r.r.apiVersion||"old code")+" — paste this code in that Apps Script project → Deploy → Manage deployments → Edit → New version");}}
 L.push(bad?"⚠ "+bad+" URL(s) need attention.":"✓ Every URL runs this code.");msg("code-result",L.join("\n"),!!bad);};

$("login-user-toggle").onclick=e=>{e.preventDefault();const w=$("login-user-wrap");w.classList.toggle("hide");$("login-user-toggle").textContent=w.classList.contains("hide")?"Use username / email instead":"Use password only";if(!w.classList.contains("hide"))$("username").focus();};


// ===== v23.3: "Settings Locked" gate when Central Control is clicked =====
function openGate(text){$("gate").classList.add("open");$("gate-pass").value="";$("gate-pass").type="password";$("gate-show").textContent="Show";$("gate-forgot-box").classList.add("hide");msg("gate-msg",text||"");setTimeout(()=>$("gate-pass").focus(),60);}
function closeGate(){$("gate").classList.remove("open");$("gate-pass").value="";$("gate-new").value="";$("gate-otp").value="";}
function openPanelNow(){panelMode();$("panel").classList.add("open");}
async function gateLogin(user,pw){
 let r;try{r=await api("login",{username:user,password:pw});}
 catch(e){if(!user&&/incorrect username or password/i.test(e.message||"")){r=await api("login",{username:store.get("frz_admin_user")||"frz",password:pw});}else throw e;}
 return r;
}
async function gateUnlock(){
 const pw=$("gate-pass").value,user=$("gate-user-wrap").classList.contains("hide")?"":$("gate-user").value.trim(),b=$("gate-unlock");
 if(!pw)return msg("gate-msg","✕ Enter the password.",true);
 b.disabled=true;b.textContent="…";msg("gate-msg","◔ Checking…");
 try{
  if(token){try{const r=await admin("verifyPassword",{password:pw});if(!r.match)return msg("gate-msg","✕ Wrong password",true);closeGate();return openPanelNow();}catch(e){if(token)return msg("gate-msg","✕ "+friendly(e),true);}}
  const r=await gateLogin(user,pw);token=r.token;try{sessionStorage.setItem("frz_token",token);}catch(e){}
  closeGate();openPanelNow();await enterDashboard(r._via);
 }catch(e){msg("gate-msg","✕ "+(friendly(e)||"Sign in failed."),true);}
 finally{b.disabled=false;b.textContent="Unlock";}
}
$("central").onclick=e=>{e.preventDefault();openGate("");};
$("gate-unlock").onclick=gateUnlock;
$("gate-pass").addEventListener("keydown",e=>{if(e.key==="Enter")gateUnlock();if(e.key==="Escape")closeGate();});
$("gate-cancel").onclick=closeGate;
$("gate").addEventListener("click",e=>{if(e.target===$("gate"))closeGate();});
$("gate-show").onclick=()=>{const p=$("gate-pass"),s=p.type==="password";p.type=s?"text":"password";$("gate-show").textContent=s?"Hide":"Show";};
$("gate-user-toggle").onclick=e=>{e.preventDefault();$("gate-user-wrap").classList.toggle("hide");if(!$("gate-user-wrap").classList.contains("hide"))$("gate-user").focus();};
$("gate-forgot").onclick=e=>{e.preventDefault();sendRecovery($("gate-user-wrap").classList.contains("hide")?"":$("gate-user").value.trim(),"","gate-msg",()=>$("gate-forgot-box").classList.remove("hide"));};
$("gate-reset").onclick=async()=>{try{if(($("gate-new").value||"").length<12)return msg("gate-msg","✕ New password needs 12+ characters.",true);const r=await recReset({username:$("gate-user-wrap").classList.contains("hide")?"":$("gate-user").value.trim(),email:"",otp:$("gate-otp").value.trim(),newPassword:$("gate-new").value});$("gate-forgot-box").classList.add("hide");$("gate-new").value="";$("gate-otp").value="";msg("gate-msg","✓ "+r.message+" The new password works on every URL, browser and device. Enter it above and press Unlock.");}catch(e){msg("gate-msg","✕ "+friendly(e),true);}};

// ===== v23.3: test the password on EVERY URL =====
$("cs-test-pw-all").onclick=async()=>{const pw=$("cs-test-pass").value;if(!pw)return msg("cs-result","Type a password to test.",true);
 const seen={},g=[];[["Central",CENTRAL_URL],["Main",API_URL],["Backup",BACKUP_API_URL]].filter(x=>x[1]).forEach(([l,u])=>{if(seen[u])seen[u].l+=" + "+l;else{seen[u]={l,u};g.push(seen[u]);}});
 const L=[];let bad=0;msg("cs-result","◔ Testing the password on "+g.length+" URL(s)…");
 for(const x of g){try{const r=await apiAt(x.u,"verifyPassword",{token,password:pw});if(r.match)L.push("✓ "+x.l+" URL: password MATCHES");else{bad++;L.push("✕ "+x.l+" URL: password does NOT match");}}catch(e){bad++;L.push("✕ "+x.l+" URL: "+e.message);}msg("cs-result",L.join("\n"),!!bad);}
 L.push(bad?"✕ The password is NOT the same everywhere — check that every Apps Script project uses the same Google Sheet and runs Code.gs v23.":"✓ Same password on every URL, browser and device.");msg("cs-result",L.join("\n"),!!bad);$("cs-test-pass").value="";};

// ===== v23.3: team members =====
function blankNameRows(){return [...$("employee-editors").querySelectorAll(".directory-row")].map((d,i)=>{const o={};d.querySelectorAll("[data-f]").forEach(x=>o[x.dataset.f]=x.value.trim());return {i:i+1,o};}).filter(r=>!r.o.name&&Object.values(r.o).some(Boolean));}
const _saveEmp=$("save-employees").onclick;
$("save-employees").onclick=()=>{const b=blankNameRows();if(b.length)return msg("employee-msg","✕ Row "+b.map(r=>r.i).join(", ")+" has no name. A team member without a name is removed on save — type the name first (or delete the row).",true);return _saveEmp();};
$("restore-employees").onclick=async()=>{
 const cur=readRows("employee-editors"),norm=s=>String(s||"").trim().toLowerCase();
 const missing=defaultEmployees.filter(d=>!cur.some(c=>(c.employeeId&&c.employeeId===d.employeeId)||norm(c.name)===norm(d.name)));
 if(!missing.length)return msg("employee-msg","✓ All "+defaultEmployees.length+" team members are already in the list.");
 employeeData=[...cur,...missing];fillDirectoryEditors();
 try{await syncedSave("saveEmployees",{employees:employeeData});renderEmployees(employeeData);msg("employee-msg","✓ Restored and published: "+missing.map(x=>x.name).join(", "));}catch(e){msg("employee-msg",e.message,true);}};
{const f=$("code-paste").onclick;$("code-paste").onclick=()=>requireUnlock(()=>f());}


// ===== v23.4 =====
function withDefaultTeam(list){const norm=s=>String(s||"").trim().toLowerCase(),cur=(list||[]).map(x=>({...x,role:String(x.role||"").replace(/Chief Executive Office\(CEO\)/i,"Chief Executive Officer(CEO)")}));defaultEmployees.forEach(d=>{const hit=cur.find(c=>(c.employeeId&&c.employeeId===d.employeeId)||norm(c.name)===norm(d.name));if(!hit)cur.push({...d});else if(!hit.photoUrl&&d.photoUrl)hit.photoUrl=d.photoUrl;});return cur;}
// Contact tiles follow the central company settings (live)
function applyContact(p){if(!p)return;
 const set=(sel,fn)=>document.querySelectorAll(sel).forEach(el=>fn(el));
 const put=(el,val)=>{el.textContent=(el.dataset.pre||"")+val+(el.dataset.suf||"");};
 if(p.companyEmail)set("[data-c-email]",el=>{el.href="mailto:"+p.companyEmail;put(el,p.companyEmail);});
 if(p.companyPhone)p={...p,companyPhone:fixPhone(p.companyPhone)};
 if(p.companyPhone)set("[data-c-phone]",el=>{let d=String(p.companyPhone).replace(/\D/g,"");if(/^880\d{10}$/.test(d))d="0"+d.slice(3);const shown=/^0\d{10}$/.test(d)?d:p.companyPhone;el.href="tel:"+(/^0\d{10}$/.test(d)?d:p.companyPhone.replace(/[^\d+]/g,""));put(el,shown);});
 if(p.companyWebsite)set("[data-c-web]",el=>{el.href=p.companyWebsite;put(el,p.companyWebsite.replace(/^https?:\/\//,"").replace(/\/$/,""));});
 if(p.companyFacebook)set("[data-c-fb]",el=>{el.href=p.companyFacebook;put(el,(p.companyName||"FRZ IT Solutions"));});
 if(p.companyLocation)set("[data-company-location]",el=>{el.textContent=p.companyLocation;});
}
async function liveContact(){const b=$("contact-live");try{const r=await api("publicDirectory");applyContact(r.profile);b.className="live-badge";b.innerHTML="<i></i> LIVE · "+bdtTime(Date.now());}catch(e){b.className="live-badge off";b.innerHTML="<i></i> OFFLINE · showing last saved";}}
liveContact();setInterval(liveContact,30000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)liveContact();});
// Central Sync: every button refreshes the two live status lines
document.addEventListener("click",e=>{const b=e.target.closest("#sync .btn");if(!b||b.id==="central-copy")return;
 [["central-reach","○ Web App: ◔ checking…"],["central-sync-line","🌐 Central sync: ◔ checking…"]].forEach(([id,t])=>{$(id).className="live-line wait";$(id).textContent=t;});
 setTimeout(()=>liveCheck(true),900);});
