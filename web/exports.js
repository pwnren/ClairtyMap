/* ClarityMap local-only PDF and Office document exporters.
   No external runtime packages or network connection are needed. */
'use strict';
const ClarityExports = (() => {
  const encoder = new TextEncoder();
  const bytes = s => encoder.encode(s);
  const xml = s => String(s ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const toHex = s => (s || '#24332e').replace('#','').toUpperCase();
  function join(parts) {
    const size = parts.reduce((sum,p)=>sum+p.length,0), result=new Uint8Array(size);
    let offset=0;for(const part of parts){result.set(part,offset);offset+=part.length;}return result;
  }
  const table=new Uint32Array(256);
  for(let i=0;i<256;i++){let n=i;for(let k=0;k<8;k++)n=n&1?(0xedb88320^(n>>>1)):(n>>>1);table[i]=n>>>0;}
  function crc32(data){let n=0xffffffff;for(const b of data)n=(n>>>8)^table[(n^b)&255];return (n^0xffffffff)>>>0;}
  // Uncompressed ZIP (OPC permits ZIP store). The ZIP is local and in-memory.
  function zip(files){
    const locals=[],central=[];let offset=0,count=0;
    for(const [name,raw] of Object.entries(files)){
      const n=bytes(name),d=typeof raw==='string'?bytes(raw):raw,c=crc32(d);
      const lh=new Uint8Array(30),lv=new DataView(lh.buffer);
      lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x800,true);lv.setUint16(12,33,true);
      lv.setUint32(14,c,true);lv.setUint32(18,d.length,true);lv.setUint32(22,d.length,true);lv.setUint16(26,n.length,true);
      const ch=new Uint8Array(46),cv=new DataView(ch.buffer);
      cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,33,true);cv.setUint32(16,c,true);cv.setUint32(20,d.length,true);cv.setUint32(24,d.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);
      locals.push(lh,n,d);central.push(ch,n);offset+=lh.length+n.length+d.length;count++;
    }
    const cdata=join(central),end=new Uint8Array(22),ev=new DataView(end.buffer);
    ev.setUint32(0,0x06054b50,true);ev.setUint16(8,count,true);ev.setUint16(10,count,true);ev.setUint32(12,cdata.length,true);ev.setUint32(16,offset,true);
    return join([...locals,cdata,end]);
  }
  // Input coordinates are normalized CSS-pixel coordinates, including padding.
  function diagram(board,bounds,pathInfo,palette){
    if(!board.nodes.length)throw Error('Add nodes before exporting.');
    const bs=board.nodes.map(bounds), minX=Math.min(...bs.map(n=>n.x))-35,minY=Math.min(...bs.map(n=>n.y))-85;
    const maxX=Math.max(...bs.map(n=>n.x+n.w))+35,maxY=Math.max(...bs.map(n=>n.y+n.h))+35;
    const byId=new Map(board.nodes.map(n=>[n.id,n]));
    const nodes=board.nodes.map((n,i)=>({...n, x:bs[i].x-minX, y:bs[i].y-minY, w:bs[i].w,h:bs[i].h, fill:palette[n.color].bg,stroke:palette[n.color].accent, index:i+2}));
    const paths=[];
    for(const edge of board.edges){
      const a=byId.get(edge.from),b=byId.get(edge.to);if(!a||!b)continue;
      const p=pathInfo(a,b),coords=p.d.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number);
      if(coords.length!==8)continue;
      const [x1,y1,c1x,c1y,c2x,c2y,x2,y2]=coords;
      paths.push({...edge,x1:x1-minX,y1:y1-minY,x2:x2-minX,y2:y2-minY,c1x:c1x-minX,c1y:c1y-minY,c2x:c2x-minX,c2y:c2y-minY,cx:p.cx-minX,cy:p.cy-minY});
    }
    return {title:board.title||'Untitled board',width:maxX-minX,height:maxY-minY,nodes,edges:paths};
  }
  // Standard PDF with a high-DPI JPEG of the exported map. It is one
  // printable page and preserves the browser-rendered fonts and Unicode.
  function pdfFromJPEG(jpeg,width,height){
    if(!width||!height||!jpeg.length)throw Error('Image could not be rendered.');
    const landscape=width>=height, pageW=landscape?841.89:595.28, pageH=landscape?595.28:841.89;
    const scale=Math.min((pageW-40)/width,(pageH-40)/height);
    const w=width*scale,h=height*scale,x=(pageW-w)/2,y=(pageH-h)/2, fixed=n=>n.toFixed(3);
    const draw=bytes('q\n'+[w,0,0,h,x,y].map(fixed).join(' ')+' cm\n/Map Do\nQ\n');
    const objects=[
      bytes('<< /Type /Catalog /Pages 2 0 R >>'),
      bytes('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
      bytes('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+pageW+' '+pageH+'] /Resources << /XObject << /Map 4 0 R >> >> /Contents 5 0 R >>'),
      join([bytes('<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'),jpeg,bytes('\nendstream')]),
      join([bytes('<< /Length '+draw.length+' >>\nstream\n'),draw,bytes('endstream')])
    ];
    const header=bytes('%PDF-1.4\n%ClarityMap\n'),parts=[header],offsets=[0];let pos=header.length;
    objects.forEach((data,i)=>{offsets.push(pos);const obj=join([bytes((i+1)+' 0 obj\n'),data,bytes('\nendobj\n')]);parts.push(obj);pos+=obj.length;});
    const xref='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF\n';
    parts.push(bytes(xref));return join(parts);
  }
  async function pdfFromSVG(svgText,width,height){
    // Keep the largest side under 8192 pixels and use up to 3x resolution.
    const ratio=Math.min(3,8192/Math.max(width,height),Math.sqrt(24000000/(width*height)));
    const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
    const url=URL.createObjectURL(new Blob([svgText],{type:'image/svg+xml;charset=utf-8'}));
    try{
      const image=new Image();
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Could not render the map. Try SVG export instead.'));image.src=url;});
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas is unavailable.');
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);ctx.drawImage(image,0,0,w,h);
      const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',0.96));
      if(!blob)throw Error('PDF image encoding failed.');
      return pdfFromJPEG(new Uint8Array(await blob.arrayBuffer()),w,h);
    }finally{URL.revokeObjectURL(url);}
  }
  // Editable DrawingML shapes, lines and text boxes on a single slide.
  function pptx(map,template){
    const files={...template};
    // Choose a slide size in a sensible range; keep the complete board visible.
    const scale=Math.min(1,1220/map.width,920/map.height);
    const sw=Math.max(330,Math.round(map.width*scale)),sh=Math.max(210,Math.round(map.height*scale));
    const ox=(sw-map.width*scale)/2,oy=(sh-map.height*scale)/2;
    const emu=n=>Math.round(n*9525),X=n=>emu(n*scale+ox),Y=n=>emu(n*scale+oy),L=n=>Math.max(1,emu(n*scale));
    const sz=n=>Math.max(100,Math.round(n*75*scale));
    const fill=c=>'<a:solidFill><a:srgbClr val="'+toHex(c)+'"/></a:solidFill>';
    const xf=(x,y,w,h,extra='')=>'<a:xfrm '+extra+'><a:off x="'+X(x)+'" y="'+Y(y)+'"/><a:ext cx="'+L(w)+'" cy="'+L(h)+'"/></a:xfrm>';
    const idMap=new Map(map.nodes.map(n=>[n.id,n.index]));
    let next=map.nodes.length+2;
    const textBody=(t,font=15,bold=true,align='ctr',m=12)=>{
      const paragraphs=String(t||'').split('\n').map(line=>'<a:p><a:pPr algn="'+align+'"/><a:r><a:rPr lang="en-US" sz="'+sz(font)+'" b="'+(bold?1:0)+'">'+fill('#24332e')+'<a:latin typeface="Arial"/></a:rPr><a:t xml:space="preserve">'+xml(line)+'</a:t></a:r><a:endParaRPr lang="en-US" sz="'+sz(font)+'"/></a:p>').join('');
      return '<p:txBody><a:bodyPr wrap="square" lIns="'+L(m)+'" rIns="'+L(m)+'" tIns="0" bIns="0" anchor="ctr"><a:normAutofit/></a:bodyPr><a:lstStyle/>'+paragraphs+'</p:txBody>';
    };
    const shape=(id,name,x,y,w,h,text,color,stroke,geom='roundRect',font=15,bold=true,align='ctr',textOnly=false,dash=false,descr='')=>{
      return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="'+xml(name)+'" descr="'+xml(descr)+'"/><p:cNvSpPr'+(textOnly?' txBox="1"':'')+'/><p:nvPr/></p:nvSpPr><p:spPr>'+xf(x,y,w,h)+'<a:prstGeom prst="'+geom+'"><a:avLst/></a:prstGeom>'+
        (color?fill(color):'<a:noFill/>')+'<a:ln w="'+L(1.6)+'">'+(stroke?fill(stroke):'<a:noFill/>')+(dash?'<a:prstDash val="dash"/>':'')+'</a:ln></p:spPr>'+textBody(text,font,bold,align,textOnly?2:12)+'</p:sp>';
    };
    let content='';
    // Connections are native connectors, with editable text labels.
    for(const e of map.edges){
      const id=next++,dx=e.x2-e.x1,dy=e.y2-e.y1;
      const horizontal=Math.abs(dx)>=Math.abs(dy),startIdx=horizontal?(dx>=0?3:1):(dy>=0?2:0),endIdx=horizontal?(dx>=0?1:3):(dy>=0?0:2);
      const start=idMap.get(e.from),end=idMap.get(e.to);
      const cPr=(start&&end)?'<a:stCxn id="'+start+'" idx="'+startIdx+'"/><a:endCxn id="'+end+'" idx="'+endIdx+'"/>':'';
      content+='<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="'+id+'" name="Connection '+id+'"/><p:cNvCxnSpPr>'+cPr+'</p:cNvCxnSpPr><p:nvPr/></p:nvCxnSpPr><p:spPr>'+xf(Math.min(e.x1,e.x2),Math.min(e.y1,e.y2),Math.abs(dx),Math.abs(dy),(dx<0?'flipH="1" ':'')+(dy<0?'flipV="1"':''))+'<a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="'+L(2.1)+'">'+fill('#729182')+(e.direction==='arrow'?'<a:tailEnd type="triangle"/>':'')+'</a:ln></p:spPr></p:cxnSp>';
    }
    for(const e of map.edges)if(e.label){
      const width=Math.min(220,Math.max(38,e.label.length*6.5)),x=e.cx-width/2;
      content+=shape(next++,'Connection label',Math.max(0,x),Math.max(0,e.cy-24),width,22,e.label,'#ffffff',null,'rect',11,false,'ctr',true);
    }
    for(const n of map.nodes){
      const geom=n.shape==='start'?'roundRect':n.shape==='process'||n.shape==='decision'?'rect':'roundRect';
      content+=shape(n.index,n.title||'Node',n.x,n.y,n.w,n.h,n.title||'Untitled node',n.fill,n.stroke,geom,15,true,'ctr',false,n.shape==='decision',n.notes||'');
    }
    content+=shape(next++,'Board title',22,14,map.width-44,48,map.title,null,null,'rect',24,true,'l',true);
    const slide=head+'<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr>'+fill('#ffffff')+'<a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'+content+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
    files['ppt/slides/slide1.xml']=slide;
    files['ppt/presentation.xml']=files['ppt/presentation.xml'].replace(/<p:sldSz\b[^>]*\/>/,'<p:sldSz cx="'+emu(sw)+'" cy="'+emu(sh)+'"/>');
    return zip(files);
  }
  // Native Visio OOXML shapes, text, one-dimensional connections and glue records.
  function vsdx(map){
    const NS='http://schemas.microsoft.com/office/visio/2012/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',VR='http://schemas.microsoft.com/visio/2010/relationships/';
    // Visio uses inches, bottom-left origin. Cap very large drawings to 60 inches.
    const scale=Math.min(1,5760/Math.max(map.width,map.height)), unit=n=>+(n*scale/96).toFixed(6);
    const pageW=unit(map.width),pageH=unit(map.height),Y=y=>unit(map.height-y);
    const C=(n,v,extra='')=>'<Cell N="'+n+'" V="'+xml(v)+'"'+(extra?' '+extra:'')+'/>';
    const row=(t,i,x,y)=>'<Row T="'+t+'" IX="'+i+'">'+C('X',x)+C('Y',y)+'</Row>';
    const section=(name,content,ix='')=>'<Section N="'+name+'"'+(ix===''?'':' IX="'+ix+'"')+'>'+content+'</Section>';
    const char=(size,bold,color='#24332e')=>section('Character','<Row IX="0">'+C('Font',0)+C('Color',color)+C('Size',unit(size))+C('Style',bold?1:0)+'</Row>');
    const para=align=>section('Paragraph','<Row IX="0">'+C('HorzAlign',align)+'</Row>');
    const XFORM=(x,y,w,h)=>C('PinX',unit(x+w/2))+C('PinY',Y(y+h/2))+C('Width',unit(w))+C('Height',unit(h))+C('LocPinX',unit(w/2))+C('LocPinY',unit(h/2))+C('Angle',0);
    const shape=(id,n,x,y,w,h,label,color,stroke,font=15,bold=true,align=1,round=false,dash=false)=>{
      const wi=unit(w),he=unit(h);
      const cells=XFORM(x,y,w,h)+C('FillForegnd',color||'#FFFFFF')+C('FillPattern',color?1:0)+C('LineColor',stroke||'#FFFFFF')+C('LinePattern',stroke?(dash?2:1):0)+C('LineWeight',unit(1.6))+C('Rounding',round?Math.min(wi,he)/7:0)+C('VerticalAlign',1)+C('LeftMargin',unit(10))+C('RightMargin',unit(10))+C('TopMargin',unit(4))+C('BottomMargin',unit(4));
      const geom=section('Geometry',C('NoFill',color?0:1)+C('NoLine',stroke?0:1)+row('MoveTo',1,0,0)+row('LineTo',2,wi,0)+row('LineTo',3,wi,he)+row('LineTo',4,0,he)+row('LineTo',5,0,0),0);
      return '<Shape ID="'+id+'" NameU="'+xml('Shape.'+id)+'" Name="'+xml(n)+'" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0">'+cells+char(font,bold)+para(align)+geom+'<Text><cp IX="0"/><pp IX="0"/>'+xml(label)+'</Text></Shape>';
    };
    const idMap=new Map(map.nodes.map(n=>[n.id,n.index]));let next=map.nodes.length+2,shapes='',connects='';
    for(const e of map.edges){
      const id=next++,x1=unit(e.x1),y1=Y(e.y1),x2=unit(e.x2),y2=Y(e.y2),dx=x2-x1,dy=y2-y1,l=Math.max(.0001,Math.hypot(dx,dy)),angle=Math.atan2(dy,dx);
      const start=idMap.get(e.from),end=idMap.get(e.to);
      let cells=C('PinX',(x1+x2)/2)+C('PinY',(y1+y2)/2)+C('Width',l)+C('Height',0)+C('LocPinX',l/2)+C('LocPinY',0)+C('Angle',angle)+C('BeginX',x1)+C('BeginY',y1)+C('EndX',x2)+C('EndY',y2)+C('LineColor','#729182')+C('LineWeight',unit(2.2))+C('LinePattern',1)+C('FillPattern',0)+C('EndArrow',e.direction==='arrow'?4:0);
      shapes+='<Shape ID="'+id+'" NameU="Connector.'+id+'" Name="Connector '+id+'" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0">'+cells+section('Geometry',C('NoFill',1)+C('NoLine',0)+row('MoveTo',1,0,0)+row('LineTo',2,l,0),0)+'</Shape>';
      if(start&&end){
        connects+='<Connect FromSheet="'+id+'" FromCell="BeginX" FromPart="9" ToSheet="'+start+'" ToCell="PinX" ToPart="3"/><Connect FromSheet="'+id+'" FromCell="EndX" FromPart="12" ToSheet="'+end+'" ToCell="PinX" ToPart="3"/>';
      }
    }
    for(const e of map.edges)if(e.label){const w=Math.min(230,Math.max(40,e.label.length*7));shapes+=shape(next++,'Connection label',Math.max(0,e.cx-w/2),Math.max(0,e.cy-24),w,22,e.label,'#ffffff',null,11,false);}
    for(const n of map.nodes)shapes+=shape(n.index,n.title||'Node',n.x,n.y,n.w,n.h,n.title||'Untitled node',n.fill,n.stroke,15,true,1,n.shape==='start'||n.shape==='card',n.shape==='decision');
    shapes+=shape(next++,'Board title',20,12,map.width-40,45,map.title,null,null,24,true,0);
    const ct='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/visio/document.xml" ContentType="application/vnd.ms-visio.drawing.main+xml"/><Override PartName="/visio/pages/pages.xml" ContentType="application/vnd.ms-visio.pages+xml"/><Override PartName="/visio/pages/page1.xml" ContentType="application/vnd.ms-visio.page+xml"/></Types>';
    const rel=(type,target)=>head+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+VR+type+'" Target="'+target+'"/></Relationships>';
    const doc=head+'<VisioDocument xmlns="'+NS+'" xmlns:r="'+R+'"><DocumentSettings/><FaceNames><FaceName NameU="Arial"/></FaceNames><StyleSheets><StyleSheet ID="0" NameU="No Style" Name="No Style" LineStyle="0" FillStyle="0" TextStyle="0">'+C('LineColor','#000000')+C('LineWeight',0.01)+C('LinePattern',1)+C('FillForegnd','#FFFFFF')+C('FillPattern',1)+char(15,false)+para(1)+'</StyleSheet></StyleSheets><DocumentSheet NameU="TheDoc" Name="TheDoc"/></VisioDocument>';
    const pages=head+'<Pages xmlns="'+NS+'" xmlns:r="'+R+'"><Page ID="1" NameU="Page-1" Name="'+xml(map.title.slice(0,90))+'"><PageSheet>'+C('PageWidth',pageW)+C('PageHeight',pageH)+C('PageScale',1)+C('DrawingScale',1)+C('DrawingSizeType',0)+C('DrawingScaleType',0)+C('ShdwOffsetX',0)+C('ShdwOffsetY',0)+'</PageSheet><Rel r:id="rId1"/></Page></Pages>';
    const page=head+'<PageContents xmlns="'+NS+'" xmlns:r="'+R+'"><Shapes>'+shapes+'</Shapes>'+(connects?'<Connects>'+connects+'</Connects>':'')+'</PageContents>';
    return zip({'[Content_Types].xml':head+ct,'_rels/.rels':rel('document','visio/document.xml'),'visio/document.xml':doc,'visio/_rels/document.xml.rels':rel('pages','pages/pages.xml'),'visio/pages/pages.xml':pages,'visio/pages/_rels/pages.xml.rels':rel('page','page1.xml'),'visio/pages/page1.xml':page});
  }
  return {diagram,pdfFromJPEG,pdfFromSVG,pptx,vsdx,zip};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ClarityExports;
