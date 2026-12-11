'use strict';
window.SITRAM_V11 = ({api,el,button,title}) => {
 const rpc=(name,body={})=>api('/rest/v1/rpc/sitram_v11_'+name,{method:'POST',body});
 const writable=c=>['administrador','operador'].includes(c.cargo);
 const canRequest=c=>writable(c)||(c.cargo==='consultor'&&c.podeRequisitar===true);
 const date=v=>v?new Date(v).toLocaleString('pt-BR'):'—';
 const field=(p,label,type='text',required=false)=>{const x=el(type==='textarea'?'textarea':'input',undefined,el('label',label,p));if(type!=='textarea')x.type=type;x.required=required;return x;};
 const panel=p=>{const x=el('div',undefined,p);x.className='painel';return x;};
 const page=c=>{const r=el('div',undefined,c.root);title(r,c.nome);const msg=el('p','',r);msg.setAttribute('role','status');return {r,msg};};
 const requestList=async(status)=>{const all=[];for(let offset=0;;offset+=200){const page=await api('/rest/v1/requisicoes?'+new URLSearchParams({select:'*',order:'criado_em.desc,id.desc',limit:'200',offset:String(offset),...(status?{situacao:'eq.'+status}:{})}));all.push(...page);if(page.length<200)return all;}};
 const movements=()=>api('/rest/v1/movimentacoes?select=*&order=criado_em.desc&limit=100');
 const table=(p,headers,rows)=>{const w=el('div',undefined,p);w.className='tabela';const t=el('table',undefined,w),h=el('tr',undefined,el('thead',undefined,t));headers.forEach(v=>el('th',v,h));const body=el('tbody',undefined,t);for(const row of rows){const tr=el('tr',undefined,body);row.forEach(v=>el('td',v??'—',tr));}if(!rows.length)el('p','Nenhum registro.',p);};
 async function run(b,msg,task,done){if(b.disabled)return;b.disabled=true;msg.textContent='Registrando...';try{await task();if(msg.isConnected){msg.textContent='Operação registrada.';await done?.();}}catch(e){if(msg.isConnected)msg.textContent=e.message+' Confira o histórico antes de repetir.';}finally{b.disabled=false;}}
 function download(rows,headers,filename='sitram-movimentacoes.csv'){const cell=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';const u=URL.createObjectURL(new Blob(['\ufeff'+[headers,...rows].map(row=>row.map(cell).join(';')).join('\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
 async function formBook(c,p,msg,mode,initial){
  if(!(mode==='req'?canRequest(c):writable(c))){el('p','Seu perfil permite somente consulta.',p);return;}
  const scan=field(p,mode==='req'?'Pesquisar título ou SKU (opcional)':'Leia o SKU ou pesquise pelo título');scan.autocomplete='off';const results=el('div',undefined,p),area=el('div',undefined,p);let timer,seq=0;
  const pick=book=>{clearTimeout(timer);seq++;results.replaceChildren();area.replaceChildren();scan.value=book.sku;msg.textContent='';const f=el('form',undefined,area);f.className='painel ficha';title(f,book.titulo);el('p',`${book.sku} · ${book.localizacao||'Sem endereço'} · Físico: ${book.fisico} · Retido: ${book.retido} · Liberado: ${book.disponivel}`,f);
   const q=field(f,'Quantidade','number',true);q.min=1;q.step=1;q.max=mode==='req'?book.disponivel:2147483647-book.fisico;
   const person=field(f,mode==='req'?'Solicitante / professor':'Origem / fornecedor','text',true);person.maxLength=200;if(mode==='req'&&c.cargo==='consultor'){person.value=c.nomeUsuario||'';person.readOnly=true;}
   const dest=field(f,mode==='req'?'Destino interno':'Documento de recebimento (opcional)','text',mode==='req');dest.maxLength=200;
   const obs=field(f,'Observações','textarea');obs.maxLength=2000;const b=el('button',mode==='req'?'Registrar requisição':'Confirmar entrada',f);b.type='submit';let id=crypto.randomUUID(),committed=false;
   if(mode==='req'&&book.disponivel<1){b.disabled=true;el('p','Não há unidades liberadas.',f);}
   f.onsubmit=e=>{e.preventDefault();if(committed||b.disabled)return;const args={p_id:id,p_livro:book.livro_id,p_qtd:Number(q.value),p_obs:obs.value.trim()};if(!Number.isInteger(args.p_qtd)||args.p_qtd<1)return;
    const payload=mode==='req'?{...args,p_solicitante:person.value.trim(),p_destino:dest.value.trim()}:{...args,p_origem:person.value.trim(),p_doc:dest.value.trim()};
    if(!confirm(mode==='req'?'Registrar esta requisição?':'Confirmar recebimento e somar ao estoque?'))return;
    run(b,msg,async()=>{await rpc(mode==='req'?'requisitar':'receber',payload);committed=true;},async()=>{try{await c.carregar();}catch{}if(!f.isConnected)return;area.replaceChildren();results.replaceChildren();scan.value='';if(mode==='req')await search();msg.textContent=mode==='req'?'Requisição registrada. Nenhum saldo foi baixado.':'Entrada confirmada e registrada no histórico.';scan.focus();});};q.focus();};
  const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const availability=mode==='req'?el('label','',p):null;let only=null;if(availability){availability.style.cssText='display:flex;align-items:center;gap:8px';only=el('input',undefined,availability);only.type='checkbox';only.style.width='auto';el('span','Somente livros com saldo liberado',availability);p.insertBefore(availability,results);only.onchange=()=>search();}
  async function search(){clearTimeout(timer);const token=++seq,term=scan.value.trim();if(!term&&mode!=='req'){results.replaceChildren();return;}try{const rows=await rpc('saldos');if(token!==seq||!scan.isConnected)return;const exact=term&&rows.find(x=>String(x.sku).toUpperCase()===term.toUpperCase());if(exact&&mode!=='req'){pick(exact);return;}results.replaceChildren();const found=rows.filter(x=>norm(x.titulo+' '+x.sku).includes(norm(term))&&(!only?.checked||Number(x.disponivel)>0));if(mode==='req'){el('p',found.length+' título(s) · escolha um livro para solicitar',results);const grid=el('div',undefined,results);grid.className='v13-catalog';for(const x of found){const card=panel(grid);card.classList.add('v13-book');el('small','SKU '+x.sku,card);el('h3',x.titulo,card);el('p',Number(x.disponivel)>0?x.disponivel+' unidade(s) liberada(s)':'Sem saldo liberado',card).className=Number(x.disponivel)>0?'v13-available':'v13-error';const b=button(card,'Solicitar livro',()=>pick(x));b.disabled=Number(x.disponivel)<1;}}else for(const x of found.slice(0,12))button(results,`${x.sku} · ${x.titulo}`,()=>pick(x));if(!found.length)el('p','Nenhum livro localizado.',results);msg.textContent='';}catch(e){msg.textContent='Não foi possível consultar o saldo: '+e.message;}}
  scan.oninput=()=>{seq++;clearTimeout(timer);area.replaceChildren();results.replaceChildren();timer=setTimeout(search,300);};scan.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search();}};if(mode==='req'){button(p,'Voltar ao catálogo / atualizar saldo',()=>{area.replaceChildren();scan.value='';search();});await search();}else if(initial){scan.value=initial.codigo_catalogo;await search();}else scan.focus();
 }
 function recebimento(c,initial){const {r,msg}=page({...c,nome:'Recebimento'});el('p','Registre entradas com origem, quantidade e documento. A atualização do saldo e o histórico são salvos juntos.',r);formBook(c,r,msg,'entrada',initial);}
 async function requisicoes(c){const {r,msg}=page(c);const bar=el('div',undefined,r);bar.className='toolbar';const a=el('div',undefined,r);let version=0;
  async function list(){const v=++version;a.replaceChildren();msg.textContent='Carregando...';try{const rows=await requestList();if(v!==version||!a.isConnected)return;msg.textContent='';for(const x of rows){const p=panel(a);title(p,x.titulo+' · '+x.situacao);el('p',`${x.sku} · ${x.quantidade} un. · Solicitante: ${x.solicitante} · Destino: ${x.destino}`,p);el('p',`Criada em ${date(x.criado_em)} · ${x.observacao||'Sem observações'}`,p);el('small','Protocolo: '+x.id,p);if(writable(c)&&x.situacao==='Pendente'){const b=button(p,'Iniciar separação',()=>run(b,msg,()=>rpc('separar',{p_id:x.id}),list));}if(writable(c)&&['Pendente','Em separação'].includes(x.situacao)){const b=button(p,'Cancelar',()=>{const motivo=prompt('Motivo do cancelamento:');if(motivo?.trim())run(b,msg,()=>rpc('cancelar',{p_id:x.id,p_motivo:motivo.trim()}),list);});}if(x.motivo_cancelamento)el('p','Motivo: '+x.motivo_cancelamento,p);}if(!rows.length)el('p','Nenhuma requisição.',a);}catch(e){msg.textContent=e.message;}}
  const openCatalog=()=>{version++;a.replaceChildren();msg.textContent='';el('p','Escolha um título no catálogo. Uma requisição por SKU; a solicitação não reserva unidades. O saldo será validado novamente na separação e na expedição.',a);formBook(c,a,msg,'req');};if(canRequest(c))button(bar,'Catálogo / nova requisição',openCatalog);button(bar,c.cargo==='consultor'?'Minhas requisições':'Listar / atualizar',list);if(canRequest(c)&&c.alvo!=='notificacao')openCatalog();else await list();}
 async function expedicao(c){const {r,msg}=page(c);el('p','Confira o SKU, a quantidade e o destinatário antes de confirmar a entrega. Somente unidades liberadas podem sair.',r);const a=el('div',undefined,r);async function list(){a.replaceChildren();const host=el('div',undefined,a);msg.textContent='Carregando...';try{const rows=await requestList('Em separação');if(!host.isConnected)return;msg.textContent='';for(const x of rows){const p=panel(host);title(p,x.titulo);el('p',`${x.sku} · ${x.quantidade} un. · Destino: ${x.destino} · Solicitante: ${x.solicitante}`,p);el('small','Protocolo: '+x.id,p);if(!writable(c))continue;const f=el('form',undefined,p);f.className='ficha';const sku=field(f,'Escaneie o SKU para conferência','text',true);sku.autocomplete='off';sku.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();q.focus();}};const q=field(f,'Quantidade física conferida','number',true);q.min=1;q.step=1;const person=field(f,'Nome de quem recebeu','text',true);person.maxLength=200;const obs=field(f,'Observação / comprovante de entrega (referência)','textarea');obs.maxLength=2000;const b=el('button','Confirmar entrega e baixar estoque',f);b.type='submit';f.onsubmit=e=>{e.preventDefault();if(sku.value.trim().toUpperCase()!==String(x.sku).toUpperCase()||Number(q.value)!==x.quantidade){msg.textContent='Divergência de SKU ou quantidade. Não foi realizada nenhuma baixa.';return;}if(!person.value.trim()||!confirm('A entrega física foi realizada? Esta operação baixa o estoque.'))return;run(b,msg,()=>rpc('expedir',{p_id:x.id,p_sku:sku.value.trim(),p_qtd:Number(q.value),p_recebedor:person.value.trim(),p_obs:obs.value.trim()}),async()=>{try{await c.carregar();}catch{}await list();msg.textContent='Expedição confirmada e registrada.';});};}if(!rows.length)el('p','Nenhuma requisição em separação.',host);}catch(e){msg.textContent=e.message;}}button(r,'Atualizar fila',list);await list();}
 async function historico(c){
  const {r,msg}=page(c);el('p','Central de rastreabilidade: consulte operações já registradas e alterações de catálogo a partir da V13.',r);
  const tabs=el('div',undefined,r);tabs.className='toolbar v13-tabs';const bar=el('div',undefined,r);bar.className='toolbar';const search=el('input',undefined,bar);search.placeholder='Pesquisar livro, SKU, responsável ou detalhe';const from=field(bar,'De','date'),to=field(bar,'Até','date');const area=el('div',undefined,r);let selected='Geral',generation=0,rows=[],errors=[],names=new Map(),currentPage=0;const pageSize=50;
  const headers=['Data','Módulo','Operação','SKU','Título / referência','Quantidade','Responsável','Detalhes','Protocolo'];
  const groups=['Geral','Recebimentos','Expedições','Requisições','Qualidade','Inventários','Catálogo','Endereçamento'];
  const read=async(name,query)=>{const out=[];for(let offset=0;;offset+=200){const batch=await api('/rest/v1/'+name+'?'+new URLSearchParams({...query,limit:'200',offset:String(offset)}));if(!Array.isArray(batch))throw Error('Resposta inválida');out.push(...batch);if(batch.length<200)return out;}};
  const event=(time,group,action,x={},qty='',actor='',detail='',ref='')=>({time,group,action,sku:x.sku||'',titulo:x.titulo||'',qty,actor,detail,ref});
  const fmt=x=>[date(x.time),x.group,x.action,x.sku,x.titulo,x.qty,names.get(x.actor)||x.actor||'Não identificado',x.detail,x.ref];
  const normalize=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const day=x=>new Date(x).toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
  const filter=()=>rows.filter(x=>(!from.value||day(x.time)>=from.value)&&(!to.value||day(x.time)<=to.value)&&normalize(fmt(x).join(' ')).includes(normalize(search.value)));
  function draw(){if(!area.isConnected)return;area.replaceChildren();const filtered=filter();currentPage=Math.max(0,Math.min(currentPage,Math.ceil(filtered.length/pageSize)-1));el('p',`${filtered.length} registro(s) · ${selected}`,area);if(errors.length){for(const e of errors)el('p','Consulta indisponível — '+e,area).className='v13-error';}if(!filtered.length){el('p',errors.length?'Nenhum registro disponível nas consultas bem-sucedidas.':'Nenhum registro encontrado.',area);return;}table(area,headers,filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize).map(fmt));const pager=el('div',undefined,area);pager.className='toolbar';button(pager,'Anterior',()=>{currentPage--;draw();}).disabled=currentPage===0;el('span',`Página ${currentPage+1} de ${Math.ceil(filtered.length/pageSize)}`,pager);button(pager,'Próxima',()=>{currentPage++;draw();}).disabled=(currentPage+1)*pageSize>=filtered.length;}
  const tasks={
   movimentos:async()=> (await read('movimentacoes',{select:'*',order:'criado_em.desc,id.desc'})).map(x=>event(x.criado_em,x.tipo==='Entrada'?'Recebimentos':'Expedições',x.tipo,x,x.quantidade,x.responsavel,`Saldo ${x.saldo_anterior} → ${x.saldo_posterior} | ${x.localizacao||'—'} | ${x.origem_destino||'—'} | Documento/recebedor: ${x.comprovante||'—'} | ${x.observacao||''}`,x.requisicao_id||x.id)),
   requisicoes:async()=> (await read('requisicoes',{select:'*',order:'criado_em.desc,id.desc'})).flatMap(x=>[event(x.criado_em,'Requisições','Solicitação criada',x,x.quantidade,x.criado_por,`${x.solicitante} → ${x.destino} | ${x.observacao||''} | Atual: ${x.situacao}`,x.id),...(x.separado_em?[event(x.separado_em,'Requisições','Separação iniciada',x,x.quantidade,x.separado_por,x.destino,x.id)]:[]),...(x.encerrado_em?[event(x.encerrado_em,'Requisições',x.situacao,x,x.quantidade,x.encerrado_por,x.motivo_cancelamento||x.destino,x.id)]:[])]),
   qualidade:async()=> (await read('qualidade_inspecoes',{select:'id,sku,titulo,inspecionados,nao_conformes,tipo,descricao,situacao,responsavel,criado_em,acao,resolvido_por,resolvido_em',order:'criado_em.desc,id.desc'})).flatMap(x=>[event(x.criado_em,'Qualidade','Inspeção',x,x.inspecionados,x.responsavel,`${x.nao_conformes} não conformes | ${x.tipo||''} | ${x.descricao||''} | Situação atual: ${x.situacao}`,x.id),...(x.resolvido_em?[event(x.resolvido_em,'Qualidade','Liberação',x,x.nao_conformes,x.resolvido_por,x.acao||'',x.id)]:[])]),
   inventarios:async()=>{const [invs,items]=await Promise.allSettled([read('inventarios',{select:'id,responsavel,iniciado_em,finalizado_em',order:'iniciado_em.desc,id.desc'}),read('inventario_itens',{select:'inventario_id,livro_id,sku,titulo,local_esperado,local_contado,quantidade_esperada,quantidade_contada,conferido_em',order:'inventario_id.asc,livro_id.asc'})]);const out=[],problems=[];if(invs.status==='fulfilled'){for(const x of invs.value){out.push(event(x.iniciado_em,'Inventários','Inventário iniciado',{titulo:'Inventário'},'',x.responsavel,'',x.id));if(x.finalizado_em)out.push(event(x.finalizado_em,'Inventários','Inventário finalizado',{titulo:'Inventário'},'',x.responsavel,'',x.id));}}else problems.push('Inventários: '+invs.reason.message);if(items.status==='fulfilled'){const owners=new Map((invs.status==='fulfilled'?invs.value:[]).map(x=>[x.id,x.responsavel]));for(const x of items.value)out.push(event(x.conferido_em,'Inventários',x.local_esperado===x.local_contado&&x.quantidade_esperada===x.quantidade_contada?'Conferência conforme':'Divergência',x,x.quantidade_contada,owners.get(x.inventario_id),`Local ${x.local_esperado} → ${x.local_contado} | Qtd ${x.quantidade_esperada} → ${x.quantidade_contada}`,x.inventario_id));}else problems.push('Conferências: '+items.reason.message);return {out,problems};},
   auditoria:async()=> (await read('sitram_auditoria',{select:'id,criado_em,responsavel,tipo,sku,titulo,detalhe',order:'criado_em.desc,id.desc'})).map(x=>event(x.criado_em,x.tipo==='Endereçamento'?'Endereçamento':'Catálogo',x.tipo,x,'',x.responsavel,Object.entries(x.detalhe||{}).map(([k,v])=>`${k}: ${typeof v==='object'&&v!==null?JSON.stringify(v):v??'—'}`).join(' | '),String(x.id)))
  };
  async function load(){const token=++generation;const tab=selected;rows=[];errors=[];currentPage=0;area.replaceChildren();msg.textContent='Consultando registros…';const keys=tab==='Geral'?Object.keys(tasks):tab==='Recebimentos'||tab==='Expedições'?['movimentos']:tab==='Requisições'?['requisicoes']:tab==='Qualidade'?['qualidade']:tab==='Inventários'?['inventarios']:['auditoria'];const results=await Promise.allSettled(keys.map(k=>tasks[k]()));if(token!==generation||!area.isConnected)return;for(let i=0;i<results.length;i++){const x=results[i];if(x.status==='fulfilled'){if(Array.isArray(x.value))rows.push(...x.value);else{rows.push(...x.value.out);errors.push(...x.value.problems);}}else errors.push(keys[i]+': '+x.reason.message);}rows=rows.filter(x=>x.time&&(tab==='Geral'||x.group===tab)).sort((a,b)=>new Date(b.time)-new Date(a.time));try{const profiles=await read('perfis',{select:'id,nome',order:'id.asc'});if(token!==generation||!area.isConnected)return;names=new Map(profiles.map(x=>[x.id,x.nome]));}catch{}if(token!==generation||!area.isConnected)return;msg.textContent='Registros visíveis ao seu perfil. Cadastro e endereçamento: a partir da V13; conferências anteriores mostram o último registro por título.';draw();}
  for(const group of groups){const b=button(tabs,group,()=>{selected=group;for(const node of tabs.children)node.classList.toggle('active',node===b);load();});b.classList.toggle('active',group===selected);}
  search.oninput=from.onchange=to.onchange=()=>{currentPage=0;draw();};button(bar,'Exportar CSV',()=>download(filter().map(fmt),headers,'sitram-historico-'+normalize(selected)+'.csv'));button(bar,'Atualizar',load);await load();
 }
 return {'Recebimento':recebimento,'Requisições':requisicoes,'Expedição':expedicao,'Histórico':historico};
};

