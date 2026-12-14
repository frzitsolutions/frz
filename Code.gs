/**
 * FRZ IT SOLUTIONS — Google Apps Script API (v37, Google Sheet backed)
 * v37: visitor tracking adds Device Model / OS Version / Browser Version / Time Zone / Network columns (old sheets upgrade automatically);
 *      ping now lists the supported actions so the website can say exactly what an old deployment is missing.
 *      After pasting: Save → Deploy → Manage deployments → ✏ Edit → Version: New version → Deploy (Execute as Me, Anyone).
 * ------------------------------------------------------------------
 * All website data (Profile, Settings, Employees, Clients, Jobs, Visitors) is
 * stored as normal rows in the Google Spreadsheet below. You can open the sheet,
 * edit any cell, and the website shows the change on next load.
 * The admin PASSWORD is never stored in the sheet (only a salted hash in Script Properties).
 *
 * SETUP (once):
 *  1. Paste this file into the Apps Script project behind your Main (and Backup) /exec URL.
 *  2. Project Settings → Script Properties → add INITIAL_ADMIN_PASSWORD (12+ chars).
 *  3. Run setupFrz() from the editor and approve permissions.
 *  4. Deploy → Manage deployments → Edit → New version (Execute as: Me, Access: Anyone).
 *  5. (optional) Run frzSelfTest() and read the result in View → Logs.
 */
const P = PropertiesService.getScriptProperties();
const DEFAULT_SPREADSHEET_ID = "1AFy66HYRAcmm3ssUN6mBKDZO6CigmYW-3fHBN_5J4ew";
const API_VERSION = "FRZ-SHEET-v44";
// Actions added after v23. The website reads this list from ping to tell you EXACTLY what an old deployment is missing.
const ACTIONS_V37 = ["trackEvent","eventStats","getIdCards","saveIdCards","saveSitePages","savePublicContent","testPublicContent","saveSettings","saveServices","visitorLogs","testTracking","setUrls","saveMaintenance","getLetters","saveLetter","deleteLetter"];
const TTL = 21600; // 6 hours session
/* v23: login username, password hash, session secret and auth version live in the hidden "Auth" sheet tab,
 * so Central, Main and Backup projects that share the sheet share ONE password: change it anywhere, it changes everywhere.
 * Sessions are signed tokens (HMAC) that every project can verify. */
const A={m:null,
  load(){ if(this.m) return this.m; const sh=sheet_("Auth",["Key","Value"]),n=sh.getLastRow()-1,m={};
    if(n>0) sh.getRange(2,1,n,2).getValues().forEach(r=>{ if(r[0]!=="") m[String(r[0])]=String(r[1]); }); return this.m=m; },
  has(k){ return k in this.load(); },
  getProperty(k){ const m=this.load(); return k in m?m[k]:P.getProperty(k); },
  setProperty(k,v){ const sh=sheet_("Auth",["Key","Value"]),n=sh.getLastRow()-1;
    sh.getRange("B:B").setNumberFormat("@");
    const keys=n>0?sh.getRange(2,1,n,1).getValues().map(r=>String(r[0])):[], i=keys.indexOf(k);
    if(i>=0) sh.getRange(i+2,2).setValue(String(v)); else sh.appendRow([k,String(v)]);
    try{ sh.hideSheet(); }catch(e){} this.m=null; },
  deleteProperty(k){ const sh=sheet_("Auth",["Key","Value"]),n=sh.getLastRow()-1;
    const keys=n>0?sh.getRange(2,1,n,1).getValues().map(r=>String(r[0])):[], i=keys.indexOf(k);
    if(i>=0) sh.deleteRow(i+2); P.deleteProperty(k); this.m=null; }
};
function shareAuth_(){ // copy older Script-Property credentials into the shared sheet once
  ["ADMIN_HASH","ADMIN_SALT","ADMIN_USERNAME","ADMIN_EMAIL","AUTH_VERSION"].forEach(k=>{ const v=P.getProperty(k); if(v&&!A.has(k)) A.setProperty(k,v); });
}
function secret_(){ let s=A.getProperty("SESSION_SECRET"); if(!s){ s=Utilities.getUuid()+Utilities.getUuid(); A.setProperty("SESSION_SECRET",s); } return s; }
function sign_(m){ return Utilities.computeHmacSha256Signature(m,secret_()).map(b=>("0"+((b+256)%256).toString(16)).slice(-2)).join(""); }
function mkToken_(){ const m=(Date.now()+TTL*1000)+"."+(A.getProperty("AUTH_VERSION")||"1"); return m+"."+sign_(m); }

const TABLES = {
  Employees: [["name","Name"],["employeeId","Employee ID"],["role","Designation"],["department","Department"],["initials","Initials"],["photoUrl","Photo URL"]],
  Clients:   [["name","Name"],["category","Category"],["description","Description"],["address","Address"],["website","Website"],["imageUrl","Image URL"]],
  Services:  [["name","Service title"],["icon","Icon symbol"],["description","Description"],["iconData","Favicon (image)"]],
  Employee_Cards: [["name","Name"],["employeeId","Employee ID"],["email","Email"],["phone","Phone"],["bloodGroup","Blood group"]],
  Jobs:      [["slot","Slot"],["active","Active (TRUE/FALSE)"],["title","Job Title"],["department","Department"],["type","Type"],["location","Location"],["deadline","Deadline"],["responsibilities","Responsibilities"],["applyUrl","Apply URL"],["applyEmail","Application email"],["emailSubject","Application email subject"],["linkMode","Details link mode"]]
};
const SETTING_KEYS = [
  ["COMPANY_NAME","FRZ IT Solutions","Company name shown on website"],["BRAND_TAGLINE","AI-READY SMART SOLUTIONS","Front-page brand tagline"],
  ["COMPANY_LOCATION","Shahjadpur-6770,Sirajganj, Rajshahi, Bangladesh","Company address"],
  ["COMPANY_PHONE","09678800809","Public landphone"],
  ["COMPANY_EMAIL","frzitsolutions@gmail.com","Public email"],
  ["COMPANY_WEBSITE","https://frz.itsolutions.cc.cd/","Public website"],
  ["COMPANY_FACEBOOK","https://facebook.com/frzitsolutions/","Public Facebook page"],
  ["CEO_NAME","","Public CEO / management display name"],["CEO_DESIGNATION","","Public CEO designation"],["CEO_TITLE","A message from our leadership","Public CEO message heading"],["CEO_BIO","","Public CEO introduction"],["CEO_MESSAGE","","Public first-person CEO message"],["COMPANY_FUTURE","","Public company future direction"],["CEO_PUBLISHED","FALSE","Publish CEO message and future section"],
  ["PROFILE_NAME","FRZ Administrator","Admin profile name"],
  ["PROFILE_EMAIL","frzitsolutions@gmail.com","Admin profile email (also password-recovery email)"],["PROFILE_OPTIONAL_EMAIL","ferdous.frz.it@gmail.com","Optional administrator recovery email"],["LICENSE_NO","000185","Trade license number"],["LICENSE_AUTHORITY","As provided by the 8 No. Beltail Union Parishad","Trade license issuing authority"],["LICENSE_ADDRESS","Shahjadpur-6770, Sirajganj, Rajshahi, Bangladesh","Trade license address"],
  ["PROFILE_PHONE","","Admin profile phone"],
  ["PROFILE_PHOTO_URL","","Admin profile photo (HTTPS)"],
  ["ID_CONFIG_JSON","","ID card settings: address, website, signer (admin only)"],
  ["ID_SIGNATURE","","ID card authorised signature image (data URL, admin only)"],
  ["SITE_PAGES_JSON","","Menu, section text and page backgrounds (JSON, edited in Central Control > Pages)"],
  ["MAINT_ON","FALSE","Maintenance notice shown on every page (TRUE/FALSE)"],
  ["MAINT_TEXT","","Maintenance notice text (scrolls like TV news)"],
  ["MAINT_UPDATED","","When maintenance was last changed"],
  ["MAIN_URL","","Main Web App URL (synced to every browser)"],
  ["BACKUP_URL","","Backup Web App URL (synced to every browser)"]
];
const DEFAULT_EMPLOYEES = [
  {name:"Md Omar Faruq",employeeId:"020",role:"Chief Executive Officer(CEO)",department:"Ex. Govt. Officer",initials:"MO"},
  {name:"Abdullah Al Mahbub",employeeId:"07",role:"Senior Engineer",department:"Software Department",initials:"AM"},
  {name:"Sharmin Zemi",employeeId:"04",role:"Business Executive",department:"Business Development Dept.",initials:"SZ"},
  {name:"Md Enayet Hossain",employeeId:"09",role:"Engineer",department:"Architecture Dept.",initials:"ME"},
  {name:"Ferdous Rahman",employeeId:"065",role:"Engineer",department:"IT Dept.",initials:"FR"}];
