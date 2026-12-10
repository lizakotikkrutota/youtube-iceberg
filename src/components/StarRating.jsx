import { Rating } from '@mantine/core';
import { PixelStar } from './Pixel.jsx';

// Оценка 1–5 пиксельными звёздами.
// С onChange — интерактивный Rating из Mantine (клавиатура, подсветка при наведении).
// Без onChange — просто картинка (например, внутри карточки-ссылки, где нельзя вкладывать поля ввода).
export default function StarRating({ value, onChange, size = 'md', labelledBy }) {
  if (!onChange) {
    return (
      <div className={`stars stars--${size}`} role="img" aria-label={`Оценка: ${value || 0} из 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <PixelStar key={n} on={n <= value} className="star" />
        ))}
      </div>
    );
  }

  // Mantine по стрелкам только подсвечивает звёзды, а выбор подтверждает пробелом или кликом.
  // Чтобы стрелки сразу меняли оценку (как в обычной группе переключателей), ловим change от его радио-кнопок.
  function handleArrowSelect(e) {
    if (e.target.type !== 'radio') return;
    const next = parseFloat(e.target.value);
    if (next >= 1 && next !== value) onChange(next);
  }

  return (
    <div role="radiogroup" aria-labelledby={labelledBy} onChange={handleArrowSelect}>
      <Rating
        value={value || 0}
        onChange={onChange}
        count={5}
        className={`stars stars--${size}`}
        classNames={{ symbolBody: 'stars__body' }}
        emptySymbol={<PixelStar on={false} className="star" />}
        fullSymbol={<PixelStar on className="star" />}
        getSymbolLabel={(n) => `${n} из 5`}
      />
    </div>
  );
}
