// Painel de pedidos (fila da cozinha) + consulta
let usuario = null;
const ABERTOS = ['RECEBIDO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA'];

// mesmo controle do servidor, só para esconder o botão de quem não pode usar
const QUEM_AVANCA = {
  RECEBIDO: ['ADMIN', 'COZINHA'],
  EM_PREPARO: ['ADMIN', 'COZINHA'],
  PRONTO: ['ADMIN', 'ATENDENTE'],
  SAIU_ENTREGA: ['ADMIN', 'ATENDENTE']
};

function textoBotao(pedido) {
  if (pedido.status === 'RECEBIDO') return 'Iniciar preparo';
  if (pedido.status === 'EM_PREPARO') return 'Marcar como pronto';
  if (pedido.status === 'PRONTO') return pedido.tipo_entrega === 'RETIRADA' ? 'Cliente retirou' : 'Saiu para entrega';
  return 'Confirmar entrega';
}

function corBotao(status) {
  if (status === 'EM_PREPARO') return 'verde';
  if (status === 'PRONTO' || status === 'SAIU_ENTREGA') return 'cinza';
  return '';
}

// guarda os pedidos que já apareceram para avisar quando chegar um novo
let pedidosConhecidos = null;

function bipe() {
  try {
    const audio = new AudioContext();
    const som = audio.createOscillator();
    som.frequency.value = 880;
    som.connect(audio.destination);
    som.start();
    som.stop(audio.currentTime + 0.25);
  } catch { /* navegador bloqueou o som, tudo bem */ }
}

function avisarNovos(pedidos) {
  const ids = pedidos.map(p => p.id_pedido);
  if (pedidosConhecidos) {
    const novos = ids.filter(id => !pedidosConhecidos.includes(id));
    if (novos.length) {
      const aviso = document.getElementById('aviso');
      aviso.textContent = novos.length === 1
        ? `Chegou o pedido nº ${novos[0]}!`
        : `Chegaram ${novos.length} pedidos novos: nº ${novos.join(', ')}`;
      aviso.style.display = 'block';
      setTimeout(() => { aviso.style.display = 'none'; }, 8000);
      bipe();
    }
  }
  pedidosConhecidos = ids;
  const recebidos = pedidos.filter(p => p.status === 'RECEBIDO').length;
  document.title = (recebidos ? `(${recebidos}) ` : '') + 'Pedidos - Hamburgueria';
}

async function carregarQuadro() {
  const pedidos = await api('/api/pedidos?status=ABERTOS');
  avisarNovos(pedidos);

  ABERTOS.forEach(status => {
    const daColuna = pedidos.filter(p => p.status === status);
    document.getElementById('n-' + status).textContent = daColuna.length;
    document.getElementById('c-' + status).innerHTML = daColuna.length ? daColuna.map(p => {
      const atrasado = p.minutos > 30 && (status === 'RECEBIDO' || status === 'EM_PREPARO');
      const podeAvancar = QUEM_AVANCA[status].includes(usuario.perfil);
      return `
        <div class="card">
          <div class="cab"><b>Pedido ${p.id_pedido}</b>
            <span class="${atrasado ? 'atrasado' : ''}">há ${p.minutos} min${atrasado ? ' (atrasado)' : ''}</span></div>
          <div style="color:#757575; font-size:12.5px">${p.tipo_entrega === 'DELIVERY' ? 'Delivery' : 'Retirada'} - ${seguro(p.cliente)}</div>
          <div class="itens">${seguro(p.itens)}</div>
          ${p.observacao ? `<div style="font-size:12.5px"><b>Obs:</b> ${seguro(p.observacao)}</div>` : ''}
          ${podeAvancar ? `<button class="pequeno ${corBotao(status)}" onclick="avancar(${p.id_pedido})">${textoBotao(p)}</button>` : ''}
        </div>`;
    }).join('') : '<p style="font-size:13px; color:#9E9E9E">Nenhum pedido</p>';
  });
}

