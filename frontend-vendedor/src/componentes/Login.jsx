import React, { useState } from "react";
import { Lock, User, LogIn, ShieldCheck, AlertCircle, Eye, EyeOff } from "lucide-react";
import { VendaRepository } from "../repositorios/VendaRepository";
import logo from '../assets/images/logo.png'; 

export function Login({ onLoginSuccess }) {
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (carregando) return;

    const loginLimpo = login.trim();

    if (!loginLimpo || !senha) {
      setErro("Informe o código/usuário e a senha para acessar.");
      return;
    }

    setErro("");
    setCarregando(true);

    try {
      const session = await VendaRepository.autenticar(loginLimpo, senha);
      setSenha("");
      onLoginSuccess(session);
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error("LOGIN: Falha na autenticação", err);
      }
      setErro(err?.message || "Usuário ou senha inválidos.");
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="max-login-page">
      <div className="max-login-box">
        {/* Cabeçalho institucional no padrão MáximaTech */}
        <div className="max-login-brand">
          <div className="max-login-logo">
                   
              <img src={logo} 
                 alt="MFS Tech" 
                 className="max-login-avatar"
              />                            

            <ShieldCheck size={30} color="#ffffff" />
          </div>
          <h1 className="max-login-title">Força de Vendas</h1>
          <p className="max-login-subtitle">Acesso ao terminal mobile • Offline-First</p>
        </div>

        {/* Corpo do formulário */}
        <form onSubmit={handleLogin} className="max-login-body" noValidate>
          {erro && (
            <div
              role="alert"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                backgroundColor: "#fdecea",
                color: "#c62828",
                border: "1px solid #f5c6cb",
                borderRadius: "6px",
                padding: "10px 12px",
                fontSize: "0.82rem",
                fontWeight: 600,
                marginBottom: "14px",
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{erro}</span>
            </div>
          )}

          <div className="max-input-group">
            <label htmlFor="campo-login" className="max-label">
              Usuário ou Código RCA
            </label>
            <div style={{ position: "relative" }}>
              <User
                size={17}
                color="#7c8b9b"
                style={{
                  position: "absolute",
                  left: "150px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  pointerEvents: "none",
                }}
              />
              <input
                id="campo-login"
                type="text"
                autoComplete="username"
                placeholder="Digite seu usuário"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                disabled={carregando}
                className="max-input"
                style={{ paddingLeft: "38px" }}
              />
            </div>
          </div>

          <div className="max-input-group">
            <label htmlFor="campo-senha" className="max-label">
              Senha de Acesso
            </label>
            <div style={{ position: "relative" }}>
              <Lock
                size={17}
                color="#7c8b9b"
                style={{
                  position: "absolute",                  
                  top: "50%",
                  transform: "translateY(-50%)",
                  marginLeft: "170px",
                  pointerEvents: "none",
                }}
              />
              <input
                id="campo-senha"
                type={mostrarSenha ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                disabled={carregando}
                className="max-input"
                style={{ paddingLeft: "28px", paddingRight: "10px" }}
              />
              <button
                type="button"
                onClick={() => setMostrarSenha((prev) => !prev)}
                tabIndex={-1}
                aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                style={{
                  position: "absolute",
                  left: "12px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  color: "#7c8b9b",
                  display: "flex",
                  padding: "10px",
                  marginLeft: "170px",
                }}
              >
                {mostrarSenha ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={carregando}
            className="max-btn max-btn-orange"
            style={{ width: "100%", marginTop: "6px", fontSize: "0.95rem" }}
          >
            <LogIn size={18} />
            {carregando ? "Autenticando..." : "Acessar Sistema"}
          </button>

          <div
            style={{
              marginTop: "18px",
              paddingTop: "12px",
              borderTop: "1px solid #e1e6ed",
              textAlign: "center",
              fontSize: "0.75rem",
              color: "#7c8b9b",
            }}
          >
            Banco local SQLite ativo • Operação Offline-First
          </div>
        </form>
      </div>
    </div>
  );
}
