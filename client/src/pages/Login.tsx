import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, LogIn, Mail } from "lucide-react";
import { useAuth } from "../auth";
import { ApiError } from "../api";
import { AuthLayout } from "./AuthLayout";

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo conectar");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Bienvenido de nuevo" subtitle="Ingresá para reservar tu cancha.">
      <form onSubmit={onSubmit}>
        <label>
          Email
          <span className="field">
            <Mail size={18} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vos@ejemplo.com"
              required
            />
          </span>
        </label>
        <label>
          Contraseña
          <span className="field">
            <Lock size={18} />
            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="toggle"
              aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </span>
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={submitting}>
          <LogIn size={18} />
          {submitting ? "Ingresando..." : "Ingresar"}
        </button>
      </form>
      <p className="auth-alt">
        ¿No tenés cuenta? <Link to="/register">Registrate</Link>
      </p>
    </AuthLayout>
  );
}