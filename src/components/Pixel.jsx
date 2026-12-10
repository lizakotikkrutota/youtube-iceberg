// Пиксельные спрайты: пик айсберга, морской котик, компьютер, звезда.
// Каждый спрайт — набор прямоугольников [x, y, ширина, высота, цвет] в сетке пикселей.
// Размер на экране задаётся через CSS-класс.

const C = {
  iceTop: '#B4F7FF',
  iceShine: '#FFFFFF',
  iceBar: '#5CECFF',
  iceBody: '#00D2F2',
  iceSide: '#00A8E0',
  iceDeep: '#24577F',
  facetNeon: '#19ECFF',
  facetBright: '#00E5FF',
  facetMid: '#00C8F0',
  facetDark: '#00B8E8',
  facetPale: '#8CF3FF',
  facetLight: '#C9FAFF',
  beige: '#EFE3C8',
  green: '#7CCB4E',
  seal: '#7D5E4B',
  sealLight: '#957360',
  sealBelly: '#A98670',
  sealDark: '#5E4537',
  ink: '#1E3449',
  yellow: '#FFD23F',
  gold: '#E3A21A',
  starOff: '#D7E3EC',
  curl: '#1E9BD7',
  curlDark: '#12558A',
  curlShade: '#157BB8',
  curlLight: '#7AD0F2',
  foam: '#E6F8FF',
};

