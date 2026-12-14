// Tela de produtos: o admin cadastra e edita, o atendente só consulta
let ehAdmin = false;
let produtosCarregados = [];

async function carregarCategorias() {
  const categorias = await api('/api/produtos/categorias');
  const opcoes = categorias.map(c => `<option value="${c.id_categoria}">${seguro(c.nome)}</option>`).join('');
  document.getElementById('categoria').innerHTML = '<option value="">Selecione</option>' + opcoes;
  document.getElementById('filtroCategoria').innerHTML = '<option value="">Todas as categorias</option>' + opcoes;
}

async function carregarProdutos() {
  const params = new URLSearchParams({
    busca: document.getElementById('busca').value,
    categoria: document.getElementById('filtroCategoria').value,
    somenteAtivos: document.getElementById('filtroSituacao').value
  });
  produtosCarregados = await api('/api/produtos?' + params);
  const corpo = document.getElementById('lista');

  if (!produtosCarregados.length) {
    corpo.innerHTML = '<tr><td colspan="5" class="vazio">Nenhum produto encontrado.</td></tr>';
    return;
  }

  corpo.innerHTML = produtosCarregados.map(p => `
    <tr>
      <td><b>${seguro(p.nome)}</b><br><small style="color:#757575">${seguro(p.descricao)}</small></td>
      <td>${seguro(p.categoria)}</td>
      <td>${dinheiro(p.preco)}</td>
      <td>${p.ativo ? '<span class="tag PRONTO">Ativo</span>' : '<span class="tag inativo">Inativo</span>'}</td>
      ${ehAdmin ? `<td>
        <button class="pequeno contorno" onclick="editar(${p.id_produto})">Editar</button>
        <button class="pequeno ${p.ativo ? 'cinza' : 'verde'}" onclick="mudarSituacao(${p.id_produto}, ${!p.ativo})">
          ${p.ativo ? 'Desativar' : 'Ativar'}</button>
      </td>` : ''}
    </tr>`).join('');
}

function editar(id) {
  const p = produtosCarregados.find(x => x.id_produto === id);
  document.getElementById('idProduto').value = p.id_produto;
  document.getElementById('nome').value = p.nome;
  document.getElementById('preco').value = p.preco;
  document.getElementById('categoria').value = p.id_categoria;
  document.getElementById('descricao').value = p.descricao || '';
  document.getElementById('tituloForm').textContent = 'Editar produto';
  document.getElementById('cancelarEdicao').style.display = 'inline-block';
  window.scrollTo(0, 0);
}

function limparFormulario() {
  document.getElementById('formProduto').reset();
  document.getElementById('idProduto').value = '';
  document.getElementById('tituloForm').textContent = 'Cadastrar produto';
  document.getElementById('cancelarEdicao').style.display = 'none';
}

async function mudarSituacao(id, ativo) {
  try {
    const resposta = await api(`/api/produtos/${id}/ativo`, { method: 'PATCH', body: { ativo } });
    mostrarMensagem(resposta.mensagem);
    carregarProdutos();
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  }
}

document.getElementById('formProduto').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const id = document.getElementById('idProduto').value;
  const dados = {
    nome: document.getElementById('nome').value,
    preco: document.getElementById('preco').value,
    id_categoria: document.getElementById('categoria').value,
    descricao: document.getElementById('descricao').value
  };

  if (!dados.nome.trim() || !dados.preco || !dados.id_categoria) {
    mostrarMensagem('Preencha nome, preço e categoria.', 'erro');
    return;
  }

  try {
    const resposta = id
      ? await api('/api/produtos/' + id, { method: 'PUT', body: dados })
      : await api('/api/produtos', { method: 'POST', body: dados });
    mostrarMensagem(resposta.mensagem);
    limparFormulario();
    carregarProdutos();
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  }
});

document.getElementById('cancelarEdicao').onclick = limparFormulario;
document.getElementById('busca').addEventListener('input', carregarProdutos);
document.getElementById('filtroCategoria').addEventListener('change', carregarProdutos);
document.getElementById('filtroSituacao').addEventListener('change', carregarProdutos);

montarTopo(['ADMIN', 'ATENDENTE']).then(async usuario => {
  if (!usuario) return;
  ehAdmin = usuario.perfil === 'ADMIN';
  if (ehAdmin) document.getElementById('areaCadastro').style.display = 'block';
  else document.getElementById('colAcoes').style.display = 'none';
  await carregarCategorias();
  carregarProdutos();
});
