'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type Item = { href: string; label: string; count?: number };

const STAFF: Item[] = [
  { href: '/t', label: 'Dashboard' },
  { href: '/t/questions', label: 'Question bank' },
  { href: '/t/questions/import', label: 'Import questions' },
  { href: '/t/tests', label: 'Tests' },
  { href: '/t/results', label: 'Results' },
  { href: '/t/batches', label: 'Batch reports' },
];

function NavLink({ item, active }: { item: Item; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={
        'flex min-h-10 items-center gap-2.5 rounded-[8px] px-3 font-medium whitespace-nowrap text-on-navy no-underline ' +
        'hover:bg-navy-2 hover:text-white aria-[current=page]:bg-navy-2 aria-[current=page]:text-white ' +
        'aria-[current=page]:shadow-[inset_3px_0_0_var(--ace-brand)]'
      }
    >
      {item.label}
      {item.count ? (
        <>
          <span
            aria-hidden="true"
            className="ml-auto rounded-full bg-brand-700 px-[7px] text-[11px] font-semibold text-white"
          >
            {item.count}
          </span>
          <span className="sr-only">({item.count} waiting)</span>
        </>
      ) : null}
    </Link>
  );
}

export function StaffNav({ isAdmin, pendingCount }: { isAdmin: boolean; pendingCount: number }) {
  const pathname = usePathname();
  const matches = (href: string) =>
    href === '/t' || href === '/a' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  // The closest match wins, so /t/questions/import lights "Import questions" and not "Question bank" too.
  const all = [
    ...STAFF,
    { href: '/a' },
    { href: '/a/people' },
    { href: '/a/batches' },
    { href: '/a/taxonomy' },
    { href: '/a/audit' },
  ];
  const activeHref = all
    .filter((i) => matches(i.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const isActive = (href: string) => href === activeHref;

  const admin: Item[] = [
    { href: '/a/people', label: 'People', count: pendingCount },
    { href: '/a/batches', label: 'Batches' },
    { href: '/a/taxonomy', label: 'Categories & topics' },
    { href: '/a/audit', label: 'Audit log' },
  ];

  return (
    <nav
      aria-label="Staff"
      className="flex gap-0.5 overflow-x-auto border-b border-line bg-ink p-2 md:flex-col md:border-r md:border-b-0 md:border-ink md:px-2.5 md:py-3.5"
    >
      {(isAdmin ? [{ href: '/a', label: 'Dashboard' }, ...STAFF.slice(1)] : STAFF).map((item) => (
        <NavLink key={item.href} item={item} active={isActive(item.href)} />
      ))}
      {isAdmin ? (
        <>
          <div className="mx-3 mt-4 mb-1.5 hidden text-[11.5px] font-semibold text-on-navy md:block">
            Admin
          </div>
          {admin.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(item.href)} />
          ))}
        </>
      ) : null}
    </nav>
  );
}
