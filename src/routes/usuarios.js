const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { exigirPerfil } = require('../middleware/auth');
const { validarUsuario } = require('../validacoes');

const router = express.Router();

// Lista os usuários (só o administrador)
router.get('/', exigirPerfil('ADMIN'), async (req, res) => {
  const busca = `%${(req.query.busca || '').trim()}%`;
  const [usuarios] = await db.query(
    `SELECT id_usuario, nome, email, telefone, perfil, data_cadastro
       FROM usuario
      WHERE nome LIKE ? OR email LIKE ?
      ORDER BY nome`,
    [busca, busca]
  );
  res.json(usuarios);
});

// Cadastra um novo usuário
router.post('/', exigirPerfil('ADMIN'), async (req, res) => {
  const dados = {
    nome: (req.body.nome || '').trim(),
    email: (req.body.email || '').trim().toLowerCase(),
    telefone: (req.body.telefone || '').trim(),
    senha: req.body.senha || '',
    confirmacao: req.body.confirmacao,
    perfil: req.body.perfil
  };

  // RN02 - campos obrigatórios, formato do e-mail e senha mínima
  const erros = validarUsuario(dados);
  if (erros.length) return res.status(400).json({ erro: erros.join(' ') });

  try {
    // RN01 - não deixa cadastrar e-mail repetido
    const [existe] = await db.query('SELECT id_usuario FROM usuario WHERE email = ?', [dados.email]);
    if (existe.length) return res.status(409).json({ erro: 'Esse e-mail já está cadastrado.' });

    const hash = await bcrypt.hash(dados.senha, 10); // senha nunca fica salva em texto puro
    const [resultado] = await db.query(
      'INSERT INTO usuario (nome, email, telefone, senha, perfil) VALUES (?, ?, ?, ?, ?)',
      [dados.nome, dados.email, dados.telefone || null, hash, dados.perfil]
    );
    res.status(201).json({ mensagem: 'Usuário cadastrado com sucesso.', id: resultado.insertId });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao cadastrar o usuário.' });
  }
});

module.exports = router;
