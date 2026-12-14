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

class ErroDeRegra extends Error {}

module.exports = router;
