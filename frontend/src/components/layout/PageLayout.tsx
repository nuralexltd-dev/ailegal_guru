import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Header from './Header';
import Footer from './Footer';
import DisclaimerBanner from './DisclaimerBanner';

export default function PageLayout() {
  const { pathname } = useLocation();

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <DisclaimerBanner />
      <Header />
      <main className="flex-1 animate-fade-in" key={pathname}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
