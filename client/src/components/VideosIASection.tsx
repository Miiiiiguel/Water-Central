import { ArrowRight, Clapperboard } from 'lucide-react';
import { useLocation } from 'wouter';
import { useLanguage } from '@/contexts/LanguageContext';
import DemoVideosIA from '@/components/DemoVideosIA';

// "Videos que venden + avatares IA": para qué sirve, la demo paso a paso
// y el botón para probarlo (/virales). El enlace del menú de arriba trae
// hasta aquí.
export default function VideosIASection() {
  const { language } = useLanguage();
  const es = language === 'es';
  const [, navigate] = useLocation();

  return (
    <section id="videos-ia" className="relative scroll-mt-20 overflow-hidden bg-primary px-4 py-16 text-white md:py-24">
      <div className="aurora aurora-dark" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-orange-300">
            <Clapperboard size={14} /> {es ? 'Nuevo · Videos y avatares IA' : 'New · Videos & AI avatars'}
          </span>
          <h2 className="mt-4 text-3xl font-black md:text-5xl">
            {es ? 'Los videos que venden, ' : 'The videos that sell, '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-orange-200">{es ? 'hechos para tu producto' : 'made for your product'}</span>
          </h2>
          <p className="mt-4 text-base text-white/75 md:text-lg">
            {es
              ? 'Para qué sirve: encuentras los videos de TikTok Shop que más venden en tu categoría, ves por qué funcionaron, recibes el guion para tu producto y lo creas con un avatar IA, o con tu propia cara a partir de tus fotos. Sin grabar ni contratar creadores.'
              : 'What it is for: find the TikTok Shop videos that sell the most in your category, see why they worked, get the script for your product and make it with an AI avatar, or with your own face from your photos. No filming, no hiring creators.'}
          </p>
        </div>

        <div className="mt-10">
          <DemoVideosIA es={es} oscuro />
        </div>

        <div className="mt-8 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/virales')}
            className="btn-shine tap-scale inline-flex cursor-pointer items-center gap-2 rounded-full bg-accent px-7 py-4 text-base font-bold text-white shadow-glow-lg hover:bg-accent/90"
          >
            {es ? 'Probar ahora' : 'Try it now'} <ArrowRight size={18} />
          </button>
          <p className="text-xs text-white/55">
            {es ? 'Cada búsqueda y cada guion usan una consulta; con tu cuenta tienes consultas gratis cada día. Los videos con IA se pagan con tokens.' : 'Each search and each script uses one lookup; your account gets free lookups every day. AI videos are paid with tokens.'}
          </p>
        </div>
      </div>
    </section>
  );
}
