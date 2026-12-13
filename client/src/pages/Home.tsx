import { useAuth } from "../auth";

export function Home() {
  const { user, logout } = useAuth();
  return (
    <main className="card">
      <h1>Hola, {user?.name}</h1>
      <p>Rol: {user?.role}</p>
      <button onClick={logout}>Cerrar sesión</button>
    </main>
  );
}