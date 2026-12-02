import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { SecurityBackend, autenticarAdminMiddleware } from '../security/SecurityMiddleware.js';

const router = express.Router();

/* ============================================================================
   1. AUTENTICAÇÃO ADMINISTRATIVA
   ============================================================================ */
router.post('/auth/login', async (req, res) => {
  const { login, senha } = req.body;
  if (!login || !senha) {
    return res.status(400).json({ erro: 'Informe usuário e senha.' });
  }

  try {
    SecurityBackend.checkBruteForce(login);

    const result = await pool.query(
      'SELECT id, nome, login, senha_hash, salt, perfil FROM usuarios WHERE login = $1 AND ativo = TRUE',
      [login]
    );

    if (result.rowCount === 0) {
      SecurityBackend.registerFailure(login);
      return res.status(401).json({ erro: 'Credenciais inválidas.' });
    }

    const user = result.rows[0];
    const hashCalculado = SecurityBackend.hashPassword(senha, user.salt);

    if (hashCalculado !== user.senha_hash) {
      SecurityBackend.registerFailure(login);
      return res.status(401).json({ erro: 'Credenciais inválidas.' });
    }

    SecurityBackend.resetAttempts(login);

    const token = jwt.sign(
      { id: user.id, nome: user.nome, login: user.login, perfil: user.perfil },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    res.json({
      token,
      usuario: { id: user.id, nome: user.nome, login: user.login, perfil: user.perfil }
    });
  } catch (err) {
    res.status(429).json({ erro: err.message });
  }
});

/* ============================================================================
   2. SINCRONIZAÇÃO COM APP DO VENDEDOR (OFFLINE-FIRST -> POSTGRESQL)
   ============================================================================ */
router.post('/sincronizar', async (req, res) => {
  const { clientes = [], pedidos = [] } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 2.1 Upsert de Clientes novos cadastrados offline
    for (const c of clientes) {
      await client.query(
        `INSERT INTO clientes (cnpj_cpf, razao_social, nome_fantasia, cep, logradouro, numero, bairro, cidade, uf, telefone, email, limite_credito, sincronizado)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, TRUE)
         ON CONFLICT (cnpj_cpf) DO UPDATE SET
           razao_social = EXCLUDED.razao_social,
           nome_fantasia = EXCLUDED.nome_fantasia,
           telefone = EXCLUDED.telefone,
           email = EXCLUDED.email`,
        [
          c.cnpj_cpf, c.razao_social, c.nome_fantasia, c.cep, c.logradouro,
          c.numero, c.bairro, c.cidade, c.uf, c.telefone, c.email, c.limite_credito || 0
        ]
      );
    }

    // 2.2 Inserção de Pedidos, Itens, Cálculo de Comissão e Baixa de Estoque Central
    for (const p of pedidos) {
      const repRes = await client.query(
        'SELECT percentual_comissao FROM representantes WHERE id = $1',
        [p.representante_id || 1]
      );
      const percComissao = repRes.rowCount > 0 ? Number(repRes.rows[0].percentual_comissao) : 5.0;
      const valorComissao = Number(((Number(p.valor_total) * percComissao) / 100).toFixed(2));

      const pedidoInsert = await client.query(
        `INSERT INTO pedidos (numero_local, cliente_id, representante_id, data_emissao, status, subtotal, total_impostos, valor_total, valor_comissao, observacoes)
         VALUES ($1, $2, $3, $4, 'NOVO', $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          p.id, p.cliente_id, p.representante_id || 1, p.data_emissao || new Date().toISOString(),
          p.subtotal, p.total_impostos, p.valor_total, valorComissao, p.observacoes || ''
        ]
      );

      const pedidoUuid = pedidoInsert.rows[0].id;

      for (const item of p.itens || []) {
        await client.query(
          `INSERT INTO pedido_itens (pedido_id, produto_id, quantidade, preco_unitario, valor_icms, valor_ibscbs, valor_is, subtotal)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            pedidoUuid, item.produto_id, item.quantidade, item.preco_unitario,
            item.valor_icms || 0, item.valor_ibscbs || 0, item.valor_is || 0, item.subtotal
          ]
        );

        await client.query(
          'UPDATE produtos SET estoque_atual = estoque_atual - $1, atualizado_em = NOW() WHERE id = $2',
          [item.quantidade, item.produto_id]
        );

        await client.query(
          `INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, motivo)
           VALUES ($1, 'SAIDA', $2, $3)`,
          [item.produto_id, item.quantidade, `Venda App Pedido #${p.id}`]
        );
      }
    }

    // 2.3 Retorna catálogo atualizado para o aparelho do vendedor
    const produtosAtualizados = await client.query('SELECT * FROM produtos ORDER BY nome ASC');
    const mensagensAtualizadas = await client.query('SELECT * FROM mensagens ORDER BY criado_em DESC LIMIT 20');

    await client.query('COMMIT');

    res.json({
      mensagem: 'Sincronização realizada com sucesso.',
      produtos: produtosAtualizados.rows,
      mensagens: mensagensAtualizadas.rows
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ erro: 'Falha ao processar sincronização no PostgreSQL.' });
  } finally {
    client.release();
  }
});