function Sprite({ w, h, rects, className, viewBox }) {
  return (
    <svg
      className={className}
      viewBox={viewBox || `0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {rects.map(([x, y, rw, rh, fill], i) => (
        <rect key={i} x={x} y={y} width={rw} height={rh} fill={fill} />
      ))}
    </svg>
  );
}

// Ступенчатый пик айсберга, сетка 24×14: вершина слева, снежная шапка
// спускается вправо, под снегом — вертикальные грани-полосы
// (крутой левый склон ярко-бирюзовый, пологий правый — светлый).
const PEAK_TOP = [3, 1, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 9, 10, 11, 12, 13];
const SNOW_DEPTH = (x) => (x < 2 ? 2 : x < 8 ? 3 : x < 16 ? 2 : 1);
const FACET = [
  C.facetDark, C.facetBright, C.facetBright, C.facetMid, C.facetNeon, C.facetNeon,
  C.iceBody, C.iceBar, C.iceBar, C.facetPale, C.iceTop, C.iceTop, C.facetPale,
  C.iceTop, C.iceTop, C.facetLight, C.facetLight, C.facetPale, C.facetLight,
  C.facetLight, C.facetLight, C.facetLight, C.facetLight, C.facetLight,
];
const snowBottom = (x) => Math.min(13, PEAK_TOP[x] + SNOW_DEPTH(x));
const PEAK = [
  ...PEAK_TOP.flatMap((top, x) => [
    [x, top, 1, snowBottom(x) - top, C.iceShine],
    [x, snowBottom(x), 1, 14 - snowBottom(x), FACET[x]],
  ]),
  // «потёки» — короткие тёмные полосы под снегом
  [3, snowBottom(3), 1, 6, C.iceSide],
  [6, snowBottom(6) + 2, 1, 4, C.facetMid],
  [9, snowBottom(9), 1, 3, C.iceBar],
  [13, snowBottom(13) + 1, 1, 3, C.facetPale],
  [1, 4, 1, 2, C.facetNeon],
];

// Морской котик лёжа, сетка 22×9: хвост-ласты слева, голова справа
const SEAL = [
  ...[[16, 19, 0], [15, 20, 1], [15, 21, 2], [5, 20, 3], [3, 19, 4], [2, 18, 5], [1, 17, 6], [5, 16, 7]].map(
    ([a, b, y]) => [a, y, b - a + 1, 1, C.seal]
  ),
  [7, 3, 6, 1, C.sealLight],
  [17, 0, 2, 1, C.sealLight],
  [8, 6, 8, 1, C.sealBelly],
  [7, 7, 9, 1, C.sealBelly],
  [19, 3, 2, 1, C.sealBelly],
  [19, 1, 1, 1, C.ink],
  [21, 2, 1, 1, C.ink],
  [20, 3, 2, 1, C.iceShine],
  [0, 6, 2, 1, C.sealDark],
  [0, 7, 4, 1, C.sealDark],
  [0, 8, 1, 1, C.sealDark],
  [2, 8, 1, 1, C.sealDark],
  [12, 8, 4, 1, C.sealDark],
];

// Большая закрученная волна для боков айсберга, сетка 40×26: пологий склон слева,
// гребень загибается вправо над пустой «трубкой», внизу полоса воды.
// Пена — два кадра (foam--a / foam--b), их по очереди показывает CSS-анимация.
const CURL_WAVE = [
  [19, 0, 5, 1, C.curlDark],
  [18, 1, 1, 1, C.curlDark],
  [19, 1, 5, 1, C.curl],
  [24, 1, 5, 1, C.curlDark],
  [17, 2, 1, 1, C.curlDark],
  [18, 2, 11, 1, C.curl],
  [29, 2, 1, 1, C.curlDark],
  [16, 3, 1, 1, C.curlDark],
  [17, 3, 13, 1, C.curl],
  [30, 3, 2, 1, C.curlDark],
  [15, 4, 1, 1, C.curlDark],
  [16, 4, 16, 1, C.curl],
  [32, 4, 1, 1, C.curlDark],
  [15, 5, 1, 1, C.curlDark],
  [16, 5, 1, 1, C.curl],
  [17, 5, 1, 1, C.curlLight],
  [18, 5, 14, 1, C.curl],
  [32, 5, 1, 1, C.curlDark],
  [14, 6, 1, 1, C.curlDark],
  [15, 6, 1, 1, C.curl],
  [16, 6, 1, 1, C.curlLight],
  [17, 6, 16, 1, C.curl],
  [33, 6, 1, 1, C.curlDark],
  [13, 7, 1, 1, C.curlDark],
  [14, 7, 13, 1, C.curl],
  [27, 7, 3, 1, C.curlShade],
  [30, 7, 4, 1, C.curl],
  [34, 7, 1, 1, C.curlDark],
  [12, 8, 1, 1, C.curlDark],
  [13, 8, 2, 1, C.curl],
  [15, 8, 1, 1, C.curlLight],
  [16, 8, 9, 1, C.curl],
  [25, 8, 1, 1, C.curlShade],
  [26, 8, 4, 1, C.curlDark],
  [30, 8, 2, 1, C.curlShade],
  [32, 8, 2, 1, C.curl],
  [11, 9, 1, 1, C.curlDark],
  [12, 9, 2, 1, C.curl],
  [14, 9, 1, 1, C.curlLight],
  [15, 9, 9, 1, C.curl],
  [24, 9, 1, 1, C.curlShade],
  [25, 9, 1, 1, C.curlDark],
  [30, 9, 1, 1, C.curlDark],
  [31, 9, 2, 1, C.curlShade],
  [33, 9, 1, 1, C.curlDark],
  [10, 10, 1, 1, C.curlDark],
  [11, 10, 2, 1, C.curl],
  [13, 10, 1, 1, C.curlLight],
  [14, 10, 9, 1, C.curl],
  [23, 10, 1, 1, C.curlShade],
  [24, 10, 1, 1, C.curlDark],
  [30, 10, 1, 1, C.curlDark],
  [31, 10, 2, 1, C.curlShade],
  [33, 10, 1, 1, C.curlDark],
  [9, 11, 1, 1, C.curlDark],
  [10, 11, 2, 1, C.curl],
  [12, 11, 1, 1, C.curlLight],
  [13, 11, 9, 1, C.curl],
  [22, 11, 1, 1, C.curlShade],
  [23, 11, 1, 1, C.curlDark],
  [30, 11, 1, 1, C.curlDark],
  [31, 11, 2, 1, C.curlShade],
  [33, 11, 1, 1, C.curlDark],
  [8, 12, 1, 1, C.curlDark],
  [9, 12, 2, 1, C.curl],
  [11, 12, 1, 1, C.curlLight],
  [12, 12, 10, 1, C.curl],
  [22, 12, 1, 1, C.curlShade],
  [23, 12, 1, 1, C.curlDark],
  [31, 12, 2, 1, C.curlDark],
  [7, 13, 1, 1, C.curlDark],
  [8, 13, 2, 1, C.curl],
  [10, 13, 1, 1, C.curlLight],
  [11, 13, 11, 1, C.curl],
  [22, 13, 1, 1, C.curlDark],
  [6, 14, 1, 1, C.curlDark],
  [7, 14, 2, 1, C.curl],
  [9, 14, 1, 1, C.curlLight],
  [10, 14, 12, 1, C.curl],
  [22, 14, 1, 1, C.curlDark],
  [5, 15, 1, 1, C.curlDark],
  [6, 15, 2, 1, C.curl],
  [8, 15, 1, 1, C.curlLight],
  [9, 15, 13, 1, C.curl],
  [22, 15, 1, 1, C.curlShade],
  [23, 15, 1, 1, C.curlDark],
  [4, 16, 1, 1, C.curlDark],
  [5, 16, 2, 1, C.curl],
  [7, 16, 1, 1, C.curlLight],
  [8, 16, 14, 1, C.curl],
  [22, 16, 1, 1, C.curlShade],
  [23, 16, 1, 1, C.curlDark],
  [3, 17, 1, 1, C.curlDark],
  [4, 17, 2, 1, C.curl],
  [6, 17, 1, 1, C.curlLight],
  [7, 17, 16, 1, C.curl],
  [23, 17, 1, 1, C.curlShade],
  [24, 17, 1, 1, C.curlDark],
  [2, 18, 1, 1, C.curlDark],
  [3, 18, 2, 1, C.curl],
  [5, 18, 1, 1, C.curlLight],
  [6, 18, 18, 1, C.curl],
  [24, 18, 1, 1, C.curlShade],
  [25, 18, 1, 1, C.curlDark],
  [1, 19, 1, 1, C.curlDark],
  [2, 19, 23, 1, C.curl],
  [25, 19, 1, 1, C.curlShade],
  [26, 19, 2, 1, C.curlDark],
  [0, 20, 1, 1, C.curlDark],
  [1, 20, 26, 1, C.curl],
  [27, 20, 1, 1, C.curlDark],
  [0, 21, 1, 1, C.curlDark],
  [1, 21, 27, 1, C.curl],
  [28, 21, 12, 1, C.curlDark],
  [0, 22, 1, 1, C.curlDark],
  [1, 22, 9, 1, C.curl],
  [10, 22, 2, 1, C.curlLight],
  [12, 22, 20, 1, C.curl],
  [32, 22, 2, 1, C.curlLight],
  [34, 22, 5, 1, C.curl],
  [39, 22, 1, 1, C.curlDark],
  [0, 23, 1, 1, C.curlDark],
  [1, 23, 21, 1, C.curl],
  [22, 23, 3, 1, C.curlLight],
  [25, 23, 14, 1, C.curl],
  [39, 23, 1, 1, C.curlDark],
  [0, 24, 1, 1, C.curlDark],
  [1, 24, 38, 1, C.curl],
  [39, 24, 1, 1, C.curlDark],
  [0, 25, 40, 1, C.curlDark],
];
const CURL_FOAM_A = [
  [34, 8, 2, 1],
  [35, 9, 2, 1],
  [19, 1, 4, 1],
  [29, 21, 3, 1],
  [35, 21, 3, 1],
];
const CURL_FOAM_B = [
  [35, 7, 1, 1],
  [36, 8, 2, 1],
  [36, 10, 2, 1],
  [21, 1, 4, 1],
  [32, 21, 3, 1],
  [37, 21, 3, 1],
];

// Ретро-компьютер, сетка 12×12
const COMPUTER = [
  [1, 0, 10, 8, C.iceDeep],
  [2, 1, 8, 6, C.beige],
  [3, 2, 6, 4, C.iceBody],
  [4, 3, 2, 1, C.iceShine],
  [8, 6, 1, 1, C.green],
  [5, 8, 2, 1, C.iceDeep],
  [3, 9, 6, 1, C.iceDeep],
  [0, 10, 12, 2, C.iceDeep],
  [1, 10, 10, 1, C.beige],
  [2, 10, 1, 1, C.iceBar],
  [4, 10, 1, 1, C.iceBar],
  [6, 10, 1, 1, C.iceBar],
  [8, 10, 1, 1, C.iceBar],
];

// Звезда, сетка 7×7
const STAR_PIXELS = [
  [3, 0], [3, 1], [2, 2], [3, 2], [4, 2], [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3],
  [1, 4], [2, 4], [3, 4], [4, 4], [5, 4], [2, 5], [3, 5], [4, 5], [1, 6], [2, 6], [4, 6], [5, 6],
];
const STAR_ON = STAR_PIXELS.map(([x, y]) => [x, y, 1, 1, y >= 5 ? C.gold : C.yellow]);
const STAR_OFF = STAR_PIXELS.map(([x, y]) => [x, y, 1, 1, C.starOff]);

export function Peak({ className }) {
  return <Sprite w={24} h={14} rects={PEAK} className={className} />;
}

export function Seal({ className }) {
  return <Sprite w={22} h={9} rects={SEAL} className={className} />;
}

export function CurlWave({ className }) {
  return (
    <svg className={className} viewBox="0 0 40 26" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {CURL_WAVE.map(([x, y, w, h, fill], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
      <g className="foam foam--a" fill={C.foam}>
        {CURL_FOAM_A.map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} />
        ))}
      </g>
      <g className="foam foam--b" fill={C.foam}>
        {CURL_FOAM_B.map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} />
        ))}
      </g>
    </svg>
  );
}

export function Computer({ className }) {
  return <Sprite w={12} h={12} rects={COMPUTER} className={className} />;
}

export function PixelStar({ on, className }) {
  return <Sprite viewBox="-0.5 -0.5 8 8" rects={on ? STAR_ON : STAR_OFF} className={className} />;
}
