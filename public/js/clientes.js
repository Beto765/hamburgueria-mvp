// Tela de clientes
async function carregarClientes() {
  const busca = document.getElementById('busca').value;
  const clientes = await api('/api/clientes?busca=' + encodeURIComponent(busca));
  const corpo = document.getElementById('lista');

  if (!clientes.length) {
    corpo.innerHTML = '<tr><td colspan="4" class="vazio">Nenhum cliente encontrado.</td></tr>';
    return;
  }
  corpo.innerHTML = clientes.map(c => `
    <tr>
      <td>${seguro(c.nome)}</td>
      <td>${seguro(c.telefone)}</td>
      <td>${seguro(c.endereco) || '-'}</td>
      <td>${c.total_pedidos}</td>
    </tr>`).join('');
}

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
    const resposta = await api('/api/clientes', { method: 'POST', body: dados });
    mostrarMensagem(resposta.mensagem);
    evento.target.reset();
    carregarClientes();
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  }
});

document.getElementById('busca').addEventListener('input', carregarClientes);

montarTopo(['ADMIN', 'ATENDENTE']).then(usuario => { if (usuario) carregarClientes(); });
