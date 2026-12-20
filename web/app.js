'use strict';
const $ = id => document.getElementById(id);
const svgNS = 'http://www.w3.org/2000/svg';
const clone = x => JSON.parse(JSON.stringify(x));
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2);
const palette = {
 sage:{name:'Sage',bg:'#e9f3e9',border:'#a8c5ae',accent:'#54866a'},
 blue:{name:'Blue',bg:'#e6eff9',border:'#acc2dc',accent:'#527ca9'},
 violet:{name:'Lavender',bg:'#f0edf8',border:'#c5bbdf',accent:'#8574ac'},
 amber:{name:'Amber',bg:'#fbf1da',border:'#ddc68e',accent:'#b28732'},
 rose:{name:'Rose',bg:'#f8e9e9',border:'#ddaeae',accent:'#ac6c70'},
 gray:{name:'Stone',bg:'#f5f5f3',border:'#c7cec8',accent:'#7f8b82'}
};
const types = {
 mind:{name:'Mind map',glyph:'✳',desc:'Explore ideas around a central thought.'},
 flow:{name:'Flowchart',glyph:'⇢',desc:'Break a process into ordered steps.'},
 root:{name:'Root cause · 5 Whys',glyph:'◎',desc:'Trace a problem back to its underlying cause.'},
 causes:{name:'Cause map',glyph:'⋔',desc:'Explore multiple possible contributing factors.'},
 troubleshoot:{name:'Troubleshooting',glyph:'⚙',desc:'Organize symptoms, tests, evidence and fixes.'},
 blank:{name:'Blank canvas',glyph:'□',desc:'Build your own structure from scratch.'}
};
let workspace, board, selection=null, edgeSelection=null, connectFrom=null, connectMode=false, tab='details', template='mind';
let view={x:0,y:0,z:1}, pointer=null, history=[], future=[], lastNodeClick=0;
let token='', dirty=false, saveTimer, toastTimer, saveInFlight=false, revision=0, loadFailed=false;
const canvas=$('canvas'), world=$('world'), nodes=$('nodes'), edges=$('edges');
function elem(tag, cls, value) { const e=document.createElement(tag); if(cls)e.className=cls; if(value!==undefined)e.textContent=value; return e; }
function svg(tag, attrs) {const e=document.createElementNS(svgNS,tag); for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;}
function node(title,x,y,color='sage',shape='card',notes='') {return {id:uid(),title,x,y,color,shape,status:'open',notes};}
function link(a,b,label='',direction='arrow'){return {id:uid(),from:a.id||a,to:b.id||b,label,direction};}
function makeBoard(type,name) {
 const b={id:uid(),type,title:name||types[type].name,nodes:[],edges:[],tasks:[],ideas:[]};
 const put=(...args)=>{const n=node(...args);b.nodes.push(n);return n;};
 const join=(a,c,label='',direction='arrow')=>b.edges.push(link(a,c,label,direction));
 const task=text=>b.tasks.push({id:uid(),text,done:false});
 if(type==='mind') {
   const c=put('Main idea',315,190,'sage','start','Write the central thought you want to explore.');
   const a=put('What I know',20,30,'blue'),d=put('Questions',610,30,'violet'),e=put('Possible options',20,350,'amber'),f=put('Next steps',610,350,'sage');
   for(const n of [a,d,e,f])join(c,n,'','line');
   task('Write the main idea');task('Break it into smaller thoughts');task('Choose one next step');
 } else if(type==='flow') {
   const a=put('Start',0,40,'sage','start'),b1=put('Action / step',260,40,'blue','process'),c=put('Decision?',520,40,'amber','decision'),d=put('Next step',520,240,'blue','process'),e=put('Review / revise',260,240,'violet','process'),f=put('Finish',520,390,'sage','start');
   join(a,b1);join(b1,c);join(c,d,'Yes');join(c,e,'No');join(d,f);
 } else if(type==='root') {
   const p=put('Problem statement',0,30,'rose','card','Describe the observable problem without assigning blame.');
   let prev=p;
   const positions=[[260,30],[520,30],[520,220],[260,220],[0,220]];
   for(let i=1;i<=5;i++){const n=put('Why '+i+'?',...positions[i-1],i===5?'amber':'blue','card','Record a possible cause and the evidence supporting it.');join(prev,n,'Why?');prev=n;}
   const cause=put('Validated root cause',0,410,'sage','card','Validate against evidence. There may be multiple root causes.');
   const fix=put('Corrective action',260,410,'sage'),verify=put('Verify effectiveness',520,410,'violet');
   join(prev,cause);join(cause,fix);join(fix,verify);task('Describe the problem');task('Collect evidence');task('Validate suspected causes');task('Test the corrective action');
 } else if(type==='causes') {
   const p=put('Observed problem',330,200,'rose','start');
   ['People','Process','Equipment','Environment','Materials','Measurement'].forEach((label,i)=>{
    const n=put(label,i<3?10:650,20+(i%3)*180,['blue','amber','violet'][i%3]);join(n,p,'','arrow');
   });task('Identify contributing factors');task('Separate assumptions from evidence');task('Validate the causes');
 } else if(type==='troubleshoot') {
   const a=put('Observed symptom',0,150,'rose','start'),b1=put('Known facts',250,20,'blue'),c=put('Possible causes',250,270,'amber'),d=put('Test / collect evidence',500,150,'violet','process'),e=put('Cause confirmed?',750,150,'amber','decision'),f=put('Implement fix',750,350,'sage','process'),g=put('Reassess hypotheses',500,350,'blue'),h=put('Verify & document',750,500,'sage','start');
   join(a,b1);join(a,c);join(b1,d);join(c,d);join(d,e);join(e,f,'Yes');join(e,g,'No');join(f,h);
   task('Define the symptom and affected scope');task('Check the last known change');task('Test one hypothesis at a time');task('Validate restoration and document findings');
 }
 return b;
}
function defaultWorkspace(){const b=makeBoard('mind','My thoughts');return {version:1,active:b.id,theme:'light',boards:[b]};}
function isStr(v,max=20000){return typeof v==='string'&&v.length<=max;}
function validate(w){
 if(!w||w.version!==1||!Array.isArray(w.boards)||w.boards.length>1000)return false;
 const ids=new Set();
 for(const b of w.boards){
  if(!b||!isStr(b.id,100)||ids.has(b.id)||!types[b.type]||!Object.hasOwn(types,b.type)||!isStr(b.title,100)||!Array.isArray(b.nodes)||!Array.isArray(b.edges)||!Array.isArray(b.tasks)||!Array.isArray(b.ideas)||b.nodes.length>3000||b.edges.length>6000||b.tasks.length>5000||b.ideas.length>5000)return false;
  ids.add(b.id);const ns=new Set(), es=new Set();
  for(const n of b.nodes){if(!n||!isStr(n.id,100)||ns.has(n.id)||!isStr(n.title,180)||!isStr(n.notes)||!Number.isFinite(n.x)||!Number.isFinite(n.y)||Math.abs(n.x)>1000000||Math.abs(n.y)>1000000||!Object.hasOwn(palette,n.color)||!['card','start','decision','process'].includes(n.shape)||!['open','progress','done'].includes(n.status))return false;ns.add(n.id);}
  for(const e of b.edges){if(!e||!isStr(e.id,100)||es.has(e.id)||!ns.has(e.from)||!ns.has(e.to)||!isStr(e.label,80)||!['arrow','line'].includes(e.direction))return false;es.add(e.id);}
  for(const list of [b.tasks,b.ideas]){const ls=new Set();for(const item of list){if(!item||!isStr(item.id,100)||ls.has(item.id)||!isStr(item.text,250)||(list===b.tasks&&typeof item.done!=='boolean'))return false;ls.add(item.id);}}
 }
 return w.theme==='light'||w.theme==='dark';
}
function status(msg){$('saveStatus').textContent=msg;}
function notify(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2800);}
function queueSave(){
 if(loadFailed){status('Save disabled · export backup');return;}
 revision++;dirty=true;status('Saving…');clearTimeout(saveTimer);saveTimer=setTimeout(save,350);
}
async function save(){
 if(!dirty||saveInFlight||loadFailed)return;saveInFlight=true;const r=revision;const payload=JSON.stringify(workspace);
 try{
  const res=await fetch('/api/workspace',{method:'PUT',headers:{'X-Clarity-Token':token,'Content-Type':'application/json'},body:payload,keepalive:payload.length<50000});
  if(!res.ok)throw Error('HTTP '+res.status);
  if(r===revision){dirty=false;status('Saved locally');}
 }catch(err){status('Save failed · retrying');console.warn(err);}
 finally{saveInFlight=false;if(dirty){clearTimeout(saveTimer);saveTimer=setTimeout(save,1500);}}
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
function checkpoint(){history.push(clone(workspace));if(history.length>55)history.shift();future=[];buttons();}
function change(fn,render=true){checkpoint();fn();queueSave();if(render)renderAll();}
function restore(w){workspace=w;board=workspace.boards.find(b=>b.id===workspace.active)||workspace.boards[0];if(!board){board=makeBoard('blank','Untitled board');workspace.boards.push(board);workspace.active=board.id;}selection=board.nodes.some(n=>n.id===selection)?selection:null;edgeSelection=null;connectMode=false;connectFrom=null;queueSave();renderAll();}
function undo(){if(!history.length)return;future.push(clone(workspace));restore(history.pop());}
function redo(){if(!future.length)return;history.push(clone(workspace));restore(future.pop());}
function selected(){return board.nodes.find(n=>n.id===selection);}
function selectedEdge(){return board.edges.find(e=>e.id===edgeSelection);}
function selectNode(id,show=true){selection=id;edgeSelection=null;if(show)showTab('details');renderGraph();renderPanel();buttons();}
function selectEdge(id){selection=null;edgeSelection=id;showTab('details');renderGraph();renderPanel();buttons();}
function deselect(){selection=null;edgeSelection=null;renderGraph();renderPanel();buttons();}
function switchBoard(id){board=workspace.boards.find(b=>b.id===id);workspace.active=id;selection=edgeSelection=connectFrom=null;connectMode=false;queueSave();renderAll();requestAnimationFrame(fit);}
function renderBoards(){
 $('boards').replaceChildren();$('boardCount').textContent=workspace.boards.length;
 for(const b of workspace.boards){const btn=elem('button','board-item'+(b.id===board.id?' active':''));btn.setAttribute('aria-current',b.id===board.id?'page':'false');const glyph=elem('span','glyph',types[b.type].glyph),txt=elem('div');txt.append(elem('strong','',b.title||'Untitled board'),elem('small','',types[b.type].name));btn.append(glyph,txt);btn.onclick=()=>switchBoard(b.id);$('boards').append(btn);}
 $('boardTitle').value=board.title;$('modeLabel').textContent=types[board.type].name.toUpperCase();
}
function updateTransform(){world.style.transform='translate('+view.x+'px,'+view.y+'px) scale('+view.z+')';$('zoomLabel').textContent=Math.round(view.z*100)+'%';canvas.style.backgroundPosition=view.x+'px '+view.y+'px';}
function bounds(n){const d=document.getElementById('n-'+n.id);return {x:n.x,y:n.y,w:d?d.offsetWidth:196,h:d?d.offsetHeight:86};}
function pathInfo(a,b){
 const A=bounds(a),B=bounds(b),ax=A.x+A.w/2,ay=A.y+A.h/2,bx=B.x+B.w/2,by=B.y+B.h/2;
 let x1,y1,x2,y2,c1x,c1y,c2x,c2y;
 if(Math.abs(bx-ax)>Math.abs(by-ay)*1.0){
   const dir=bx>=ax?1:-1;x1=ax+dir*A.w/2;y1=ay;x2=bx-dir*B.w/2;y2=by;const d=Math.max(35,Math.abs(x2-x1)*.5);c1x=x1+dir*d;c1y=y1;c2x=x2-dir*d;c2y=y2;
 } else {
   const dir=by>=ay?1:-1;x1=ax;y1=ay+dir*A.h/2;x2=bx;y2=by-dir*B.h/2;const d=Math.max(35,Math.abs(y2-y1)*.5);c1x=x1;c1y=y1+dir*d;c2x=x2;c2y=y2-dir*d;
 }
 return {d:'M '+x1+' '+y1+' C '+c1x+' '+c1y+' '+c2x+' '+c2y+' '+x2+' '+y2,cx:(x1+3*c1x+3*c2x+x2)/8,cy:(y1+3*c1y+3*c2y+y2)/8};
}
function arrowDefs(){const defs=svg('defs',{}),marker=svg('marker',{id:'arrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:6,markerHeight:6,orient:'auto-start-reverse'});marker.append(svg('path',{d:'M0 0 L10 5 L0 10Z',fill:'#729182'}));defs.append(marker);return defs;}
function renderEdges(){
 edges.replaceChildren(arrowDefs());
 for(const e of board.edges){const a=board.nodes.find(n=>n.id===e.from),b=board.nodes.find(n=>n.id===e.to);if(!a||!b)continue;const p=pathInfo(a,b);
  const line=svg('path',{d:p.d,class:'edge-line'+(e.id===edgeSelection?' selected':'')});if(e.direction==='arrow')line.setAttribute('marker-end','url(#arrow)');
  const hit=svg('path',{d:p.d,class:'edge-hit',tabindex:'0',role:'button','aria-label':'Connection from '+a.title+' to '+b.title});hit.addEventListener('pointerdown',ev=>ev.stopPropagation());hit.onclick=()=>selectEdge(e.id);hit.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();selectEdge(e.id);}};
  edges.append(line,hit);if(e.label){const t=svg('text',{x:p.cx,y:p.cy-6,'text-anchor':'middle',class:'edge-label'});t.textContent=e.label;edges.append(t);}
 }
}
function renderGraph(){
 nodes.replaceChildren();
 for(const n of board.nodes){
  const color=palette[n.color]||palette.sage;
  const d=elem('div','node '+n.shape+' '+n.status+(n.id===selection?' selected':'')+(n.id===connectFrom?' connect-source':''));d.id='n-'+n.id;d.dataset.id=n.id;d.setAttribute('tabindex','0');d.setAttribute('role','button');d.setAttribute('aria-label',n.title||'Untitled node');d.style.left=n.x+'px';d.style.top=n.y+'px';for(const [k,v] of Object.entries(color))if(k!=='name')d.style.setProperty('--node-'+k,v);
  d.append(elem('div','node-title',n.title||'Untitled node'));
  if(n.notes||n.status!=='open'){const meta=elem('div','node-meta');if(n.status!=='open')meta.append(elem('span','status',n.status==='done'?'✓ Complete':'◌ In progress'));if(n.notes)meta.append(elem('span','', '≡ Notes'));d.append(meta);}
  const h=elem('button','handle','+');h.title='Add a linked branch';h.setAttribute('aria-label','Add branch from '+n.title);h.onpointerdown=e=>e.stopPropagation();h.onclick=e=>{e.stopPropagation();addNode(true,n.id);};d.append(h);
  d.onpointerdown=e=>startNode(e,n.id);
  d.ondblclick=e=>{e.stopPropagation();selectNode(n.id);if(!$('nodeDetails').hidden)$('nodeTitle').focus();};
  d.onkeydown=e=>{if(e.target!==d)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();activateNode(n.id);return;}const moves={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]};if(moves[e.key]){e.preventDefault();const [dx,dy]=moves[e.key];change(()=>{n.x+=dx;n.y+=dy;selection=n.id;edgeSelection=null;});$('n-'+n.id).focus();}};
  nodes.append(d);
 }
 renderEdges();$('empty').hidden=board.nodes.length>0;$('counts').textContent=board.nodes.length+' nodes · '+board.edges.length+' connections';
 $('canvasHint').textContent=connectMode?(connectFrom?'Select the destination node · Esc to cancel':'Select the starting node · Esc to cancel'):'Drag a node to move it · Drag empty space to pan';canvas.classList.toggle('connecting',connectMode);
 updateTransform();
}
function fit(){
 if(!board.nodes.length){view={x:0,y:0,z:1};updateTransform();return;}
 const rect=canvas.getBoundingClientRect();const bs=board.nodes.map(bounds),minX=Math.min(...bs.map(b=>b.x)),minY=Math.min(...bs.map(b=>b.y)),maxX=Math.max(...bs.map(b=>b.x+b.w)),maxY=Math.max(...bs.map(b=>b.y+b.h));
 view.z=Math.max(.15,Math.min(1.1,(rect.width-70)/Math.max(1,maxX-minX),(rect.height-112)/Math.max(1,maxY-minY)));
 view.x=(rect.width-(maxX-minX)*view.z)/2-minX*view.z;view.y=(rect.height-(maxY-minY)*view.z)/2-minY*view.z;updateTransform();
}
function zoom(f,sx=canvas.clientWidth/2,sy=canvas.clientHeight/2){const newZ=Math.max(.12,Math.min(2.5,view.z*f));view.x=sx-(sx-view.x)*newZ/view.z;view.y=sy-(sy-view.y)*newZ/view.z;view.z=newZ;updateTransform();}
function positionAt(x,y){const r=canvas.getBoundingClientRect();return {x:(x-r.left-view.x)/view.z,y:(y-r.top-view.y)/view.z};}
function addNode(child=false,parentId=selection,pt=null,title='New thought'){
 const parent=board.nodes.find(n=>n.id===parentId);let p=pt||positionAt(canvas.getBoundingClientRect().left+canvas.clientWidth/2,canvas.getBoundingClientRect().top+canvas.clientHeight/2);
 if(child&&parent){p={x:parent.x+260,y:parent.y};while(board.nodes.some(n=>Math.abs(n.x-p.x)<205&&Math.abs(n.y-p.y)<100))p.y+=125;}
 else if(!pt){p.x-=98;p.y-=43;while(board.nodes.some(n=>Math.abs(n.x-p.x)<80&&Math.abs(n.y-p.y)<75)){p.x+=35;p.y+=100;}}
 const n=node(title,Math.round(p.x),Math.round(p.y),child?'blue':'sage');change(()=>{board.nodes.push(n);if(child&&parent)board.edges.push(link(parent,n,'',board.type==='mind'?'line':'arrow'));selection=n.id;edgeSelection=null;connectMode=false;connectFrom=null;});
 revealInspector();showTab('details');renderPanel();$('nodeTitle').focus();$('nodeTitle').select();
 const r=canvas.getBoundingClientRect();if(n.x*view.z+view.x<15||n.x*view.z+view.x+196*view.z>r.width-15||n.y*view.z+view.y<50||n.y*view.z+view.y+86*view.z>r.height-35)fit();
 return n;
}
function activateNode(id){
 if(connectMode){
  if(!connectFrom){connectFrom=id;renderGraph();return;}
  if(connectFrom===id){notify('Choose a different destination.');return;}
  const from=connectFrom;if(board.edges.some(e=>e.from===from&&e.to===id)){notify('These nodes are already connected.');return;}
  change(()=>{board.edges.push(link(from,id,'',board.type==='mind'?'line':'arrow'));connectFrom=null;connectMode=false;selection=id;edgeSelection=null;});
  notify('Connection created');return;
 }
 revealInspector();selectNode(id);
}
function startNode(e,id){
 if(e.button!==0||e.target.closest('button'))return;e.stopPropagation();e.preventDefault();
 if(connectMode){activateNode(id);return;}
 // Render selection before dragging; capture on the stable canvas.
 if(selection!==id||edgeSelection){selection=id;edgeSelection=null;showTab('details');renderGraph();renderPanel();buttons();}
 const n=board.nodes.find(n=>n.id===id);
 pointer={type:'node',id,px:e.clientX,py:e.clientY,x:n.x,y:n.y,moved:false,pid:e.pointerId};
 canvas.setPointerCapture(e.pointerId);
}
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0||e.target.closest('.node,.edge-hit,button'))return;
 if(connectMode){connectMode=false;connectFrom=null;renderGraph();buttons();return;}
 pointer={type:'pan',px:e.clientX,py:e.clientY,x:view.x,y:view.y,moved:false,pid:e.pointerId};canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
 if(!pointer||e.pointerId!==pointer.pid)return;
 const dx=e.clientX-pointer.px,dy=e.clientY-pointer.py;
 if(!pointer.moved&&Math.hypot(dx,dy)<4)return;
 if(!pointer.moved){pointer.moved=true;if(pointer.type==='node')checkpoint();}
 if(pointer.type==='pan'){canvas.classList.add('panning');view.x=pointer.x+dx;view.y=pointer.y+dy;updateTransform();}
 else {const n=board.nodes.find(n=>n.id===pointer.id);if(!n)return;n.x=Math.round(pointer.x+dx/view.z);n.y=Math.round(pointer.y+dy/view.z);const d=$('n-'+n.id);d.style.left=n.x+'px';d.style.top=n.y+'px';renderEdges();}
});
function endPointer(e){
 if(!pointer||e.pointerId!==pointer.pid)return;const p=pointer;pointer=null;
 if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);canvas.classList.remove('panning');
 if(p.type==='node'){lastNodeClick=Date.now();if(p.moved)queueSave();else if(!document.querySelector('.app').classList.contains('focus-mode'))revealInspector();}
 else if(!p.moved)deselect();
}
canvas.addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);
canvas.addEventListener('dblclick',e=>{if(Date.now()-lastNodeClick>250&&!e.target.closest('.node,.edge-hit,button')){const p=positionAt(e.clientX,e.clientY);addNode(false,null,{x:p.x-98,y:p.y-43});}});
canvas.addEventListener('wheel',e=>{e.preventDefault();const r=canvas.getBoundingClientRect();zoom(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top);},{passive:false});
function renderPanel(){
 const n=selected(),e=selectedEdge();$('noSelection').hidden=!!n||!!e;$('nodeDetails').hidden=!n;$('edgeDetails').hidden=!e;
 $('panelHeading').textContent=n?'Node details':e?'Connection details':'Organize thoughts';
 $('selectionHint').textContent=n?'Selected: '+(n.title||'Untitled node'):e?'Connection selected':'Select a node to edit it.';
 if(n){$('nodeTitle').value=n.title;$('nodeNotes').value=n.notes;$('nodeShape').value=n.shape;$('nodeStatus').value=n.status;
  $('colors').replaceChildren();
  for(const [key,c] of Object.entries(palette)){const btn=elem('button','swatch'+(key===n.color?' active':''));btn.style.background=c.bg;btn.style.borderColor=c.border;btn.title=c.name;btn.setAttribute('aria-label',c.name);btn.setAttribute('aria-pressed',key===n.color?'true':'false');btn.onclick=()=>change(()=>n.color=key);$('colors').append(btn);}
  $('linkList').replaceChildren();for(const l of board.edges.filter(l=>l.from===n.id||l.to===n.id)){const other=board.nodes.find(o=>o.id===(l.from===n.id?l.to:l.from)),btn=elem('button','link-item',(l.from===n.id?'→ ':'← ')+(other?.title||'Untitled')+(l.label?' · '+l.label:''));btn.onclick=()=>selectEdge(l.id);$('linkList').append(btn);}if(!$('linkList').children.length)$('linkList').append(elem('div','muted','No connections yet.'));
 }
 if(e){const a=board.nodes.find(n=>n.id===e.from),b=board.nodes.find(n=>n.id===e.to);$('edgeRoute').textContent=(a?.title||'Untitled')+' → '+(b?.title||'Untitled');$('edgeLabel').value=e.label;$('edgeDirection').value=e.direction;}
 renderTasks();renderIdeas();
}
function showTab(t){tab=t;for(const k of ['details','tasks','inbox']){$(k+'Panel').hidden=k!==t;$(k+'Tab').setAttribute('aria-selected',String(k===t));}}
function revealInspector(){const app=document.querySelector('.app');app.classList.remove('hide-inspector');if(!app.classList.contains('focus-mode'))$('showInspector').hidden=true;}
function renderTasks(){
 const total=board.tasks.length,done=board.tasks.filter(t=>t.done).length;$('taskBadge').textContent=total?done+'/'+total:'';$('taskProgress').textContent=done+' of '+total+' complete';$('progressBar').style.width=(total?done/total*100:0)+'%';$('tasks').replaceChildren();
 for(const t of board.tasks){const row=elem('div','task'+(t.done?' done':'')),check=elem('input');check.type='checkbox';check.checked=t.done;check.setAttribute('aria-label',t.text);check.onchange=()=>change(()=>t.done=check.checked);
  const txt=elem('span','task-text',t.text);txt.title='Double-click to edit';txt.ondblclick=()=>editItem(txt,t);
  const btn=elem('button','','×');btn.title='Remove task';btn.setAttribute('aria-label','Remove '+t.text);btn.onclick=()=>change(()=>board.tasks=board.tasks.filter(x=>x.id!==t.id));row.append(check,txt,btn);$('tasks').append(row);
 }
 if(!total)$('tasks').append(elem('p','muted','No tasks yet.'));
}
function editItem(el,item){
 const input=elem('input');input.value=item.text;input.maxLength=250;el.replaceWith(input);input.focus();input.select();
 let canceled=false;input.onkeydown=e=>{if(e.key==='Enter')input.blur();if(e.key==='Escape'){canceled=true;input.blur();}};
 input.onblur=()=>{const v=input.value.trim();if(v&&!canceled&&v!==item.text)change(()=>item.text=v);else renderPanel();};
}
function renderIdeas(){
 $('ideas').replaceChildren();for(const i of board.ideas){const row=elem('div','idea'),txt=elem('span','idea-text',i.text);txt.title='Double-click to edit';txt.ondblclick=()=>editItem(txt,i);
 const convert=elem('button','','＋ Map as node');convert.onclick=()=>{const r=canvas.getBoundingClientRect(),p=positionAt(r.left+r.width/2,r.top+r.height/2);while(board.nodes.some(n=>Math.abs(n.x-(p.x-98))<80&&Math.abs(n.y-(p.y-43))<85)){p.x+=35;p.y+=100;}const n=node(i.text.slice(0,180),p.x-98,p.y-43,'violet','card',i.text.length>180?i.text:'');change(()=>{board.nodes.push(n);board.ideas=board.ideas.filter(x=>x.id!==i.id);selection=n.id;edgeSelection=null;});showTab('details');fit();notify('Idea added to the map');};
 const task=elem('button','','＋ Checklist');task.onclick=()=>{change(()=>{board.tasks.push({id:uid(),text:i.text,done:false});board.ideas=board.ideas.filter(x=>x.id!==i.id);});showTab('tasks');};
 const del=elem('button','','×');del.setAttribute('aria-label','Remove idea');del.onclick=()=>change(()=>board.ideas=board.ideas.filter(x=>x.id!==i.id));row.append(txt,convert,task,del);$('ideas').append(row);}
 if(!board.ideas.length)$('ideas').append(elem('p','muted','No ideas captured yet.'));
}
function buttons(){$('undo').disabled=!history.length;$('redo').disabled=!future.length;$('addChild').disabled=!selected();$('connect').classList.toggle('accent',connectMode);$('connect').textContent=connectMode?'Cancel connect':'↗ Connect';}
function renderAll(){document.body.classList.toggle('dark',workspace.theme==='dark');renderBoards();renderGraph();renderPanel();buttons();}
function ask(title,msg,action='Continue'){
 $('confirmTitle').textContent=title;$('confirmText').textContent=msg;$('confirmYes').textContent=action;
 return new Promise(resolve=>{const d=$('confirmDialog');d.returnValue='cancel';d.addEventListener('close',()=>resolve(d.returnValue==='yes'),{once:true});d.showModal();});
}
function field(id,obj,prop,refresh){
 const el=$(id);let recorded=false;el.addEventListener('focus',()=>recorded=false);el.addEventListener('input',()=>{const target=obj();if(!target||target[prop]===el.value)return;if(!recorded){checkpoint();recorded=true;}target[prop]=el.value;queueSave();refresh();});
}
field('boardTitle',()=>board,'title',()=>{const active=$('boards').querySelector('.active strong');if(active)active.textContent=board.title||'Untitled board';});
field('nodeTitle',selected,'title',()=>{renderGraph();$('selectionHint').textContent='Selected: '+(selected().title||'Untitled node');});
field('nodeNotes',selected,'notes',renderGraph);
field('edgeLabel',selectedEdge,'label',renderEdges);
$('nodeShape').onchange=()=>{const n=selected();if(n)change(()=>n.shape=$('nodeShape').value);};
$('nodeStatus').onchange=()=>{const n=selected();if(n)change(()=>n.status=$('nodeStatus').value);};
$('edgeDirection').onchange=()=>{const e=selectedEdge();if(e)change(()=>e.direction=$('edgeDirection').value);};
$('addNode').onclick=()=>addNode();$('emptyAdd').onclick=()=>addNode();$('addChild').onclick=()=>addNode(true);
$('connect').onclick=()=>{connectMode=!connectMode;connectFrom=connectMode?selection:null;renderGraph();buttons();};
$('undo').onclick=undo;$('redo').onclick=redo;$('fit').onclick=fit;$('zoomIn').onclick=()=>zoom(1.2);$('zoomOut').onclick=()=>zoom(1/1.2);
$('detailsTab').onclick=()=>showTab('details');$('tasksTab').onclick=()=>showTab('tasks');$('inboxTab').onclick=()=>showTab('inbox');
$('taskForm').onsubmit=e=>{e.preventDefault();const t=$('taskText').value.trim();if(t){change(()=>board.tasks.push({id:uid(),text:t,done:false}));$('taskText').value='';$('taskText').focus();}};
$('ideaForm').onsubmit=e=>{e.preventDefault();const t=$('ideaText').value.trim();if(t){change(()=>board.ideas.push({id:uid(),text:t}));$('ideaText').value='';$('ideaText').focus();}};
$('duplicateNode').onclick=()=>{const n=selected();if(n){let c={...n,id:uid(),x:n.x+42,y:n.y+110};change(()=>{board.nodes.push(c);selection=c.id;});}};
function deleteSelected(){
 const e=selectedEdge(),n=selected();
 if(e)change(()=>{board.edges=board.edges.filter(x=>x.id!==e.id);edgeSelection=null;});
 else if(n)change(()=>{board.nodes=board.nodes.filter(x=>x.id!==n.id);board.edges=board.edges.filter(x=>x.from!==n.id&&x.to!==n.id);selection=null;});
}
$('deleteNode').onclick=deleteSelected;$('deleteEdge').onclick=deleteSelected;
$('deleteBoard').onclick=async()=>{if(!await ask('Delete board?','This removes the current board, its nodes, notes, checklist and ideas. You can undo the action during this session.','Delete board'))return;
 change(()=>{workspace.boards=workspace.boards.filter(b=>b.id!==board.id);if(!workspace.boards.length)workspace.boards.push(makeBoard('blank','Untitled board'));board=workspace.boards[0];workspace.active=board.id;selection=edgeSelection=connectFrom=null;connectMode=false;});fit();};
