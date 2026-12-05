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

  static async salvarCliente(clienteObj) {
    const dadosNormalizados = {
      ...clienteObj,
      cnpj_cpf: (clienteObj.cnpj_cpf || clienteObj.cnpj || '').replace(/\D/g, ''),
      logradouro: clienteObj.logradouro || clienteObj.endereco || '',
    };

    const cliente = dadosNormalizados instanceof Clientes ? dadosNormalizados : new Clientes(dadosNormalizados);
    if (typeof cliente.validar === 'function') {
      cliente.validar();
    }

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

    if (typeof sqliteService.persist === 'function') {
      sqliteService.persist();
    }
    sqliteService.logAudit('INFO', `Cliente cadastrado: ${cliente.razao_social}`);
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

  static async listarProdutos() {
    const res = await sqliteService.queryPrepared('SELECT * FROM produtos ORDER BY nome ASC');
    const rows = Array.isArray(res) ? res : [];
    return rows.map((r) => new Produtos(r));
  }

  static async buscarProdutoPorCodigoBarras(codigo) {
    const clean = SecurityGuard.sanitizeInput(codigo);
    const res = await sqliteService.queryPrepared('SELECT * FROM produtos WHERE codigo_barras = ?', [clean]);
    const rows = Array.isArray(res) ? res : [];
    return rows.length ? new Produtos(rows[0]) : null;
  }

  static async buscarClientePorCNPJ(cnpj) {
    const clean = SecurityGuard.sanitizeInput((cnpj || '').replace(/\D/g, ''));
    const res = await sqliteService.queryPrepared('SELECT * FROM clientes WHERE cnpj_cpf = ?', [clean]);
    const rows = Array.isArray(res) ? res : [];
    return rows.map((r) => new Clientes(r));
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
          `INSERT OR REPLACE INTO produtos (id, codigo_barras, nome, descricao, categoria_id, preco_venda, estoque_atual, aliq_icms, aliq_ibs, aliq_cbs, aliq_is, imagens)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            prod.id,
            prod.codigo_barras,
            prod.nome,
            prod.descricao,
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
