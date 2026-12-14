// Validações usadas nos cadastros (regras de negócio)

function vazio(valor) {
  return valor === undefined || valor === null || String(valor).trim() === '';
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function telefoneValido(telefone) {
  const numeros = String(telefone).replace(/\D/g, '');
  return numeros.length >= 10 && numeros.length <= 11;
}

// Valida os dados de um usuário e devolve a lista de erros (vazia = tudo certo)
function validarUsuario({ nome, email, senha, confirmacao, perfil }) {
  const erros = [];
  if (vazio(nome) || vazio(email) || vazio(senha)) erros.push('Preencha nome, e-mail e senha.');
  if (!vazio(email) && !emailValido(email)) erros.push('E-mail inválido.');
  if (!vazio(senha) && senha.length < 6) erros.push('A senha precisa ter pelo menos 6 caracteres.');
  if (!vazio(senha) && confirmacao !== undefined && senha !== confirmacao) erros.push('As senhas não são iguais.');
  if (!['ADMIN', 'ATENDENTE', 'COZINHA', 'CLIENTE'].includes(perfil)) erros.push('Escolha um perfil válido.');
  return erros;
}

function validarProduto({ nome, preco, id_categoria }) {
  const erros = [];
  if (vazio(nome)) erros.push('Informe o nome do produto.');
  if (vazio(preco) || isNaN(Number(preco))) erros.push('Informe o preço.');
  else if (Number(preco) <= 0) erros.push('O preço precisa ser maior que zero.');
  if (vazio(id_categoria)) erros.push('Escolha a categoria.');
  return erros;
}

function validarCliente({ nome, telefone }) {
  const erros = [];
  if (vazio(nome) || vazio(telefone)) erros.push('Preencha nome e telefone.');
  if (!vazio(telefone) && !telefoneValido(telefone)) erros.push('Telefone inválido. Use DDD + número.');
  return erros;
}

module.exports = { vazio, emailValido, validarUsuario, validarProduto, validarCliente };