async function carregarLista() {
  const params = new URLSearchParams({
    busca: document.getElementById('busca').value,
    status: document.getElementById('filtroStatus').value,
    data: document.getElementById('filtroData').value
  });
  const pedidos = await api('/api/pedidos?' + params);
  const corpo = document.getElementById('lista');

  if (!pedidos.length) {
    corpo.innerHTML = '<tr><td colspan="8" class="vazio">Nenhum pedido encontrado.</td></tr>';
    return;
  }
  // na consulta mostra os mais novos primeiro
  corpo.innerHTML = pedidos.reverse().map(p => `
    <tr>
      <td>${p.id_pedido}</td>
      <td>${dataHora(p.data_pedido)}</td>
      <td>${seguro(p.cliente)}</td>
      <td style="max-width:260px">${seguro(p.itens)}</td>
      <td>${p.tipo_entrega === 'DELIVERY' ? 'Delivery' : 'Retirada'}</td>
      <td>${dinheiro(p.valor_total)}</td>
      <td><span class="tag ${p.status}">${NOMES_STATUS[p.status]}</span></td>
      <td><button class="pequeno contorno" onclick="verDetalhe(${p.id_pedido})">Ver</button></td>
    </tr>`).join('');
}

async function atualizarTudo() {
  await Promise.all([carregarQuadro(), carregarLista()]);
}

async function avancar(id) {
  try {
    const resposta = await api(`/api/pedidos/${id}/avancar`, { method: 'PATCH' });
    mostrarMensagem(resposta.mensagem);
    atualizarTudo();
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  }
}

async function cancelar(id) {
  if (!confirm(`Cancelar o pedido nº ${id}?`)) return;
  try {
    const resposta = await api(`/api/pedidos/${id}/cancelar`, { method: 'PATCH' });
    fecharDetalhe();
    mostrarMensagem(resposta.mensagem);
    atualizarTudo();
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  }
}

async function verDetalhe(id) {
  const p = await api('/api/pedidos/' + id);
  const podeCancelar = p.status === 'RECEBIDO' && usuario.perfil !== 'COZINHA';
  document.getElementById('conteudoDetalhe').innerHTML = `
    <h2>Pedido nº ${p.id_pedido} <span class="tag ${p.status}">${NOMES_STATUS[p.status]}</span></h2>
    <p style="font-size:14px; line-height:1.7">
      <b>Cliente:</b> ${seguro(p.cliente)} - ${seguro(p.telefone)}<br>
      <b>Entrega:</b> ${p.tipo_entrega === 'DELIVERY' ? 'Delivery - ' + seguro(p.endereco) : 'Retirada no balcão'}<br>
      ${p.observacao ? `<b>Obs:</b> ${seguro(p.observacao)}<br>` : ''}
    </p>
    <table style="margin:10px 0">
      ${p.itens.map(i => `<tr><td>${i.quantidade}x ${seguro(i.nome)}</td><td style="text-align:right">${dinheiro(i.quantidade * i.preco_unitario)}</td></tr>`).join('')}
      <tr><td style="color:#757575">Taxa de entrega</td><td style="text-align:right; color:#757575">${dinheiro(p.taxa_entrega)}</td></tr>
      <tr><td><b>Total</b></td><td style="text-align:right"><b>${dinheiro(p.valor_total)}</b></td></tr>
    </table>
    <h2 style="margin-top:14px">Histórico</h2>
    <table>
      ${p.historico.map(h => `<tr><td>${dataHora(h.data_hora)}</td><td>${NOMES_STATUS[h.status]}</td><td style="color:#757575">${seguro(h.usuario) || '-'}</td></tr>`).join('')}
    </table>
    <div style="display:flex; gap:8px; margin-top:16px">
      ${podeCancelar ? `<button class="contorno" onclick="cancelar(${p.id_pedido})">Cancelar pedido</button>` : ''}
      <button onclick="fecharDetalhe()" style="margin-left:auto">Fechar</button>
    </div>`;
  document.getElementById('detalhe').style.display = 'flex';
}

function fecharDetalhe() {
  document.getElementById('detalhe').style.display = 'none';
}

document.getElementById('busca').addEventListener('input', carregarLista);
document.getElementById('filtroStatus').addEventListener('change', carregarLista);
document.getElementById('filtroData').addEventListener('change', carregarLista);

montarTopo(['ADMIN', 'ATENDENTE', 'COZINHA']).then(u => {
  if (!u) return;
  usuario = u;
  atualizarTudo();
  setInterval(atualizarTudo, 15000); // atualização automática
});
