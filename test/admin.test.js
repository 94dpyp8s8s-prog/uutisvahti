"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const crypto=require("node:crypto");

function appHarness(){
  const routes=new Map();
  const app={
    use(){},
    get(route,fn){routes.set("GET "+route,fn);},
    post(route,fn){routes.set("POST "+route,fn);}
  };
  const mod={exports:{}};
  const source=fs.readFileSync(path.join(__dirname,"..","admin.js"),"utf8");
  const context={module:mod,process:{env:{
    ADMIN_PASSWORD:"integration-test-password-abcdef",
    ADMIN_SESSION_SECRET:"integration-test-only-very-long-secret-0123456789"
  }},Buffer,Date,URL,console,
  require(name){
    if(name==="node:crypto")return crypto;
    if(name==="express")return {urlencoded(){return (_req,_res,next)=>next();}};
    throw Error("Unexpected module: "+name);
  }};
  vm.runInNewContext(source,context,{filename:"admin.js"});
  mod.exports.installAdmin(app,()=>({views:3,articles:5,since:Date.now()}));
  function request(method,route,headers={},body={}){
    const req={body,ip:"127.0.0.1",query:{},headers:{},get(name){return headers[name.toLowerCase()]||"";}};
    const res={
      statusCode:200,html:"",redirectTo:null,cookies:[],
      status(code){this.statusCode=code;return this;},
      send(body){this.html=body;return this;},
      redirect(code,destination){this.statusCode=code;this.redirectTo=destination;return this;},
      cookie(name,value,opts){this.cookies.push({name,value,opts});},
      clearCookie(){}
    };
    const handler=routes.get(method+" "+route);
    assert.ok(handler,"handler exists: "+route);
    handler(req,res);
    return res;
  }
  return request;
}
function tokenFrom(html){
  return html.match(/name="csrf" value="([^"]+)"/)?.[1];
}
test("login works with no Origin header and an authentic form token",()=>{
  const send=appHarness();
  const token=tokenFrom(send("GET","/admin").html);
  assert.ok(token);
  const r=send("POST","/admin/login",{}, {csrf:token,password:"integration-test-password-abcdef"});
  assert.equal(r.redirectTo,"/admin");
  assert.equal(r.cookies[0].name,"uv_admin_session");
});
test("opaque Origin from Safari is allowed only with a valid token",()=>{
  const send=appHarness();
  const token=tokenFrom(send("GET","/admin").html);
  const r=send("POST","/admin/login",{"origin":"null","sec-fetch-site":"none"},{csrf:token,password:"integration-test-password-abcdef"});
  assert.equal(r.redirectTo,"/admin");
});
test("foreign sites and invalid tokens are rejected",()=>{
  const send=appHarness();
  const token=tokenFrom(send("GET","/admin").html);
  const origin="https://uutisvahti.onrender.com";
  assert.equal(send("POST","/admin/login",{"origin":"https://attacker.example", "host":"uutisvahti.onrender.com"},{csrf:token,password:"integration-test-password-abcdef"}).statusCode,403);
  assert.equal(send("POST","/admin/login",{"origin":origin,"host":"uutisvahti.onrender.com","sec-fetch-site":"cross-site"},{csrf:token,password:"integration-test-password-abcdef"}).statusCode,403);
  assert.equal(send("POST","/admin/login",{"origin":origin,"host":"uutisvahti.onrender.com"},{csrf:"invalid",password:"integration-test-password-abcdef"}).statusCode,403);
  assert.equal(send("POST","/admin/login",{"origin":origin,"host":"uutisvahti.onrender.com"},{csrf:token,password:"integration-test-password-abcdef"}).redirectTo,"/admin");
});
