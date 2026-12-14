# Hamburgueria WebApp

Sistema web para controlar os pedidos de uma hamburgueria pequena: cadastro de produtos, clientes e usuários, registro de pedidos, fila da cozinha com o status de cada pedido e acompanhamento do pedido pelo cliente.

Projeto da disciplina **Projetos e Práticas de Extensão II**. Começou como MVP na Atividade Prática 3 e virou a versão final na Atividade Final.
Aluno: Humberto Augusto Felipe Silva

| Tela inicial do cliente | Painel da cozinha |
| --- | --- |
| ![Tela inicial](docs/prints/inicio.png) | ![Painel de pedidos](docs/prints/pedidos.png) |

## Problema que o sistema resolve

Muita hamburgueria pequena ainda anota pedido no papel ou recebe tudo pelo WhatsApp. No horário de movimento pedido se perde, sai lanche errado e a cozinha não tem uma ordem certa para seguir. O sistema junta tudo em um lugar só: o atendente lança o pedido, a cozinha vê a fila na ordem de chegada e o dono acompanha as vendas.

**Público-alvo:** hamburguerias e lanchonetes pequenas (dono, atendentes e cozinha).

## O que o sistema faz

**Área do cliente (sem login)**

- Tela inicial com o cardápio separado por categoria
- Acompanhar o pedido pelo número e telefone, com a linha do tempo das etapas (atualiza sozinho)

**Área da equipe (com login)**

- Login com e-mail e senha, com 3 perfis: administrador, atendente e cozinha
- Cadastro e consulta de usuários (só o administrador)
- Cadastro, edição, ativação/desativação e consulta de produtos com filtro por nome, categoria e situação
- Cadastro, edição e consulta de clientes por nome ou telefone
- Registro de pedidos com cálculo automático do total (itens + taxa de entrega)
- Painel de pedidos em andamento (fila da cozinha) com atualização automática a cada 15 segundos e aviso com som quando chega pedido novo
- Mudança de status na ordem certa e histórico de quem mudou e quando
- Consulta de pedidos por número, cliente, status e data
- Cancelamento de pedido
- Relatório de vendas por período (faturamento, ticket médio e produtos mais vendidos)
- Layout responsivo (funciona no celular)
- 16 testes automatizados das regras de negócio

## Regras de negócio

| Código | Regra de negócio | Onde está |
| --- | --- | --- |
| RN01 | Não permitir cadastro de usuário com e-mail repetido | `src/routes/usuarios.js` |
| RN02 | Não permitir campos obrigatórios vazios, e-mail inválido ou senha com menos de 6 caracteres | `src/validacoes.js` |
| RN03 | Só usuário logado acessa o sistema, e cada perfil só vê as telas dele | `src/middleware/auth.js` |
| RN04 | O status do pedido só avança na ordem (recebido → em preparo → pronto → saiu para entrega → entregue). Pedido de retirada pula o "saiu para entrega" | `src/routes/pedidos.js` |
| RN05 | Produto desativado não pode ser vendido | `src/routes/pedidos.js` |
| RN06 | O total do pedido é calculado no servidor com o preço do banco | `src/routes/pedidos.js` |
| RN07 | Pedido de delivery só pode ser feito se o cliente tiver endereço | `src/routes/pedidos.js` |
| RN08 | Só dá para cancelar pedido que a cozinha ainda não começou a preparar | `src/routes/pedidos.js` |
| RN09 | Preço do produto e quantidade do item têm que ser maiores que zero | `src/validacoes.js` e `database/hamburgueria.sql` |
| RN10 | Não permitir cliente com telefone repetido | `src/routes/clientes.js` |
| RN11 | O cliente só vê o pedido se informar o número e o telefone certos | `src/routes/publico.js` |

## Tecnologias utilizadas

