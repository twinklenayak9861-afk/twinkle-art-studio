import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudioProvider, useStudio } from './context/StudioContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { ProductDetailView } from './components/ProductDetailView';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { CustomOrderPage } from './pages/CustomOrderPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { AboutPage, ContactPage, FaqPage, PolicyPage } from './pages/StaticStudioPages';
import { CustomerAccountPage } from './pages/CustomerAccountPage';
import { OwnerLoginPage } from './pages/OwnerLoginPage';
import { OwnerDashboardPage } from './pages/OwnerDashboardPage';

const AppRouter: React.FC = () => {
  const { currentPath } = useStudio();
  const normalized = currentPath.replace(/\/+$/, '') || '/';

  if (normalized === '/owner') {
    return <OwnerDashboardPage />;
  }

  let page: React.ReactNode;

  if (normalized === '/') {
    page = <HomePage />;
  } else if (normalized === '/about') {
    page = <AboutPage />;
  } else if (normalized === '/products') {
    page = <CatalogPage />;
  } else if (normalized.startsWith('/category/')) {
    const slug = normalized.slice('/category/'.length);
    page = <CatalogPage categorySlug={slug} />;
  } else if (normalized.startsWith('/product/')) {
    const slug = normalized.slice('/product/'.length);
    page = <ProductDetailView slug={slug} />;
  } else if (normalized === '/design-your-own') {
    page = <CustomOrderPage />;
  } else if (normalized === '/reviews') {
    page = <ReviewsPage />;
  } else if (normalized === '/contact') {
    page = <ContactPage />;
  } else if (normalized === '/faq') {
    page = <FaqPage />;
  } else if (normalized === '/privacy-policy') {
    page = <PolicyPage type="privacy" />;
  } else if (normalized === '/terms-and-conditions') {
    page = <PolicyPage type="terms" />;
  } else if (normalized === '/shipping-returns') {
    page = <PolicyPage type="shipping" />;
  } else if (normalized === '/account') {
    page = <CustomerAccountPage defaultTab="profile" />;
  } else if (normalized === '/my-orders') {
    page = <CustomerAccountPage defaultTab="orders" />;
  } else if (normalized === '/owner-login') {
    page = <OwnerLoginPage />;
  } else {
    page = <HomePage />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F2E8] text-[#1F342A]">
      <Navbar />
      <main className="flex-1">{page}</main>
      <Footer />
      <CartDrawer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StudioProvider>
        <AppRouter />
      </StudioProvider>
    </ErrorBoundary>
  );
}
