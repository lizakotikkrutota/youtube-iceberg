import { Computer, CurlWave, Peak, Seal } from './Pixel.jsx';

// Общая рамка страниц: айсберг с пиком, котиком и компьютером.
// bar — содержимое голубой полосы под верхушкой, children — содержимое синего тела.
export default function Iceberg({ bar, children }) {
  return (
    <div className="screen">
      <div className="page">
        <div className="iceberg">
          {/* большие закрученные волны с пеной по бокам: левая выше, правая ниже, обе гребнем вправо; за айсбергом, только на широком экране */}
          <CurlWave className="side-wave side-wave--left" />
          <CurlWave className="side-wave side-wave--right" />
          <div className="iceberg__top" />
          <Peak className="iceberg__peak" />
          <Seal className="iceberg__seal" />
          <Computer className="iceberg__computer" />
          <div className="iceberg__side" />

          <div className="iceberg__front">
            <div className="iceberg__edge" />
            <div className="iceberg__bar">{bar}</div>
            <main className="iceberg__body">{children}</main>
            <div className="iceberg__foot" />
          </div>
          <div className="iceberg__tip" />
          <div className="iceberg__water" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
