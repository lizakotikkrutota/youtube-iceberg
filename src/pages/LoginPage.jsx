import { useState } from 'react';
import { Button, TextInput } from '@mantine/core';
import Iceberg from '../components/Iceberg.jsx';
import { Computer } from '../components/Pixel.jsx';
import { signIn } from '../lib/auth.js';

// Экран «ВХОД» (mock): имя + пароль, без сервера.
// Новое имя — создаётся аккаунт в этом браузере, известное — проверяется пароль.
export default function LoginPage({ onLogin }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    const res = await signIn(name, password);
    setLoading(false);
    if (res.error) {
      setError(res.error);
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
      <h2 className="plaque">Вход</h2>
      <form className="panel login" onSubmit={handleSubmit} noValidate>
        <TextInput
          className="field"
          classNames={{ label: 'field__label', input: 'input' }}
          label="Имя"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          autoComplete="username"
          autoFocus
          disabled={loading}
        />
        <TextInput
          className="field"
          classNames={{ label: 'field__label', input: 'input' }}
          label="Пароль"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          autoComplete="current-password"
          disabled={loading}
        />
        {error && (
          <p className="notice notice--error login__error" role="alert">
            {error}
          </p>
        )}
        <div className="login__actions">
          <Button
            unstyled
            type="submit"
            className="btn btn--primary"
            disabled={loading || !name.trim() || !password}
          >
            {loading ? 'Входим…' : 'Войти'}
          </Button>
        </div>
        <p className="muted login__hint">
          Первый вход с новым именем создаёт аккаунт. Это прототип: всё хранится только в этом браузере.
        </p>
      </form>
      </div>
    </Iceberg>
  );
}