'use strict';
(() => {
const BASE = 'https://qhelxoouqououpsleyyo.supabase.co';
const KEY = 'sb_publishable_K5y8_p6ym-Nm22vQfD8iIw_KYy4bwCm';
let session = null;
async function api(path, {method='GET', body, auth=true, representation=false} = {}) {
    const headers = {apikey: KEY, Accept: 'application/json'};
    if (auth) {
        if (!session?.access_token) throw new Error('Entre novamente no SITRAM.');
        headers.Authorization = 'Bearer ' + session.access_token;
    }
    if (representation) headers.Prefer = 'return=representation';
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let response;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
        response = await fetch(BASE + path, {method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error'});
        const raw = await response.text();
        let data = null;
        try { data = raw ? JSON.parse(raw) : null; } catch { throw new Error('Resposta inesperada do Supabase (HTTP '+response.status+').'); }
        if (!response.ok) throw new Error('HTTP '+response.status+': '+(data?.msg || data?.message || data?.error_description || data?.error || 'Solicitação recusada'));
        return data;
    } catch (error) {
        if (error.name === 'AbortError') throw new Error('O Supabase não respondeu em 15 segundos. Confira a rede do SENAI.');
        if (error instanceof TypeError) throw new Error('Falha de rede ao acessar o Supabase. Verifique se o domínio do projeto é permitido pela rede.');
        throw error;
    } finally { clearTimeout(timer); }
}
const supabase = {
    auth: {
        async getSession() { return {data:{session},error:null}; },
        async signInWithPassword(credentials) {
            try {
                session = await api('/auth/v1/token?grant_type=password', {method:'POST', body:credentials, auth:false});
                if (!session?.access_token || !session?.user?.id) throw new Error('Resposta de login incompleta.');
                return {data:{session},error:null};
            } catch(error) { session=null; return {data:null,error}; }
        },
        async signOut() {
            try { if(session) await api('/auth/v1/logout?scope=local',{method:'POST'}); return {error:null}; }
            catch(error) { return {error}; }
            finally {session=null;}
        }
    },
    from(table) {
        const query = new URLSearchParams();
        let single = false;
        const run = async () => {
            try {
                const data = await api('/rest/v1/'+encodeURIComponent(table)+'?'+query);
                if (single && (!Array.isArray(data)||data.length!==1)) throw new Error('Perfil não encontrado ou acesso não autorizado.');
                return {data:single?data[0]:data,error:null};
            } catch(error) {return {data:null,error};}
        };
        const builder = {
            select(columns) {query.set('select',columns);return builder;},
            eq(field,value) {query.set(field,'eq.'+value);return builder;},
            order(field) {query.set('order',field+'.asc');return builder;},
            single() {single=true;return builder;},
            then(resolve,reject) {return run().then(resolve,reject);}
        };
        return builder;
    }
};
const el=(tag,text,parent)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(parent)parent.append(n);return n};const button=(p,t,fn)=>{const b=el('button',t,p);b.onclick=fn;return b};const title=(r,t)=>el('h2',t,r);const sum=a=>a.reduce((s,l)=>s+Number(l.quantidade_informada),0);
function tabela(root,livros){const w=el('div',undefined,root);w.className='tabela';const t=el('table',undefined,w);const h=el('tr',undefined,el('thead',undefined,t));['SKU','Título','Endereço','Quantidade','Status'].forEach(x=>el('th',x,h));const body=el('tbody',undefined,t);for(const l of livros){const r=el('tr',undefined,body);[l.codigo_catalogo,l.titulo,l.localizacao_original,l.quantidade_informada,l.status].forEach(x=>el('td',x??'—',r));}return w;}
function dashboard(c){
 const root=el('div',undefined,c.root);root.className='dash12';
 const fmt=n=>Number(n).toLocaleString('pt-BR');
 const pct=(a,b)=>b?(100*a/b).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':'—';
 const total=(a,key)=>a.reduce((s,x)=>s+Number(x[key]||0),0);
 const dateKey=d=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
 const dateText=d=>new Date(d).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
 const shift=(key,n)=>{const d=new Date(key+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 const short=k=>k.slice(8,10)+'/'+k.slice(5,7);
 const header=el('div',undefined,root);header.className='d12-head';const intro=el('div',undefined,header);el('small','SITRAM / GESTÃO LOGÍSTICA',intro);title(intro,'Painel operacional');el('p','Visão consolidada dos registros do laboratório.',intro);
 const controls=el('div',undefined,header);controls.className='d12-controls';const period=el('select',undefined,el('label','Período dos indicadores',controls));[7,30,90].forEach(n=>{const o=el('option',`Últimos ${n} dias`,period);o.value=n;});period.value='30';const refresh=button(controls,'↻ Atualizar',()=>load());
 const msg=el('p','',root);msg.className='d12-note';msg.setAttribute('role','status');const content=el('div',undefined,root);let version=0;

 const palette=['#34d399','#60a5fa','#fb7185','#fbbf24','#94a3b8'];
 function svgNode(parent,tag,attrs={},value){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(value!==undefined)e.textContent=value;parent.append(e);return e;}
 function svgChart(parent,w,h,label){const host=el('div',undefined,parent);host.style.cssText='background:#0b1c30;border:1px solid #294866;border-radius:10px;padding:12px;min-width:0';const svg=svgNode(host,'svg',{viewBox:`0 0 ${w} ${h}`,width:'100%',height:'auto',role:'img','aria-label':label,style:'display:block;width:100%;height:auto;max-height:320px;overflow:visible;font-family:system-ui,sans-serif'});svgNode(svg,'title',{},label);return svg;}
 function txt(svg,x,y,value,anchor='start',size=12,color='#dbeafe'){return svgNode(svg,'text',{x,y,'text-anchor':anchor,'font-size':size,fill:color},value);}
 function columns(parent,bins){const w=680,h=250,svg=svgChart(parent,w,h,'Gráfico de entradas e saídas por período');const max=Math.max(1,...bins.flatMap(x=>[x.entrada,x.saida]));const axis=Math.max(4,Math.ceil(max/4)*4),bottom=204,top=22,group=606/bins.length;for(let j=0;j<=4;j++){const y=bottom-(bottom-top)*j/4;svgNode(svg,'line',{x1:52,y1:y,x2:665,y2:y,stroke:'#2b4661','stroke-dasharray':'3 4'});txt(svg,45,y+4,fmt(axis*j/4),'end',11);}bins.forEach((b,i)=>{const x=55+i*group+group/2,bw=Math.min(27,group*.27);[[b.entrada,palette[0],-bw-3],[b.saida,palette[1],3]].forEach(([n,color,offset])=>{const height=n/axis*(bottom-top);const rect=svgNode(svg,'rect',{x:x+offset,y:bottom-Math.max(height,1),width:bw,height:Math.max(height,1),rx:2,fill:color});svgNode(rect,'title',{},fmt(n)+' unidades');txt(svg,x+offset+bw/2,bottom-Math.max(height,1)-5,fmt(n),'middle',10);});txt(svg,x,222,short(b.start),'middle',11);if(b.start!==b.end)txt(svg,x,237,'a '+short(b.end),'middle',10,'#a6c3db');});}
 function donut(parent,label,parts){const sum=parts.reduce((a,b)=>a+Number(b[1]),0);const svg=svgChart(parent,420,180,label);const cx=91,cy=89,r=56,circ=2*Math.PI*r;svgNode(svg,'circle',{cx,cy,r,fill:'none',stroke:'#30455c','stroke-width':19});let offset=0;for(const [name,n,color] of parts){if(sum&&n>0){const len=n/sum*circ;const arc=svgNode(svg,'circle',{cx,cy,r,fill:'none',stroke:color,'stroke-width':19,'stroke-dasharray':`${len} ${circ-len}`,'stroke-dashoffset':-offset,transform:`rotate(-90 ${cx} ${cy})`});svgNode(arc,'title',{},name+': '+fmt(n));offset+=len;}}txt(svg,cx,86,fmt(sum),'middle',20);txt(svg,cx,103,sum?'Total':'Sem registros','middle',10,'#a6c3db');parts.forEach(([name,n,color],i)=>{const y=38+i*34;svgNode(svg,'rect',{x:172,y:y-10,width:11,height:11,rx:2,fill:color});txt(svg,190,y,name,'start',13);txt(svg,406,y,fmt(n),'end',13);});}
 function section(parent,name,detail){const p=el('section',undefined,parent);p.className='d12-panel';el('h3',name,p);if(detail)el('p',detail,p).className='d12-note';return p;}
 function metric(parent,name,value,detail,tone=''){const p=el('div',undefined,parent);p.className='d12-metric '+tone;el('small',name,p);el('strong',value,p);el('span',detail,p);return p;}
 function grid(parent,cls='d12-grid'){const p=el('div',undefined,parent);p.className=cls;return p;}
 function warn(parent,result){el('p','Dados indisponíveis: '+result.reason.message,parent).className='d12-error';}
 function meter(parent,label,n,max,tone=''){const row=el('div',undefined,parent);row.className='d12-meter';const top=el('div',undefined,row);el('span',label,top);el('b',fmt(n)+' / '+fmt(max),top);const track=el('div',undefined,row);track.className='d12-track';const fill=el('div',undefined,track);fill.className=tone;fill.style.width=(max?Math.max(0,Math.min(100,n/max*100)):0)+'%';}
 function table(parent,headers,rows){const wrap=el('div',undefined,parent);wrap.className='tabela';const t=el('table',undefined,wrap);const h=el('tr',undefined,el('thead',undefined,t));headers.forEach(v=>el('th',v,h));const b=el('tbody',undefined,t);rows.forEach(row=>{const tr=el('tr',undefined,b);row.forEach(v=>el('td',v??'—',tr));});if(!rows.length)el('p','Nenhum registro no período.',parent).className='d12-note';}
 // Use small pages rather than assuming PostgREST returns every record in one response.
 async function all(name,query){let rows=[];const pageSize=200;for(let offset=0;;offset+=pageSize){const p=new URLSearchParams({...query,limit:String(pageSize),offset:String(offset)});const page=await api('/rest/v1/'+name+'?'+p);if(!Array.isArray(page))throw Error('Resposta inesperada de '+name);rows.push(...page);if(page.length<pageSize)return rows;}}
 const isOk=r=>r.status==='fulfilled';
 async function load(){const token=++version;refresh.disabled=true;content.replaceChildren();msg.textContent='Consultando registros no Supabase…';const days=Number(period.value),today=dateKey(new Date()),first=shift(today,1-days),tomorrow=shift(today,1);const since=first+'T00:00:00-03:00',until=tomorrow+'T00:00:00-03:00';
 const [books,quality,moves,req,inv]=await Promise.allSettled([
 all('livros',{select:'id,codigo_catalogo,titulo,localizacao_original,quantidade_informada',order:'id.asc'}),
 all('qualidade_inspecoes',{select:'id,livro_id,inspecionados,nao_conformes,situacao,criado_em',order:'id.asc'}),
 all('movimentacoes',{select:'id,sku,titulo,tipo,quantidade,origem_destino,criado_em',order:'criado_em.desc,id.desc',criado_em:'gte.'+since,and:'(criado_em.lt.'+until+')'}),
 all('requisicoes',{select:'id,situacao',order:'id.asc'}),
 api('/rest/v1/inventarios?select=id,iniciado_em,finalizado_em&finalizado_em=not.is.null&order=finalizado_em.desc,id.desc&limit=1')
 ]);
 if(token!==version||!root.isConnected)return;refresh.disabled=false;msg.textContent='Consultas concluídas às '+dateText(new Date())+' · Atualização sob demanda. Estoque e filas mostram a situação atual.';
 const stock=section(content,'Posição atual do estoque','Quantidade física não é sinônimo de quantidade liberada.');const sg=grid(stock);
 if(isOk(books)){const b=books.value;const physical=total(b,'quantidade_informada');metric(sg,'Títulos cadastrados',fmt(b.length),'SKUs no catálogo');metric(sg,'Estoque físico',fmt(physical),'Unidades registradas');metric(sg,'Títulos sem estoque',fmt(b.filter(x=>Number(x.quantidade_informada)===0).length),'Quantidade física igual a zero');
 if(isOk(quality)){const q=quality.value;const blocked=total(q.filter(x=>x.situacao==='Bloqueado'),'nao_conformes');const pending=total(q.filter(x=>x.situacao==='Pendente'),'nao_conformes');const reserved=new Map();q.filter(x=>['Bloqueado','Pendente'].includes(x.situacao)).forEach(x=>{const id=String(x.livro_id);reserved.set(id,(reserved.get(id)||0)+Number(x.nao_conformes));});const available=b.reduce((s,x)=>s+Math.max(0,Number(x.quantidade_informada)-(reserved.get(String(x.id))||0)),0);metric(sg,'Unidades liberadas',fmt(available),'Disponíveis por SKU','good');metric(sg,'Unidades bloqueadas',fmt(blocked),'Não conformidades abertas','bad');metric(sg,'Unidades pendentes',fmt(pending),'Aguardando avaliação','wait');donut(stock,'Distribuição do estoque por situação',[['Liberado',available,palette[0]],['Bloqueado',blocked,palette[2]],['Pendente',pending,palette[3]]]);if(physical!==available+blocked+pending)el('p','Atenção: existem retenções incompatíveis com o saldo físico. Revise os registros de qualidade.',stock).className='d12-error';}else{metric(sg,'Unidades liberadas','—','Consulta de qualidade indisponível');warn(stock,quality);}}
 else warn(stock,books);
 const ops=section(content,'Fluxo de movimentações',`Entradas e saídas registradas de ${short(first)} a ${short(today)} (incluindo hoje).`);if(isOk(moves)){const m=moves.value,entries=total(m.filter(x=>x.tipo==='Entrada'),'quantidade'),outs=total(m.filter(x=>x.tipo==='Saída'),'quantidade');const mg=grid(ops);metric(mg,'Entradas',fmt(entries),'Unidades recebidas','good');metric(mg,'Saídas',fmt(outs),'Unidades expedidas','blue');metric(mg,'Saldo do período',fmt(entries-outs),'Entradas menos saídas');
 const step=days===7?1:days===30?5:15, bins=[];for(let i=0;i<days;i+=step){const start=shift(first,i),end=shift(first,Math.min(days-1,i+step-1));bins.push({start,end,entrada:0,saida:0});}for(const x of m){const k=dateKey(new Date(x.criado_em));const bin=bins.find(v=>k>=v.start&&k<=v.end);if(bin){if(x.tipo==='Entrada')bin.entrada+=Number(x.quantidade);if(x.tipo==='Saída')bin.saida+=Number(x.quantidade);}}
 const legend=el('p','',ops);legend.className='d12-legend';el('span','● Entradas',legend).style.color=palette[0];el('span','● Saídas',legend).style.color=palette[1];columns(ops,bins);if(!m.length)el('p','Nenhuma movimentação registrada neste período.',ops).className='d12-note';}
 else warn(ops,moves);
 const dual=grid(content,'d12-dual');const qual=section(dual,'Controle de qualidade','Inspeções realizadas no período selecionado.');if(isOk(quality)){const q=quality.value.filter(x=>{const k=dateKey(new Date(x.criado_em));return k>=first&&k<=today;});const inspected=total(q,'inspecionados'),nc=total(q,'nao_conformes');const qg=grid(qual);metric(qg,'Inspecionadas',fmt(inspected),'Unidades registradas em inspeções');metric(qg,'Não conformes',fmt(nc),'Detectadas durante inspeções','bad');metric(qg,'Conformidade',pct(inspected-nc,inspected),'Conformes / inspecionadas','good');donut(qual,'Conformidade das inspeções',[['Conformes',inspected-nc,palette[0]],['Não conformes',nc,palette[2]]]);}else warn(qual,quality);
 const requests=section(dual,'Requisições','Fila atual, sem filtro de data. As solicitações não reservam estoque.');if(isOk(req)){const r=req.value;const rg=grid(requests);for(const [label,tone] of [['Pendente','wait'],['Em separação','blue'],['Expedida','good'],['Cancelada','']])metric(rg,label,fmt(r.filter(x=>x.situacao===label).length),'Requisições',tone);donut(requests,'Situação das requisições',[['Pendente',r.filter(x=>x.situacao==='Pendente').length,palette[3]],['Em separação',r.filter(x=>x.situacao==='Em separação').length,palette[1]],['Expedida',r.filter(x=>x.situacao==='Expedida').length,palette[0]],['Cancelada',r.filter(x=>x.situacao==='Cancelada').length,palette[4]]]);button(requests,'Abrir expedição',()=>c.render('Expedição'));}else warn(requests,req);
 const lower=grid(content,'d12-dual');const occ=section(lower,'Ocupação das estantes','Posições com estoque físico positivo; não representa percentual de capacidade volumétrica.');if(isOk(books)){const occupied=new Set(books.value.filter(x=>Number(x.quantidade_informada)>0).map(x=>String(x.localizacao_original||'').trim().toUpperCase()).filter(x=>/^C[1-4]N[1-5]$/.test(x)));metric(occ,'Posições ocupadas',fmt(occupied.size)+' / 20',pct(occupied.size,20)+' das posições');for(let col=1;col<=4;col++)meter(occ,'Coluna C'+col,[...occupied].filter(x=>x.startsWith('C'+col+'N')).length,5,'blue');const invalid=books.value.filter(x=>Number(x.quantidade_informada)>0&&!/^C[1-4]N[1-5]$/.test(String(x.localizacao_original||'').trim().toUpperCase())).length;if(invalid)el('p',fmt(invalid)+' título(s) com estoque e endereço fora de C1N1–C4N5.',occ).className='d12-error';button(occ,'Consultar mapa',()=>c.render('Mapa do estoque'));}else warn(occ,books);
 const inventory=section(lower,'Acuracidade de inventário','Último inventário finalizado visível ao seu perfil. Acuracidade considera quantidade e endereço dos títulos conferidos.');if(isOk(inv)){const last=inv.value?.[0];if(!last){el('p','Nenhum inventário finalizado disponível para este perfil.',inventory);donut(inventory,'Inventário sem registros',[['Sem divergência',0,palette[0]],['Com divergência',0,palette[2]]]);}else{el('p','Finalizado em '+dateText(last.finalizado_em),inventory).className='d12-note';const im=el('p','Consultando conferências…',inventory);try{const [items,roster]=await Promise.all([all('inventario_itens',{select:'livro_id,local_esperado,local_contado,quantidade_esperada,quantidade_contada',inventario_id:'eq.'+last.id,order:'livro_id.asc'}),all('inventario_lista',{select:'livro_id',inventario_id:'eq.'+last.id,order:'livro_id.asc'})]);if(token!==version||!inventory.isConnected)return;im.remove();const good=items.filter(x=>x.local_esperado===x.local_contado&&x.quantidade_esperada===x.quantidade_contada).length;const ig=grid(inventory);metric(ig,'Acuracidade',pct(good,items.length),'Títulos conferidos sem divergência','good');metric(ig,'Divergências',fmt(items.length-good),'Títulos conferidos com diferença','bad');metric(ig,'Cobertura',pct(items.length,roster.length),'Conferidos / previstos');donut(inventory,'Resultado do inventário',[['Sem divergência',good,palette[0]],['Com divergência',items.length-good,palette[2]],['Não conferidos',Math.max(0,roster.length-items.length),palette[4]]]);}catch(e){im.textContent='Dados indisponíveis: '+e.message;im.className='d12-error';}}}else warn(inventory,inv);button(inventory,'Abrir inventário',()=>c.render('Inventário'));
 const recent=section(content,'Últimas movimentações','Até 8 registros do período selecionado.');if(isOk(moves))table(recent,['Data','Operação','Livro / SKU','Quantidade','Origem / destino'],moves.value.slice(0,8).map(x=>[dateText(x.criado_em),x.tipo,x.titulo+' · '+x.sku,fmt(x.quantidade),x.origem_destino]));else warn(recent,moves);button(recent,'Ver histórico',()=>c.render('Histórico'));
 const shortcuts=section(content,'Acesso rápido');const links=el('div',undefined,shortcuts);links.className='d12-controls';['Recebimento','Requisições','Expedição','Qualidade','Inventário','Catálogo'].forEach(x=>button(links,x,()=>c.render(x)));
 el('p','Indicadores calculados a partir dos registros disponíveis no banco. Movimentações anteriores à V11 ou feitas fora dos fluxos registrados não aparecem no histórico.',content).className='d12-note';
 }
 period.onchange=()=>load();load();
}
function catalogo(c){title(c.root,'Catálogo de livros');const bar=el('div',undefined,c.root);bar.className='toolbar';const f=el('input',undefined,bar);f.id='filtro';f.placeholder='Título ou SKU';const loc=el('select',undefined,bar);el('option','Todas as localizações',loc).value='';for(const x of [...new Set(c.livros.map(l=>l.localizacao_original).filter(Boolean))].sort())el('option',x,loc);const cat=el('select',undefined,bar);el('option','Todas as categorias',cat).value='';for(const x of [...new Set(c.livros.map(l=>l.categoria).filter(Boolean))].sort())el('option',x,cat);const status=el('select',undefined,bar);el('option','Todos os status',status).value='';['Disponível','Sem estoque'].forEach(x=>el('option',x,status));const area=el('div',undefined,c.root);const filtered=()=>c.livros.filter(l=>`${l.titulo} ${l.codigo_catalogo}`.toLowerCase().includes(f.value.toLowerCase())&&(!loc.value||l.localizacao_original===loc.value)&&(!cat.value||l.categoria===cat.value)&&(!status.value||l.status===status.value));const draw=()=>{area.replaceChildren();tabela(area,filtered())};f.oninput=loc.onchange=cat.onchange=status.onchange=draw;button(bar,'Exportar CSV',()=>{const safe=x=>'"'+String(x??'').replace(/^[=+@\-]/,"'$&").replaceAll('"','""')+'"';const csv=['SKU;Título;Localização;Quantidade;Status',...filtered().map(l=>[l.codigo_catalogo,l.titulo,l.localizacao_original,l.quantidade_informada,l.status].map(safe).join(';'))].join('\n');const u=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));const a=el('a');a.href=u;a.download='sitram.csv';a.click();URL.revokeObjectURL(u);});draw();}
const normalizar = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function mapa(c){
 title(c.root,'Mapa de armazenamento');
 const bar=el('div',undefined,c.root);bar.className='toolbar';
 const busca=el('input',undefined,bar);busca.placeholder='Localizar livro por título ou SKU';busca.setAttribute('aria-label','Localizar livro no mapa');busca.value=c.nome==='Mapa do estoque'?$('busca').value:'';
 const limpar=button(bar,'Limpar pesquisa',()=>{busca.value='';$('busca').value='';draw();busca.focus();});
 const info=el('p',undefined,c.root);info.setAttribute('role','status');
 const grid=el('div',undefined,c.root);grid.className='estantes mapa-pesquisa';
 const detail=el('div',undefined,c.root);
 function draw(){
  const q=normalizar(busca.value), encontrados=q?c.livros.filter(l=>normalizar(l.titulo).includes(q)||normalizar(l.codigo_catalogo).includes(q)):[];
  const locais=new Set(encontrados.filter(l=>Number(l.quantidade_informada)>0).map(l=>String(l.localizacao_original??'').trim().toUpperCase()).filter(x=>/^C[1-4]N[1-5]$/.test(x)));
  grid.replaceChildren();detail.replaceChildren();
  info.textContent=q?`${encontrados.length} título(s) encontrado(s) · ${locais.size} posição(ões) com estoque destacada(s).`:'Digite um título ou SKU para destacar sua localização. Nível 5 no topo; nível 1 na base.';
  for(let i=1;i<=4;i++){
   const col=el('div',undefined,grid);col.className='estante';el('small','COLUNA '+i,col);
   for(let n=5;n>=1;n--){
    const code=`C${i}N${n}`,ls=c.livros.filter(l=>String(l.localizacao_original??'').trim().toUpperCase()===code);
    const hit=locais.has(code);const btn=button(col,`${code} · ${sum(ls)} un.${hit?' · LOCALIZADO':''}`,()=>{detail.replaceChildren();title(detail,code);tabela(detail,ls);});
    btn.classList.toggle('localizado',hit);btn.classList.toggle('atenuado',!!q&&!hit);btn.setAttribute('aria-label',code+(hit?' — resultado da pesquisa':''));
   }
  }
  if(q){title(detail,'Resultados da pesquisa');if(encontrados.length)tabela(detail,encontrados);else el('p','Nenhum livro encontrado.',detail);}
 }
 busca.oninput=()=>{if(c.nome==='Mapa do estoque')$('busca').value=busca.value;draw();};draw();
}
function scanner(c){
 title(c.root,'Central de identificação');
 el('p','Leia ou digite o código. Materiais conhecidos abrem automaticamente.',c.root);
 const f=el('form',undefined,c.root), i=el('input',undefined,f);
 i.required=true;i.placeholder='Código de barras';i.autocomplete='off';
 const b=el('button','Consultar / cadastrar',f), msg=el('p','',c.root);
 let timer, busy=false;
 const lookup=async (manual=false)=>{clearTimeout(timer);const code=i.value.trim().toUpperCase();if(!code||busy||!f.isConnected)return;
 const location=/^C[1-4]N[1-5]$/.test(code);
 if(!manual&&!location&&!livros.some(x=>String(x.codigo_catalogo).toUpperCase()===code)){msg.textContent='Aguardando código conhecido. Para novo cadastro, confirme em Consultar / cadastrar.';return;}
 busy=true;b.disabled=true;i.readOnly=true;msg.textContent='Consultando...';
 try{await c.carregar();if(!f.isConnected)return;const l=livros.find(x=>String(x.codigo_catalogo).toUpperCase()===code);
 if(location){c.root.replaceChildren();button(c.root,'← Nova leitura',()=>render('Leitor de códigos'));title(c.root,'Localização '+code);tabela(c.root,livros.filter(x=>x.localizacao_original===code));}
 else if(l||manual) ficha(c,l,code);else msg.textContent='Código não encontrado. Confirme para cadastrar.';
 }catch(err){msg.textContent=err.message;}finally{busy=false;b.disabled=false;i.readOnly=false;}};
 i.oninput=()=>{clearTimeout(timer);msg.textContent='';timer=setTimeout(()=>lookup(false),300);};
 f.onsubmit=e=>{e.preventDefault();lookup(true);};i.focus();
}
function receber(c,l,code){
 c.root.replaceChildren();button(c.root,'← Nova leitura',()=>render('Leitor de códigos'));
 abas(c,l,code,'receber');
 if(!operacoesV11){el('p','Módulo V11 não carregado. Confira index.html e sitram-operacoes-v11.js.',c.root);return;}
 return telas['Recebimento']({...c,nome:'Recebimento'},l);
}
function abas(c,l,code,active){if(!l)return;const bar=el('div',undefined,c.root);bar.className='toolbar';const edit=button(bar,'Ficha / edição',()=>ficha(c,l,code));edit.classList.toggle('active',active==='editar');if(['administrador','operador'].includes(c.cargo)){const r=button(bar,'Receber livros',()=>receber(c,l,code));r.classList.toggle('active',active==='receber');}}
function ficha(c,l,code){
 const root=c.root;root.replaceChildren();button(root,'← Nova leitura',()=>render('Leitor de códigos'));title(root,l?.titulo||'Cadastrar novo título');
 abas(c,l,code,'editar');const editable=['administrador','operador'].includes(c.cargo);const f=el('form',undefined,root);f.className='painel ficha';
 const fields={};function field(key,label,value,type='text'){const wrap=el('label',label,f);const input=el(type==='textarea'?'textarea':'input',undefined,wrap);if(type!=='textarea')input.type=type;input.value=value??'';input.disabled=!editable;fields[key]=input;return input;}
 field('codigo_catalogo','SKU / código de barras',l?.codigo_catalogo||code).readOnly=true;
 field('titulo','Título',l?.titulo).required=true;
 const loc=el('select',undefined,el('label','Localização',f));el('option','Selecione',loc).value='';for(let a=1;a<=4;a++)for(let n=1;n<=5;n++)el('option',`C${a}N${n}`,loc);loc.value=l?.localizacao_original||'';loc.required=true;loc.disabled=!editable;fields.localizacao_original=loc;
 const q=field('quantidade_informada','Quantidade',l?.quantidade_informada??0,'number');q.readOnly=!!l;q.min=0;q.max=2147483647;q.step=1;q.required=true;
 field('categoria','Categoria',l?.categoria);field('descricao','Descrição',l?.descricao,'textarea');field('capa_url','URL da capa',l?.capa_url,'url');
 el('p','Status atual: '+(l?.status||'Novo cadastro'),f);const msg=el('p','',f);msg.setAttribute('role','status');
 if(!editable){msg.textContent=l?'Seu perfil permite somente consulta.':'Código não cadastrado. Seu perfil não permite cadastrar.';return;}
 const save=el('button',l?'Salvar alterações':'Cadastrar livro',f);save.type='submit';
 f.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;save.disabled=true;msg.textContent='Salvando...';try{const body=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value.trim()]));body.quantidade_informada=Number(q.value);if(!body.titulo)throw Error('Informe o título.');if(l){delete body.codigo_catalogo;delete body.quantidade_informada;}const path='/rest/v1/livros'+(l?'?'+new URLSearchParams({id:'eq.'+l.id}):'');const result=await api(path,{method:l?'PATCH':'POST',body,representation:true});if(!Array.isArray(result)||result.length!==1)throw Error('Nenhum registro foi salvo. Confira as permissões.');await c.carregar();if(f.isConnected){ficha(c,result[0],code);c.avisar('Livro salvo com sucesso.');}}catch(err){msg.textContent=err.message;}finally{save.disabled=false;}};
}
function inventario(c){
 const root=c.root;title(root,'Inventário e acuracidade');const msg=el('p','Carregando...',root);const area=el('div',undefined,root);const writable=['administrador','operador'].includes(c.cargo);
 const path='/rest/v1/inventarios';const itemsPath='/rest/v1/inventario_itens';
 const ok=x=>x.local_esperado===x.local_contado&&x.quantidade_esperada===x.quantidade_contada;
 const report=(p,items,roster)=>{const good=items.filter(ok).length;el('p',`${items.length} títulos conferidos | ${good} corretos | ${items.length-good} divergentes | Acuracidade: ${items.length?(100*good/items.length).toFixed(1)+'%':'—'}`,p);const w=el('div',undefined,p);w.className='tabela';const t=el('table',undefined,w);const cols=['SKU','Título','Local sistema','Local físico','Qtd sistema','Qtd física','Resultado'];const h=el('tr',undefined,t);cols.forEach(x=>el('th',x,h));const rows=items.map(x=>[x.sku,x.titulo,x.local_esperado,x.local_contado,x.quantidade_esperada,x.quantidade_contada,ok(x)?'Correto':'Divergência']); roster.filter(l=>!items.some(x=>String(x.livro_id)===String(l.livro_id))).forEach(l=>rows.push([l.sku,l.titulo,'','','','','Pendente']));rows.forEach(row=>{const r=el('tr',undefined,t);row.forEach(x=>el('td',x??'—',r));});button(p,'Exportar relatório CSV',()=>{const safe=x=>'"'+String(x??'').replace(/^[=+@\-]/,"'$&").replaceAll('"','""')+'"';const u=URL.createObjectURL(new Blob(['\ufeff'+[cols,...rows].map(r=>r.map(safe).join(';')).join('\n')],{type:'text/csv'}));const a=el('a');a.href=u;a.download='inventario.csv';a.click();URL.revokeObjectURL(u);});};
 async function open(inv){area.replaceChildren();msg.textContent='Carregando conferências...';try{const items=await api(itemsPath+'?'+new URLSearchParams({inventario_id:'eq.'+inv.id,order:'conferido_em.asc'}));const roster=await api('/rest/v1/inventario_lista?'+new URLSearchParams({inventario_id:'eq.'+inv.id,select:'inventario_id,livro_id,sku,titulo',order:'titulo.asc'}));if(!area.isConnected)return;msg.textContent='';button(area,'← Inventários',()=>list(false));title(area,'Inventário '+new Date(inv.iniciado_em).toLocaleString('pt-BR'));el('p',inv.finalizado_em?'Finalizado':'Em andamento',area);const pending=roster.length-items.length;const stats=el('div',undefined,area);stats.className='cards';for(const [label,n] of [['Total',roster.length],['Conferidos',items.length],['Pendentes',pending],['Divergentes',items.filter(x=>!ok(x)).length]]){const card=el('div',undefined,stats);card.className='card';el('span',label,card);el('strong',n,card);}const progress=el('progress',undefined,area);progress.max=Math.max(1,roster.length);progress.value=items.length;const listBox=el('div',undefined,area);listBox.hidden=true;const toggle=button(area,'Ver lista',()=>{listBox.hidden=!listBox.hidden;toggle.textContent=listBox.hidden?'Ver lista':'Ocultar lista';});const filter=el('select',undefined,listBox);for(const x of ['Todos','Conferidos','Pendentes','Divergentes'])el('option',x,filter);const tableWrap=el('div',undefined,listBox);tableWrap.className='tabela';function drawList(){tableWrap.replaceChildren();const t=el('table',undefined,tableWrap);const h=el('tr',undefined,t);['SKU','Título','Situação'].forEach(x=>el('th',x,h));for(const l of roster){const item=items.find(x=>String(x.livro_id)===String(l.livro_id));const status=!item?'Pendente':ok(item)?'Conforme':'Divergente';if(filter.value!=='Todos'&&!(filter.value==='Conferidos'&&item)&&!(filter.value==='Pendentes'&&!item)&&!(filter.value==='Divergentes'&&item&&!ok(item)))continue;const r=el('tr',undefined,t);el('td',l.sku,r);el('td',l.titulo,r);const cell=el('td',status,r);cell.className='inv-'+status.toLowerCase();}}filter.onchange=drawList;drawList();if(!inv.finalizado_em&&writable&&inv.responsavel===session.user.id){const scan=el('input',undefined,area);scan.placeholder='Leia o código do livro';scan.autocomplete='off';const formArea=el('div',undefined,area);let timer;function lookup(){if(!scan.isConnected)return;const code=scan.value.trim().toUpperCase();if(!code)return;const l=livros.find(x=>String(x.codigo_catalogo).toUpperCase()===code);if(!l){msg.textContent='Código não localizado.';return;}if(!roster.some(x=>String(x.livro_id)===String(l.id))){msg.textContent='Título fora da lista inicial.';return;}if(items.some(x=>String(x.livro_id)===String(l.id))&&!confirm('Título já conferido. Deseja recontar?')){scan.value='';return;}msg.textContent='';formArea.replaceChildren();title(formArea,l.titulo);const f=el('form',undefined,formArea);f.className='painel ficha';const loc=el('select',undefined,el('label','Localização física (coluna e nível)',f));el('option','Selecione',loc).value='';for(let a=1;a<=4;a++)for(let n=1;n<=5;n++)el('option',`C${a}N${n}`,loc);loc.required=true;const q=el('input',undefined,el('label','Quantidade contada',f));q.type='number';q.min=0;q.max=2147483647;q.step=1;q.required=true;const save=el('button','Registrar conferência',f);save.type='submit';f.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;save.disabled=true;scan.disabled=true;try{await api('/rest/v1/rpc/conferir_inventario',{method:'POST',body:{p_inv:inv.id,p_livro:l.id,p_local:loc.value,p_qtd:Number(q.value)}});const result=await api(itemsPath+'?'+new URLSearchParams({inventario_id:'eq.'+inv.id,livro_id:'eq.'+l.id}));await open(inv);if(result.length){const x=result[0];msg.textContent=(ok(x)?'Conforme':'Divergência')+' — esperado: '+x.quantidade_esperada+' em '+x.local_esperado+'; contado: '+x.quantidade_contada+' em '+x.local_contado;}}catch(err){msg.textContent=err.message;save.disabled=false;scan.disabled=false;}};scan.value='';loc.focus();}scan.oninput=()=>{clearTimeout(timer);timer=setTimeout(lookup,300);};scan.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(timer);lookup();}};scan.focus();const finish=button(area,'Finalizar inventário',async()=>{if(!items.length||!confirm('Finalizar inventário? '+pending+' títulos pendentes. Pendentes não entram na acuracidade.'))return;finish.disabled=true;try{const r=await api(path+'?'+new URLSearchParams({id:'eq.'+inv.id,finalizado_em:'is.null'}),{method:'PATCH',body:{finalizado_em:new Date().toISOString()},representation:true});if(r.length!==1)throw Error('Não foi possível finalizar.');await open(r[0]);}catch(err){msg.textContent=err.message;finish.disabled=false;}});}if(inv.finalizado_em)report(area,items,roster);}catch(err){msg.textContent=err.message;}}
 async function list(resume=true){area.replaceChildren();msg.textContent='Carregando inventários...';try{const data=await api(path+'?order=iniciado_em.desc');if(!area.isConnected)return;msg.textContent='';const active=data.find(x=>!x.finalizado_em&&x.responsavel===session.user.id);if(active&&resume){await open(active);return;}if(writable&&!active){const b=button(area,'Iniciar inventário',async()=>{b.disabled=true;try{const r=await api(path,{method:'POST',body:{},representation:true});await open(r[0]);}catch(err){msg.textContent=err.message;b.disabled=false;}});}for(const inv of data)button(area,new Date(inv.iniciado_em).toLocaleString('pt-BR')+' — '+(inv.finalizado_em?'Finalizado':'Em andamento'),()=>open(inv));if(!data.length)el('p','Nenhum inventário registrado.',area);}catch(err){msg.textContent=err.message+' — Confira a instalação do SQL de inventário.';}}list();
}
function qualidade(c){
 const root=c.root;title(root,'Controle de qualidade');const bar=el('div',undefined,root);bar.className='toolbar';const msg=el('p','',root);msg.setAttribute('role','status');const area=el('div',undefined,root);const writable=['administrador','operador'].includes(c.cargo);const path='/rest/v1/qualidade_inspecoes';
 const cols='id,livro_id,sku,titulo,inspecionados,nao_conformes,tipo,descricao,situacao,responsavel,criado_em,acao,resolvido_por,resolvido_em';
 async function registros(){return api(path+'?select='+cols+'&order=criado_em.desc');}
 function nova(){area.replaceChildren();msg.textContent='';if(!writable){el('p','Seu perfil permite somente consulta.',area);return;}const scan=el('input',undefined,area);scan.placeholder='Escaneie o SKU do livro';scan.autocomplete='off';const formArea=el('div',undefined,area);let timer,busy=false;async function lookup(){clearTimeout(timer);if(!scan.isConnected||busy||!scan.value.trim())return;const code=scan.value.trim().toUpperCase();const l=livros.find(x=>String(x.codigo_catalogo).toUpperCase()===code);if(!l){msg.textContent='Código não encontrado.';return;}busy=true;try{await c.carregar();const book=livros.find(x=>x.id===l.id);const rows=await registros();if(!scan.isConnected)return;const reserved=rows.filter(x=>x.livro_id===book.id&&x.situacao!=='Liberado').reduce((s,x)=>s+x.nao_conformes,0);const available=book.quantidade_informada-reserved;formArea.replaceChildren();title(formArea,book.titulo);el('p',`SKU: ${code} · ${book.localizacao_original} · Físico: ${book.quantidade_informada} · Liberado: ${available} · Retido: ${reserved}`,formArea);const f=el('form',undefined,formArea);f.className='painel ficha';function field(label,tag='input'){return el(tag,undefined,el('label',label,f));}const q=field('Quantidade inspecionada');q.type='number';q.min=1;q.max=available;q.required=true;const nc=field('Quantidade não conforme');nc.type='number';nc.min=0;nc.max=available;nc.value=0;nc.required=true;const tipo=field('Tipo de não conformidade','select');['','Páginas rasgadas','Material molhado ou úmido','Capa danificada','Erro de impressão','Páginas faltantes','Sujeira ou contaminação','Identificação incorreta','Outros'].forEach(x=>el('option',x,tipo));const desc=field('Descrição da ocorrência','textarea');const status=field('Destinação','select');['Bloqueado','Pendente'].forEach(x=>el('option',x,status));const photo=field('Fotografia opcional');photo.type='file';photo.accept='image/*';const save=el('button','Registrar inspeção',f);save.type='submit';save.disabled=available<1;scan.value='';msg.textContent='';q.focus();f.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;save.disabled=true;scan.disabled=true;try{let foto=null;if(photo.files[0]){if(photo.files[0].size>15000000)throw Error('Foto muito grande (máximo 15 MB).');const bmp=await createImageBitmap(photo.files[0]);const canvas=document.createElement('canvas');const scale=Math.min(1,1000/Math.max(bmp.width,bmp.height));canvas.width=Math.max(1,Math.round(bmp.width*scale));canvas.height=Math.max(1,Math.round(bmp.height*scale));canvas.getContext('2d').drawImage(bmp,0,0,canvas.width,canvas.height);bmp.close();foto=canvas.toDataURL('image/jpeg',0.7);}await api('/rest/v1/rpc/registrar_qualidade',{method:'POST',body:{p_livro:book.id,p_inspecionados:Number(q.value),p_nc:Number(nc.value),p_tipo:tipo.value,p_descricao:desc.value,p_situacao:status.value,p_foto:foto}});if(!f.isConnected)return;nova();msg.textContent='Inspeção registrada com sucesso.';}catch(err){msg.textContent=err.message+' Confira o histórico antes de repetir.';save.disabled=false;scan.disabled=false;}};}catch(err){msg.textContent=err.message;}finally{busy=false;}}scan.oninput=()=>{clearTimeout(timer);timer=setTimeout(lookup,300);};scan.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();lookup();}};scan.focus();}
 async function lista(open){area.replaceChildren();msg.textContent='Carregando...';const panel=el('div',undefined,area);try{const all=await registros();if(!panel.isConnected)return;msg.textContent='';const rows=open?all.filter(x=>x.situacao!=='Liberado'):all;const total=all.reduce((s,x)=>s+x.inspecionados,0),nc=all.reduce((s,x)=>s+x.nao_conformes,0);el('p',`Inspecionadas: ${total} · Não conformes: ${nc} · Conformidade: ${total?(100*(total-nc)/total).toFixed(1)+'%':'—'}`,panel);for(const x of rows){const p=el('div',undefined,panel);p.className='painel';el('h3',x.titulo+' · '+x.situacao,p);el('p',`${x.sku} · ${new Date(x.criado_em).toLocaleString('pt-BR')} · ${x.nao_conformes}/${x.inspecionados} não conformes`,p);el('p',[x.tipo,x.descricao,x.acao].filter(Boolean).join(' — '),p);button(p,'Ver evidência',async()=>{try{const r=await api(path+'?select=foto&id=eq.'+x.id);if(!r[0]?.foto){msg.textContent='Sem fotografia.';return;}if(!r[0].foto.startsWith('data:image/jpeg;base64,'))throw Error('Formato inválido');const img=el('img',undefined,p);img.src=r[0].foto;img.alt='Evidência da inspeção';img.style.maxWidth='100%';}catch(e){msg.textContent=e.message;}});if(x.situacao!=='Liberado'&&c.cargo==='administrador'){const a=el('textarea',undefined,el('label','Ação corretiva',p));const b=button(p,'Liberar unidades',async()=>{if(!a.value.trim()||!confirm('Confirma a liberação de todas as unidades desta ocorrência?'))return;b.disabled=true;try{await api('/rest/v1/rpc/resolver_qualidade',{method:'POST',body:{p_id:x.id,p_acao:a.value}});await lista(open);}catch(e){msg.textContent=e.message;b.disabled=false;}});}}if(!rows.length)el('p','Nenhum registro.',panel);}catch(e){msg.textContent=e.message;}}
 button(bar,'Nova inspeção',nova);button(bar,'Ocorrências',()=>lista(true));button(bar,'Histórico',()=>lista(false));if(c.alvo==='notificacao')lista(true);else nova();
}
// V14 — central de notificações, leitura individual e atualização periódica.
let alertas=[], alertasErro='', alertasProntos=false, alertasIntervalo=null, alertasVoo=null, alertasGeracao=0;
let alertasDesenhar=null;
function alertasBadge(){
 const b=$('notificacoes-topo');if(!b)return;
 const n=alertas.filter(x=>!x.lida).length;
 $('notificacoes-contador').textContent=alertasErro?'!':!alertasProntos?'…':n>99?'99+':String(n);
 b.setAttribute('aria-label',alertasErro?'Notificações: consulta indisponível':`Notificações: ${n} não lidas`);
}
function pararAlertas(){clearInterval(alertasIntervalo);alertasIntervalo=null;alertasGeracao++;alertasVoo=null;alertas=[];alertasErro='';alertasProntos=false;alertasDesenhar=null;alertasBadge();}
function atualizarAlertas(){
 if(!session?.user?.id||!cargo)return Promise.resolve();if(alertasVoo)return alertasVoo;
 const g=alertasGeracao,uid=session.user.id;
 alertasVoo=(async()=>{try{
  const rows=await api('/rest/v1/rpc/sitram_v14_notificacoes',{method:'POST',body:{}});
  if(g!==alertasGeracao||session?.user?.id!==uid)return;
  if(!Array.isArray(rows))throw Error('Resposta inválida da central.');
  alertas=rows;alertasProntos=true;alertasErro='';
 }catch(e){if(g===alertasGeracao&&session?.user?.id===uid)alertasErro=e.message;}
 finally{if(g===alertasGeracao){alertasVoo=null;alertasBadge();alertasDesenhar?.();}}})();return alertasVoo;
}
function iniciarAlertas(){pararAlertas();atualizarAlertas();alertasIntervalo=setInterval(()=>{if(!document.hidden)atualizarAlertas();},30000);}
async function lerAlertas(chaves){
 const g=alertasGeracao,uid=session?.user?.id;
 if(!uid||!chaves.length)return;
 // Esperar a consulta em andamento antes da gravação, evitando mostrar estado antigo.
 if(alertasVoo)await alertasVoo;
 for(let i=0;i<chaves.length;i+=500){if(g!==alertasGeracao||session?.user?.id!==uid)return;await api('/rest/v1/rpc/sitram_v14_marcar_lidas',{method:'POST',body:{p_chaves:chaves.slice(i,i+500)}});}
 if(g===alertasGeracao)await atualizarAlertas();
}
function notificacoes(c){
 const root=c.root;const host=el('div',undefined,root);host.className='v14-center';
 title(host,'Central de notificações');el('p','Acompanhe os alertas operacionais e o andamento das requisições. Atualização automática a cada 30 segundos com o site aberto.',host);
 const bar=el('div',undefined,host);bar.className='toolbar';
 const status=el('select',undefined,bar);status.setAttribute('aria-label','Filtrar leitura');['Todas','Não lidas','Lidas'].forEach(x=>el('option',x,status));
 const categoria=el('select',undefined,bar);categoria.setAttribute('aria-label','Categoria');['Todas as categorias','Requisições',...(['administrador','operador'].includes(c.cargo)?['Qualidade','Inventário']:[])].forEach(x=>el('option',x,categoria));
 const busca=el('input',undefined,bar);busca.placeholder='Pesquisar alertas';busca.setAttribute('aria-label','Pesquisar alertas');
 const refresh=button(bar,'Atualizar',()=>atualizarAlertas());const mark=button(bar,'Marcar todas como lidas',()=>action(()=>lerAlertas(alertas.filter(x=>!x.lida).map(x=>x.chave))));
 const msg=el('p','',host);msg.setAttribute('role','status');const feedback=el('p','',host);feedback.setAttribute('role','alert');const stats=el('div',undefined,host);stats.className='v14-stats';const list=el('div',undefined,host);list.className='v14-list';let busy=false,page=0;
 async function action(fn){if(busy)return;busy=true;feedback.textContent='';draw();try{await fn();}catch(e){if(host.isConnected)feedback.textContent='Não foi possível registrar a leitura: '+e.message;}finally{busy=false;draw();}}
 function draw(){if(!host.isConnected)return;const unread=alertas.filter(x=>!x.lida).length;stats.replaceChildren();for(const [label,n] of [['Não lidas',unread],['Atenção à qualidade',alertas.filter(x=>x.prioridade==='urgente').length],['Ações operacionais',alertas.filter(x=>x.prioridade==='acao').length]]){if(label!=='Não lidas'&&c.cargo==='consultor')continue;const d=el('div',undefined,stats);el('small',label,d);el('strong',alertasProntos?n:'—',d);}
  mark.disabled=busy||!unread||!!alertasErro;refresh.disabled=!!alertasVoo;msg.textContent=alertasErro?'Não foi possível atualizar: '+alertasErro+(alertasProntos?' · Exibindo última consulta.':''):!alertasProntos?'Consultando notificações…':`${alertas.length} alerta(s) · A leitura não encerra a pendência.`;
  list.replaceChildren();const rows=alertas.filter(x=>(status.value==='Todas'||(status.value==='Lidas'?x.lida:!x.lida))&&(categoria.value==='Todas as categorias'||x.categoria===categoria.value)&&`${x.titulo} ${x.detalhe}`.toLocaleLowerCase('pt-BR').includes(busca.value.toLocaleLowerCase('pt-BR')));
  if(!rows.length){el('p',alertasErro?'Consulta indisponível.':!alertasProntos?'Aguarde a consulta.':'Nenhum alerta neste filtro.',list);return;}
  page=Math.max(0,Math.min(page,Math.ceil(rows.length/25)-1));for(const x of rows.slice(page*25,page*25+25)){const card=el('article',undefined,list);card.className='v14-alert '+(x.lida?'lida':'nova')+' '+(['urgente','acao'].includes(x.prioridade)?x.prioridade:'info');const head=el('div',undefined,card);head.className='v14-alert-head';el('small',x.categoria+' · '+(x.lida?'Lida':'Não lida'),head);el('small',new Date(x.data).toLocaleString('pt-BR'),head);el('h3',x.titulo,card);el('p',x.detalhe,card);const tools=el('div',undefined,card);tools.className='toolbar';if(!x.lida){const b=button(tools,'Marcar como lida',()=>action(()=>lerAlertas([x.chave])));b.disabled=busy||!!alertasErro;}if(['Requisições','Expedição','Qualidade','Inventário'].includes(x.destino))button(tools,'Abrir '+x.destino,()=>{c.render(x.destino,'notificacao');});}
  const pager=el('div',undefined,list);pager.className='toolbar';button(pager,'Anterior',()=>{page--;draw();}).disabled=page===0;el('small',`Página ${page+1} de ${Math.ceil(rows.length/25)}`,pager);button(pager,'Próxima',()=>{page++;draw();}).disabled=(page+1)*25>=rows.length;
 }
 status.onchange=categoria.onchange=busca.oninput=()=>{page=0;draw();};alertasDesenhar=draw;draw();atualizarAlertas();
}

