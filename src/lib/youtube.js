const ID_RE = /^[A-Za-z0-9_-]{11}$/;

// Извлекает videoId из ссылки YouTube. Возвращает null, если ссылка не распознана.
export function parseVideoId(input) {
  const text = (input || '').trim();
  if (!text) return null;

  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
  let id = null;

  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') {
      id = url.searchParams.get('v');
    } else {
      const m = url.pathname.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);
      if (m) id = m[2];
    }
  }

  return id && ID_RE.test(id) ? id : null;
}

export function videoUrl(videoId) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function thumbnailUrl(videoId) {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

// Название и автор через публичный oEmbed YouTube (без API-ключа).
// Возвращает { title, author } или null при ошибке.
export async function fetchVideoInfo(videoId) {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(videoUrl(videoId))}&format=json`
    );
    if (!res.ok) return null;
    const data = await res.json();
    return { title: data.title || '', author: data.author_name || '' };
  } catch {
    return null;
  }
}
