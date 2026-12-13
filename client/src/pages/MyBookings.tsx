import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { Booking } from "../types";
import { formatDateTime, formatPrice } from "../format";

type Mine = { upcoming: Booking[]; history: Booking[] };

export function MyBookings() {
  const [data, setData] = useState<Mine | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await api<Mine>("/bookings/mine"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo conectar");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function cancel(b: Booking) {
    if (!window.confirm(`¿Cancelar la reserva de ${b.courtName} (${formatDateTime(b.startAt)})?`)) {
      return;
    }
    setMessage("");
    try {
      await api(`/bookings/${b.id}`, { method: "DELETE" });
      setMessage("Reserva cancelada.");
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "No se pudo conectar");
    }
    load();
  }

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Cargando...</p>;

  return (
    <section>
      <h1>Mis reservas</h1>
      {message && <p className="notice">{message}</p>}

      <h2>Próximas</h2>
      {data.upcoming.length === 0 && <p>No tenés reservas próximas.</p>}
      {data.upcoming.map((b) => (
        <div key={b.id} className="court row">
          <div>
            <strong>{b.courtName}</strong>
            <div>{formatDateTime(b.startAt)} hs</div>
            <small>{formatPrice(b.priceCents)}</small>
          </div>
          <div className="actions">
            <button disabled={!b.cancellable} onClick={() => cancel(b)}>
              Cancelar
            </button>
            {!b.cancellable && <small>Solo se puede cancelar con 24 hs o más de anticipación</small>}
          </div>
        </div>
      ))}

      <h2>Historial</h2>
      {data.history.length === 0 && <p>Todavía no hay historial.</p>}
      {data.history.map((b) => (
        <div key={b.id} className="court row muted">
          <div>
            <strong>{b.courtName}</strong>
            <div>{formatDateTime(b.startAt)} hs</div>
          </div>
          <span>{b.status === "cancelled" ? "Cancelada" : "Realizada"}</span>
        </div>
      ))}
    </section>
  );
}