import { Link, Outlet } from "react-router-dom";
import { useAuth } from "./auth";

export function Layout() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="nav">
        <strong>Padel Booking</strong>
        <nav>
          <Link to="/">Reservar</Link>
          <Link to="/mine">Mis reservas</Link>
          {user?.role === "admin" && (
            <>
              <Link to="/admin/courts">Canchas</Link>
              <Link to="/admin/hours">Horario</Link>
              <Link to="/admin/agenda">Agenda</Link>
              <Link to="/admin/blocks">Bloqueos</Link>
            </>
          )}
        </nav>
        <span className="spacer" />
        <span>{user?.name}</span>
        <button className="secondary" onClick={logout}>
          Salir
        </button>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}