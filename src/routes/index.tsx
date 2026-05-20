import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/hooks/use-auth";
import { Truck } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const { loading, session } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Truck className="h-8 w-8 text-primary animate-pulse" />
      </div>
    );
  }
  return <Navigate to={session ? "/dashboard" : "/login"} />;
}
