import initSqlJs from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { SecurityGuard } from '../security/SecurityGuard';

const DB_STORAGE_KEY = 'mfs_pedido_venda_sqlite_b64';

export class SqliteService {
  constructor() {
    this.db = null;
    this.dbReadyPromise = null;
  }

  async init() {
    if (this.db) return this.db;
    if (this.dbReadyPromise) return this.dbReadyPromise;

    this.dbReadyPromise = (async () => {
      try {
        const SQL = await initSqlJs({
          ///locateFile: (file) => `/${file}`,
          locateFile: () => sqlWasmUrl,
        });

        const savedDbBase64 = localStorage.getItem(DB_STORAGE_KEY);
        if (savedDbBase64) {
          try {
            const binaryString = atob(savedDbBase64);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            this.db = new SQL.Database(bytes);
          } catch (decodeErr) {
            console.warn('Banco local corrompido. Recriando banco limpo...', decodeErr);
            localStorage.removeItem(DB_STORAGE_KEY);
            this.db = new SQL.Database();
            await this.createSchema();
            await this.seedDatabase();
            this.persist();
          }
        } else {
          this.db = new SQL.Database();
          await this.createSchema();
          await this.seedDatabase();
          this.persist();
        }

        return this.db;
      } catch (err) {
        this.dbReadyPromise = null;
        console.error('Erro fatal ao inicializar sql.js (verifique o arquivo sql-wasm.wasm):', err);
        throw err;
      }
    })();

    return this.dbReadyPromise;
  }

