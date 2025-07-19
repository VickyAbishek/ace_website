import React from 'react'
import Link from 'next/link'
import Image from 'next/image'

const NAV_LINKS = [
  { label: 'Consultancy', href: '/consultancy' },
  { label: 'Training', href: '/courses' },
  { label: 'Universities', href: '/universities' },
]

const LOGO_SRC = '/logo.png'
const LOGO_ALT = 'Logo'
const TITLE = 'Ace Group of Institutions'
const CTA_TEXT = 'Contact Us'
const CTA_HREF = '/Contact'

const NavBar: React.FC = () => (
  <nav className="fixed top-0 left-0 w-full flex items-center justify-between px-8 py-4 bg-red-300 shadow-md z-50">
    {/* Logo/Title */}
    <Link href="/" className="flex items-center gap-2">
      <div className="relative w-8 h-8 overflow-visible">
        <Image
          src={LOGO_SRC}
          alt={LOGO_ALT}
          fill
          className="transform scale-150"
          style={{ objectFit: 'contain' }}
        />
      </div>
      <span className="text-lg font-semibold">
        {TITLE}
      </span>
    </Link>

    {/* Centered Nav Links */}
    <ul className="absolute left-1/2 transform -translate-x-1/2 flex items-center gap-8">
      {NAV_LINKS.map(link => (
        <li key={link.href}>
          <Link
            href={link.href}
            className="relative text-gray-700 hover:text-red-600 transition-colors duration-300
                       after:content-[''] after:absolute after:left-0 after:bottom-[-4px]
                       after:h-[2px] after:w-full after:bg-red-600
                       after:transform after:scale-x-0 after:origin-center
                       after:transition-transform after:duration-300
                       hover:after:scale-x-100"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>

    {/* CTA Button */}
    <Link
      href={CTA_HREF}
      className="bg-red-600 text-white px-4 py-2 rounded-[10px] hover:bg-red-700 transition"
    >
      {CTA_TEXT}
    </Link>
  </nav>
)

export default NavBar
