"use strict";
/* Pull-to-refresh for touch devices. No gesture is captured from the map,
   settings drawer, inputs or nested scrollable controls. */
(function(root){
  const TRIGGER_PX=76,MAX_PULL_PX=125;
  function eligibleTarget(target){
    if(!target||typeof target.closest!=="function")return false;
    return !target.closest(
      "#news-map, .leaflet-container, .settings-panel, .settings-overlay,"+
      " input, select, textarea, button, a, [contenteditable], [role='dialog'],"+
      " .map-nearby, .map-results, .feed-manager, .settings-content-group"
    );
  }
  function pullDistance(deltaX,deltaY){
    if(deltaY<=0||Math.abs(deltaX)>deltaY*.65)return 0;
    return Math.min(MAX_PULL_PX,deltaY*.55);
  }
  function installPullRefresh({onRefresh,indicator,document:doc=root.document,window:win=root}){
    if(!doc||!win||typeof onRefresh!=="function"||!indicator)return ()=>{};
    let startX=0,startY=0,pull=0,tracking=false,refreshing=false;
    const label=indicator.querySelector(".pull-refresh-label");
    function reset(){
      tracking=false;pull=0;
      indicator.style.setProperty("--pull-distance","0px");
      indicator.classList.remove("is-pulling","is-ready");
      if(!refreshing)indicator.classList.remove("is-refreshing");
    }
    function onStart(event){
      reset();
      if(refreshing||doc.body.classList.contains("settings-visible")||
         !eligibleTarget(event.target)||win.scrollY>2||event.touches?.length!==1)return;
      const touch=event.touches[0];
      startX=touch.clientX;startY=touch.clientY;tracking=true;
    }
    function onMove(event){
      if(!tracking||refreshing)return;
      if(event.touches?.length!==1){reset();return;}
      if(win.scrollY>2){reset();return;}
      const touch=event.touches[0];
      pull=pullDistance(touch.clientX-startX,touch.clientY-startY);
      if(!pull)return;
      // Only cancel native overscroll once this has been identified as a
      // deliberate downward gesture at the very top of the document.
      if(pull>8&&event.cancelable)event.preventDefault();
      indicator.style.setProperty("--pull-distance",Math.round(pull)+"px");
      indicator.classList.add("is-pulling");
      indicator.classList.toggle("is-ready",pull>=TRIGGER_PX);
      if(label)label.textContent=pull>=TRIGGER_PX?"Vapauta päivittääksesi":"Vedä alas päivittääksesi";
    }
    async function onEnd(){
      if(!tracking)return;
      const ready=pull>=TRIGGER_PX;
      reset();
      if(!ready||refreshing)return;
      refreshing=true;
      indicator.classList.add("is-refreshing");
      if(label)label.textContent="Päivitetään uutisia…";
      try{await onRefresh();}
      finally{
        refreshing=false;
        indicator.classList.remove("is-refreshing");
        if(label)label.textContent="Vedä alas päivittääksesi";
      }
    }
    doc.addEventListener("touchstart",onStart,{passive:true});
    doc.addEventListener("touchmove",onMove,{passive:false});
    doc.addEventListener("touchend",onEnd,{passive:true});
    doc.addEventListener("touchcancel",reset,{passive:true});
    return ()=>{
      doc.removeEventListener("touchstart",onStart);
      doc.removeEventListener("touchmove",onMove);
      doc.removeEventListener("touchend",onEnd);
      doc.removeEventListener("touchcancel",reset);
      reset();
    };
  }
  const api={installPullRefresh,pullDistance,eligibleTarget,TRIGGER_PX};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root&&root.document)root.UutisvahtiPullRefresh=api;
})(typeof window!=="undefined"?window:globalThis);
