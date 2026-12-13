import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./auth";

export function ProtectedRoute({ role }: { role?: "admin" }) {
  const { user, loading } = useAuth();

  if (loading) return <p>Cargando...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return <Outlet />;
}