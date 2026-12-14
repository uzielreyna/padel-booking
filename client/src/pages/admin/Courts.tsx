import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../api";
import type { Court } from "../../types";
import { formatPrice } from "../../format";

export function Courts() {
  const [courts, setCourts] = useState<Court[]>([]);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setCourts(await api<Court[]>("/admin/courts"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo conectar");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      await api("/admin/courts", {
        method: "POST",
        body: JSON.stringify({
          name,
          priceCents: Math.round(Number(price) * 100),
        }),
      });
      setName("");
      setPrice("");
      setMessage("Cancha creada.");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo conectar");
    }
  }

  async function update(court: Court, data: Partial<Court>) {
    setMessage("");
    setError("");
    try {
      const res = await api<Court>(`/admin/courts/${court.id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
      if (res.warning) {
        setMessage(
          `Cancha desactivada. Atención: tiene ${res.warning.futureBookings} reserva(s) futura(s) que siguen vigentes.`
        );
      }
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo conectar");
    }
  }

  function editPrice(court: Court) {
    const value = window.prompt(`Nuevo precio para ${court.name} (en pesos):`, String(court.priceCents / 100));
    if (value === null) return;
    const n = Number(value);
    if (Number.isNaN(n) || n < 0) {
      setError("Precio inválido");
      return;
    }
    update(court, { priceCents: Math.round(n * 100) });
  }

  function rename(court: Court) {
    const value = window.prompt("Nuevo nombre:", court.name);
    if (value && value.trim()) update(court, { name: value.trim() });
  }

  return (
    <section>
      <h1>Canchas</h1>
      {message && <p className="notice">{message}</p>}
      {error && <p className="error">{error}</p>}

      <form className="court inline-form" onSubmit={create}>
        <input placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} required />
        <input
          placeholder="Precio por turno ($)"
          type="number"
          min="0"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
        />
        <button type="submit">Crear cancha</button>
      </form>

      {courts.map((c) => (
        <div key={c.id} className={`court row${c.isActive ? "" : " muted"}`}>
          <div>
            <strong>{c.name}</strong> {!c.isActive && <small>(inactiva)</small>}
            <div>{formatPrice(c.priceCents)} por turno</div>
          </div>
          <div className="buttons">
            <button className="secondary" onClick={() => rename(c)}>Renombrar</button>
            <button className="secondary" onClick={() => editPrice(c)}>Precio</button>
            <button onClick={() => update(c, { isActive: !c.isActive })}>
              {c.isActive ? "Desactivar" : "Activar"}
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}