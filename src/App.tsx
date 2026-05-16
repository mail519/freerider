import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import AppShell from "@/components/AppShell";
import Auth from "./pages/Auth";
import Onboarding from "./pages/Onboarding";
import Home from "./pages/Home";
import Ture from "./pages/Ture";
import Kunder from "./pages/Kunder";
import Placeholder from "./pages/Placeholder";
import Indstillinger from "./pages/Indstillinger";
import Eksport from "./pages/Eksport";
import Landing from "./pages/Landing";
import NotFound from "./pages/NotFound.tsx";
import AdminGuard from "@/components/AdminGuard";
import AdminLayout from "@/components/AdminLayout";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminCustomers from "./pages/admin/AdminCustomers";
import AdminCustomerDetail from "./pages/admin/AdminCustomerDetail";
import AdminTrips from "./pages/admin/AdminTrips";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminAuditLog from "./pages/admin/AdminAuditLog";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminRoadmap from "./pages/admin/AdminRoadmap";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Sonner position="top-center" />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/login" element={<Auth />} />
            <Route path="/signup" element={<Auth initialMode="signup" />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/app" element={<AppShell />}>
              <Route index element={<Home />} />
              <Route path="ture" element={<Ture />} />
              <Route path="kunder" element={<Kunder />} />
              <Route path="eksport" element={<Eksport />} />
              <Route path="indstillinger" element={<Indstillinger />} />
            </Route>
            <Route path="/admin" element={<AdminGuard><AdminLayout /></AdminGuard>}>
              <Route index element={<AdminDashboard />} />
              <Route path="customers" element={<AdminCustomers />} />
              <Route path="customers/:id" element={<AdminCustomerDetail />} />
              <Route path="trips" element={<AdminTrips />} />
              <Route path="payments" element={<AdminPayments />} />
              <Route path="audit" element={<AdminAuditLog />} />
              <Route path="roadmap" element={<AdminRoadmap />} />
              <Route path="settings" element={<AdminSettings />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
