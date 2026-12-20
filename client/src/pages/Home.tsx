import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Ban,
  Clock,
  LayoutGrid,
  ListChecks,
} from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import type { Booking } from "../types";
import { TZ, formatDateTime, formatPrice } from "../format";

type Mine = { upcoming: Booking[]; history: Booking[] };

function greeting(): string {
  const hour = Number(
    new Date().toLocaleTimeString("es-AR", { hour: "2-digit", hour12: false, timeZone: TZ })
  );
  if (hour < 6) return "Buenas noches";
  if (hour < 13) return "Buen día";
  if (hour < 20) return "Buenas tardes";
  return "Buenas noches";
}

export function Home() {
  const { user } = useAuth();
  const [data, setData] = useState<Mine | null>(null);

  useEffect(() => {
    api<Mine>("/bookings/mine")
      .then(setData)
      .catch(() => setData({ upcoming: [], history: [] }));
  }, []);

  const next = data?.upcoming[0];
  const firstName = user?.name.split(" ")[0];

  return (
    <section>
      <div className="hero">
        <div>
          <p className="hero-kicker">{greeting()},</p>
          <h1 className="hero-title">{firstName} 👋</h1>
          <p className="hero-text">¿Listo para jugar? Elegí fecha, cancha y horario.</p>
        </div>
        <Link to="/book" className="cta">
          <CalendarPlus size={18} /> Reservar cancha
        </Link>
      </div>

      <div className="stats">
        <div className="stat">
          <span className="stat-value">{data ? data.upcoming.length : "–"}</span>
          <span className="stat-label">Próximas reservas</span>
        </div>
        <div className="stat">
          <span className="stat-value">{data ? data.history.length : "–"}</span>
          <span className="stat-label">En tu historial</span>
        </div>
      </div>

      <h2>Tu próxima reserva</h2>
      {data && !next && (
        <div className="empty">
          <CalendarClock size={32} />
          <p>Todavía no tenés reservas próximas.</p>
          <Link to="/book" className="cta">
            Reservar ahora <ArrowRight size={16} />
          </Link>
        </div>
      )}
      {next && (
        <div className="court next-booking">
          <div>
            <small className="chip">Confirmada</small>
            <h3>{next.courtName}</h3>
            <p>{formatDateTime(next.startAt)} hs · {formatPrice(next.priceCents)}</p>
          </div>
          <Link to="/mine" className="link-arrow">
            Ver mis reservas <ArrowRight size={16} />
          </Link>
        </div>
      )}

      {user?.role === "admin" && (
        <>
          <h2>Administración</h2>
          <div className="quick">
            <Link to="/admin/courts"><LayoutGrid size={22} /> Canchas</Link>
            <Link to="/admin/hours"><Clock size={22} /> Horario</Link>
            <Link to="/admin/agenda"><CalendarDays size={22} /> Agenda</Link>
            <Link to="/admin/blocks"><Ban size={22} /> Bloqueos</Link>
          </div>
        </>
      )}

      <h2>Accesos rápidos</h2>
      <div className="quick">
        <Link to="/book"><CalendarPlus size={22} /> Reservar</Link>
        <Link to="/mine"><ListChecks size={22} /> Mis reservas</Link>
      </div>
    </section>
  );
}