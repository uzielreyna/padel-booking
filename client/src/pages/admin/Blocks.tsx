import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../api";
import type { Block, BlockConflict, Court } from "../../types";
import { formatDateTime, formatTime, todayLocal, TZ } from "../../format";

// Convierte "YYYY-MM-DD" + "HH:MM" (hora de Córdoba, UTC-3 fijo) a ISO UTC
function toIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00-03:00`).toISOString();
}

export function Blocks() {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [courts, setCourts] = useState<Court[]>([]);
  const [date, setDate] = useState(todayLocal(1));
  const [from, setFrom] = useState("10:00");
  const [to, setTo] = useState("12:00");
  const [courtId, setCourtId] = useState("");
  const [reason, setReason] = useState("");
  const [conflicts, setConflicts] = useState<BlockConflict[] | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [b, c] = await Promise.all([
        api<Block[]>("/admin/blocks"),
        api<Court[]>("/admin/courts"),
      ]);
      setBlocks(b);
      setCourts(c);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo conectar");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(cancelConflicting: boolean) {
    setMessage("");
    setError("");
    try {
      const res = await api<Block & { cancelledBookings: number }>("/admin/blocks", {
        method: "POST",
        body: JSON.stringify({
          courtId: courtId || null,
          startAt: toIso(date, from),
          endAt: toIso(date, to),
          reason: reason || undefined,
          cancelConflicting,
        }),
      });
      setConflicts(null);
      setMessage(
        res.cancelledBookings > 0
          ? `Bloqueo creado y ${res.cancelledBookings} reserva(s) cancelada(s).`
          : "Bloqueo creado."
      );
      load();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const list = (err.body as { conflicts?: BlockConflict[] })?.conflicts;
        if (list) {
          setConflicts(list);
          return;
        }
      }
      if (err instanceof ApiError) {
        const details = (err.body as { details?: Record<string, string[]> })?.details;
        setError((details && Object.values(details).flat()[0]) || err.message);
      } else {
        setError("No se pudo conectar");
      }
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setConflicts(null);
    submit(false);
  }

  async function remove(b: Block) {
    if (!window.confirm("¿Eliminar este bloqueo?")) return;
    try {
      await api(`/admin/blocks/${b.id}`, { method: "DELETE" });
      setMessage("Bloqueo eliminado.");
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo conectar");
    }
  }

  const courtName = (id: string | null) =>
    id === null ? "Todas las canchas" : (courts.find((c) => c.id === id)?.name ?? "Cancha");

  return (
    <section>
      <h1>Bloqueos</h1>
      {message && <p className="notice">{message}</p>}
      {error && <p className="error">{error}</p>}

      <form className="court" onSubmit={onSubmit}>
        <label>
          Fecha
          <input type="date" value={date} min={todayLocal(0)} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <div className="inline-form">
          <label>
            Desde
            <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </label>
          <label>
            Hasta
            <input type="time" value={to} onChange={(e) => setTo(e.target.value)} required />
          </label>
        </div>
        <label>
          Cancha
          <select value={courtId} onChange={(e) => setCourtId(e.target.value)}>
            <option value="">Todas las canchas</option>
            {courts.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
        <label>
          Motivo (opcional)
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Lluvia, mantenimiento..." />
        </label>
        <button type="submit">Crear bloqueo</button>
      </form>

      {conflicts && (
        <div className="court warning">
          <h2>Hay {conflicts.length} reserva(s) en esa franja</h2>
          <ul>
            {conflicts.map((c) => (
              <li key={c.id}>
                {c.courtName}, {formatTime(c.startAt)} hs: {c.customer.name} ({c.customer.email})
              </li>
            ))}
          </ul>
          <div className="buttons">
            <button onClick={() => submit(true)}>Bloquear y cancelar esas reservas</button>
            <button className="secondary" onClick={() => setConflicts(null)}>No bloquear</button>
          </div>
        </div>
      )}

      <h2>Bloqueos vigentes</h2>
      {blocks.length === 0 && <p>No hay bloqueos vigentes.</p>}
      {blocks.map((b) => (
        <div key={b.id} className="court row">
          <div>
            <strong>{courtName(b.courtId)}</strong>
            <div>{formatDateTime(b.startAt)} a {formatTime(b.endAt)} hs</div>
            {b.reason && <small>{b.reason}</small>}
          </div>
          <button onClick={() => remove(b)}>Eliminar</button>
        </div>
      ))}
      <p><small>Zona horaria: {TZ}</small></p>
    </section>
  );
}