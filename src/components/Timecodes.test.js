// Пункты 3–5 плана проверок: время тайм-кодов и их подготовка к сохранению.
import { describe, expect, test } from 'vitest';
import { finalizeTimecodes, formatTime, parseTime } from './Timecodes.jsx';

describe('parseTime / formatTime — перевод времени (п. 3)', () => {
  test.each([
    ['0:00', 0],
    ['0:05', 5],
    ['12:30', 750],
    ['24:15', 1455],
    ['59:59', 3599],
    ['1:02:15', 3735],
    ['100:00', 6000],
    [' 12:30 ', 750],
  ])('parseTime(«%s») → %i с', (text, sec) => {
    expect(parseTime(text)).toBe(sec);
  });

  test.each([
    [0, '0:00'],
    [5, '0:05'],
    [750, '12:30'],
    [3599, '59:59'],
    [3600, '1:00:00'],
    [3735, '1:02:15'],
  ])('formatTime(%i) → «%s»', (sec, text) => {
    expect(formatTime(sec)).toBe(text);
  });

  test.each([0, 5, 750, 3599, 3600, 3735, 6000, 36000])(
    'туда и обратно: parseTime(formatTime(%i)) даёт то же число',
    (sec) => {
      expect(parseTime(formatTime(sec))).toBe(sec);
    }
  );
});

describe('parseTime — неверное время отклоняется (п. 4)', () => {
  test.each([
    ['99', 'нет двоеточия'],
    ['12:60', '60 секунд'],
    ['12:5', 'одна цифра секунд'],
    ['1:60:00', '60 минут в формате ч:мм:сс'],
    ['1:2:15', 'одна цифра минут в формате ч:мм:сс'],
    ['ab:cd', 'буквы'],
    ['-1:00', 'минус'],
    ['12:30:00:00', 'лишняя часть'],
    ['', 'пусто'],
  ])('parseTime(«%s») (%s) → null', (text) => {
    expect(parseTime(text)).toBeNull();
  });
});

describe('finalizeTimecodes — подготовка к сохранению (п. 5)', () => {
  test('строки сортируются по времени, время переводится в секунды, заметки сохраняются', () => {
    const rows = [
      { id: 'a', text: '24:15', note: 'вывод' },
      { id: 'b', text: '12:30', note: 'главная мысль' },
    ];
    expect(finalizeTimecodes(rows)).toEqual({
      ok: true,
      list: [
        { id: 'b', time: 750, note: 'главная мысль' },
        { id: 'a', time: 1455, note: 'вывод' },
      ],
    });
  });

  test('совсем пустые строки (без времени и заметки) отбрасываются', () => {
    const rows = [
      { id: 'a', text: '', note: '' },
      { id: 'b', text: '1:00', note: '' },
      { id: 'c', text: '   ', note: '  ' },
    ];
    expect(finalizeTimecodes(rows)).toEqual({ ok: true, list: [{ id: 'b', time: 60, note: '' }] });
  });

  test('нет строк → пустой список, сохранять можно', () => {
    expect(finalizeTimecodes([])).toEqual({ ok: true, list: [] });
  });

  test('одинаковое время допускается, обе строки остаются', () => {
    const rows = [
      { id: 'a', text: '1:00', note: 'первая' },
      { id: 'b', text: '1:00', note: 'вторая' },
    ];
    const res = finalizeTimecodes(rows);
    expect(res.ok).toBe(true);
    expect(res.list.map((t) => t.id)).toEqual(['a', 'b']);
  });

  test('неверное время в одной строке → { ok: false }, сохранение запрещено', () => {
    const rows = [
      { id: 'a', text: '12:30', note: '' },
      { id: 'b', text: '99', note: 'опечатка' },
    ];
    expect(finalizeTimecodes(rows)).toEqual({ ok: false });
  });

  test('заметка без времени → { ok: false }', () => {
    expect(finalizeTimecodes([{ id: 'a', text: '', note: 'забыла время' }])).toEqual({ ok: false });
  });
});
