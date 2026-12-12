/* FRZ v77: turns web, page, email and phone text into links; also adds the "Insert link" tool in Central Control. */
(function(){
var esc=function(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});};
function href(v){v=String(v).trim();
  if(/^(https?:\/\/|mailto:|tel:)/i.test(v)||/^#[\w-]*$/.test(v)||/^(index|privacy)\.html(#[\w-]*)?$/i.test(v))return v;
  if(/^[^\s@\/]+@[^\s@\/]+\.[a-z]{2,}$/i.test(v))return "mailto:"+v;
  if(/^\+?[\d\s()-]{6,}$/.test(v))return "tel:"+v.replace(/[^\d+]/g,"");
  if(/^([a-z0-9-]+\.)+[a-z]{2,}([\/?#]\S*)?$/i.test(v))return "https://"+v;
  return "";}
function a(label,h){return '<a href="'+esc(h)+'"'+(/^https?:/i.test(h)?' target="_blank" rel="noopener"':'')+'>'+esc(label)+'</a>';}
window.frzLink=function(text){
  var re=/\[([^\]\n]+)\]\(([^)\n]+)\)|(https?:\/\/[^\s<]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|cd|bd|info|io)\b(?:\/[^\s]*)?|\b(?:index|privacy)\.html\b|\+880[\d -]{6,}\d|\b09\d{9}\b)/gi;
  var s=String(text||"").replace(/Facebook:\s*FRZ IT Solutions(?:\s+Facebook)?(?![\w\/])/gi,"Facebook: https://facebook.com/frzitsolutions/"),out="",last=0,m;
  while((m=re.exec(s))){out+=esc(s.slice(last,m.index));
    if(m[1]){var h=href(m[2]);out+=h?a(m[1],h):esc(m[0]);}
    else{var v=m[3].replace(/[.,;:)]+$/,""),u=href(v);out+=(u?a(v,u):esc(v))+esc(m[3].slice(v.length));}
    last=re.lastIndex;}
  return out+esc(s.slice(last));};
document.addEventListener("DOMContentLoaded",function(){
  var pane=document.getElementById("content-admin");if(!pane)return;
  var box=document.createElement("div");box.id="frz-linktool";
  box.innerHTML='<b>🔗 Add a link</b><small>Click inside an FAQ answer or the Privacy text, fill both boxes, then press Insert.</small><input id="lk-text" placeholder="Words to show, e.g. Career page"><input id="lk-url" placeholder="#careers, privacy.html, website, email or phone"><button type="button" class="btn" id="lk-add">Insert link</button><small id="lk-msg" role="status"></small>';
  pane.insertBefore(box,pane.firstChild);
  var target=null;pane.addEventListener("focusin",function(e){if(e.target.tagName==="TEXTAREA")target=e.target;});
  document.getElementById("lk-add").onclick=function(){
    var t=document.getElementById("lk-text").value.trim().replace(/[\[\]]/g,""),u=document.getElementById("lk-url").value.trim(),m=document.getElementById("lk-msg");
    if(!target||!target.isConnected){m.textContent="Click inside an answer or the Privacy text first.";return;}
    if(!t||!href(u)){m.textContent="Enter the words and a valid link.";return;}
    target.setRangeText("["+t+"]("+u.replace(/\)/g,"%29")+")",target.selectionStart,target.selectionEnd,"end");
    target.dispatchEvent(new Event("input",{bubbles:true}));m.textContent="Added. Now press Save & publish.";};
});
})();

/* v91: site size (from Central Control) + one-line copyright */
(function(){
function fit(){document.querySelectorAll("footer .copyright,#home .tagline").forEach(function(el){el.style.removeProperty("font-size");
 var n=parseFloat(getComputedStyle(el).fontSize);while(el.scrollWidth>el.clientWidth&&n>6){n-=.5;el.style.setProperty("font-size",n+"px","important");}});}
window.frzFontScale=function(v){v=Math.min(130,Math.max(80,parseInt(v,10)||100));
 document.documentElement.style.setProperty("--frz-fs",v/100);try{localStorage.setItem("frz_fs",v);}catch(e){}setTimeout(fit,60);};
var saved=100;try{saved=localStorage.getItem("frz_fs")||100;}catch(e){}window.frzFontScale(saved);
window.frzFitCopyright=fit;addEventListener("resize",fit);addEventListener("load",fit);
document.addEventListener("DOMContentLoaded",function(){fit();if(document.fonts)document.fonts.ready.then(fit);});
})();
