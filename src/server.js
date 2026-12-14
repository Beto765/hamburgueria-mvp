// Servidor principal do sistema
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'segredo-de-desenvolvimento',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 8 * 60 * 60 * 1000 } // 8 horas
}));

// arquivos do front-end (HTML, CSS e JS)
app.use(express.static(path.join(__dirname, '..', 'public')));

// rota para testar se o banco está conectado
app.get('/api/status', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ ok: true, banco: 'conectado' });
  } catch (erro) {
    res.status(500).json({ ok: false, banco: 'erro ao conectar', detalhe: erro.message });
  }
});

// rotas da API
app.use('/api/publico', require('./routes/publico'));
app.use('/api', require('./routes/auth'));
app.use('/api/usuarios', require('./routes/usuarios'));
app.use('/api/produtos', require('./routes/produtos'));
app.use('/api/clientes', require('./routes/clientes'));
app.use('/api/pedidos', require('./routes/pedidos'));
app.use('/api/relatorio', require('./routes/relatorio'));

// qualquer rota da API que não existe
app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

// erro que não foi tratado nas rotas
app.use((erro, req, res, next) => {
  console.error(erro);
  res.status(500).json({ erro: 'Erro interno no servidor. Tente de novo.' });
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
