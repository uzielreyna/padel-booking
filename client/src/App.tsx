import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth";
import { ProtectedRoute } from "./ProtectedRoute";
import { Layout } from "./Layout";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { Home } from "./pages/Home";
import { Book } from "./pages/Book";
import { MyBookings } from "./pages/MyBookings";
import { Courts } from "./pages/admin/Courts";
import { Hours } from "./pages/admin/Hours";
import { Agenda } from "./pages/admin/Agenda";
import { Blocks } from "./pages/admin/Blocks";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/book" element={<Book />} />
              <Route path="/mine" element={<MyBookings />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute role="admin" />}>
            <Route element={<Layout />}>
              <Route path="/admin/courts" element={<Courts />} />
              <Route path="/admin/hours" element={<Hours />} />
              <Route path="/admin/agenda" element={<Agenda />} />
              <Route path="/admin/blocks" element={<Blocks />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}