/* ============================================================================
   3. DASHBOARD GERENCIAL (GRÁFICOS DA RETAGUARDA)
   ============================================================================ */
router.get('/admin/dashboard', autenticarAdminMiddleware, async (req, res) => {
  try {
    const statusRes = await pool.query(`
      SELECT status, COUNT(*)::int AS quantidade, COALESCE(SUM(valor_total), 0)::numeric AS total
      FROM pedidos
      GROUP BY status
    `);

    const vendasMensaisRes = await pool.query(`
      SELECT TO_CHAR(data_emissao, 'YYYY-MM') AS mes,
             COALESCE(SUM(valor_total), 0)::numeric AS total_vendas,
             COALESCE(SUM(valor_comissao), 0)::numeric AS total_comissao
      FROM pedidos
      WHERE status <> 'CANCELADO'
      GROUP BY mes
      ORDER BY mes ASC
      LIMIT 12
    `);

    const comissaoVendedoresRes = await pool.query(`
      SELECT r.nome AS vendedor,
             COUNT(p.id)::int AS qtd_pedidos,
             COALESCE(SUM(p.valor_total), 0)::numeric AS total_vendido,
             COALESCE(SUM(p.valor_comissao), 0)::numeric AS total_comissao
      FROM representantes r
      LEFT JOIN pedidos p ON p.representante_id = r.id AND p.status <> 'CANCELADO'
      GROUP BY r.id, r.nome
      ORDER BY total_vendido DESC
    `);

    res.json({
      pedidosPorStatus: statusRes.rows,
      vendasMensais: vendasMensaisRes.rows,
      comissaoPorVendedor: comissaoVendedoresRes.rows
    });
  } catch {
    res.status(500).json({ erro: 'Erro ao carregar indicadores do dashboard.' });
  }
});

/* ============================================================================
   4. MÓDULO ESTOQUE (CATEGORIAS, PRODUTOS E MOVIMENTAÇÕES)
   ============================================================================ */
router.get('/admin/categorias', autenticarAdminMiddleware, async (req, res) => {
  const result = await pool.query('SELECT * FROM categorias ORDER BY nome ASC');
  res.json(result.rows);
});

router.post('/admin/categorias', autenticarAdminMiddleware, async (req, res) => {
  const { nome, descricao } = req.body;
  const result = await pool.query(
    'INSERT INTO categorias (nome, descricao) VALUES ($1, $2) RETURNING *',
    [nome, descricao || '']
  );
  res.status(201).json(result.rows[0]);
});

router.get('/admin/produtos', autenticarAdminMiddleware, async (req, res) => {
  const result = await pool.query(`
    SELECT p.*, c.nome AS categoria_nome
    FROM produtos p
    LEFT JOIN categorias c ON c.id = p.categoria_id
    ORDER BY p.nome ASC
  `);
  res.json(result.rows);
});

