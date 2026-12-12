import { useEffect, useRef, useState } from 'react';
import { Button, Textarea } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { videoUrl } from '../lib/youtube.js';

// В записи тайм-код хранится как { id, time (секунды от начала), note }.
// В редакторе строка — { id, text (время, как его набрали), note }.

// «12:30» → 750, «1:02:15» → 3735. Возвращает null, если формат не подходит.
export function parseTime(text) {
  const m = (text || '').trim().match(/^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/);
  if (!m) return null;
  if (m[3] !== undefined) {
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }
  return Number(m[1]) * 60 + Number(m[2]);
}

// 750 → «12:30», 3735 → «1:02:15»
export function formatTime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = String(sec % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

function newId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const isBlank = (row) => !row.text.trim() && !row.note.trim();

// Сохранённые тайм-коды → строки редактора
export function toRows(timecodes) {
  return (timecodes || []).map((t) => ({ id: t.id, text: formatTime(t.time), note: t.note || '' }));
}

// Строки редактора → тайм-коды для сохранения.
// Пустые строки отбрасываются; если где-то неверное время — { ok: false }.
export function finalizeTimecodes(rows) {
  const list = [];
  for (const row of rows) {
    if (isBlank(row)) continue;
    const time = parseTime(row.text);
    if (time === null) return { ok: false };
    list.push({ id: row.id, time, note: row.note });
  }
  return { ok: true, list: list.sort((a, b) => a.time - b.time) };
}

// По времени; строки без верного времени — в конце, в прежнем порядке
function sortRows(rows) {
  const key = (r) => {
    const t = parseTime(r.text);
    return t === null ? Infinity : t;
  };
  return [...rows].sort((a, b) => key(a) - key(b));
}

const TIME_HINT = 'Введите время так: 12:30 или 1:02:15';

// Блок «Тайм-коды»: строки «▶ [время] — [заметка] ×» и кнопка «+ Добавить тайм-код».
// ▶ открывает видео на YouTube с этого момента (встроенного плеера нет),
// все тайм-коды одной записи — в одной и той же вкладке.
export default function Timecodes({ rows, onChange, videoId, showErrors }) {
  const [touched, setTouched] = useState(() => new Set());
  const [focusId, setFocusId] = useState(null);
  const refocus = useRef(null);
  // на телефоне заметка — одна строка (вся строка тайм-кода в одну линию)
  const narrow = useMediaQuery('(max-width: 600px)', false, { getInitialValueInEffect: false });

  // Фокус в поле времени новой строки
  useEffect(() => {
    if (!focusId) return;
    document.getElementById(`tc-time-${focusId}`)?.focus();
    setFocusId(null);
  }, [focusId]);

  // После пересортировки строка могла переехать — возвращаем фокус туда, куда шёл пользователь
  useEffect(() => {
    const el = refocus.current;
    refocus.current = null;
    if (el && el.isConnected && document.activeElement !== el) el.focus();
  }, [rows]);

  function addRow() {
    const id = newId();
    onChange([...rows, { id, text: '', note: '' }]);
    setFocusId(id);
  }

  function update(id, patch) {
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function remove(id) {
    onChange(rows.filter((r) => r.id !== id));
  }

  function handleTimeBlur(e, id) {
    setTouched((prev) => new Set(prev).add(id));
    const sorted = sortRows(rows);
    if (sorted.some((r, i) => r !== rows[i])) {
      refocus.current = e.relatedTarget;
      onChange(sorted);
    }
  }

  return (
    <div className="field">
      <span className="field__label">Тайм-коды</span>

      {rows.length > 0 && (
        <ul className="tc-list">
          {rows.map((row) => {
            const time = parseTime(row.text);
            const invalid =
              time === null && !isBlank(row) && (showErrors || (touched.has(row.id) && row.text.trim()));
            const label = time === null ? '' : formatTime(time);
            return (
              <li key={row.id} className="tc-row">
                {time === null ? (
                  <span className="btn btn--secondary tc-play" aria-hidden="true" data-disabled />
                ) : (
                  <a
                    className="btn btn--secondary tc-play"
                    href={`${videoUrl(videoId)}&t=${time}s`}
                    target={`yt-${videoId}`}
                    rel="noopener noreferrer"
                    aria-label={`Открыть видео на YouTube с ${label}`}
                    title={`Открыть с ${label}`}
                  />
                )}
                <input
                  id={`tc-time-${row.id}`}
                  className={`input tc-time${invalid ? ' is-invalid' : ''}`}
                  value={row.text}
                  onChange={(e) => update(row.id, { text: e.currentTarget.value })}
                  onBlur={(e) => handleTimeBlur(e, row.id)}
                  placeholder="12:30"
                  inputMode="numeric"
                  autoComplete="off"
                  aria-label="Время"
                  aria-invalid={invalid || undefined}
                  aria-describedby={invalid ? `tc-err-${row.id}` : undefined}
                />
                <span className="tc-dash" aria-hidden="true">—</span>
                {narrow ? (
                  <input
                    className="input tc-note"
                    value={row.note}
                    onChange={(e) => update(row.id, { note: e.currentTarget.value })}
                    placeholder="Заметка…"
                    autoComplete="off"
                    aria-label={label ? `Заметка к ${label}` : 'Заметка'}
                  />
                ) : (
                  <Textarea
                    className="tc-note"
                    classNames={{ input: 'input input--line' }}
                    value={row.note}
                    onChange={(e) => update(row.id, { note: e.currentTarget.value })}
                    placeholder="Заметка к этому моменту…"
                    aria-label={label ? `Заметка к ${label}` : 'Заметка'}
                    autosize
                    minRows={1}
                  />
                )}
                <button
                  type="button"
                  className="tc-del"
                  onClick={() => remove(row.id)}
                  aria-label={label ? `Удалить тайм-код ${label}` : 'Удалить тайм-код'}
                >
                  ×
                </button>
                {invalid && (
                  <p className="tc-row__error" id={`tc-err-${row.id}`}>
                    {TIME_HINT}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <Button unstyled type="button" className="btn btn--secondary" onClick={addRow}>
          + Добавить тайм-код
        </Button>
      </div>
    </div>
  );
}
