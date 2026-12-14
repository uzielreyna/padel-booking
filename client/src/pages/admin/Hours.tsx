import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../api";
import type { Settings } from "../../types";

export function Hours() {
  const [opening, setOpening] = useState("");
  const [closing, setClosing] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Settings>("/admin/settings")
      .then((s) => {
        setOpening(s.openingTime);
        setClosing(s.closingTime);
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : "No se pudo conectar"));
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      await api("/admin/settings", {
        method: "PUT",
        body: JSON.stringify({ openingTime: opening, closingTime: closing }),
      });
      setMessage("Horario actualizado.");
    } catch (err) {
      if (err instanceof ApiError) {
        const details = (err.body as { details?: Record<string, string[]> })?.details;
        setError((details && Object.values(details).flat()[0]) || err.message);
      } else {
        setError("No se pudo conectar");
      }
    }
  }

  return (
    <section>
      <h1>Horario de atención</h1>
      {message && <p className="notice">{message}</p>}
      {error && <p className="error">{error}</p>}
      <form className="court" onSubmit={save}>
        <label>
          Apertura
          <input type="time" value={opening} onChange={(e) => setOpening(e.target.value)} required />
        </label>
        <label>
          Cierre
          <input type="time" value={closing} onChange={(e) => setClosing(e.target.value)} required />
        </label>
        <button type="submit">Guardar</button>
      </form>
      <p><small>Los turnos son de 60 minutos dentro de este rango.</small></p>
    </section>
  );
}