// RN03: só deixa acessar as rotas quem fez login
function exigirLogin(req, res, next) {
  if (!req.session.usuario) {
    return res.status(401).json({ erro: 'Você precisa fazer login para acessar.' });
  }
  next();
}

// Libera a rota só para os perfis informados, ex: exigirPerfil('ADMIN', 'ATENDENTE')
function exigirPerfil(...perfis) {
  return (req, res, next) => {
    if (!req.session.usuario) {
      return res.status(401).json({ erro: 'Você precisa fazer login para acessar.' });
    }
    if (!perfis.includes(req.session.usuario.perfil)) {
      return res.status(403).json({ erro: 'Seu usuário não tem permissão para isso.' });
    }
    next();
  };
}

module.exports = { exigirLogin, exigirPerfil };
