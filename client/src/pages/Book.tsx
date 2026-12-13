import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../api";
import type { Availability, CourtAvailability } from "../types";
import { formatPrice, formatTime, todayLocal } from "../format";

type Selected = { court: CourtAvailability; startAt: string };

export function Book() {
  const [date, setDate] = useState(todayLocal(1));
  const [data, setData] = useState<Availability | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Selected | null>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api<Availability>(`/availability?date=${date}`));
    } catch (e) {
      setData(null);
      setError(e instanceof ApiError ? e.message : "No se pudo conectar");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    load();
    setSelected(null);
  }, [load]);

  async function confirm() {
    if (!selected) return;
    setSaving(true);
    setMessage("");
    try {
      await api("/bookings", {
        method: "POST",
        body: JSON.stringify({ courtId: selected.court.id, startAt: selected.startAt }),
      });
      setMessage(
        `¡Reserva confirmada! ${selected.court.name}, ${formatTime(selected.startAt)} hs, ${formatPrice(selected.court.priceCents)}`
      );
      setSelected(null);
    } catch (e) {
      setMessage(
        e instanceof ApiError && e.status === 409
          ? "Ese horario ya fue reservado por otra persona. Elegí otro."
          : e instanceof ApiError
            ? e.message
            : "No se pudo conectar"
      );
      setSelected(null);
    } finally {
      setSaving(false);
      load();
    }
  }

  return (
    <section>
      <h1>Reservar cancha</h1>

      <label className="inline">
        Fecha
        <input
          type="date"
          value={date}
          min={todayLocal(0)}
          max={todayLocal(30)}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
      </label>

      {message && <p className="notice">{message}</p>}
      {error && <p className="error">{error}</p>}
      {loading && <p>Cargando...</p>}

      {data?.courts.length === 0 && <p>No hay canchas disponibles para esta fecha.</p>}

      {data?.courts.map((court) => (
        <div key={court.id} className="court">
          <h2>
            {court.name} <small>{formatPrice(court.priceCents)} por turno</small>
          </h2>
          <div className="slots">
            {court.slots.map((slot) => {
              const isSelected =
                selected?.court.id === court.id && selected.startAt === slot.startAt;
              return (
                <button
                  key={slot.startAt}
                  className={`slot ${slot.status}${isSelected ? " selected" : ""}`}
                  disabled={slot.status !== "available"}
                  onClick={() => setSelected({ court, startAt: slot.startAt })}
                  title={slot.status}
                >
                  {formatTime(slot.startAt)}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {selected && (
        <div className="confirm">
          <p>
            Reservar <strong>{selected.court.name}</strong> a las{" "}
            <strong>{formatTime(selected.startAt)} hs</strong> por{" "}
            <strong>{formatPrice(selected.court.priceCents)}</strong>
          </p>
          <button onClick={confirm} disabled={saving}>
            {saving ? "Reservando..." : "Confirmar reserva"}
          </button>
          <button className="secondary" onClick={() => setSelected(null)}>
            Cancelar
          </button>
        </div>
      )}

      <p className="legend">
        <span className="dot available" /> Libre <span className="dot booked" /> Ocupado{" "}
        <span className="dot blocked" /> Bloqueado <span className="dot past" /> Pasado
      </p>
    </section>
  );
}