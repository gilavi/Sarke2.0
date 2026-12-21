import { useNavigate } from 'react-router-dom';
import { Rocket, ArrowRight } from 'lucide-react';
import { usePdfUsage } from '@/lib/usePdfUsage';
import { routes } from '@/app/routes';

/** Activation reminder without usage quotas. Hidden for active packages. */
export function ProBanner() {
  const navigate = useNavigate();
  const { data: usage } = usePdfUsage();

  if (!usage || usage.status === 'active') return null;

  const { status } = usage;
  const expired = status === 'expired';

  const copy = expired
    ? { title: 'გამოწერა ამოიწურა', sub: 'განაახლეთ Pro წვდომა შეუზღუდავი PDF-ისთვის', cta: 'აქტივაცია ₾24.99 / 30 დღე' }
    : { title: 'Hubble Pro', sub: 'შეუზღუდავი მუშაობა — ₾24.99 / 30 კალენდარული დღე', cta: 'განახლება' };

  return (
    <button
      type="button"
      onClick={() => navigate(routes.subscribe.index)}
      aria-label={copy.title}
      className="flex w-full items-center gap-4 rounded-xl p-4 text-left text-white transition-transform hover:scale-[1.01]"
      style={{ background: 'linear-gradient(135deg, #FF7A47 0%, #E84709 100%)' }}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20">
        <Rocket className="h-5 w-5 text-white" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="block text-sm font-bold">{copy.title}</span>
        </span>
        <span className="mt-1 block text-[12px] leading-snug text-white/85">{copy.sub}</span>
      </span>

      <span className="flex shrink-0 items-center gap-1 rounded-full bg-white px-4 py-1.5 text-[12px] font-bold text-[#E84709]">
        {copy.cta} <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}
