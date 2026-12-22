import { useState, useEffect } from 'react';
import { scrollToAnchor } from '@/lib/scrollToAnchor';
import { Link, useLocation } from 'wouter';
import { Menu, X, Calculator, Compass, MessageCircle, UserCircle2, Globe2, Ship, Clapperboard, GraduationCap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import LanguageSwitcher from './LanguageSwitcher';

// Transparent over the dark hero, solid white once you scroll — the
// header belongs to whatever it's sitting on. `fondoClaro`: the page
// starts on a white section (the ROI calculator), so it is always solid.
export default function Header({ fondoClaro = false }: { fondoClaro?: boolean } = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleResize = () => { if (window.innerWidth >= 1024) setIsOpen(false); };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const dark = !fondoClaro && !scrolled && !isOpen;

  // Order matters: market intelligence is the headline tool, so it leads.
  const toolPills: Array<{ label: string; href: string; icon: typeof Globe2; nuevo?: string }> = [
    // Lo nuevo va primero y resaltado, con lo que hace dicho debajo (en el menú del teléfono).
    {
      label: language === 'es' ? 'Videos y avatares IA' : 'Videos & AI avatars',
      href: '#videos-ia',
      icon: Clapperboard,
      nuevo: language === 'es' ? 'Los videos que venden en tu categoría, el guion y tu video con IA' : 'The videos that sell in your niche, the script and your AI video',
    },
    { label: t('header.inteligencia'), href: '#inteligencia', icon: Globe2 },
    // La calculadora es lo primero de la portada: se baja a ella.
    { label: t('header.roi'), href: '#roi', icon: Calculator },
    { label: t('header.calculadora'), href: '#calculadora', icon: Ship },
    // La ruta exportadora empieza con el diagnóstico: un solo botón para
    // las dos cosas en vez de dos que parecían lo mismo.
    { label: t('header.ruta'), href: '/ruta', icon: Compass },
    { label: t('header.academia'), href: '/academia', icon: GraduationCap },
  ];

  const menuItems = [
    { label: t('header.inicio'), href: '#inicio' },
    { label: t('header.servicios'), href: '#servicios' },
    { label: t('header.equipo'), href: '#equipo' },
    { label: t('header.faq'), href: '#faq' },
  ];

  // A pill can point at a section of the home page (#anchor) or at a
  // route of its own (/roi); the first scrolls, the second navigates.
  const handleNavClick = (href: string) => {
    setIsOpen(false);
    if (!href.startsWith('#')) {
      navigate(href);
      return;
    }
    scrollToAnchor(href);
  };

  const handleCtaClick = () => {
    setIsOpen(false);
    scrollToAnchor('#contacto');
  };

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 pt-[env(safe-area-inset-top)] ${
        dark
          ? 'bg-transparent border-b border-transparent'
          : 'bg-white/95 backdrop-blur-xl border-b border-gray-100 shadow-sm'
      }`}
    >
      <div className="container flex items-center justify-between h-16 md:h-20 gap-3">
        <button
          onClick={() => handleNavClick('#inicio')}
          className="tap-scale-sm flex items-center group hover-scale flex-shrink-0 bg-transparent border-0 p-0 py-2 cursor-pointer"
        >
          <span className="font-logo text-2xl md:text-3xl tracking-tight leading-none">
            <span className="text-accent">easy</span>
            <span className={`transition-colors duration-300 ${dark ? 'text-white' : 'text-primary'}`}>comex</span>
          </span>
        </button>

        <nav className="hidden xl:flex min-w-0 items-center gap-1 2xl:gap-2 flex-1 justify-center">
          {toolPills.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                onClick={() => handleNavClick(item.href)}
                title={item.nuevo}
                className={`tap-scale-sm pill-nav-item flex items-center gap-2 rounded-full px-3 2xl:px-4 py-2.5 text-[13px] 2xl:text-sm font-bold whitespace-nowrap border-0 cursor-pointer transition-all duration-300 hover:scale-105 ${
                  item.nuevo
                    ? 'bg-accent text-white shadow-glow hover:bg-accent/90'
                    : dark
                      ? 'bg-white/10 text-white hover:bg-white/20 backdrop-blur-md'
                      : 'bg-secondary text-secondary-foreground hover:bg-orange-100'
                }`}
              >
                <Icon size={16} strokeWidth={2.5} className="hidden 2xl:block" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
          <Link
            href={user ? '/dashboard' : '/login'}
            className={`hidden sm:flex items-center gap-1.5 p-2 rounded-full transition-colors ${dark ? 'text-white hover:bg-white/10' : 'text-primary hover:bg-orange-50'}`}
            aria-label={user ? (language === 'es' ? 'Mi cuenta' : 'My account') : (language === 'es' ? 'Ingresar' : 'Log in')}
          >
            <UserCircle2 size={22} strokeWidth={2} />
          </Link>

          <LanguageSwitcher />

          <Button
            className={`tap-scale hidden md:inline-flex rounded-full text-white border-0 app-shadow transition-all duration-300 hover:scale-105 text-sm font-bold px-5 lg:px-6 gap-2 ${
              dark ? 'bg-accent hover:bg-accent/90 shadow-glow' : 'bg-primary hover:bg-primary/90'
            }`}
            onClick={handleCtaClick}
          >
            <MessageCircle size={16} strokeWidth={2.5} />
            {t('header.prueba')}
          </Button>

          <button
            onClick={() => setIsOpen(!isOpen)}
            className={`xl:hidden p-2 rounded-full transition-colors bg-transparent border-0 cursor-pointer ${dark ? 'text-white hover:bg-white/10' : 'text-primary hover:bg-orange-50'}`}
            aria-label={isOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isOpen}
          >
            {isOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      <div
        className={`xl:hidden overflow-hidden transition-all duration-300 ease-in-out ${
          isOpen ? 'max-h-[640px] opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <nav className="container py-4 flex flex-col gap-4 border-t border-gray-100 bg-white/95 backdrop-blur-xl">
          <div className="flex flex-col gap-2">
            {toolPills.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={() => handleNavClick(item.href)}
                  className={`flex items-center gap-3 transition-all py-3 px-4 rounded-2xl font-bold text-left border-0 cursor-pointer w-full ${item.nuevo ? 'bg-accent text-white' : 'text-secondary-foreground bg-secondary hover:bg-orange-100'}`}
                >
                  <Icon size={18} strokeWidth={2.5} className="flex-none" />
                  <span>
                    {item.label}
                    {item.nuevo && <span className="block text-xs font-medium text-white/85">{item.nuevo}</span>}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col gap-1 pt-2 border-t border-gray-100">
            {menuItems.map((item) => (
              <button
                key={item.label}
                onClick={() => handleNavClick(item.href)}
                className="text-foreground hover:text-accent hover:bg-orange-50 transition-all py-3 px-4 rounded-xl font-medium text-left bg-transparent border-0 cursor-pointer w-full"
              >
                {item.label}
              </button>
            ))}
            <Link
              href={user ? '/dashboard' : '/login'}
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 text-foreground hover:text-accent hover:bg-orange-50 transition-all py-3 px-4 rounded-xl font-medium"
            >
              <UserCircle2 size={18} />
              {user ? (language === 'es' ? 'Mi cuenta' : 'My account') : (language === 'es' ? 'Ingresar' : 'Log in')}
            </Link>
          </div>
          <Button
            className="w-full rounded-full bg-primary hover:bg-primary/90 text-white border-0 mt-1 py-5 font-bold gap-2"
            onClick={handleCtaClick}
          >
            <MessageCircle size={18} strokeWidth={2.5} />
            {t('header.prueba')}
          </Button>
        </nav>
      </div>
    </header>
  );
}
