import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ContentProtection } from './components/ContentProtection.tsx';
import { CustomCursor } from './components/CustomCursor.tsx';
import { Footer } from './components/Footer.tsx';
import { IntroReveal } from './components/IntroReveal.tsx';
import { Navbar } from './components/Navbar.tsx';
import { StudioProvider } from './context/StudioContext.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { AdminLoginPage } from './pages/AdminLoginPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { ProjectDetailPage } from './pages/ProjectDetailPage.tsx';
import { ProjectsPage } from './pages/ProjectsPage.tsx';

const ScrollManager: React.FC = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);
  return null;
};

const PublicShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="flex min-h-screen flex-col bg-[#050505] text-[#F5F5F5]">
    <Navbar />
    <div className="flex-1">{children}</div>
    <Footer />
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <StudioProvider>
        <ScrollManager />
        <IntroReveal />
        <CustomCursor />
        <ContentProtection />
        <Routes>
          <Route
            path="/"
            element={
              <PublicShell>
                <HomePage />
              </PublicShell>
            }
          />
          <Route
            path="/projects"
            element={
              <PublicShell>
                <ProjectsPage />
              </PublicShell>
            }
          />
          <Route
            path="/projects/:slug"
            element={
              <PublicShell>
                <ProjectDetailPage />
              </PublicShell>
            }
          />
          <Route
            path="/about"
            element={
              <PublicShell>
                <AboutPage />
              </PublicShell>
            }
          />
          <Route
            path="/contact"
            element={
              <PublicShell>
                <ContactPage />
              </PublicShell>
            }
          />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route
            path="*"
            element={
              <PublicShell>
                <NotFoundPage />
              </PublicShell>
            }
          />
        </Routes>
      </StudioProvider>
    </BrowserRouter>
  );
}
