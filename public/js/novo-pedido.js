// Tela de novo pedido
const TAXA = 5.00;
let produtos = [];
const quantidades = {}; // id_produto -> quantidade escolhida

async function carregarDados() {
  const [clientes, lista] = await Promise.all([
    api('/api/clientes'),
    api('/api/produtos?somenteAtivos=true')
  ]);
  produtos = lista;

  document.getElementById('cliente').innerHTML = '<option value="">Selecione o cliente</option>' +
    clientes.map(c => `<option value="${c.id_cliente}">${seguro(c.nome)} - ${seguro(c.telefone)}</option>`).join('');

  desenharProdutos();
}

function desenharProdutos() {
  let categoriaAtual = '';
  document.getElementById('produtos').innerHTML = produtos.map(p => {
    let titulo = '';
    if (p.categoria !== categoriaAtual) {
      categoriaAtual = p.categoria;
      titulo = `<tr><td colspan="3" style="background:#FAFAFA; font-weight:500; color:#C62828">${seguro(p.categoria)}</td></tr>`;
    }
    const qtd = quantidades[p.id_produto] || 0;
    return titulo + `
      <tr>
        <td>${seguro(p.nome)}</td>
        <td>${dinheiro(p.preco)}</td>
        <td>
          <button class="pequeno contorno" onclick="mudarQuantidade(${p.id_produto}, -1)">-</button>
          <b style="display:inline-block; width:28px; text-align:center">${qtd}</b>
          <button class="pequeno contorno" onclick="mudarQuantidade(${p.id_produto}, 1)">+</button>
        </td>
      </tr>`;
  }).join('');
  atualizarResumo();
}

function mudarQuantidade(id, valor) {
  quantidades[id] = Math.max(0, (quantidades[id] || 0) + valor); // nunca fica negativo
  desenharProdutos();
}

function tipoEntrega() {
  return document.querySelector('input[name="entrega"]:checked').value;
}

// mostra a soma na tela (o valor que vale é o que o servidor calcula)
function atualizarResumo() {
  const escolhidos = produtos.filter(p => quantidades[p.id_produto] > 0);
  let subtotal = 0;
  const linhas = escolhidos.map(p => {
    const valor = p.preco * quantidades[p.id_produto];
    subtotal += valor;
    return `<div style="display:flex; justify-content:space-between; color:#222">
      <span>${quantidades[p.id_produto]}x ${seguro(p.nome)}</span><span>${dinheiro(valor)}</span></div>`;
  });
  const taxa = tipoEntrega() === 'DELIVERY' ? TAXA : 0;

  document.getElementById('resumo').innerHTML = linhas.length ? linhas.join('') : 'Nenhum produto escolhido.';
  document.getElementById('taxa').textContent = dinheiro(taxa);
  document.getElementById('total').textContent = dinheiro(subtotal + taxa);
}

function limpar() {
  Object.keys(quantidades).forEach(k => delete quantidades[k]);
  document.getElementById('cliente').value = '';
  document.getElementById('observacao').value = '';
  desenharProdutos();
}

document.querySelectorAll('input[name="entrega"]').forEach(r => r.addEventListener('change', atualizarResumo));
document.getElementById('limpar').onclick = limpar;

document.getElementById('salvar').onclick = async () => {
  const itens = Object.entries(quantidades)
    .filter(([, qtd]) => qtd > 0)
    .map(([id_produto, quantidade]) => ({ id_produto: Number(id_produto), quantidade }));

  const pedido = {
    id_cliente: document.getElementById('cliente').value,
    tipo_entrega: tipoEntrega(),
    observacao: document.getElementById('observacao').value,
    itens
  };

  if (!pedido.id_cliente) return mostrarMensagem('Selecione o cliente.', 'erro');
  if (!itens.length) return mostrarMensagem('Adicione pelo menos um produto.', 'erro');

  const botao = document.getElementById('salvar');
  botao.disabled = true; // evita salvar duas vezes com clique duplo
  try {
    const resposta = await api('/api/pedidos', { method: 'POST', body: pedido });
    mostrarMensagem(`${resposta.mensagem} Total: ${dinheiro(resposta.total)}`);
    limpar();
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  } finally {
    botao.disabled = false;
  }
};

montarTopo(['ADMIN', 'ATENDENTE']).then(usuario => { if (usuario) carregarDados(); });
