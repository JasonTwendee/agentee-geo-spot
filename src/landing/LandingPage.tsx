import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Briefcase,
  Check,
  ChevronDown,
  FileText,
  Globe2,
  Layers,
  LineChart,
  Linkedin,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  Network,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import {
  BENEFITS,
  CASE_STUDY,
  CONTACT,
  FAQS,
  NAV_ITEMS,
  PROBLEMS,
  PRODUCTS,
  PRODUCT_ECOSYSTEM_URL,
  STEPS,
  TEAM,
  VALUES,
} from './content';

// `/app` is protected by the server; anonymous visitors are redirected through
// Keycloak with the correct return path, while signed-in users go straight in.
const LOGIN_HREF = '/app';
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const primaryButton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow';

function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const show = () => {
      element.classList.remove('is-pending');
      element.classList.add('is-visible');
    };
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      show();
      return;
    }

    const rect = element.getBoundingClientRect();
    const alreadyInView = rect.top < window.innerHeight * 0.92 && rect.bottom > 0;
    if (alreadyInView) {
      show();
      return;
    }

    element.classList.add('is-pending');
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        show();
        observer.disconnect();
      },
      { rootMargin: '0px 0px -4% 0px', threshold: 0.01 }
    );
    observer.observe(element);

    // If the observer is interrupted, content must still become readable.
    const fallback = window.setTimeout(() => {
      show();
      observer.disconnect();
    }, 12000);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallback);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`landing-reveal ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

const TRUST_ITEMS = [
  'Sản phẩm của Twendee Software',
  'Ví dụ từ báo cáo thật',
  'Số liệu được tính tự động',
  'Dành cho agency & doanh nghiệp nhỏ',
] as const;

function TrustStrip() {
  return (
    <div className="landing-warm border-b border-hairline">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-x-5 gap-y-3 px-5 py-4 sm:px-8 lg:grid-cols-4">
        {TRUST_ITEMS.map((item) => (
          <div key={item} className="flex items-center gap-2 text-[11px] font-semibold leading-5 text-slate-ink">
            <Check className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function MobileCta() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 480);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <nav
      className="landing-mobile-cta fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-canvas/95 px-3 pb-[calc(0.625rem+env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-md lg:hidden"
      aria-label="Hành động nhanh"
    >
      <div className="mx-auto flex max-w-md items-center gap-2">
        <a
          href={`mailto:${CONTACT.email}`}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-hairline px-4 text-[13px] font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Tư vấn
        </a>
        <a
          href={LOGIN_HREF}
          className="inline-flex min-h-11 flex-[1.35] items-center justify-center gap-1.5 rounded-full bg-brand px-4 text-[13px] font-semibold text-white transition-colors hover:bg-brand-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
        >
          Đăng nhập
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </nav>
  );
}

const PROBLEM_ICONS: Record<string, LucideIcon> = {
  '01': Search,
  '02': Target,
  '03': Wrench,
};

const STEP_ICONS: Record<string, LucideIcon> = {
  '01': Globe2,
  '02': Bot,
  '03': BarChart3,
  '04': FileText,
};

const BENEFIT_ICONS: Record<string, LucideIcon> = {
  geo: TrendingUp,
  evidence: MessageSquare,
  competitors: Target,
  technical: Layers,
  actions: Wrench,
  monitor: LineChart,
};

const PRODUCT_ICONS: Record<string, LucideIcon> = {
  business: Briefcase,
  hire: Users,
  connect: Network,
  erp: Layers,
};

const REPORT_TABS = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'competitors', label: 'Đối thủ' },
  { id: 'actions', label: 'Kế hoạch' },
] as const;

type ReportTab = (typeof REPORT_TABS)[number]['id'];

const PLATFORM_BARS = [
  { name: 'ChatGPT', score: 72, tone: 'bg-brand' },
  { name: 'Claude', score: 58, tone: 'bg-brand-blue' },
  { name: 'Gemini', score: 64, tone: 'bg-brand-yellow' },
] as const;

function SectionLabel({ children, tone = 'light' }: { children: ReactNode; tone?: 'light' | 'dark' }) {
  return (
    <div
      className={`inline-flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] ${
        tone === 'dark' ? 'text-brand-yellow' : 'text-brand'
      }`}
    >
      <span className={`h-px w-6 ${tone === 'dark' ? 'bg-brand-yellow' : 'bg-brand'}`} />
      {children}
    </div>
  );
}

function Stat({
  label,
  value,
  suffix,
  accent = false,
}: {
  label: string;
  value: string;
  suffix?: string;
  accent?: boolean;
}) {
  return (
    <div className={`rounded-xl p-3 ${accent ? 'bg-yellow-light' : 'bg-surface'}`}>
      <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-ink">{label}</div>
      <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
        {value}
        {suffix && <span className="ml-0.5 text-[10px] font-medium text-muted-ink">{suffix}</span>}
      </div>
    </div>
  );
}

function ScoreGauge({
  value,
  size = 112,
  label = 'Điểm GEO',
}: {
  value: number;
  size?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label}: ${clamped.toFixed(1)} trên 100`}
    >
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r="50" fill="none" stroke="var(--color-hairline-soft)" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth="10"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - clamped}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-mono font-semibold leading-none tracking-[-0.04em] tabular-nums text-ink"
          style={{ fontSize: Math.max(18, size * 0.22) }}
        >
          {clamped.toFixed(1)}
        </span>
        <span className="mt-1 text-[8px] font-semibold uppercase tracking-[0.1em] text-muted-ink">
          {label}
        </span>
      </div>
    </div>
  );
}