  persist() {
    if (!this.db) return;
    try {
      const data = this.db.export();
      let binary = '';
      const len = data.byteLength;
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(data[i]);
      }
      localStorage.setItem(DB_STORAGE_KEY, btoa(binary));
    } catch (e) {
      console.error('Erro ao salvar banco no localStorage (limite de espaço atingido?):', e);
    }
  }

  async createSchema() {
    const schemaSQL = `
      CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        login TEXT UNIQUE NOT NULL,
        senha_hash TEXT NOT NULL,
        salt TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS categoria (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        descricao TEXT
      );

      CREATE TABLE IF NOT EXISTS representantes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo TEXT UNIQUE NOT NULL,
        nome TEXT NOT NULL,
        email TEXT,
        telefone TEXT,
        percentual_comissao REAL DEFAULT 5.0
      );

      CREATE TABLE IF NOT EXISTS clientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cnpj_cpf TEXT UNIQUE NOT NULL,
        razao_social TEXT NOT NULL,
        nome_fantasia TEXT,
        cep TEXT,
        logradouro TEXT,
        numero TEXT,
        bairro TEXT,
        cidade TEXT,
        uf TEXT,
        telefone TEXT,
        email TEXT,
        limite_credito REAL DEFAULT 0,
        sincronizado INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS produtos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        codigo_barras TEXT UNIQUE,
        nome TEXT NOT NULL,
        descricao TEXT,
        categoria_id INTEGER,
        preco_venda REAL NOT NULL,
        estoque_atual REAL DEFAULT 0,
        aliq_icms REAL DEFAULT 18.0,
        aliq_ibs REAL DEFAULT 0.1,
        aliq_cbs REAL DEFAULT 0.9,
        aliq_is REAL DEFAULT 0.0,
        imagens TEXT DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS pedidos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cliente_id INTEGER NOT NULL,
        representante_id INTEGER NOT NULL,
        data_emissao TEXT NOT NULL,
        status TEXT DEFAULT 'PENDENTE_SYNC',
        subtotal REAL NOT NULL,
        total_impostos REAL NOT NULL,
        valor_total REAL NOT NULL,
        observacoes TEXT,
        sincronizado INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS pedido_itens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pedido_id INTEGER NOT NULL,
        produto_id INTEGER NOT NULL,
        quantidade REAL NOT NULL,
        preco_unitario REAL NOT NULL,
        valor_icms REAL DEFAULT 0,
        valor_ibscbs REAL DEFAULT 0,
        valor_is REAL DEFAULT 0,
        subtotal REAL NOT NULL
      );

      CREATE TABLE IF NOT EXISTS mensagens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        remetente TEXT NOT NULL,
        titulo TEXT NOT NULL,
        conteudo TEXT NOT NULL,
        lida INTEGER DEFAULT 0,
        criado_em TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nivel TEXT NOT NULL,
        mensagem TEXT NOT NULL,
        criado_em TEXT NOT NULL
      );
    `;
    this.db.run(schemaSQL);
  }

  async seedDatabase() {
    const salt = SecurityGuard.generateSalt();
    const senhaHash = await SecurityGuard.hashPassword('Suporte#21', salt);

    await this.runPrepared(
      'INSERT INTO usuarios (nome, login, senha_hash, salt) VALUES (?, ?, ?, ?)',
      ['Administrador MFS', 'admin', senhaHash, salt]
    );

    await this.runPrepared(
      'INSERT INTO representantes (codigo, nome, email, telefone, percentual_comissao) VALUES (?, ?, ?, ?, ?)',
      ['REP001', 'Carlos Silva (Vendedor Externo)', 'carlos@mfstech.com.br', '(91) 98888-1111', 5.0]
    );

    await this.runPrepared('INSERT INTO categoria (nome, descricao) VALUES (?, ?)', ['Bebidas', 'Refrigerantes e Sucos']);
    await this.runPrepared('INSERT INTO categoria (nome, descricao) VALUES (?, ?)', ['Alimentos', 'Grãos e Mercearia']);

    const produtosSeed = [
      [
        '7891000100103',
        'Café Torrado Premium 500g',
        'Café extraforte embalado a vácuo',
        2,
        18.9,
        150,
        17.0,
        0.1,
        0.9,
        0.0,
        JSON.stringify([
          'https://unsplash.com',
          'https://unsplash.com'
        ])
      ],
      [
        '7894900011517',
        'Refrigerante Cola 2L (Fardo c/ 6)',
        'Fardo com 6 garrafas PET 2L',
        1,
        48.0,
        80,
        18.0,
        0.1,
        0.9,
        1.5,
        JSON.stringify([
          'https://unsplash.com'
        ])
      ]
    ];

    for (const p of produtosSeed) {
      await this.runPrepared(
        `INSERT INTO produtos (codigo_barras, nome, descricao, categoria_id, preco_venda, estoque_atual, aliq_icms, aliq_ibs, aliq_cbs, aliq_is, imagens)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        p
      );
    }

    await this.runPrepared(
      `INSERT INTO clientes (cnpj_cpf, razao_social, nome_fantasia, cidade, uf, telefone, email, limite_credito, sincronizado)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['12.345.678/0001-99', 'Supermercado Pará Ltda', 'Super Pará', 'Belém', 'PA', '(91) 3222-0000', 'compras@superpara.com.br', 15000, 1]
    );

    await this.runPrepared(
      'INSERT INTO mensagens (remetente, titulo, conteudo, lida, criado_em) VALUES (?, ?, ?, ?, ?)',
      ['Retaguarda MFS', 'Tabela de Preços Atualizada', 'Bem-vindo ao sistema Pedido de Venda. Sincronize seus pedidos diariamente.', 0, new Date().toISOString()]
    );
  }

  async runPrepared(sql, params = []) {
    await this.init(); // Garante que this.db nunca seja null
    params.forEach((p) => {
      if (typeof p === 'string') SecurityGuard.validateSqlSafe(p);
    });
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    stmt.step();
    stmt.free();
    this.persist();
  }

  async queryPrepared(sql, params = []) {
    await this.init(); // Garante que this.db nunca seja null
    params.forEach((p) => {
      if (typeof p === 'string') SecurityGuard.validateSqlSafe(p);
    });
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const results = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    return results;
  }

 async logAudit(nivel, mensagem) {
  try {
    const mensagemSegura = SecurityGuard.sanitizeInput(String(mensagem)).slice(0, 500);
    await this.runPrepared(
      'INSERT INTO audit_logs (nivel, mensagem, criado_em) VALUES (?, ?, ?)',
      [nivel, mensagemSegura, new Date().toISOString()]
    );
  } catch (error) {
    console.warn('Falha ao registrar log de auditoria:', error);
  }
}


  async exportSqliteFile() {
    await this.init();
    const data = this.db.export();
    const blob = new Blob([data], { type: 'application/x-sqlite3' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pedido_venda_backup_${new Date().toISOString().slice(0, 10)}.sqlite`;
    a.click();
    URL.revokeObjectURL(url);
  }

  resetDatabase() {
    localStorage.removeItem(DB_STORAGE_KEY);
    this.db = null;
    this.dbReadyPromise = null;
  }
}

export const sqliteService = new SqliteService();
export const getDatabase = () => sqliteService.init();
export const exportDatabaseFile = () => sqliteService.exportSqliteFile();
export const resetDatabase = () => sqliteService.resetDatabase();
export default sqliteService;
