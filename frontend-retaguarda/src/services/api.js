import axios from 'axios';
import { SecurityGuard } from '../security/SecurityGuard';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://192.168.10';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const sessao = SecurityGuard.validateSession();
  if (sessao) {
    config.headers.Authorization = `Bearer ${sessao.jwt}`;
    config.headers['X-CSRF-Token'] = sessao.csrfToken;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      SecurityGuard.destroySession();
      window.location.reload();
    }
    const mensagem = error.response?.data?.erro || 'Falha de comunicação com a retaguarda.';
    return Promise.reject(new Error(mensagem));
  }
);

