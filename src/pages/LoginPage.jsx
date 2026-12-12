import { useState } from 'react';
import { Button, TextInput } from '@mantine/core';
import Iceberg from '../components/Iceberg.jsx';
import { Computer } from '../components/Pixel.jsx';
import { MIN_PASSWORD, signIn, signUp, validateCredentials } from '../lib/auth.js';

// Экран «ВХОД»: вход по почте и паролю или создание аккаунта (Supabase Auth).
export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState('signin'); // signin | signup
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const isSignup = mode === 'signup';

  function switchMode() {
    setMode(isSignup ? 'signin' : 'signup');
    setError('');
    setInfo('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;
    setError('');
    setInfo('');
    const invalid = validateCredentials({ mode, name, email, password });
    if (invalid) {
      setError(invalid);
      return;
    }
    setLoading(true);
    const res = isSignup ? await signUp(name, email, password) : await signIn(email, password);
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.needsConfirm) {
      setInfo('Аккаунт создан. Подтвердите почту по ссылке из письма, затем войдите.');
      setMode('signin');
      setPassword('');
      return;
    }
    onLogin(res.user);
  }

  const bar = (
    <h1 className="logo logo--solo">
      <Computer className="logo__icon" />
      YouTube Айсберг
    </h1>
  );

  return (
    <Iceberg bar={bar}>
      <div className="login-wrap">
        <h2 className="plaque">{isSignup ? 'Новый аккаунт' : 'Вход'}</h2>
        <form className="panel login" onSubmit={handleSubmit} noValidate>
          {isSignup && (
            <TextInput
              className="field"
              classNames={{ label: 'field__label', input: 'input' }}
              label="Имя"
              value={name}
              onChange={(e) => setName(e.currentTarget.value)}
              autoComplete="nickname"
              disabled={loading}
            />
          )}
          <TextInput
            className="field"
            classNames={{ label: 'field__label', input: 'input' }}
            label="Почта"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            autoComplete="email"
            autoFocus
            disabled={loading}
          />
          <TextInput
            className="field"
            classNames={{ label: 'field__label', input: 'input' }}
            label={isSignup ? `Пароль (от ${MIN_PASSWORD} символов)` : 'Пароль'}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.currentTarget.value)}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            disabled={loading}
          />
          {error && (
            <p className="notice notice--error login__error" role="alert">
              {error}
            </p>
          )}
          {info && (
            <p className="notice login__error" role="status">
              {info}
            </p>
          )}
          <div className="login__actions">
            <Button
              unstyled
              type="submit"
              className="btn btn--primary"
              disabled={loading || !email.trim() || !password || (isSignup && !name.trim())}
            >
              {isSignup ? (loading ? 'Создаём…' : 'Создать аккаунт') : loading ? 'Входим…' : 'Войти'}
            </Button>
          </div>
          <p className="muted login__hint">
            {isSignup ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}{' '}
            <button type="button" className="link-btn" onClick={switchMode} disabled={loading}>
              {isSignup ? 'Войти' : 'Создать'}
            </button>
          </p>
        </form>
      </div>
    </Iceberg>
  );
}