| Tecnologia | Finalidade |
| --- | --- |
| HTML | Estrutura das telas |
| CSS | Estilo das telas (seguindo o protótipo da Atividade 1) |
| JavaScript | Lógica das telas e chamadas para a API |
| Node.js + Express | Servidor e API |
| MySQL | Banco de dados (mesmo modelo da Atividade 2) |
| bcryptjs | Criptografia das senhas |
| express-session | Controle de login |
| Git | Controle de versão |
| GitHub | Hospedagem do código |

## Estrutura do projeto

```
hamburgueria-mvp/
├── database/
│   └── hamburgueria.sql      # cria o banco, as tabelas e os dados iniciais
├── docs/prints/              # prints do sistema funcionando
├── public/                   # front-end
│   ├── css/style.css
│   ├── js/                   # um arquivo JS para cada tela + comum.js
│   ├── index.html            # tela inicial do cliente (cardápio e acompanhar pedido)
│   ├── login.html            # login da equipe
│   ├── pedidos.html          # painel e consulta de pedidos
│   ├── novo-pedido.html
│   ├── clientes.html
│   ├── produtos.html
│   ├── usuarios.html
│   └── relatorio.html
├── src/                      # back-end
│   ├── server.js             # servidor Express
│   ├── db.js                 # conexão com o MySQL
│   ├── validacoes.js         # validações dos cadastros
│   ├── middleware/auth.js    # controle de login e perfil
│   └── routes/               # rotas da API (publico, auth, usuarios, produtos, clientes, pedidos, relatorio)
├── tests/api.test.js         # testes automatizados
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

**Arquitetura:** cliente-servidor em 3 camadas. O front-end (HTML, CSS e JS) roda no navegador e conversa com a API pelo `fetch`. A API em Node.js/Express aplica as regras de negócio e é a única parte que fala com o banco MySQL.

```
Navegador (HTML/CSS/JS)  →  API Node.js/Express  →  MySQL
```

## Como executar

### Pré-requisitos

- Node.js 18 ou mais novo
- MySQL 8 (ou MariaDB 10.6+)
- Git
- Navegador atualizado

### Passo a passo

1. Clonar o repositório:

```bash
git clone https://github.com/Beto765/hamburgueria-mvp.git
cd hamburgueria-mvp
```

2. Instalar as dependências:

```bash
npm install
```

3. Criar o banco rodando o script com o usuário root do MySQL:

```bash
mysql -u root -p < database/hamburgueria.sql
```

4. Criar o arquivo `.env` a partir do exemplo:

```bash
cp .env.example .env
```

No Windows dá para só copiar o arquivo e renomear para `.env`.

5. Iniciar o sistema:

```bash
npm start
```

6. Abrir no navegador: **http://localhost:3000** (tela do cliente). A equipe entra pelo botão "Área da equipe" ou em **http://localhost:3000/login.html**.

### Rodando os testes

Com o sistema rodando, abra outro terminal na pasta do projeto e rode:

```bash
npm test
```

Os testes conferem as regras de negócio pela API e criam alguns dados com o nome "Teste". Para limpar, é só rodar o script do banco de novo.

### Configuração do banco

- **Nome do banco:** `hamburgueria`
- **Script:** `database/hamburgueria.sql` (apaga e recria o banco, então cuidado se já tiver dados)
- **Usuário do sistema:** o script cria o usuário `hamburgueria` com a senha `hamburgueria123`, com permissão só de `SELECT`, `INSERT`, `UPDATE` e `DELETE` no banco `hamburgueria`. Se quiser outro usuário ou senha, é só mudar no script e no `.env`.

### Usuários de teste

Todos com a senha **123456**:

| E-mail | Perfil |
| --- | --- |
| admin@hamburgueria.com | Administrador |
| ana@hamburgueria.com | Atendente |
| cozinha@hamburgueria.com | Cozinha |

## Próximos passos

- Cliente fazer o pedido sozinho pelo celular (hoje ele vê o cardápio e acompanha o pedido)
- Upload de foto dos produtos
- Publicar o sistema em um servidor para usar fora do computador local
