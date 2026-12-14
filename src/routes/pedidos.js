const express = require('express');
const db = require('../db');
const { exigirPerfil } = require('../middleware/auth');

const router = express.Router();

const TAXA_ENTREGA = 5.00;

// Registra um pedido novo
// RN06: o total é sempre calculado no servidor com o preço do banco (não confia no que vem da tela)
router.post('/', exigirPerfil('ADMIN', 'ATENDENTE'), async (req, res) => {
  const { id_cliente, tipo_entrega } = req.body;
  const observacao = (req.body.observacao || '').trim();
  const itens = Array.isArray(req.body.itens) ? req.body.itens : [];

  if (!id_cliente) return res.status(400).json({ erro: 'Selecione o cliente.' });
  if (!['DELIVERY', 'RETIRADA'].includes(tipo_entrega)) {
    return res.status(400).json({ erro: 'Escolha delivery ou retirada.' });
  }
  if (!itens.length) return res.status(400).json({ erro: 'Adicione pelo menos um produto ao pedido.' });
  if (itens.some(i => !Number.isInteger(Number(i.quantidade)) || Number(i.quantidade) <= 0)) {
    return res.status(400).json({ erro: 'A quantidade de cada produto precisa ser maior que zero.' });
  }

  const conexao = await db.getConnection();
  try {
    await conexao.beginTransaction();

    const [clientes] = await conexao.query('SELECT id_cliente, endereco FROM cliente WHERE id_cliente = ?', [id_cliente]);
    if (!clientes.length) throw new ErroDeRegra('Cliente não encontrado.');

    // RN07: delivery precisa de endereço
    if (tipo_entrega === 'DELIVERY' && !clientes[0].endereco) {
      throw new ErroDeRegra('Esse cliente não tem endereço cadastrado. Cadastre o endereço ou escolha retirada.');
    }

    // busca os produtos no banco para pegar o preço certo
    const ids = itens.map(i => Number(i.id_produto));
    const [produtos] = await conexao.query(
      'SELECT id_produto, nome, preco, ativo FROM produto WHERE id_produto IN (?)', [ids]
    );

    let subtotal = 0;
    const itensValidos = [];
    for (const item of itens) {
      const produto = produtos.find(p => p.id_produto === Number(item.id_produto));
      if (!produto) throw new ErroDeRegra('Um dos produtos não existe mais.');
      // RN05: produto desativado não pode ser vendido
      if (!produto.ativo) throw new ErroDeRegra(`O produto ${produto.nome} está desativado.`);
      const quantidade = Number(item.quantidade);
      subtotal += produto.preco * quantidade;
      itensValidos.push([produto.id_produto, quantidade, produto.preco]);
    }

    const taxa = tipo_entrega === 'DELIVERY' ? TAXA_ENTREGA : 0;
    const total = Math.round((subtotal + taxa) * 100) / 100;

    const [novo] = await conexao.query(
      `INSERT INTO pedido (tipo_entrega, taxa_entrega, valor_total, status, observacao, id_cliente, id_usuario)
       VALUES (?, ?, ?, 'RECEBIDO', ?, ?, ?)`,
      [tipo_entrega, taxa, total, observacao || null, id_cliente, req.session.usuario.id]
    );
    const idPedido = novo.insertId;

    await conexao.query(
      'INSERT INTO item_pedido (id_pedido, id_produto, quantidade, preco_unitario) VALUES ?',
      [itensValidos.map(i => [idPedido, ...i])]
    );
    await conexao.query(
      "INSERT INTO historico_status (id_pedido, status, id_usuario) VALUES (?, 'RECEBIDO', ?)",
      [idPedido, req.session.usuario.id]
    );

    await conexao.commit();
    res.status(201).json({ mensagem: `Pedido nº ${idPedido} registrado com sucesso.`, id: idPedido, total });
  } catch (erro) {
    await conexao.rollback();
    if (erro instanceof ErroDeRegra) return res.status(400).json({ erro: erro.message });
    throw erro;
  } finally {
    conexao.release();
  }
});

// Ordem das etapas do pedido (Algoritmo 3 da Atividade 2)
const ETAPAS = ['RECEBIDO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA', 'ENTREGUE'];

// Quem pode mexer em cada etapa: a cozinha prepara, o atendente entrega
const QUEM_AVANCA = {
  RECEBIDO: ['ADMIN', 'COZINHA'],
  EM_PREPARO: ['ADMIN', 'COZINHA'],
  PRONTO: ['ADMIN', 'ATENDENTE'],
  SAIU_ENTREGA: ['ADMIN', 'ATENDENTE']
};

const NOMES = {
  EM_PREPARO: 'em preparo', PRONTO: 'pronto', SAIU_ENTREGA: 'saiu para entrega', ENTREGUE: 'entregue'
};

function proximaEtapa(pedido) {
  const posicao = ETAPAS.indexOf(pedido.status);
  let proxima = ETAPAS[posicao + 1];
  // pedido de retirada não sai para entrega, vai direto para entregue
  if (proxima === 'SAIU_ENTREGA' && pedido.tipo_entrega === 'RETIRADA') proxima = 'ENTREGUE';
  return proxima;
}

