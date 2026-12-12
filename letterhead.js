/* FRZ v53 — Company letterhead (Central Control → Company)
   • Paper: A3 / A4 / A5 / A6 / Letter / Legal  • text flows to extra pages – nothing is ever cut
   • Header + footer repeat on every page, laid out like the printed sample (logo left, contact right, black footer bar)
   • Signature block fields at the bottom: Name, Designation, Company name, Others */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];});};
var val=function(id){return ($(id)&&$(id).value||"").trim();};
var PAPERS={A3:[297,420],A4:[210,297],A5:[148,210],A6:[105,148],Letter:[215.9,279.4],Legal:[215.9,355.6]};
var THEMES={
 /* 1) logo colour: indigo #313390 -> blue #1D59A5 -> sky #1E76B1 (same colours as the FRZ logo) */
 color:{name:"Colour (logo colours)",tx:"#1d3f8a",ic:"linear-gradient(135deg,#313390,#1E76B1)",l1:"#313390",l2:"#1E76B1",bar:"linear-gradient(90deg,#313390 0%,#1D59A5 55%,#1E76B1 100%)",bt:"#ffffff",tl:"#1E76B1",top:"linear-gradient(90deg,#313390,#1D59A5 55%,#1E76B1)",logo:""},
 /* 2) pure black & white (prints well on any mono printer) */
 bw:{name:"Black & White",tx:"#1f1f1f",ic:"#222",l1:"#111",l2:"#8a8a8a",bar:"linear-gradient(180deg,#2e2e2e,#0a0a0a)",bt:"#ffffff",tl:"#777",top:"linear-gradient(90deg,#111,#555)",logo:"grayscale(1) contrast(1.35) brightness(.34)"},
 /* 3) black bar + logo-colour accents */
 mix:{name:"Black + logo colour",tx:"#14224d",ic:"linear-gradient(135deg,#313390,#1E76B1)",l1:"#111",l2:"#1E76B1",bar:"linear-gradient(180deg,#262626,#050505)",bt:"#7fd0ff",tl:"#1E76B1",top:"linear-gradient(90deg,#050505,#313390 50%,#1E76B1)",logo:""}};
var OLD={green:"mix",black:"bw",blue:"color"};
var KEY="frz_lh_v50";
function load(){try{return JSON.parse(localStorage.getItem(KEY)||"{}")||{};}catch(e){return {};}}
function save(o){try{localStorage.setItem(KEY,JSON.stringify(o));}catch(e){}}
function mainMail(){try{return typeof _d==="function"?_d("t92YuwWah12ZANnbvlGd1x2bzRXa6JnZ"):"";}catch(e){return "";}}

