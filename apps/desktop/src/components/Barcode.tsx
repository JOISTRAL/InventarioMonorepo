import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

export type DownloadOpts = { filename?: string; scale?: number; bg?: string };

export function downloadBarcodeSVG(svg: SVGSVGElement, opts: DownloadOpts = {}) {
  const { filename = 'barcode.png', scale = 3, bg = '#ffffff' } = opts;

  // serializa el SVG
  const xml = new XMLSerializer().serializeToString(svg);
  const svg64 = btoa(unescape(encodeURIComponent(xml)));

  // imagen intermedia
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(img.width * scale));
    canvas.height = Math.max(1, Math.floor(img.height * scale));

    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // fondo blanco para que no quede transparente
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // dispara descarga
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = filename;
    a.click();
  };
  img.src = `data:image/svg+xml;base64,${svg64}`;
}

export default function Barcode({
  code, format='CODE128', height=80, showDownload=false,
}: { code: string; format?: string; height?: number; showDownload?: boolean }) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current) return;
    try {
      JsBarcode(svgRef.current, code, {
        format: format as any,
        height,
        displayValue: true,
        fontSize: 14,
        margin: 8,
      });
    } catch { /* código inválido para el formato */ }
  }, [code, format, height]);

  return (
    <div style={{ display:'grid', gap:8 }}>
      {/* data-barcode para que ItemsTable lo ubique y lo descargue */}
      <svg ref={svgRef} data-barcode="svg" aria-label={`Código de barras ${code}`} />
      {showDownload && (
        <button
          className="btn btn-primary"
          onClick={()=>{
            if (svgRef.current) downloadBarcodeSVG(svgRef.current, { filename:`barcode_${code}.png`, scale:3 });
          }}
        >
          Descargar código
        </button>
      )}
    </div>
  );
}
