const express = require('express');
const db = require('../db');
const { exigirLogin, exigirPerfil } = require('../middleware/auth');
const { validarProduto } = require('../validacoes');

const router = express.Router();

// Lista de categorias (para os filtros e o cadastro)
router.get('/categorias', exigirLogin, async (req, res) => {
  const [categorias] = await db.query('SELECT id_categoria, nome FROM categoria ORDER BY id_categoria');
  res.json(categorias);
});

// Consulta de produtos com pesquisa por nome, categoria e situação
router.get('/', exigirLogin, async (req, res) => {
  const filtros = [];
  const valores = [];

  if (req.query.busca) {
    filtros.push('p.nome LIKE ?');
    valores.push(`%${req.query.busca.trim()}%`);
  }
  if (req.query.categoria) {
    filtros.push('p.id_categoria = ?');
    valores.push(req.query.categoria);
  }
  if (req.query.somenteAtivos === 'true') {
    filtros.push('p.ativo = TRUE');
  }

  const where = filtros.length ? 'WHERE ' + filtros.join(' AND ') : '';
  const [produtos] = await db.query(
    `SELECT p.id_produto, p.nome, p.descricao, p.preco, p.ativo, p.id_categoria, c.nome AS categoria
       FROM produto p
       JOIN categoria c ON c.id_categoria = p.id_categoria
       ${where}
      ORDER BY c.id_categoria, p.nome`,
    valores
  );
  res.json(produtos);
});

// Cadastro de produto (só administrador)
router.post('/', exigirPerfil('ADMIN'), async (req, res) => {
  const erros = validarProduto(req.body);
  if (erros.length) return res.status(400).json({ erro: erros.join(' ') });

  const nome = req.body.nome.trim();
  const [repetido] = await db.query('SELECT id_produto FROM produto WHERE nome = ?', [nome]);
  if (repetido.length) return res.status(409).json({ erro: 'Já existe um produto com esse nome.' });

  const [resultado] = await db.query(
    'INSERT INTO produto (nome, descricao, preco, id_categoria) VALUES (?, ?, ?, ?)',
    [nome, (req.body.descricao || '').trim() || null, Number(req.body.preco), req.body.id_categoria]
  );
  res.status(201).json({ mensagem: 'Produto cadastrado com sucesso.', id: resultado.insertId });
});

// Edição de produto
router.put('/:id', exigirPerfil('ADMIN'), async (req, res) => {
  const erros = validarProduto(req.body);
  if (erros.length) return res.status(400).json({ erro: erros.join(' ') });

  const nome = req.body.nome.trim();
  const [repetido] = await db.query(
    'SELECT id_produto FROM produto WHERE nome = ? AND id_produto <> ?', [nome, req.params.id]
  );
  if (repetido.length) return res.status(409).json({ erro: 'Já existe um produto com esse nome.' });

  const [resultado] = await db.query(
    'UPDATE produto SET nome = ?, descricao = ?, preco = ?, id_categoria = ? WHERE id_produto = ?',
    [nome, (req.body.descricao || '').trim() || null, Number(req.body.preco), req.body.id_categoria, req.params.id]
  );
  if (!resultado.affectedRows) return res.status(404).json({ erro: 'Produto não encontrado.' });
  res.json({ mensagem: 'Produto atualizado.' });
});

// Ativar ou desativar (produto desativado some do pedido, mas continua no histórico)
router.patch('/:id/ativo', exigirPerfil('ADMIN'), async (req, res) => {
  const ativo = Boolean(req.body.ativo);
  const [resultado] = await db.query('UPDATE produto SET ativo = ? WHERE id_produto = ?', [ativo, req.params.id]);
  if (!resultado.affectedRows) return res.status(404).json({ erro: 'Produto não encontrado.' });
  res.json({ mensagem: ativo ? 'Produto ativado.' : 'Produto desativado.' });
});

module.exports = router;
