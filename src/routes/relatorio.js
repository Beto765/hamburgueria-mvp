const express = require('express');
const db = require('../db');
const { exigirPerfil } = require('../middleware/auth');

const router = express.Router();

// Relatório de vendas do período (Algoritmo 4 da Atividade 2)
router.get('/', exigirPerfil('ADMIN'), async (req, res) => {
  const hoje = new Date().toISOString().slice(0, 10);
  const inicio = req.query.inicio || hoje;
  const fim = req.query.fim || hoje;

  if (inicio > fim) return res.status(400).json({ erro: 'A data inicial não pode ser depois da data final.' });

  const periodo = 'DATE(p.data_pedido) BETWEEN ? AND ?';

  const [[resumo]] = await db.query(
    `SELECT COUNT(CASE WHEN p.status <> 'CANCELADO' THEN 1 END) AS pedidos,
            COALESCE(SUM(CASE WHEN p.status <> 'CANCELADO' THEN p.valor_total END), 0) AS faturamento,
            COUNT(CASE WHEN p.status = 'CANCELADO' THEN 1 END) AS cancelados
       FROM pedido p WHERE ${periodo}`,
    [inicio, fim]
  );
  resumo.ticket_medio = resumo.pedidos ? resumo.faturamento / resumo.pedidos : 0;

  // pedidos cancelados não contam nas vendas
  const [maisVendidos] = await db.query(
    `SELECT pr.nome, SUM(i.quantidade) AS quantidade, SUM(i.quantidade * i.preco_unitario) AS valor
       FROM item_pedido i
       JOIN pedido p ON p.id_pedido = i.id_pedido
       JOIN produto pr ON pr.id_produto = i.id_produto
      WHERE ${periodo} AND p.status <> 'CANCELADO'
      GROUP BY pr.id_produto
      ORDER BY quantidade DESC, valor DESC`,
    [inicio, fim]
  );

  const [porDia] = await db.query(
    `SELECT DATE(p.data_pedido) AS dia, COUNT(*) AS pedidos, SUM(p.valor_total) AS valor
       FROM pedido p
      WHERE ${periodo} AND p.status <> 'CANCELADO'
      GROUP BY DATE(p.data_pedido)
      ORDER BY dia`,
    [inicio, fim]
  );

  res.json({ inicio, fim, resumo, maisVendidos, porDia });
});

module.exports = router;