/* ---------- Company tab form ---------- */
function mount(){
  var pane=$("company");if(!pane||$("lh-box"))return;
  var old=$("v38-pad");if(old)old.remove();
  var st=load(),t=new Date();
  var dd=("0"+t.getDate()).slice(-2)+"."+("0"+(t.getMonth()+1)).slice(-2)+"."+t.getFullYear();
  var opt=function(k,sel){return '<option value="'+k+'"'+(k===sel?" selected":"")+'>'+k+(PAPERS[k]?' ('+PAPERS[k][0]+' × '+PAPERS[k][1]+' mm)':"")+'</option>';};
  var d=document.createElement("div");d.id="lh-box";d.className="v38-box";
  d.innerHTML=
   '<h3>📄 Company letterhead — write, print or Save as PDF</h3>'+
   '<div class="edit-row"><label>Paper size<select id="lh-paper">'+Object.keys(PAPERS).map(function(k){return opt(k,st.paper||"A4");}).join("")+'</select></label>'+
   '<label>Date<input id="lh-date" value="'+dd+'"></label><label>Ref. no. (optional)<input id="lh-ref" placeholder="FRZ/2026/001"></label></div>'+
   '<label>To / Recipient (optional)<textarea id="lh-to" rows="3" placeholder="The Manager&#10;ABC Company Ltd.&#10;Dhaka"></textarea></label>'+
   '<div class="edit-row"><label>Attention<input id="lh-attn" placeholder="Person / department"></label><label>Salutation<input id="lh-salute" placeholder="Dear Sir/Madam,"></label></div>'+
   '<label>Subject (optional)<input id="lh-subject" placeholder="Subject: …"></label>'+
   '<label>Letter text (leave empty for a blank letterhead pad)<textarea id="lh-body" placeholder="Dear Sir/Madam,&#10;&#10;…"></textarea></label>'+
   '<h4 style="margin:6px 0 0">✍ Signature block (printed at the bottom)</h4>'+
   '<div class="edit-row"><label>Closing<input id="lh-closing" value="Sincerely,"></label><label>Name<input id="lh-name" value="Md. Ferdous Rahman"></label></div>'+
   '<div class="edit-row"><label>Designation<input id="lh-role" placeholder="e.g. Managing Director"></label><label>Company name<input id="lh-company" value="'+esc(val("s-company")||(window.__frzP&&window.__frzP.companyName)||"FRZ IT Solutions")+'"></label></div>'+
   '<label>Others (phone, email, extra line — optional)<textarea id="lh-others" rows="2" placeholder="Mobile: +880 …&#10;Email: …"></textarea></label>'+
   '<label>Signature position<select id="lh-pin"><option value="bottom"'+(st.pin==="after"?"":" selected")+'>Bottom of the last page</option><option value="after"'+(st.pin==="after"?" selected":"")+'>Right after the text</option></select></label>'+
   '<div class="edit-row"><label>CC (one per line)<textarea id="lh-cc" rows="2"></textarea></label><label>Enclosure<textarea id="lh-encl" rows="2" placeholder="e.g. Quotation – 2 pages"></textarea></label></div>'+
   '<div class="lh-actions"><button type="button" id="lh-preview">👁 Preview</button><button type="button" id="lh-save">💾 Save</button><button type="button" id="lh-print">🖨 Print / PDF</button><button type="button" id="lh-clear">✚ New letter</button></div>'+
   '<div class="lh-saved"><label>Saved letters (all devices)<select id="lh-list"></select></label><button type="button" id="lh-sync">🔄 Sync</button><button type="button" id="lh-del">🗑 Delete</button></div><p id="lh-msg" role="status"></p>'+
   '<small>In the print window choose <b>Margins: None</b>, <b>Scale: 100%</b>, <b>Headers and footers: off</b>. To download, choose <b>Save as PDF</b>.</small>';
  pane.appendChild(d);
  var IDS="paper date ref to attn salute subject body closing name role company others pin cc encl".split(" ");
  var read=function(){var o={};IDS.forEach(function(k){o[k]=$("lh-"+k).value;});return o;};
  var fill=function(o){IDS.forEach(function(k){if(o[k]!=null)$("lh-"+k).value=o[k];});};
  var blank=read();
  var all=function(){try{return JSON.parse(localStorage.getItem("frz_lh_letters"))||[];}catch(e){return [];}};
  var put=function(l){try{localStorage.setItem("frz_lh_letters",JSON.stringify(l));return true;}catch(e){return false;}};
  var say=function(t){$("lh-msg").textContent=t;};
  var list=function(cur){$("lh-list").innerHTML='<option value="">— choose to open —</option>'+all().map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===cur?" selected":"")+'>'+esc(x.title)+'</option>';}).join("");};
  var current="";
  /* v54: letters are kept in the Google Sheet so every signed-in device sees them; this browser keeps an offline copy. */
  var signedIn=function(){try{return typeof admin==="function"&&typeof token!=="undefined"&&!!token;}catch(e){return false;}};
  var busy=null;
  var merge=function(server){
    var waiting=all().filter(function(x){return !x.synced;}),ids=waiting.map(function(x){return x.id;});
    put(waiting.concat(server.filter(function(x){return ids.indexOf(x.id)<0;}).map(function(x){return {id:x.id,title:x.title,data:x.data,synced:true};})));
    list(current);
  };
  var sync=function(){
    if(!signedIn())return Promise.resolve(false);
    if(busy)return busy.then(sync);
    busy=(async function(){
      try{
        var waiting=all().filter(function(x){return !x.synced;}),r=null;
        for(var i=0;i<waiting.length;i++){
          var w=waiting[i];r=await admin("saveLetter",{letter:{id:w.id,title:w.title,data:w.data}});
          put(all().map(function(x){if(x.id===w.id&&JSON.stringify(x.data)===JSON.stringify(w.data))x.synced=true;return x;}));
        }
        if(!r)r=await admin("getLetters");
        merge(r.letters||[]);return true;
      }catch(e){say("✕ Not synced: "+(/unknown action/i.test(e.message)?"update Code.gs in Apps Script (New version).":e.message));return false;}
      finally{busy=null;}
    })();
    return busy;
  };
  $("lh-list").addEventListener("focus",sync);
  $("lh-sync").onclick=async function(){if(!signedIn()){say("Sign in first to sync.");return;}say("Syncing…");if(await sync())say("✓ Synced");};
  document.querySelectorAll('#dash .tabs button[data-tab="company"]').forEach(function(b){b.addEventListener("click",sync);});
  window.addEventListener("online",sync);
  setInterval(function(){if(!document.hidden&&$("lh-box").offsetParent)sync();},30000);
  $("lh-save").onclick=async function(){var o=read(),l=all(),id=current||String(Date.now());
    var item={id:id,title:(o.ref||o.subject||"Letter")+" · "+o.date,data:o};
    l=[item].concat(l.filter(function(x){return x.id!==id;}));
    if(!put(l)){say("✕ Could not save: browser storage is full or blocked.");return;}
    current=id;list(id);say("Saving…");
    if(await sync())say("✓ Saved and synced to every device");
    else if(!signedIn())say("Saved in this browser only. Sign in to sync.");};
  $("lh-list").onchange=function(){var id=this.value,x=all().filter(function(x){return x.id===id;})[0];if(x){fill(x.data);current=id;say("Opened");}};
  $("lh-del").onclick=async function(){if(!current){say("Open a saved letter first.");return;}
    if(this.dataset.sure!==current){this.dataset.sure=current;say("Press Delete again to confirm.");return;}
    this.dataset.sure="";
    var gone=current,item=all().filter(function(x){return x.id===gone;})[0];
    if(item&&item.synced){
      if(!signedIn()){say("Sign in to delete a synced letter.");return;}
      try{await admin("deleteLetter",{id:gone});}catch(e){say("✕ Not deleted: "+e.message);return;}
    }
    put(all().filter(function(x){return x.id!==gone;}));current="";list();say("Deleted");};
  $("lh-clear").onclick=function(){fill(blank);current="";list();say("New blank letter");};
  $("lh-preview").onclick=function(){openPreview(false);};
  list();
  $("lh-print").onclick=function(){openPreview(true);};
}

