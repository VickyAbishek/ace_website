'use client'
import React, { useState, useMemo } from 'react'
import TopBar from './TopBar'
import universitiesData from '../data/universities.json'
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

// Add at top, outside component
const successStories = [
  {
    name: "Niveditha Janarthanan",
    gender: "female",
    course: "Computer Science",
    institution: "Sydney Institute of Business & Technology, Australia",
    text: "Great experience, I got into my dream program!"
  },
  {
    name: "Yuvaraj Ragunathan",
    gender: "male",
    course: "Business Administration",
    institution: "University of Waterloo, Canada",
    text: "I was overwhelmed by deadlines and essay requirements. The consultants broke down each step, reviewed my drafts, and answered all my questions. They even reminded me of missing documents now I'm happily enrolled!"
  },
  {
    name: "Lakshmi Sukheel",
    gender: "female",
    course: "Business Administration",
    institution: "University of Waterloo, Canada",
    text: "My test scores were borderline, and I struggled with visa paperwork. The team provided targeted coaching and visa support, walked me through every form, and resolved my issues quickly. I received admission and visa approval in record time!"
  },
  {
    name: "Govarthan Ranganathan",
    gender: "male",
    course: "Msc Data Science",
    institution: "University of Europe for Applied Sciences, Germany",
    text: "Working with Ace was a game-changer. From selecting suitable programs to refining my statement of purpose, the consultants supported me at every stage. Their mock interviews boosted my confidence, and their feedback on each draft was invaluable. I highly recommend their service to anyone aiming for top universities!"
  }
]

