import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, useLocation } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import ErrorBoundary from "./components/ErrorBoundary";
import RecargaSilenciosa from "./components/RecargaSilenciosa";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { AuthProvider } from "./contexts/AuthContext";
import Home from "./pages/Home";

const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Revendedores = lazy(() => import("./pages/Revendedores"));
const AdminRevendedores = lazy(() => import("./pages/AdminRevendedores"));
const Fabricantes = lazy(() => import("./pages/Fabricantes"));
const AdminFabricantes = lazy(() => import("./pages/AdminFabricantes"));
const PortalFabricante = lazy(() => import("./pages/PortalFabricante"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Terms = lazy(() => import("./pages/Terms"));
const PaymentResult = lazy(() => import("./pages/PaymentResult"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const RoiCalculator = lazy(() => import("./pages/RoiCalculator"));
const Virales = lazy(() => import("./pages/Virales"));
const Tokens = lazy(() => import("./pages/Tokens"));
const Ruta = lazy(() => import("./pages/Ruta"));
const Academia = lazy(() => import("./pages/Academia"));
const Plantillas = lazy(() => import("./pages/Plantillas"));
const Casillero = lazy(() => import("./pages/Casillero"));
const CasilleroAdmin = lazy(() => import("./pages/CasilleroAdmin"));
const CasilleroRegistro = lazy(() => import("./pages/CasilleroRegistro"));
const Rastreo = lazy(() => import("./pages/Rastreo"));
const Estado = lazy(() => import("./pages/Estado"));
const AnalizarProducto = lazy(() => import("./pages/AnalizarProducto"));
const ChatbotWidget = lazy(() => import("./components/ChatbotWidget"));
import ScrollProgress from "./components/ScrollProgress";
import { useIdleMount } from "./lib/useIdleMount";
import { CASILLERO_ACTIVO } from "./lib/casilleroActivo";

function PageFallback() {
  return <div className="min-h-screen bg-white" />;
}

// Marco Polo is a floating button: nobody needs it in the first second,
// so it mounts once the browser is idle (or on the first interaction)
// and stays out of the first-load critical path.
function DeferredChatbot() {
  const ready = useIdleMount(2500, 500);
  const [ruta] = useLocation();
  // Los portales del casillero (cliente y administrador) tienen su propia
  // barra inferior en el celular y su propio menú: el globo del asistente
  // de mercado solo les estorba.
  if (!ready || /^\/(admin\/)?casillero(\/|$)/.test(ruta)) return null;
  return (
    <Suspense fallback={null}>
      <ChatbotWidget />
    </Suspense>
  );
}

// Native-style page transition: a soft slide + fade instead of an
// instant hard swap, so moving between screens feels like an app
// rather than a website reloading a new page.
const pageTransition = {
  initial: { opacity: 0, x: 12 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -12 },
  transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const },
};

function Router() {
  const [location] = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={location} {...pageTransition}>
        <Switch location={location}>
          <Route path={"/"} component={Home} />
          <Route path={"/login"}>
            <Suspense fallback={<PageFallback />}>
              <Login />
            </Suspense>
          </Route>
          <Route path={"/registro"}>
            <Suspense fallback={<PageFallback />}>
              <Register />
            </Suspense>
          </Route>
          <Route path={"/dashboard"}>
            <Suspense fallback={<PageFallback />}>
              <Dashboard />
            </Suspense>
          </Route>
          <Route path={"/privacidad"}>
            <Suspense fallback={<PageFallback />}>
              <PrivacyPolicy />
            </Suspense>
          </Route>
          <Route path={"/terminos"}>
            <Suspense fallback={<PageFallback />}>
              <Terms />
            </Suspense>
          </Route>
          <Route path={"/academia/certificado/:codigo"}>
            <Suspense fallback={<PageFallback />}>
              <Academia />
            </Suspense>
          </Route>
          <Route path={"/academia"}>
            <Suspense fallback={<PageFallback />}>
              <Academia />
            </Suspense>
          </Route>
          <Route path={"/roi"}>
            <Suspense fallback={<PageFallback />}>
              <RoiCalculator />
            </Suspense>
          </Route>
          <Route path={"/plantillas"}>
            <Suspense fallback={<PageFallback />}>
              <Plantillas />
            </Suspense>
          </Route>
          <Route path={"/fabricantes"}>
            <Suspense fallback={<PageFallback />}>
              <Fabricantes />
            </Suspense>
          </Route>
          <Route path={"/fabricante"}>
            <Suspense fallback={<PageFallback />}>
              <PortalFabricante />
            </Suspense>
          </Route>
          <Route path={"/admin/fabricantes"}>
            <Suspense fallback={<PageFallback />}>
              <AdminFabricantes />
            </Suspense>
          </Route>
          <Route path={"/ruta"}>
            <Suspense fallback={<PageFallback />}>
              <Ruta />
            </Suspense>
          </Route>
          <Route path={"/virales"}>
            <Suspense fallback={<PageFallback />}>
              <Virales />
            </Suspense>
          </Route>
          <Route path={"/tokens"}>
            <Suspense fallback={<PageFallback />}>
              <Tokens />
            </Suspense>
          </Route>
          {/* El diagnóstico vive dentro de la ruta exportadora. Esta
              dirección sigue abriendo la misma página: la usan los correos
              ya enviados, los enlaces viejos y la vuelta del pago. */}
          <Route path={"/diagnostico"}>
            <Suspense fallback={<PageFallback />}>
              <Ruta />
            </Suspense>
          </Route>
          <Route path={"/analizar"}>
            <Suspense fallback={<PageFallback />}>
              <AnalizarProducto />
            </Suspense>
          </Route>
          <Route path={"/restablecer"}>
            <Suspense fallback={<PageFallback />}>
              <ResetPassword />
            </Suspense>
          </Route>
          <Route path={"/pago/exito"}>
            <Suspense fallback={<PageFallback />}>
              <PaymentResult status="success" />
            </Suspense>
          </Route>
          <Route path={"/pago/cancelado"}>
            <Suspense fallback={<PageFallback />}>
              <PaymentResult status="cancelled" />
            </Suspense>
          </Route>
          <Route path={"/estado"}>
            <Suspense fallback={<PageFallback />}>
              <Estado />
            </Suspense>
          </Route>
          <Route path={"/revendedores"}>
            <Suspense fallback={<PageFallback />}>
              <Revendedores />
            </Suspense>
          </Route>
          <Route path={"/admin/revendedores"}>
            <Suspense fallback={<PageFallback />}>
              <AdminRevendedores />
            </Suspense>
          </Route>
          {/* El Casillero, sólo si está prendido (lib/casilleroActivo). */}
          {CASILLERO_ACTIVO && (
            <>
          <Route path={"/casillero/registro"}>
            <Suspense fallback={<PageFallback />}>
              <CasilleroRegistro />
            </Suspense>
          </Route>
          <Route path={"/admin/casillero/:seccion?"}>
            <Suspense fallback={<PageFallback />}>
              <CasilleroAdmin />
            </Suspense>
          </Route>
          <Route path={"/rastreo"}>
            <Suspense fallback={<PageFallback />}>
              <Rastreo />
            </Suspense>
          </Route>
          <Route path={"/casillero/:seccion?"}>
            <Suspense fallback={<PageFallback />}>
              <Casillero />
            </Suspense>
          </Route>
            </>
          )}
          <Route path={"/404"} component={NotFound} />
          {/* Final fallback route */}
          <Route component={NotFound} />
        </Switch>
      </motion.div>
    </AnimatePresence>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <ThemeProvider
          defaultTheme="light"
          // switchable
        >
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <RecargaSilenciosa />
              <ScrollProgress />
              <div className="grain" aria-hidden="true" />
              <Router />
              <DeferredChatbot />
            </TooltipProvider>
          </AuthProvider>
        </ThemeProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}

export default App;
