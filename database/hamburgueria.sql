-- Banco de dados do sistema Hamburgueria WebApp (MVP)
-- Mesmo modelo da Atividade Prática 2
-- ATENÇÃO: este script apaga o banco hamburgueria se ele já existir

-- garante que os acentos sejam gravados certo
SET NAMES utf8mb4;

DROP DATABASE IF EXISTS hamburgueria;

CREATE DATABASE hamburgueria
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE hamburgueria;

CREATE TABLE usuario (
  id_usuario     INT PRIMARY KEY AUTO_INCREMENT,
  nome           VARCHAR(100) NOT NULL,
  email          VARCHAR(100) NOT NULL UNIQUE,
  telefone       VARCHAR(20),
  senha          VARCHAR(255) NOT NULL,
  perfil         ENUM('ADMIN', 'ATENDENTE', 'COZINHA', 'CLIENTE') NOT NULL,
  data_cadastro  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE cliente (
  id_cliente  INT PRIMARY KEY AUTO_INCREMENT,
  nome        VARCHAR(100) NOT NULL,
  telefone    VARCHAR(20) NOT NULL,
  endereco    VARCHAR(200),
  id_usuario  INT UNIQUE,
  FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario)
);

CREATE TABLE categoria (
  id_categoria  INT PRIMARY KEY AUTO_INCREMENT,
  nome          VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE produto (
  id_produto    INT PRIMARY KEY AUTO_INCREMENT,
  nome          VARCHAR(100) NOT NULL,
  descricao     VARCHAR(255),
  preco         DECIMAL(8,2) NOT NULL CHECK (preco > 0),
  foto          VARCHAR(255),
  ativo         BOOLEAN NOT NULL DEFAULT TRUE,
  id_categoria  INT NOT NULL,
  FOREIGN KEY (id_categoria) REFERENCES categoria (id_categoria)
);

CREATE TABLE pedido (
  id_pedido      INT PRIMARY KEY AUTO_INCREMENT,
  data_pedido    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  tipo_entrega   ENUM('DELIVERY', 'RETIRADA') NOT NULL,
  taxa_entrega   DECIMAL(8,2) NOT NULL DEFAULT 0,
  valor_total    DECIMAL(10,2) NOT NULL DEFAULT 0,
  status         ENUM('RECEBIDO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA', 'ENTREGUE', 'CANCELADO')
                 NOT NULL DEFAULT 'RECEBIDO',
  observacao     VARCHAR(255),
  id_cliente     INT NOT NULL,
  id_usuario     INT,
  FOREIGN KEY (id_cliente) REFERENCES cliente (id_cliente),
  FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario)
);

CREATE TABLE item_pedido (
  id_item         INT PRIMARY KEY AUTO_INCREMENT,
  id_pedido       INT NOT NULL,
  id_produto      INT NOT NULL,
  quantidade      INT NOT NULL CHECK (quantidade > 0),
  preco_unitario  DECIMAL(8,2) NOT NULL,
  FOREIGN KEY (id_pedido) REFERENCES pedido (id_pedido) ON DELETE CASCADE,
  FOREIGN KEY (id_produto) REFERENCES produto (id_produto)
);

CREATE TABLE historico_status (
  id_historico  INT PRIMARY KEY AUTO_INCREMENT,
  id_pedido     INT NOT NULL,
  status        ENUM('RECEBIDO', 'EM_PREPARO', 'PRONTO', 'SAIU_ENTREGA', 'ENTREGUE', 'CANCELADO') NOT NULL,
  data_hora     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  id_usuario    INT,
  FOREIGN KEY (id_pedido) REFERENCES pedido (id_pedido) ON DELETE CASCADE,
  FOREIGN KEY (id_usuario) REFERENCES usuario (id_usuario)
);

-- ===================== DADOS INICIAIS =====================
-- Todos os usuários de teste têm a senha 123456 (guardada em hash bcrypt)

INSERT INTO usuario (nome, email, telefone, senha, perfil) VALUES
('Rafael Souza',  'admin@hamburgueria.com',    '(37) 99811-2030', '$2a$10$4iiGiMnaKDs/tTzAm8XKruf4MLmc/KoApLmlZ/Qo6Kx9MzYVJpvKm', 'ADMIN'),
('Ana Lima',      'ana@hamburgueria.com',      '(37) 99722-4511', '$2a$10$4iiGiMnaKDs/tTzAm8XKruf4MLmc/KoApLmlZ/Qo6Kx9MzYVJpvKm', 'ATENDENTE'),
('Carlos Mendes', 'cozinha@hamburgueria.com',  '(37) 99633-7820', '$2a$10$4iiGiMnaKDs/tTzAm8XKruf4MLmc/KoApLmlZ/Qo6Kx9MzYVJpvKm', 'COZINHA');

INSERT INTO categoria (nome) VALUES ('Lanches'), ('Bebidas'), ('Porções');

INSERT INTO produto (nome, descricao, preco, id_categoria) VALUES
('X-Burguer',         'Pão, hambúrguer 150g, queijo, alface e tomate',     24.90, 1),
('X-Bacon',           'Pão, hambúrguer, queijo cheddar e bacon',           29.90, 1),
('X-Tudo',            'Hambúrguer, ovo, bacon, presunto, queijo e salada', 34.90, 1),
('Refrigerante lata', 'Lata 350 ml',                                        6.50, 2),
('Suco natural',      'Laranja ou limão, 500 ml',                           9.00, 2),
('Batata frita',      'Porção média (300g)',                               14.00, 3);

INSERT INTO cliente (nome, telefone, endereco) VALUES
('Maria Oliveira', '(37) 99544-1209', 'Rua das Flores, 120 - Centro'),
('João Pereira',   '(37) 99410-3388', 'Av. Brasil, 845 - São José');

-- ===================== USUÁRIO DO BANCO =====================
-- Usuário que o sistema usa para conectar (o mesmo do arquivo .env)
CREATE USER IF NOT EXISTS 'hamburgueria'@'localhost' IDENTIFIED BY 'hamburgueria123';
GRANT SELECT, INSERT, UPDATE, DELETE ON hamburgueria.* TO 'hamburgueria'@'localhost';
FLUSH PRIVILEGES;
