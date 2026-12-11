import { sqliteService } from '../database/sqliteService';
import { Clientes, Produtos, Representantes, Pedidos } from '../modelos/Entidades';
import { SecurityGuard } from '../security/SecurityGuard';

export class Route_db {
  static async autenticar(login, senha) {
    const cleanLogin = SecurityGuard.sanitizeInput(login);
    SecurityGuard.checkBruteForce(cleanLogin);

    const rows = await sqliteService.queryPrepared('SELECT * FROM usuarios WHERE login = ?', [cleanLogin]);
    if (!rows || rows.length === 0) {
      SecurityGuard.registerLoginFailure(cleanLogin);
      throw new Error('Usuário ou senha inválidos.');
    }

    const user = rows[0];
    const hashTentativa = await SecurityGuard.hashPassword(senha, user.salt);

    if (hashTentativa !== user.senha_hash) {
      SecurityGuard.registerLoginFailure(cleanLogin);
      throw new Error('Usuário ou senha inválidos.');
    }

    SecurityGuard.resetLoginAttempts(cleanLogin);
    const token = SecurityGuard.createSession({ id: user.id, nome: user.nome, login: user.login });
    sqliteService.logAudit('INFO', `Login efetuado: ${cleanLogin}`);
    return { user, token };
  }

  static async listarClientes() {
    const res = await sqliteService.queryPrepared('SELECT * FROM clientes ORDER BY razao_social ASC');
    const rows = Array.isArray(res) ? res : [];
    return rows.map((r) => new Clientes(r));
  }