$('theme').onclick=()=>change(()=>workspace.theme=workspace.theme==='dark'?'light':'dark');
$('focus').onclick=()=>{const app=document.querySelector('.app');const on=app.classList.toggle('focus-mode');$('focus').textContent=on?'Exit focus':'Focus mode';$('showInspector').hidden=on||!app.classList.contains('hide-inspector');requestAnimationFrame(fit);};
$('hideInspector').onclick=()=>{document.querySelector('.app').classList.add('hide-inspector');$('showInspector').hidden=false;requestAnimationFrame(fit);};
$('showInspector').onclick=()=>{revealInspector();requestAnimationFrame(fit);};
function renderTemplates(){
 $('templates').replaceChildren();for(const [key,t] of Object.entries(types)){const b=elem('button','template'+(key===template?' selected':''));b.type='button';b.setAttribute('aria-pressed',key===template?'true':'false');const d=elem('div');d.append(elem('strong','',t.name),elem('small','',t.desc));b.append(elem('span','ticon',t.glyph),d);b.onclick=()=>{template=key;renderTemplates();};$('templates').append(b);}
}
$('newBoard').onclick=()=>{template='mind';$('newTitle').value='';renderTemplates();$('newDialog').showModal();$('newTitle').focus();};
$('closeDialog').onclick=$('cancelDialog').onclick=()=>$('newDialog').close();
$('newForm').onsubmit=e=>{e.preventDefault();const b=makeBoard(template,$('newTitle').value.trim()||types[template].name);change(()=>{workspace.boards.push(b);board=b;workspace.active=b.id;selection=edgeSelection=connectFrom=null;connectMode=false;});$('newDialog').close();showTab('details');requestAnimationFrame(fit);};
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=elem('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
const safeName=s=>s.replace(/[^a-z0-9_-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,70)||'ClarityMap';
$('exportAll').onclick=()=>download('ClarityMap-backup-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(workspace,null,2),'application/json');
$('importAll').onclick=()=>$('fileInput').click();
$('fileInput').onchange=async()=>{const f=$('fileInput').files[0];$('fileInput').value='';if(!f)return;try{if(f.size>16*1024*1024)throw Error('Backup is too large');const w=JSON.parse(await f.text());if(!validate(w))throw Error('Invalid ClarityMap backup');if(!await ask('Restore backup?','This will replace all current boards. Export a backup first if you want to keep them.','Restore backup'))return;checkpoint();restore(w);fit();notify('Backup restored');}catch(err){notify(err.message||'Could not import backup');}};
function makeExportSvg(){
 const b=board.nodes.map(bounds);if(!b.length)throw Error('Add nodes before exporting.');
 const minX=Math.min(...b.map(n=>n.x))-28,minY=Math.min(...b.map(n=>n.y))-75,maxX=Math.max(...b.map(n=>n.x+n.w))+28,maxY=Math.max(...b.map(n=>n.y+n.h))+28;
 const root=svg('svg',{xmlns:svgNS,viewBox:[minX,minY,maxX-minX,maxY-minY].join(' '),width:maxX-minX,height:maxY-minY});root.append(arrowDefs(),svg('rect',{x:minX,y:minY,width:maxX-minX,height:maxY-minY,fill:'#fff'}));
 const heading=svg('text',{x:minX+24,y:minY+33,'font-family':'Arial,sans-serif','font-size':22,'font-weight':'bold',fill:'#23332e'});
 const title=board.title||'Untitled board', titleCtx=document.createElement('canvas').getContext('2d');titleCtx.font='bold 22px Arial';
 if(titleCtx.measureText(title).width>maxX-minX-48){heading.setAttribute('textLength',Math.max(1,maxX-minX-48));heading.setAttribute('lengthAdjust','spacingAndGlyphs');}
 heading.textContent=title;root.append(heading);
 for(const e of board.edges){const a=board.nodes.find(n=>n.id===e.from),c=board.nodes.find(n=>n.id===e.to);if(!a||!c)continue;const p=pathInfo(a,c),line=svg('path',{d:p.d,stroke:'#729182','stroke-width':2.4,fill:'none'});if(e.direction==='arrow')line.setAttribute('marker-end','url(#arrow)');root.append(line);if(e.label){const t=svg('text',{x:p.cx,y:p.cy-6,'text-anchor':'middle','font-family':'Arial,sans-serif','font-size':11,fill:'#52685e',stroke:'#fff','stroke-width':4,'paint-order':'stroke'});t.textContent=e.label;root.append(t);}}
 for(const n of board.nodes){const r=bounds(n),c=palette[n.color];root.append(svg('rect',{x:r.x,y:r.y,width:r.w,height:r.h,rx:n.shape==='start'?35:n.shape==='card'?10:3,fill:c.bg,stroke:c.accent,'stroke-width':1.7,'stroke-dasharray':n.shape==='decision'?'6 4':'none'}));
  const ctx=document.createElement('canvas').getContext('2d');ctx.font='bold 15px Arial';const lines=[];for(const paragraph of (n.title||'Untitled node').split('\n')){let line='';for(const word of paragraph.split(/\s+/)){for(const ch of (line?' ':'')+word){if(ctx.measureText(line+ch).width>r.w-24){lines.push(line.trim());line='';}line+=ch;}}lines.push(line.trim());}
  const maxLines=Math.max(1,Math.floor((r.h-15)/18));if(lines.length>maxLines){lines.splice(maxLines);lines[maxLines-1]=lines[maxLines-1].slice(0,Math.max(0,lines[maxLines-1].length-2))+'…';}
  const t=svg('text',{x:r.x+12,y:r.y+Math.max(22,(r.h-lines.length*18)/2+13),'font-family':'Arial,sans-serif','font-size':15,'font-weight':'bold',fill:'#23332e'});lines.forEach((line,i)=>{const s=svg('tspan',{x:r.x+12,dy:i===0?0:18});s.textContent=line;t.append(s);});root.append(t);
 }
 return {text:new XMLSerializer().serializeToString(root),width:maxX-minX,height:maxY-minY};
}
let exporting=false;
async function exportMap(format){
 if(exporting)return;exporting=true;
 const name=safeName(board.title),dialog=$('exportDialog');
 const buttons=[...dialog.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
 try{
  let data,mime;
  if(format==='svg'||format==='pdf'){
   const map=makeExportSvg();
   if(format==='svg'){data=map.text;mime='image/svg+xml';}
   else{data=await ClarityExports.pdfFromSVG(map.text,map.width,map.height);mime='application/pdf';}
  }else{
   const map=ClarityExports.diagram(board,bounds,pathInfo,palette);
   if(format==='pptx'){data=ClarityExports.pptx(map,CLARITY_PPTX_TEMPLATE);mime='application/vnd.openxmlformats-officedocument.presentationml.presentation';}
   else if(format==='vsdx'){data=ClarityExports.vsdx(map);mime='application/vnd.ms-visio.drawing';}
   else throw Error('Unsupported export type');
  }
  download(name+'.'+format,data,mime);dialog.close();notify(format.toUpperCase()+' export ready');
 }catch(err){console.error(err);notify(err.message||'Export could not be created');}
 finally{exporting=false;buttons.forEach(b=>b.disabled=false);}
}
$('exportBoard').onclick=()=>{if(!board.nodes.length){notify('Add nodes before exporting.');return;}$('exportDialog').showModal();};
$('closeExport').onclick=()=>$('exportDialog').close();
$('exportPDF').onclick=()=>exportMap('pdf');
$('exportPPTX').onclick=()=>exportMap('pptx');
$('exportVSDX').onclick=()=>exportMap('vsdx');
$('exportSVG').onclick=()=>exportMap('svg');
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]'))return;
 const editing=e.target.matches('input,textarea,select,[contenteditable]');
 if(e.key==='Escape'){connectMode=false;connectFrom=null;deselect();return;}
 if(editing)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();return;}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();return;}
 if(e.key==='Delete'&&!(e.target.closest('button'))){e.preventDefault();deleteSelected();}
 if(e.key.toLowerCase()==='n'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();addNode();}
});
async function init(){
 try{
  const s=await fetch('/api/session');if(!s.ok)throw Error('Session unavailable');token=(await s.json()).token;
  const res=await fetch('/api/workspace',{headers:{'X-Clarity-Token':token}});if(!res.ok)throw Error('Workspace unavailable');const data=await res.json();
  if(data!==null&&!validate(data))throw Error('Invalid workspace file');
  workspace=data||defaultWorkspace();board=workspace.boards.find(b=>b.id===workspace.active)||workspace.boards[0];
  if(!board){board=makeBoard('blank','Untitled board');workspace.boards.push(board);workspace.active=board.id;}
  if(data===null||!data.boards.length)queueSave();else status('Saved locally');
 }catch(err){loadFailed=true;workspace=defaultWorkspace();board=workspace.boards[0];status('Save disabled · export backup');notify('Workspace could not be loaded. Existing file was not overwritten. Export any new work.');console.error(err);}
 renderAll();requestAnimationFrame(fit);
}
init();
