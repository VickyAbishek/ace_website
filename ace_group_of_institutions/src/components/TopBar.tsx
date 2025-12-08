'use client'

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
const COMPANY_NAME = 'Ace Group of Institution'
const CTA_TEXT = 'Contact Us'
const CTA_HREF = '/#contact'

const TopBar: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <nav className="fixed top-0 left-0 w-full z-50 bg-pink-50/95 backdrop-filter backdrop-blur-sm border-b border-pink-100 shadow-sm">
      <div className="max-w-7xl mx-auto flex items-center justify-between px-4 md:px-6 lg:px-12 py-3 md:py-4">
        {/* Logo & Company Name - Left */}
        <Link href="/" className="flex items-center gap-2 md:gap-3 relative md:left-[-10%] left-0">
          <div className="relative w-6 h-6 md:w-8 md:h-8 overflow-visible flex-shrink-0">
            <Image
              src={LOGO_SRC}
              alt={LOGO_ALT}
              fill
              className="transform scale-150"
              style={{ objectFit: 'contain' }}
            />
          </div>
          <span className="text-base md:text-xl lg:text-2xl font-bold text-rose-600 whitespace-nowrap">
            {COMPANY_NAME}
          </span>
        </Link>

        {/* Hamburger for mobile */}
        <button
          className="md:hidden ml-auto text-gray-700 p-2"
          aria-label="Toggle menu"
          onClick={() => setMenuOpen(v => !v)}
        >
          {menuOpen ? (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
            </svg>
          )}
        </button>

        {/* Desktop Nav Links - Center */}
        <ul className="hidden md:flex items-center gap-8 absolute left-1/2 transform -translate-x-1/2">
          {NAV_LINKS.map(link => (
            <li key={link.href}>
              <Link
                href={link.href}
                className="text-gray-700 font-medium hover:text-rose-600 transition-colors duration-200
                  relative after:content-[''] after:absolute after:left-0 after:bottom-[-4px]
                  after:h-[2px] after:w-full after:bg-rose-600
                  after:transform after:scale-x-0 after:origin-center
                  after:transition-transform after:duration-200
                  hover:after:scale-x-100"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Desktop CTA - Right */}
        <div className="hidden md:block">
          <Link
            href={CTA_HREF}
            className="bg-gradient-to-r from-rose-500 to-pink-500 text-white font-semibold px-6 py-2.5 rounded-full shadow-md hover:shadow-lg hover:from-rose-600 hover:to-pink-600 transition-all duration-300"
          >
            {CTA_TEXT}
          </Link>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {menuOpen && (
        <div className="md:hidden bg-white shadow-lg py-4 px-4 animate-fadeDown border-t border-pink-100">
          <ul className="flex flex-col gap-2">
            {NAV_LINKS.map(link => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="block text-gray-700 font-medium px-3 py-2 rounded hover:bg-pink-50 hover:text-rose-600 transition"
                  onClick={() => setMenuOpen(false)}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href={CTA_HREF}
                className="block bg-gradient-to-r from-rose-500 to-pink-500 text-white font-semibold px-6 py-2.5 rounded-full shadow-md hover:shadow-lg text-center transition-all duration-300"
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

export default TopBar
