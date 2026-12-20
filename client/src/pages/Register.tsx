import { useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail, User as UserIcon, UserPlus } from "lucide-react";
import { useAuth } from "../auth";
import { ApiError } from "../api";
import { AuthLayout } from "./AuthLayout";

export function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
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
      await register(name, email, password);
      navigate("/");
    } catch (err) {
      if (err instanceof ApiError) {
        const details = (err.body as { details?: Record<string, string[]> })?.details;
        const first = details ? Object.values(details).flat()[0] : undefined;
        setError(first ?? err.message);
      } else {
        setError("No se pudo conectar");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Crear cuenta" subtitle="Es gratis y toma menos de un minuto.">
      <form onSubmit={onSubmit}>
        <label>
          Nombre
          <span className="field">
            <UserIcon size={18} />
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </span>
        </label>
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
          Contraseña (mínimo 8 caracteres)
          <span className="field">
            <Lock size={18} />
            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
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
          <UserPlus size={18} />
          {submitting ? "Creando..." : "Registrarme"}
        </button>
      </form>
      <p className="auth-alt">
        ¿Ya tenés cuenta? <Link to="/login">Iniciá sesión</Link>
      </p>
    </AuthLayout>
  );
}