// Consulta de pedidos com filtros (status, data e pesquisa por número ou cliente)
router.get('/', exigirPerfil('ADMIN', 'ATENDENTE', 'COZINHA'), async (req, res) => {
  const filtros = [];
  const valores = [];

  if (req.query.status === 'ABERTOS') {
    filtros.push("p.status IN ('RECEBIDO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA')");
  } else if (req.query.status) {
    filtros.push('p.status = ?');
    valores.push(req.query.status);
  }
  if (req.query.data) {
    filtros.push('DATE(p.data_pedido) = ?');
    valores.push(req.query.data);
  }
  if (req.query.busca) {
    filtros.push('(c.nome LIKE ? OR p.id_pedido = ?)');
    valores.push(`%${req.query.busca.trim()}%`, Number(req.query.busca) || 0);
  }

  const where = filtros.length ? 'WHERE ' + filtros.join(' AND ') : '';
  const [pedidos] = await db.query(
    `SELECT p.id_pedido, p.data_pedido, p.tipo_entrega, p.valor_total, p.status, p.observacao,
            c.nome AS cliente,
            TIMESTAMPDIFF(MINUTE, p.data_pedido, NOW()) AS minutos,
            GROUP_CONCAT(CONCAT(i.quantidade, 'x ', pr.nome) ORDER BY i.id_item SEPARATOR ', ') AS itens
       FROM pedido p
       JOIN cliente c ON c.id_cliente = p.id_cliente
       JOIN item_pedido i ON i.id_pedido = p.id_pedido
       JOIN produto pr ON pr.id_produto = i.id_produto
       ${where}
      GROUP BY p.id_pedido
      ORDER BY p.data_pedido, p.id_pedido`, // mais antigo primeiro (fila)
    valores
  );
  res.json(pedidos);
});

// Detalhes de um pedido com o histórico de status
router.get('/:id', exigirPerfil('ADMIN', 'ATENDENTE', 'COZINHA'), async (req, res) => {
  const [[pedido]] = await db.query(
    `SELECT p.*, c.nome AS cliente, c.telefone, c.endereco
       FROM pedido p JOIN cliente c ON c.id_cliente = p.id_cliente
      WHERE p.id_pedido = ?`, [req.params.id]
  );
  if (!pedido) return res.status(404).json({ erro: 'Pedido não encontrado.' });

  const [itens] = await db.query(
    `SELECT pr.nome, i.quantidade, i.preco_unitario
       FROM item_pedido i JOIN produto pr ON pr.id_produto = i.id_produto
      WHERE i.id_pedido = ?`, [req.params.id]
  );
  const [historico] = await db.query(
    `SELECT h.status, h.data_hora, u.nome AS usuario
       FROM historico_status h LEFT JOIN usuario u ON u.id_usuario = h.id_usuario
      WHERE h.id_pedido = ? ORDER BY h.data_hora, h.id_historico`, [req.params.id]
  );
  res.json({ ...pedido, itens, historico });
});

// Avança o pedido para a próxima etapa
// RN04: o status só anda na ordem certa, sem pular etapa
router.patch('/:id/avancar', exigirPerfil('ADMIN', 'ATENDENTE', 'COZINHA'), async (req, res) => {
  const conexao = await db.getConnection();
  try {
    await conexao.beginTransaction();
    const [[pedido]] = await conexao.query(
      'SELECT id_pedido, status, tipo_entrega FROM pedido WHERE id_pedido = ? FOR UPDATE', [req.params.id]
    );
    if (!pedido) throw new ErroDeRegra('Pedido não encontrado.');
    if (pedido.status === 'ENTREGUE' || pedido.status === 'CANCELADO') {
      throw new ErroDeRegra('Esse pedido já foi finalizado.');
    }
    if (!QUEM_AVANCA[pedido.status].includes(req.session.usuario.perfil)) {
      throw new ErroDeRegra('Seu perfil não pode mudar o pedido nessa etapa.');
    }

    const novoStatus = proximaEtapa(pedido);
    await conexao.query('UPDATE pedido SET status = ? WHERE id_pedido = ?', [novoStatus, pedido.id_pedido]);
    await conexao.query(
      'INSERT INTO historico_status (id_pedido, status, id_usuario) VALUES (?, ?, ?)',
      [pedido.id_pedido, novoStatus, req.session.usuario.id]
    );
    await conexao.commit();
    res.json({ mensagem: `Pedido nº ${pedido.id_pedido} agora está: ${NOMES[novoStatus]}.`, status: novoStatus });
  } catch (erro) {
    await conexao.rollback();
    if (erro instanceof ErroDeRegra) return res.status(400).json({ erro: erro.message });
    throw erro;
  } finally {
    conexao.release();
  }
});

// Cancela o pedido
// RN08: só dá para cancelar enquanto a cozinha ainda não começou a preparar
router.patch('/:id/cancelar', exigirPerfil('ADMIN', 'ATENDENTE'), async (req, res) => {
  const [[pedido]] = await db.query('SELECT status FROM pedido WHERE id_pedido = ?', [req.params.id]);
  if (!pedido) return res.status(404).json({ erro: 'Pedido não encontrado.' });
  if (pedido.status !== 'RECEBIDO') {
    return res.status(400).json({ erro: 'Só é possível cancelar pedidos que ainda não começaram a ser preparados.' });
  }
  await db.query("UPDATE pedido SET status = 'CANCELADO' WHERE id_pedido = ?", [req.params.id]);
  await db.query(
    "INSERT INTO historico_status (id_pedido, status, id_usuario) VALUES (?, 'CANCELADO', ?)",
    [req.params.id, req.session.usuario.id]
  );
  res.json({ mensagem: `Pedido nº ${req.params.id} cancelado.` });
});

class ErroDeRegra extends Error {}

module.exports = router;
