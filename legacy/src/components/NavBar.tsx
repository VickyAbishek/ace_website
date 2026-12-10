import React, { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'

const NAV_LINKS = [
  { label: 'Consultancy', href: '/consultancy' },
  { label: 'Training', href: '/courses' },
  { label: 'Universities', href: '/universities' },
]

const LOGO_SRC = '/logo.svg'
const LOGO_ALT = 'Logo'
const TITLE = 'Ace Group of Institutions'
const CTA_TEXT = 'Contact Us'
const CTA_HREF = '/Contact'

const NavBar: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <nav className="fixed top-0 left-0 w-full z-50 bg-white/20 backdrop-filter backdrop-blur-xl border-b border-white/30 shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
      <div className="max-w-6xl mx-auto flex items-center justify-between px-4 md:px-8 py-4">
        {/* Logo/Title - always left aligned */}
        <Link href="/" className="flex items-center gap-4 ml-[-44]">
          <div className="relative w-10 h-10 overflow-visible">
            <Image
              src={LOGO_SRC}
              alt={LOGO_ALT}
              fill
              className="transform scale-150"
              style={{ objectFit: 'contain' }}
            />
          </div>
          <span className="text-2xl font-semibold text-gray-800">
            {TITLE}
          </span>
        </Link>

        {/* Hamburger for mobile */}
        <button
          className="md:hidden ml-auto text-gray-700 p-2"
          aria-label="Toggle menu"
          onClick={() => setMenuOpen(v => !v)}
        >
          {menuOpen ? (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
            </svg>
          )}
        </button>

        {/* Desktop Nav Links */}
        <ul className="hidden md:flex items-center gap-8 absolute left-1/2 transform -translate-x-1/2">
          {NAV_LINKS.map(link => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="relative text-black font-medium hover:text-gray-900 transition-colors duration-300
                  after:content-[''] after:absolute after:left-0 after:bottom-[-4px]
                  after:h-[2px] after:w-full after:bg-pink-600
                  after:transform after:scale-x-0 after:origin-center
                  after:transition-transform after:duration-300
                  hover:after:scale-x-100"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        {/* Desktop CTA */}
        <div className="hidden md:block">
          <Link
            href={CTA_HREF}
            className="bg-gradient-to-r from-red-600 to-red-500 text-white font-bold px-6 py-2 rounded-full shadow-md hover:shadow-lg hover:shadow-pink-200/30 hover:scale-105 transition-all duration-300"
          >
            {CTA_TEXT}
          </Link>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {menuOpen && (
        <div className="md:hidden bg-white shadow-lg rounded-b-lg py-4 px-4 animate-fadeDown">
          <ul className="flex flex-col gap-4">
            {NAV_LINKS.map(link => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="block text-gray-800 font-medium px-2 py-2 rounded hover:bg-gray-100 transition"
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href={CTA_HREF}
                className="block bg-gradient-to-r from-red-600 to-red-500 text-white font-bold px-6 py-2 rounded-full shadow-md hover:shadow-lg hover:scale-105 transition-all duration-300 text-center"
                onClick={() => setMenuOpen(false)}
              >
                {CTA_TEXT}
              </Link>
            </li>
          </ul>
        </div>
      )}
    </nav>
  )
}

export default NavBar
