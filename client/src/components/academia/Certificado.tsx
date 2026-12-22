import { useState } from 'react';
import { Award, Check, Copy, Download, Linkedin } from 'lucide-react';
import { linkedinUrl, urlCertificado, type Certificado } from '@/lib/academia';
import { openExternal } from '@/lib/native';

/** El certificado, listo para imprimir o guardar como PDF (todo lo demás se oculta al imprimir). */
export function TarjetaCertificado({ c }: { c: Certificado }) {
  const fecha = new Date(c.fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div id={`cert-${c.codigo}`} className="certificado-imprimible relative mx-auto w-full sm:aspect-[1.414] max-w-3xl overflow-hidden rounded-2xl border-[6px] border-double border-primary/80 bg-white p-[4%] text-center shadow-xl print:shadow-none">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-orange-500/10" />
      <div className="pointer-events-none absolute -bottom-20 -left-20 h-56 w-56 rounded-full bg-primary/5" />
      <div className="relative flex h-full flex-col items-center justify-between gap-5 sm:gap-0">
        <div>
          <p className="font-logo text-[clamp(18px,4vw,30px)] tracking-tight">
            <span className="text-accent">easy</span>
            <span className="text-primary">comex</span>
          </p>
          <p className="mt-1 text-[clamp(8px,1.6vw,12px)] font-bold uppercase tracking-[0.3em] text-muted-foreground">Academia Easycomex</p>
        </div>
        <div>
          <p className="text-[clamp(9px,1.8vw,14px)] font-bold uppercase tracking-[0.25em] text-accent">Certificado de aprobación</p>
          <p className="mt-[2%] text-[clamp(9px,1.7vw,13px)] text-muted-foreground">Se otorga a</p>
          <p className="mt-[1%] font-black leading-tight text-primary text-[clamp(20px,5vw,40px)]">{c.nombre}</p>
          <p className="mx-auto mt-[2%] max-w-[46ch] text-[clamp(9px,1.7vw,14px)] text-muted-foreground">por completar y aprobar el programa</p>
          <p className="mt-[1%] font-bold text-primary text-[clamp(11px,2.3vw,19px)]">{c.curso}</p>
        </div>
        <div className="flex w-full items-end justify-between gap-4 text-left text-[clamp(7px,1.4vw,11px)] text-muted-foreground">
          <div>
            <p className="font-bold text-primary">{fecha}</p>
            <p>Fecha de emisión</p>
          </div>
          <Award className="h-[clamp(28px,7vw,56px)] w-[clamp(28px,7vw,56px)] text-accent" strokeWidth={1.5} />
          <div className="text-right">
            <p className="font-mono font-bold text-primary">{c.codigo}</p>
            <p>Verifica en easycomex.com/academia/certificado/{c.codigo}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Imprime (o guarda en PDF) solo este certificado, aunque haya otros en la página. */
function imprimir(codigo: string) {
  const otros = Array.from(document.querySelectorAll('.certificado-imprimible')).filter((el) => el.id !== `cert-${codigo}`);
  otros.forEach((el) => el.classList.add('no-imprimir'));
  window.print();
  otros.forEach((el) => el.classList.remove('no-imprimir'));
}

/** Descargar, compartir en LinkedIn y copiar el enlace de verificación. */
export function AccionesCertificado({ c, es }: { c: Certificado; es: boolean }) {
  const [copiado, setCopiado] = useState(false);
  const btn = 'tap-scale-sm inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold';
  return (
    <div className="flex flex-wrap justify-center gap-2 print:hidden">
      <button type="button" onClick={() => imprimir(c.codigo)} className={`${btn} bg-primary text-white`}>
        <Download size={15} /> {es ? 'Descargar en PDF' : 'Download as PDF'}
      </button>
      <a
        href={linkedinUrl(c)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => {
          e.preventDefault();
          void openExternal(linkedinUrl(c));
        }}
        className={`${btn} bg-[#0A66C2] text-white`}
      >
        <Linkedin size={15} /> {es ? 'Agregar a LinkedIn' : 'Add to LinkedIn'}
      </a>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(urlCertificado(c.codigo)).then(() => {
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2000);
          });
        }}
        className={`${btn} border border-gray-200 bg-white text-primary`}
      >
        {copiado ? <Check size={15} /> : <Copy size={15} />} {copiado ? (es ? 'Copiado' : 'Copied') : es ? 'Copiar enlace' : 'Copy link'}
      </button>
    </div>
  );
}
