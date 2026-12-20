'use strict';
// Standalone smoke tests for data model, templates and JSON backup validation.
// Run with Node.js if available (not required to build or run the app).
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const crypto=require('node:crypto').webcrypto;
const src=fs.readFileSync(require('node:path').join(__dirname,'web/app.js'),'utf8');
const model=src.slice(0,src.indexOf('function status('));
const ctx=vm.createContext({crypto,document:{getElementById:()=>({})},console});
vm.runInContext(model+`
globalThis.testApi={makeBoard,defaultWorkspace,validate,types,palette};
`,ctx);
const {makeBoard,defaultWorkspace,validate,types}=ctx.testApi;
const defaults=defaultWorkspace();
assert.equal(validate(defaults),true);
assert.equal(defaults.boards[0].nodes.length,5);
const expected={mind:5,flow:6,root:9,causes:7,troubleshoot:8,blank:0};
for(const key of Object.keys(types)){
 const b=makeBoard(key,'Test '+key);
 assert.equal(b.nodes.length,expected[key]);
 assert.equal(validate({version:1,theme:'light',active:b.id,boards:[b]}),true,key);
 const ids=new Set(b.nodes.map(n=>n.id));
 assert.equal(ids.size,b.nodes.length);
 for(const e of b.edges){assert.ok(ids.has(e.from));assert.ok(ids.has(e.to));}
}
const copy=JSON.parse(JSON.stringify(defaults));
assert.equal(validate(copy),true);
copy.boards[0].edges[0].from='nonexistent';
assert.equal(validate(copy),false);
assert.equal(validate({version:2,boards:[],theme:'light'}),false);
console.log('PASS: six board templates, node/edge integrity, JSON round trip, and invalid backup rejection.');
