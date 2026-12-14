const express = require('express');
const db = require('../db');
const { exigirPerfil } = require('../middleware/auth');
const { validarCliente } = require('../validacoes');

const router = express.Router();
const podeUsar = exigirPerfil('ADMIN', 'ATENDENTE');

// Consulta de clientes por nome ou telefone, com a quantidade de pedidos de cada um
router.get('/', podeUsar, async (req, res) => {
  const busca = `%${(req.query.busca || '').trim()}%`;
  const [clientes] = await db.query(
    `SELECT c.id_cliente, c.nome, c.telefone, c.endereco,
            COUNT(p.id_pedido) AS total_pedidos
       FROM cliente c
       LEFT JOIN pedido p ON p.id_cliente = c.id_cliente
      WHERE c.nome LIKE ? OR c.telefone LIKE ?
      GROUP BY c.id_cliente
      ORDER BY c.nome`,
    [busca, busca]
  );
  res.json(clientes);
});

// Cadastro de cliente (feito pelo atendente no balcão ou no telefone)
router.post('/', podeUsar, async (req, res) => {
  const erros = validarCliente(req.body);
  if (erros.length) return res.status(400).json({ erro: erros.join(' ') });

  const nome = req.body.nome.trim();
  const telefone = req.body.telefone.trim();

  // não deixa cadastrar o mesmo telefone duas vezes
  const [existe] = await db.query('SELECT nome FROM cliente WHERE telefone = ?', [telefone]);
  if (existe.length) {
    return res.status(409).json({ erro: `Esse telefone já está cadastrado para ${existe[0].nome}.` });
  }

  const [resultado] = await db.query(
    'INSERT INTO cliente (nome, telefone, endereco) VALUES (?, ?, ?)',
    [nome, telefone, (req.body.endereco || '').trim() || null]
  );
  res.status(201).json({ mensagem: 'Cliente cadastrado com sucesso.', id: resultado.insertId });
});

// Edição de cliente (ex: cliente mudou de endereço ou de telefone)
router.put('/:id', podeUsar, async (req, res) => {
  const erros = validarCliente(req.body);
  if (erros.length) return res.status(400).json({ erro: erros.join(' ') });

  const telefone = req.body.telefone.trim();
  const [existe] = await db.query(
    'SELECT nome FROM cliente WHERE telefone = ? AND id_cliente <> ?', [telefone, req.params.id]
  );
  if (existe.length) {
    return res.status(409).json({ erro: `Esse telefone já está cadastrado para ${existe[0].nome}.` });
  }

  const [resultado] = await db.query(
    'UPDATE cliente SET nome = ?, telefone = ?, endereco = ? WHERE id_cliente = ?',
    [req.body.nome.trim(), telefone, (req.body.endereco || '').trim() || null, req.params.id]
  );
  if (!resultado.affectedRows) return res.status(404).json({ erro: 'Cliente não encontrado.' });
  res.json({ mensagem: 'Cliente atualizado com sucesso.' });
});

module.exports = router;
