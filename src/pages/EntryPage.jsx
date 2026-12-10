import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Button, Modal, Textarea, TextInput } from '@mantine/core';
import Iceberg from '../components/Iceberg.jsx';
import StarRating from '../components/StarRating.jsx';
import Timecodes, { finalizeTimecodes, parseTime, toRows } from '../components/Timecodes.jsx';
import { fetchVideoInfo, thumbnailUrl, videoUrl } from '../lib/youtube.js';
import { deleteEntry, findByVideoId, getEntry, saveEntry } from '../lib/storage.js';
import { useUser } from '../lib/user.js';

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

// Общий вид окон подтверждения
const modalProps = {
  centered: true,
  radius: 0,
  overlayProps: { color: '#24577F', backgroundOpacity: 0.45 },
  closeButtonProps: { 'aria-label': 'Закрыть' },
  classNames: {
    content: 'modal',
    header: 'modal__header',
    title: 'modal__title',
    body: 'modal__body',
    close: 'modal__close',
  },
};

function BackBar({ onClick }) {
  return (
    <Button unstyled component={Link} to="/" className="btn btn--secondary" onClick={onClick}>
      ← Назад
    </Button>
  );
}

// Тайм-коды в виде для сравнения: пустые строки не считаются, «01:05» и «1:05» — одно время
function timecodesKey(rows) {
  return JSON.stringify(
    rows
      .filter((r) => r.text.trim() || r.note.trim())
      .map((r) => [parseTime(r.text) ?? r.text.trim(), r.note])
  );
}