function TrendSparkline({
  values,
  labels,
}: {
  values: number[];
  labels?: string[];
}) {
  const gradientId = useId().replace(/:/g, '');
  const width = 180;
  const height = 56;
  const pad = 5;
  const domainMin = Math.max(0, Math.min(...values) - 8);
  const domainMax = Math.min(100, Math.max(...values) + 6);
  const domainRange = Math.max(1, domainMax - domainMin);
  const points = values.map((value, index) => {
    const x = pad + (index / Math.max(1, values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((value - domainMin) / domainRange) * (height - pad * 2);
    return { x, y, value };
  });
  const line = points.map((point) => `${point.x},${point.y}`).join(' ');
  const area = `M ${points[0].x} ${height - pad} L ${points
    .map((point) => `${point.x} ${point.y}`)
    .join(' L ')} L ${points[points.length - 1].x} ${height - pad} Z`;

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-14 w-full"
        role="img"
        aria-label={`Xu hướng điểm GEO qua các lần đo: ${values.join(', ')}`}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line
          x1={pad}
          y1={height / 2}
          x2={width - pad}
          y2={height / 2}
          stroke="var(--color-hairline)"
          strokeDasharray="3 4"
        />
        <path d={area} fill={`url(#${gradientId})`} />
        <polyline
          points={line}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {points.map((point, index) => (
          <circle
            key={`${point.x}-${index}`}
            cx={point.x}
            cy={point.y}
            r={index === points.length - 1 ? 3.5 : 2.2}
            fill={index === points.length - 1 ? 'var(--color-brand-yellow)' : 'var(--color-brand)'}
            stroke="var(--color-canvas)"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      {labels && labels.length > 0 && (
        <div className="mt-1 flex justify-between font-mono text-[8px] text-muted-ink">
          {labels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function FunnelBars({
  items,
}: {
  items: Array<{ label: string; value: number; tone: string }>;
}) {
  return (
    <div className="space-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <div className="flex items-center justify-between gap-3 text-[10px]">
            <span className="font-semibold text-slate-ink">{item.label}</span>
            <span className="font-mono font-semibold tabular-nums text-ink">{item.value}%</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-hairline-soft">
            <div className={`h-full rounded-full ${item.tone}`} style={{ width: `${item.value}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function CompetitorBars() {
  const rows = [
    { name: 'Đối thủ A', mention: 41, recommend: 24 },
    { name: 'Mây Studio', mention: 38, recommend: 21, highlight: true },
    { name: 'Đối thủ B', mention: 27, recommend: 12 },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-[9px] font-semibold text-muted-ink">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
          Được nhắc tới
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-brand-yellow" aria-hidden="true" />
          Được gợi ý
        </span>
      </div>

      <div className="mt-3 space-y-3">
        {rows.map((row) => (
          <div
            key={row.name}
            className={`rounded-xl p-2.5 ${row.highlight ? 'bg-yellow-light/60' : 'bg-surface/60'}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-semibold ${row.highlight ? 'text-ink' : 'text-slate-ink'}`}>
                {row.name}
              </span>
              <span className="font-mono text-[9px] font-semibold tabular-nums text-muted-ink">
                {row.mention}% / {row.recommend}%
              </span>
            </div>
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="w-14 shrink-0 text-[8px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Nhắc tới
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline-soft">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${row.mention}%` }} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-14 shrink-0 text-[8px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                  Gợi ý
                </span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline-soft">
                  <div className="h-full rounded-full bg-brand-yellow" style={{ width: `${row.recommend}%` }} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function HeroReport() {
  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      <div className="absolute -inset-8 rounded-[44px] bg-brand-yellow/10 blur-3xl" aria-hidden="true" />
      <div className="report-paper relative rounded-[26px] bg-canvas p-5 text-ink sm:p-6">
        <div className="border-b border-hairline pb-4">
          <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-ink">
            Báo cáo GEO · Minh họa
          </div>
          <div className="mt-1 font-display text-lg font-bold tracking-tight">Mây Studio</div>
        </div>

        <div className="mt-5 grid grid-cols-[auto_1fr] items-center gap-4">
          <ScoreGauge value={68.4} size={104} />
          <div className="min-w-0">
            <div className="rounded-2xl bg-yellow-light px-3 py-2">
              <div className="font-mono text-[8px] font-semibold uppercase tracking-[0.12em] text-[#746019]">
                Mức độ hiển thị
              </div>
              <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-ink">54.2</div>
            </div>
            <div className="mt-2">
              <div className="flex items-center justify-between text-[8px] font-semibold text-muted-ink">
                <span>Xu hướng 5 lần đo</span>
                <span className="text-success-strong">+24.4</span>
              </div>
              <TrendSparkline values={[44, 52, 58, 61, 68.4]} />
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Stat label="Được nhắc tới" value="92" suffix="%" />
          <Stat label="Được gợi ý" value="24" suffix="%" accent />
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-ink">
              Hiệu suất theo nền tảng
            </div>
            <div className="font-mono text-[9px] text-muted-ink">3 AI</div>
          </div>
          <div className="mt-3 space-y-2.5">
            {PLATFORM_BARS.map((platform) => (
              <div key={platform.name} className="flex items-center gap-3">
                <div className="w-14 shrink-0 text-[10px] font-semibold text-slate-ink">{platform.name}</div>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-hairline-soft">
                  <div
                    className={`h-full rounded-full ${platform.tone}`}
                    style={{ width: `${platform.score}%` }}
                  />
                </div>
                <div className="w-7 shrink-0 text-right font-mono text-[10px] font-semibold tabular-nums text-ink">
                  {platform.score}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-hairline bg-surface-soft p-3">
          <div className="flex items-center justify-between">
            <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-ink">
              Đối thủ trong câu trả lời
            </div>
            <div className="font-mono text-[9px] text-muted-ink">Được gợi ý</div>
          </div>
          <div className="mt-2 space-y-1.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-slate-ink">Đối thủ A</span>
              <span className="font-mono font-semibold tabular-nums text-ink">31%</span>
            </div>
            <div className="flex items-center justify-between rounded-md bg-yellow-light px-2 py-1 text-[10px]">
              <span className="font-semibold text-ink">Mây Studio</span>
              <span className="font-mono font-semibold tabular-nums text-ink">24%</span>
            </div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-semibold text-slate-ink">Đối thủ B</span>
              <span className="font-mono font-semibold tabular-nums text-ink">18%</span>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-hairline pt-3">
          <div className="flex items-center gap-1.5 text-[9px] font-semibold text-muted-ink">
            <ShieldCheck className="h-3 w-3 text-brand" />
            Số liệu được tính tự động
          </div>
          <div className="font-mono text-[9px] text-muted-ink">03/12/2026 · 10 trang</div>
        </div>
      </div>

      <div className="report-sticker absolute -top-4 right-3 z-10 rounded-xl bg-brand-yellow px-3 py-2 text-[11px] font-bold leading-tight text-ink shadow-lg sm:right-5">
        AI đang nói gì
        <br />
        về bạn?
      </div>
    </div>
  );
}

function StructuredData() {
  const base = 'https://geospot.agentee.digital';
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: 'Twendee Software',
        url: 'https://twendeesoft.com',
        logo: `${base}/og/geospot-logo.png`,
        email: CONTACT.email,
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Tầng 7, Detech Tower, 8 Tôn Thất Thuyết',
          addressLocality: 'Cầu Giấy',
          addressRegion: 'Hà Nội',
          addressCountry: 'VN',
        },
        contactPoint: {
          '@type': 'ContactPoint',
          email: CONTACT.email,
          contactType: 'customer support',
          availableLanguage: ['Vietnamese', 'English'],
        },
        sameAs: [
          'https://www.linkedin.com/company/twendee',
          'https://www.facebook.com/twendeesoft',
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        url: `${base}/`,
        name: 'GEOSpot',
        inLanguage: 'vi-VN',
        publisher: { '@id': `${base}/#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${base}/#software`,
        name: 'GEOSpot',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: `${base}/`,
        description:
          'Đo lường mức độ thương hiệu được nhắc tới và gợi ý trên các nền tảng AI, so sánh với đối thủ và đề xuất kế hoạch hành động.',
        inLanguage: 'vi-VN',
        publisher: { '@id': `${base}/#organization` },
        featureList: [
          'Đo mức độ hiển thị trên các nền tảng AI',
          'So sánh thương hiệu với đối thủ',
          'Kiểm tra kỹ thuật GEO của website',
          'Kế hoạch hành động có bằng chứng',
        ],
        screenshot: `${base}/og/geospot-cover.png`,
      },
      {
        '@type': 'ItemList',
        '@id': `${base}/#agentee-products`,
        name: 'Hệ sinh thái sản phẩm AI Agentee',
        itemListElement: PRODUCTS.map((product, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'SoftwareApplication',
            name: product.title,
            applicationCategory: 'BusinessApplication',
            operatingSystem: 'Web',
            url: product.url,
            description: product.body,
            publisher: { '@id': `${base}/#organization` },
          },
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${base}/#faq`,
        mainEntity: FAQS.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}

function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      className={`sticky top-0 z-50 border-b border-hairline/80 bg-canvas/92 backdrop-blur-md transition-shadow duration-300 ${
        scrolled ? 'shadow-[0_10px_30px_-22px_rgba(11,43,38,0.45)]' : ''
      }`}
    >
      <div className="mx-auto flex h-[72px] w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <a href="#top" className="flex shrink-0 items-center gap-2.5">
          <BrandMark size={36} />
          <span className="flex flex-col leading-none">
            <span className="font-display text-[17px] font-bold tracking-tight text-ink">GEOSpot</span>
            <span className="mt-1 text-[8px] font-semibold uppercase tracking-[0.18em] text-muted-ink">
              by Agentee
            </span>
          </span>
          <span className="sr-only">Về đầu trang</span>
        </a>

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[13px] font-semibold text-slate-ink transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <a
            href={LOGIN_HREF}
            className="inline-flex min-h-11 items-center rounded-full px-4 text-[13px] font-semibold text-brand transition-colors hover:bg-brand-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Đăng nhập
          </a>
          <a href={`mailto:${CONTACT.email}`} className={primaryButton}>
            Liên hệ tư vấn
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((current) => !current)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline text-ink lg:hidden"
          aria-expanded={mobileOpen}
          aria-controls="landing-mobile-menu"
          aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
        >
          {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      {mobileOpen && (
        <div id="landing-mobile-menu" className="border-t border-hairline bg-canvas px-5 pb-5 pt-3 lg:hidden">
          <nav className="flex flex-col" aria-label="Điều hướng di động">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex min-h-11 items-center border-b border-hairline-soft py-3 text-sm font-semibold text-slate-ink"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 grid gap-2">
            <a href={LOGIN_HREF} className={primaryButton} onClick={() => setMobileOpen(false)}>
              Đăng nhập để bắt đầu
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              href={`mailto:${CONTACT.email}`}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-hairline text-sm font-semibold text-ink"
              onClick={() => setMobileOpen(false)}
            >
              Liên hệ tư vấn
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

function HeroRadar() {
  return (
    <svg
      className="pointer-events-none absolute -right-40 top-1/2 hidden -translate-y-1/2 opacity-20 lg:block"
      width="820"
      height="820"
      viewBox="0 0 820 820"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="410" cy="410" r="360" stroke="#0e4f45" strokeOpacity="0.16" />
      <circle cx="410" cy="410" r="290" stroke="#0e4f45" strokeOpacity="0.12" strokeDasharray="5 10" />
      <circle cx="410" cy="410" r="215" stroke="#0e4f45" strokeOpacity="0.1" />
      <circle cx="410" cy="410" r="135" stroke="#0e4f45" strokeOpacity="0.08" />
      <path d="M410 50v720M50 410h720" stroke="#0e4f45" strokeOpacity="0.1" />
      <path d="M410 410L650 210M410 410L230 610" stroke="#0e4f45" strokeOpacity="0.12" />
      <path d="M410 410L640 520" stroke="#ffd02f" strokeOpacity="0.5" strokeWidth="1.5" />
      <circle cx="410" cy="410" r="4" fill="#ffd02f" />
      <circle cx="640" cy="520" r="5" fill="#ffd02f" fillOpacity="0.9" />
      <circle cx="650" cy="210" r="4" fill="#0e4f45" fillOpacity="0.55" />
      <circle cx="230" cy="610" r="3" fill="#0e4f45" fillOpacity="0.4" />
      <circle cx="410" cy="120" r="3" fill="#0e4f45" fillOpacity="0.35" />
    </svg>
  );
}

function Hero() {
  return (
    <section id="top" className="landing-wa-hero relative overflow-hidden text-ink" aria-labelledby="hero-title">
      <div className="landing-wa-grid pointer-events-none absolute inset-0" aria-hidden="true" />
      <HeroRadar />
      <div className="relative mx-auto grid w-full max-w-6xl gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-16 lg:pb-28 lg:pt-24">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-brand/15 bg-brand-soft px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-brand">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
            Đo mức độ hiện diện trên AI
          </div>

          <h1
            id="hero-title"
            className="mt-6 max-w-[680px] text-[40px] font-semibold leading-[1.04] tracking-[-0.04em] sm:text-[54px] lg:text-[62px]"
          >
            Khách hàng đang hỏi AI.
            <span className="block text-brand">AI có đang chọn bạn?</span>
          </h1>

          <p className="mt-6 max-w-[590px] text-[15px] leading-7 text-slate-ink sm:text-base">
            GEOSpot đo mức độ thương hiệu của bạn được nhắc tới và gợi ý trên ChatGPT, Claude, Gemini.
            So sánh với đối thủ và chỉ ra việc cần làm.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <a href={LOGIN_HREF} className={primaryButton}>
              Bắt đầu đánh giá
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a href="#cach-hoat-dong" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-hairline bg-canvas px-5 text-sm font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              Xem cách hoạt động
            </a>
          </div>

          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-[11px] font-medium text-slate-ink">
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Số liệu được tính tự động
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Có nguyên văn câu trả lời AI
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Báo cáo 10-13 trang
            </span>
          </div>

          <p className="mt-4 text-[11px] text-slate-ink">
            Chưa có tài khoản?{' '}
            <a href={`mailto:${CONTACT.email}`} className="font-semibold text-brand hover:underline">
              Liên hệ tư vấn
            </a>
          </p>
        </div>

        <div className="relative">
          <div className="absolute -inset-4 rounded-[42px] bg-brand-soft/70" aria-hidden="true" />
          <div className="relative rounded-[34px] bg-[#e8f5f0] p-4 sm:p-5">
            <div className="pointer-events-none absolute -left-6 top-10 h-24 w-24 rounded-full bg-brand-yellow/30 blur-2xl" aria-hidden="true" />
            <div className="pointer-events-none absolute -right-8 bottom-12 h-32 w-32 rounded-full bg-brand/10 blur-2xl" aria-hidden="true" />
            <HeroReport />
          </div>
        </div>
      </div>
    </section>
  );
}

function ProblemSection() {
  return (
    <section
      id="van-de"
      className="landing-dotted landing-section landing-warm relative overflow-hidden py-20 sm:py-24"
      aria-labelledby="van-de-title"
    >
      <div
        className="pointer-events-none absolute -left-32 top-20 h-80 w-80 rounded-full bg-brand-soft/70 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <Reveal>
            <SectionLabel>Vấn đề</SectionLabel>
            <h2
              id="van-de-title"
              className="mt-4 max-w-[460px] text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[40px]"
            >
              Nếu AI không nhắc tới bạn, khách hàng sẽ không biết bạn tồn tại.
            </h2>
            <p className="mt-5 max-w-[460px] text-sm leading-7 text-slate-ink">
              Khách hàng không còn chỉ tìm Google. Họ hỏi AI trước khi chọn mua. AI trả lời bằng một vài
              cái tên. Bạn không kiểm soát được mình có trong đó hay không.
            </p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-surface px-3 py-2 text-[11px] font-semibold text-slate-ink">
              <Bot className="h-4 w-4 text-brand" aria-hidden="true" />
              Người ta gọi kênh này là GEO.
            </div>
          </Reveal>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            {PROBLEMS.map((problem, index) => {
              const Icon = PROBLEM_ICONS[problem.id] ?? Search;
              return (
                <Reveal key={problem.id} className="h-full" delay={index * 70}>
                  <article className="group h-full rounded-[20px] border border-hairline-soft bg-canvas p-5 transition-all hover:-translate-y-0.5 hover:border-brand/20 hover:shadow-card sm:p-6">
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-ink">
                          {problem.id}
                        </div>
                        <h3 className="mt-1 text-[15px] font-semibold tracking-tight text-ink">{problem.title}</h3>
                        <p className="mt-2 text-[13px] leading-6 text-slate-ink">{problem.body}</p>
                      </div>
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="cach-hoat-dong" className="landing-section bg-surface py-20 sm:py-24" aria-labelledby="cach-hoat-dong-title">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Reveal className="max-w-2xl">
          <SectionLabel>Cách hoạt động</SectionLabel>
          <h2
            id="cach-hoat-dong-title"
            className="mt-4 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[40px]"
          >
            Từ câu hỏi của khách hàng đến việc cần làm.
          </h2>
          <p className="mt-5 text-sm leading-7 text-slate-ink">
            GEOSpot mô phỏng cách khách hàng hỏi AI, đo câu trả lời và biến dữ liệu thành một kế hoạch
            hành động có thứ tự ưu tiên.
          </p>
        </Reveal>

        <div className="relative mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div
            className="pointer-events-none absolute left-[12.5%] right-[12.5%] top-6 hidden h-px bg-hairline lg:block"
            aria-hidden="true"
          />
          {STEPS.map((step, index) => {
            const Icon = STEP_ICONS[step.id] ?? Sparkles;
            return (
              <Reveal key={step.id} className="relative h-full" delay={index * 70}>
                <article className="relative h-full rounded-[20px] border border-hairline-soft bg-canvas p-6">
                  <div className="flex items-center justify-between">
                    <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-hairline bg-canvas text-brand shadow-sm">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-muted-ink">{step.id}</span>
                  </div>
                  <h3 className="mt-5 text-[15px] font-semibold tracking-tight text-ink">{step.title}</h3>
                  <p className="mt-2 text-[13px] leading-6 text-slate-ink">{step.body}</p>
                </article>
              </Reveal>
            );
          })}
        </div>

        <div className="mt-6 flex flex-col gap-4 rounded-[20px] border border-brand/15 bg-brand-soft/60 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-brand">
              Bạn cần chuẩn bị
            </div>
            <p className="mt-1 text-[13px] leading-6 text-slate-ink">
              Chỉ cần tên thương hiệu và website. Đối thủ là tùy chọn. Bạn có thể bổ sung sau.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {['Tên thương hiệu', 'Website', 'Đối thủ (tùy chọn)'].map((item) => (
              <span
                key={item}
                className="rounded-full border border-brand/15 bg-canvas px-3 py-1.5 text-[10px] font-semibold text-brand"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Benefits() {
  return (
    <section
      id="quyen-loi"
      className="landing-dotted landing-section landing-warm relative overflow-hidden py-20 sm:py-24"
      aria-labelledby="quyen-loi-title"
    >
      <div
        className="pointer-events-none absolute -right-32 bottom-10 h-96 w-96 rounded-full bg-yellow-light/70 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Reveal className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <SectionLabel>Quyền lợi</SectionLabel>
            <h2
              id="quyen-loi-title"
              className="mt-4 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[40px]"
            >
              Bạn nhận được gì khi dùng GEOSpot?
            </h2>
          </div>
          <p className="max-w-[390px] text-sm leading-7 text-slate-ink">
            Không phải một bảng số liệu khô khan. Mỗi báo cáo là một bản chẩn đoán có bằng chứng, kèm việc cần
            làm cụ thể.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map((benefit, index) => {
            const Icon = BENEFIT_ICONS[benefit.id] ?? Sparkles;
            return (
              <Reveal key={benefit.id} className="h-full" delay={(index % 3) * 70}>
                <article className="h-full rounded-[20px] border border-hairline-soft bg-canvas p-6 transition-all hover:-translate-y-0.5 hover:border-brand/20 hover:shadow-card">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-5 text-[15px] font-semibold tracking-tight text-ink">{benefit.title}</h3>
                  <p className="mt-2 text-[13px] leading-6 text-slate-ink">{benefit.body}</p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ReportShowcase() {
  const [activeTab, setActiveTab] = useState<ReportTab>('overview');

  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();

    let nextIndex = index;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + REPORT_TABS.length) % REPORT_TABS.length;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % REPORT_TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = REPORT_TABS.length - 1;

    const nextTab = REPORT_TABS[nextIndex];
    setActiveTab(nextTab.id);
    document.getElementById(`report-tab-${nextTab.id}`)?.focus();
  };

  return (
    <section
      id="bao-cao"
      className="landing-section relative overflow-hidden bg-[#eaf5ef] py-20 text-ink sm:py-24"
      aria-labelledby="bao-cao-title"
    >
      <div className="pointer-events-none absolute -right-24 top-10 h-80 w-80 rounded-full bg-yellow-light/70 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-brand/10 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-16">
        <Reveal>
          <SectionLabel>Báo cáo</SectionLabel>
          <h2
            id="bao-cao-title"
            className="mt-4 max-w-[470px] text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[40px]"
          >
            Không phải một bảng số liệu khô khan. Đây là bản chẩn đoán có bằng chứng.
          </h2>
          <p className="mt-5 max-w-[470px] text-sm leading-7 text-slate-ink">
            Mỗi kết luận đều gắn với câu trả lời AI, nền tảng và thời điểm đo. Đội marketing đọc được,
            kiểm tra lại được và biết việc gì cần làm trước.
          </p>

          <ul className="mt-7 space-y-3 text-[13px] text-slate-ink">
            {[
              'Điểm GEO, mức độ hiển thị và điểm kỹ thuật',
              'Hiệu suất từng nền tảng AI',
              'So sánh với đối thủ trong cùng câu hỏi',
              'Kế hoạch hành động theo ưu tiên và công sức',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>

          <a
            href={`mailto:${CONTACT.email}`}
            className="mt-6 inline-flex items-center gap-2 text-[12px] font-semibold text-brand hover:underline"
          >
            Nhận báo cáo mẫu đầy đủ
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </Reveal>

        <Reveal
          className="report-card-stack rounded-[26px] bg-canvas p-3 text-ink shadow-[0_26px_70px_-32px_rgba(14,79,69,0.35)] sm:p-4"
          delay={80}
        >
          <div className="flex items-center justify-between gap-3 border-b border-hairline px-2 pb-3">
            <div>
              <div className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted-ink">
                Báo cáo minh họa
              </div>
              <div className="mt-0.5 text-[13px] font-semibold">Mây Studio · 03/12/2026</div>
            </div>
            <div className="rounded-full bg-brand-soft px-2.5 py-1 font-mono text-[9px] font-semibold text-brand">
              10 trang
            </div>
          </div>

          <div className="mt-3 flex gap-1 overflow-x-auto rounded-full bg-surface p-1" role="tablist" aria-label="Các phần của báo cáo">
            {REPORT_TABS.map((tab, index) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`report-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls="report-panel"
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
                className={`min-h-11 flex-1 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  activeTab === tab.id ? 'bg-canvas text-brand shadow-sm' : 'text-slate-ink hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            id="report-panel"
            role="tabpanel"
            aria-labelledby={`report-tab-${activeTab}`}
            className="flex min-h-[560px] flex-col p-2 pt-4 lg:min-h-[540px]"
          >
            {activeTab === 'overview' && (
              <div className="flex flex-1 flex-col">
                <div className="grid grid-cols-[auto_1fr] items-center gap-4">
                  <ScoreGauge value={68.4} size={112} />
                  <div className="grid grid-cols-2 gap-2">
                    <Stat label="Mức độ hiển thị" value="54.2" />
                    <Stat label="Được gợi ý" value="24" suffix="%" accent />
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-hairline-soft p-3">
                  <div className="flex items-center justify-between text-[9px] font-semibold">
                    <span className="text-muted-ink">Xu hướng 5 lần đo</span>
                    <span className="text-success-strong">+24.4 điểm</span>
                  </div>
                  <TrendSparkline
                    values={[44, 52, 58, 61, 68.4]}
                    labels={['L1', 'L2', 'L3', 'L4', 'Nay']}
                  />
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-[9px] font-semibold">
                    <span className="text-muted-ink">Từ được nhắc tới đến được gợi ý</span>
                    <span className="text-muted-ink">75 câu trả lời</span>
                  </div>
                  <div className="mt-2">
                    <FunnelBars
                      items={[
                        { label: 'Được nhắc tới', value: 92, tone: 'bg-brand' },
                        { label: 'Được gợi ý', value: 24, tone: 'bg-brand-yellow' },
                        { label: 'Top 3', value: 18, tone: 'bg-brand-blue' },
                      ]}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {PLATFORM_BARS.map((platform) => (
                    <div key={platform.name} className="rounded-xl bg-surface p-2.5">
                      <div className="text-[8px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                        {platform.name}
                      </div>
                      <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                        {platform.score}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-auto rounded-xl bg-surface p-3 text-[11px] leading-5 text-slate-ink">
                  <span className="font-semibold text-ink">Đọc nhanh:</span> tỷ lệ được gợi ý còn thấp.
                  Ưu tiên nội dung trả lời trực tiếp câu hỏi.
                </div>
              </div>
            )}

            {activeTab === 'competitors' && (
              <div className="flex flex-1 flex-col">
                <CompetitorBars />
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-surface p-3">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                      Khoảng cách được gợi ý
                    </div>
                    <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#8a1c1c]">
                      -3 điểm
                    </div>
                    <div className="mt-0.5 text-[9px] text-muted-ink">so với đối thủ A</div>
                  </div>
                  <div className="rounded-xl bg-surface p-3">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                      Nhóm câu hỏi yếu nhất
                    </div>
                    <div className="mt-1 text-[12px] font-semibold text-ink">Câu hỏi so sánh</div>
                    <div className="mt-0.5 text-[9px] leading-4 text-muted-ink">
                      Đối thủ A được chọn nhiều hơn
                    </div>
                  </div>
                </div>
                <div className="mt-3 hidden rounded-xl border border-hairline-soft p-3 lg:block">
                  <div className="text-[9px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                    Ví dụ câu hỏi đang thua
                  </div>
                  <div className="mt-1 text-[10px] leading-4 text-slate-ink">
                    “Nên chọn nền tảng chatbot AI nào cho doanh nghiệp nhỏ?”
                  </div>
                </div>
                <div className="mt-auto rounded-xl bg-surface p-3 text-[11px] leading-5 text-slate-ink">
                  <span className="font-semibold text-ink">Đối thủ A</span> xuất hiện ở vị trí đầu trong nhiều câu
                  hỏi so sánh. Báo cáo chỉ rõ họ đang thắng ở nhóm câu hỏi nào.
                </div>
              </div>
            )}

            {activeTab === 'actions' && (
              <div className="flex flex-1 flex-col">
                <div className="mb-3 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-coral-light/60 p-2.5 text-center">
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#8a1c1c]">2</div>
                    <div className="text-[8px] font-semibold uppercase tracking-[0.06em] text-[#8a1c1c]">
                      Ưu tiên cao
                    </div>
                  </div>
                  <div className="rounded-xl bg-yellow-light/60 p-2.5 text-center">
                    <div className="font-mono text-lg font-semibold tabular-nums text-[#746019]">1</div>
                    <div className="text-[8px] font-semibold uppercase tracking-[0.06em] text-[#746019]">
                      Trung bình
                    </div>
                  </div>
                  <div className="rounded-xl bg-surface p-2.5 text-center">
                    <div className="font-mono text-lg font-semibold tabular-nums text-ink">3</div>
                    <div className="text-[8px] font-semibold uppercase tracking-[0.06em] text-muted-ink">
                      Việc cần làm
                    </div>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {[
                    {
                      code: 'ACT-01',
                      title: 'Thêm đoạn mở đầu trả lời thẳng câu hỏi',
                      priority: 'Ưu tiên cao',
                      evidence: '0/5 trang có đoạn mở đầu trả lời trực tiếp',
                      tone: 'bg-coral-light text-[#8a1c1c]',
                    },
                    {
                      code: 'ACT-02',
                      title: 'Bổ sung dữ liệu có cấu trúc Organization',
                      priority: 'Ưu tiên cao',
                      evidence: 'Thiếu sameAs và thông tin tổ chức',
                      tone: 'bg-coral-light text-[#8a1c1c]',
                    },
                    {
                      code: 'ACT-03',
                      title: 'Viết lại trang so sánh theo nhu cầu khách hàng',
                      priority: 'Ưu tiên trung bình',
                      evidence: 'Đối thủ được nhắc nhiều hơn ở câu hỏi so sánh',
                      tone: 'bg-yellow-light text-[#746019]',
                    },
                  ].map((action) => (
                    <div key={action.code} className="rounded-xl border border-hairline-soft p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[9px] font-semibold text-muted-ink">{action.code}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${action.tone}`}>
                          {action.priority}
                        </span>
                      </div>
                      <div className="mt-1.5 text-[12px] font-semibold text-ink">{action.title}</div>
                      <div className="mt-1 text-[10px] leading-4 text-slate-ink">{action.evidence}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-xl border border-hairline-soft p-3">
                  <div className="flex items-center justify-between text-[10px] font-semibold">
                    <span className="text-slate-ink">Tác động ước tính</span>
                    <span className="text-success-strong">+8 đến +12 điểm</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hairline-soft">
                    <div className="h-full w-2/3 rounded-full bg-brand" />
                  </div>
                  <div className="mt-1 text-[9px] text-muted-ink">Sau 4-6 tuần, cần đo lại để xác nhận.</div>
                </div>
                <div className="mt-auto rounded-xl bg-surface p-3 text-[11px] leading-5 text-slate-ink">
                  <span className="font-semibold text-ink">Gợi ý:</span> làm việc ưu tiên cao trước, sau đó đo
                  lại để kiểm tra tác động.
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-hairline px-2 pt-3 text-[9px] text-muted-ink">
            <span>Nguồn: 75 câu trả lời · 3 nền tảng AI</span>
            <span className="font-mono">Dữ liệu minh họa</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function CaseStudy() {
  return (
    <section
      className="landing-section landing-warm relative overflow-hidden py-20 sm:py-24"
      aria-labelledby="cau-chuyen-title"
    >
      <div
        className="pointer-events-none absolute -right-24 top-10 h-80 w-80 rounded-full bg-brand-soft/60 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-16">
          <Reveal>
            <SectionLabel>Câu chuyện thực tế</SectionLabel>
            <h2
              id="cau-chuyen-title"
              className="mt-4 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[40px]"
            >
              Được nhắc tới nhiều chưa chắc đã được chọn.
            </h2>
            <p className="mt-5 text-sm leading-7 text-slate-ink">{CASE_STUDY.insight}</p>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-hairline px-3 py-2 text-[11px] font-semibold text-slate-ink">
              <Bot className="h-4 w-4 text-brand" aria-hidden="true" />
              Ví dụ thực tế: {CASE_STUDY.brand}
            </div>
          </Reveal>

          <Reveal className="rounded-[26px] border border-hairline-soft bg-surface p-5 sm:p-6" delay={80}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
              <div>
                <div className="text-[13px] font-semibold text-ink">{CASE_STUDY.brand}</div>
                <div className="mt-0.5 text-[11px] text-muted-ink">{CASE_STUDY.category}</div>
              </div>
              <div className="rounded-full bg-canvas px-2.5 py-1 font-mono text-[9px] font-semibold text-muted-ink">
                Báo cáo GEO
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {CASE_STUDY.metrics.map((metric) => (
                <div key={metric.label} className="rounded-xl bg-canvas p-3">
                  <div className="text-[9px] font-semibold uppercase leading-4 tracking-[0.06em] text-muted-ink">
                    {metric.label}
                  </div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
                    {metric.value}
                    <span className="ml-0.5 text-[10px] font-medium text-muted-ink">{metric.suffix}</span>
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-4 text-[11px] leading-5 text-muted-ink">{CASE_STUDY.note}</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function Products() {
  return (
    <section id="dich-vu" className="landing-section bg-surface py-20 sm:py-24" aria-labelledby="dich-vu-title">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Reveal className="max-w-2xl">
          <SectionLabel>Sản phẩm</SectionLabel>
          <h2
            id="dich-vu-title"
            className="mt-4 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[40px]"
          >
            Hệ sinh thái sản phẩm AI của Agentee.
          </h2>
          <p className="mt-5 text-sm leading-7 text-slate-ink">
            Bốn sản phẩm đang vận hành thực tế, cùng chạy trên nền tảng Agentee AI OS:
            quản trị doanh nghiệp, tuyển dụng, kết nối sự kiện và quản lý dự án.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRODUCTS.map((product, index) => {
            const Icon = PRODUCT_ICONS[product.id] ?? Sparkles;
            return (
              <Reveal key={product.id} className="h-full" delay={index * 70}>
                <article className="flex h-full flex-col rounded-[22px] border border-hairline-soft bg-canvas p-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="mt-5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-ink">
                    {product.category}
                  </div>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight text-ink">{product.title}</h3>
                  <p className="mt-1.5 text-[12px] font-semibold text-brand">{product.tagline}</p>
                  <p className="mt-3 text-[13px] leading-6 text-slate-ink">{product.body}</p>
                  <a
                    href={product.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-auto inline-flex items-center gap-1.5 pt-5 text-[11px] font-semibold text-brand hover:underline"
                  >
                    Khám phá sản phẩm
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                </article>
              </Reveal>
            );
          })}
        </div>

        <Reveal className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2" delay={120}>
          <p className="text-[13px] text-slate-ink">Chưa biết sản phẩm nào phù hợp?</p>
          <a
            href={`mailto:${CONTACT.email}`}
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-brand hover:underline"
          >
            Trao đổi với Twendee
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <span className="text-hairline" aria-hidden="true">·</span>
          <a
            href={PRODUCT_ECOSYSTEM_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-brand hover:underline"
          >
            Xem hệ sinh thái Agentee
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </Reveal>
      </div>
    </section>
  );
}

function TeamPhoto({ member }: { member: (typeof TEAM)[number] }) {
  const [failed, setFailed] = useState(false);

  if (!member.photo || failed) {
    return (
      <div
        className="flex aspect-[4/5] w-full items-center justify-center rounded-[18px] border border-white/10 bg-gradient-to-br from-brand-soft to-teal-light"
        aria-hidden="true"
      >
        <span className="font-mono text-xl font-semibold tracking-[0.08em] text-brand sm:text-2xl">
          {member.initials}
        </span>
      </div>
    );
  }

  return (
    <img
      src={member.photo}
      alt={`${member.name}, ${member.role}`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="aspect-[4/5] w-full rounded-[18px] object-cover object-top"
    />
  );
}

function AboutUs() {
  return (
    <section
      id="ve-chung-toi"
      className="landing-section landing-warm relative overflow-hidden py-20 text-ink sm:py-24"
      aria-labelledby="ve-chung-toi-title"
    >
      <div className="pointer-events-none absolute -right-24 top-10 h-80 w-80 rounded-full bg-brand-soft/70 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <Reveal>
            <SectionLabel>Về chúng tôi</SectionLabel>
            <h2
              id="ve-chung-toi-title"
              className="mt-4 max-w-[500px] text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[40px]"
            >
              Những người đang xây GEOSpot.
            </h2>
            <p className="mt-5 max-w-[500px] text-sm leading-7 text-slate-ink">
              GEOSpot là sản phẩm của Twendee Software. Chúng tôi làm công cụ này để đội marketing
              Việt Nam có cùng một cách đo và nói về hiển thị trên AI.
            </p>

            <div className="mt-7 space-y-3">
              {VALUES.map((value) => (
                <div key={value} className="flex items-start gap-2.5 text-[13px] leading-6 text-slate-ink">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  {value}
                </div>
              ))}
            </div>

            <a
              href={CONTACT.website}
              target="_blank"
              rel="noreferrer"
              className="mt-8 inline-flex items-center gap-2 text-[12px] font-semibold text-brand hover:underline"
            >
              Twendee Software
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </Reveal>

          <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TEAM.map((member, index) => (
              <Reveal key={member.name} className="h-full" delay={index * 70}>
                <article className="flex h-full flex-row items-start gap-3 rounded-[22px] border border-hairline-soft bg-canvas p-3 shadow-card sm:flex-col sm:items-stretch sm:gap-0">
                <div className="w-20 shrink-0 sm:w-full">
                  <TeamPhoto member={member} />
                </div>
                <div className="flex flex-1 flex-col px-0 pb-0 pt-0 sm:px-1 sm:pb-1 sm:pt-4">
                  <div className="text-[13px] font-semibold text-ink">{member.name}</div>
                  <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-brand">
                    {member.role}
                  </div>
                  <p className="mt-2 text-[12px] leading-5 text-slate-ink">{member.bio}</p>
                  <div className="mt-auto hidden items-center justify-between border-t border-hairline-soft pt-3 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-ink sm:flex">
                    <span>Twendee</span>
                    {member.linkedin && (
                      <a
                        href={member.linkedin}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-brand/80 transition-colors hover:bg-surface hover:text-brand"
                        aria-label={`LinkedIn của ${member.name}`}
                      >
                        <Linkedin className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section className="landing-section landing-warm py-20 sm:py-24" aria-labelledby="faq-title">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
        <Reveal>
          <SectionLabel>Hỏi đáp</SectionLabel>
          <h2
            id="faq-title"
            className="mt-4 text-3xl font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[40px]"
          >
            Những điều bạn có thể đang thắc mắc.
          </h2>
          <p className="mt-5 text-sm leading-7 text-slate-ink">
            Nếu câu trả lời chưa đủ, gửi email cho đội ngũ GEOSpot. Chúng tôi sẽ trả lời thẳng vào vấn đề
            của doanh nghiệp bạn.
          </p>
          <a
            href={`mailto:${CONTACT.email}`}
            className="mt-5 inline-flex items-center gap-2 text-[13px] font-semibold text-brand hover:underline"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            {CONTACT.email}
          </a>
        </Reveal>

        <Reveal delay={80}>
          {FAQS.map((faq) => (
            <details key={faq.q} className="group border-b border-hairline py-5">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[14px] font-semibold leading-6 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
                {faq.q}
                <ChevronDown
                  className="mt-1 h-4 w-4 shrink-0 text-muted-ink transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-ink">{faq.a}</p>
            </details>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section id="lien-he" className="landing-section landing-warm pb-20 sm:pb-24" aria-labelledby="lien-he-title">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Reveal className="relative overflow-hidden rounded-[32px] bg-brand px-6 py-10 sm:px-10 sm:py-12 lg:px-14">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border border-white/15" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-24 right-16 h-64 w-64 rounded-full border border-white/10" aria-hidden="true" />
          <div className="relative grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-yellow">
                Bắt đầu từ một câu hỏi
              </div>
              <h2
                id="lien-he-title"
                className="mt-3 max-w-[620px] text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-white sm:text-[40px]"
              >
                Bạn đã sẵn sàng biết AI đang nói gì về thương hiệu của mình?
              </h2>
              <p className="mt-4 max-w-[560px] text-sm leading-7 text-white/75">
                Đăng nhập để bắt đầu, hoặc liên hệ đội ngũ GEOSpot để được tư vấn trước khi đo.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col lg:items-stretch">
              <a href={LOGIN_HREF} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-brand-yellow px-5 text-sm font-semibold text-ink transition-colors hover:bg-yellow-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
                Đăng nhập & bắt đầu
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={`mailto:${CONTACT.email}`}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Liên hệ tư vấn
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-hairline bg-surface pb-24 lg:pb-0">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <BrandMark size={34} />
            <div>
              <div className="font-display text-[15px] font-bold tracking-tight text-ink">GEOSpot</div>
              <div className="text-[8px] font-semibold uppercase tracking-[0.16em] text-muted-ink">by Agentee</div>
            </div>
          </div>
          <p className="mt-4 max-w-xs text-[12px] leading-6 text-slate-ink">
            Đo lường mức độ thương hiệu của bạn được nhắc tới và gợi ý trên các nền tảng AI.
          </p>
        </div>

        <div>
          <div className="ui-label">Khám phá</div>
          <div className="mt-3 grid gap-2">
            {NAV_ITEMS.map((item) => (
              <a key={item.href} href={item.href} className="text-[12px] font-medium text-slate-ink hover:text-brand">
                {item.label}
              </a>
            ))}
            <a href="#ve-chung-toi" className="text-[12px] font-medium text-slate-ink hover:text-brand">
              Về chúng tôi
            </a>
          </div>
        </div>

        <div>
          <div className="ui-label">Liên hệ</div>
          <div className="mt-3 grid gap-2 text-[12px] text-slate-ink">
            <a href={`mailto:${CONTACT.email}`} className="inline-flex items-center gap-2 hover:text-brand">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              {CONTACT.email}
            </a>
            <a
              href={CONTACT.website}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 hover:text-brand"
            >
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              twendeesoft.com
            </a>
            <span className="inline-flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {CONTACT.address}
            </span>
          </div>
        </div>
      </div>
      <div className="border-t border-hairline">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 py-4 text-[11px] text-muted-ink sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>© 2026 Twendee Software. GEOSpot là sản phẩm của Twendee Software.</span>
          <span>Made in Vietnam.</span>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <div className="landing-root min-h-screen bg-canvas">
      <StructuredData />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Bỏ qua điều hướng
      </a>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <TrustStrip />
        <ProblemSection />
        <HowItWorks />
        <Benefits />
        <ReportShowcase />
        <CaseStudy />
        <Products />
        <AboutUs />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
      <MobileCta />
    </div>
  );
}