const DEFAULT_SERVICES = [{"icon": "✉", "name": "Complete SMS Solutions", "description": "Masking and non-masking SMS, bulk campaigns, SMS marketing, OTPs, transactional messages, customer notifications and service alerts—subject to sender approval, operator availability and applicable regulations."}, {"icon": "▣", "name": "Payment Gateway Integration", "description": "Payment gateway connectivity and integration support for digital transactions."}, {"icon": "⌘", "name": "Website & Web Application Development", "description": "Responsive business websites, landing pages and custom web-based systems designed around practical business workflows."}, {"icon": "⚙", "name": "Custom Software Solutions", "description": "Purpose-built business software, POS and inventory management solutions."}, {"icon": "◎", "name": "CRM & ERP Solutions", "description": "Customer, operations and resource management tools for growing teams."}, {"icon": "⇄", "name": "API Integration", "description": "System connectivity, API integration and workflow automation support."}, {"icon": "🌐", "name": "Domain & Web Hosting", "description": "Domain registration guidance, hosting setup and website deployment support."}, {"icon": "✎", "name": "Graphics & Product Design", "description": "Brand visuals, promotional creatives and product-focused design assets."}, {"icon": "▶", "name": "Animation & Motion Graphics", "description": "2D animation, explainer videos, motion graphics and cartoon animation."}, {"icon": "▧", "name": "Social Media Management", "description": "Page setup, post boosting, page growth support and content planning."}, {"icon": "✍", "name": "Content Writing", "description": "Business copy, promotional content and clear customer-facing communication."}, {"icon": "✧", "name": "AI-Ready Digital Workflows", "description": "Practical AI-assisted automation, data-informed processes and integration readiness."}, {"icon": "🛠", "name": "IT Consultancy & Support", "description": "Technology planning, troubleshooting guidance and requirement-focused IT consultancy."}];
const DEFAULT_CLIENTS = [{name:"VetGreen Integrated Livestock & Bioenergy Farm",category:"Integrated Livestock & Bioenergy Farm",description:"",address:"Shahjadpur, Sirajganj, Bangladesh",website:""}];

/* ---------------- HTTP ---------------- */
/* v105: public data is kept in CacheService so visitors do not wait for the Sheet to be read every time. */
function publicDirectory_(){
  const c=CacheService.getScriptCache();
  try{const n=Number(c.get("dir_n"));if(n){const keys=[];for(let i=0;i<n;i++)keys.push("dir_"+i);const got=c.getAll(keys);if(keys.every(k=>got[k]!==undefined&&got[k]!==null))return JSON.parse(keys.map(k=>got[k]).join(""));}}catch(e){}
  const data={ok:true,employees:readTable_("Employees"),clients:readTable_("Clients"),services:readTable_("Services"),profile:publicProfile_(),publicContent:publicContent_(),sitePages:sitePages_()};
  try{const s=JSON.stringify(data),parts={};let n=0;for(let i=0;i<s.length;i+=30000)parts["dir_"+(n++)]=s.substr(i,30000);c.putAll(parts,180);c.put("dir_n",String(n),120);}catch(e){}
  return data;
}
function clearPublicCache_(){ try{CacheService.getScriptCache().remove("dir_n");}catch(e){} }
function doGet(){ return out(ping_()); }
function doPost(e){
  try{
    const p = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    switch(p.action){
      case "ping": return out(ping_(p));
      case "publicJobs": return out({ok:true,jobs:readJobs_().filter(j=>j.active&&j.title)});
      case "recordCopyAttempt": return out(recordCopyAttempt_(p));
      case "publicDirectory": return out(publicDirectory_());
      case "publicContent": return out({ok:true,publicContent:publicContent_()});
      case "publicMaintenance": return out(publicMaint_());
      case "publicSite": return out({ok:true,sitePages:sitePages_(),apiVersion:API_VERSION});
      case "recordVisit": return out(recordVisit_(p));
      case "trackEvent": return out(trackEvent_(p));
      case "syncConfig": return out(syncConfig_());
      case "login": return out(login_(p.username,p.password));
      case "testRecoveryMail": return out(testRecoveryMail_(p));
      case "logout": return out({ok:true}); // signed tokens: the browser just discards its token
      case "logoutAll": return out(logoutAll_(p.token));
      case "requestPasswordReset": return out(requestPasswordReset_(p.username,p.email));
      case "resetPasswordWithOtp": return out(resetPasswordWithOtp_(p.username,p.email,p.otp,p.newPassword));
    }
    auth_(p.token); // everything below needs a valid session
    switch(p.action){
      case "saveMaintenance": return out(saveMaint_(p.maint||{}));
      case "setUrls": return out(setUrls_(p.main,p.backup));
      case "getAdminData": return out(adminData_());
      case "saveProfile": return out(saveProfile_(p.profile||{}));
      case "saveSettings": return out(saveSettings_(p.settings||{}));
      case "getIdCards": return out(getIdCards_());
      case "saveIdCards": return out(saveIdCards_(p.cards,p.config));
      case "getLetters": return out(getLetters_());
      case "saveLetter": return out(saveLetter_(p.letter));
      case "deleteLetter": return out(deleteLetter_(p.id));
      case "saveSitePages": return out(saveSitePages_(p.sitePages||{}));
      case "getPublicContent": return out({ok:true,publicContent:publicContent_()});
      case "savePublicContent": return out(savePublicContent_(p.publicContent||{}));
      case "testPublicContent": return out(testPublicContent_());
      case "saveEmployees": return out({ok:true,items:writeTable_("Employees",p.employees)});
      case "saveServices": return out({ok:true,items:writeTable_("Services",p.services)});
      case "saveClients": return out({ok:true,items:writeTable_("Clients",p.clients)});
      case "saveJobs": return out({ok:true,jobs:saveJobs_(p.jobs)});
      case "eventStats": return out(eventStats_());
      case "visitorLogs": return out({ok:true,logs:visitorLogs_(),sheetUrl:ss_().getUrl()});
      case "testTracking": return out(testTracking_());
      case "checkSession": return out({ok:true,session:"valid",username:A.getProperty("ADMIN_USERNAME")||"frz",serverTime:new Date().toISOString()});
      case "verifyPassword": return out({ok:true,match:eq_(A.getProperty("ADMIN_HASH"),hash_(String(p.password||""),A.getProperty("ADMIN_SALT")))});
      case "getCode": return out(getCode_());
      case "setCentralUrl": return out(setCentralUrl_(p.url));
      case "setSheet": return out(setSheet_(p.sheet));
      case "saveCode": return out(saveCode_(p.code,p.note));
      case "testSheet": return out(testSheet_());
      case "uploadImage": return out(uploadImage_(p));
      case "changePassword": return out(changePassword_(p.currentPassword,p.newPassword));
      default: return out({ok:false,error:"Unknown action: "+p.action});
    }
  }catch(err){ return out({ok:false,error:String(err.message||err)}); }
}
// Sign out on EVERY browser/device: bumping AUTH_VERSION makes all sessions invalid.
function logoutAll_(token){
  auth_(token);
  A.setProperty("AUTH_VERSION",String(Number(A.getProperty("AUTH_VERSION")||1)+1));
  audit_("LOGOUT_ALL"); return {ok:true,message:"Signed out on all browsers."};
}
function out(x){ return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON); }

