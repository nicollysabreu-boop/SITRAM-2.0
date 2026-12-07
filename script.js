import { supabase } from './supabase.js';
import { dashboard, catalogo, mapa, scanner, pendente } from './telas.js';

const $ = id => document.getElementById(id);
const telas = {
    'Dashboard': dashboard, 'Catálogo': catalogo, 'Mapa do estoque': mapa,
    'Leitor de códigos': scanner, 'Recebimento': pendente, 'Requisições': pendente,
    'Expedição': pendente, 'Qualidade': pendente, 'Inventário': pendente,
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
        $('conteudo').replaceChildren();
        $('login').hidden = false; $('app').hidden = true;
        return;
    }
    const r = await supabase.from('perfis').select('cargo,ativo').eq('id', session.user.id).single();
    if (r.error || !r.data?.ativo) throw Error('Perfil não autorizado. Confira a tabela perfis no Supabase.');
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
        $('erro').textContent = 'Não foi possível entrar: ' + error.message;
    } finally { $('entrar').disabled = false; }
});
$('sair').onclick = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) { $('aviso').textContent = error.message; return; }
    await iniciar(null);
};
$('menu').onclick = () => $('app').classList.toggle('aberto');
$('busca').oninput = () => {
    render('Catálogo');
    const f = $('filtro');
    if (f) { f.value = $('busca').value; f.dispatchEvent(new Event('input')); }
};
try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    await iniciar(data.session);
    $('erro').textContent = '';
} catch (error) { $('erro').textContent = error.message; }
$('credenciais').disabled = false;
