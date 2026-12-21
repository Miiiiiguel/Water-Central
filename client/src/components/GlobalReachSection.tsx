import { motion } from 'framer-motion';
import { Plane, Rocket, Ship, Truck } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Banderas } from './BenefitsSection';

export default function GlobalReachSection() {
  const { language } = useLanguage();

  const modes = [
    { icon: Plane, label: language === 'es' ? 'Aéreo' : 'Air' },
    { icon: Ship, label: language === 'es' ? 'Marítimo' : 'Ocean' },
    { icon: Truck, label: language === 'es' ? 'Puerta a puerta' : 'Door-to-door' },
  ];

  return (
    <section className="py-20 md:py-28 bg-primary relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"></div>
      </div>

      <div className="container relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7 }}
          className="order-2 lg:order-1 text-center lg:text-left"
        >
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-5">
            {language === 'es' ? 'Tu marca, sin' : 'Your brand, with no'}
            <span className="block text-accent">{language === 'es' ? 'fronteras' : 'borders'}</span>
          </h2>
          <p className="text-white/70 text-base md:text-lg mb-8 max-w-md mx-auto lg:mx-0">
            {language === 'es'
              ? '220 destinos conectados. Tu producto sale de tu bodega y llega a tu cliente en Estados Unidos, Europa, México o Asia. Sin intermediarios de más.'
              : '220 connected destinations. Your product leaves your warehouse and reaches your customer in the US, Europe, Mexico or Asia. No extra middlemen.'}
          </p>
          <div className="flex flex-wrap gap-3 justify-center lg:justify-start">
            {modes.map((m) => {
              const Icon = m.icon;
              return (
                <span key={m.label} className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 border border-white/10 text-white text-sm font-bold">
                  <Icon size={16} />
                  {m.label}
                </span>
              );
            })}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.8 }}
          className="order-1 lg:order-2"
        >
          <div className="mx-auto w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
            <div className="mb-6 flex items-start gap-4">
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-accent text-white">
                <Rocket size={22} />
              </span>
              <div>
                <h3 className="text-lg font-black text-primary sm:text-xl">{language === 'es' ? 'Crece fuera de tu país' : 'Grow outside your country'}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {language === 'es'
                    ? 'Deja de pelear por el mismo mercado local. El mismo producto vale más afuera: USA, Europa, México, Medio Oriente.'
                    : 'Stop fighting for the same local market. The same product is worth more abroad: US, Europe, Mexico, Middle East.'}
                </p>
              </div>
            </div>
            <Banderas es={language === 'es'} grande />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
