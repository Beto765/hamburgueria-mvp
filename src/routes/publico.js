// Rotas abertas (sem login), usadas pela tela inicial do cliente
const express = require('express');
const db = require('../db');

const router = express.Router();

// Cardápio: só produtos ativos
router.get('/cardapio', async (req, res) => {
  const [produtos] = await db.query(
    `SELECT p.id_produto, p.nome, p.descricao, p.preco, c.nome AS categoria
       FROM produto p
       JOIN categoria c ON c.id_categoria = p.id_categoria
      WHERE p.ativo = TRUE
      ORDER BY c.id_categoria, p.nome`
  );
  res.json(produtos);
});

// Acompanhar pedido pelo número + telefone
// RN11: só mostra o pedido se o telefone for o do cliente que fez o pedido
router.get('/pedido', async (req, res) => {
  const numero = Number(req.query.numero);
  const digitos = String(req.query.telefone || '').replace(/\D/g, '');

  if (!numero || digitos.length < 10) {
    return res.status(400).json({ erro: 'Informe o número do pedido e o telefone com DDD.' });
  }

  const [[pedido]] = await db.query(
    `SELECT p.id_pedido, p.data_pedido, p.tipo_entrega, p.taxa_entrega, p.valor_total, p.status, c.telefone
       FROM pedido p JOIN cliente c ON c.id_cliente = p.id_cliente
      WHERE p.id_pedido = ?`,
    [numero]
  );

  // mesma mensagem nos dois casos, para não revelar se o pedido existe
  if (!pedido || pedido.telefone.replace(/\D/g, '') !== digitos) {
    return res.status(404).json({ erro: 'Pedido não encontrado. Confira o número e o telefone.' });
  }

  const [itens] = await db.query(
    `SELECT pr.nome, i.quantidade, i.preco_unitario
       FROM item_pedido i JOIN produto pr ON pr.id_produto = i.id_produto
      WHERE i.id_pedido = ?`, [numero]
  );
  const [historico] = await db.query(
    'SELECT status, data_hora FROM historico_status WHERE id_pedido = ? ORDER BY data_hora, id_historico',
    [numero]
  );

  delete pedido.telefone;
  res.json({ ...pedido, itens, historico });
});

module.exports = router;
