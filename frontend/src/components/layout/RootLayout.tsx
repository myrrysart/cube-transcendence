import { Outlet, useNavigate } from 'react-router-dom';
import Header from './Header';
import { Footer } from './Footer';

export const RootLayout = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col bg-slate-900 text-slate-100">

      <Header
        onNavigateProfile={() => navigate('/profile')}
        onNavigateHome={() => navigate('/')}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 p-6">
        <Outlet />
      </main>

      <Footer />

    </div>
  );
};