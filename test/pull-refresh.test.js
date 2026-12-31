"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const cheerio=require("cheerio");
const root=path.join(__dirname,"..");
const {pullDistance,eligibleTarget,installPullRefresh,TRIGGER_PX}=require("../public/pull-refresh");
const html=fs.readFileSync(path.join(root,"public/index.html"),"utf8");
const app=fs.readFileSync(path.join(root,"public/app.js"),"utf8");
const css=fs.readFileSync(path.join(root,"public/styles.css"),"utf8");

function harness(){
 const handlers=new Map();
 const document={
   body:{classList:{contains:()=>false}},
   addEventListener(type,callback){handlers.set(type,callback);},
   removeEventListener(type){handlers.delete(type);}
 };
 const state=new Set(),styles={};
 const indicator={
   style:{setProperty(key,value){styles[key]=value;}},
   classList:{add(key){state.add(key);},remove(key){state.delete(key);},
     toggle(key,active){if(active)state.add(key);else state.delete(key);}},
   querySelector(){return label;}
 };
 const label={textContent:""};
 const window={scrollY:0};
 return {handlers,indicator,document,window,state,styles,label};
}
function allowedTarget(){
 return {closest(){return null;}};
}
function excludedTarget(){
 return {closest(){return {id:"news-map"};}};
}
function touch(x,y,target=allowedTarget()){
 let prevented=false;
 return {
   target,touches:[{clientX:x,clientY:y}],cancelable:true,
   preventDefault(){prevented=true;},
   get prevented(){return prevented;}
 };
}
test("downward vertical gesture is detected without hijacking normal sideways scrolling",()=>{
 assert.ok(pullDistance(0,200)>=TRIGGER_PX);
 assert.equal(pullDistance(150,10),0);
 assert.equal(pullDistance(0,-50),0);
 assert.ok(Math.abs(pullDistance(0,100)-55)<0.001);
});
test("no refresh when user scrolls inside a map, dialog or other excluded controls",async()=>{
 const h=harness();let called=0;
 installPullRefresh({onRefresh:async()=>{called++;},indicator:h.indicator,document:h.document,window:h.window});
 h.handlers.get("touchstart")(touch(0,0,excludedTarget()));
 h.handlers.get("touchmove")(touch(0,200));
 await h.handlers.get("touchend")();
 assert.equal(called,0);
 h.window.scrollY=10;
 h.handlers.get("touchstart")(touch(0,0));
 h.handlers.get("touchmove")(touch(0,250));
 await h.handlers.get("touchend")();
 assert.equal(called,0);
});
test("short pull cancels without refreshing",async()=>{
 const h=harness();let count=0;
 installPullRefresh({onRefresh:async()=>{count++;},indicator:h.indicator,document:h.document,window:h.window});
 h.handlers.get("touchstart")(touch(0,0));
 const move=touch(0,55);
 h.handlers.get("touchmove")(move);
 assert.equal(move.prevented,true);
 await h.handlers.get("touchend")();
 assert.equal(count,0);
 assert.equal(h.state.has("is-pulling"),false);
});
test("pull past threshold updates exactly once and resets progress",async()=>{
 const h=harness();
 let resolveJob,calls=0;
 const job=new Promise(resolve=>{resolveJob=resolve;});
 installPullRefresh({onRefresh:()=>{calls++;return job;},indicator:h.indicator,document:h.document,window:h.window});
 h.handlers.get("touchstart")(touch(0,0));
 h.handlers.get("touchmove")(touch(0,170));
 assert.equal(h.state.has("is-ready"),true);
 assert.equal(h.label.textContent,"Vapauta päivittääksesi");
 const end=h.handlers.get("touchend")();
 assert.equal(h.state.has("is-refreshing"),true);
 h.handlers.get("touchstart")(touch(0,0));
 h.handlers.get("touchmove")(touch(0,220));
 await h.handlers.get("touchend")();
 assert.equal(calls,1);
 resolveJob();await end;
 assert.equal(h.state.has("is-refreshing"),false);
 assert.equal(h.label.textContent,"Vedä alas päivittääksesi");
});
test("gesture listener cleanup prevents duplicate handlers",()=>{
 const h=harness();
 const cleanup=installPullRefresh({onRefresh:async()=>{},indicator:h.indicator,document:h.document,window:h.window});
 assert.equal(h.handlers.size,4);
 cleanup();
 assert.equal(h.handlers.size,0);
});
test("pull gesture keeps guarded refresh without a header refresh button",()=>{
 assert.ok(app.includes("function refreshNow()"));
 assert.ok(app.includes("if(manualRefreshPromise)return manualRefreshPromise"));
 assert.ok(app.includes('window.UutisvahtiPullRefresh.installPullRefresh({'));
 assert.ok(app.includes("onRefresh:refreshNow"));
 assert.ok(!app.includes('$("refresh")'));
 assert.ok(!html.includes('id="refresh"'));
 assert.ok(css.includes("@media(prefers-reduced-motion:reduce)"));
 assert.ok(css.includes(".pull-refresh-indicator.is-refreshing"));
 const $=cheerio.load(html);
 assert.equal($("#pull-refresh-indicator").length,1);
 assert.equal($('script[src^="/pull-refresh.js"]').length,1);
 assert.ok($('script[src^="/pull-refresh.js"]').index()<$('script[src^="/app.js"]').index());
});
