import { ExternalLink, MapPin, Phone, Star } from 'lucide-react';
import { friendlyCopy } from '../lib/copy';
import type { LocalBusinessProfile } from '../types/audit';

interface LocalBusinessCardProps {
  profile?: LocalBusinessProfile;
  report?: boolean;
}

export function LocalBusinessCard({ profile, report = false }: LocalBusinessCardProps) {
  if (!profile) return null;

  const rating = typeof profile.rating === 'number' ? profile.rating : null;
  const filledStars = rating !== null ? Math.round(Math.max(0, Math.min(5, rating))) : 0;

  return (
    <section
      className={
        report
          ? 'rounded border border-amber-200 bg-amber-50/70 px-3.5 py-3'
          : 'ui-feature-card px-5 py-4'
      }
      aria-label="Google Business Profile"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-amber-800/80">
            Google Business Profile · Google Maps
          </div>
          <div className={`${report ? 'text-[12px]' : 'text-sm'} mt-0.5 truncate font-semibold text-ink`}>
            {profile.name}
          </div>
          {(profile.category_vi || profile.category) && (
            <div className="text-[10px] text-muted-ink">
              {friendlyCopy(profile.category_vi || profile.category || '')}
            </div>
          )}
        </div>

        <div className="shrink-0 text-right">
          <div className="flex items-center justify-end gap-1 text-amber-600">
            <span className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-3 w-3 ${star <= filledStars ? 'fill-current' : 'opacity-25'}`}
                />
              ))}
            </span>
            <span className={`${report ? 'text-[11px]' : 'text-xs'} font-mono font-bold text-ink`}>
              {rating !== null ? rating.toFixed(1) : '—'}/5
            </span>
          </div>
          <div className="text-[9px] text-muted-ink">
            {profile.reviews_count ?? '—'} reviews
          </div>
        </div>
      </div>

      <div className={`${report ? 'mt-1.5' : 'mt-2.5'} space-y-1 text-[10px] leading-relaxed text-slate-ink`}>
        {profile.address && (
          <div className="flex items-start gap-1.5">
            <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-muted-ink" />
            <span>{profile.address}</span>
          </div>
        )}
        {profile.phone && (
          <div className="flex items-center gap-1.5">
            <Phone className="h-3 w-3 shrink-0 text-muted-ink" />
            <span>{profile.phone}</span>
          </div>
        )}
        {profile.url && (
          <a
            href={profile.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"
          >
            <ExternalLink className="h-3 w-3" />
            Xem trên Google Maps
          </a>
        )}
      </div>
    </section>
  );
}