router.post('/admin/produtos', autenticarAdminMiddleware, async (req, res) => {
  const {
    codigo_barras, nome, descricao, categoria_id, preco_venda,
    estoque_atual, aliq_icms, aliq_ibs, aliq_cbs, aliq_is, imagens
  } = req.body;

  const result = await pool.query(
    `INSERT INTO produtos (codigo_barras, nome, descricao, categoria_id, preco_venda, estoque_atual, aliq_icms, aliq_ibs, aliq_cbs, aliq_is, imagens)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)
     RETURNING *`,
    [
      codigo_barras, nome, descricao || '', categoria_id || null,
      Number(preco_venda), Number(estoque_atual || 0),
      Number(aliq_icms ?? 18), Number(aliq_ibs ?? 0.1),
      Number(aliq_cbs ?? 0.9), Number(aliq_is ?? 0),
      JSON.stringify(imagens || [])
    ]
  );
  res.status(201).json(result.rows[0]);
});

router.post('/admin/estoque/movimentar', autenticarAdminMiddleware, async (req, res) => {
  const { produto_id, tipo, quantidade, motivo } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const fator = tipo === 'ENTRADA' ? Number(quantidade) : -Number(quantidade);

    await client.query(
      'UPDATE produtos SET estoque_atual = estoque_atual + $1, atualizado_em = NOW() WHERE id = $2',
      [fator, produto_id]
    );

    const mov = await client.query(
      `INSERT INTO movimentacoes_estoque (produto_id, tipo, quantidade, motivo)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [produto_id, tipo, Number(quantidade), motivo || 'Ajuste Manual Retaguarda']
    );

    await client.query('COMMIT');
    res.status(201).json(mov.rows[0]);
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ erro: 'Falha ao registrar movimentação de estoque.' });
  } finally {
    client.release();
  }
});

router.get('/admin/estoque/movimentacoes', autenticarAdminMiddleware, async (req, res) => {

const result = await pool.query(SELECT m.*, p.nome AS produto_nome FROM movimentacoes_estoque m JOIN produtos p ON p.id = m.produto_id ORDER BY m.data_movimento DESC LIMIT 100);
res.json(result.rows);
});


/* ============================================================================
5. MÓDULO FINANCEIRO (GESTÃO DE PEDIDOS E COMISSÕES)
============================================================================ */

router.get('/admin/pedidos', autenticarAdminMiddleware, async (req, res) => {
const result = await pool.query(SELECT p.*, c.razao_social AS cliente_nome, r.nome AS representante_nome FROM pedidos p LEFT JOIN clientes c ON c.id = p.cliente_id LEFT JOIN representantes r ON r.id = p.representante_id ORDER BY p.data_emissao DESC);
res.json(result.rows);
});
router.patch('/admin/pedidos/:id/status', autenticarAdminMiddleware, async (req, res) => {
const { id } = req.params;
const { status } = req.body;
const permitidos = ['NOVO', 'CONFIRMADO', 'FATURADO', 'CANCELADO'];
if (!permitidos.includes(status)) {
return res.status(400).json({ erro: 'Status inválido.' });
}
const result = await pool.query(
'UPDATE pedidos SET status = $1 WHERE id = $2 RETURNING *',
[status, id]
);
res.json(result.rows[0]);
});

/* ============================================================================
6. OPERACIONAL (MENSAGENS PARA VENDEDORES E CONSULTAS)
============================================================================ */

router.get('/admin/representantes', autenticarAdminMiddleware, async (req, res) => {
const result = await pool.query('SELECT * FROM representantes ORDER BY nome ASC');
res.json(result.rows);
});
router.get('/admin/mensagens', autenticarAdminMiddleware, async (req, res) => {
const result = await pool.query(SELECT m.*, r.nome AS destinatario_nome FROM mensagens m LEFT JOIN representantes r ON r.id = m.destinatario_id ORDER BY m.criado_em DESC);
res.json(result.rows);
});
router.post('/admin/mensagens', autenticarAdminMiddleware, async (req, res) => {
const { destinatario_id, titulo, conteudo } = req.body;
const result = await pool.query(
INSERT INTO mensagens (remetente, destinatario_id, titulo, conteudo) VALUES ($1, $2, $3, $4) RETURNING *,
[req.usuario.nome, destinatario_id || null, titulo, conteudo]
);
res.status(201).json(result.rows[0]);
});
export default router;

