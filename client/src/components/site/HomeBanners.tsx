import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";

const SLIDE_DURATION = 4 * 60 * 1000;

export function HomeBanners() {
  const { data: banners = [] } = trpc.site.banners.useQuery(undefined, { staleTime: 30_000 });
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const count = banners.length;
  const position = count ? index % count : 0;
  const banner = banners[position];

  useEffect(() => {
    if (count < 2 || paused || hovered || focused) return;
    const timer = window.setTimeout(() => setIndex((position + 1) % count), SLIDE_DURATION);
    return () => window.clearTimeout(timer);
  }, [count, focused, hovered, paused, position]);

  return (
    <aside className="np-advertise container" aria-label="Publicité et partenariats">
      {banner ? (
        <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
          <div
            aria-live={paused ? "polite" : "off"}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          >
            {banner.href
              ? <a className="np-banner-slide" href={banner.href} aria-label={`Ouvrir le lien de la bannière ${position + 1}`}><img src={banner.image} alt="" /></a>
              : <div className="np-banner-slide"><img src={banner.image} alt={`Bannière publicitaire ${position + 1}`} /></div>}
          </div>
          {count > 1 && (
            <div className="np-banner-controls">
              <button type="button" aria-label="Bannière précédente" onClick={() => setIndex((position + count - 1) % count)}><ChevronLeft size={18} /></button>
              <span>{position + 1} / {count}</span>
              <button type="button" aria-label="Bannière suivante" onClick={() => setIndex((position + 1) % count)}><ChevronRight size={18} /></button>
              <button type="button" aria-label={paused ? "Lancer le défilement" : "Mettre en pause"} onClick={() => setPaused(!paused)}>
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
            </div>
          )}
        </div>
      ) : (
        <Link className="np-advertise-banner" href="/contact">
          <span className="np-advertise-title">Annoncez sur Cité d’Impact</span>
          <span className="np-advertise-cta">Contacter la rédaction <ArrowRight size={16} aria-hidden="true" /></span>
        </Link>
      )}
    </aside>
  );
}