function ping_(p){
  let sheet={connected:false};
  try{ const ss=ss_(); sheet={connected:true,name:ss.getName()}; }catch(e){ sheet={connected:false,error:String(e.message||e)}; }
  return {ok:true,service:"FRZ IT Solutions API",apiVersion:API_VERSION,status:"online",time:new Date().toISOString(),
    adminInitialized:!!(A.getProperty("ADMIN_HASH")&&A.getProperty("ADMIN_SALT")),sheetConnected:sheet.connected,sheetName:sheet.name||"",sheetError:sheet.error||"",actions:ACTIONS_V37,mailFrom:mailFrom_(p),mailQuota:(function(){ try{ return MailApp.getRemainingDailyQuota(); }catch(_){ return null; } })()};
}

/* ---------------- Spreadsheet helpers ---------------- */
function ss_(){
  const id=P.getProperty("SPREADSHEET_ID");
  if(id) return SpreadsheetApp.openById(id);
  try{ const a=SpreadsheetApp.getActiveSpreadsheet(); if(a) return a; }catch(e){} // script created from the sheet (Extensions → Apps Script)
  return SpreadsheetApp.openById(DEFAULT_SPREADSHEET_ID);
}
function sheet_(name,headers){
  const ss=ss_(); let sh=ss.getSheetByName(name);
  if(!sh){ sh=ss.insertSheet(name); }
  if(headers && sh.getLastRow()===0){ sh.appendRow(headers); sh.setFrozenRows(1); sh.getRange(1,1,1,headers.length).setFontWeight("bold").setBackground("#dbe8ff"); }
  else if(headers){
    const need=headers.length, have=sh.getMaxColumns();
    if(have<need) sh.insertColumnsAfter(have,need-have);
    const current=sh.getRange(1,1,1,need).getValues()[0];
    headers.forEach((h,i)=>{if(!String(current[i]||"").trim())sh.getRange(1,i+1).setValue(h);});
  }
  return sh;
}
function readTable_(name){
  const cols=TABLES[name], sh=sheet_(name,cols.map(c=>c[1])), n=sh.getLastRow()-1;
  if(n<1) return [];
  return sh.getRange(2,1,n,cols.length).getValues().map(r=>{const o={};cols.forEach((c,i)=>o[c[0]]=r[i] instanceof Date?Utilities.formatDate(r[i],"Asia/Dhaka","yyyy-MM-dd"):String(r[i]==null?"":r[i]).trim());return o;})
    .filter(o=>name==="Jobs"||o.name);
}
function writeTable_(name,items){
  if(!Array.isArray(items)||items.length>200) throw Error("Invalid list.");
  const cols=TABLES[name], lock=LockService.getScriptLock(); lock.waitLock(20000);
  try{
    const clean=items.map(x=>{const o={};cols.forEach(c=>o[c[0]]=c[0]==="iconData"?iconOk_(x[c[0]]):/url$/i.test(c[0])?((name==="Jobs"||c[0]==="website")?linkUrl_(x[c[0]]):softUrl_(x[c[0]])):txt_(x[c[0]],c[0]==="responsibilities"?1500:c[0]==="description"?700:300));return o;})
      .filter(o=>name==="Jobs"||o.name);
    const sh=sheet_(name,cols.map(c=>c[1]));
    if(sh.getLastRow()>1) sh.getRange(2,1,sh.getLastRow()-1,cols.length).clearContent();
    if(clean.length){ sh.getRange(2,1,clean.length,cols.length).setNumberFormat("@"); } if(clean.length) sh.getRange(2,1,clean.length,cols.length).setValues(clean.map(o=>cols.map(c=>o[c[0]])));
    audit_("SAVE_"+name.toUpperCase()); stamp_();
    return clean;
  }finally{ lock.releaseLock(); }
}
function readJobs_(){
  const rows=readTable_("Jobs");
  return [0,1,2].map(i=>{const j=rows[i]||{};return {title:j.title||"",department:j.department||"",type:j.type||"",location:j.location||"",deadline:j.deadline||"",responsibilities:j.responsibilities||"",linkMode:j.linkMode|| (j.applyUrl?"external":"internal"),applyUrl:j.applyUrl||"",applyEmail:j.applyEmail||"",emailSubject:j.emailSubject||"",active:/^(true|yes|1)$/i.test(String(j.active||""))};});
}
function saveJobs_(jobs){
  if(!Array.isArray(jobs)) throw Error("Jobs list required.");
  writeTable_("Jobs",[0,1,2].map(i=>{const j=jobs[i]||{};return Object.assign({},j,{slot:String(i+1),active:j.active===true?"TRUE":"FALSE"});}));
  return readJobs_();
}
function fixPhone_(v){let s=String(v==null?"":v).trim();if(/^#(ERROR|N\/A|VALUE|REF|NAME|NUM|DIV)/i.test(s))return "09678800809";const d=s.replace(/\D/g,"");if(/^880\d{10}$/.test(d)&&!/^\+/.test(s))return "0"+d.slice(3);if(/^[19]\d{9}$/.test(d)&&d===s.replace(/[\s-]/g,""))return "0"+d;return s;} // Sheets turns 0xxxxxxxxxx into a number and drops the 0
function settings_(){
  const sh=sheet_("Settings",["Key","Value","Notes"]), n=sh.getLastRow()-1, map={};
  if(n>0) sh.getRange(2,1,n,2).getValues().forEach(r=>{if(r[0])map[String(r[0]).trim()]=/PHONE$/.test(String(r[0]).trim())?fixPhone_(r[1]):String(r[1]==null?"":r[1]).trim();});
  SETTING_KEYS.forEach(k=>{if(!(k[0] in map))map[k[0]]=k[1];});
  return map;
}
function setSettings_(obj){
  const lock=LockService.getScriptLock(); lock.waitLock(20000);
  try{
    const sh=sheet_("Settings",["Key","Value","Notes"]), n=sh.getLastRow()-1;
    const keys=n>0?sh.getRange(2,1,n,1).getValues().map(r=>String(r[0]).trim()):[];
    Object.keys(obj).forEach(k=>{
      const i=keys.indexOf(k), note=(SETTING_KEYS.find(x=>x[0]===k)||[])[2]||"";
      if(i>=0){ const c=sh.getRange(i+2,2); c.setNumberFormat("@"); c.setValue(String(obj[k]==null?"":obj[k])); } else { sh.appendRow([k,"",note]); const c=sh.getRange(sh.getLastRow(),2); c.setNumberFormat("@"); c.setValue(String(obj[k]==null?"":obj[k])); keys.push(k); }
    });
  }finally{ lock.releaseLock(); }
}
function publicProfile_(){ const s=settings_(); return {companyName:s.COMPANY_NAME,brandTagline:s.BRAND_TAGLINE||"AI-READY SMART SOLUTIONS",companyLocation:s.COMPANY_LOCATION,companyPhone:s.COMPANY_PHONE,companyEmail:s.COMPANY_EMAIL,companyWebsite:s.COMPANY_WEBSITE,companyFacebook:s.COMPANY_FACEBOOK,companyMap:s.COMPANY_MAP||"",companyLinkedin:s.COMPANY_LINKEDIN||"",copyrightText:s.COPYRIGHT_TEXT||"",fontScale:s.FONT_SCALE||"100",fontStyles:s.FONT_STYLES||"",licenseNo:s.LICENSE_NO,licenseAuthority:s.LICENSE_AUTHORITY,licenseAddress:s.LICENSE_ADDRESS,ceoName:s.CEO_NAME,ceoDesignation:s.CEO_DESIGNATION||"",ceoTitle:s.CEO_TITLE,ceoBio:s.CEO_BIO,ceoMessage:s.CEO_MESSAGE,companyFuture:s.COMPANY_FUTURE,ceoPublished:/^(true|yes|1)$/i.test(String(s.CEO_PUBLISHED||"FALSE"))};}
function profile_(){ const s=settings_(); return {name:s.PROFILE_NAME,username:A.getProperty("ADMIN_USERNAME")||"frz",email:s.PROFILE_EMAIL,optionalEmail:s.PROFILE_OPTIONAL_EMAIL,phone:s.PROFILE_PHONE,photoUrl:s.PROFILE_PHOTO_URL};}
function adminData_(){
  const ss=ss_();
  return {ok:true,serverTime:new Date().toISOString(),profile:profile_(),settings:publicProfile_(),jobs:readJobs_(),employees:readTable_("Employees"),clients:readTable_("Clients"),services:readTable_("Services"),
    sheetUrl:ss.getUrl(),sheetName:ss.getName(),apiVersion:API_VERSION,maintenance:maint_(),publicContent:publicContent_(),sitePages:sitePages_()};
}
function saveProfile_(p){
  const u=txt_(p.username,50).toLowerCase();
  if(u){ if(!/^[a-z0-9._-]{3,50}$/.test(u)) throw Error("Username: 3–50 letters, numbers, dot, dash or underscore."); A.setProperty("ADMIN_USERNAME",u); }
  const email=String(p.email||"").trim().toLowerCase();
  if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error("Enter a valid email address.");
  const optionalEmail=String(p.optionalEmail||"").trim().toLowerCase();if(optionalEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(optionalEmail))throw Error("Enter a valid optional recovery email.");setSettings_({PROFILE_NAME:txt_(p.name,100),PROFILE_EMAIL:email,PROFILE_OPTIONAL_EMAIL:optionalEmail,PROFILE_PHONE:txt_(p.phone,40),PROFILE_PHOTO_URL:softUrl_(p.photoUrl)});
  if(email) A.setProperty("ADMIN_EMAIL",email);
  audit_("SAVE_PROFILE"); stamp_(); return {ok:true,profile:profile_()};
}
function saveSettings_(s){
  setSettings_({COMPANY_NAME:txt_(s.companyName||"FRZ IT Solutions",100),...(s.brandTagline!==undefined?{BRAND_TAGLINE:txt_(s.brandTagline,100)}:{}),COMPANY_LOCATION:txt_(s.companyLocation,300),COMPANY_PHONE:txt_(s.companyPhone,40),COMPANY_EMAIL:txt_(s.companyEmail,150),...(s.companyWebsite!==undefined?{COMPANY_WEBSITE:linkUrl_(s.companyWebsite)}:{}),...(s.companyFacebook!==undefined?{COMPANY_FACEBOOK:linkUrl_(s.companyFacebook)}:{}),...(s.companyMap!==undefined?{COMPANY_MAP:linkUrl_(s.companyMap)}:{}),...(s.companyLinkedin!==undefined?{COMPANY_LINKEDIN:linkUrl_(s.companyLinkedin)}:{}),...(s.fontStyles!==undefined?{FONT_STYLES:txt_(s.fontStyles,4000)}:{}),...(s.fontScale!==undefined?{FONT_SCALE:String(Math.min(130,Math.max(85,Number(s.fontScale)||100)))}:{}),...(s.copyrightText!==undefined?{COPYRIGHT_TEXT:txt_(s.copyrightText,200)}:{}),LICENSE_NO:txt_(s.licenseNo,80),LICENSE_AUTHORITY:txt_(s.licenseAuthority,200),LICENSE_ADDRESS:txt_(s.licenseAddress,300),CEO_NAME:txt_(s.ceoName,140),CEO_DESIGNATION:txt_(s.ceoDesignation,140),CEO_TITLE:txt_(s.ceoTitle,180),CEO_BIO:txt_(s.ceoBio,1800),CEO_MESSAGE:txt_(s.ceoMessage,2400),COMPANY_FUTURE:txt_(s.companyFuture,1800),CEO_PUBLISHED:s.ceoPublished===true?"TRUE":"FALSE"});
  audit_("SAVE_SETTINGS"); stamp_(); return {ok:true,settings:publicProfile_()};
}
/* ---------------- v28: Employee ID cards (admin only, never in the public directory) ---------------- */
function idConfig_(){ const s=settings_(); let c={}; try{ c=JSON.parse(s.ID_CONFIG_JSON||"{}")||{}; }catch(e){} c.signature=s.ID_SIGNATURE||""; return c; }
function getIdCards_(){ return {ok:true,cards:readTable_("Employee_Cards"),config:idConfig_()}; }
function saveIdCards_(cards,config){
  if(Array.isArray(cards)) writeTable_("Employee_Cards",cards);
  if(config&&typeof config==="object"){
    const c={}; ["addressLine1","addressLine2","addressLine3","website","email","facebook","phone","signerName","signerTitle","propertyName"].forEach(k=>{c[k]=txt_(config[k],160);});
    const sig=String(config.signature||"").trim(); const o={ID_CONFIG_JSON:JSON.stringify(c)};
    if(config.signature!==undefined){ if(sig&&!(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/.test(sig)&&sig.length<=45000)) throw Error("Signature image is too large or not a PNG/JPEG/WebP image."); o.ID_SIGNATURE=sig; }
    setSettings_(o);
  }
  audit_("SAVE_ID_CARDS"); stamp_(); return getIdCards_();
}
/* ---------------- v44: Company letterhead letters, shared by every device (sheet "Letters") ---------------- */
const LETTER_HEAD=["ID","Title","Data (JSON)","Updated"];
function letterRows_(sh){ const n=sh.getLastRow()-1; return n>0?sh.getRange(2,1,n,4).getValues():[]; }
function getLetters_(){
  const letters=[];
  letterRows_(sheet_("Letters",LETTER_HEAD)).forEach(r=>{ try{ letters.push({id:String(r[0]).replace(/^'/,""),title:String(r[1]).replace(/^'/,""),data:JSON.parse(r[2]),updated:r[3] instanceof Date?r[3].toISOString():String(r[3])}); }catch(e){} });
  letters.sort((a,b)=>a.updated<b.updated?1:-1);
  return {ok:true,letters:letters};
}
function saveLetter_(l){
  if(!l||!/^\d{1,20}$/.test(String(l.id))||!l.data||typeof l.data!=="object") throw Error("Invalid letter.");
  const json=JSON.stringify(l.data); if(json.length>45000) throw Error("This letter is too long to sync (one Google Sheet cell).");
  const lock=LockService.getScriptLock(); lock.waitLock(20000);
  try{
    const sh=sheet_("Letters",LETTER_HEAD), i=letterRows_(sh).findIndex(r=>String(r[0]).replace(/^'/,"")===String(l.id));
    const row=i>=0?i+2:sh.getLastRow()+1;
    // the leading apostrophe keeps the value as plain text (never a formula or a number)
    sh.getRange(row,1,1,4).setValues([["'"+l.id,"'"+String(l.title||"Letter").slice(0,200),json,"'"+new Date().toISOString()]]);
  } finally{ lock.releaseLock(); }
  audit_("SAVE_LETTER"); stamp_(); return getLetters_();
}
function deleteLetter_(id){
  const lock=LockService.getScriptLock(); lock.waitLock(20000);
  try{
    const sh=sheet_("Letters",LETTER_HEAD), i=letterRows_(sh).findIndex(r=>String(r[0]).replace(/^'/,"")===String(id));
    if(i>=0) sh.deleteRow(i+2);
  } finally{ lock.releaseLock(); }
  audit_("DELETE_LETTER"); stamp_(); return getLetters_();
}

/* ---------------- v28: Pages — menu, section text and page backgrounds ---------------- */
function sitePages_(){ const raw=settings_().SITE_PAGES_JSON; if(!raw) return {}; try{ const o=JSON.parse(raw); return (o&&typeof o==="object")?o:{}; }catch(e){ return {}; } }
function cssColor_(v){ const s=String(v||"").trim(); return /^#[0-9a-f]{3,8}$/i.test(s)||/^rgba?\([\d\s.,%]+\)$/i.test(s)?s:""; }
function saveSitePages_(sp){
  const clean={v:1,menu:[],sections:{},pages:{}};
  (Array.isArray(sp.menu)?sp.menu:[]).slice(0,20).forEach(m=>{ const label=txt_(m.label,40), id=txt_(m.id,40).replace(/[^a-z0-9_-]/gi,""), href=m.custom===true?linkUrl_(m.href)||txt_(m.href,300).replace(/[^a-z0-9#_\-./?=&:]/gi,""):("#"+id); if(!label||!id) return; clean.menu.push({id:id,label:label,href:href,show:m.show!==false,custom:m.custom===true}); });
  const bg=b=>{b=b||{};return {color:cssColor_(b.color),image:imgUrl_(b.image),overlay:Math.max(0,Math.min(90,Number(b.overlay)||0))};};
  const secs=sp.sections||{}; Object.keys(secs).slice(0,30).forEach(k=>{ const id=k.replace(/[^a-z0-9_-]/gi,""); if(!id) return; const x=secs[k]||{}; clean.sections[id]={label:txt_(x.label,80),title:txt_(x.title,200),text:txt_(x.text,1500),tagline:txt_(x.tagline,200),hidden:x.hidden===true,bg:bg(x.bg)}; });
  const pgs=sp.pages||{}; Object.keys(pgs).slice(0,10).forEach(k=>{ const id=k.replace(/[^a-z0-9_-]/gi,""); if(id) clean.pages[id]={bg:bg((pgs[k]||{}).bg)}; });
  clean.updatedAt=new Date().toISOString();
  const json=JSON.stringify(clean); if(json.length>45000) throw Error("Pages content is too large for one Google Sheet cell.");
  setSettings_({SITE_PAGES_JSON:json}); audit_("SAVE_SITE_PAGES"); stamp_();
  return {ok:true,sitePages:sitePages_(),savedUpdatedAt:clean.updatedAt};
}
/* ---------------- Public FAQ + Privacy content (central sheet) ---------------- */
function publicContent_(){
  const sh=sheet_("Public_Content",["Key","Value","Updated At"]), n=sh.getLastRow()-1, out={faqItems:[],faqConfigured:false,privacyText:"",updatedAt:""};
  if(n<1) return out;
  const rows=sh.getRange(2,1,n,3).getValues();
  rows.forEach(r=>{const k=String(r[0]||"");if(k==="FAQ_JSON"){out.faqConfigured=true;try{const a=JSON.parse(String(r[1]||"[]"));out.faqItems=Array.isArray(a)?a:[];}catch(e){out.faqItems=[];}}
    if(k==="PRIVACY_TEXT")out.privacyText=String(r[1]||"");
    if(k==="UPDATED_AT")out.updatedAt=String(r[1]||"");});
  return out;
}
function savePublicContent_(c){
  const faq=Array.isArray(c.faqItems)?c.faqItems:[];
  if(faq.length>50)throw Error("FAQ is limited to 50 questions.");
  const clean=faq.map(x=>({question:txt_(x.question,180),answer:txt_(x.answer,1800)})).filter(x=>x.question&&x.answer);
  if(JSON.stringify(clean).length>45000)throw Error("FAQ content is too large for one Google Sheet cell. Reduce the number or length of answers.");
  const privacy=String(c.privacyText||"");if(privacy.length>24000)throw Error("Privacy content is limited to 24,000 characters.");
  const sh=sheet_("Public_Content",["Key","Value","Updated At"]), lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const now=new Date().toISOString(), vals={FAQ_JSON:JSON.stringify(clean),PRIVACY_TEXT:privacy,UPDATED_AT:now};
    const n=sh.getLastRow()-1, keys=n>0?sh.getRange(2,1,n,1).getValues().map(r=>String(r[0])):[];
    Object.keys(vals).forEach(k=>{const i=keys.indexOf(k),row=[k,vals[k],now];if(i>=0)sh.getRange(i+2,1,1,3).setValues([row]);else sh.appendRow(row);});
    sh.getRange("B:B").setNumberFormat("@");SpreadsheetApp.flush();audit_("SAVE_PUBLIC_CONTENT");stamp_();
    return {ok:true,faqCount:clean.length,privacyCharacters:privacy.length,updatedAt:now,publicContent:publicContent_()};
  }finally{lock.releaseLock();}
}
function testPublicContent_(){
  const sh=sheet_("Public_Content",["Key","Value","Updated At"]), key="TEST_"+Utilities.getUuid().slice(0,8), value="FRZ content table test "+new Date().toISOString();
  sh.appendRow([key,value,new Date()]);SpreadsheetApp.flush();
  const last=sh.getLastRow(), read=String(sh.getRange(last,2).getValue());
  sh.deleteRow(last);
  const content=publicContent_();
  return {ok:read===value&&!!sh.getSheetId(),table:"Public_Content",written:value,readBack:read,faqCount:content.faqItems.length,privacyCharacters:content.privacyText.length,sheetUrl:ss_().getUrl()};
}

function testSheet_(){
  const sh=sheet_("Sync_Test",["Timestamp","Test value"]), v="FRZ test "+Utilities.getUuid().slice(0,8);
  sh.appendRow([new Date(),v]); SpreadsheetApp.flush();
  const back=sh.getRange(sh.getLastRow(),2).getValue();
  if(sh.getLastRow()>51) sh.deleteRows(2,sh.getLastRow()-51);
  return {ok:String(back)===v,written:v,readBack:String(back),sheetUrl:ss_().getUrl(),tabs:ss_().getSheets().map(x=>x.getName())};
}

/* ---------------- Visitor & IP tracking ---------------- */
const TRACK_HEADERS=["Timestamp (BDT)","AnonymousVisitorID","Page","Public IP","IP Type","City","Region","Country","ISP / Provider","Device","Browser / OS","Screen","Language","Referrer","Device Model","OS Version","Browser Version","Time Zone","Network"];
const TRACK_KEYS=["timestamp","visitorId","page","ip","ipType","city","region","country","isp","device","browser","screen","language","referrer","deviceModel","osVersion","browserVersion","timezone","network"];
function trackSheet_(){
  const sh=sheet_("Visitor_Tracking",TRACK_HEADERS), n=TRACK_HEADERS.length;
  // v37: older sheets have only 14 columns — add the new ones (device model, OS/browser version, time zone, network) once.
  if(sh.getMaxColumns()<n) sh.insertColumnsAfter(sh.getMaxColumns(),n-sh.getMaxColumns());
  const have=sh.getRange(1,1,1,n).getValues()[0];
  if(String(have[n-1]||"")!==TRACK_HEADERS[n-1]){ sh.getRange(1,1,1,n).setValues([TRACK_HEADERS]).setFontWeight("bold").setBackground("#dbe8ff"); }
  return sh;
}
function recordVisit_(p){
  const id=String(p.visitorId||"").slice(0,100); if(!id) throw Error("Missing anonymous visitor ID.");
  const sh=trackSheet_(), t=p.track||{};
  const c=v=>txt_(v,200);
  sh.appendRow([new Date(),id,c(p.page||"/"),c(t.ip),c(t.ipType),c(t.city),c(t.region),c(t.country),c(t.isp),c(t.device),c(t.browser),c(t.screen),c(t.language),c(t.referrer),c(t.deviceModel),c(t.osVersion),c(t.browserVersion),c(t.timezone),c(t.network)]);
  cleanupVisitorLogs();
  const n=sh.getLastRow()-1, uniq={};
  if(n>0) sh.getRange(2,2,n,1).getValues().forEach(r=>{if(r[0])uniq[r[0]]=1;});
  return {ok:true,uniqueVisitors:Object.keys(uniq).length};
}
function visitorLogs_(){
  const sh=trackSheet_(); cleanupVisitorLogs();
  const n=sh.getLastRow()-1; if(n<1) return [];
  const keys=TRACK_KEYS;
  return sh.getRange(2,1,n,keys.length).getValues().reverse().slice(0,500).map(r=>{const o={};keys.forEach((k,i)=>o[k]=r[i] instanceof Date?r[i].toISOString():String(r[i]==null?"":r[i]));return o;});
}
function testTracking_(){
  const id="TEST-"+Utilities.getUuid().slice(0,8);
  recordVisit_({visitorId:id,page:"/test-tracking",track:{ip:"0.0.0.0",ipType:"test",city:"Test",country:"Test",isp:"FRZ tracking test",device:"Test",browser:"Test"}});
  const sh=trackSheet_(), back=String(sh.getRange(sh.getLastRow(),2).getValue());
  return {ok:back===id,written:id,readBack:back,rows:Math.max(0,sh.getLastRow()-1),sheetUrl:ss_().getUrl()};
}
function cleanupVisitorLogs(){
  const sh=ss_().getSheetByName("Visitor_Tracking"); if(!sh||sh.getLastRow()<2) return;
  const a=sh.getRange(2,1,sh.getLastRow()-1,1).getValues(), cut=Date.now()-72*3600000; let k=0;
  while(k<a.length){ const d=a[k][0] instanceof Date?a[k][0]:new Date(a[k][0]); if(!isNaN(d)&&d.getTime()<cut) k++; else break; }
  if(k>0) sh.deleteRows(2,k);
}

/* ---------------- Live sync config (read by every browser about once a minute) ---------------- */
function syncConfig_(){
  const ss=ss_(), s=settings_(), tr=ss.getSheetByName("Visitor_Tracking"), st=ss.getSheetByName("Settings");
  return {ok:true,apiVersion:API_VERSION,serverTime:new Date().toISOString(),centralUrl:s.CENTRAL_URL||"",sheetName:ss.getName(),sheetUrl:ss.getUrl(),
    settingsCount:st?Math.max(0,st.getLastRow()-1):0,trackingRows:tr?Math.max(0,tr.getLastRow()-1):0,lastChange:s.LAST_CHANGE||"",mainUrl:s.MAIN_URL||"",backupUrl:s.BACKUP_URL||"",
    maintenance:{on:/^(true|yes|1)$/i.test(s.MAINT_ON||""),text:s.MAINT_TEXT||"",updated:s.MAINT_UPDATED||""}};
}
function setCentralUrl_(url){
  url=String(url||"").trim();
  if(url&&!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)) throw Error("Web App URL must look like https://script.google.com/macros/s/…/exec");
  setSettings_({CENTRAL_URL:url}); audit_("SET_CENTRAL_URL"); return syncConfig_();
}
function setSheet_(link){
  const m=String(link||"").match(/[-\w]{25,}/); if(!m) throw Error("Paste a Google Sheet link or ID.");
  let ss; try{ ss=SpreadsheetApp.openById(m[0]); }catch(e){ throw Error("Cannot open that sheet. Share it (Editor) with the Google account that deployed this script."); }
  P.setProperty("SPREADSHEET_ID",m[0]);
  ["Employees","Clients","Services","Jobs"].forEach(n=>sheet_(n,TABLES[n].map(c=>c[1]))); setSettings_(settings_()); trackSheet_();
  audit_("LINK_SHEET"); return syncConfig_();
}

/* ---------------- Apps Script code drafts (stored in the sheet) ---------------- */
function getCode_(){
  const sh=sheet_("Code_Drafts",["Saved at","Note","Code"]), n=sh.getLastRow();
  if(n<2) return {ok:true,code:"",savedAt:""};
  const r=sh.getRange(n,1,1,4).getValues()[0];
  return {ok:true,code:String(r[2]||"")+String(r[3]||""),note:String(r[1]||""),savedAt:r[0] instanceof Date?r[0].toISOString():String(r[0])};
}
function saveCode_(code,note){
  code=String(code||""); if(!code.trim()) throw Error("Code is empty.");
  if(code.length>90000) throw Error("Code is too long to save (max 90,000 characters).");
  const sh=sheet_("Code_Drafts",["Saved at","Note","Code","Code (part 2)"]);
  sh.appendRow([new Date(),txt_(note,200),code.slice(0,45000),code.slice(45000)]); // one cell holds at most 50,000 characters
  if(sh.getLastRow()>21) sh.deleteRows(2,sh.getLastRow()-21); // keep the last 20 drafts
  audit_("SAVE_CODE_DRAFT"); return {ok:true,savedAt:new Date().toISOString(),length:code.length};
}
function installHourlyCleanup(){ScriptApp.getProjectTriggers().forEach(t=>{if(t.getHandlerFunction()==="cleanupVisitorLogs")ScriptApp.deleteTrigger(t);});ScriptApp.newTrigger("cleanupVisitorLogs").timeBased().everyHours(1).create();return "Hourly cleanup installed.";}

/* ---------------- Auth ---------------- */
function setPass_(pw){const salt=Utilities.getUuid()+Utilities.getUuid();A.setProperty("ADMIN_SALT",salt);A.setProperty("ADMIN_HASH",hash_(pw,salt));}
function hash_(pw,s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s+"|"+pw,Utilities.Charset.UTF_8).map(b=>("0"+((b+256)%256).toString(16)).slice(-2)).join("");}
function eq_(a,b){a=String(a||"");b=String(b||"");if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}
function login_(username,pw){
  const s=A.getProperty("ADMIN_SALT"),h=A.getProperty("ADMIN_HASH"); if(!s||!h) throw Error("Admin not set up yet. In Apps Script run quickSetup() once (type your password in it first).");
  const u=A.getProperty("ADMIN_USERNAME")||"frz", id=String(username||"").trim().toLowerCase();
  let pe=""; try{ pe=String(settings_().PROFILE_EMAIL||""); }catch(_){}
  const ids=[u,A.getProperty("ADMIN_EMAIL")||"frzitsolutions@gmail.com",pe].filter(Boolean).map(x=>String(x).toLowerCase());
  let who=!id; ids.forEach(x=>{ if(eq_(id,x)) who=true; });
  if(!who||!eq_(h,hash_(String(pw||""),s))) throw Error("Incorrect username/email or password.");
  shareAuth_(); const t=mkToken_();
  audit_("LOGIN"); return {ok:true,token:t,expiresIn:TTL};
}
function auth_(t){ const p=String(t||"").split(".");
  if(p.length!==3||!eq_(sign_(p[0]+"."+p[1]),p[2])||Number(p[0])<Date.now()||p[1]!==(A.getProperty("AUTH_VERSION")||"1")) throw Error("Session expired. Sign in again."); }
function changePassword_(old,n){if(!eq_(A.getProperty("ADMIN_HASH"),hash_(String(old||""),A.getProperty("ADMIN_SALT"))))throw Error("Current password is incorrect.");if(!n||n.length<12)throw Error("Use at least 12 characters.");setPass_(n);A.setProperty("AUTH_VERSION",String(Number(A.getProperty("AUTH_VERSION")||1)+1));audit_("PASSWORD_CHANGE");return {ok:true};}
function recoveryEmails_(){const s=settings_(),a=[s.PROFILE_EMAIL||A.getProperty("ADMIN_EMAIL")||"frzitsolutions@gmail.com",s.PROFILE_OPTIONAL_EMAIL||""].map(x=>String(x||"").trim().toLowerCase()).filter((x,i,a)=>x&&a.indexOf(x)===i);return a;}
function requestPasswordReset_(username,email){username=String(username||"").trim()||(A.getProperty("ADMIN_USERNAME")||"frz");const init=!!(A.getProperty("ADMIN_HASH")&&A.getProperty("ADMIN_SALT")),u=A.getProperty("ADMIN_USERNAME")||"frz",emails=recoveryEmails_(),supplied=String(email||"").trim().toLowerCase();if((init&&!eq_(username.toLowerCase(),u.toLowerCase()))||(supplied&&!emails.includes(supplied)))throw Error("Username or registered recovery email does not match.");const otp=otpNow_();A.setProperty("RESET_OTP_HASH",hash_(otp,A.getProperty("ADMIN_SALT")||"FRZ-RESET"));A.setProperty("RESET_OTP_EXPIRES",String(Date.now()+600000));if(!supplied)throw Error("Type your full registered recovery email (main or optional).");const to=[supplied];to.forEach(e=>MailApp.sendEmail(e,"FRZ IT Solutions — Admin password reset code","Your reset code is: "+otp+"\n\nIt expires in 10 minutes."));return {ok:true,message:"A 6-digit reset code was sent to the email you entered. It expires in 10 minutes."};}

function resetPasswordWithOtp_(username,email,otp,np){username=String(username||"").trim()||(A.getProperty("ADMIN_USERNAME")||"frz");const init=!!(A.getProperty("ADMIN_HASH")&&A.getProperty("ADMIN_SALT")),u=A.getProperty("ADMIN_USERNAME")||"frz",emails=recoveryEmails_(),supplied=String(email||"").trim().toLowerCase();if((init&&!eq_(username.toLowerCase(),u.toLowerCase()))||(supplied&&!emails.includes(supplied)))throw Error("Username or registered recovery email does not match.");if(Date.now()>Number(A.getProperty("RESET_OTP_EXPIRES")||0)||!eq_(A.getProperty("RESET_OTP_HASH")||"",hash_(String(otp||""),A.getProperty("ADMIN_SALT")||"FRZ-RESET")))throw Error("Reset code is invalid or expired.");if(!np||np.length<12)throw Error("New password must be 12+ characters.");setPass_(np);if(!A.getProperty("ADMIN_USERNAME"))A.setProperty("ADMIN_USERNAME","frz");A.deleteProperty("RESET_OTP_HASH");A.deleteProperty("RESET_OTP_EXPIRES");if(!init){try{setupFrz();}catch(x){}}A.setProperty("AUTH_VERSION",String(Number(A.getProperty("AUTH_VERSION")||1)+1));return {ok:true,message:"Password reset. Please sign in."};}
function recordCopyAttempt_(p){const c=CacheService.getScriptCache(),key="copy-alert-window";if(c.get(key))return {ok:true,notified:false,message:"Copy alert rate-limited."};c.put(key,"1",1800);const emails=recoveryEmails_(),page=txt_(p.page,180),excerpt=txt_(p.excerpt,180),body="A browser copy event was detected on the FRZ IT Solutions website.\nPage: "+page+"\nTime: "+new Date().toISOString()+"\nSelected text: "+excerpt+"\n\nThis is not proof of infringement; screenshots and other copy methods may not be detected.";emails.forEach(e=>MailApp.sendEmail(e,"FRZ Website — Copy event notification",body));return {ok:true,notified:true};}

/* ---------------- Maintenance notice + synced URLs (v23) ---------------- */
function maint_(){ const s=settings_(); return {on:/^(true|yes|1)$/i.test(s.MAINT_ON||""),text:s.MAINT_TEXT||"",updated:s.MAINT_UPDATED||""}; }
function publicMaint_(){ const c=CacheService.getScriptCache(), h=c.get("maint"); if(h) return JSON.parse(h);
  const r={ok:true,maintenance:maint_()}; c.put("maint",JSON.stringify(r),20); return r; }
function saveMaint_(m){ const on=m.on===true;
  setSettings_({MAINT_ON:on?"TRUE":"FALSE",MAINT_TEXT:txt_(m.text,400),MAINT_UPDATED:new Date().toISOString()});
  CacheService.getScriptCache().remove("maint"); audit_("MAINTENANCE_"+(on?"ON":"OFF")); stamp_(); return {ok:true,maintenance:maint_()}; }
function setUrls_(main,backup){
  const re=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/; main=String(main||"").trim(); backup=String(backup||"").trim();
  if(main&&!re.test(main)) throw Error("Main URL must look like https://script.google.com/macros/s/…/exec");
  if(backup&&!re.test(backup)) throw Error("Backup URL must look like https://script.google.com/macros/s/…/exec");
  setSettings_({MAIN_URL:main,BACKUP_URL:backup}); audit_("SET_URLS"); stamp_(); return syncConfig_(); }

/* ---------------- Misc ---------------- */
function uploadImage_(p){
  const mime=String(p.mimeType||""); if(!/^image\/(png|jpeg|webp|gif)$/i.test(mime)) throw Error("Only PNG, JPG, WEBP or GIF.");
  const raw=Utilities.base64Decode(String(p.base64||"")); if(raw.length>1500000) throw Error("Image must be 1.5 MB or smaller.");
  const file=DriveApp.createFile(Utilities.newBlob(raw,mime,String(p.fileName||"image").replace(/[^\w.\-]/g,"_").slice(0,100)));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);
  return {ok:true,url:"https://lh3.googleusercontent.com/d/"+file.getId(),fileId:file.getId()};
}
function txt_(v,n){return String(v==null?"":v).replace(/\r\n?/g,"\n").replace(/[<>]/g,"").trim().slice(0,n);}
function iconOk_(v){const s=String(v||"").trim();if(/^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+\/=]+$/.test(s)&&s.length<=30000)return s;return softUrl_(s);}
function imgUrl_(v){const s=String(v||"").trim();return /^(\.\/)?[\w\-][\w\-\/.]*\.(png|jpe?g|webp|gif|svg)(\?[\w=.\-]*)?$/i.test(s)&&!/^[\w-]+(\.[\w-]+)+\//.test(s)?s:linkUrl_(s);}
function softUrl_(v){const s=String(v||"").trim();return /^https:\/\/[^\s<>"]+$/i.test(s)?s.slice(0,1000):"";}
// v28: public links accept http:// or https://; a bare "example.com/page" becomes https://example.com/page
function linkUrl_(v){let s=String(v||"").trim().replace(/[<>"\s]/g,"");if(!s)return "";if(/^(javascript|data|vbscript):/i.test(s))return "";if(!/^https?:\/\//i.test(s)){if(/^[a-z0-9][a-z0-9.\-]*\.[a-z]{2,}([\/?#:].*)?$/i.test(s))s="https://"+s;else return "";}return s.slice(0,1000);}
function stamp_(){ // no lock here: may run inside writeTable_ which already holds the lock
  clearPublicCache_();
  try{const sh=sheet_("Settings",["Key","Value","Notes"]),n=sh.getLastRow()-1,v=new Date().toISOString();
    const keys=n>0?sh.getRange(2,1,n,1).getValues().map(r=>String(r[0]).trim()):[],i=keys.indexOf("LAST_CHANGE");
    if(i>=0) sh.getRange(i+2,2).setValue(v); else sh.appendRow(["LAST_CHANGE",v,"Updated automatically on every save"]);}catch(e){}
}
function audit_(a){try{sheet_("Audit",["Timestamp","Action"]).appendRow([new Date(),a]);}catch(e){}}

/* ---------------- One-time setup ---------------- */
function setupFrz(){
  const ss=ss_();
  // Create tabs and seed defaults (or migrate older Script-Property data) only when empty.
  const seed=(name,key,fallback)=>{ if(readTable_(name).length) return; let old=[]; try{old=JSON.parse(P.getProperty(key)||"[]");}catch(e){} writeTable_(name,old.length?old:fallback); };
  seed("Employees","EMPLOYEES",DEFAULT_EMPLOYEES); seed("Clients","CLIENTS",DEFAULT_CLIENTS); seed("Services","SERVICES",DEFAULT_SERVICES);
  if(!readTable_("Jobs").some(j=>j.title)){ let old=[]; try{old=JSON.parse(P.getProperty("JOBS")||"[]");}catch(e){} saveJobs_(old); }
  const s=settings_(); setSettings_(s); shareAuth_();
  trackSheet_(); sheet_("Code_Drafts",["Saved at","Note","Code"]); sheet_("Public_Content",["Key","Value","Updated At"]); sheet_("Audit",["Timestamp","Action"]);
  try{ installHourlyCleanup(); }catch(e){} // optional: needs trigger permission
  const first=ss.getSheetByName("Sheet1"); if(first&&first.getLastRow()===0&&ss.getSheets().length>1) ss.deleteSheet(first);
  if(!A.getProperty("ADMIN_USERNAME")) A.setProperty("ADMIN_USERNAME","frz");
  const pw=P.getProperty("INITIAL_ADMIN_PASSWORD");
  if(pw){ if(pw.length<12) throw Error("INITIAL_ADMIN_PASSWORD must be 12+ characters."); setPass_(pw); A.setProperty("AUTH_VERSION",String(Number(A.getProperty("AUTH_VERSION")||1)+1)); P.deleteProperty("INITIAL_ADMIN_PASSWORD"); }
  else if(!A.getProperty("ADMIN_HASH")) throw Error("Add INITIAL_ADMIN_PASSWORD (12+ characters) in Script Properties, then run setupFrz() again.");
  return "FRZ setup done. Sheet: "+ss.getUrl()+" — now Deploy → Manage deployments → Edit → New version.";
}

/* ---------------- Self test: run this in the editor after setupFrz() and Deploy ---------------- */
function frzSelfTest(){
  const r=[];
  try{ const ss=ss_(); r.push("OK  Sheet: "+ss.getName()+" ("+ss.getUrl()+")"); }catch(e){ r.push("ERR Sheet: "+e.message); }
  try{ const t=testSheet_(); r.push((t.ok?"OK ":"ERR")+" Sheet write+read · tabs: "+t.tabs.join(", ")); }catch(e){ r.push("ERR Sheet write+read: "+e.message); }
  try{ const t=testTracking_(); r.push((t.ok?"OK ":"ERR")+" Tracking write+read · rows(72h): "+t.rows); }catch(e){ r.push("ERR Tracking: "+e.message); }
  r.push((A.getProperty("ADMIN_HASH")?"OK ":"ERR")+" Admin password "+(A.getProperty("ADMIN_HASH")?"is set":"NOT set (add INITIAL_ADMIN_PASSWORD, run setupFrz)"));
  r.push("Version: "+API_VERSION);
  const txt=r.join("\n"); Logger.log(txt); return txt;
}

/* ---------------- ONE-CLICK ADMIN SETUP ----------------
 * 1) Type your new admin password (12+ characters) between the quotes below.
 * 2) Select quickSetup in the function list → Run → Allow.
 * 3) Then DELETE the password from this code line and Save.
 * Username is "frz". Run it again any time to reset the admin password. */
function quickSetup(){
  const NEW_ADMIN_PASSWORD = "";   // <-- type password here, e.g. "MyStrong#Pass2027"
  if(!NEW_ADMIN_PASSWORD || NEW_ADMIN_PASSWORD.length<12) throw Error("Type a password of 12+ characters inside the quotes on the NEW_ADMIN_PASSWORD line, Save, then Run quickSetup again.");
  setPass_(NEW_ADMIN_PASSWORD);
  A.setProperty("AUTH_VERSION",String(Number(A.getProperty("AUTH_VERSION")||1)+1));
  if(!A.getProperty("ADMIN_USERNAME")) A.setProperty("ADMIN_USERNAME","frz");
  let note; try{ note=setupFrz(); }catch(e){ note="Tabs setup said: "+e.message; }
  const txt="Admin password is set. Username: "+A.getProperty("ADMIN_USERNAME")+"\n"+note+"\nNow DELETE the password from the NEW_ADMIN_PASSWORD line, then Deploy → Manage deployments → Edit → New version.";
  Logger.log(txt); return txt;
}

/* ---------------- Test the "Forgot password" email ----------------
 * Run testRecoveryEmail once (Allow the "Send email" permission). A test mail is sent to the recovery email. */
function testRecoveryEmail(){
  const e=A.getProperty("ADMIN_EMAIL")||"frzitsolutions@gmail.com";
  MailApp.sendEmail(e,"FRZ IT Solutions — recovery email test","This is a test. Forgot-password codes will be sent to this address.");
  const txt="Test email sent to "+e+". Check the inbox (and Spam). Remaining quota today: "+MailApp.getRemainingDailyQuota();
  Logger.log(txt); return txt;
}

/* Google account this web app runs as (it is also the sender of recovery mails). Full address only for a signed-in admin. */
function mailFrom_(p){ let m=""; try{ m=Session.getEffectiveUser().getEmail()||Session.getActiveUser().getEmail()||""; }catch(_){}
  if(!m) return ""; try{ auth_(p&&p.token); return m; }catch(_){ return maskMail_(m); } }

/* Forgot-password TEST mail (sent from whichever app URL the website calls). It carries a sample code that
 * does NOT reset anything. Public, but limited to 1 mail per 10 s and always goes to the saved recovery email. */
function testRecoveryMail_(p){
  const target=String(p&&p.target||"main").toLowerCase();
  let full=false; try{ auth_(p&&p.token); full=true; }catch(_){}
  if(target==="optional"&&!full) throw Error("Sign in as administrator to test the optional recovery email.");
  const cache=CacheService.getScriptCache(), key="TRM_"+target;
  if(cache.get(key)) throw Error("Please wait 10 seconds before sending another test mail.");
  cache.put(key,"1",10);
  const emails=recoveryEmails_();
  const e=target==="optional"?(settings_().PROFILE_OPTIONAL_EMAIL||""):target==="all"?emails:(emails[0]||"frzitsolutions@gmail.com");
  if(!e) throw Error("Optional recovery email is not configured in Profile.");
  const via=String(p&&p.via||"").replace(/[^\w +\-]/g,"").slice(0,30)||"App URL";
  const code=String(Math.floor(100000+Math.random()*900000));
  let url=""; try{ url=ScriptApp.getService().getUrl(); }catch(_){}
  const recipients=Array.isArray(e)?e:[e];
  recipients.forEach(addr=>MailApp.sendEmail(addr,"FRZ IT Solutions — forgot-password TEST mail ("+via+")",
    "This is only a TEST of the Forgot-password mail.\n\nSent through: "+via+" URL\nApp URL: "+(url||"(unknown)")+"\nTest code: "+code+"  (not valid for a password reset)\nTime: "+new Date().toISOString()+"\n\nThis test does not change your password."));
  let quota=null; try{ quota=MailApp.getRemainingDailyQuota(); }catch(_){}
  return {ok:true,to:full?recipients.join(", "):recipients.map(maskMail_).join(", "),target:target,connection:"connected",delivery:"sent",via:via,appUrl:url,testCode:code,from:mailFrom_(p),quota:quota,sentAt:new Date().toISOString(),apiVersion:API_VERSION};
}

/* Same 6-digit code on every URL: derived from the shared session secret and the current 10-minute window,
 * so Central, Main and Backup all send the SAME code and any of them can verify it. */
function otpNow_(){ const h=sign_("FRZ-OTP."+Math.floor(Date.now()/600000)); return String(100000+(parseInt(h.slice(0,8),16)%900000)); }

function maskMail_(m){m=String(m||"");const i=m.indexOf("@");return i>2?m.slice(0,2)+"***"+m.slice(i):m;}

/* ---------------- v38: menu + click tracking (joined to visitor IP) ---------------- */
const EVT_HEADERS=["Timestamp (BDT)","AnonymousVisitorID","Type","Label","Page"];
function trackEvent_(p){
  const id=txt_(p.visitorId,100); if(!id) throw Error("Missing anonymous visitor ID.");
  const ev=(Array.isArray(p.events)?p.events:[]).slice(0,40).map(e=>[new Date(),id,e&&e.type==="menu"?"menu":"click",txt_(e&&e.label,120),txt_(e&&e.page||"/",120)]).filter(r=>r[3]);
  if(!ev.length) return {ok:true,saved:0};
  const sh=sheet_("Click_Tracking",EVT_HEADERS); sh.getRange(sh.getLastRow()+1,1,ev.length,5).setValues(ev);
  if(sh.getLastRow()>20001) sh.deleteRows(2,2000);
  return {ok:true,saved:ev.length};
}
function eventStats_(){
  const ipOf={},ips={},vs=trackSheet_(),n=vs.getLastRow()-1;
  if(n>0) vs.getRange(2,2,n,3).getValues().forEach(r=>{const ip=String(r[2]||"unknown");ipOf[r[0]]=ip;(ips[ip]=ips[ip]||{ip:ip,visits:0,clicks:0}).visits++;});
  const es=sheet_("Click_Tracking",EVT_HEADERS),m=es.getLastRow()-1,menus={},clicks={},recent=[];
  if(m>0) es.getRange(2,1,m,5).getValues().forEach(r=>{const ip=ipOf[r[1]]||"unknown",bag=r[2]==="menu"?menus:clicks;bag[r[3]]=(bag[r[3]]||0)+1;(ips[ip]=ips[ip]||{ip:ip,visits:0,clicks:0}).clicks++;recent.push({time:r[0] instanceof Date?r[0].toISOString():String(r[0]),ip:ip,type:r[2],label:r[3],page:r[4]});});
  const top=o=>Object.keys(o).map(k=>({label:k,count:o[k]})).sort((a,b)=>b.count-a.count).slice(0,30);
  return {ok:true,topIps:Object.values(ips).sort((a,b)=>(b.visits+b.clicks)-(a.visits+a.clicks)).slice(0,30),topMenus:top(menus),topClicks:top(clicks),recent:recent.reverse().slice(0,100)};
}
