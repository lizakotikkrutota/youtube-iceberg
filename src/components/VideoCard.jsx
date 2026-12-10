import { Link } from 'react-router-dom';
import StarRating from './StarRating.jsx';
import { thumbnailUrl } from '../lib/youtube.js';

const dateFmt = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export default function VideoCard({ entry }) {
  return (
    <Link to={`/entry/${entry.id}`} className="card">
      <img className="card__thumb" src={thumbnailUrl(entry.videoId)} alt="" loading="lazy" />
      <div className="card__body">
        <h3 className="card__title">{entry.title || 'Без названия'}</h3>
        <StarRating value={entry.rating} size="sm" />
        <p className="card__date">{dateFmt.format(new Date(entry.createdAt))}</p>
      </div>
    </Link>
  );
}
