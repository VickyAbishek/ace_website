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
          <div className="flex space-x-3">
            <a href="#" className="bg-[#232b3b] hover:bg-blue-500 transition rounded-full p-2">
              <svg className="w-5 h-5 text-gray-300" fill="currentColor" viewBox="0 0 24 24">
                <path d="M22 12c0-5.522-4.477-10-10-10S2 6.478 2 12c0 4.991 3.657 9.128 8.438 9.877v-6.987h-2.54v-2.89h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.242 0-1.632.771-1.632 1.562v1.875h2.773l-.443 2.89h-2.33v6.987C18.343 21.128 22 16.991 22 12"/>
              </svg>
            </a>
            <a href="#" className="bg-[#232b3b] hover:bg-blue-500 transition rounded-full p-2">
              <svg className="w-5 h-5 text-gray-300" fill="currentColor" viewBox="0 0 24 24">
                <path d="M23 3a10.9 10.9 0 01-3.14 1.53A4.48 4.48 0 0022.4 1.64a9.1 9.1 0 01-2.88 1.1A4.48 4.48 0 0016.5 0c-2.5 0-4.5 2.01-4.5 4.5 0 .35.04.7.11 1.03C7.69 5.4 4.07 3.6 1.64 1.16c-.38.65-.6 1.4-.6 2.2 0 1.52.77 2.86 1.94 3.65A4.48 4.48 0 01.96 6.1v.06c0 2.13 1.52 3.91 3.54 4.31-.37.1-.76.16-1.16.16-.28 0-.55-.03-.81-.08.56 1.74 2.18 3.01 4.1 3.05A9.05 9.05 0 010 19.54a12.8 12.8 0 006.95 2.03c8.34 0 12.9-6.91 12.9-12.9 0-.2 0-.39-.01-.58A9.22 9.22 0 0023 3z"/>
              </svg>
            </a>
            <a href="#" className="bg-[#232b3b] hover:bg-blue-500 transition rounded-full p-2">
              <svg className="w-5 h-5 text-gray-300" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 1.366.062 2.633.334 3.608 1.308.974.974 1.246 2.242 1.308 3.608.058 1.266.07 1.646.07 4.85s-.012 3.584-.07 4.85c-.062 1.366-.334 2.633-1.308 3.608-.974.974-2.242 1.246-3.608 1.308-1.266.058-1.646.07-4.85.07s-3.584-.012-4.85-.07c-1.366-.062-2.633-.334-3.608-1.308-.974-.974-1.246-2.242-1.308-3.608C2.175 15.647 2.163 15.267 2.163 12s.012-3.584.07-4.85c.062-1.366.334-2.633 1.308-3.608.974-.974 2.242-1.246 3.608-1.308C8.416 2.175 8.796 2.163 12 2.163zm0-2.163C8.741 0 8.332.013 7.052.072 5.771.13 4.633.387 3.678 1.342c-.955.955-1.212 2.093-1.27 3.374C2.013 8.332 2 8.741 2 12c0 3.259.013 3.668.072 4.948.058 1.281.315 2.419 1.27 3.374.955.955 2.093 1.212 3.374 1.27C8.332 23.987 8.741 24 12 24s3.668-.013 4.948-.072c1.281-.058 2.419-.315 3.374-1.27.955-.955 1.212-2.093 1.27-3.374.059-1.28.072-1.689.072-4.948 0-3.259-.013-3.668-.072-4.948-.058-1.281-.315-2.419-1.27-3.374-.955-.955-2.093-1.212-3.374-1.27C15.668.013 15.259 0 12 0z"/>
              <circle cx="12" cy="12" r="3.5"/>
              </svg>
            </a>
            <a href="#" className="bg-[#232b3b] hover:bg-blue-500 transition rounded-full p-2">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8m0 8V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2h14a2 2 0 002-2z" />
              </svg>
            </a>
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
              View on Google Maps |
              <a href="https://your-google-maps-link.here"
                 target="_blank" rel="noopener noreferrer"
                 className="text-blue-400 hover:underline transition leading-none">
                  Link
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
            {/* Email item */}
            <li className="flex items-start">
              <span className="mr-3 mt-1">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8m0 8V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2h14a2 2 0 002-2z" />
                </svg>
              </span>
              info@acegroupofinstituion.com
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
