import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import apiRoutes from './routes/apiRoutes.js';
import { sanitizarPayloadMiddleware } from './security/SecurityMiddleware.js';
import { inicializarAdminPadrao } from './config/db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// 1. Headers de Segurança e CSP
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  })
);

// 2. CORS restrito às origens autorizadas
const origens = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174').split(',');
app.use(
  cors({
    origin: origens,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  })
);

// 3. Rate Limit global contra DDoS / Brute Force
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { erro: 'Muitas requisições deste IP. Tente novamente em instantes.' },
});
app.use(limiter);

// 4. Parser JSON e Sanitização XSS/SQLi
app.use(express.json({ limit: '5mb' }));
app.use(sanitizarPayloadMiddleware);

// 5. Rotas da API
app.use('/api', apiRoutes);

// 6. Tratamento global de erros sem vazamento de stack trace
app.use((err, req, res, _next) => {
  console.error('[ERRO INTERNO]:', err.message);
  res.status(500).json({ erro: 'Erro interno no servidor da retaguarda.' });
});

inicializarAdminPadrao()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`API Retaguarda MFS TECH rodando na porta ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Falha ao conectar no PostgreSQL (192.168.10.x):', err.message);
  });
