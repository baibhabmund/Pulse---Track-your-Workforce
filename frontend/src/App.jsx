import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import EmployeeDashboard from "./pages/EmployeeDashboard.jsx";
import PrivateRoute from "./components/PrivateRoute.jsx";
import { useAuth } from "./context/AuthContext.jsx";

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="page-loading">Loading…</div>;
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? <Navigate to={user.role === "admin" ? "/admin" : "/dashboard"} /> : <Login />
        }
      />
      <Route
        path="/register"
        element={
          user ? <Navigate to={user.role === "admin" ? "/admin" : "/dashboard"} /> : <Register />
        }
      />
      <Route
        path="/admin"
        element={
          <PrivateRoute role="admin">
            <AdminDashboard />
          </PrivateRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <PrivateRoute role="employee">
            <EmployeeDashboard />
          </PrivateRoute>
        }
      />
      <Route
        path="*"
        element={<Navigate to={user ? (user.role === "admin" ? "/admin" : "/dashboard") : "/login"} />}
      />
    </Routes>
  );
}
