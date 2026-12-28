importScripts('vendor/proj4.js');
let meta,land,prodes,gfw,project;
const send=(phase)=>postMessage({type:'progress',phase});
async function binary(name){
  const r=await fetch('data/'+name+'.bin.gz');if(!r.ok)throw Error('Não foi possível carregar a base '+name+'.');
  const a=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if(a.length!==meta.grid.width*meta.grid.height)throw Error('Base territorial incompleta.');return a;
}
function spansAt(rings,y){
  const xs=[];
  for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
  }
  xs.sort((a,b)=>a-b);const spans=[];for(let i=0;i+1<xs.length;i+=2)spans.push([xs[i],xs[i+1]]);return spans;
}
function summarize(polygons){
  const grid=meta.grid,counts=Array(8).fill(0),pd=Array(26).fill(0),gf=Array(26).fill(0);let noGfw=0;
  const polys=polygons.map(p=>p.map(r=>r.map(c=>project.forward(c))));
  let minY=Infinity,maxY=-Infinity;
  for(const poly of polys)for(const ring of poly)for(const c of ring){minY=Math.min(minY,c[1]);maxY=Math.max(maxY,c[1]);}
  const row0=Math.max(0,Math.ceil((grid.top-maxY)/30-.5)),row1=Math.min(grid.height-1,Math.floor((grid.top-minY)/30-.5));
  for(let row=row0;row<=row1;row++){
    const y=grid.top-(row+.5)*30;
    const spans=polys.flatMap(p=>spansAt(p,y)).sort((a,b)=>a[0]-b[0]);
    const merged=[];for(const s of spans){const last=merged[merged.length-1];if(last&&s[0]<=last[1])last[1]=Math.max(last[1],s[1]);else merged.push(s.slice());}
    for(const [left,right] of merged){
      const start=Math.max(0,Math.ceil((left-grid.left)/30-.5)),end=Math.min(grid.width-1,Math.floor((right-grid.left)/30-.5));
      for(let col=start;col<=end;col++){
        const i=row*grid.width+col,v=land[i];if(!v)continue;counts[v]++;
        if(prodes[i]>0&&prodes[i]<=25)pd[prodes[i]]++;
        if(gfw[i]>0&&gfw[i]<=25)gf[gfw[i]]++;if(gfw[i]===255)noGfw++;
      }
    }
  }
  const annual={};for(let y=2001;y<=2025;y++)annual[y]={prodes_ha:y>=meta.first_prodes_year?pd[y-2000]*.09:null,gfw_ha:gf[y-2000]*.09};
  return {land_ha:counts.map(n=>n*.09),annual,gfw_missing_ha:noGfw*.09};
}
function preview(source,palette){
  const width=750,b=meta.bounds,height=Math.round(width*(b[3]-b[1])/(b[2]-b[0]));
  const rgba=new Uint8ClampedArray(width*height*4),grid=meta.grid;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const xy=project.forward([b[0]+(x+.5)/width*(b[2]-b[0]),b[3]-(y+.5)/height*(b[3]-b[1])]);
    const col=Math.floor((xy[0]-grid.left)/30),row=Math.floor((grid.top-xy[1])/30);
    if(col<0||col>=grid.width||row<0||row>=grid.height)continue;
    const i=row*grid.width+col,v=land[i];if(!v)continue;
    const event=source==='land'?v:(source==='prodes'?prodes[i]:gfw[i]);
    if(source!=='land'&&(event<1||event>25))continue;
    const hex=source==='land'?palette[v]:palette.event;
    const n=parseInt(hex.slice(1),16),o=(y*width+x)*4;
    rgba[o]=n>>16;rgba[o+1]=(n>>8)&255;rgba[o+2]=n&255;rgba[o+3]=210;
  }
  postMessage({type:'preview',source,width,height,buffer:rgba.buffer},[rgba.buffer]);
}
onmessage=async({data})=>{
  try{
    if(data.type==='init'){
      meta=data.meta;project=proj4('EPSG:4326',meta.grid.proj4);
      send('Carregando cobertura MapBiomas…');land=await binary('land');
      send('Carregando PRODES…');prodes=await binary('prodes');
      send('Carregando GFW / Hansen…');gfw=await binary('gfw');
      postMessage({type:'ready'});preview('land',data.palette);
    }else if(data.type==='analyze')postMessage({type:'analysis',request:data.request,stats:summarize(data.polygons)});
    else if(data.type==='preview')preview(data.source,data.palette);
  }catch(e){postMessage({type:'error',request:data.request,message:e.message});}
};
