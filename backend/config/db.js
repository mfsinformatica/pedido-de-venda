import pg from 'pg';
import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  host: process.env.DB_HOST || '192.168.10.10',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'mfs',
  password: process.env.DB_PASS || 'Suporte#21',
  database: process.env.DB_NAME || 'pedido_venda_db',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

export async function inicializarAdminPadrao() {
  const client = await pool.connect();
  try {
    const res = await client.query("SELECT id FROM usuarios WHERE login = 'admin'");
    if (res.rowCount === 0) {
      const salt = crypto.randomBytes(16).toString('hex');
      const senhaHash = crypto
        .createHash('sha256')
        .update(`${salt}:admin123`)
        .digest('hex');

      await client.query(
        `INSERT INTO usuarios (nome, login, senha_hash, salt, perfil, ativo)
         VALUES ($1, $2, $3, $4, 'ADMIN', TRUE)`,
        ['Administrador Retaguarda', 'admin', senhaHash, salt]
      );
      console.log('[DB] Usuário padrão criado: admin / admin123');
    }
  } finally {
    client.release();
  }
}
