import { BrandSymbol } from './BrandSymbol';

export function BizConnectLogo({ inverse = false }: { inverse?: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-2.5">
      <BrandSymbol />
      <span
        className={`text-lg font-bold tracking-tight transition-colors ${inverse ? 'text-white' : 'text-slate-900 group-hover:text-green-700'}`}
      >
        BizConnect
      </span>
    </span>
  );
}
