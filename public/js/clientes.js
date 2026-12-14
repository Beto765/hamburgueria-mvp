// Tela de clientes
let clientesCarregados = [];

async function carregarClientes() {
  const busca = document.getElementById('busca').value;
  const clientes = await api('/api/clientes?busca=' + encodeURIComponent(busca));
  clientesCarregados = clientes;
  const corpo = document.getElementById('lista');

  if (!clientes.length) {
    corpo.innerHTML = '<tr><td colspan="5" class="vazio">Nenhum cliente encontrado.</td></tr>';
    return;
  }
  corpo.innerHTML = clientes.map(c => `
    <tr>
      <td>${seguro(c.nome)}</td>
      <td>${seguro(c.telefone)}</td>
      <td>${seguro(c.endereco) || '-'}</td>
      <td>${c.total_pedidos}</td>
      <td><button class="pequeno contorno" onclick="editar(${c.id_cliente})">Editar</button></td>
    </tr>`).join('');
}

function editar(id) {
  const c = clientesCarregados.find(x => x.id_cliente === id);
  document.getElementById('idCliente').value = c.id_cliente;
  document.getElementById('nome').value = c.nome;
  document.getElementById('telefone').value = c.telefone;
  document.getElementById('endereco').value = c.endereco || '';
  document.getElementById('tituloForm').textContent = 'Editar cliente';
  document.getElementById('cancelarEdicao').style.display = 'inline-block';
  window.scrollTo(0, 0);
}

function limparFormulario() {
  document.getElementById('formCliente').reset();
  document.getElementById('idCliente').value = '';
  document.getElementById('tituloForm').textContent = 'Cadastrar cliente';
  document.getElementById('cancelarEdicao').style.display = 'none';
}

document.getElementById('cancelarEdicao').onclick = limparFormulario;

document.getElementById('formCliente').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const dados = {
    nome: document.getElementById('nome').value,
    telefone: document.getElementById('telefone').value,
    endereco: document.getElementById('endereco').value
  };

  if (!dados.nome.trim() || !dados.telefone.trim()) {
    mostrarMensagem('Preencha nome e telefone.', 'erro');
    return;
  }

  try {
    const id = document.getElementById('idCliente').value;
    const resposta = id
      ? await api('/api/clientes/' + id, { method: 'PUT', body: dados })
      : await api('/api/clientes', { method: 'POST', body: dados });
    mostrarMensagem(resposta.mensagem);
    limparFormulario();
    carregarClientes();
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  }
});

document.getElementById('busca').addEventListener('input', carregarClientes);

montarTopo(['ADMIN', 'ATENDENTE']).then(usuario => { if (usuario) carregarClientes(); });
