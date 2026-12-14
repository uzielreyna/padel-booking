import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../api";
import type { AgendaBooking } from "../../types";
import { formatPrice, formatTime, todayLocal } from "../../format";

export function Agenda() {
  const [date, setDate] = useState(todayLocal(0));
  const [bookings, setBookings] = useState<AgendaBooking[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await api<{ bookings: AgendaBooking[] }>(`/admin/bookings?date=${date}`);
      setBookings(res.bookings);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo conectar");
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  function shiftDay(days: number) {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() + days);
    setDate(d.toLocaleDateString("en-CA"));
  }

  async function cancel(b: AgendaBooking) {
    if (!window.confirm(`¿Cancelar la reserva de ${b.customer.name} (${b.courtName}, ${formatTime(b.startAt)} hs)?`)) {
      return;
    }
    setMessage("");
    try {
      await api(`/admin/bookings/${b.id}`, { method: "DELETE" });
      setMessage("Reserva cancelada.");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo conectar");
    }
    load();
  }

  const byCourt = bookings.reduce<Record<string, AgendaBooking[]>>((acc, b) => {
    (acc[b.courtName] ??= []).push(b);
    return acc;
  }, {});

  return (
    <section>
      <h1>Agenda del día</h1>
      <div className="inline">
        <button className="secondary" onClick={() => shiftDay(-1)}>← Anterior</button>
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button className="secondary" onClick={() => shiftDay(1)}>Siguiente →</button>
      </div>

      {message && <p className="notice">{message}</p>}
      {error && <p className="error">{error}</p>}
      {bookings.length === 0 && <p>No hay reservas para esta fecha.</p>}

      {Object.entries(byCourt).map(([court, items]) => (
        <div key={court} className="court">
          <h2>{court}</h2>
          {items.map((b) => (
            <div key={b.id} className="row agenda-item">
              <div>
                <strong>{formatTime(b.startAt)} hs</strong> · {b.customer.name}
                <div><small>{b.customer.email} · {formatPrice(b.priceCents)}</small></div>
              </div>
              <button onClick={() => cancel(b)}>Cancelar</button>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}