  static async listarClientesPaginado({
    limit = 20,
    offset = 0,
    termo = '',
    tipoFiltro = 'TODOS',
    ordenacaoAsc = true,
  } = {}) {

    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
    const safeOffset = Math.max(0, Number(offset) || 0);
    const cleanTermo = SecurityGuard.sanitizeInput(String(termo || '').trim());

    const whereClauses = [];
    const params = [];

    if (cleanTermo) {
      const likeTerm = `%${cleanTermo}%`;
      if (tipoFiltro === 'CIDADE') {
        whereClauses.push(
          '(cidade LIKE ? OR uf LIKE ? OR logradouro LIKE ? OR bairro LIKE ?)'
        );
        params.push(likeTerm, likeTerm, likeTerm, likeTerm);
      } else {
        whereClauses.push(
          '(CAST(id AS TEXT) = ? OR razao_social LIKE ? OR nome_fantasia LIKE ? OR cnpj_cpf LIKE ? OR cidade LIKE ? OR uf LIKE ? OR logradouro LIKE ? OR bairro LIKE ? OR telefone LIKE ?)'
        );
        params.push(
          cleanTermo,
          likeTerm,
          likeTerm,
          likeTerm,
          likeTerm,
          likeTerm,
          likeTerm,
          likeTerm,
          likeTerm
        );
      }
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const orderDirection = ordenacaoAsc ? 'ASC' : 'DESC';

    const countRes = await sqliteService.queryPrepared(
      `SELECT COUNT(*) AS total FROM clientes ${whereSql}`,
      params
    );
    const total = Array.isArray(countRes) && countRes.length > 0 ? Number(countRes[0].total || 0) : 0;

    console.log('limite de registros' + safeLimit);

    const rowsRes = await sqliteService.queryPrepared(
      `SELECT * FROM clientes ${whereSql} ORDER BY id ${orderDirection} LIMIT ? OFFSET ?`,
      [...params, safeLimit, safeOffset]
    );
    const rows = Array.isArray(rowsRes) ? rowsRes : [];


    console.log('listarClientesPaginado', { limit, offset, termo, tipoFiltro, ordenacaoAsc });


    return {
      dados: rows.map((r) => new Clientes(r)),
      total,
    };
  }

  static async salvarCliente(clienteObj) {
  
    if (!clienteObj || typeof clienteObj !== 'object') {
    throw new Error('Dados do cliente não fornecidos ou inválidos para salvamento.');
  }
    
    const dadosNormalizados = {
      ...clienteObj,
      cnpj_cpf: (clienteObj.cnpj_cpf || clienteObj.cnpj || '').replace(/\D/g, ''),
      logradouro: clienteObj.logradouro || clienteObj.endereco || '',
    };

    const cliente = dadosNormalizados instanceof Clientes ? dadosNormalizados : new Clientes(dadosNormalizados);
    if (typeof cliente.validar === 'function') {
      cliente.validar();
    }

    if (clienteObj.id) {
        await sqliteService.runPrepared(
        `UPDATE clientes
         SET cnpj_cpf = ?, razao_social = ?, nome_fantasia = ?, cep = ?, logradouro = ?, numero = ?, bairro = ?, cidade = ?, uf = ?, telefone = ?, email = ?, limite_credito = ?, sincronizado = 0
         WHERE id = ?`,
        [
          cliente.cnpj_cpf,
          cliente.razao_social || '',
          cliente.nome_fantasia || '',
          cliente.cep || '',
          cliente.logradouro || '',
          cliente.numero || '',
          cliente.bairro || '',
          cliente.cidade || '',
          cliente.uf || '',
          cliente.telefone || '',
          cliente.email || '',
          cliente.limite_credito || 0,
          clienteObj.id,
        ]
      );
      sqliteService.logAudit('INFO', `Cliente atualizado: ${cliente.razao_social}`);
    } else {
      await sqliteService.runPrepared(
        `INSERT INTO clientes (cnpj_cpf, razao_social, nome_fantasia, cep, logradouro, numero, bairro, cidade, uf, telefone, email, limite_credito, sincronizado)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          cliente.cnpj_cpf,
          cliente.razao_social || '',
          cliente.nome_fantasia || '',
          cliente.cep || '',
          cliente.logradouro || '',
          cliente.numero || '',
          cliente.bairro || '',
          cliente.cidade || '',
          cliente.uf || '',
          cliente.telefone || '',
          cliente.email || '',
          cliente.limite_credito || 0,
        ]
      );
      sqliteService.logAudit('INFO', `Cliente cadastrado: ${cliente.razao_social}`);
    }

    if (typeof sqliteService.persist === 'function') {
      sqliteService.persist();
    }
  }

  static async consultarCnpjExterno(cnpj) {
    const xcnpj = (cnpj || '').replace(/\D/g, '');
    if (xcnpj.length !== 14) throw new Error('Informe um CNPJ válido com 14 dígitos.');

    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${xcnpj}`);

    if (!res.ok) throw new Error('CNPJ não encontrado na base da Receita Federal.');

    const data = await res.json();

    return new Clientes({
      cnpj_cpf: xcnpj,
      razao_social: data.razao_social || '',
      nome_fantasia: data.nome_fantasia || data.razao_social || '',
      cep: data.cep || '',
      logradouro: data.logradouro || '',
      numero: data.numero || '',
      bairro: data.bairro || '',
      cidade: data.municipio || '',
      uf: data.uf || '',
      telefone: data.ddd_telefone_1 || '',
      email: data.email || ''
    });
  }

  static async buscarClientePorCNPJ(cnpj) {
    const clean = SecurityGuard.sanitizeInput((cnpj || '').replace(/\D/g, ''));
    const res = await sqliteService.queryPrepared('SELECT * FROM clientes WHERE cnpj_cpf = ?', [clean]);
    const rows = Array.isArray(res) ? res : [];
    return rows.map((r) => new Clientes(r));
  }

  static async listarProdutos() {
    const res = await sqliteService.queryPrepared('SELECT * FROM produtos ORDER BY nome ASC');
    const rows = Array.isArray(res) ? res : [];
    return rows.map((r) => new Produtos(r));
  }

  static async listarProdutosPaginado({
    limit = 20,
    offset = 0,
    termo = '',
    categoriaId = 'TODAS',
    ordenacaoAsc = true,
  } = {}) {
    const termoLimpo = SecurityGuard.sanitizeInput(String(termo || '').trim());
    const params = [];
    const whereClauses = [];

    if (termoLimpo) {
      const likeTerm = `%${termoLimpo}%`;
      whereClauses.push(
        '(p.nome LIKE ? OR p.codigo_barras LIKE ? OR c.nome LIKE ? OR CAST(p.id AS TEXT) = ?)'
      );
      params.push(likeTerm, likeTerm, likeTerm, termoLimpo);
    }

    if (categoriaId && categoriaId !== 'TODAS') {
      whereClauses.push('p.categoria_id = ?');
      params.push(Number(categoriaId));
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const orderSql = ordenacaoAsc ? 'ASC' : 'DESC';

    const countRes = await sqliteService.queryPrepared(
      `SELECT COUNT(*) as total
       FROM produtos p
       LEFT JOIN categoria c ON c.id = p.categoria_id
       ${whereSql}`,
      params
    );
    const total =
      Array.isArray(countRes) && countRes.length ? Number(countRes[0].total || 0) : 0;

    const rows = await sqliteService.queryPrepared(
      `SELECT
         p.*,
         COALESCE(c.nome, 'Sem categoria') AS nome_categoria
       FROM produtos p
       LEFT JOIN categoria c ON c.id = p.categoria_id
       ${whereSql}
       ORDER BY p.id ${orderSql}
       LIMIT ? OFFSET ?`,
      [...params, Number(limit), Number(offset)]
    );

    const items = (Array.isArray(rows) ? rows : []).map((row) => {
      let imagens = [];
      if (Array.isArray(row.imagens)) {
        imagens = row.imagens;
      } else if (typeof row.imagens === 'string' && row.imagens.trim()) {
        try {
          const parsed = JSON.parse(row.imagens);
          imagens = Array.isArray(parsed) ? parsed : row.imagens.split(',');
        } catch {
          imagens = row.imagens.split(',');
        }
      } else if (row.imagem_url) {
        imagens = [row.imagem_url];
      }

      return {
        ...row,
        imagens: imagens.map((u) => String(u).trim()).filter(Boolean),
      };
    });

    return { items, total };
  }

  /**
   * Busca exata de produto pelo código de barras
   */

  static async buscarProdutoPorEAN(ean) {
    const codigo = SecurityGuard.sanitizeInput(String(ean || '').trim());
    if (!codigo) return null;

    const rows = await sqliteService.queryPrepared(
      `SELECT
         p.*,
         COALESCE(c.nome, 'Sem categoria') AS nome_categoria
       FROM produtos p
       LEFT JOIN categoria c ON c.id = p.categoria_id
       WHERE p.codigo_barras = ?
       LIMIT 1`,
      [codigo]
    );

    if (!Array.isArray(rows) || rows.length === 0) return null;

    const row = rows[0];
    let imagens = [];
    if (typeof row.imagens === 'string' && row.imagens.trim()) {
      try {
        const parsed = JSON.parse(row.imagens);
        imagens = Array.isArray(parsed) ? parsed : row.imagens.split(',');
      } catch {
        imagens = row.imagens.split(',');
      }
    } else if (row.imagem_url) {
      imagens = [row.imagem_url];
    }

    return {
      ...row,
      imagens: imagens.map((u) => String(u).trim()).filter(Boolean),
    };
  }

  /**
   * Lista todas as categorias para o filtro e seleção no cadastro
   */

  static async listarCategorias() {
    const rows = await sqliteService.queryPrepared(
      `SELECT id, nome FROM categoria ORDER BY nome ASC`,
      []
    );
    return Array.isArray(rows) ? rows : [];
  }

  /**
   * Insere um novo produto
   */
  static async salvarProduto(dados) {
    const imagensJson = JSON.stringify(Array.isArray(dados.imagens) ? dados.imagens : []);
    const nome = SecurityGuard.sanitizeInput(dados.nome || '');
    const codigoBarras = SecurityGuard.sanitizeInput(dados.codigo_barras || dados.ean || '').trim();
    const categoriaId = dados.categoria_id ? Number(dados.categoria_id) : null;
    const precoVenda = Number(String(dados.preco_venda ?? dados.preco ?? 0).replace(',', '.')) || 0;
    const estoqueAtual = Number(dados.estoque_atual ?? dados.estoque ?? 0) || 0;
    const produtoId = dados.id !== null && dados.id !== undefined && dados.id !== '' ? Number(dados.id) : null;

    if (!codigoBarras) {
      throw new Error('O código de barras (EAN) é obrigatório.');
    }

    // Verifica se o código de barras já existe em OUTRO produto
    const duplicados = await sqliteService.queryPrepared(
      produtoId
        ? 'SELECT id, nome FROM produtos WHERE codigo_barras = ? AND id <> ?'
        : 'SELECT id, nome FROM produtos WHERE codigo_barras = ?',
      produtoId ? [codigoBarras, produtoId] : [codigoBarras]
    );

    if (Array.isArray(duplicados) && duplicados.length > 0) {
      throw new Error(`Já existe outro produto (#${duplicados[0].id} - ${duplicados[0].nome}) cadastrado com o EAN "${codigoBarras}".`);
    }

    await sqliteService.runPrepared(
        `INSERT INTO produtos (nome, codigo_barras, categoria_id, preco_venda, estoque_atual, imagens)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [nome, codigoBarras, categoriaId, precoVenda, estoqueAtual, imagensJson]
      );

      sqliteService.logAudit('INFO', `Produto cadastrado: ${nome}`);
  }

  /**
   * Atualiza um produto existente
   */
  
  static async atualizarProduto(id, dados) {
    const imagensJson = JSON.stringify(Array.isArray(dados.imagens) ? dados.imagens : []);
    await sqliteService.queryPrepared(
      `UPDATE produtos
       SET nome = ?, codigo_barras = ?, categoria_id = ?, preco_venda = ?, estoque_atual = ?, imagens = ?
       WHERE id = ?`,
      [
        SecurityGuard.sanitizeInput(dados.nome),
        SecurityGuard.sanitizeInput(dados.codigo_barras || ''),
        dados.categoria_id ? Number(dados.categoria_id) : null,
        Number(dados.preco_venda || 0),
        Number(dados.estoque_atual || 0),
        imagensJson,
        Number(id),
      ]
    );
  }

  /**
   * Exclui um produto pelo ID
   */
  static async excluirProduto(id) {
    await sqliteService.queryPrepared(`DELETE FROM produtos WHERE id = ?`, [Number(id)]);
  }


  static async listarRepresentantes() {
    const res = await sqliteService.queryPrepared('SELECT * FROM representantes ORDER BY nome ASC');
    const rows = Array.isArray(res) ? res : [];
    return rows.map((r) => new Representantes(r));
  }

  static async finalizarPedido(pedidoObj) {
    const pedido = pedidoObj instanceof Pedidos ? pedidoObj : new Pedidos(pedidoObj);
    pedido.validar();

    const db = sqliteService.db;
    db.run('BEGIN TRANSACTION;');
    try {
      await sqliteService.runPrepared(
        `INSERT INTO pedidos (cliente_id, representante_id, data_emissao, status, subtotal, total_impostos, valor_total, observacoes, sincronizado)
         VALUES (?, ?, ?, 'NOVO', ?, ?, ?, ?, 0)`,
        [
          pedido.cliente_id,
          pedido.representante_id || 1,
          new Date().toISOString(),
          pedido.subtotal,
          pedido.totalImpostos,
          pedido.valorTotal,
          pedido.observacoes
        ]
      );

      const [{ id: pedidoId }] = await sqliteService.queryPrepared('SELECT last_insert_rowid() as id');

      for (const item of pedido.itens) {
        await sqliteService.runPrepared(
          `INSERT INTO pedido_itens (pedido_id, produto_id, quantidade, preco_unitario, valor_icms, valor_ibscbs, valor_is, subtotal)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            pedidoId,
            item.produto.id,
            item.quantidade,
            item.preco_unitario,
            item.valorIcms,
            item.valorIbsCbs,
            item.valorIs,
            item.subtotalLiquido
          ]
        );

        // Baixa automática de estoque local
        await sqliteService.runPrepared(
          'UPDATE produtos SET estoque_atual = estoque_atual - ? WHERE id = ?',
          [item.quantidade, item.produto.id]
        );
      }

      db.run('COMMIT;');
      sqliteService.persist();
      sqliteService.logAudit('INFO', `Pedido #${pedidoId} emitido. Total: R$ ${pedido.valorTotal}`);
      return pedidoId;
    } catch (error) {
      db.run('ROLLBACK;');
      sqliteService.logAudit('ERROR', `Falha ao emitir pedido: ${error.message}`);
      throw error;
    }
  }