/* ---------- data for the letter ---------- */
function data(){
  var P=window.__frzP||{};
  var g=function(id,k,f){return val(id)||P[k]||f;};
  var logo=document.querySelector("header .brand .frz-logo");
  return {
    paper:val("lh-paper")||"A4",
    loc:g("s-location","companyLocation","Char-Betkandi, Shahjadpur, Sirajganj"),
    phone:g("s-phone","companyPhone","+8809678800809"),
    email:g("s-email","companyEmail",mainMail()),
    web:g("s-website","companyWebsite","www.frzitsolutions.com").replace(/^https?:\/\//,"").replace(/\/$/,""),
    facebook:g("s-facebook","companyFacebook","https://facebook.com/frzitsolutions/").replace(/^https?:\/\//,"").replace(/\/$/,""),
    tagline:"Your Requirements, Our Responsibility...",
    logoUrl:logo?(logo.currentSrc||logo.src||new URL("assets/frz-logo.webp",window.location.href).href):new URL("assets/frz-logo.webp",window.location.href).href,
    logo:logo?(function(){
      /* Preview opens in about:blank; use an absolute logo URL in the print window. */
      var clone=logo.cloneNode(false);
      clone.setAttribute("src",logo.currentSrc||logo.src||new URL("assets/frz-logo.webp",window.location.href).href);
      clone.removeAttribute("srcset");clone.removeAttribute("sizes");
      clone.removeAttribute("width");clone.removeAttribute("height");
      clone.classList.remove("frz-logo");clone.classList.add("lgs");
      return clone.outerHTML;
    })():'<b style="font-size:20pt">FRZ IT SOLUTIONS</b>',
    date:val("lh-date"),ref:val("lh-ref"),to:($("lh-to")&&$("lh-to").value||"").replace(/\s+$/,""),subject:val("lh-subject"),attn:val("lh-attn"),salute:val("lh-salute"),cc:val("lh-cc"),encl:val("lh-encl"),
    body:($("lh-body")&&$("lh-body").value||"").replace(/\s+$/,""),
    closing:val("lh-closing"),name:val("lh-name"),role:val("lh-role"),company:val("lh-company"),
    others:($("lh-others")&&$("lh-others").value||"").replace(/\s+$/,""),
    pin:val("lh-pin")||"bottom"
  };
}

var ICON={
  pin:'<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
  tel:'<svg viewBox="0 0 24 24"><path fill="#fff" d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.6 3.6a1 1 0 0 1-.25 1z"/></svg>',
  mail:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="#fff" stroke-width="2"/><path d="M3 7l9 6 9-6" fill="none" stroke="#fff" stroke-width="2"/></svg>',
  web:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#fff" stroke-width="2"/><path d="M3 12h18M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18" fill="none" stroke="#fff" stroke-width="2"/> </svg>',
  fb:'<svg viewBox="0 0 24 24"><path fill="#fff" d="M13.5 21v-8h2.7l.4-3.1h-3.1v-2c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.3V13h2.8v8z"/></svg>'
};

/* ---------- print document ---------- */
function styles(o,ps){
  var W=ps[0],H=ps[1],s=Math.max(.55,Math.min(1.45,W/210)),edge=0,mg=o.mg||0,sc=(o.scale||100)/100,bl=mg>0?'0mm':'1mm';
  var T=THEMES[o.theme]||THEMES.color;var m=function(x){return (x*s).toFixed(2)+"mm";},pt=function(x){return (x*s).toFixed(2)+"pt";};
  var e=edge+"mm",g=(o.bg==null?8:o.bg);
  return ''+
'@page{size:'+(o.fit==='auto'?'auto':W+'mm '+H+'mm')+';margin:0}'+
'*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}'+
'html,body{margin:0;padding:0}'+
'body{font-family:"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;color:#1b2230;background:#cdd3dc}'+
'.tb{position:sticky;top:0;z-index:50;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;padding:10px 14px;background:#0f1b33;color:#fff;font:600 13px/1.2 "Segoe UI",Arial,sans-serif}'+
'.tb label{display:flex;align-items:center;gap:6px}.tb select,.tb input[type=number]{font:600 13px "Segoe UI",Arial,sans-serif;padding:5px 7px;border-radius:7px;border:0}'+
'.tb input[type=number]{width:62px}.tb button{font:800 13px "Segoe UI",Arial,sans-serif;padding:8px 16px;border:0;border-radius:9px;background:#27a5ff;color:#04162f;cursor:pointer}'+
'.tb .hint{flex-basis:100%;font-weight:400;opacity:.78;font-size:12px}'+
'#pages{padding:14px 0 30px;overflow-x:hidden;transform-origin:top center}'+
'.pg{position:relative;width:'+W+'mm;height:'+H+'mm;margin:0 auto 14px;background:#fff;box-shadow:0 4px 22px rgba(0,0,0,.28);overflow:hidden}'+

'.pi{position:absolute;left:'+mg+'mm;right:'+mg+'mm;top:'+mg+'mm;bottom:'+mg+'mm;display:flex;flex-direction:column;transform:scale('+sc+');transform-origin:50% 50%}'+
'.wm{position:absolute;z-index:0;left:50%;top:50%;width:62%;height:62%;transform:translate(-50%,-50%);object-fit:contain;opacity:.075;pointer-events:none;user-select:none}'+
'.hd,.ln,.bx,.ft{position:relative;z-index:1}'+
'.pg .tp{position:absolute;left:'+e+';right:'+e+';top:'+e+';height:'+m(2.6)+';background:'+T.top+'}'+
'.hd{flex:none;display:flex;justify-content:space-between;align-items:center;gap:'+m(6)+';padding:calc('+e+' + '+m(7)+') '+m(14)+' 0}'+
'.lg{flex:none}.lg .lgs{display:block;height:'+m(21)+';width:auto'+(T.logo?';filter:'+T.logo:'')+'}'+
'.ad{text-align:right;font-size:'+pt(8.2)+';line-height:1.35;color:'+T.tx+';font-weight:600}'+
'.r{display:flex;justify-content:flex-end;align-items:center;gap:'+m(1.8)+';margin:'+m(.9)+' 0}.r span{overflow-wrap:anywhere}'+
'.r i{flex:none;width:'+m(4.4)+';height:'+m(4.4)+';border-radius:50%;background:'+T.ic+';display:grid;place-items:center}.r i svg{width:62%;height:62%}'+
'.ln{flex:none;height:'+m(.8)+';margin:'+m(3)+' '+m(14)+' 0;border-radius:9px;background:linear-gradient(90deg,'+T.l1+' 0,'+T.l2+' 60%,rgba(120,120,120,.18) 100%)}'+
'.bx{flex:1 1 auto;min-height:0;overflow:hidden;display:flex;flex-direction:column;padding:'+m(6)+' '+m(18)+' '+m(3)+';font-size:'+pt(11)+';line-height:1.6}'+
'.bx p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.bx p.e{min-height:1.6em}'+
'.bx .mt{display:flex;justify-content:space-between;gap:12px;font-weight:700;color:'+T.tx+'}.bx .sb{font-weight:800;color:'+T.tx+';text-decoration:underline;margin:'+m(2)+' 0}.bx .gap{height:'+m(3)+'}'+
'.sg{flex:none;font-size:'+pt(11)+'}.sg p{margin:0}.sg .sp{height:'+m(13)+'}.sg .nm{font-weight:800;color:'+T.tx+'}.sg .cp{font-weight:700;color:'+T.tx+'}.sg .ot{color:'+T.tx+'}.sg .rl{color:'+T.tx+';font-weight:600}'+
/* footer: bar runs edge to edge at the very bottom (edge margin = 0), no blank frame around the pad */
'.ft{flex:none;position:relative;height:calc('+e+' + '+m(17)+' + '+g+'mm)}'+
'.ft .pn{position:absolute;right:'+m(14)+';bottom:calc('+e+' + '+m(13.6)+' + '+g+'mm);font-size:'+pt(7.5)+';color:#66707f}'+
'.ft .tl{position:absolute;left:'+m(14)+';right:'+m(14)+';bottom:calc('+e+' + '+m(12.4)+' + '+g+'mm);height:'+m(.3)+';background:linear-gradient(90deg,rgba(60,60,60,.05),'+T.tl+',rgba(60,60,60,.05))}'+
'.ft .bar{position:absolute;left:-'+bl+';right:-'+bl+';bottom:'+g+'mm;height:'+m(11.5)+';background:'+T.bar+';display:flex;align-items:center;justify-content:center;color:'+T.bt+';font-weight:800;font-size:'+pt(9.2)+';letter-spacing:.3px;text-align:center}'+
/* phones/tablets: preview is shrunk to fit the screen; printing always uses real size */
'@media print{html,body{background:#fff;width:'+W+'mm}.tb{display:none!important}#pages{padding:0!important;overflow:visible!important;zoom:1!important;transform:none!important}'+
'.pg{margin:0!important;box-shadow:none!important;width:100vw;height:100vh;break-after:page;page-break-after:always}.pg:last-child{height:calc(100vh - .35mm);break-after:auto;page-break-after:auto}}';
}
function chrome(o){
  /* Required order: address, phone, Gmail, Facebook, website. */
  var rows=[[ICON.pin,o.loc],[ICON.tel,o.phone],[ICON.mail,o.email],[ICON.fb,o.facebook],[ICON.web,o.web]].filter(function(r){return r[1];});
  return '<div class="pi"><img class="wm" src="'+esc(o.logoUrl||'')+'" alt="" aria-hidden="true"><div class="hd"><div class="lg">'+o.logo+'</div><div class="ad">'+rows.map(function(r){return '<div class="r"><span>'+esc(r[1])+'</span><i>'+r[0]+'</i></div>';}).join("")+'</div></div><div class="ln"></div>'+
    '<div class="bx"></div><div class="ft"><span class="pn"></span><div class="tl"></div><div class="bar">'+esc(o.tagline)+'</div></div></div>';
}
function blocks(o){
  var b=[],hasBody=!!o.body;
  if(o.ref||o.date){b.push({k:"stk",l:[o.date?"Date: "+o.date:"",o.ref?"Ref: "+o.ref:""].filter(Boolean),r:o.datepos==="right"});}
  if(o.to){b.push({k:"gap"});o.to.split("\n").forEach(function(l){b.push({k:"p",t:l});});}
  if(o.attn){b.push({k:"p",t:"Attention: "+o.attn});}
  if(o.subject){b.push({k:"gap"});b.push({k:"p",t:o.subject,c:"sb"});}
  if((o.ref||o.date||o.to||o.subject)&&hasBody)b.push({k:"gap"});
  if(o.salute&&hasBody)b.push({k:"p",t:o.salute});
  if(hasBody)o.body.split("\n").forEach(function(l){b.push({k:"p",t:l});});
  var sg=[];
  if(o.closing)sg.push('<p>'+esc(o.closing)+'</p>');
  if(o.closing||o.name)sg.push('<div class="sp"></div>');
  if(o.name)sg.push('<p class="nm">'+esc(o.name)+'</p>');
  if(o.role)sg.push('<p class="rl">'+esc(o.role)+'</p>');
  if(o.company)sg.push('<p class="cp">'+esc(o.company)+'</p>');
  if(o.others)o.others.split("\n").forEach(function(l){sg.push('<p class="ot">'+esc(l)+'</p>');});
  if(o.encl)sg.push('<p class="ot" style="margin-top:3mm;white-space:pre-line">Enclosure: '+esc(o.encl)+'</p>');
  if(o.cc)sg.push('<p class="ot" style="white-space:pre-line">CC:\n'+esc(o.cc)+'</p>');
  if(hasBody&&sg.length)b.push({k:"sig",h:sg.join("")});
  return b;
}
function paginate(d,o){
  var host=d.getElementById("pages");host.innerHTML="";
  var pages=[];
  var mk=function(){var pg=d.createElement("div");pg.className="pg";pg.innerHTML=chrome(o);host.appendChild(pg);pages.push(pg);return pg.querySelector(".bx");};
  var bx=mk();
  var over=function(){return bx.scrollHeight>bx.clientHeight+0.5;};
  var mkp=function(t,c){var p=d.createElement("p");if(c)p.className=c;if(!t.trim()){p.className=(c?c+" ":"")+"e";p.innerHTML="&nbsp;";}else p.textContent=t;return p;};
  var list=blocks(o);
  for(var i=0;i<list.length;i++){
    var b=list[i],el;
    if(b.k==="row"){el=d.createElement("div");el.className="mt";el.innerHTML="<span>"+esc(b.a)+"</span><span>"+esc(b.b)+"</span>";bx.appendChild(el);if(over()&&bx.children.length>1){bx.removeChild(el);bx=mk();bx.appendChild(el);}continue;}
    if(b.k==="stk"){el=d.createElement("div");el.className="mt stk";el.style.cssText="flex-direction:column;gap:0;align-items:"+(b.r?"flex-end":"flex-start");el.innerHTML=b.l.map(function(x){return "<span>"+esc(x)+"</span>";}).join("");bx.appendChild(el);if(over()&&bx.children.length>1){bx.removeChild(el);bx=mk();bx.appendChild(el);}continue;}
    if(b.k==="gap"){el=d.createElement("div");el.className="gap";bx.appendChild(el);continue;}
    if(b.k==="sig"){
      el=d.createElement("div");el.className="sg";el.innerHTML=b.h;
      el.style.marginTop=o.pin==="after"?"10mm":"auto";
      el.style.paddingTop="6mm";
      bx.appendChild(el);
      if(over()&&bx.children.length>1){bx.removeChild(el);bx=mk();bx.appendChild(el);}
      continue;
    }
    /* paragraph — may be split by words across pages */
    var rest=b.t;
    for(var guard=0;guard<500;guard++){
      el=mkp(rest,b.c);bx.appendChild(el);
      if(!over())break;
      bx.removeChild(el);
      var w=rest.split(/(\s+)/),lo=1,hi=w.length-1,best=0;
      while(lo<=hi){
        var mid=(lo+hi)>>1,tx=w.slice(0,mid).join("");
        if(!tx.trim()){lo=mid+1;continue;}
        var e2=mkp(tx,b.c);bx.appendChild(e2);var ov=over();bx.removeChild(e2);
        if(ov)hi=mid-1;else{best=mid;lo=mid+1;}
      }
      if(best>0){
        bx.appendChild(mkp(w.slice(0,best).join("").replace(/\s+$/,""),b.c));
        rest=w.slice(best).join("").replace(/^\s+/,"");
        bx=mk();
        if(!rest)break;
        continue;
      }
      if(!bx.children.length){bx.appendChild(mkp(rest,b.c));break;}
      bx=mk();
    }
  }
  pages.forEach(function(pg,i){var n=pg.querySelector(".pn");if(n&&pages.length>1)n.textContent="Page "+(i+1)+" / "+pages.length;});
  return pages.length;
}

/* ---------- preview window ---------- */
function openPreview(auto){
  var w=window.open("","_blank");
  if(!w){alert("Allow pop-ups for this site to open the letter preview.");return;}
  var o=data(),st=load();
  var edge=0,theme=OLD[st.theme]||st.theme||"color";if(!THEMES[theme])theme="color";
  var d=w.document;
  var opts=Object.keys(PAPERS).map(function(k){return '<option value="'+k+'"'+(k===o.paper?" selected":"")+'>'+k+'</option>';}).join("");
  d.open();
  d.write('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=.2"><title>FRZ Letterhead</title><style id="dyn"></style></head><body>'+
    '<div class="tb"><label>Paper <select id="t-paper">'+opts+'</select></label>'+
    '<label>Colour <select id="t-theme">'+Object.keys(THEMES).map(function(k){return '<option value="'+k+'"'+(theme===k?" selected":"")+'>'+THEMES[k].name+'</option>';}).join("")+'</select></label>'+
        '<label>Sheet <select id="t-fit"><option value="exact"'+(st.fit==="exact"?" selected":"")+'>Exact paper size</option><option value="auto"'+(st.fit==="exact"?"":" selected")+'>Fill any sheet (auto)</option></select></label>'+
    '<label>Date <select id="t-date"><option value="left"'+(st.datepos==="right"?"":" selected")+'>Left side</option><option value="right"'+(st.datepos==="right"?" selected":"")+'>Right side</option></select></label>'+
    '<label>Margin (mm) <input id="t-mg" type="number" min="0" max="30" step="1" value="'+(st.mg||0)+'"></label>'+
    '<label>Bottom gap (mm) <input id="t-bg" type="number" min="0" max="25" step="1" value="'+(st.bg==null?8:st.bg)+'"></label>'+
    '<label>Scale (%) <input id="t-sc" type="number" min="70" max="130" step="1" value="'+(st.scale||100)+'"></label>'+
    '<label>Signature <select id="t-pin"><option value="bottom"'+(o.pin==="after"?"":" selected")+'>Bottom of last page</option><option value="after"'+(o.pin==="after"?" selected":"")+'>After text</option></select></label>'+
        '<button id="t-print">🖨 Print / Save PDF</button><span id="t-info"></span><span style="opacity:.6">letterhead v72</span><span id="t-stat" style="font-weight:700;color:#7fe3a5"></span>'+
    '<div class="hint">Print window: Margins = None · Scale = 100% · Headers and footers = OFF · Paper size = same as selected. Choose “Save as PDF” to download. (Office printers cannot print the last 3–4 mm; “Save as PDF” has no such limit.)</div></div>'+
    '<div id="pages"></div></body></html>');
  d.close();
  var fit=function(){try{var ps=PAPERS[d.getElementById("t-paper").value]||PAPERS.A4,px=ps[0]*96/25.4,z=Math.min(1,(w.innerWidth-12)/px);d.getElementById("pages").style.zoom=z<1?z:"";}catch(e){}};
  w.addEventListener("resize",fit);
  var render=function(){
    o.paper=d.getElementById("t-paper").value;
    o.bg=Math.max(0,Math.min(25,parseFloat(d.getElementById("t-bg").value)||0));o.edge=0;o.mg=Math.max(0,Math.min(30,parseFloat(d.getElementById("t-mg").value)||0));o.scale=Math.max(70,Math.min(130,parseFloat(d.getElementById("t-sc").value)||100));o.datepos=d.getElementById("t-date").value;o.fit=d.getElementById("t-fit").value;
    o.pin=d.getElementById("t-pin").value;o.theme=d.getElementById("t-theme").value;
    var ps=PAPERS[o.paper]||PAPERS.A4;
    d.getElementById("dyn").textContent=styles(o,ps);
    fit();
    var n=paginate(d,o);
    d.getElementById("t-info").textContent=n+" page"+(n>1?"s":"")+" · "+o.paper;
    save({theme:o.theme,paper:o.paper,pin:o.pin,mg:o.mg,bg:o.bg,scale:o.scale,datepos:o.datepos,fit:o.fit});
    d.getElementById("t-stat").textContent="Paper "+o.paper+" · Margin "+(o.mg?o.mg+" mm":"None")+" · Scale "+o.scale+"%"+(o.fit==="auto"?" · Fills the printer sheet":"");
    var sel=$("lh-paper");if(sel)sel.value=o.paper;
  };
  ["t-paper","t-theme","t-pin","t-date","t-fit","t-mg","t-sc","t-bg"].forEach(function(id){var el=d.getElementById(id);el.addEventListener("change",render);el.addEventListener("input",function(){if(id==="t-bg"||id==="t-mg"||id==="t-sc")render();});});
  d.getElementById("t-print").addEventListener("click",function(){w.focus();w.print();});
  o.edge=edge;render();
  if(auto)setTimeout(function(){w.focus();w.print();},600);
}

window.frzLH={mount:mount,paginate:paginate,papers:PAPERS};
mount();
})();
