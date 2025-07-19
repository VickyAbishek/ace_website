'use client'
import React, { useState, useMemo } from 'react'
import NavBar from './NavBar'
import universitiesData from '../data/universities.json'
import ContactForm from './ContactForm'
import NavigationShortcuts from './NavigationShortcuts'

// Static color arrays (outside component)
const cardColors = [
  'bg-green-600', 
  'bg-pink-500', 
  'bg-orange-500',
  'bg-blue-500',  
  'bg-purple-500',
  'bg-blue-700'
]
const dotColors = [
  'bg-green-500',
  'bg-pink-400',
  'bg-orange-400',
  'bg-blue-400',
  'bg-purple-400',
  'bg-blue-800'
]

// Array of title gradients
const titleGradients = [
  'from-green-600 to-green-800',
  'from-pink-500 to-purple-600',
  'from-orange-500 to-red-600',
  'from-blue-500 to-blue-700',
  'from-purple-500 to-purple-700',
  'from-blue-600 to-indigo-700'
]

// Helper for country color and icon
const countryStyles: Record<string, { bg: string; dot: string }> = {
  USA:      { bg: 'bg-green-400', dot: 'bg-green-500' },
  UK:       { bg: 'bg-red-400',   dot: 'bg-pink-500' },
  Canada:   { bg: 'bg-orange-400',dot: 'bg-orange-500' },
  Australia:{ bg: 'bg-blue-500',  dot: 'bg-blue-600' },
  Germany:  { bg: 'bg-purple-400',dot: 'bg-purple-500' },
  France:   { bg: 'bg-pink-400',  dot: 'bg-pink-500' },
  Singapore:{ bg: 'bg-orange-500',dot: 'bg-orange-600' },
  'New Zealand': { bg: 'bg-blue-500', dot: 'bg-blue-700' },
  // fallback
  default:  { bg: 'bg-gray-400',  dot: 'bg-gray-500' }
}

