import { useState, useEffect } from "react";
import { useLocation } from "wouter";

export interface AdminUser {
  id: number;
  displayName: string;
  email: string;
  role: "admin" | "payroll_admin";
  companyId: number;
}

export function useAdminAuth() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [, setLocation] = useLocation();

  useEffect(() => {
    // Load admin from localStorage on mount
    const storedAdmin = localStorage.getItem("admin");
    if (storedAdmin) {
      try {
        setAdmin(JSON.parse(storedAdmin));
      } catch (error) {
        console.error("Failed to parse admin data:", error);
        localStorage.removeItem("admin");
      }
    }
    setLoading(false);
  }, []);

  const logout = async () => {
    try {
      // Call backend logout to destroy session
      await fetch("/api/admin/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      // Always clear local state and redirect
      localStorage.removeItem("admin");
      setAdmin(null);
      setLocation("/admin/login");
    }
  };

  const isAuthenticated = () => {
    return admin !== null;
  };

  return {
    admin,
    loading,
    logout,
    isAuthenticated,
  };
}
