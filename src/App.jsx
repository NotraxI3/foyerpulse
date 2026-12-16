import { useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import ToastStack from './components/ToastStack.jsx';
import { useApp } from './context/AppContext.jsx';
import Home from './pages/Home.jsx';
import Shop from './pages/Shop.jsx';
import Activities from './pages/Activities.jsx';
import Membership from './pages/Membership.jsx';
import News from './pages/News.jsx';
import NewsDetail from './pages/NewsDetail.jsx';
import Account from './pages/Account.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Admin from './pages/Admin.jsx';
import NotFound from './pages/NotFound.jsx';
import Setup from './pages/Setup.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function Layout() {
  return (
    <div className="app-shell">
      <Header />
      <main className="site-main" id="contenu">
        <Outlet />
      </main>
      <Footer />
      <CartDrawer />
      <ToastStack />
    </div>
  );
}

function RequireAuth({ children }) {
  const { currentUser } = useApp();
  const location = useLocation();
  if (!currentUser) {
    return <Navigate to={`/connexion?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }
  return children;
}

function RequireStaff() {
  const { currentUser, isStaff } = useApp();
  const location = useLocation();
  if (!currentUser) {
    return <Navigate to={`/connexion?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }
  if (!isStaff) return <Navigate to="/compte?acces=bureau" replace />;
  return <Outlet />;
}

export default function App() {
  const { db } = useApp();

  // Site neuf : la première ouverture sert uniquement l'installation.
  if (!db.users.length) {
    return (
      <>
        <Setup />
        <ToastStack />
      </>
    );
  }

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="boutique" element={<Shop />} />
          <Route path="activites" element={<Activities />} />
          <Route path="carte-membre" element={<Membership />} />
          <Route path="actualites" element={<News />} />
          <Route path="actualites/:id" element={<NewsDetail />} />
          <Route path="connexion" element={<Login />} />
          <Route path="inscription" element={<Register />} />
          <Route
            path="compte"
            element={
              <RequireAuth>
                <Account />
              </RequireAuth>
            }
          />
          <Route element={<RequireStaff />}>
            <Route path="bureau" element={<Admin />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}
