// Funções usadas em todas as telas

// Faz a chamada para a API e já trata o erro
async function api(url, opcoes = {}) {
  const resposta = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opcoes,
    body: opcoes.body ? JSON.stringify(opcoes.body) : undefined
  });
  const dados = await resposta.json().catch(() => ({}));

  // sessão acabou: volta pro login (menos nas telas públicas)
  const telaPublica = ['/', '/index.html', '/login.html'].includes(location.pathname);
  if (resposta.status === 401 && !telaPublica) {
    location.href = 'login.html';
  }
  if (!resposta.ok) throw new Error(dados.erro || 'Algo deu errado.');
  return dados;
}

function mostrarMensagem(texto, tipo = 'sucesso', id = 'mensagem') {
  const caixa = document.getElementById(id);
  caixa.textContent = texto;
  caixa.className = 'mensagem ' + tipo;
  if (tipo === 'sucesso') setTimeout(() => { caixa.className = 'mensagem'; }, 4000);
}

function dinheiro(valor) {
  return Number(valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function dataHora(texto) {
  if (!texto) return '-';
  const [data, hora] = texto.split(' ');
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a} ${hora.slice(0, 5)}`;
}

// evita que texto digitado vire HTML na tela
function seguro(texto) {
  const div = document.createElement('div');
  div.textContent = texto ?? '';
  return div.innerHTML;
}

const NOMES_STATUS = {
  RECEBIDO: 'Recebido',
  EM_PREPARO: 'Em preparo',
  PRONTO: 'Pronto',
  SAIU_ENTREGA: 'Saiu para entrega',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado'
};

// Monta o menu do topo de acordo com o perfil de quem está logado
const MENU = [
  { href: 'pedidos.html', texto: 'Pedidos', perfis: ['ADMIN', 'ATENDENTE', 'COZINHA'] },
  { href: 'novo-pedido.html', texto: 'Novo pedido', perfis: ['ADMIN', 'ATENDENTE'] },
  { href: 'clientes.html', texto: 'Clientes', perfis: ['ADMIN', 'ATENDENTE'] },
  { href: 'produtos.html', texto: 'Produtos', perfis: ['ADMIN', 'ATENDENTE'] },
  { href: 'usuarios.html', texto: 'Usuários', perfis: ['ADMIN'] },
  { href: 'relatorio.html', texto: 'Relatório', perfis: ['ADMIN'] }
];

async function montarTopo(perfisPermitidos) {
  let usuario;
  try {
    usuario = await api('/api/me');
  } catch {
    location.href = 'login.html';
    return null;
  }

  if (perfisPermitidos && !perfisPermitidos.includes(usuario.perfil)) {
    location.href = 'pedidos.html';
    return null;
  }

  const pagina = location.pathname.split('/').pop();
  const links = MENU
    .filter(item => item.perfis.includes(usuario.perfil))
    .map(item => `<a href="${item.href}" class="${item.href === pagina ? 'ativo' : ''}">${item.texto}</a>`)
    .join('');

  document.getElementById('topo').innerHTML = `
    <span class="logo">HAMBURGUERIA</span>
    <nav>${links}</nav>
    <span class="usuario">${seguro(usuario.nome)} (${usuario.perfil.toLowerCase()}) |
      <button id="sair">Sair</button></span>`;

  document.getElementById('sair').onclick = async () => {
    await api('/api/logout', { method: 'POST' });
    location.href = 'login.html';
  };
  return usuario;
}
