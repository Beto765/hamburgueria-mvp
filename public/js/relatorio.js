// Relatório de vendas (só administrador)
function dataCurta(texto) {
  const [a, m, d] = texto.split('-');
  return `${d}/${m}/${a}`;
}

async function gerar() {
  const inicio = document.getElementById('inicio').value;
  const fim = document.getElementById('fim').value;

  try {
    const r = await api(`/api/relatorio?inicio=${inicio}&fim=${fim}`);
    document.getElementById('pedidos').textContent = r.resumo.pedidos;
    document.getElementById('faturamento').textContent = dinheiro(r.resumo.faturamento);
    document.getElementById('ticket').textContent = dinheiro(r.resumo.ticket_medio);
    document.getElementById('cancelados').textContent = r.resumo.cancelados;

    const maior = r.maisVendidos.length ? r.maisVendidos[0].quantidade : 1;
    document.getElementById('maisVendidos').innerHTML = r.maisVendidos.length
      ? r.maisVendidos.map(p => `
        <tr>
          <td>${seguro(p.nome)}</td>
          <td>${p.quantidade}</td>
          <td><div class="barra" style="width:${(p.quantidade / maior) * 100}%"></div></td>
          <td>${dinheiro(p.valor)}</td>
        </tr>`).join('')
      : '<tr><td colspan="4" class="vazio">Nenhuma venda no período.</td></tr>';

    document.getElementById('porDia').innerHTML = r.porDia.length
      ? r.porDia.map(d => `<tr><td>${dataCurta(d.dia)}</td><td>${d.pedidos}</td><td>${dinheiro(d.valor)}</td></tr>`).join('')
      : '<tr><td colspan="3" class="vazio">Nenhuma venda no período.</td></tr>';
  } catch (erro) {
    mostrarMensagem(erro.message, 'erro');
  }
}

document.getElementById('gerar').onclick = gerar;

montarTopo(['ADMIN']).then(usuario => {
  if (!usuario) return;
  // começa mostrando os últimos 7 dias
  const hoje = new Date();
  const semanaPassada = new Date(hoje.getTime() - 6 * 24 * 60 * 60 * 1000);
  const formatar = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  document.getElementById('inicio').value = formatar(semanaPassada);
  document.getElementById('fim').value = formatar(hoje);
  gerar();
});
