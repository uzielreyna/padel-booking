import { NavLink, Outlet } from "react-router-dom";
import {
  Ban,
  CalendarDays,
  CalendarPlus,
  Clock,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  LogOut,
} from "lucide-react";
import { useAuth } from "./auth";

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="nav">
        <span className="brand">
          <span className="brand-dot" /> Padel Booking
        </span>
        <nav>
          <NavLink to="/" end><LayoutDashboard size={16} /> Inicio</NavLink>
          <NavLink to="/book"><CalendarPlus size={16} /> Reservar</NavLink>
          <NavLink to="/mine"><ListChecks size={16} /> Mis reservas</NavLink>
          {user?.role === "admin" && (
            <>
              <NavLink to="/admin/courts"><LayoutGrid size={16} /> Canchas</NavLink>
              <NavLink to="/admin/hours"><Clock size={16} /> Horario</NavLink>
              <NavLink to="/admin/agenda"><CalendarDays size={16} /> Agenda</NavLink>
              <NavLink to="/admin/blocks"><Ban size={16} /> Bloqueos</NavLink>
            </>
          )}
        </nav>
        <span className="spacer" />
        <span className="user">{user?.name}</span>
        <button className="secondary small" onClick={logout}>
          <LogOut size={16} /> Salir
        </button>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}