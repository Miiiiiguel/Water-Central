import { scrollToAnchor } from '@/lib/scrollToAnchor';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';

export default function ServicesSection() {
  const { t } = useLanguage();


  return (
    <section className="py-16 md:py-24 bg-gradient-to-b from-gray-50 via-white to-gray-50 relative overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-10 right-10 w-72 h-72 bg-orange-100/60 rounded-full blur-3xl animate-float"></div>
        <div className="absolute bottom-20 left-1/4 w-96 h-96 bg-orange-50 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }}></div>
      </div>

      <div className="container relative z-10">
        {/* Section Header */}
        {/* Las tarjetas de servicios que iban aquí no llevaban a ningún
            lado: se quitaron. Queda el mensaje y el botón al especialista. */}
        <div className="text-center mb-10 animate-fade-in-down">
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-black text-primary mb-6 lg:mb-8">
            {t('services.title')}
            <span className="block text-accent">
              {t('services.subtitle')}
            </span>
          </h2>
          <p className="text-base md:text-lg lg:text-xl text-muted-foreground max-w-3xl mx-auto">
            {t('services.description')}
          </p>
        </div>

        {/* Bottom CTA */}
        <div className="text-center">
          <Button
            className="rounded-full bg-accent hover:bg-accent/90 text-white px-8 py-6 text-base font-bold border-0 app-shadow transition-all duration-300 hover:scale-105"
            onClick={() => {
              scrollToAnchor('#contacto');
            }}
          >
            {t('services.explore_all')}
          </Button>
        </div>
      </div>
    </section>
  );
}