export default function EntryPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useUser();

  const isNew = id === 'new';
  const newVideoId = isNew ? params.get('v') : null;

  // Начальное состояние: существующая запись или пустая новая
  const [existing] = useState(() => (isNew ? null : getEntry(id, user.id)));
  const videoId = isNew ? newVideoId : existing?.videoId;

  const [title, setTitle] = useState(existing?.title || '');
  const [author, setAuthor] = useState(existing?.author || '');
  const [rating, setRating] = useState(existing?.rating || 0);
  const [thoughts, setThoughts] = useState(existing?.thoughts || '');
  // строки редактора тайм-кодов: { id, text, note }
  const [timecodeRows, setTimecodeRows] = useState(() => toRows(existing?.timecodes));
  const [showTimecodeErrors, setShowTimecodeErrors] = useState(false);
  // loading | ok | failed — статус подтягивания названия (только для новой записи)
  const [infoStatus, setInfoStatus] = useState(isNew ? 'loading' : 'ok');
  const [saveError, setSaveError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const validNew = isNew && newVideoId && ID_RE.test(newVideoId);
  const duplicate = validNew ? findByVideoId(newVideoId, user.id) : null;

  useEffect(() => {
    if (!validNew || duplicate) return;
    let cancelled = false;
    fetchVideoInfo(newVideoId).then((info) => {
      if (cancelled) return;
      if (info && info.title) {
        setTitle(info.title);
        setAuthor(info.author);
        setInfoStatus('ok');
      } else {
        setInfoStatus('failed');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [validNew, duplicate, newVideoId]);

  // Некорректный адрес новой записи — на главную; уже сохранённое видео — в его запись
  if (isNew && !validNew) return <Navigate to="/" replace />;
  if (duplicate) return <Navigate to={`/entry/${duplicate.id}`} replace />;

  if (!isNew && !existing) {
    return (
      <Iceberg bar={<BackBar />}>
        <p className="notice">Запись не найдена. Возможно, она была удалена.</p>
      </Iceberg>
    );
  }

  // Есть ли правки, которые пропадут при уходе (подтянутое само название — не правка)
  const hasChanges =
    rating !== (existing?.rating || 0) ||
    thoughts !== (existing?.thoughts || '') ||
    timecodesKey(timecodeRows) !== timecodesKey(toRows(existing?.timecodes)) ||
    (infoStatus === 'failed' && title.trim() !== '');

  function handleBack(e) {
    if (!hasChanges) return;
    e.preventDefault();
    setLeaveOpen(true);
  }

  function handleSave() {
    if (rating < 1) return;
    const tc = finalizeTimecodes(timecodeRows);
    if (!tc.ok) {
      setShowTimecodeErrors(true);
      setSaveError('Проверьте время в тайм-кодах: 12:30 или 1:02:15.');
      return;
    }
    const saved = saveEntry({
      ...(existing ? { id: existing.id } : {}),
      ownerId: user.id,
      videoId,
      url: videoUrl(videoId),
      title: title.trim() || 'Без названия',
      author: author.trim(),
      rating,
      thoughts,
      timecodes: tc.list,
    });
    if (!saved) {
      setSaveError('Не удалось сохранить: браузер не дал записать данные.');
      return;
    }
    navigate('/');
  }

  function handleDelete() {
    deleteEntry(existing.id, user.id);
    setConfirmOpen(false);
    navigate('/');
  }

  return (
    <Iceberg bar={<BackBar onClick={handleBack} />}>
      <section className="panel">
        <div className="entry">
          <img className="entry__thumb" src={thumbnailUrl(videoId)} alt="Обложка видео" />

          <div className="entry__meta">
            {infoStatus === 'loading' && <p className="muted">Загружаем название…</p>}

            {infoStatus === 'ok' && (
              <>
                <h1 className="entry__title">{title}</h1>
                {author && <p className="muted">{author}</p>}
              </>
            )}

            {infoStatus === 'failed' && (
              <TextInput
                className="field"
                classNames={{ label: 'field__label', input: 'input' }}
                label="Название не подтянулось — введите его сами"
                value={title}
                onChange={(e) => setTitle(e.currentTarget.value)}
                placeholder="Название видео"
              />
            )}

            <div>
              <Button
                unstyled
                component="a"
                href={videoUrl(videoId)}
                target="_blank"
                rel="noreferrer"
                className="btn btn--secondary"
              >
                Открыть на YouTube ↗
              </Button>
            </div>
          </div>
        </div>

        <div className="field">
          <span className="field__label" id="rating-label">
            Оценка
          </span>
          <StarRating value={rating} onChange={setRating} labelledBy="rating-label" />
        </div>

        <Timecodes
          rows={timecodeRows}
          onChange={(next) => {
            setTimecodeRows(next);
            if (saveError) setSaveError('');
          }}
          videoId={videoId}
          showErrors={showTimecodeErrors}
        />

        <Textarea
          className="field"
          classNames={{ label: 'field__label', input: 'input input--area' }}
          label="Мысли"
          value={thoughts}
          onChange={(e) => setThoughts(e.currentTarget.value)}
          rows={8}
          placeholder="Что запомнилось, что зацепило, о чём задумались…"
        />

        {saveError && <p className="error">{saveError}</p>}

        <div className="actions">
          {existing && (
            <Button unstyled type="button" className="btn btn--danger" onClick={() => setConfirmOpen(true)}>
              Удалить
            </Button>
          )}
          <Button
            unstyled
            type="button"
            className="btn btn--primary"
            onClick={handleSave}
            disabled={rating < 1}
          >
            Сохранить
          </Button>
        </div>
        {rating < 1 && <p className="muted hint">Поставьте оценку, чтобы сохранить запись.</p>}
      </section>

      <Modal
        opened={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Удалить запись?"
        {...modalProps}
      >
        <p>Запись удалится вместе с мыслями и тайм-кодами. Отменить будет нельзя.</p>
        <div className="modal__actions">
          <Button unstyled type="button" className="btn btn--secondary" onClick={() => setConfirmOpen(false)} data-autofocus>
            Отмена
          </Button>
          <Button unstyled type="button" className="btn btn--danger" onClick={handleDelete}>
            Удалить
          </Button>
        </div>
      </Modal>

      <Modal
        opened={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Уйти без сохранения?"
        {...modalProps}
      >
        <p>Изменения в этой записи не сохранятся.</p>
        <div className="modal__actions">
          <Button unstyled type="button" className="btn btn--secondary" onClick={() => setLeaveOpen(false)} data-autofocus>
            Остаться
          </Button>
          <Button unstyled type="button" className="btn btn--danger" onClick={() => navigate('/')}>
            Уйти
          </Button>
        </div>
      </Modal>
    </Iceberg>
  );
}
