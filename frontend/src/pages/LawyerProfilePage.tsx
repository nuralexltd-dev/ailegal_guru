import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ChevronRight, MapPin, Star, Phone, Mail, Briefcase, Languages,
  BadgeCheck, Shield, Clock, IndianRupee, AlertTriangle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getLawyer } from '../services/api';
import type { Lawyer } from '../types';
import { Skeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';

const SPEC_PILL_COLORS = [
  'bg-blue-50 text-blue-700 border-blue-200',
  'bg-violet-50 text-violet-700 border-violet-200',
  'bg-emerald-50 text-emerald-700 border-emerald-200',
  'bg-rose-50 text-rose-700 border-rose-200',
  'bg-cyan-50 text-cyan-700 border-cyan-200',
  'bg-amber-50 text-amber-700 border-amber-200',
  'bg-indigo-50 text-indigo-700 border-indigo-200',
  'bg-teal-50 text-teal-700 border-teal-200',
];

function ProfileSkeleton() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      <Skeleton className="h-4 w-48 mb-6" />
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="bg-gradient-to-br from-brand-50 via-brand-100/50 to-amber-50 p-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            <Skeleton className="w-24 h-24 rounded-full shrink-0" />
            <div className="flex-1 text-center sm:text-left space-y-2">
              <Skeleton className="h-7 w-56 mx-auto sm:mx-0" />
              <Skeleton className="h-4 w-40 mx-auto sm:mx-0" />
              <Skeleton className="h-5 w-20 mx-auto sm:mx-0" />
            </div>
          </div>
        </div>
        <div className="p-6 space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-gray-50 rounded-xl p-4">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-5 w-36" />
              </div>
            ))}
          </div>
          <div>
            <Skeleton className="h-4 w-32 mb-3" />
            <div className="flex gap-2">
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-20 rounded-full" />
              <Skeleton className="h-8 w-28 rounded-full" />
            </div>
          </div>
          <div>
            <Skeleton className="h-4 w-20 mb-3" />
            <Skeleton className="h-4 w-full mb-1" />
            <Skeleton className="h-4 w-full mb-1" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LawyerProfilePage() {
  const { t } = useTranslation(['lawyers', 'common']);
  const { id } = useParams<{ id: string }>();
  const [lawyer, setLawyer] = useState<Lawyer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getLawyer(id).then(setLawyer).catch(() => {}).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <ProfileSkeleton />;

  if (!lawyer) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <Link
          to="/lawyers"
          className="inline-flex items-center gap-1 text-brand-700 hover:text-brand-800 mb-6 text-sm font-medium"
        >
          {t('common:nav.lawyers')} <ChevronRight className="w-3 h-3 rtl:-scale-x-100" /> {t('profile.lawyerNotFound')}
        </Link>
        <EmptyState
          icon={Briefcase}
          title={t('profile.lawyerNotFound')}
          description={t('profile.lawyerNotFoundDesc')}
          action={
            <Link to="/lawyers" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              {t('profile.browseAll')}
            </Link>
          }
        />
      </div>
    );
  }

  const starCount = lawyer.rating ? Math.round(lawyer.rating) : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8 animate-fade-in">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-gray-500 mb-6">
        <Link to="/lawyers" className="hover:text-brand-700 transition-colors font-medium">
          {t('common:nav.lawyers')}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
        <span className="text-gray-900 font-medium truncate max-w-[200px]">{lawyer.name}</span>
      </nav>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Hero Header */}
        <div className="bg-gradient-to-br from-brand-50 via-brand-100/60 to-amber-50 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
            <div className="relative shrink-0">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-brand-400 to-brand-700 flex items-center justify-center text-white font-bold text-3xl shadow-lg ring-4 ring-white">
                {lawyer.name.charAt(0).toUpperCase()}
              </div>
              {lawyer.bar_council_id && (
                <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-white rounded-full flex items-center justify-center shadow-md">
                  <BadgeCheck className="w-5 h-5 text-blue-500" />
                </div>
              )}
            </div>

            <div className="text-center sm:text-start flex-1 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900">{lawyer.name}</h1>
              <p className="text-gray-600 flex items-center justify-center sm:justify-start gap-1.5 mt-1.5">
                <MapPin className="w-4 h-4 text-gray-400" /> {lawyer.city}, {lawyer.state}
              </p>
              {lawyer.rating && (
                <div className="flex items-center justify-center sm:justify-start gap-1.5 mt-2">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${i < starCount ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'}`}
                      />
                    ))}
                  </div>
                  <span className="text-sm font-semibold text-gray-700">{lawyer.rating.toFixed(1)}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 sm:p-8 space-y-7">
          {/* Contact & Info Cards */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-4 hover:bg-gray-100/70 transition-colors">
              <div className="w-10 h-10 rounded-lg bg-brand-100 flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5 text-brand-700" />
              </div>
              <div>
                <p className="text-xs text-gray-500 font-medium">{t('profile.experienceLabel')}</p>
                <p className="text-sm font-semibold text-gray-900">{t('profile.experienceValue', { years: lawyer.experience_years })}</p>
              </div>
            </div>

            {lawyer.fee_range && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-4 hover:bg-gray-100/70 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                  <IndianRupee className="w-5 h-5 text-emerald-700" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">{t('profile.feeRange')}</p>
                  <p className="text-sm font-semibold text-gray-900">{lawyer.fee_range}</p>
                </div>
              </div>
            )}

            {lawyer.email && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-4 hover:bg-gray-100/70 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5 text-blue-700" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-gray-500 font-medium">{t('profile.email')}</p>
                  <p className="text-sm font-semibold text-gray-900 truncate">{lawyer.email}</p>
                </div>
              </div>
            )}

            {lawyer.phone && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-4 hover:bg-gray-100/70 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-violet-100 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5 text-violet-700" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">{t('profile.phone')}</p>
                  <p className="text-sm font-semibold text-gray-900">{lawyer.phone}</p>
                </div>
              </div>
            )}

            {lawyer.bar_council_id && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-4 hover:bg-gray-100/70 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-cyan-100 flex items-center justify-center shrink-0">
                  <Shield className="w-5 h-5 text-cyan-700" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">{t('profile.barCouncilId')}</p>
                  <p className="text-sm font-semibold text-gray-900">{lawyer.bar_council_id}</p>
                </div>
              </div>
            )}

            {lawyer.languages && lawyer.languages.length > 0 && (
              <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-4 hover:bg-gray-100/70 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-rose-100 flex items-center justify-center shrink-0">
                  <Languages className="w-5 h-5 text-rose-700" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 font-medium">{t('profile.languages')}</p>
                  <p className="text-sm font-semibold text-gray-900">{lawyer.languages.join(', ')}</p>
                </div>
              </div>
            )}
          </div>

          {/* Specializations */}
          {lawyer.specializations.length > 0 && (
            <div>
              <h2 className="font-serif font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-brand-600" />
                {t('profile.specializations')}
              </h2>
              <div className="flex flex-wrap gap-2">
                {lawyer.specializations.map((s, idx) => (
                  <span
                    key={s.id}
                    className={`px-3.5 py-1.5 text-sm font-medium rounded-full border ${SPEC_PILL_COLORS[idx % SPEC_PILL_COLORS.length]}`}
                  >
                    {s.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Bio */}
          {lawyer.bio && (
            <div>
              <h2 className="font-serif font-semibold text-gray-900 mb-3">{t('profile.about')}</h2>
              <div className="bg-gray-50 rounded-xl p-5">
                <p className="text-gray-700 text-sm leading-relaxed whitespace-pre-line">{lawyer.bio}</p>
              </div>
            </div>
          )}

          {/* Disclaimer */}
          <div className="flex items-start gap-3 bg-brand-50 border border-brand-100 rounded-xl p-4">
            <AlertTriangle className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
            <p className="text-xs text-brand-800 leading-relaxed">{t('common:disclaimer.lawyerDisclaimer')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
