/* Central Control → 📄 Pages : edit the menu, each section's text and every page background, then publish to every browser/device. */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
var model={menu:[],sections:{},theme:{}},ready=false,sigOld="";
var FIELD_LABEL={label:"Small heading (eyebrow)",title:"Main heading — line 1, then line 2 on a new line (line 2 is highlighted)",tagline:"Tagline",text:"Paragraph"};
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function say(t,bad){var m=$("pg-msg");m.textContent=t||"";m.className="sync-feedback"+(bad?" bad":"");}
function live(cls,t){var l=$("pg-live");l.className="live-line "+cls;l.textContent=t;}
function slug(){return "c"+Date.now().toString(36)+Math.floor(Math.random()*99);}

function build(saved){
  var fs=window.frzSite;if(!fs){say("Site layout script is not loaded.",true);return;}
  var def=fs.defaults();saved=saved||{};
  var menu=Array.isArray(saved.menu)&&saved.menu.length?saved.menu.map(function(m){return {id:m.id,label:m.label,show:m.show!==false,custom:m.custom===true,href:m.href||""};}):fs.defaultMenu().map(function(m){return {id:m.id,label:m.label,show:true,custom:false,href:""};});
  // new default sections that are not in an older saved menu
  fs.defaultMenu().forEach(function(d){if(!menu.some(function(m){return m.id===d.id;}))menu.push({id:d.id,label:d.label,show:false,custom:false,href:""});});
  model.menu=menu;model.sections={};model.hide=String(((saved.sections||{}).fields||{}).text||"").split(",").filter(Boolean);
  var t=fs.theme(saved);model.theme={f:t.f||"",h:t.h||"",c:t.c||{}};
  fs.sections.forEach(function(s){var sv=(saved.sections||{})[s.id]||{},d=def[s.id]||{},o={hidden:sv.hidden===true,bg:{color:(sv.bg||{}).color||"",image:(sv.bg||{}).image||"",overlay:Number((sv.bg||{}).overlay)||0},colors:{}};
    var tc=(t.s||{})[s.id]||[];COL.forEach(function(k,i){o.colors[k[0]]=tc[i]||"";});
    Object.keys(s.f).forEach(function(k){o[k]=sv[k]||d[k]||"";});model.sections[s.id]=o;});
  render();
}
var COL=[["heading","Heading","#101b56"],["label","Small heading","#0878b5"],["text","Paragraph","#26365e"],["link","Menu / link","#263b70"]];
var GCOL=[["all","ALL text","#101b56"]].concat(COL,[["accent","Highlighted heading words","#e0187c"]]);
function pick(p,k,v){return '<label class="check"><input type="checkbox" data-on="'+p+'-'+k[0]+'" '+(v?"checked":"")+'> '+k[1]+' <input type="color" data-k="'+p+'-'+k[0]+'" value="'+(v||k[2])+'" oninput="this.previousElementSibling.checked=true"></label>';}
function renderTheme(){
  var box=$("pg-theme");if(!box){box=document.createElement("div");box.id="pg-theme";var m=$("pg-menu");m.parentNode.insertBefore(box,m.previousElementSibling&&/^H\d$/.test(m.previousElementSibling.tagName)?m.previousElementSibling:m);}
  var t=model.theme,F=window.frzSite.fonts,inList=function(n){return F.indexOf(n)>=0;},sel=function(k,title){return '<label>'+title+'<select data-t="'+k+'"><option value="">Original font</option>'+F.map(function(n){return '<option'+(t[k]===n?" selected":"")+'>'+n+'</option>';}).join("")+'</select></label><label>…or type any Google Font name (e.g. Kalpurush, Anek Bangla, Raleway)<input data-t="'+k+'x" type="text" maxlength="38" placeholder="leave empty to use the list above" value="'+esc(t[k]&&!inList(t[k])?t[k]:"")+'"></label>';};
  box.innerHTML='<h4 class="sub-h">🎨 Whole website — font &amp; text colour</h4><div class="pg-bg">'+sel("f","Font for all text")+sel("h","Font for headings")+GCOL.map(function(k){return pick("gc",k,t.c[k[0]]);}).join("")+'<div id="pg-font-preview" aria-live="polite"><h5>Preview — Make your next move intelligent.</h5><p>Your Requirements, Our Responsibility. আমাদের প্রযুক্তি, আপনার সাফল্য। 0123456789</p></div><p class="sync-hint">Changes show live on the website behind this panel (only on this device) until you press Publish. Tick a colour to use it. A section’s own colour (below) wins over these. Check dark areas (Services, Footer) stay readable.</p><div class="sync-actions"><button type="button" class="btn" id="pg-theme-pub">Publish to all devices</button><button type="button" class="btn ghost" id="pg-theme-reset">Restore original style</button></div></div>';
  $("pg-theme-pub").onclick=publish;
  box.oninput=box.onchange=function(){livePreview();};
  $("pg-theme-reset").onclick=function(){sync();model.theme={f:"",h:"",c:{}};Object.keys(model.sections).forEach(function(id){model.sections[id].colors={};});render();livePreview();say("Original style restored here. Press Publish to apply.");};
}
function livePreview(first){
  try{var box=$("pg-theme");if(!box||!window.frzSite)return;var pv=$("pg-font-preview"),sp=payload(),cur=JSON.parse(JSON.stringify(window.frzSite.current()||{}));
    cur.sections=cur.sections||{};cur.sections.theme={text:sp.sections.theme.text};
    var th={};try{th=JSON.parse(sp.sections.theme.text)||{};}catch(e){}
    if(first&&!th.f&&!th.h&&!(th.c&&Object.keys(th.c).length))return;
    window.frzSite.preview(cur);
    if(pv){var ff=function(n){return n?'"'+n+'","Hind Siliguri","Segoe UI",sans-serif':"inherit";};pv.querySelector("p").style.fontFamily=ff(th.f);pv.querySelector("h5").style.fontFamily=ff(th.h||th.f);}
  }catch(e){}
}
function render(){
  renderFields();
  var fs=window.frzSite;renderTheme();
  $("pg-menu").innerHTML=model.menu.map(function(m,i){return '<div class="pg-row" data-i="'+i+'"><label class="check pg-show"><input type="checkbox" data-k="show" '+(m.show?"checked":"")+'> Show</label><input data-k="label" value="'+esc(m.label)+'" maxlength="40" aria-label="Menu name">'+(m.custom?'<input data-k="href" value="'+esc(m.href)+'" placeholder="https://… or #section" aria-label="Link">':'<span class="pg-target">→ #'+esc(m.id)+'</span>')+'<span class="pg-btns"><button type="button" class="btn ghost" data-act="up" '+(i?"":"disabled")+' aria-label="Move up">↑</button><button type="button" class="btn ghost" data-act="down" '+(i<model.menu.length-1?"":"disabled")+' aria-label="Move down">↓</button>'+(m.custom?'<button type="button" class="btn ghost" data-act="del" aria-label="Remove">🗑</button>':"")+'</span></div>';}).join("");
  $("pg-sections").innerHTML=fs.sections.map(function(s){
    var o=model.sections[s.id],fields=Object.keys(s.f).map(function(k){var big=k==="text"||k==="title";return '<label>'+(s.id==="contact"&&k==="text"?"Contact cards — one per line: Icon Title | Value | Link (optional; email, phone and website links are added automatically)":FIELD_LABEL[k])+(big?'<textarea data-k="'+k+'" rows="'+(k==="title"?2:(s.id==="contact"?7:3))+'" maxlength="'+(k==="text"?1500:200)+'">'+esc(o[k])+'</textarea>':'<input data-k="'+k+'" value="'+esc(o[k])+'" maxlength="200">')+'</label>';}).join("");
    var hex=/^#[0-9a-f]{6}$/i.test(o.bg.color)?o.bg.color:"#ffffff";
    return '<details class="pg-sec" data-id="'+s.id+'"><summary><b>'+esc(s.name)+'</b>'+(o.hidden?' <em class="pg-tag">hidden</em>':"")+((o.bg.color||o.bg.image)?' <em class="pg-tag">custom background</em>':"")+'</summary><div class="pg-body">'+fields+(s.bgOnly?"":'<label class="check"><input type="checkbox" data-k="hidden" '+(o.hidden?"checked":"")+'> Hide this whole section on the website</label>')+
      '<h4 class="sub-h">Text colours of this section (tick to use)</h4><div class="pg-bg pg-colours">'+COL.map(function(k){return pick("sc",k,o.colors[k[0]]);}).join("")+'</div><h4 class="sub-h">Background</h4><div class="pg-bg"><label class="check"><input type="checkbox" data-k="usecolor" '+(o.bg.color?"checked":"")+'> Colour <input type="color" data-k="color" value="'+hex+'"></label>'+
      '<label>Background image link (http:// or https://)<input data-k="image" type="text" inputmode="url" value="'+esc(o.bg.image)+'" placeholder="https://…/image.jpg"></label>'+
      '<label>Upload image from computer<input type="file" accept="image/*" data-k="file"></label>'+
      '<label>Image overlay (softens the image so text stays readable): <b data-ov>'+o.bg.overlay+'%</b><input type="range" data-k="overlay" min="0" max="90" value="'+o.bg.overlay+'"></label>'+
      '<button type="button" class="btn ghost" data-act="resetbg">Remove background (back to original)</button></div></div></details>';}).join("");
}
function renderFields(){
  var box=$("pg-fields");if(!box){box=document.createElement("details");box.id="pg-fields";box.className="pg-about";$("pg-sections").parentNode.insertBefore(box,$("pg-sections"));box.onchange=function(){sync();try{window.frzSite.preview(payload());}catch(e){}};}
  var H=window.frzSite.hideFields;
  box.innerHTML='<summary><b>🙈 Hide fields — licence &amp; contact box</b></summary><p class="sync-hint">Tick what visitors should not see, then press Save &amp; publish.</p>'+Object.keys(H).map(function(k){return '<label class="check"><input type="checkbox" value="'+k+'" '+((model.hide||[]).indexOf(k)>=0?"checked":"")+'> Hide: '+esc(H[k][0])+'</label>';}).join("");
}
function sync(){ // DOM -> model
  var hf=$("pg-fields");if(hf)model.hide=[].slice.call(hf.querySelectorAll("input:checked")).map(function(i){return i.value;});
  var box=$("pg-theme");if(box){box.querySelectorAll("[data-t]").forEach(function(el){var k=el.dataset.t;if(k==="fx"||k==="hx")return;model.theme[k]=el.value;});
    ["f","h"].forEach(function(k){var x=box.querySelector('[data-t="'+k+'x"]'),v=x?x.value.trim():"";if(v)model.theme[k]=/^[A-Za-z][A-Za-z0-9 ]{1,38}$/.test(v)?v:model.theme[k];});
    GCOL.forEach(function(k){var on=box.querySelector('[data-on="gc-'+k[0]+'"]');model.theme.c[k[0]]=on.checked?box.querySelector('[data-k="gc-'+k[0]+'"]').value:"";});}
  $("pg-menu").querySelectorAll(".pg-row").forEach(function(r){var m=model.menu[+r.dataset.i];if(!m)return;r.querySelectorAll("[data-k]").forEach(function(el){m[el.dataset.k]=el.type==="checkbox"?el.checked:el.value;});});
  $("pg-sections").querySelectorAll(".pg-sec").forEach(function(d){var o=model.sections[d.dataset.id];if(!o)return;
    d.querySelectorAll("[data-k]").forEach(function(el){var k=el.dataset.k;
      if(k==="usecolor"||k==="file")return;
      if(k.indexOf("sc-")===0){var n=k.slice(3);o.colors[n]=d.querySelector('[data-on="'+k+'"]').checked?el.value:"";return;}
      if(k==="color"){o.bg.color=d.querySelector('[data-k="usecolor"]').checked?el.value:"";}
      else if(k==="image")o.bg.image=el.value.trim();
      else if(k==="overlay")o.bg.overlay=+el.value;
      else if(k==="hidden")o.hidden=el.checked;
      else o[k]=el.value;});});
}
function payload(){
  sync();var fs=window.frzSite,def=fs.defaults(),sections={};
  fs.sections.forEach(function(s){var o=model.sections[s.id],x={hidden:o.hidden,bg:o.bg,colors:o.colors};Object.keys(s.f).forEach(function(k){var v=String(o[k]||"").trim();x[k]=(v&&v!==(def[s.id]||{})[k])?v:"";});sections[s.id]=x;});
  var t={f:model.theme.f,h:model.theme.h,c:{},s:{}};
  GCOL.forEach(function(k){if(model.theme.c[k[0]])t.c[k[0]]=model.theme.c[k[0]];});
  fs.sections.forEach(function(s){var a=COL.map(function(k){return model.sections[s.id].colors[k[0]]||"";});if(a.join(""))t.s[s.id]=a;});
  var json=JSON.stringify(t);if(json.length>1500)throw Error("Too many section colours. Remove a few and publish again.");
  sections.theme={text:json};
  sections.fields={text:(model.hide||[]).join(",")};
  return {menu:model.menu.map(function(m){return {id:m.id,label:m.label.trim(),show:m.show,custom:m.custom,href:m.custom?m.href.trim():""};}),sections:sections};
}
function canon(sp){var c=JSON.parse(JSON.stringify(sp||{}));delete c.updatedAt;delete c.v;return JSON.stringify(c);}
async function load(){
  live("wait","◔ Loading published layout…");
  try{var r=await api("publicSite");build(r.sitePages||{});ready=true;live("ok","✓ Loaded from Central"+((r.sitePages||{}).updatedAt?" · saved "+new Date(r.sitePages.updatedAt).toLocaleString("en-BD",{timeZone:"Asia/Dhaka"}):" · nothing customised yet"));say("");}
  catch(e){build({});live("bad","✕ Could not load published layout");say((e.oldCode||/deployment is OLD/i.test(e.message))?"Deploy Code.gs FRZ-SHEET-v37 (Central Sync → Copy code) as a New version first.":e.message,true);}
}
async function publish(){
  try{
    var sp=payload();for(var i=0;i<sp.menu.length;i++){if(!sp.menu[i].label)throw Error("Menu item "+(i+1)+" has no name.");if(sp.menu[i].custom&&!sp.menu[i].href)throw Error("Menu link “"+sp.menu[i].label+"” has no address.");}
    live("wait","◔ Publishing to Central / Main / Backup one by one…");say("");
    var res=await publishEverywhere("saveSitePages",{sitePages:sp},"publicSite",function(x){return {j:canon(x.sitePages)};},function(x){return {j:canon(x.sitePages)};},["j"]);
    if(res.status==="fail")throw Error(res.summary);
    var saved=await api("publicSite");window.frzSite.apply(saved.sitePages||{});
    if(res.status==="ok"){live("ok","✓ PUBLISHED · every server saved and read back correctly");say("✓ Published. "+res.summary+". Every browser and device shows it within about 30 seconds (open pages update automatically).");}
    else{live("wait","✓ PUBLISHED on "+res.ok.map(function(r){return r.label;}).join(" + ")+" · ⚠ check "+res.bad.map(function(r){return r.label;}).join(" + "));say("Published and verified on "+res.ok.map(function(r){return r.label;}).join(", ")+". But: "+res.summary,true);}
    build(saved.sitePages||{});
  }catch(e){live("bad","✕ NOT PUBLISHED");say("Publish failed: "+e.message,true);}
}
function init(){
  if(!$("pg-menu"))return;
  $("pg-menu").addEventListener("click",function(e){var b=e.target.closest("[data-act]");if(!b)return;sync();var i=+b.closest(".pg-row").dataset.i,a=b.dataset.act,m=model.menu;
    if(a==="up"&&i>0){var t=m[i];m[i]=m[i-1];m[i-1]=t;}else if(a==="down"&&i<m.length-1){var u=m[i];m[i]=m[i+1];m[i+1]=u;}else if(a==="del"){m.splice(i,1);}render();});
  $("pg-add-menu").onclick=function(){sync();model.menu.push({id:slug(),label:"New link",show:true,custom:true,href:"https://"});render();};
  $("pg-sections").addEventListener("input",function(e){var el=e.target;if(el.dataset.k==="overlay"){var ov=el.closest("label").querySelector("[data-ov]");if(ov)ov.textContent=el.value+"%";}if(el.dataset.k==="color"){var cb=el.closest(".pg-bg").querySelector('[data-k="usecolor"]');cb.checked=true;}});
  $("pg-sections").addEventListener("click",function(e){var b=e.target.closest('[data-act="resetbg"]');if(!b)return;var d=b.closest(".pg-sec");model.sections[d.dataset.id].bg={color:"",image:"",overlay:0};sync();render();var n=$("pg-sections").querySelector('.pg-sec[data-id="'+d.dataset.id+'"]');if(n)n.open=true;});
  $("pg-sections").addEventListener("change",async function(e){var el=e.target;if(el.dataset.k!=="file"||!el.files[0])return;var f=el.files[0],d=el.closest(".pg-sec");
    try{say("Uploading image…");var data=await new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(r.result);};r.onerror=function(){rej(Error("Could not read the image."));};r.readAsDataURL(f);});
      var r=await admin("uploadImage",{fileName:f.name,mimeType:f.type,base64:String(data).split(",")[1]});d.querySelector('[data-k="image"]').value=r.url;say("Image uploaded — press Publish to apply.");}
    catch(err){say(err.message,true);}el.value="";});
  $("pg-publish").onclick=publish;$("pg-reload").onclick=load;
  var cl=$("close");if(cl)cl.addEventListener("click",function(){if(window.frzSite&&window.frzSite.release)window.frzSite.release();});$("pg-reload").addEventListener("click",function(){if(window.frzSite&&window.frzSite.release)window.frzSite.release();});
  document.querySelectorAll('#dash .tabs button[data-tab="pages-admin"]').forEach(function(b){b.addEventListener("click",function(){if(!ready)load();});});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
