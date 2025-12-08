import React from 'react';

export default function NavigationShortcuts() {
  return (
    <footer className="relative bg-slate-800 text-gray-300 pt-12 pb-6 px-4 border-t border-blue-900">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between gap-12">
        {/* Brand & Social */}
        <div className="flex-1 min-w-[250px]">
          <div className="text-2xl font-extrabold mb-2">
            <span className="text-red-400">Ace Group Of Institutions</span>
            {/* <span className="text-blue-400">Group</span>
            <span className="text-blue-400">Of</span>
            <span className="text-blue-400">Institutions</span> */}
          </div>
          <p className="mb-6 text-gray-400 text-base max-w-xs">
            Your trusted partner for international education opportunities and expert guidance for studying abroad.
          </p>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <a
                href="https://www.instagram.com/ace_overseas_education/"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#232b3b] hover:bg-gradient-to-r hover:from-purple-500 hover:to-pink-500 transition rounded-full p-2 group"
                aria-label="ACE Overseas Education Instagram"
              >
                <svg className="w-5 h-5 text-gray-300 group-hover:text-white transition" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                </svg>
              </a>
              <a
                href="https://www.instagram.com/ace_overseas_education/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 text-sm hover:text-blue-400 hover:underline transition"
              >
                ACE Overseas Education
              </a>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="https://www.instagram.com/ace_institutes/"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-[#232b3b] hover:bg-gradient-to-r hover:from-purple-500 hover:to-pink-500 transition rounded-full p-2 group"
                aria-label="ACE Institutes Instagram"
              >
                <svg className="w-5 h-5 text-gray-300 group-hover:text-white transition" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                </svg>
              </a>
              <a
                href="https://www.instagram.com/ace_institutes/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-gray-400 text-sm hover:text-blue-400 hover:underline transition"
              >
                ACE Institutes
              </a>
            </div>
          </div>
        </div>
        {/* Quick Links */}
        <div className="flex-1 min-w-[180px]">
          <h4 className="text-lg font-bold text-white mb-4">Quick Links</h4>
          <ul className="space-y-2">
            <li><a href="#" className="hover:text-blue-400 transition">Home</a></li>
            <li><a href="#" className="hover:text-blue-400 transition">Services</a></li>
            <li><a href="#" className="hover:text-blue-400 transition">Destinations</a></li>
            <li><a href="#" className="hover:text-blue-400 transition">Universities</a></li>
            <li><a href="#" className="hover:text-blue-400 transition">Success Stories</a></li>
          </ul>
        </div>
        {/* Study Destinations */}
        <div className="flex-1 min-w-[180px]">
          <h4 className="text-lg font-bold text-white mb-4">Study Destinations</h4>
          <ul className="space-y-2">
            <li><a href="#" className="hover:text-blue-400 transition">USA</a></li>
            <li><a href="#" className="hover:text-blue-400 transition">United Kingdom</a></li>
            <li><a href="#" className="hover:text-blue-400 transition">Canada</a></li>
            <li><a href="#" className="hover:text-blue-400 transition">Australia</a></li>
            <li><a href="#" className="hover:text-blue-400 transition">Other Countries</a></li>
          </ul>
        </div>
        {/* Contact Us */}
        <div className="flex-1 min-w-[220px]">
          <h4 className="text-lg font-bold text-white mb-4">Contact Us</h4>
          <ul className="space-y-3 text-gray-400 text-base">
            <li className="flex items-start">
              <span className="mr-3 mt-1">
                <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </span>
              Ground Floor, 166, Govindarasu Naicker St, opposite to shanmuga theatre, Kuyavarpalayam, Puducherry, 605013
            </li>
            {/* Location Map */}
            <li className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-blue-400 mr-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-4.5 8-10a8 8 0 10-16 0c0 5.5 8 10 8 10z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <a href="https://maps.app.goo.gl/kS3NG8wSJYc9BSdk6"
                 target="_blank" rel="noopener noreferrer"
                 className="text-gray-400 hover:text-blue-400 hover:underline transition">
                View on Google Maps
              </a>
            </li>
            {/* Phone item */}
            <li className="flex items-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-blue-400 mr-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round"
                  d="M3 5a2 2 0 012-2h3a2 2 0 012 2l.35 2.1a2 2 0 01-.44 2.1l-1.3 1.3a16 16 0 006 6l1.29-1.29a2 2 0 012.1-.44l2.1.35a2 2 0 012 2v3a2 2 0 01-2 2A19.93 19.93 0 013 5z" 
                />
              </svg>
              +91 94888 19301
            </li>
            {/* Email items */}
            <li className="flex items-start">
              <span className="mr-3 mt-1">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8m0 8V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2h14a2 2 0 002-2z" />
                </svg>
              </span>
              <span>info@acegroupofinstitution.com</span>
            </li>
            <li className="flex items-start">
              <span className="mr-3 mt-1">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8m0 8V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2h14a2 2 0 002-2z" />
                </svg>
              </span>
              <span>office@acegroupofinstitution.com</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="max-w-7xl mx-auto mt-8 border-t border-[#232b3b] pt-6 flex flex-col md:flex-row items-center justify-between text-gray-500 text-sm gap-4">
        <span>© 2025 Ace Group Of Institutions. All rights reserved.</span>
        <div className="flex space-x-6">
          <a href="/privacy-policy" className="hover:text-blue-400 transition">Privacy Policy</a>
          <a href="/terms-of-service" className="hover:text-blue-400 transition">Terms of Service</a>
          <a href="/cookies-policy" className="hover:text-blue-400 transition">Cookies Policy</a>
        </div>
      </div>
    </footer>
  );
}
