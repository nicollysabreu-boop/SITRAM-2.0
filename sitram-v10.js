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
function dashboard(c){title(c.root,'Painel operacional');const a=el('div',undefined,c.root);a.className='cards';for(const [k,v] of [['Títulos',c.livros.length],['Unidades',sum(c.livros)],['Títulos com estoque',c.livros.filter(l=>l.quantidade_informada>0).length],['Sem estoque',c.livros.filter(l=>!l.quantidade_informada).length]]){const d=el('div',undefined,a);d.className='card';el('small',k,d);el('strong',v,d);}}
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
 const root=c.root;root.replaceChildren();button(root,'← Nova leitura',()=>render('Leitor de códigos'));title(root,l.titulo);abas(c,l,code,'receber');
 const f=el('form',undefined,root);f.className='painel ficha';el('p','SKU: '+code+' | Localização: '+(l.localizacao_original||'—'),f);el('p','Saldo atual: '+l.quantidade_informada,f);
 const q=el('input',undefined,el('label','Quantidade a receber',f));q.type='number';q.min=1;q.max=2147483647-Number(l.quantidade_informada);q.step=1;q.required=true;
 const preview=el('p','Novo saldo: '+l.quantidade_informada,f);q.oninput=()=>preview.textContent='Novo saldo: '+(Number(l.quantidade_informada)+Number(q.value));
 el('p','Entrada simplificada no endereço atual. Histórico e comprovante ainda não implementados.',f);
 const msg=el('p','',f);msg.setAttribute('role','status');const save=el('button','Confirmar recebimento',f);save.type='submit';
 f.onsubmit=async e=>{e.preventDefault();if(save.disabled)return;const n=Number(q.value), old=Number(l.quantidade_informada);if(!Number.isInteger(n)||n<1||old+n>2147483647)return;save.disabled=true;msg.textContent='Registrando...';try{const path='/rest/v1/livros?'+new URLSearchParams({id:'eq.'+l.id,quantidade_informada:'eq.'+old});const r=await api(path,{method:'PATCH',body:{quantidade_informada:old+n},representation:true});if(!Array.isArray(r)||r.length!==1)throw Error('Saldo alterado ou acesso negado. Faça nova leitura antes de tentar novamente.');msg.textContent='Entrada confirmada. Novo saldo: '+r[0].quantidade_informada; q.disabled=true;try{await c.carregar();}catch{} }catch(err){msg.textContent=err.message+' Confira o saldo antes de repetir.';save.disabled=false;}};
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
 button(bar,'Nova inspeção',nova);button(bar,'Ocorrências',()=>lista(true));button(bar,'Histórico',()=>lista(false));nova();
}

function pendente(c){title(c.root,c.nome);const p=el('div',undefined,c.root);p.className='painel';el('h3','Módulo planejado — ainda não implementado',p);el('p','Esta versão não executa operações neste módulo. A migração do banco e as regras transacionais precisam ser implementadas e testadas antes de liberar alterações de estoque.',p);}


const $ = id => document.getElementById(id);
const telas = {
    'Dashboard': dashboard, 'Catálogo': catalogo, 'Mapa do estoque': mapa,
    'Leitor de códigos': scanner, 'Recebimento': pendente, 'Requisições': pendente,
    'Expedição': pendente, 'Qualidade': qualidade, 'Inventário': inventario,
    'Histórico': pendente, 'Usuários': pendente, 'Notificações': pendente
};
let livros = [], cargo = '', atual = 'Dashboard';
async function carregar() {
    const { data, error } = await supabase.from('livros').select('*').order('titulo');
    if (error) throw error;
    livros = data;
}
function render(nome = atual) {
    if (!cargo) return;
    atual = nome;
    $('conteudo').replaceChildren();
    telas[nome]({ root: $('conteudo'), livros, cargo, nome, supabase, carregar, render,
        avisar: t => $('aviso').textContent = t });
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.textContent === nome));
}
async function iniciar(session) {
    if (!session) {
        cargo = ''; livros = [];
        $('busca').value = '';
        $('conteudo').replaceChildren();
        $('login').hidden = false; $('app').hidden = true;
        return;
    }
    const r = await supabase.from('perfis').select('cargo,ativo').eq('id', session.user.id).single();
    if (r.error) throw Error('Erro ao consultar perfil: '+r.error.message);
    if (!r.data?.ativo) throw Error('Perfil não autorizado. Confira a tabela perfis no Supabase.');
    cargo = r.data.cargo;
    await carregar();
    $('login').hidden = true; $('app').hidden = false;
    $('aviso').textContent = '';
    render('Dashboard');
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
        session = null; cargo = ''; livros = [];
        $('senha').value = '';
        $('erro').textContent = 'Não foi possível entrar: ' + error.message;
    } finally { $('entrar').disabled = false; }
});
$('sair').onclick = async () => {
    const { error } = await supabase.auth.signOut();
    await iniciar(null);
    $('erro').textContent = error ? 'Sessão local encerrada; não foi possível confirmar a saída no servidor.' : '';
};
$('menu').onclick = () => { $('app').classList.toggle('aberto'); $('app').classList.toggle('recolhido'); };
$('busca').oninput = () => render('Mapa do estoque');
if (location.protocol !== 'https:') { $('erro').textContent = 'Abra o endereço HTTPS publicado no GitHub Pages.'; return; }
$('erro').textContent = 'SITRAM v10 • Pronto para entrar.';
$('credenciais').disabled = false;

})();
