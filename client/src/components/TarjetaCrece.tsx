import { Rocket } from 'lucide-react';
import { Banderas } from './BenefitsSection';

/** «Crece fuera de tu país» con las banderas. Va sólo arriba, en el banner (una vez por pantalla). */
export function TarjetaCrece({ es, compacta = false }: { es: boolean; compacta?: boolean }) {
  return (
    <div className={`mx-auto w-full rounded-3xl bg-white shadow-2xl ${compacta ? 'max-w-[17rem] p-4 text-left' : 'max-w-xl p-6 sm:p-8'}`}>
      <div className={`flex items-start ${compacta ? 'mb-4 gap-3' : 'mb-6 gap-4'}`}>
        <span className={`flex flex-none items-center justify-center rounded-2xl bg-accent text-white ${compacta ? 'h-10 w-10' : 'h-12 w-12'}`}>
          <Rocket size={compacta ? 18 : 22} />
        </span>
        <div>
          <h3 className={`font-black text-primary ${compacta ? 'text-base leading-tight' : 'text-lg sm:text-xl'}`}>{es ? 'Crece fuera de tu país' : 'Grow outside your country'}</h3>
          <p className={`mt-1 text-muted-foreground ${compacta ? 'text-xs leading-snug' : 'text-sm'}`}>
            {es
              ? 'Deja de pelear por el mismo mercado local. El mismo producto vale más afuera: USA, Europa, México, Medio Oriente.'
              : 'Stop fighting for the same local market. The same product is worth more abroad: US, Europe, Mexico, Middle East.'}
          </p>
        </div>
      </div>
      <Banderas es={es} grande={!compacta} />
    </div>
  );
}
