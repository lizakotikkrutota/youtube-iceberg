import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import EntryPage from './pages/EntryPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import Iceberg from './components/Iceberg.jsx';
import { Computer } from './components/Pixel.jsx';
import { signOut, toUser } from './lib/auth.js';
import { supabase, supabaseConfigured } from './lib/supabase.js';
import { UserContext } from './lib/user.js';

const logoBar = (
  <h1 className="logo logo--solo">
    <Computer className="logo__icon" />
    YouTube Айсберг
  </h1>
);

const sameUser = (a, b) => a === b || (a && b && a.id === b.id && a.name === b.name && a.email === b.email);

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  // undefined — ещё проверяем сохранённый вход, null — не вошли
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    if (!supabaseConfigured) return undefined;
    const apply = (session) => {
      const next = session ? toUser(session.user) : null;
      setUser((prev) => (sameUser(prev, next) ? prev : next));
    };
    supabase.auth.getSession().then(({ data }) => apply(data.session));
    // вход, выход, обновление сессии — в том числе из другой вкладки
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabaseConfigured) {
    return (
      <Iceberg bar={logoBar}>
        <p className="notice notice--error">
          Нет настроек подключения к серверу. Заполните .env.local по образцу .env.example и перезапустите
          приложение.
        </p>
      </Iceberg>
    );
  }

  if (user === undefined) {
    return (
      <Iceberg bar={logoBar}>
        <p className="notice">Загружаем…</p>
      </Iceberg>
    );
  }

  // Без входа — только экран «Вход» (адрес сохраняется, после входа откроется он же)
  if (!user) {
    return <LoginPage onLogin={(u) => setUser(u)} />;
  }

  async function logout() {
    await signOut();
    setUser(null);
    navigate('/', { replace: true });
  }

  return (
    <UserContext.Provider value={{ user, logout }}>
      <Routes>
        <Route path="/" element={<HomePage key={user.id} />} />
        {/* key сбрасывает состояние формы при переходе между записями и при смене пользователя */}
        <Route
          path="/entry/:id"
          element={<EntryPage key={user.id + location.pathname + location.search} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </UserContext.Provider>
  );
}
