"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const crypto=require("node:crypto");

function appHarness(){
  const routes=new Map(),middleware=[];
  const app={
    use(_route,fn){middleware.push(fn);},
    get(route,...handlers){routes.set("GET "+route,handlers);}
  };
  const mod={exports:{}};
  const source=fs.readFileSync(path.join(__dirname,"..","admin.js"),"utf8");
  const context={module:mod,process:{env:{
    ADMIN_PASSWORD:"integration-test-password-abcdef"
  }},Buffer,Date,console,
  require(name){
    if(name==="node:crypto")return crypto;
    throw Error("Unexpected module: "+name);
  }};
  vm.runInNewContext(source,context,{filename:"admin.js"});
  mod.exports.installAdmin(app,()=>({views:3,articles:5,since:Date.now()}));
  function request(headers={}){
    const req={ip:"127.0.0.1",headers,get(name){return headers[name.toLowerCase()]||"";}};
    const res={
      statusCode:200,html:"",headers:{},
      status(code){this.statusCode=code;return this;},
      set(name,value){
        if(typeof name==="object")Object.assign(this.headers,name);
        else this.headers[name]=value;
        return this;
      },
      send(body){this.html=body;return this;}
    };
    const handlers=routes.get("GET /admin");
    assert.ok(handlers);
    let at=0;
    function next(){if(at<handlers.length)handlers[at++](req,res,next);}
    middleware.forEach(fn=>fn(req,res,()=>{}));
    next();
    return res;
  }
  return request;
}
const auth=(user,password)=>({
  authorization:"Basic "+Buffer.from(user+":"+password).toString("base64")
});

test("unauthenticated admin requires browser Basic authentication",()=>{
  const send=appHarness(),response=send();
  assert.equal(response.statusCode,401);
  assert.match(response.headers["WWW-Authenticate"],/^Basic realm=/);
  assert.doesNotMatch(response.html,/Sivun lataukset tämän palvelinkäynnistyksen jälkeen/);
});
test("correct Render password opens administration without visitor tracking",()=>{
  const send=appHarness();
  const response=send(auth("admin","integration-test-password-abcdef"));
  assert.equal(response.statusCode,200);
  assert.match(response.html,/Uutisvahti · ylläpito/);
  assert.match(response.html,/Kävijöitä ei lasketa eikä seurata/);
  assert.doesNotMatch(response.html,/Cloudflare Web Analytics|Sivun lataukset/);
});
test("incorrect password or username is rejected",()=>{
  const send=appHarness();
  assert.equal(send(auth("admin","wrong-password")).statusCode,401);
  assert.equal(send(auth("other","integration-test-password-abcdef")).statusCode,401);
});
test("authentication succeeds in repeated requests without session cookies",()=>{
  const send=appHarness();
  const login=auth("admin","integration-test-password-abcdef");
  assert.equal(send(login).statusCode,200);
  assert.equal(send(login).statusCode,200);
});
