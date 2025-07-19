'use client'
import React, { useState } from 'react'
import NavBar from './NavBar'

const universitiesData = [
  {
    name: "University of Oxford",
    country: "UK",
    location: "Oxford, England",
    courses: 120,
    image: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "Harvard University",
    country: "USA",
    location: "Cambridge, MA, USA",
    courses: 110,
    image: "https://images.unsplash.com/photo-1464983953574-0892a716854b?auto=format&fit=crop&w=600&q=80",
  },
  {
    name: "University of Toronto",
    country: "Canada",
    location: "Toronto, Canada",
    courses: 90,
    image: "https://images.unsplash.com/photo-1503676382389-4809596d5290?auto=format&fit=crop&w=600&q=80",
  },
  // ...add more universities as needed
]

const countries = [
  { name: "All Countries", code: "ALL", flag: "🌐", count: 0 },
  { name: "USA", code: "USA", flag: "🇺🇸", count: 125 },
  { name: "UK", code: "UK", flag: "🇬🇧", count: 89 },
  { name: "Canada", code: "CAN", flag: "🇨🇦", count: 67 },
  { name: "Australia", code: "AUS", flag: "🇦🇺", count: 54 },
  { name: "Germany", code: "GER", flag: "🇩🇪", count: 43 },
  { name: "France", code: "FRA", flag: "🇫🇷", count: 38 },
  { name: "Singapore", code: "SG", flag: "🇸🇬", count: 12 },
  { name: "New Zealand", code: "NZ", flag: "🇳🇿", count: 18 },
]

export default function UniversitiesGrid() {
  const [search, setSearch] = useState('')
  const [country, setCountry] = useState('ALL')
  const [view, setView] = useState<'grid' | 'list'>('grid')

  const filteredUniversities = universitiesData.filter(u =>
    (country === 'ALL' || u.country === country) &&
    (u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.location.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <div className="min-h-screen bg-gray-50 pt-15">
      <NavBar />
      {/* Hero/Intro Section */}
      <section className="w-full bg-gradient-to-br from-blue-400 via-red-300 to-gray-400  py-16 px-2 sm:px-0 flex flex-col items-center justify-center rounded-b-2xl mb-8">
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white text-center mb-4">
          Connect with leading <span className="text-blue-800">Colleges Globally</span>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredUniversities.map((u, idx) => (
              <div key={idx} className="bg-white rounded-2xl shadow-md p-4 flex flex-col items-center hover:shadow-xl transition-shadow duration-200">
                <img
                  src={u.image}
                  alt={u.name}
                  className="w-full h-40 object-cover rounded-xl mb-4"
                  loading="lazy"
                />
                <div className="font-bold text-lg text-center">{u.name}</div>
                <div className="text-xs text-gray-500 font-semibold mb-2 text-center">{u.location}</div>
                <div className="text-xs text-gray-700 mb-2">{u.country}</div>
                <div className="text-xs text-gray-700 mb-2">{u.courses} Courses</div>
                <button className="bg-blue-600 text-white w-full py-2 rounded-lg font-semibold mt-auto hover:bg-blue-700 transition">
                  View Details
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filteredUniversities.map((u, idx) => (
              <div key={idx} className="bg-white rounded-2xl shadow-md p-4 flex items-center hover:shadow-xl transition-shadow duration-200">
                <img
                  src={u.image}
                  alt={u.name}
                  className="w-32 h-24 object-cover rounded-xl mr-6"
                  loading="lazy"
                />
                <div className="flex-1">
                  <div className="font-bold text-lg">{u.name}</div>
                  <div className="text-xs text-gray-500 font-semibold mb-1">{u.location}</div>
                  <div className="text-xs text-gray-700 mb-1">{u.country}</div>
                  <div className="text-xs text-gray-700 mb-1">{u.courses} Courses</div>
                </div>
                <button className="bg-blue-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-blue-700 transition">
                  View Details
                </button>
              </div>
            ))}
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
