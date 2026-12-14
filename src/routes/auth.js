const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');

const router = express.Router();

// Login com e-mail e senha
router.post('/login', async (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  const senha = req.body.senha || '';

  if (!email || !senha) {
    return res.status(400).json({ erro: 'Informe o e-mail e a senha.' });
  }

  try {
    const [linhas] = await db.query(
      'SELECT id_usuario, nome, email, senha, perfil FROM usuario WHERE email = ?',
      [email]
    );
    const usuario = linhas[0];

    // mesma mensagem para e-mail ou senha errados, para não dar dica
    if (!usuario || !(await bcrypt.compare(senha, usuario.senha))) {
      return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
    }

    req.session.usuario = {
      id: usuario.id_usuario,
      nome: usuario.nome,
      email: usuario.email,
      perfil: usuario.perfil
    };
    res.json({ mensagem: `Bem-vindo, ${usuario.nome}!`, usuario: req.session.usuario });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao fazer login. Tente de novo.' });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ mensagem: 'Você saiu do sistema.' }));
});

// Retorna quem está logado (usado pelas telas)
router.get('/me', (req, res) => {
  if (!req.session.usuario) return res.status(401).json({ erro: 'Não logado.' });
  res.json(req.session.usuario);
});

module.exports = router;