const v15Refs=[
 ['GS1 Brasil','Captura de dados','Identificação automática e redução de erros de digitação. Aplicação: leitura de SKU e etiquetas de localização.','https://www.gs1br.org/captura'],
 ['GS1 Brasil','Rastreabilidade de produtos','Identificação e registro de eventos ao longo do fluxo. Aplicação: histórico de operações.','https://blog.gs1br.org/o-que-voce-ainda-precisa-saber-sobre-rastreabilidade-de-produtos/'],
 ['Microsoft Dynamics 365','Warehouse management overview','Integração do recebimento, armazenamento, qualidade e expedição. Aplicação: arquitetura funcional do SITRAM.','https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/warehouse-management-overview'],
 ['Microsoft Dynamics 365','Inventory locations','Localizações de armazenamento e coleta. Aplicação: endereços C1N1 a C4N5.','https://learn.microsoft.com/en-us/dynamics365/supply-chain/inventory/inventory-locations'],
 ['Microsoft Learn','Quality control and quality management','Bloqueio de estoque e gestão da qualidade. Aplicação: unidades retidas e liberação autorizada.','https://learn.microsoft.com/en-us/training/modules/configure-work-quality-control-dyn365-supply-chain-mgmt/'],
 ['Oracle','Cycle Counting','Contagens periódicas para verificar a precisão do estoque. Aplicação: inventário físico e divergências.','https://docs.oracle.com/cd/E18727-01/doc.121/e13450/T291651T292438.htm'],
 ['Oracle','Self Service Procurement','Pesquisa de itens e acompanhamento de requisições. Aplicação: solicitação digital interna, adaptada ao laboratório.','https://docs.oracle.com/en/cloud/saas/procurement/25d/oaprc/introduction-to-the-self-service-procurement-application.html'],
 ['Oracle WMS','Intelligent Cycle Counting','Priorização de contagens baseada em dados. Referência para a evolução da inteligência operacional; o SITRAM não replica o modelo preditivo Oracle.','https://docs.oracle.com/en/cloud/saas/warehouse-management/26d/owaig/intelligent-cycle-counting.html']
];
function v15Panel(p){const x=el('section',undefined,p);x.className='v15-panel';return x;}
function sobreSitram(c){const host=el('div',undefined,c.root);host.className='v15';const hero=v15Panel(host);hero.classList.add('v15-hero');el('small','PROJETO EDUCACIONAL • LOGÍSTICA',hero);el('h2','SITRAM.',hero);el('h3','Sistema Integrado de Tratamento e Rastreabilidade de Materiais',hero);el('p','Tecnologia, organização e inteligência aplicadas à logística do laboratório SENAI.',hero);
 const nums=el('div',undefined,hero);nums.className='v15-grid';for(const [n,t] of [['4','Estantes'],['20','Endereços logísticos'],['1','Plataforma integrada']]){const x=v15Panel(nums);el('strong',n,x);el('p',t,x);}
 const h=v15Panel(host);el('h3','Nossa história',h);el('p','O SITRAM nasceu de uma situação de aprendizagem sobre recebimento e identificação de livros do laboratório de logística. A proposta foi reunir os dados dos materiais, suas localizações, quantidades e condições em uma ferramenta digital, aproveitando o leitor de códigos de barras existente. O mapa representa quatro estantes com cinco níveis cada, numerados de baixo para cima. A posição C1N5 foi destinada à consulta.',h);el('p','O projeto evoluiu de um catálogo e mapa de estoque para uma plataforma inspirada em sistemas WMS, com inventário, qualidade, requisições internas, expedição, histórico, indicadores e notificações. É um protótipo educacional: os benefícios esperados devem ser validados em testes, não são resultados de produtividade já comprovados.',h);
 const timeline=v15Panel(host);el('h3','Evolução do projeto',timeline);for(const [t,d] of [['Identificar','SKU, leitura de código de barras e cadastro'],['Localizar','Mapa e endereçamento das 20 posições'],['Conferir','Inventários e divergências'],['Controlar','Qualidade e segregação de unidades retidas'],['Movimentar','Recebimento, requisição e expedição'],['Gerenciar','Dashboard, histórico integrado e notificações'],['Orientar','Dicas operacionais e assistência opcional por IA']]){const row=el('div',undefined,timeline);row.className='v15-step';el('strong',t,row);el('p',d,row);}
 const goal=v15Panel(host);el('h3','Propósito e metodologia',goal);el('p','Centralizar as informações, tornar a identificação e a localização mais rápidas, registrar responsáveis e apoiar decisões com dados. O desenvolvimento incremental adapta práticas de logística à estrutura e às necessidades do laboratório, sem empréstimos externos nem regras de reposição mínima presumidas.',goal);el('h3','Tecnologia',goal);el('p','Interface HTML, CSS e JavaScript hospedada no GitHub Pages; banco PostgreSQL e autenticação no Supabase; leitor USB de códigos de barras. A IA, quando configurada, usa uma função de servidor separada.',goal);
 el('h3','Fundamentação técnica',host);el('p','Referências consultadas em 11/12/2026. São fontes de fundamentação e comparação; não representam parceria, certificação ou adoção integral dos padrões e produtos citados.',host);const grid=el('div',undefined,host);grid.className='v15-grid';for(const [org,t,d,url] of v15Refs){const p=v15Panel(grid);el('small',org,p);el('h3',t,p);el('p',d,p);const a=el('a','Consultar fonte oficial ↗',p);a.href=url;a.target='_blank';a.rel='noopener noreferrer';}
}
const v15Topics={recebimento:['Como conferir um recebimento?','Confira SKU, quantidade, condição física, origem e endereço antes de registrar a entrada.'],inventario:['Como tratar uma divergência?','Reconferir a quantidade e a localização; registrar a divergência e solicitar revisão antes de ajustar o saldo.'],qualidade:['O que fazer com livros danificados?','Identifique a ocorrência, registre a quantidade e mantenha as unidades retidas até avaliação autorizada.'],requisicao:['Como solicitar um livro?','Abra Requisições, pesquise no catálogo, selecione o livro com saldo liberado e informe quantidade e destino.'],expedicao:['Como preparar uma expedição?','Confira a requisição, o SKU e a quantidade; verifique a disponibilidade e registre a entrega.'],indicadores:['Como interpretar os indicadores?','Compare entradas e saídas no período, conformidade das inspeções e acuracidade do último inventário.']};
function intelligence(c){const host=el('div',undefined,c.root);host.className='v15';const hero=v15Panel(host);hero.classList.add('v15-hero');el('small','APOIO À DECISÃO • SOMENTE CONSULTA',hero);el('h2','SITRAM Intelligence',hero);el('p','Prioridades operacionais baseadas nos alertas do sistema e orientações de boas práticas. Nenhuma sugestão altera o estoque automaticamente.',hero);const live=v15Panel(host);el('h3','O que merece atenção agora?',live);const refresh=button(live,'Atualizar recomendações',load);const results=el('div',undefined,live);results.className='v15-grid';const status=el('p','',live);status.setAttribute('role','status');
 async function load(){refresh.disabled=true;status.textContent='Consultando notificações...';results.replaceChildren();try{await atualizarAlertas();if(!host.isConnected)return;if(alertasErro||!alertasProntos)throw Error(alertasErro||'Consulta ainda indisponível.');const groups=[['Qualidade','Materiais retidos','Avalie as ocorrências e registre ações corretivas. Libere apenas quando autorizado.',x=>x.destino==='Qualidade'],['Expedição','Entregas aguardando conferência','Confira SKU, quantidade e destinatário antes da baixa.',x=>x.destino==='Expedição'],['Requisições','Solicitações aguardando separação','Organize as separações e confira o saldo liberado.',x=>x.destino==='Requisições'&&x.prioridade==='acao'],['Inventário','Divergências para revisão','Reconferir quantidades e localizações antes de qualquer ajuste.',x=>x.destino==='Inventário'&&x.chave.startsWith('inv:')],['Inventário','Inventário em andamento','Retome a conferência e finalize quando estiver completa.',x=>x.destino==='Inventário'&&x.chave.startsWith('aberto:')],['Requisições','Acompanhe suas solicitações','Consulte o status das suas requisições e aguarde a entrega.',x=>x.destino==='Requisições'&&x.prioridade==='info']];let count=0;for(const [dest,t,d,match] of groups){const a=alertas.filter(match);if(!a.length)continue;count++;const p=v15Panel(results);el('small',a.length+' alerta(s) • '+a.filter(x=>!x.lida).length+' não lido(s)',p);el('h3',t,p);el('p',d,p);button(p,'Abrir '+dest,()=>c.render(dest));}status.textContent=count?'Recomendações geradas por regras, com base nos alertas disponíveis.':'Nenhuma recomendação derivada dos alertas neste momento. Isso não garante ausência de outras pendências.';}catch(e){status.textContent='Não foi possível obter recomendações atuais: '+e.message;}finally{refresh.disabled=false;}}
 const guide=v15Panel(host);el('h3','Assistente de procedimentos',guide);el('p','Escolha uma dúvida para consultar a orientação local. Se o Gemini estiver configurado pelo administrador, é possível solicitar uma explicação complementar. Apenas o tema genérico é enviado ao provedor; não são enviados dados de estoque, nomes, fotos ou registros.',guide);const select=el('select',undefined,guide);for(const [k,[label]] of Object.entries(v15Topics)){const opt=el('option',label,select);opt.value=k;}const answer=el('p',v15Topics[select.value][1],guide);answer.className='v15-answer';const aiout=el('p','',guide);aiout.className='v15-answer';aiout.setAttribute('role','status');const ai=button(guide,'Explicar com Gemini (opcional)',async()=>{ai.disabled=true;const key=select.value;select.disabled=true;aiout.textContent='Consultando Gemini...';try{const r=await api('/functions/v1/sitram-intelligence',{method:'POST',body:{tema:key}});if(!r?.resposta)throw Error('Resposta vazia.');aiout.textContent='Gemini • orientação complementar, sujeita a erros:\n'+r.resposta;}catch(e){aiout.textContent='IA indisponível ou ainda não configurada. A orientação local permanece disponível. '+e.message;}finally{ai.disabled=false;select.disabled=false;}});select.onchange=()=>{answer.textContent=v15Topics[select.value][1];aiout.textContent='';};load();}

