'use strict';
const $=id=>document.getElementById(id),fmt=(n,d=0)=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:d}).format(n);
let meta,stats,result,currentGeometry=null,currentName='Paragominas',currentFilter='all',ready=false,request=0,activeRequest=0,map,outline,selection,overlay,worker,palette,activeLayer='land',analysisToken=0;
const allLayerButtons=[...document.querySelectorAll('[data-layer]')];
const message=(text,error=false)=>{$('status').textContent=text;$('status').classList.toggle('error',error);};
function parameters(){const p={...CarbonEngine.defaults};for(const k of ['years','emission','efficacy','restoration','growth','deduction'])p[k]=Number($(k).value);p.source=$('source').value;p.start=Number($('history-start').value);return p;}
function tons(n){return fmt(Math.round(n/100)*100)+' tCO₂e';}
function buttonState(enabled){for(const id of ['upload','example','reset','download'])$(id).disabled=!enabled;}
function render(){
  if(!stats)return;
  try{result=CarbonEngine.calculate(stats,parameters());$('parameter-error').textContent='';}
  catch(e){$('parameter-error').textContent=e.message;$('download').disabled=true;return;}
  $('download').disabled=!ready;
  $('metric-area').textContent=fmt(stats.land_ha.slice(1).reduce((a,b)=>a+b,0));
  $('metric-forest').textContent=fmt(result.forest);$('metric-restoration').textContent=fmt(result.candidate);
  const container=$('methods');container.replaceChildren();
  for(const m of result.rows){
    if(currentFilter!=='all'&&m.type!==currentFilter)continue;
    const card=document.createElement('article');card.className='method-card';
    const add=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;card.append(el);return el;};
    add('span',m.tag,'tag');add('h3',m.name);add('span',m.version,'version');
    add('div',m.scenario===null?'Não aplicável':fmt(Math.round(m.scenario/100)*100),'scenario-number');
    add('span',m.scenario===null?'fora da análise automática por imóvel':'tCO₂e · cenário em '+parameters().years+' anos','scenario-unit');
    add('span',m.type==='jurisdiction'?'Enquadramento jurisdicional necessário':'Cálculo oficial pendente','method-status');
    add('p',m.type==='arr'?'Cenário comum de remoções. Área de investigação: '+fmt(result.restored)+' ha após a fração selecionada.':m.type==='redd'?'Cenário comum de emissões evitadas com histórico '+(parameters().source==='prodes'?'PRODES':'GFW')+'. Sem alocação oficial de linha de base.':'Paragominas é unidade de triagem. O potencial TREES depende de um programa jurisdicional elegível.');
    const details=document.createElement('details'),summary=document.createElement('summary'),text=document.createElement('p'),link=document.createElement('a');
    summary.textContent='Requisitos e fonte';text.textContent=m.gate;link.textContent='Consultar documentação';link.href=m.url;link.target='_blank';link.rel='noopener';details.append(summary,text,link);card.append(details);container.append(card);
  }
  $('prodes-loss').textContent=fmt(result.annual.prodes,1);$('gfw-loss').textContent=fmt(result.annual.gfw,1);
  $('prodes-carbon').textContent=tons(result.redd.prodes);$('gfw-carbon').textContent=tons(result.redd.gfw);
  const ratio=result.redd.prodes>0?(result.redd.gfw/result.redd.prodes-1)*100:null;
  $('source-difference').textContent=ratio===null?'Sem denominador PRODES para calcular diferença relativa.':'Neste cenário, GFW resulta em '+fmt(Math.abs(ratio),1)+'% '+(ratio>=0?'a mais':'a menos')+' que PRODES.';
  const rows=$('annual-rows');rows.replaceChildren();
  for(let y=2025;y>=2001;y--){const tr=document.createElement('tr');for(const v of [y,stats.annual[y].prodes_ha===null?'Não disponível':fmt(stats.annual[y].prodes_ha,2),fmt(stats.annual[y].gfw_ha,2)]){const td=document.createElement('td');td.textContent=v;tr.append(td);}rows.append(tr);}
}
function setLayer(name){activeLayer=name;allLayerButtons.forEach(b=>{const active=b.dataset.layer===name;b.classList.toggle('active',active);b.setAttribute('aria-pressed',active);});if(ready)worker.postMessage({type:'preview',source:name,palette});legend(name);}
function legend(name){
  const entries=name==='land'?[[palette[1],'Formação florestal'],[palette[2],'Pastagem'],[palette[4],'Outros usos'],[palette[6],'Outra vegetação nativa'],[palette[7],'Água']]:[[palette.event,name==='prodes'?'Desmatamento PRODES':'Perda arbórea GFW']];
  $('map-legend').replaceChildren(...entries.map(([color,text])=>{const span=document.createElement('span'),i=document.createElement('i');i.style.background=color;span.append(i,document.createTextNode(text));return span;}));
}
function geographicPolygons(geometry){return geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;}
function validateGeometry(geometry){
  const polys=geographicPolygons(geometry);let points=0;
  for(const poly of polys){if(!poly.length)throw Error('Polígono sem anel externo.');for(const ring of poly){if(ring.length<4)throw Error('Cada anel precisa de pelo menos três vértices e fechamento.');for(const c of ring){points++;if(c.length<2||!Number.isFinite(c[0])||!Number.isFinite(c[1])||Math.abs(c[0])>180||Math.abs(c[1])>90)throw Error('Coordenadas inválidas. Use longitude e latitude em WGS84.');}if(ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1])throw Error('Há um anel aberto no arquivo.');}}
  if(points>20000)throw Error('O limite excede 20 mil vértices. Simplifique a geometria antes de enviar.');
  const feature=turf.feature(geometry);
  if(turf.kinks(feature).features.length)throw Error('Há cruzamentos no limite. Corrija a geometria antes de analisar.');
  if(!turf.booleanValid(feature))throw Error('Geometria inválida. Confira os anéis e os vazios.');
  return feature;
}
function parseKml(text){
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('KML com entidades externas não é aceito.');
  const xml=new DOMParser().parseFromString(text,'application/xml');if(xml.getElementsByTagName('parsererror').length)throw Error('Não foi possível interpretar o XML do KML.');
  const local=(el,name)=>[...el.getElementsByTagNameNS('*',name)];
  const polygons=local(xml,'Polygon');if(!polygons.length)throw Error('O KML não contém polígonos. Pontos, linhas e links externos não são analisados.');
  const rings=polygons.map(poly=>{
    const outer=local(poly,'outerBoundaryIs')[0];if(!outer)throw Error('Polígono sem limite externo.');
    return [outer,...local(poly,'innerBoundaryIs')].map(boundary=>{
      const coords=local(boundary,'coordinates')[0];if(!coords)throw Error('Anel sem coordenadas.');
      return coords.textContent.trim().split(/\s+/).map(c=>c.split(',').slice(0,2).map(Number));
    });
  });
  const feature=validateGeometry({type:rings.length===1?'Polygon':'MultiPolygon',coordinates:rings.length===1?rings[0]:rings});
  // Union removes duplicate/overlapping placemarks before area accounting.
  if(rings.length>1)return turf.union(turf.featureCollection(rings.map(r=>turf.polygon(r))));
  return feature;
}
async function readUpload(file){
  if(file.size>10*1024*1024)throw Error('Arquivo maior que 10 MB.');
  const ext=file.name.split('.').pop().toLowerCase();if(ext==='kml')return parseKml(await file.text());
  if(ext!=='kmz')throw Error('Escolha um arquivo KML ou KMZ.');
  const zip=await JSZip.loadAsync(file),entries=Object.values(zip.files).filter(f=>!f.dir&&f.name.toLowerCase().endsWith('.kml'));
  if(!entries.length)throw Error('O KMZ não contém KML.');
  let total=0;for(const entry of Object.values(zip.files)){total+=entry._data?.uncompressedSize||0;if(total>25*1024*1024)throw Error('KMZ descompactado excede 25 MB.');}
  const preferred=entries.find(f=>f.name.toLowerCase()==='doc.kml');
  if(entries.length>1&&!preferred)throw Error('KMZ com vários KMLs sem doc.kml. Envie um limite consolidado.');
  return parseKml(await(preferred||entries[0]).async('string'));
}
async function analyzeFeature(feature,name){
  const token=++analysisToken;buttonState(false);message('Recortando o limite e consultando a grade de 30 m…');
  try{
    validateGeometry(feature.geometry);
    const clipped=turf.intersect(turf.featureCollection([feature,meta.boundary]));
    if(!clipped||turf.area(clipped)<1)throw Error('O limite não intersecta Paragominas. O piloto só possui dados deste município.');
    const originalArea=turf.area(feature)/10000,insideArea=turf.area(clipped)/10000;
    const fraction=Math.min(100,insideArea/originalArea*100);
    if(token!==analysisToken)return;
    currentGeometry=clipped;currentName=name;activeRequest=++request;
    $('area-name').textContent=name;$('scope-description').textContent='Área enviada · recorte municipal';
    $('upload-detail').textContent='Limite enviado: '+fmt(originalArea,2)+' ha. Interseção geométrica: '+fmt(insideArea,2)+' ha ('+fmt(fraction,1)+'%). Área final da análise será contada por centros de pixels; geometrias usam área geodésica aproximada.';
    if(selection)map.removeLayer(selection);selection=L.geoJSON(clipped,{style:{color:palette.ink,weight:3,fillOpacity:0}}).addTo(map);map.fitBounds(selection.getBounds(),{padding:[24,24]});
    worker.postMessage({type:'analyze',polygons:geographicPolygons(clipped.geometry),request:activeRequest});
  }catch(e){message(e.message,true);buttonState(ready);}
}
async function handleUpload(file){if(!file||!ready)return;buttonState(false);message('Lendo o arquivo no navegador…');try{await analyzeFeature(await readUpload(file),file.name);}catch(e){message(e.message,true);buttonState(ready);}}
function reset(){analysisToken++;activeRequest=++request;currentGeometry=null;currentName='Paragominas';stats={land_ha:meta.land_ha,annual:meta.annual};$('area-name').textContent=currentName;$('scope-description').textContent='Todo o município · limite IBGE 2024';$('upload-detail').textContent='O exemplo é um recorte geométrico de demonstração, sem vínculo com imóvel cadastrado.';if(selection){map.removeLayer(selection);selection=null;}map.fitBounds(outline.getBounds(),{padding:[15,15]});$('upload').value='';render();message('Município carregado. Bases observadas até 2025; carbono em cenário exploratório.');buttonState(ready);}
function save(name,text,type){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportAnalysis(){
  try{CarbonEngine.validate(parameters());}catch(e){message(e.message,true);return;}
  const report={created_at:new Date().toISOString(),scope:currentName,status:'exploratory_screening_not_certified',certified_potential:null,eligibility:'not_assessed',parameters:parameters(),observations:stats,scenarios:result,source_versions:meta.source_versions,processing:meta.processing,limitations:['No registry methodology implemented in full. Shared scenarios are not methodology-specific credit calculations.','Historical loss is not an official baseline. GFW loss does not equal permanent deforestation.','Restoration candidates are not eligible area. No legal or carbon-rights checks.','No quantified uncertainty. No degradation accounting. No summation across alternative methodologies.']};
  save('carbon_potential_screening.json',JSON.stringify(report,null,2),'application/json');
}
async function init(){
  if(!window.Worker||!window.DecompressionStream)throw Error('Este navegador não suporta a análise local. Use uma versão atual de Chrome, Edge, Firefox ou Safari.');
  [meta,palette]=await Promise.all([fetch('data/pilot.json').then(r=>r.json()),fetch('data/palette.json').then(r=>r.json())]);
  stats={land_ha:meta.land_ha,annual:meta.annual};
  map=L.map('map',{scrollWheelZoom:false}).setView([-3.1,-47.6],9);L.control.scale({imperial:false}).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  outline=L.geoJSON(meta.boundary,{style:{color:palette.ink,weight:2,fillOpacity:0}}).addTo(map);map.fitBounds(outline.getBounds(),{padding:[15,15]});legend('land');render();
  worker=new Worker('worker.js');worker.onmessage=({data})=>{
    if(data.type==='progress')message(data.phase);
    if(data.type==='ready'){ready=true;buttonState(true);message('Base pronta. KML e KMZ são analisados localmente, sem envio do limite.');}
    if(data.type==='preview'&&data.source===activeLayer){
      const canvas=document.createElement('canvas');canvas.width=data.width;canvas.height=data.height;canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer),data.width,data.height),0,0);
      if(overlay)map.removeLayer(overlay);overlay=L.imageOverlay(canvas.toDataURL(),[[meta.bounds[1],meta.bounds[0]],[meta.bounds[3],meta.bounds[2]]],{interactive:false,opacity:.85}).addTo(map);outline.bringToFront();selection?.bringToFront();
    }
    if(data.type==='analysis'&&data.request===activeRequest){stats=data.stats;render();buttonState(true);const area=stats.land_ha.slice(1).reduce((a,b)=>a+b,0);message(area>0?'Recorte calculado na grade de 30 m. Elegibilidade e potencial certificável continuam pendentes.':'Nenhum centro de pixel caiu no recorte. Área menor que o suporte da grade; não interpretar como ausência de potencial.',area===0);}
    if(data.type==='error'){message(data.message,true);buttonState(ready);}
  };
  worker.onerror=()=>{message('Falha na análise local. Recarregue a página para tentar novamente.',true);ready=false;buttonState(false);};
  worker.postMessage({type:'init',meta,palette});
  $('upload').addEventListener('change',e=>handleUpload(e.target.files[0]));
  const drop=$('dropzone');for(const event of ['dragover','dragleave','drop'])drop.addEventListener(event,e=>{e.preventDefault();drop.classList.toggle('drag',event==='dragover');if(event==='drop')handleUpload(e.dataTransfer.files[0]);});
  $('reset').onclick=reset;$('download').onclick=exportAnalysis;
  $('example').onclick=()=>{const b=meta.bounds,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;analyzeFeature(turf.bboxPolygon([cx-.06,cy-.05,cx+.06,cy+.05]),'Recorte de demonstração');};
  allLayerButtons.forEach(b=>b.onclick=()=>setLayer(b.dataset.layer));
  document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{currentFilter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',x===b);});render();});
  $('parameters').addEventListener('submit',e=>e.preventDefault());$('parameters').addEventListener('input',render);$('parameters').addEventListener('change',render);$('history-start').onchange=render;
  $('defaults').onclick=()=>{for(const k of ['years','emission','efficacy','restoration','growth','deduction','source'])$(k).value=CarbonEngine.defaults[k];$('history-start').value=2016;render();};
  $('csv').onclick=()=>{const lines=['year;prodes_mapped_ha;gfw_tc30_loss_ha'];for(let y=2001;y<=2025;y++)lines.push([y,stats.annual[y].prodes_ha===null?'':stats.annual[y].prodes_ha.toFixed(2),stats.annual[y].gfw_ha.toFixed(2)].join(';'));save('forest_loss_comparison.csv',lines.join('\n'),'text/csv;charset=utf-8');};
}
init().catch(e=>message('Não foi possível abrir a base. '+e.message,true));
