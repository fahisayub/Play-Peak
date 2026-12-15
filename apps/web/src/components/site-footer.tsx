import Link from 'next/link';
import { AGE_STAGES } from '@playpeak/shared';
import { Container } from '@/components/container';
import { CookieSettingsButton } from '@/components/cookie-settings-button';
import { Logo } from '@/components/logo';

const CATEGORIES = [
  { slug: 'board-games', name: 'Board and card games' },
  { slug: 'puzzles', name: 'Puzzles' },
  { slug: 'building-science', name: 'Building and science' },
  { slug: 'art-pretend-play', name: 'Art and pretend play' },
];
const HELP = [
  { href: '/about', label: 'About' },
  { href: '/shipping-returns', label: 'Shipping and returns' },
  { href: '/contact', label: 'Contact' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
];
const PEAK_HEIGHTS = [10, 14, 18, 22];

const link =
  'flex min-h-11 items-center text-paper no-underline hover:underline focus-visible:outline-yellow';
const heading = 'mb-2 font-heading text-xl font-semibold text-paper';

/** An ink band with a torn-paper top edge (SCREENS.md section 4). Links are at least 44px tall. */
export function SiteFooter() {
  return (
    <footer className="relative mt-28 bg-ink text-paper">
      <svg
        className="absolute inset-x-0 -top-[17px] h-[18px] w-full fill-ink"
        viewBox="0 0 1200 18"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 18V9l70-4 55 7 90-9 60 6 85-7 75 9 100-8 65 5 95-9 80 10 70-6 105 5 60-8 90 7 100-5v16z" />
      </svg>
      <Container className="grid grid-cols-2 gap-x-6 gap-y-8 pb-10 pt-14 md:grid-cols-3 lg:grid-cols-[1.4fr_repeat(3,1fr)] lg:gap-10">
        <div className="col-span-2 md:col-span-3 lg:col-span-1">
          <Logo tone="dark" />
          <p className="mt-3 font-heading text-2xl font-semibold">
            Every age has a <span className="text-yellow">new peak</span>
          </p>
          <p className="mt-2 max-w-[34ch] text-[15px] text-paper/80">
            Toys, puzzles and games, chosen by age and by how many are playing.
          </p>
        </div>
        <nav aria-labelledby="footer-age">
          <h2 id="footer-age" className={heading}>
            Shop by age
          </h2>
          <ul>
            {AGE_STAGES.map((stage, index) => (
              <li key={stage.key}>
                <Link href={`/products?age=${stage.minAge}`} className={`${link} gap-3`}>
                  <span className="grid w-[26px] place-items-center" aria-hidden="true">
                    <svg
                      width="22"
                      height={PEAK_HEIGHTS[index]}
                      viewBox="0 0 22 22"
                      preserveAspectRatio="none"
                    >
                      <path d="M0 22 11 0l11 22z" className="fill-yellow" />
                    </svg>
                  </span>
                  {stage.name} {stage.minAge}+
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="footer-kind">
          <h2 id="footer-kind" className={heading}>
            Shop by kind
          </h2>
          <ul>
            {CATEGORIES.map((category) => (
              <li key={category.slug}>
                <Link href={`/category/${category.slug}`} className={link}>
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-labelledby="footer-help" className="col-span-2 md:col-span-1">
          <h2 id="footer-help" className={heading}>
            Help and information
          </h2>
          <ul className="grid grid-cols-2 md:block">
            {HELP.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={link}>
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <CookieSettingsButton className={`${link} bg-transparent p-0 text-left underline`} />
            </li>
          </ul>
        </nav>
      </Container>
      <Container className="flex flex-col gap-1 border-t border-paper/20 py-6 text-[15px] text-paper/80 md:flex-row md:justify-between">
        <p>This is a demo shop. Nothing is charged or shipped.</p>
        <p>Product names and pictures belong to their makers.</p>
      </Container>
    </footer>
  );
}