function pendente(c){title(c.root,c.nome);const p=el('div',undefined,c.root);p.className='painel';el('h3','Módulo planejado — ainda não implementado',p);el('p','Esta versão não executa operações neste módulo. A migração do banco e as regras transacionais precisam ser implementadas e testadas antes de liberar alterações de estoque.',p);}
const $ = id => document.getElementById(id);
// V11 integrada — os módulos são definidos no próprio arquivo.
const operacoesV11 = window.SITRAM_V11({api,el,button,title});
const telas = {
 'Dashboard': dashboard, 'Catálogo': catalogo, 'Mapa do estoque': mapa,
 'Leitor de códigos': scanner, 'Recebimento': operacoesV11['Recebimento'],
 'Requisições': operacoesV11['Requisições'], 'Expedição': operacoesV11['Expedição'],
 'Qualidade': qualidade, 'Inventário': inventario, 'Histórico': operacoesV11['Histórico'],
 'Usuários': pendente, 'Notificações': notificacoes, 'Sobre o SITRAM': sobreSitram, 'SITRAM Intelligence': intelligence
};
let livros = [], cargo = '', atual = 'Dashboard', podeRequisitar=false, nomeUsuario='';
async function carregar() {
    const { data, error } = await supabase.from('livros').select('*').order('titulo');
    if (error) throw error;
    livros = data;
}
function render(nome = atual, alvo = '') {
    if (!cargo) return;
    atual = nome;
    alertasDesenhar=null;
    $('conteudo').replaceChildren();
    telas[nome]({ root: $('conteudo'), livros, cargo, nome, alvo, supabase, carregar, render, podeRequisitar, nomeUsuario,
        avisar: t => $('aviso').textContent = t });
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.textContent === nome));
}
async function iniciar(session) {
    if (!session) {
        pararAlertas();
        cargo = ''; livros = []; podeRequisitar=false; nomeUsuario='';
        $('busca').value = '';
        $('conteudo').replaceChildren();
        $('login').hidden = false; $('app').hidden = true;
        return;
    }
    const r = await supabase.from('perfis').select('cargo,ativo,nome,pode_requisitar').eq('id', session.user.id).single();
    if (r.error) throw Error('Erro ao consultar perfil: '+r.error.message);
    if (!r.data?.ativo) throw Error('Perfil não autorizado. Confira a tabela perfis no Supabase.');
    cargo = r.data.cargo; podeRequisitar=r.data.pode_requisitar===true; nomeUsuario=r.data.nome||'';
    await carregar();
    $('login').hidden = true; $('app').hidden = false;
    $('aviso').textContent = '';
    iniciarAlertas();
    render(cargo==='consultor'&&podeRequisitar?'Requisições':'Dashboard');
}
for (const nome of Object.keys(telas)) {
    const b = document.createElement('button');
    b.textContent = nome; b.onclick = () => render(nome); $('nav').append(b);
}
$('auth').addEventListener('submit', async e => {
    e.preventDefault();
    if ($('entrar').disabled) return;
    $('entrar').disabled = true;
    $('erro').textContent = 'Conectando ao Supabase...';
    try {
        const { data, error } = await supabase.auth.signInWithPassword({ email: $('email').value.trim(), password: $('senha').value });
        $('senha').value = '';
        if (error) throw error;
        await iniciar(data.session);
        $('erro').textContent = '';
    } catch (error) {
        pararAlertas(); session = null; cargo = ''; livros = []; podeRequisitar=false; nomeUsuario='';
        $('senha').value = '';
        $('erro').textContent = 'Não foi possível entrar: ' + error.message;
    } finally { $('entrar').disabled = false; }
});
$('notificacoes-topo').onclick=()=>render('Notificações');
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&cargo)atualizarAlertas();});
$('sair').onclick = async () => {
    pararAlertas();
    const { error } = await supabase.auth.signOut();
    await iniciar(null);
    $('erro').textContent = error ? 'Sessão local encerrada; não foi possível confirmar a saída no servidor.' : '';
};
$('menu').onclick = () => { $('app').classList.toggle('aberto'); $('app').classList.toggle('recolhido'); };
$('busca').oninput = () => render('Mapa do estoque');
if (location.protocol !== 'https:') { $('erro').textContent = 'Abra o endereço HTTPS publicado no GitHub Pages.'; return; }
$('erro').textContent = operacoesV11 ? 'SITRAM V15 • Pronto para entrar.' : 'SITRAM • Módulo V11 não carregado.';
$('versao-sitram').textContent = 'V15 • HISTÓRIA E INTELIGÊNCIA';
$('credenciais').disabled = false;
})();
