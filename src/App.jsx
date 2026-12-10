import { useState } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import EntryPage from './pages/EntryPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import { getCurrentUser, signOut } from './lib/auth.js';
import { claimOrphanEntries } from './lib/storage.js';
import { UserContext } from './lib/user.js';

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState(() => getCurrentUser());

  // Без входа — только экран «Вход» (адрес сохраняется, после входа откроется он же)
  if (!user) {
    return (
      <LoginPage
        onLogin={(u) => {
          claimOrphanEntries(u.id);
          setUser(u);
        }}
      />
    );
  }

  function logout() {
    signOut();
    setUser(null);
    navigate('/', { replace: true });
  }

  return (
    <UserContext.Provider value={{ user, logout }}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        {/* key сбрасывает состояние формы при переходе между записями */}
        <Route
          path="/entry/:id"
          element={<EntryPage key={location.pathname + location.search} />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </UserContext.Provider>
  );
}
