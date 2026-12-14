// Tela de login
document.getElementById('formLogin').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const email = document.getElementById('email').value.trim();
  const senha = document.getElementById('senha').value;

  if (!email || !senha) {
    mostrarMensagem('Preencha o e-mail e a senha.', 'erro');
    return;
  }

  try {
    const resposta = await api('/api/login', { method: 'POST', body: { email, senha } });
    mostrarMensagem(resposta.mensagem, 'sucesso');
    setTimeout(() => { location.href = 'pedidos.html'; }, 600);
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  }
});
