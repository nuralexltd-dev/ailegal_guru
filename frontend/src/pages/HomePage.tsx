import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import {
  Scale, MessageSquare, Users, FileText, ArrowRight, Shield, BookOpen,
  Sparkles, ChevronRight, Search, Bot, Mic, Globe, Zap, Clock,
  CheckCircle2, Languages, Gavel, Building2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

function useScrollReveal() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { el.classList.add('revealed'); observer.unobserve(el); } },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}

/* ── Animated counter hook ── */
function useCountUp(target: number, duration = 2000) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !started.current) {
        started.current = true;
        const start = performance.now();
        const step = (now: number) => {
          const progress = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
          setCount(Math.floor(eased * target));
          if (progress < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        observer.unobserve(el);
      }
    }, { threshold: 0.5 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [target, duration]);

  return { count, ref };
}

/* ── How It Works Section ── */
function HowItWorksSection({ t }: { t: any }) {
  const ref = useScrollReveal();
  const steps = [
    { icon: Search, color: 'from-blue-500 to-blue-600', bg: 'bg-blue-50', num: '01', title: t('howItWorks.step1Title', 'Search or Ask'), desc: t('howItWorks.step1Desc', 'Type your legal question or search for any law section across 8 Indian law codes') },
    { icon: Bot, color: 'from-emerald-500 to-emerald-600', bg: 'bg-emerald-50', num: '02', title: t('howItWorks.step2Title', 'AI Analyzes'), desc: t('howItWorks.step2Desc', 'Our AI retrieves relevant sections, cross-references laws, and generates a clear explanation') },
    { icon: Languages, color: 'from-violet-500 to-violet-600', bg: 'bg-violet-50', num: '03', title: t('howItWorks.step3Title', 'Get Answer in Your Language'), desc: t('howItWorks.step3Desc', 'Receive simplified legal information in any of 11 Indian languages with section references') },
  ];

  return (
    <section className="relative bg-gray-50 overflow-hidden">
      <div className="absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #d1d5db 1px, transparent 0)', backgroundSize: '40px 40px' }} />
      <div ref={ref} className="scroll-reveal relative max-w-7xl mx-auto px-4 py-16 sm:py-20 sm:px-6 lg:px-8">
        <div className="text-center mb-14">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-amber-700 bg-amber-100 rounded-full mb-4">
            <Zap className="w-3 h-3" /> {t('howItWorks.badge', 'Simple & Fast')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 mb-3">{t('howItWorks.heading', 'How It Works')}</h2>
          <p className="text-gray-500 max-w-lg mx-auto">{t('howItWorks.subheading', 'Get legal answers in 3 simple steps')}</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8 relative">
          {/* Connector line */}
          <div className="hidden md:block absolute top-16 left-[20%] right-[20%] h-0.5 bg-gradient-to-r from-blue-200 via-emerald-200 to-violet-200" />
          {steps.map((step, i) => (
            <div key={step.num} className="relative text-center feature-card" style={{ transitionDelay: `${i * 150}ms` }}>
              <div className="relative inline-flex mb-5">
                <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center shadow-lg step-icon`}>
                  <step.icon className="w-7 h-7 text-white" />
                </div>
                <span className="absolute -top-2 -right-2 w-7 h-7 bg-white border-2 border-gray-200 rounded-full flex items-center justify-center text-xs font-bold text-gray-600 shadow-sm">
                  {step.num}
                </span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">{step.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed max-w-xs mx-auto">{step.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Law Codes Grid ── */
function LawCodesSection({ t }: { t: any }) {
  const ref = useScrollReveal();
  const codes = [
    { code: 'BNS', name: t('lawCodes.bns', 'Bharatiya Nyaya Sanhita'), sections: 296, color: 'from-red-500 to-rose-600', year: '2023' },
    { code: 'IPC', name: t('lawCodes.ipc', 'Indian Penal Code'), sections: 571, color: 'from-blue-500 to-indigo-600', year: '1860' },
    { code: 'Constitution', name: t('lawCodes.constitution', 'Constitution of India'), sections: 35, color: 'from-amber-500 to-orange-600', year: '1950' },
    { code: 'CrPC', name: t('lawCodes.crpc', 'Criminal Procedure Code'), sections: 64, color: 'from-emerald-500 to-teal-600', year: '1973' },
    { code: 'BNSS', name: t('lawCodes.bnss', 'Bharatiya Nagarik Suraksha'), sections: 71, color: 'from-purple-500 to-violet-600', year: '2023' },
    { code: 'MVA', name: t('lawCodes.mva', 'Motor Vehicles Act'), sections: 105, color: 'from-cyan-500 to-blue-600', year: '1988' },
    { code: 'TPA', name: t('lawCodes.tpa', 'Transfer of Property Act'), sections: 57, color: 'from-pink-500 to-rose-600', year: '1882' },
    { code: 'RERA', name: t('lawCodes.rera', 'Real Estate Regulation Act'), sections: 40, color: 'from-lime-500 to-green-600', year: '2016' },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 py-16 sm:py-20 sm:px-6 lg:px-8">
      <div ref={ref} className="scroll-reveal">
        <div className="text-center mb-12">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-blue-700 bg-blue-100 rounded-full mb-4">
            <BookOpen className="w-3 h-3" /> {t('lawCodes.badge', 'Comprehensive Coverage')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 mb-3">{t('lawCodes.heading', '8 Major Indian Law Codes')}</h2>
          <p className="text-gray-500 max-w-lg mx-auto">{t('lawCodes.subheading', '1,239 sections simplified and available in 11 languages')}</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {codes.map((c, i) => (
            <Link
              key={c.code}
              to={`/legal?law_code=${c.code}`}
              className="group relative overflow-hidden rounded-2xl p-4 sm:p-5 border border-gray-100 bg-white hover:shadow-xl transition-all duration-500 hover:-translate-y-1 feature-card"
              style={{ transitionDelay: `${i * 60}ms` }}
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${c.color} opacity-0 group-hover:opacity-5 transition-opacity duration-500`} />
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c.color} flex items-center justify-center mb-3 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300 shadow-sm`}>
                <Gavel className="w-5 h-5 text-white" />
              </div>
              <h3 className="font-bold text-gray-900 text-sm sm:text-base mb-0.5 group-hover:text-brand-700 transition-colors">{c.code}</h3>
              <p className="text-[11px] text-gray-400 mb-2 leading-snug line-clamp-1">{c.name}</p>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold text-brand-600 bg-brand-50 px-1.5 py-0.5 rounded">{c.sections} sections</span>
                <span className="text-[10px] text-gray-400">{c.year}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Stats Counter Section ── */
function StatsCounterSection({ t }: { t: any }) {
  const ref = useScrollReveal();
  const s1 = useCountUp(1239);
  const s2 = useCountUp(8);
  const s3 = useCountUp(11);
  const s4 = useCountUp(13629);

  return (
    <section className="relative bg-gradient-to-br from-brand-800 via-brand-900 to-gray-900 overflow-hidden">
      <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.3) 1px, transparent 0)', backgroundSize: '30px 30px' }} />
      <div ref={ref} className="scroll-reveal relative max-w-5xl mx-auto px-4 py-14 sm:py-18 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 text-center">
          {[
            { ref: s1.ref, count: s1.count, suffix: '+', label: t('counterStats.sections', 'Legal Sections'), icon: BookOpen },
            { ref: s2.ref, count: s2.count, suffix: '', label: t('counterStats.lawCodes', 'Law Codes'), icon: Scale },
            { ref: s3.ref, count: s3.count, suffix: '', label: t('counterStats.languages', 'Languages'), icon: Globe },
            { ref: s4.ref, count: s4.count, suffix: '+', label: t('counterStats.translations', 'Translations'), icon: Languages },
          ].map((item, i) => (
            <div key={i} ref={item.ref} className="group">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center mx-auto mb-3 group-hover:bg-white/15 group-hover:scale-110 transition-all">
                <item.icon className="w-5 h-5 text-brand-300" />
              </div>
              <div className="text-3xl sm:text-4xl font-bold text-white mb-1 tabular-nums">
                {item.count.toLocaleString()}{item.suffix}
              </div>
              <div className="text-xs sm:text-sm text-brand-200">{item.label}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Multilingual CTA ── */
function MultilingualCTA({ t }: { t: any }) {
  const ref = useScrollReveal();
  const languages = ['Hindi', 'Bengali', 'Telugu', 'Marathi', 'Tamil', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Odia', 'Urdu'];

  return (
    <section className="max-w-7xl mx-auto px-4 py-16 sm:py-20 sm:px-6 lg:px-8">
      <div ref={ref} className="scroll-reveal relative bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 rounded-3xl p-8 sm:p-12 overflow-hidden border border-amber-200/40">
        <div className="absolute top-0 right-0 w-64 h-64 bg-amber-200/20 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-orange-200/20 rounded-full blur-3xl" />
        <div className="relative flex flex-col lg:flex-row items-center gap-8">
          <div className="flex-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-amber-700 bg-amber-100 rounded-full mb-4">
              <Globe className="w-3 h-3" /> {t('multilingual.badge', '11 Indian Languages')}
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 mb-3">{t('multilingual.heading', 'Understand law in your language')}</h2>
            <p className="text-gray-600 text-sm leading-relaxed mb-5 max-w-lg">
              {t('multilingual.desc', 'Every legal section is pre-translated into 11 Indian languages. No waiting — instant results in Hindi, Bengali, Telugu, Tamil, and more.')}
            </p>
            <Link
              to="/chat"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white px-6 py-3 rounded-xl font-semibold hover:from-amber-600 hover:to-orange-700 transition-all shadow-md hover:shadow-lg hover:-translate-y-0.5"
            >
              <Mic className="w-4 h-4" /> {t('multilingual.cta', 'Try in your language')} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="flex flex-wrap justify-center gap-2 max-w-sm">
            {languages.map((lang, i) => (
              <span
                key={lang}
                className="lang-chip px-3 py-1.5 text-xs font-medium bg-white/80 border border-amber-200/60 rounded-full text-gray-700 hover:bg-amber-100 hover:text-amber-800 hover:scale-105 transition-all cursor-default shadow-sm"
                style={{ transitionDelay: `${i * 40}ms` }}
              >
                {lang}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function FeaturesSection({ features, t }: { features: any[]; t: any }) {
  const ref = useScrollReveal();
  return (
    <div ref={ref} className="scroll-reveal">
      <div className="text-center mb-12">
        <h2 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 mb-3">{t('features.heading')}</h2>
        <p className="text-gray-500 max-w-xl mx-auto">{t('features.subheading')}</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {features.map((f: any, i: number) => (
          <Link
            key={f.titleKey}
            to={f.link}
            className="group bg-white rounded-2xl p-6 border border-gray-100 hover:border-brand-200 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 feature-card"
            style={{ transitionDelay: `${i * 100}ms` }}
          >
            <div className={`w-12 h-12 rounded-xl ${f.bg} flex items-center justify-center mb-4 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300`}>
              <f.icon className={`w-6 h-6 ${f.iconColor}`} />
            </div>
            <h3 className="font-semibold text-gray-900 mb-2 group-hover:text-brand-700 transition-colors">{t(f.titleKey)}</h3>
            <p className="text-sm text-gray-500 leading-relaxed mb-3">{t(f.descKey)}</p>
            <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 group-hover:gap-2 transition-all">
              {t('common:explore')} <ChevronRight className="w-4 h-4 rtl:-scale-x-100" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function QuickLinksSection({ quickLinks, t }: { quickLinks: any[]; t: any }) {
  const ref = useScrollReveal();
  return (
    <section className="bg-white border-y border-gray-100">
      <div ref={ref} className="scroll-reveal max-w-7xl mx-auto px-4 py-12 sm:py-16 sm:px-6 lg:px-8">
        <h2 className="text-xl font-serif font-bold text-gray-900 mb-6">{t('quickLinks.heading')}</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {quickLinks.map((q: any, i: number) => (
            <Link
              key={q.labelKey}
              to={q.to}
              className="flex items-center gap-3 px-5 py-4 bg-gray-50 rounded-xl hover:bg-brand-50 hover:border-brand-200 border border-gray-100 transition-all group quick-link-card"
              style={{ transitionDelay: `${i * 80}ms` }}
            >
              <div className="w-8 h-8 rounded-lg bg-brand-100 flex items-center justify-center shrink-0 group-hover:bg-brand-200 group-hover:scale-110 transition-all">
                <ArrowRight className="w-4 h-4 text-brand-600 rtl:-scale-x-100 group-hover:translate-x-0.5 transition-transform" />
              </div>
              <span className="text-sm font-medium text-gray-700 group-hover:text-brand-700 transition-colors">{t(q.labelKey)}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function ComplianceSection({ t }: { t: any }) {
  const ref = useScrollReveal();
  return (
    <section className="max-w-7xl mx-auto px-4 py-12 sm:py-16 sm:px-6 lg:px-8">
      <div ref={ref} className="scroll-reveal bg-gradient-to-br from-gray-900 to-gray-800 rounded-3xl p-8 sm:p-12 text-center relative overflow-hidden">
        <div className="absolute inset-0 opacity-5" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'40\' height=\'40\' viewBox=\'0 0 40 40\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cpath d=\'M20 20.5V18H0v-2h20v-2H0v-2h20v-2H0V8h20V6H0V4h20V2H0V0h22v20.5h-2zM0 20h2v20H0V20zm4 0h2v20H4V20zm4 0h2v20H8V20zm4 0h2v20h-2V20zm4 0h2v20h-2V20zm4 4h20v2H24v-2zm0 4h20v2H24v-2zm0 4h20v2H24v-2zm0 4h20v2H24v-2z\' fill=\'%23ffffff\' fill-opacity=\'1\' fill-rule=\'evenodd\'/%3E%3C/svg%3E")' }} />
        <div className="relative">
          <div className="w-14 h-14 rounded-2xl bg-brand-500/20 flex items-center justify-center mx-auto mb-5 animate-float">
            <Shield className="w-7 h-7 text-brand-400" />
          </div>
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-white mb-3">{t('compliance.heading')}</h2>
          <p className="text-gray-400 max-w-2xl mx-auto text-sm leading-relaxed">
            {t('compliance.description')}
          </p>
        </div>
      </div>
    </section>
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export default function HomePage() {
  const { t } = useTranslation(['home', 'common']);

  const features = [
    { icon: Scale, titleKey: 'features.legalKnowledgeBase.title', descKey: 'features.legalKnowledgeBase.desc', link: '/legal', gradient: 'from-blue-500 to-blue-600', bg: 'bg-blue-50', iconColor: 'text-blue-600' },
    { icon: MessageSquare, titleKey: 'features.aiChatbot.title', descKey: 'features.aiChatbot.desc', link: '/chat', gradient: 'from-emerald-500 to-emerald-600', bg: 'bg-emerald-50', iconColor: 'text-emerald-600' },
    { icon: Users, titleKey: 'features.lawyerDirectory.title', descKey: 'features.lawyerDirectory.desc', link: '/lawyers', gradient: 'from-violet-500 to-violet-600', bg: 'bg-violet-50', iconColor: 'text-violet-600' },
    { icon: FileText, titleKey: 'features.documentTemplates.title', descKey: 'features.documentTemplates.desc', link: '/documents', gradient: 'from-orange-500 to-orange-600', bg: 'bg-orange-50', iconColor: 'text-orange-600' },
  ];

  const stats = [
    { value: '1,239', labelKey: 'stats.legalSections' },
    { value: '8', labelKey: 'stats.lawCodes' },
    { value: '11', labelKey: 'stats.languages', },
    { value: '13K+', labelKey: 'stats.translations' },
  ];

  const quickLinks = [
    { labelKey: 'quickLinks.q1', to: '/legal?search=murder' },
    { labelKey: 'quickLinks.q2', to: '/legal?law_code=CONSTITUTION&search=equality' },
    { labelKey: 'quickLinks.q3', to: '/chat' },
    { labelKey: 'quickLinks.q4', to: '/lawyers?city=Delhi&specialization=criminal-law' },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-800 via-brand-900 to-gray-900" />
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.4\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")' }} />
        {/* Floating decorative elements */}
        <div className="absolute top-20 left-10 w-64 h-64 bg-brand-500/10 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-10 right-10 w-80 h-80 bg-brand-400/8 rounded-full blur-3xl animate-float" style={{ animationDelay: '1.5s' }} />
        <div className="relative max-w-7xl mx-auto px-4 py-16 sm:py-24 lg:py-28 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <div className="animate-hero-badge inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 px-4 py-1.5 rounded-full text-sm text-brand-200 mb-6">
              <Sparkles className="w-4 h-4 animate-spin" style={{ animationDuration: '3s' }} />
              {t('hero.badge')}
            </div>
            <h1 className="animate-hero-title text-4xl sm:text-5xl lg:text-6xl font-serif font-bold text-white mb-5 leading-tight">
              {t('hero.titlePlain').split(t('hero.titleHighlight'))[0]}
              <span className="hero-title-highlight">{t('hero.titleHighlight')}</span>
              {t('hero.titlePlain').split(t('hero.titleHighlight'))[1] || ''}
            </h1>
            <p className="animate-hero-subtitle text-lg sm:text-xl text-brand-100/80 max-w-2xl mx-auto mb-8 leading-relaxed">
              {t('hero.subtitle')}
            </p>
            <div className="animate-hero-buttons flex flex-col sm:flex-row justify-center gap-3 sm:gap-4">
              <Link
                to="/legal"
                className="group inline-flex items-center justify-center gap-2 bg-white text-brand-800 px-7 py-3.5 rounded-xl font-semibold hover:bg-brand-50 transition-all shadow-lg hover:shadow-xl hover:-translate-y-1 hero-glow"
              >
                <BookOpen className="w-5 h-5" /> {t('hero.exploreLaws')} <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/chat"
                className="group inline-flex items-center justify-center gap-2 border-2 border-white/30 text-white px-7 py-3.5 rounded-xl font-semibold hover:bg-white/10 hover:border-white/50 transition-all backdrop-blur-sm hover:-translate-y-1"
              >
                <MessageSquare className="w-5 h-5 group-hover:scale-110 transition-transform" /> {t('hero.chatWithAI')}
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="mt-16 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
            {stats.map((s, i) => (
              <div key={s.labelKey} className="animate-stat-card group bg-white/10 backdrop-blur-sm border border-white/10 rounded-2xl px-4 py-4 text-center hover:bg-white/15 hover:border-white/20 hover:scale-105 transition-all duration-300 cursor-default" style={{ animationDelay: `${0.8 + i * 0.1}s` }}>
                <div className="text-2xl sm:text-3xl font-bold text-white group-hover:text-brand-300 transition-colors">{s.value}</div>
                <div className="text-xs sm:text-sm text-brand-200 mt-0.5">{t(s.labelKey)}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-4 py-16 sm:py-20 sm:px-6 lg:px-8">
        <FeaturesSection features={features} t={t} />
      </section>

      {/* How It Works */}
      <HowItWorksSection t={t} />

      {/* Law Codes Grid */}
      <LawCodesSection t={t} />

      {/* Animated Stats Counter */}
      <StatsCounterSection t={t} />

      {/* Multilingual CTA */}
      <MultilingualCTA t={t} />

      {/* Quick Links */}
      <QuickLinksSection quickLinks={quickLinks} t={t} />

      {/* Compliance */}
      <ComplianceSection t={t} />
    </div>
  );
}
