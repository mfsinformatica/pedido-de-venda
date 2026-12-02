import crypto from 'crypto';
import jwt from 'jsonwebtoken';

const tentativasLogin = new Map();
const MAX_ATTEMPTS = 3;
const LOCKOUT_MS = 30000;

export class SecurityBackend {
  static checkBruteForce(login) {
    const key = this.sanitize(login);
    const registro = tentativasLogin.get(key) || { attempts: 0, lockUntil: 0 };
    const agora = Date.now();

    if (registro.lockUntil > agora) {
      const segundos = Math.ceil((registro.lockUntil - agora) / 1000);
      throw new Error(`Conta bloqueada temporariamente. Aguarde ${segundos}s.`);
    }
  }

  static registerFailure(login) {
    const key = this.sanitize(login);
    const registro = tentativasLogin.get(key) || { attempts: 0, lockUntil: 0 };
    registro.attempts += 1;

    if (registro.attempts >= MAX_ATTEMPTS) {
      registro.lockUntil = Date.now() + LOCKOUT_MS;
      registro.attempts = 0;
    }
    tentativasLogin.set(key, registro);
  }

  static resetAttempts(login) {
    tentativasLogin.delete(this.sanitize(login));
  }

  static hashPassword(password, salt) {
    return crypto
      .createHash('sha256')
      .update(`${salt}:${password}`)
      .digest('hex');
  }

  static generateSalt() {
    return crypto.randomBytes(16).toString('hex');
  }

  static sanitize(value) {
    if (typeof value !== 'string') return value;
    return value
      .replace(/<[^>]*>?/gm, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .trim();
  }

  static validateSqlSafe(value) {
    if (typeof value !== 'string') return true;
    const sqliPattern = /(\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|EXEC|TRUNCATE)\b|--|;|\/\*|\*\/|\bOR\s+1\s*=\s*1\b)/i;
    if (sqliPattern.test(value)) {
      throw new Error('Conteúdo bloqueado pela política anti-SQL Injection.');
    }
    return true;
  }
}

export function sanitizarPayloadMiddleware(req, res, next) {
  const inspecionar = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    for (const chave of Object.keys(obj)) {
      const val = obj[chave];
      if (typeof val === 'string') {
        SecurityBackend.validateSqlSafe(val);
        obj[chave] = SecurityBackend.sanitize(val);
      } else if (typeof val === 'object') {
        inspecionar(val);
      }
    }
  };

  try {
    inspecionar(req.body);
    inspecionar(req.query);
    next();
  } catch (err) {
    res.status(400).json({ erro: err.message });
  }
}

export function autenticarAdminMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ erro: 'Token de autenticação ausente.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.perfil !== 'ADMIN') {
      return res.status(403).json({ erro: 'Acesso restrito a administradores.' });
    }
    req.usuario = decoded;
    next();
  } catch {
    return res.status(401).json({ erro: 'Sessão expirada ou token inválido.' });
  }
}

