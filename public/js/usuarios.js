// Tela de usuários (só administrador)
const campos = ['nome', 'email', 'telefone', 'perfil', 'senha', 'confirmacao'];

async function carregarUsuarios() {
  const busca = document.getElementById('busca').value;
  const usuarios = await api('/api/usuarios?busca=' + encodeURIComponent(busca));
  const corpo = document.getElementById('lista');

  if (!usuarios.length) {
    corpo.innerHTML = '<tr><td colspan="4" class="vazio">Nenhum usuário encontrado.</td></tr>';
    return;
  }
  corpo.innerHTML = usuarios.map(u => `
    <tr>
      <td>${seguro(u.nome)}</td>
      <td>${seguro(u.email)}</td>
      <td>${u.perfil}</td>
      <td>${dataHora(u.data_cadastro)}</td>
    </tr>`).join('');
}

document.getElementById('formUsuario').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const dados = {};
  campos.forEach(c => { dados[c] = document.getElementById(c).value; });

  // validação rápida na tela (o servidor valida de novo)
  if (!dados.nome.trim() || !dados.email.trim() || !dados.senha || !dados.perfil) {
    mostrarMensagem('Preencha todos os campos com *.', 'erro');
    return;
  }
  if (dados.senha !== dados.confirmacao) {
    mostrarMensagem('As senhas não são iguais.', 'erro');
    return;
  }

  try {
    const resposta = await api('/api/usuarios', { method: 'POST', body: dados });
    mostrarMensagem(resposta.mensagem, 'sucesso');
    evento.target.reset();
    carregarUsuarios();
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  }
});

document.getElementById('busca').addEventListener('input', carregarUsuarios);

montarTopo(['ADMIN']).then(usuario => { if (usuario) carregarUsuarios(); });
