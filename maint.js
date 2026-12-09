/* FRZ maintenance notice — tiny, shared by every page. Polls the server about every 30 s. */
(function(){
var D=["https://script.google.com/macros/s/AKfycbyZarPrxKU0uIvIp1BWQQIbK5T2a43u56Qc3hHynt5hYY0nhDCwjJWAD7LrQ4P_OS3i8Q/exec","https://script.google.com/macros/s/AKfycbyZarPrxKU0uIvIp1BWQQIbK5T2a43u56Qc3hHynt5hYY0nhDCwjJWAD7LrQ4P_OS3i8Q/exec","https://script.google.com/macros/s/AKfycbxlLQUm3y6yQUt0buXOGzrIQCPlyTu2Xc_EFR0lbL0bQABhNgh_RSeSzNehUQFHZSIr6w/exec"];
function g(k){try{return localStorage.getItem(k);}catch(e){return null;}}
function urls(){return [g("frz_central_url")||D[0],g("frz_apps_script_api_url")||D[1],g("frz_apps_script_backup_url")||D[2]].filter(function(u,i,a){return u&&a.indexOf(u)===i;});}
var DEF="Website is under maintenance. Some services may be temporarily unavailable. Thank you for your patience.",bar=null,last="";
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function show(m){
  if(!m||!m.on){if(bar){bar.remove();bar=null;}document.documentElement.classList.remove("has-maint");last="";return;}
  var t=(m.text||"").trim()||DEF; if(bar&&last===t)return; last=t;
  if(!bar){bar=document.createElement("div");bar.id="maint-bar";bar.className="maint-bar";bar.setAttribute("role","status");document.body.insertBefore(bar,document.body.firstChild);}
  var dur=Math.max(14,Math.round(t.length*0.22));
  bar.innerHTML='<span class="mb-tag"><i></i>LIVE · MAINTENANCE</span><div class="mb-track"><div class="mb-move" style="animation-duration:'+dur+'s"><span>'+esc(t)+'</span><span>'+esc(t)+'</span></div></div>';
  document.documentElement.classList.add("has-maint");
}
function cache(m){try{localStorage.setItem("frz_maint",JSON.stringify(m));}catch(e){}}
async function ask(u){
  var c=new AbortController(),to=setTimeout(function(){c.abort();},8000);
  try{var r=await fetch(u,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"publicMaintenance"}),redirect:"follow",signal:c.signal});
    var j=JSON.parse(await r.text()); return j&&j.ok&&j.maintenance?j.maintenance:null;}catch(e){return null;}finally{clearTimeout(to);}
}
async function poll(){var l=urls();for(var i=0;i<l.length;i++){var m=await ask(l[i]);if(m){cache(m);show(m);return;}}}
function start(){try{var c=JSON.parse(g("frz_maint")||"null");if(c)show(c);}catch(e){} poll(); setInterval(poll,30000);
  document.addEventListener("visibilitychange",function(){if(!document.hidden)poll();}); window.addEventListener("online",poll);}
window.frzMaint={apply:function(m){cache(m);show(m);},refresh:poll};
if(document.body)start();else document.addEventListener("DOMContentLoaded",start);
})();