export default function UniversitiesGrid() {
  const [search, setSearch] = useState('')
  const [country, setCountry] = useState('ALL')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [showCounselingForm, setShowCounselingForm] = useState(false)
  
  // Form state management
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    preferredCountry: '',
    interestedCourse: '',
    preferredDate: '',
    message: ''
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState<{success?: boolean; message?: string} | null>(null)

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { id, value } = e.target
    setFormData(prev => ({
      ...prev,
      [id]: value
    }))
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setSubmitStatus(null)
    
    try {
      // Simple validation
      if (!formData.fullName || !formData.email || !formData.phone) {
        throw new Error('Please fill in all required fields')
      }
      
      // Email data structure
      const emailData = {
        to: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "office@acegroupofinstitute.in",
        subject: `New Counseling Request from ${formData.fullName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #1a2950;">New Counseling Request</h2>
            <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px;">
              <p><strong>Name:</strong> ${formData.fullName}</p>
              <p><strong>Email:</strong> ${formData.email}</p>
              <p><strong>Phone:</strong> ${formData.phone}</p>
              <p><strong>Preferred Country:</strong> ${formData.preferredCountry || "Not specified"}</p>
              <p><strong>Interested Course:</strong> ${formData.interestedCourse || "Not specified"}</p>
              <p><strong>Preferred Date:</strong> ${formData.preferredDate || "Not specified"}</p>
              <p><strong>Message:</strong></p>
              <p>${formData.message || "None"}</p>
            </div>
            <p style="margin-top: 20px; color: #666; font-size: 12px;">
              This inquiry was submitted through the ACE Institutions Universities page.
            </p>
          </div>
        `
      }
      
      // Send email - you'll need to create this API endpoint
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(emailData),
      })
      
      if (!response.ok) {
        throw new Error('Failed to send email')
      }
      
      // Success handling
      setSubmitStatus({
        success: true,
        message: 'Thank you! Your counseling request has been submitted. We will contact you soon.'
      })
      
      // Reset form after successful submission
      setFormData({
        fullName: '',
        email: '',
        phone: '',
        preferredCountry: '',
        interestedCourse: '',
        preferredDate: '',
        message: ''
      })
      
      // Close the form after 3 seconds
      setTimeout(() => {
        setShowCounselingForm(false)
        setSubmitStatus(null)
      }, 3000)
      
    } catch (error) {
      setSubmitStatus({
        success: false,
        message: error instanceof Error ? error.message : 'Something went wrong. Please try again.'
      })
    } finally {
      setIsSubmitting(false)
    }
  }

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
      <TopBar />
      {/* Hero/Intro Section */}
      <section className="w-full bg-gradient-to-br from-blue-400 via-red-300 to-gray-400  py-16 px-2 sm:px-0 flex flex-col items-center justify-center rounded-b-2xl mb-8 mt-12">
        <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white text-center mb-4">
          Discover Our Partner Colleges <span className="text-blue-700">Worldwide</span>
        </h1>
        <p className="text-lg sm:text-xl text-white/90 text-center mb-8 max-w-2xl">
          Discover world-class universities and shape your future with expert guidance
        </p>
        <div className="flex flex-col sm:flex-row gap-6 items-center justify-center text-white/90 text-lg">
          <span className="flex items-center gap-2">
            🎓 <span className="font-bold">1000+</span> Universities
          </span>
          <span className="flex items-center gap-2">
            👥 <span className="font-bold">25+</span> Countries
          </span>
          <span className="flex items-center gap-2">
            📖 <span className="font-bold">1000+</span> Courses
          </span>
        </div>
      </section>
      {/* Search and Filters */}
      <section className="w-full max-w-7xl mx-auto px-2 sm:px-0 mt-[-40px]">
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-gray-100 rounded-xl shadow p-4">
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
        <div className="flex flex-wrap gap-2 mt-6 rounded-xl">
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
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold">All Universities</h2>
          <div className="text-gray-600">{filteredUniversities.length} universities found</div>
        </div>
        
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
                      <div className="font-bold text-xl text-gray-900 transition-colors duration-300 group-hover:bg-gradient-to-r group-hover:bg-clip-text group-hover:text-transparent group-hover:from-blue-600 group-hover:to-purple-500">
                        {u.name}
                      </div>
                      {/* Country */}
                      <div className="flex items-center gap-2">
                        <span className={`w-3 h-3 rounded-full ${countryStyle.dot}`}></span>
                        <span className="uppercase font-bold text-sm text-gray-700">{u.country}</span>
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
          {successStories.map((rev, i) => (
            <div key={i} className="bg-white rounded-xl shadow p-6 flex flex-col gap-4 items-start">
              <div className="flex items-center gap-2 text-blue-500 text-2xl">
                <span>❝</span>
                <div className="flex gap-1 text-yellow-400 text-xl">
                  {[...Array(5)].map((_, star) => (<span key={star}>★</span>))}
                </div>
              </div>
              <div className="text-gray-700 italic mb-2">{rev.text}</div>
              <div className="flex items-center gap-3 mt-auto">
                <span
                  className="flex items-center justify-center rounded-full bg-gray-200"
                  style={{
                    width: '40px',
                    height: '40px',
                    aspectRatio: '1 / 1',
                  }}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className={`w-6 h-6 ${rev.gender === 'female' ? 'text-pink-500' : 'text-blue-500'}`}
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 20c0-4 4-6 8-6s8 2 8 6z" />
                  </svg>
                </span>
                <div>
                  <div className="font-bold text-black">{rev.name}</div>
                  <div className="text-blue-700 text-sm font-semibold">{rev.course}</div>
                  <div className="text-xs text-gray-500">{rev.institution}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      <NavigationShortcuts  />
      {/* Floating Book Free Counseling Button */}
      <button
        onClick={() => setShowCounselingForm(true)}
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
      
      {/* Counseling Form Modal */}
      {showCounselingForm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md relative animate-fadeIn">
            <button 
              onClick={() => setShowCounselingForm(false)}
              className="absolute right-4 top-4 text-gray-500 hover:text-gray-700"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
            
            <div className="p-6">
              <h2 className="text-2xl font-bold text-center text-purple-600 mb-6">Book Free Counseling</h2>

              {/* Progress Indicator */}
              {isSubmitting && (
                <div className="mb-4">
                  <div className="flex items-center justify-center gap-3 mb-2">
                    <svg className="animate-spin h-5 w-5 text-purple-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span className="text-purple-600 font-medium">Sending your request...</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div className="bg-gradient-to-r from-purple-500 to-purple-600 h-2 rounded-full animate-progress"></div>
                  </div>
                </div>
              )}

              {submitStatus && (
                <div className={`p-4 mb-6 rounded-lg ${submitStatus.success ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
                  {submitStatus.message}
                </div>
              )}

              <form className="space-y-4" onSubmit={handleSubmit}>
                {/* Full Name Field */}
                <div>
                  <label htmlFor="fullName" className="flex items-center gap-2 mb-2 text-sm font-medium text-gray-700">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                      <circle cx="12" cy="7" r="4"></circle>
                    </svg>
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    id="fullName"
                    value={formData.fullName}
                    onChange={handleInputChange}
                    placeholder="Enter your full name"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    required
                  />
                </div>
                
                {/* Email Address Field */}
                <div>
                  <label htmlFor="email" className="flex items-center gap-2 mb-2 text-sm font-medium text-gray-700">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                      <polyline points="22,6 12,13 2,6"></polyline>
                    </svg>
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    id="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="Enter your email"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    required
                  />
                </div>
                
                {/* Phone Number Field */}
                <div>
                  <label htmlFor="phone" className="flex items-center gap-2 mb-2 text-sm font-medium text-gray-700">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
                    </svg>
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="Enter your phone number"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    required
                  />
                </div>
                
                {/* Preferred Country Field */}
                <div>
                  <label htmlFor="preferredCountry" className="flex items-center gap-2 mb-2 text-sm font-medium text-gray-700">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10"></circle>
                      <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                    </svg>
                    Preferred Country
                  </label>
                  <select
                    id="preferredCountry"
                    value={formData.preferredCountry}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">Select a country</option>
                    <option value="USA">USA</option>
                    <option value="UK">UK</option>
                    <option value="Canada">Canada</option>
                    <option value="Australia">Australia</option>
                    <option value="Germany">Germany</option>
                  </select>
                </div>
                
                {/* Interested Course Field */}
                <div>
                  <label htmlFor="interestedCourse" className="flex items-center gap-2 mb-2 text-sm font-medium text-gray-700">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                    </svg>
                    Interested Course
                  </label>
                  <select
                    id="interestedCourse"
                    value={formData.interestedCourse}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="">Select a course</option>
                    <option value="Computer Science">Computer Science</option>
                    <option value="Business Administration">Business Administration</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Medicine">Medicine</option>
                    <option value="Law">Law</option>
                  </select>
                </div>
                
                {/* Preferred Date Field */}
                <div>
                  <label htmlFor="preferredDate" className="flex items-center gap-2 mb-2 text-sm font-medium text-gray-700">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                      <line x1="16" y1="2" x2="16" y2="6"></line>
                      <line x1="8" y1="2" x2="8" y2="6"></line>
                      <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    id="preferredDate"
                    value={formData.preferredDate}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                
                {/* Additional Message Field */}
                <div>
                  <label htmlFor="message" className="block mb-2 text-sm font-medium text-gray-700">Additional Message</label>
                  <textarea
                    id="message"
                    rows={4}
                    value={formData.message}
                    onChange={handleInputChange}
                    placeholder="Tell us about your goals, concerns, or any specific questions..."
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  ></textarea>
                </div>
                
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCounselingForm(false)}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`flex-1 px-4 py-2 bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 text-white font-medium rounded-lg ${isSubmitting ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes progress {
          0% {
            width: 0%;
          }
          100% {
            width: 90%;
          }
        }
        :global(.animate-progress) {
          animation: progress 3s ease-out forwards;
        }
      `}</style>
    </div>
  )
}