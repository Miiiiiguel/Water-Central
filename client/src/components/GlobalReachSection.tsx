import { motion } from 'framer-motion';
import { Plane, Ship, Truck } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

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

      <div className="container relative z-10 mx-auto max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7 }}
          className="text-center"
        >
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white mb-5">
            {language === 'es' ? 'Tu marca, sin' : 'Your brand, with no'}
            <span className="block text-accent">{language === 'es' ? 'fronteras' : 'borders'}</span>
          </h2>
          <p className="text-white/70 text-base md:text-lg mb-8 max-w-xl mx-auto">
            {language === 'es'
              ? '220 destinos conectados. Tu producto sale de tu bodega y llega a tu cliente en Estados Unidos, Europa, México o Asia. Sin intermediarios de más.'
              : '220 connected destinations. Your product leaves your warehouse and reaches your customer in the US, Europe, Mexico or Asia. No extra middlemen.'}
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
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
      </div>
    </section>
  );
}

