import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@mantine/core';
import Iceberg from '../components/Iceberg.jsx';
import UrlInput from '../components/UrlInput.jsx';
import VideoCard from '../components/VideoCard.jsx';
import { Computer } from '../components/Pixel.jsx';
import { parseVideoId } from '../lib/youtube.js';
import { loadEntries } from '../lib/storage.js';
import { useUser } from '../lib/user.js';

export default function HomePage() {
  const navigate = useNavigate();
  const { user, logout } = useUser();
  // entries: null — загружаем; error — текст, если не загрузилось
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setEntries(null);
    const res = await loadEntries(user.id);
    if (res.error) setError(res.error);
    else setEntries(res.data); // сервер отдаёт новые первыми
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  function handleAdd(url) {
    const videoId = parseVideoId(url);
    if (!videoId) {
      return 'Не получилось распознать ссылку. Нужна ссылка на видео YouTube, например https://youtu.be/…';
    }
    // уже загруженная библиотека; если она не загрузилась, дубль проверит страница записи
    const existing = entries?.find((e) => e.videoId === videoId);
    navigate(existing ? `/entry/${existing.id}` : `/entry/new?v=${videoId}`);
    return null;
  }

  const bar = (
    <>
      <div className="bar-top">
        <h1 className="logo">
          <Computer className="logo__icon" />
          YouTube Айсберг
        </h1>
        <div className="user-box">
          <span className="user-box__name">{user.name}</span>
          <Button unstyled type="button" className="btn btn--secondary btn--small" onClick={logout}>
            Выйти
          </Button>
        </div>
      </div>
      <UrlInput onSubmit={handleAdd} />
    </>
  );

  return (
    <Iceberg bar={bar}>
      <h2 className="plaque">Библиотека</h2>
      {error ? (
        <div className="notice notice--error" role="alert">
          <p>{error}</p>
          <Button unstyled type="button" className="btn btn--secondary btn--small" onClick={load}>
            Повторить
          </Button>
        </div>
      ) : entries === null ? (
        <p className="notice">Загружаем библиотеку…</p>
      ) : entries.length === 0 ? (
        <p className="notice">Пока пусто — добавьте первое видео.</p>
      ) : (
        <div className="grid">
          {entries.map((e) => (
            <VideoCard key={e.id} entry={e} />
          ))}
        </div>
      )}
    </Iceberg>
  );
}
