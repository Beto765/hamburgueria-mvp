// Testes automatizados das regras de negócio
// Como rodar: deixe o sistema rodando (npm start) e em outro terminal rode: npm test
// Os testes criam dados com o nome "Teste" no banco. Para limpar, rode o script do banco de novo.
const { test } = require('node:test');
const assert = require('node:assert/strict');

const BASE = process.env.TEST_URL || 'http://localhost:3000';
const sufixo = Date.now().toString().slice(-7); // evita repetir e-mail e telefone entre execuções

// faz login e devolve uma função para chamar a API com a sessão desse usuário
async function entrar(email, senha = '123456') {
  const resposta = await fetch(`${BASE}/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, senha })
  });
  const cookie = (resposta.headers.get('set-cookie') || '').split(';')[0];
  const chamar = async (metodo, url, corpo) => {
    const r = await fetch(BASE + url, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: corpo ? JSON.stringify(corpo) : undefined
    });
    return { status: r.status, dados: await r.json().catch(() => ({})) };
  };
  return { status: resposta.status, chamar };
}

let admin, atendente, cozinha;

test('login com senha certa funciona e com senha errada é recusado', async () => {
  admin = await entrar('admin@hamburgueria.com');
  atendente = await entrar('ana@hamburgueria.com');
  cozinha = await entrar('cozinha@hamburgueria.com');
  assert.equal(admin.status, 200);
  assert.equal(atendente.status, 200);
  assert.equal(cozinha.status, 200);
  const errado = await entrar('admin@hamburgueria.com', 'senhaerrada');
  assert.equal(errado.status, 401);
});

test('RN03 - sem login não acessa a API', async () => {
  const r = await fetch(`${BASE}/api/pedidos`);
  assert.equal(r.status, 401);
});

test('RN03 - cozinha não pode acessar usuários nem cadastrar pedido', async () => {
  assert.equal((await cozinha.chamar('GET', '/api/usuarios')).status, 403);
  assert.equal((await cozinha.chamar('POST', '/api/pedidos', {})).status, 403);
});

test('RN02 - cadastro de usuário valida campos, e-mail e senha', async () => {
  const vazio = await admin.chamar('POST', '/api/usuarios', { nome: '', email: '', senha: '', perfil: 'ATENDENTE' });
  assert.equal(vazio.status, 400);
  const emailRuim = await admin.chamar('POST', '/api/usuarios', { nome: 'Teste', email: 'teste@', senha: '123456', confirmacao: '123456', perfil: 'ATENDENTE' });
  assert.match(emailRuim.dados.erro, /E-mail inválido/);
  const senhaCurta = await admin.chamar('POST', '/api/usuarios', { nome: 'Teste', email: `t${sufixo}@teste.com`, senha: '123', confirmacao: '123', perfil: 'ATENDENTE' });
  assert.match(senhaCurta.dados.erro, /6 caracteres/);
});

test('RN01 - não cadastra usuário com e-mail repetido', async () => {
  const dados = { nome: 'Teste Usuario', email: `teste${sufixo}@teste.com`, senha: '123456', confirmacao: '123456', perfil: 'ATENDENTE' };
  assert.equal((await admin.chamar('POST', '/api/usuarios', dados)).status, 201);
  const repetido = await admin.chamar('POST', '/api/usuarios', dados);
  assert.equal(repetido.status, 409);
});

test('RN09 - produto com preço zero não é cadastrado', async () => {
  const r = await admin.chamar('POST', '/api/produtos', { nome: `Teste Lanche ${sufixo}`, preco: 0, id_categoria: 1 });
  assert.equal(r.status, 400);
});

let clienteComEndereco, clienteSemEndereco;

test('RN10 - não cadastra dois clientes com o mesmo telefone', async () => {
  const telefone = `(37) 9${sufixo.slice(0, 4)}-${sufixo.slice(3, 7)}`;
  const r = await atendente.chamar('POST', '/api/clientes', { nome: 'Teste Cliente', telefone, endereco: 'Rua Teste, 10' });
  assert.equal(r.status, 201);
  clienteComEndereco = { id: r.dados.id, telefone };
  const repetido = await atendente.chamar('POST', '/api/clientes', { nome: 'Outro', telefone });
  assert.equal(repetido.status, 409);

  const semEndereco = await atendente.chamar('POST', '/api/clientes', { nome: 'Teste Sem Endereco', telefone: `(37) 8${sufixo.slice(0, 4)}-${sufixo.slice(3, 7)}` });
  clienteSemEndereco = semEndereco.dados.id;
});

test('pedido sem produto ou com quantidade zero é recusado', async () => {
  const semItens = await atendente.chamar('POST', '/api/pedidos', { id_cliente: clienteComEndereco.id, tipo_entrega: 'RETIRADA', itens: [] });
  assert.equal(semItens.status, 400);
  const qtdZero = await atendente.chamar('POST', '/api/pedidos', { id_cliente: clienteComEndereco.id, tipo_entrega: 'RETIRADA', itens: [{ id_produto: 1, quantidade: 0 }] });
  assert.equal(qtdZero.status, 400);
});

test('RN07 - delivery sem endereço é recusado', async () => {
  const r = await atendente.chamar('POST', '/api/pedidos', { id_cliente: clienteSemEndereco, tipo_entrega: 'DELIVERY', itens: [{ id_produto: 1, quantidade: 1 }] });
  assert.equal(r.status, 400);
  assert.match(r.dados.erro, /endereço/);
});

let pedidoDelivery, pedidoRetirada;

test('RN06 - o total é calculado pelo servidor e ignora o total enviado pela tela', async () => {
  const produtos = (await atendente.chamar('GET', '/api/produtos?somenteAtivos=true')).dados;
  const [a, b] = produtos;
  const esperado = Math.round((a.preco * 2 + b.preco * 1 + 5) * 100) / 100; // + taxa de entrega
  const r = await atendente.chamar('POST', '/api/pedidos', {
    id_cliente: clienteComEndereco.id, tipo_entrega: 'DELIVERY', valor_total: 1,
    itens: [{ id_produto: a.id_produto, quantidade: 2 }, { id_produto: b.id_produto, quantidade: 1 }]
  });
  assert.equal(r.status, 201);
  assert.equal(r.dados.total, esperado);
  pedidoDelivery = r.dados.id;

  const retirada = await atendente.chamar('POST', '/api/pedidos', {
    id_cliente: clienteComEndereco.id, tipo_entrega: 'RETIRADA', itens: [{ id_produto: a.id_produto, quantidade: 1 }]
  });
  assert.equal(retirada.dados.total, a.preco); // retirada não tem taxa
  pedidoRetirada = retirada.dados.id;
});

test('RN05 - produto desativado não pode ser vendido', async () => {
  const novo = await admin.chamar('POST', '/api/produtos', { nome: `Teste Desativado ${sufixo}`, preco: 10, id_categoria: 1 });
  await admin.chamar('PATCH', `/api/produtos/${novo.dados.id}/ativo`, { ativo: false });
  const r = await atendente.chamar('POST', '/api/pedidos', { id_cliente: clienteComEndereco.id, tipo_entrega: 'RETIRADA', itens: [{ id_produto: novo.dados.id, quantidade: 1 }] });
  assert.equal(r.status, 400);
  assert.match(r.dados.erro, /desativado/);
});

test('RN04 - status só avança na ordem e cada perfil só mexe na sua etapa', async () => {
  // atendente não pode iniciar o preparo (é da cozinha)
  assert.equal((await atendente.chamar('PATCH', `/api/pedidos/${pedidoDelivery}/avancar`)).status, 400);

  const passo1 = await cozinha.chamar('PATCH', `/api/pedidos/${pedidoDelivery}/avancar`);
  assert.equal(passo1.dados.status, 'EM_PREPARO');
  const passo2 = await cozinha.chamar('PATCH', `/api/pedidos/${pedidoDelivery}/avancar`);
  assert.equal(passo2.dados.status, 'PRONTO');

  // cozinha não pode marcar saída para entrega (é do atendente)
  assert.equal((await cozinha.chamar('PATCH', `/api/pedidos/${pedidoDelivery}/avancar`)).status, 400);

  assert.equal((await atendente.chamar('PATCH', `/api/pedidos/${pedidoDelivery}/avancar`)).dados.status, 'SAIU_ENTREGA');
  assert.equal((await atendente.chamar('PATCH', `/api/pedidos/${pedidoDelivery}/avancar`)).dados.status, 'ENTREGUE');

  const finalizado = await atendente.chamar('PATCH', `/api/pedidos/${pedidoDelivery}/avancar`);
  assert.match(finalizado.dados.erro, /finalizado/);

  // o histórico registrou as 5 etapas
  const detalhe = await admin.chamar('GET', `/api/pedidos/${pedidoDelivery}`);
  assert.deepEqual(detalhe.dados.historico.map(h => h.status), ['RECEBIDO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA', 'ENTREGUE']);
});

test('RN04 - pedido de retirada vai de pronto direto para entregue', async () => {
  await cozinha.chamar('PATCH', `/api/pedidos/${pedidoRetirada}/avancar`);
  await cozinha.chamar('PATCH', `/api/pedidos/${pedidoRetirada}/avancar`);
  const r = await atendente.chamar('PATCH', `/api/pedidos/${pedidoRetirada}/avancar`);
  assert.equal(r.dados.status, 'ENTREGUE');
});

test('RN08 - não cancela pedido que já começou a ser preparado', async () => {
  const novo = await atendente.chamar('POST', '/api/pedidos', { id_cliente: clienteComEndereco.id, tipo_entrega: 'RETIRADA', itens: [{ id_produto: 1, quantidade: 1 }] });
  await cozinha.chamar('PATCH', `/api/pedidos/${novo.dados.id}/avancar`);
  const r = await atendente.chamar('PATCH', `/api/pedidos/${novo.dados.id}/cancelar`);
  assert.equal(r.status, 400);

  const outro = await atendente.chamar('POST', '/api/pedidos', { id_cliente: clienteComEndereco.id, tipo_entrega: 'RETIRADA', itens: [{ id_produto: 1, quantidade: 1 }] });
  assert.equal((await atendente.chamar('PATCH', `/api/pedidos/${outro.dados.id}/cancelar`)).status, 200);
});

test('RN11 - cliente só vê o pedido com o telefone certo', async () => {
  const errado = await fetch(`${BASE}/api/publico/pedido?numero=${pedidoDelivery}&telefone=37900000000`);
  assert.equal(errado.status, 404);
  const certo = await fetch(`${BASE}/api/publico/pedido?numero=${pedidoDelivery}&telefone=${encodeURIComponent(clienteComEndereco.telefone)}`);
  assert.equal(certo.status, 200);
  assert.equal((await certo.json()).status, 'ENTREGUE');
});

test('relatório recusa período com data inicial depois da final', async () => {
  const r = await admin.chamar('GET', '/api/relatorio?inicio=2026-12-31&fim=2026-12-01');
  assert.equal(r.status, 400);
});
