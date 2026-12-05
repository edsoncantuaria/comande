import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "./lib/auth";
import { ToastProvider } from "./components/Toast";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { PanelLayout } from "./pages/PanelLayout";
import { OrdersPage } from "./pages/OrdersPage";
import { MenuEditorPage } from "./pages/MenuEditorPage";
import { TablesPage } from "./pages/TablesPage";
import { PrintTablesPage } from "./pages/PrintTablesPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { KdsPage } from "./pages/KdsPage";
import { PublicMenuPage } from "./pages/PublicMenuPage";
import { OrderTrackingPage } from "./pages/OrderTrackingPage";
import { NotFoundPage, ForbiddenPage, RateLimitPage, ServerErrorPage } from "./pages/ErrorPages";
import { ProtectedRoute } from "./components/ProtectedRoute";

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <a className="skip-link" href="#conteudo">
          Pular para o conteúdo
        </a>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="/criar-conta" element={<RegisterPage />} />
          <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
          <Route path="/redefinir-senha" element={<ResetPasswordPage />} />

          <Route
            path="/painel/comecar"
            element={
              <ProtectedRoute>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/painel"
            element={
              <ProtectedRoute>
                <PanelLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<OrdersPage />} />
            <Route path="cardapio" element={<MenuEditorPage />} />
            <Route path="mesas" element={<TablesPage />} />
            <Route path="relatorios" element={<ReportsPage />} />
            <Route path="configuracoes" element={<SettingsPage />} />
          </Route>
          <Route
            path="/painel/mesas/imprimir"
            element={
              <ProtectedRoute>
                <PrintTablesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cozinha"
            element={
              <ProtectedRoute>
                <KdsPage />
              </ProtectedRoute>
            }
          />

          <Route path="/c/:slug" element={<PublicMenuPage />} />
          <Route path="/c/:slug/m/:code" element={<PublicMenuPage />} />
          <Route path="/c/:slug/pedido/:token" element={<OrderTrackingPage />} />

          <Route path="/403" element={<ForbiddenPage />} />
          <Route path="/404" element={<NotFoundPage />} />
          <Route path="/429" element={<RateLimitPage />} />
          <Route path="/500" element={<ServerErrorPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </ToastProvider>
    </AuthProvider>
  );
}
