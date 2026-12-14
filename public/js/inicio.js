// Tela inicial do cliente: cardápio e acompanhamento do pedido
let cardapio = [];

async function carregarCardapio() {
  try {
    cardapio = await api('/api/publico/cardapio');
  } catch {
    document.getElementById('listaProdutos').innerHTML = '<p class="vazio">Não foi possível carregar o cardápio.</p>';
    return;
  }
  const categorias = [...new Set(cardapio.map(p => p.categoria))];
  document.getElementById('abas').innerHTML = categorias
    .map((c, i) => `<button class="${i === 0 ? 'ativa' : ''}" data-categoria="${seguro(c)}">${seguro(c)}</button>`)
    .join('');
  document.querySelectorAll('#abas button').forEach(botao => {
    botao.onclick = () => {
      document.querySelectorAll('#abas button').forEach(b => b.classList.remove('ativa'));
      botao.classList.add('ativa');
      mostrarCategoria(botao.dataset.categoria);
    };
  });
  if (categorias.length) mostrarCategoria(categorias[0]);
}

function mostrarCategoria(categoria) {
  document.getElementById('listaProdutos').innerHTML = cardapio
    .filter(p => p.categoria === categoria)
    .map(p => `
      <div class="produto">
        <div class="icone">${seguro(p.nome.charAt(0))}</div>
        <div class="info">
          <div class="nome">${seguro(p.nome)}</div>
          <div class="desc">${seguro(p.descricao)}</div>
        </div>
        <div class="preco">${dinheiro(p.preco)}</div>
      </div>`).join('');
}

const ETAPAS_DELIVERY = ['RECEBIDO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA', 'ENTREGUE'];
const ETAPAS_RETIRADA = ['RECEBIDO', 'EM_PREPARO', 'PRONTO', 'ENTREGUE'];

function mostrarPedido(p) {
  const resultado = document.getElementById('resultado');

  if (p.status === 'CANCELADO') {
    resultado.innerHTML = `<p style="margin-top:14px"><b>Pedido nº ${p.id_pedido}</b> <span class="tag CANCELADO">Cancelado</span></p>`;
    return;
  }

  const etapas = p.tipo_entrega === 'DELIVERY' ? ETAPAS_DELIVERY : ETAPAS_RETIRADA;
  const posicaoAtual = etapas.indexOf(p.status);
  const nomes = { ...NOMES_STATUS, ENTREGUE: p.tipo_entrega === 'DELIVERY' ? 'Entregue' : 'Retirado' };

  const linhas = etapas.map((etapa, i) => {
    const registro = p.historico.find(h => h.status === etapa);
    const classe = i <= posicaoAtual ? 'feita' + (i === posicaoAtual ? ' atual' : '') : '';
    return `<div class="etapa ${classe}">
      <div class="bolinha"></div>
      <div><div class="titulo">${nomes[etapa]}</div>
      <div class="hora">${registro ? dataHora(registro.data_hora).slice(11) : 'aguardando'}</div></div>
    </div>`;
  }).join('');

  resultado.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:16px">
      <b>Pedido nº ${p.id_pedido}</b><span class="tag ${p.status}">${NOMES_STATUS[p.status]}</span>
    </div>
    <div class="linha-tempo">${linhas}</div>
    <table>
      ${p.itens.map(i => `<tr><td>${i.quantidade}x ${seguro(i.nome)}</td><td style="text-align:right">${dinheiro(i.quantidade * i.preco_unitario)}</td></tr>`).join('')}
      <tr><td style="color:#757575">Taxa de entrega</td><td style="text-align:right; color:#757575">${dinheiro(p.taxa_entrega)}</td></tr>
      <tr><td><b>Total</b></td><td style="text-align:right"><b>${dinheiro(p.valor_total)}</b></td></tr>
    </table>`;
}

let ultimaBusca = null;

async function buscarPedido() {
  const numero = document.getElementById('numero').value;
  const telefone = document.getElementById('telefone').value;
  try {
    const pedido = await api(`/api/publico/pedido?numero=${encodeURIComponent(numero)}&telefone=${encodeURIComponent(telefone)}`);
    mostrarPedido(pedido);
    ultimaBusca = { numero, telefone };
  } catch (erro) {
    document.getElementById('resultado').innerHTML = '';
    mostrarMensagem(erro.message, 'erro');
    ultimaBusca = null;
  }
}

document.getElementById('formAcompanhar').addEventListener('submit', (evento) => {
  evento.preventDefault();
  if (!document.getElementById('numero').value || !document.getElementById('telefone').value.trim()) {
    mostrarMensagem('Preencha o número do pedido e o telefone.', 'erro');
    return;
  }
  document.getElementById('mensagem').className = 'mensagem';
  buscarPedido();
});

// atualiza o status sozinho enquanto o cliente está com a tela aberta
setInterval(() => { if (ultimaBusca) buscarPedido(); }, 20000);

carregarCardapio();
