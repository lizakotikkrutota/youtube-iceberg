import { useNavigate } from 'react-router-dom';
import { Button } from '@mantine/core';
import Iceberg from '../components/Iceberg.jsx';
import UrlInput from '../components/UrlInput.jsx';
import VideoCard from '../components/VideoCard.jsx';
import { Computer } from '../components/Pixel.jsx';
import { parseVideoId } from '../lib/youtube.js';
import { loadEntries, findByVideoId } from '../lib/storage.js';
import { useUser } from '../lib/user.js';

export default function HomePage() {
  const navigate = useNavigate();
  const { user, logout } = useUser();
  const entries = loadEntries(user.id).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  function handleAdd(url) {
    const videoId = parseVideoId(url);
    if (!videoId) {
      return 'Не получилось распознать ссылку. Нужна ссылка на видео YouTube, например https://youtu.be/…';
    }
    const existing = findByVideoId(videoId, user.id);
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
      {entries.length === 0 ? (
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
