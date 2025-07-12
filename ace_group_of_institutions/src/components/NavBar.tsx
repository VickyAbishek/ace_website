import React from 'react'
import Link from 'next/link'
import Image from 'next/image'

export interface NavLink { label: string; href: string }

export interface NavBarProps {
  logoSrc?: string
  logoAlt?: string
  title?: string
  navLinks?: NavLink[]
  ctaText?: string
  ctaHref?: string
}

const NavBar: React.FC<NavBarProps> = ({
  logoSrc = '/logo.png',
  logoAlt = 'Logo',
  title = 'Company',
  navLinks = [],
  ctaText = 'Contact Us',
  ctaHref = '#',
}) => (
  <nav className="w-full flex items-center justify-between px-8 py-4 bg-white shadow-md fixed top-0 left-0 z-50">
    <Link href="/" className="flex items-center gap-2">
      <div className="relative w-8 h-8 overflow-visible">
        <Image
          src={logoSrc}
          alt={logoAlt}
          fill
          className="dark:invert transform scale-150"
          style={{ objectFit: 'contain' }}
        />
      </div>
      <span className="text-lg font-semibold">
        {title}
      </span>
    </Link>
    <ul className="flex items-center gap-8">
      {navLinks.map(link => (
        <li key={link.href}>
          <Link
            href={link.href}
            className="relative text-gray-700 hover:text-red-600 transition-colors duration-300 after:content-[''] after:absolute after:left-0 after:bottom-[-4px] after:h-[2px] after:w-full after:bg-red-600 after:transform after:scale-x-0 after:origin-center after:transition-transform after:duration-300 hover:after:scale-x-100"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
    <Link
      href={ctaHref}
      className="bg-red-600 text-white px-4 py-2 rounded-[10px] hover:bg-red-700 transition"
    >
      {ctaText}
    </Link>
  </nav>
)

export default NavBar
