/* Shared scenario accounting. No registry methodology is reproduced here. */
(function(root){
  const methods=[
    {id:'vm0048',name:'Verra VM0048',version:'v1.0 + VMD0055',type:'redd',tag:'Desmatamento evitado',gate:'Dados oficiais de atividade alocados ao projeto, fatores de emissão, vazamento, risco e validação.',url:'https://verra.org/methodologies/vm0048-reducing-emissions-from-deforestation-and-forest-degradation-v1-0/'},
    {id:'m002',name:'Equitable Earth M002',version:'v1.1',type:'redd',tag:'Conservação florestal',gate:'Linha de base e biomassa centralizadas pelo programa, degradação, adicionalidade e salvaguardas. A degradação não foi quantificada neste protótipo.',url:'https://www.eq-earth.com/methodologies'},
    {id:'vm0047',name:'Verra VM0047',version:'v1.1',type:'arr',tag:'Reflorestamento e regeneração',gate:'Histórico de elegibilidade, benchmark dinâmico ou abordagem aplicável, crescimento, inventário, vazamento e risco.',url:'https://verra.org/methodologies/vm0047-afforestation-reforestation-and-revegetation-v1-1/'},
    {id:'gold',name:'Gold Standard A/R',version:'Verificar versão na avaliação do projeto',type:'arr',tag:'Florestamento e reflorestamento',gate:'Elegibilidade da terra, adicionalidade, linha de base, inventário e regras de permanência. Aprovação CCP específica não confirmada.',url:'https://goldstandardhelp.freshdesk.com/support/solutions/articles/44002543668-land-use-forests'},
    {id:'isometric',name:'Isometric Reforestation',version:'v1.1',type:'arr',tag:'Remoções por reflorestamento',gate:'Linha de base, crescimento, quantificação dos reservatórios, incerteza, durabilidade e verificação conforme o protocolo.',url:'https://icvcm.org/integrity-council-announces-assessment-decisions-on-reforestation-improved-forest-management-ifm-and-rice-cultivation-methodologies/'},
    {id:'trees',name:'ART TREES',version:'v3.0; status CCP por versão e abordagem',type:'jurisdiction',tag:'REDD+ jurisdicional',gate:'Exige enquadramento jurisdicional e integração com programa elegível. Não é aplicado automaticamente a um município ou imóvel.',url:'https://artredd.org/standards/trees-3-0/'}
  ];
  const defaults={years:20,start:2016,end:2025,emission:150,efficacy:60,restoration:25,growth:6,deduction:20,source:'prodes'};
  function validate(p){
    for(const key of ['years','start','end','emission','efficacy','restoration','growth','deduction'])if(!Number.isFinite(Number(p[key])))throw Error('Preencha todos os parâmetros com números válidos.');
    if(p.start>p.end||p.start<2001||p.end>2025)throw Error('Use um período de 2001 a 2025, com início anterior ou igual ao fim.');
    if(p.years<1||p.years>100||p.emission<0||p.emission>2000||p.growth<0||p.growth>50)throw Error('Confira o horizonte e os fatores de carbono.');
    for(const key of ['efficacy','restoration','deduction'])if(p[key]<0||p[key]>100)throw Error('Percentuais devem ficar entre 0 e 100.');
    if(!['prodes','gfw'].includes(p.source))throw Error('Fonte desconhecida.');
  }
  function calculate(stats,p){
    validate(p);
    const n=p.end-p.start+1,annual={prodes:0,gfw:0};
    for(let y=p.start;y<=p.end;y++)for(const source of ['prodes','gfw']){
      const value=stats.annual[String(y)]?.[source+'_ha'];
      if(typeof value!=='number'||!Number.isFinite(value))throw Error('Série '+source.toUpperCase()+' indisponível em '+y+'. Selecione uma janela com dados nas duas fontes.');
      annual[source]+=value;
    }
    for(const source of ['prodes','gfw'])annual[source]/=n;
    const forest=stats.land_ha[1]||0,candidate=stats.land_ha[2]||0;
    // Historical loss is a sensitivity proxy, never a VM0048 or M002 baseline.
    const redd={};
    for(const source of ['prodes','gfw'])redd[source]=Math.min(forest,annual[source]*p.years)*p.emission*(p.efficacy/100)*(1-p.deduction/100);
    const restored=candidate*p.restoration/100;
    const arr=restored*p.growth*p.years*(1-p.deduction/100);
    return {annual,redd,arr,restored,forest,candidate,rows:methods.map(m=>({...m,scenario:m.type==='arr'?arr:m.type==='redd'?redd[p.source]:null,certified_potential:null,status:m.type==='jurisdiction'?'fora_do_escopo':'pendente_de_evidencias'}))};
  }
  root.CarbonEngine={methods,defaults,calculate,validate};
  if(typeof module!=='undefined')module.exports=root.CarbonEngine;
})(typeof globalThis!=='undefined'?globalThis:this);