  static async historicoComprasPorCliente(clienteId) {
    return await sqliteService.queryPrepared(
      `SELECT p.id, p.data_emissao, p.status, p.valor_total, p.sincronizado,
              (SELECT COUNT(*) FROM pedido_itens pi WHERE pi.pedido_id = p.id) as qtd_itens
       FROM pedidos p
       WHERE p.cliente_id = ?
       ORDER BY p.data_emissao DESC`,
      [clienteId]
    );
  }

  static async listarMensagens() {
    return await sqliteService.queryPrepared('SELECT * FROM mensagens ORDER BY criado_em DESC');
  }

  static async sincronizarComRetaguarda(apiUrl = 'http://192.168.10') {
    const pendentes = await sqliteService.queryPrepared('SELECT * FROM pedidos WHERE sincronizado = 0');
    const clientesPendentes = await sqliteService.queryPrepared('SELECT * FROM clientes WHERE sincronizado = 0');

    const payload = {
      clientes: clientesPendentes,
      pedidos: await Promise.all(
        pendentes.map(async (p) => ({
          ...p,
          itens: await sqliteService.queryPrepared('SELECT * FROM pedido_itens WHERE pedido_id = ?', [p.id])
        }))
      )
    };

    const response = await fetch(`${apiUrl}/sincronizar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': SecurityGuard.validarSession()?.token || ''
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error('Falha na comunicação com o servidor da retaguarda.');

    const dadosAtualizados = await response.json();

    await sqliteService.runPrepared('UPDATE pedidos SET sincronizado = 1 WHERE sincronizado = 0');
    await sqliteService.runPrepared('UPDATE clientes SET sincronizado = 1 WHERE sincronizado = 0');

    if (Array.isArray(dadosAtualizados.produtos)) {
      for (const prod of dadosAtualizados.produtos) {
        await sqliteService.runPrepared(
          `INSERT OR REPLACE INTO produtos (id, codigo_barras, nome, categoria_id, preco_venda, estoque_atual, aliq_icms, aliq_ibs, aliq_cbs, aliq_is, imagens)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            prod.id,
            prod.codigo_barras,
            prod.nome,
            prod.categoria_id,
            prod.preco_venda,
            prod.estoque_atual,
            prod.aliq_icms,
            prod.aliq_ibs,
            prod.aliq_cbs,
            prod.aliq_is,
            JSON.stringify(prod.imagens || [])
          ]
        );
      }
    }

    if (typeof sqliteService.persist === 'function') {
      sqliteService.persist();
    }
    sqliteService.logAudit('INFO', `Sincronização concluída: ${pendentes.length} pedidos enviados.`);
    return { pedidosEnviados: pendentes.length, clientesEnviados: clientesPendentes.length };
  }
}
