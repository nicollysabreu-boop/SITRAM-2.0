const form = document.getElementById('auth');
const aviso = document.getElementById('erro');
form.addEventListener('submit', event => event.preventDefault());
if (location.protocol === 'file:') {
    aviso.textContent = 'Abra o SITRAM pelo endereço HTTPS do GitHub Pages.';
} else {
    import('./script.js').catch(error => {
        console.error('Falha na inicialização do SITRAM:', error);
        aviso.textContent = 'Falha ao carregar o sistema: ' + (error.message || 'Erro desconhecido') + '. Confira os arquivos e a conexão.';
    });
}