export default function UniversitiesGrid() {
  const [search, setSearch] = useState('')
  const [country, setCountry] = useState('ALL')
  const [view, setView] = useState<'grid' | 'list'>('grid')

  // Move country generation inside the component as a useMemo hook
  const countries = useMemo(() => {
    // Count universities by country
    const countryCount: Record<string, number> = {};
    universitiesData.forEach(uni => {
      countryCount[uni.country] = (countryCount[uni.country] || 0) + 1;
    });
    
    // Create country objects with flags
    const countryFlags: Record<string, string> = {
      "USA": "🇺🇸", "UK": "🇬🇧", "Canada": "🇨🇦", "Australia": "🇦🇺", 
      "Germany": "🇩🇪", "France": "🇫🇷", "Singapore": "🇸🇬", "New Zealand": "🇳🇿",
      "India": "🇮🇳", "China": "🇨🇳", "Japan": "🇯🇵", "South Korea": "🇰🇷",
      "Malaysia": "🇲🇾", "UAE": "🇦🇪", "Russia": "🇷🇺", "Spain": "🇪🇸",
      "Italy": "🇮🇹", "Netherlands": "🇳🇱", "Sweden": "🇸🇪", "Switzerland": "🇨🇭"
    };
    
    // Create country list with All Countries option first
    return [
      { name: "All Countries", code: "ALL", flag: "🌐", count: universitiesData.length },
      ...Object.entries(countryCount).map(([name, count]) => ({
        name,
        code: name,
        flag: countryFlags[name] || "🏳️",
        count
      })).sort((a, b) => b.count - a.count) // Sort by count descending
    ];
  }, []);

  const filteredUniversities = universitiesData.filter(u =>
    (country === 'ALL' || u.country === country) &&
    (u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.country.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <div className="min-h-screen bg-gray-50">
      <NavBar />
      {/* Hero/Intro Section */}
      <section className="w-full bg-gradient-to-br from-blue-400 via-red-300 to-gray-400  py-16 px-2 sm:px-0 flex flex-col items-center justify-center rounded-b-2xl mb-8 mt-12">
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white text-center mb-4">
          Explore Our Supported <span className="text-blue-700">Colleges Globally</span>
        </h1>
        <p className="text-lg sm:text-xl text-white/90 text-center mb-8 max-w-2xl">
          Discover world-class universities and shape your future with expert guidance
        </p>
        <div className="flex flex-col sm:flex-row gap-6 items-center justify-center text-white/90 text-lg">
          <span className="flex items-center gap-2">
            🎓 <span className="font-bold">500+</span> Universities
          </span>
          <span className="flex items-center gap-2">
            👥 <span className="font-bold">50+</span> Countries
          </span>
          <span className="flex items-center gap-2">
            📖 <span className="font-bold">1000+</span> Courses
          </span>
        </div>
      </section>
      {/* Search and Filters */}
      <section className="w-full max-w-6xl mx-auto px-2 sm:px-0 mt-[-40px]">
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-white rounded-xl shadow p-4">
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search college name or location..."
            className="flex-1 border border-gray-200 rounded-lg px-4 py-2 text-gray-700"
          />
          <select
            className="border border-gray-200 rounded-lg px-4 py-2"
            value={country}
            onChange={e => setCountry(e.target.value)}
          >
            {countries.map(c => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              className={`px-4 py-2 rounded-lg font-semibold border ${view === 'grid' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900 border-gray-200'}`}
              onClick={() => setView('grid')}
            >
              <span className="inline-block align-middle mr-1">▦</span> Grid View
            </button>
            <button
              className={`px-4 py-2 rounded-lg font-semibold border ${view === 'list' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900 border-gray-200'}`}
              onClick={() => setView('list')}
            >
              <span className="inline-block align-middle mr-1">≡</span> List View
            </button>
          </div>
        </div>
        {/* Country Filter Buttons */}
        <div className="flex flex-wrap gap-2 mt-6">
          {countries.map(c => (
            <button
              key={c.code}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border font-semibold ${country === c.code ? 'bg-gradient-to-r from-blue-600 to-purple-500 text-white' : 'bg-white text-gray-900 border-gray-200'}`}
              onClick={() => setCountry(c.code)}
            >
              <span>{c.flag}</span>
              <span>{c.name}</span>
              {c.code !== 'ALL' && (
                <span className="text-xs text-gray-500">{c.count} colleges</span>
              )}
            </button>
          ))}
        </div>
      </section>
      {/* Universities List */}
      <section className="w-full max-w-6xl mx-auto px-2 sm:px-0 mt-10">
        <h2 className="text-2xl font-bold mb-4">All Universities</h2>
        <div className="mb-4 text-gray-600">{filteredUniversities.length} universities found</div>
        
        {view === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {filteredUniversities.map((u, idx) => {
              const colorIdx = idx % cardColors.length
              const bgColor = cardColors[colorIdx]
              const dotColor = dotColors[colorIdx]
              // Gradient backgrounds matching icon color
              const gradients = [
                'from-green-50 to-green-100',
                'from-pink-50 to-pink-100',
                'from-orange-50 to-orange-100',
                'from-blue-50 to-blue-100',
                'from-purple-50 to-purple-100',
                'from-blue-100 to-blue-200'
              ]
              const gradient = gradients[colorIdx]
              // Text gradient for title
              const titleGradient = titleGradients[colorIdx]
              // Get first valid alphabet for icon text
              const match = u.name.match(/[A-Za-z]/)
              const iconText = match ? match[0].toUpperCase() : '?'
              return (
                <div
                  key={idx}
                  className={`group bg-white rounded-2xl shadow p-6 flex flex-col gap-4 items-start relative transition-transform duration-300 hover:rotate-[2deg] hover:scale-105 hover:shadow-2xl hover:bg-gradient-to-br hover:${gradient}`}
                  style={{ perspective: '600px' }}
                >
                  {/* Colored Rectangle with Initial */}
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white text-2xl font-bold ${bgColor} shadow-lg`}>
                    {iconText}
                  </div>
                  {/* Animated Dots top right */}
                  <div className="absolute top-6 right-6 flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-pink-400 inline-block transition-all duration-300 group-hover:animate-bounce"></span>
                    <span className="w-2 h-2 rounded-full bg-blue-400 inline-block transition-all duration-300 group-hover:animate-pulse"></span>
                    <span className="w-2 h-2 rounded-full bg-purple-400 inline-block transition-all duration-300 group-hover:animate-bounce"></span>
                  </div>
                  {/* University Name with gradient text on hover */}
                  <div className="font-bold text-lg text-gray-900 mt-2 transition-colors duration-300 group-hover:bg-gradient-to-r group-hover:bg-clip-text group-hover:text-transparent group-hover:from-red-600 group-hover:via-blue-500 group-hover:to-purple-500">
                    {u.name}
                  </div>
                  {/* Country */}
                  <div className="flex items-center gap-2 mt-2">
                    <span className={`w-3 h-3 rounded-full ${dotColor}`}></span>
                    <span className="uppercase text-sm font-semibold text-gray-700">{u.country}</span>
                  </div>
                  {/* Corner decoration – ¼ circle */}
                  <span
                    className="absolute right-0 bottom-0 w-8 h-8 rounded-tl-3xl bg-purple-100 transition-all duration-100 group-hover:w-10 group-hover:h-10"
                  />
                </div>
              )
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {filteredUniversities.map((u, idx) => {
              const colorIdx = idx % cardColors.length
              const bgColor = cardColors[colorIdx]
              const dotColor = dotColors[colorIdx]
              // Get first valid alphabet for icon text
              const match = u.name.match(/[A-Za-z]/)
              const iconText = match ? match[0].toUpperCase() : '?'
              
              // Get country style
              const countryStyle = countryStyles[u.country] || countryStyles.default
              
              // Gradient backgrounds matching icon color for hover effects
              const gradients = [
                'from-green-50 to-green-100',
                'from-pink-50 to-pink-100',
                'from-orange-50 to-orange-100',
                'from-blue-50 to-blue-100',
                'from-purple-50 to-purple-100',
                'from-blue-100 to-blue-200'
              ]
              const gradient = gradients[colorIdx]
              
              // Text gradient for title
              const titleGradient = titleGradients[colorIdx]
              
              return (
                <div
                  key={idx}
                  className={`group bg-white rounded-xl shadow-sm p-6 py-7 flex items-center justify-between relative transition-all duration-300 hover:scale-[1.03] hover:shadow-lg hover:bg-gradient-to-br hover:${gradient}`}
                  style={{ perspective: '600px' }}
                >
                  <div className="flex items-center gap-6">
                    {/* Colored Rectangle with Initial */}
                    <div className={`w-14 h-14 rounded-lg flex items-center justify-center text-white text-xl font-bold ${bgColor} shadow-lg transition-transform duration-300 group-hover:rotate-[8deg] transform`}>
                      {iconText}
                    </div>
                    
                    <div className="space-y-2">
                      {/* University Name with gradient text on hover */}
                      <div className="font-bold text-lg text-gray-900 transition-colors duration-300 group-hover:bg-gradient-to-r group-hover:bg-clip-text group-hover:text-transparent group-hover:from-blue-600 group-hover:to-purple-500">
                        {u.name}
                      </div>
                      {/* Country */}
                      <div className="flex items-center gap-2">
                        <span className={`w-3 h-3 rounded-full ${countryStyle.dot}`}></span>
                        <span className="uppercase text-sm text-gray-700">{u.country}</span>
                      </div>
                    </div>
                  </div>
                  
                  {/* Animated Dots on the right side */}
                  <div className="flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-pink-400 inline-block transition-all duration-300 group-hover:animate-bounce"></span>
                    <span className="w-2 h-2 rounded-full bg-blue-400 inline-block transition-all duration-300 group-hover:animate-pulse"></span>
                    <span className="w-2 h-2 rounded-full bg-purple-400 inline-block transition-all duration-300 group-hover:animate-bounce"></span>
                  </div>
                  
                  {/* Corner decoration – ¼ circle */}
                  <span
                    className="absolute right-0 bottom-0 w-6 h-6 rounded-tl-3xl bg-purple-100 transition-all duration-100 group-hover:w-8 group-hover:h-8"
                  />
                </div>
              )
            })}
          </div>
        )}
      </section>
      {/* Success Stories Section */}
      <section className="w-full bg-[#f6f6fb] py-16 px-2 sm:px-0 flex flex-col items-center justify-center">
        <h2 className="text-4xl font-extrabold text-purple-700 text-center mb-2">Success Stories</h2>
        <p className="text-lg text-gray-700 text-center mb-10">
          Students who chose these universities with our guidance
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 max-w-6xl w-full">
          {/* Card 1 */}
          <div className="bg-white rounded-xl shadow p-6 flex flex-col gap-4 items-start">
            <div className="flex items-center gap-2 text-blue-500 text-2xl">
              <span>❝</span>
              <div className="flex gap-1 text-yellow-400 text-xl">
                {[...Array(5)].map((_, i) => (
                  <span key={i}>★</span>
                ))}
              </div>
            </div>
            <div className="text-gray-700 italic mb-2">
              "The counseling team helped me navigate through the complex application process. I'm now studying at my dream university!"
            </div>
            <div className="flex items-center gap-3 mt-auto">
              <img src="https://randomuser.me/api/portraits/women/44.jpg" alt="Sarah" className="w-10 h-10 rounded-full object-cover" />
              <div>
                <div className="font-bold text-black">Sarah Johnson</div>
                <div className="text-blue-700 text-sm font-semibold">Computer Science</div>
                <div className="text-xs text-gray-500">Harvard University</div>
              </div>
            </div>
          </div>
          {/* Card 2 */}
          <div className="bg-white rounded-xl shadow p-6 flex flex-col gap-4 items-start">
            <div className="flex items-center gap-2 text-blue-500 text-2xl">
              <span>❝</span>
              <div className="flex gap-1 text-yellow-400 text-xl">
                {[...Array(5)].map((_, i) => (
                  <span key={i}>★</span>
                ))}
              </div>
            </div>
            <div className="text-gray-700 italic mb-2">
              "Excellent guidance and support throughout my journey. The team knows exactly what universities are looking for."
            </div>
            <div className="flex items-center gap-3 mt-auto">
              <img src="https://randomuser.me/api/portraits/men/32.jpg" alt="Michael" className="w-10 h-10 rounded-full object-cover" />
              <div>
                <div className="font-bold text-black">Michael Chen</div>
                <div className="text-blue-700 text-sm font-semibold">Business Administration</div>
                <div className="text-xs text-gray-500">Oxford University</div>
              </div>
            </div>
          </div>
          {/* Card 3 */}
          <div className="bg-white rounded-xl shadow p-6 flex flex-col gap-4 items-start">
            <div className="flex items-center gap-2 text-blue-500 text-2xl">
              <span>❝</span>
              <div className="flex gap-1 text-yellow-400 text-xl">
                {[...Array(5)].map((_, i) => (
                  <span key={i}>★</span>
                ))}
              </div>
            </div>
            <div className="text-gray-700 italic mb-2">
              "From application to visa, everything was handled professionally. I couldn't have done it without their help!"
            </div>
            <div className="flex items-center gap-3 mt-auto">
              <img src="https://randomuser.me/api/portraits/women/68.jpg" alt="Priya" className="w-10 h-10 rounded-full object-cover" />
              <div>
                <div className="font-bold text-black">Priya Patel</div>
                <div className="text-blue-700 text-sm font-semibold">Medicine</div>
                <div className="text-xs text-gray-500">University of Toronto</div>
              </div>
            </div>
          </div>
          {/* Card 4 */}
          <div className="bg-white rounded-xl shadow p-6 flex flex-col gap-4 items-start">
            <div className="flex items-center gap-2 text-blue-500 text-2xl">
              <span>❝</span>
              <div className="flex gap-1 text-yellow-400 text-xl">
                {[...Array(5)].map((_, i) => (
                  <span key={i}>★</span>
                ))}
              </div>
            </div>
            <div className="text-gray-700 italic mb-2">
              "The personalized approach and attention to detail made all the difference in my application success."
            </div>
            <div className="flex items-center gap-3 mt-auto">
              <img src="https://randomuser.me/api/portraits/men/65.jpg" alt="James" className="w-10 h-10 rounded-full object-cover" />
              <div>
                <div className="font-bold text-black">James Wilson</div>
                <div className="text-blue-700 text-sm font-semibold">Engineering</div>
                <div className="text-xs text-gray-500">Stanford University</div>
              </div>
            </div>
          </div>
        </div>
        
      </section>
      <NavigationShortcuts  />
      {/* Floating Book Free Counseling Button */}
      <button
        className="fixed z-50 right-6 bottom-6 flex items-center gap-2 px-7 py-3 rounded-full font-semibold text-white shadow-lg bg-gradient-to-r from-pink-500 to-blue-500 hover:from-pink-600 hover:to-blue-600 transition-all text-base"
        style={{ minWidth: 220 }}
      >
        <svg width="22" height="22" fill="none" viewBox="0 0 24 24">
          <path
            d="M6.62 10.79a15.053 15.053 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.05-.24 11.72 11.72 0 0 0 3.68.59 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.72 11.72 0 0 0 .59 3.68 1 1 0 0 1-.24 1.05l-2.23 2.23z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
        Book Free Counseling
      </button>
    </div>
  )
}