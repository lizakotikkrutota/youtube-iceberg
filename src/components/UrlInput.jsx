import { useState } from 'react';
import { Button, TextInput } from '@mantine/core';

// Строка для ссылки. onSubmit(url) возвращает текст ошибки или null.
export default function UrlInput({ onSubmit }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const err = onSubmit(value);
    setError(err || '');
  }

  return (
    <form className="url-input" onSubmit={handleSubmit}>
      <label className="url-input__label" htmlFor="url-input">
        Новое видео
      </label>
      <div className="url-input__row">
        <TextInput
          id="url-input"
          className="url-input__field"
          classNames={{ input: 'input', error: 'notice notice--error' }}
          value={value}
          onChange={(e) => {
            setValue(e.currentTarget.value);
            if (error) setError('');
          }}
          placeholder="https://youtu.be/…"
          error={error || undefined}
          autoFocus
        />
        <Button unstyled type="submit" className="btn btn--primary" disabled={!value.trim()}>
          Добавить
        </Button>
      </div>
    </form>
  );
}
