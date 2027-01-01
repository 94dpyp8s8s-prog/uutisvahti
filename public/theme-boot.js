"use strict";
try{
 const t=localStorage.getItem("uutisvahti-theme-v1")||"system";
 document.documentElement.dataset.theme=t==="dark"?"dark":t==="light"?"light":window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
}catch{document.documentElement.dataset.theme=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}
