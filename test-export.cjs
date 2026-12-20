'use strict';
// Run with Node.js for development-only verification. The app itself needs no Node.js.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const exportAPI=require('./web/exports.js');
const template=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'web/pptx-template.js'),'utf8')+'\nCLARITY_PPTX_TEMPLATE');
const map={title:'Visual troubleshooting • café & test',width:820,height:510,
 nodes:[
 {id:'a',index:2,title:'Observe symptom',notes:'Evidence from logs',shape:'start',x:40,y:100,w:195,h:86,fill:'#f8e9e9',stroke:'#ac6c70'},
 {id:'b',index:3,title:'Investigate & identify',shape:'decision',x:310,y:100,w:195,h:86,fill:'#fbf1da',stroke:'#b28732'},
 {id:'c',index:4,title:'Verify solution',shape:'card',x:580,y:100,w:195,h:86,fill:'#e9f3e9',stroke:'#54866a'},
 {id:'d',index:5,title:'More evidence',shape:'process',x:310,y:330,w:195,h:86,fill:'#e6eff9',stroke:'#527ca9'}],
 edges:[
 {id:'e1',from:'a',to:'b',x1:235,y1:143,x2:310,y2:143,cx:272,cy:143,label:'',direction:'arrow'},
 {id:'e2',from:'b',to:'c',x1:505,y1:143,x2:580,y2:143,cx:542,cy:143,label:'Yes',direction:'arrow'},
 {id:'e3',from:'b',to:'d',x1:407.5,y1:186,x2:407.5,y2:330,cx:407.5,cy:258,label:'No',direction:'arrow'}]};
function unpackStore(z){
 const b=Buffer.from(z),parts={};let i=0;
 while(b.readUInt32LE(i)===0x04034b50){const size=b.readUInt32LE(i+18),nl=b.readUInt16LE(i+26),xl=b.readUInt16LE(i+28),name=b.subarray(i+30,i+30+nl).toString('utf8'),start=i+30+nl+xl;parts[name]=b.subarray(start,start+size).toString('utf8');i=start+size;}
 assert.equal(b.readUInt32LE(i),0x02014b50);return parts;
}
const p=exportAPI.pptx(map,template),v=exportAPI.vsdx(map),pfiles=unpackStore(p),vfiles=unpackStore(v);
assert.ok(pfiles['ppt/slides/slide1.xml'].includes('Investigate &amp; identify'));
assert.ok(pfiles['ppt/slides/slide1.xml'].includes('p:cxnSp'));
assert.ok(vfiles['visio/pages/page1.xml'].includes('Visual troubleshooting'));
assert.ok(vfiles['visio/pages/page1.xml'].includes('<Connects>'));
assert.ok(vfiles['visio/pages/page1.xml'].includes('Investigate &amp; identify'));
assert.ok(vfiles['[Content_Types].xml'].includes('application/vnd.ms-visio.page+xml'));
if(process.argv[2]){fs.mkdirSync(process.argv[2],{recursive:true});fs.writeFileSync(path.join(process.argv[2],'test.pptx'),p);fs.writeFileSync(path.join(process.argv[2],'test.vsdx'),v);}
console.log('PASS: ZIP file generation, Office document parts, native connectors and escaped Unicode/XML.');
