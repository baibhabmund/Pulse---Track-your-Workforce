import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import AdminProjects from "./pages/AdminProjects.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import EmployeeProjects from "./pages/EmployeeProjects.jsx";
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

      {/* Admin: list/create projects, then drill into one project's board */}
      <Route
        path="/admin"
        element={
          <PrivateRoute role="admin">
            <AdminProjects />
          </PrivateRoute>
        }
      />
      <Route
        path="/admin/projects/:projectId"
        element={
          <PrivateRoute role="admin">
            <AdminDashboard />
          </PrivateRoute>
        }
      />

      {/* Employee: list joined projects + pending invites, then drill into one project's board */}
      <Route
        path="/dashboard"
        element={
          <PrivateRoute role="employee">
            <EmployeeProjects />
          </PrivateRoute>
        }
      />
      <Route
        path="/dashboard/projects/:projectId"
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
