import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { CardSkeletonList } from "../ui/Skeleton";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="min-h-dvh bg-[var(--bg-tile)] grid place-items-center p-6">
        <div className="w-full max-w-md">
          <CardSkeletonList count={2} />
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}
