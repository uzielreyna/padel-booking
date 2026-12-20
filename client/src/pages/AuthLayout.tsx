import type { ReactNode } from "react";
import { CalendarCheck, ShieldCheck, Zap } from "lucide-react";

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="auth">
      <aside className="auth-aside">
        <span className="brand brand-light">
          <span className="brand-dot" /> Padel Booking
        </span>
        <div>
          <h2 className="auth-headline">Reservá tu cancha en segundos.</h2>
          <ul className="auth-points">
            <li><CalendarCheck size={20} /> Disponibilidad en tiempo real por cancha</li>
            <li><Zap size={20} /> Confirmación inmediata, sin llamadas</li>
            <li><ShieldCheck size={20} /> Un horario, una sola reserva: sin dobles turnos</li>
          </ul>
        </div>
        <small>Proyecto de portfolio · React, Express y PostgreSQL</small>
      </aside>

      <main className="auth-main">
        <div className="auth-form">
          <span className="brand auth-mobile-brand">
            <span className="brand-dot" /> Padel Booking
          </span>
          <h1>{title}</h1>
          <p className="auth-sub">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}