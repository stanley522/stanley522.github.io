/* 滿版：第一次碰螢幕時把網頁切成全螢幕（藏掉網址列），從主畫面開的 app 本來就是全螢幕 */
(function(){
  if(window.__fsShim)return;window.__fsShim=1;
  var app=window.matchMedia&&matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  if(app||/[?&]nofs=1/.test(location.search))return;
  var d=document.documentElement,req=d.requestFullscreen||d.webkitRequestFullscreen;
  if(!req)return;
  function go(){
    if(document.fullscreenElement||document.webkitFullscreenElement)return;
    try{var p=req.call(d,{navigationUI:'hide'});if(p&&p.catch)p.catch(function(){});}catch(e){}
  }
  ['pointerup','touchend','click','keydown'].forEach(function(t){addEventListener(t,go,{capture:true,passive:true});});
})();
