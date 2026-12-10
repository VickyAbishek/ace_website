'use client'
import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';

type CountryKey = 'USA' | 'UK' | 'Canada' | 'Australia'

const universities: Record<CountryKey, { name: string; logo: string }[]> = {
  USA: [
    { name: 'Berkeley University', logo: '/unilogs/berkeley.png' },
    { name: 'Berlin University', logo: '/unilogs/berlin.png' },
    { name: 'Birmingham University', logo: '/unilogs/birmingham.png' },
    { name: 'Leicester University', logo: '/unilogs/leicester.png' },
    { name: 'Seattle University', logo: '/unilogs/seattle.png' },
    { name: 'University of California ', logo: '/unilogs/ucla.png' },
  ],
  UK: [
    { name: 'University of Oxford', logo: '/unilogs/university-of-oxford-logo-1.svg' },
    { name: 'University of Cambridge', logo: '/unilogs/university-of-cambridge-1.svg' },
    { name: 'Imperial College London', logo: '/unilogs/imperialcollege.png' },
    { name: 'UCL', logo: '/unilogs/ucla.png' },
    { name: 'University of Edinburgh', logo: '/unilogs/University_of_Edinburgh-Logo.wine.svg' },
    { name: 'King\'s College London', logo: '/unilogs/kingscollege.png' },
  ],
  Canada: [
    { name: 'University of Toronto', logo: '/unilogs/torondo.png' },
    { name: 'McGill University', logo: '/unilogs/mcgilluniversity.png' },
    { name: 'University of British Columbia', logo: '/unilogs/britishcolombia.png' },
    { name: 'University of Alberta',  logo: '/unilogs/uniofalberta.jpg' },
    { name: 'McMaster University', logo: '/unilogs/McMaster-logo.png' },
    { name: 'University of Waterloo', logo: '/unilogs/university-of-waterloo-1.svg' },
  ],
  Australia: [
    { name: 'University of Melbourne', logo: '/unilogs/melbourneuniversity.svg' },
    { name: 'Australian National University', logo: '/unilogs/ausnationaluni.svg' },
    { name: 'University of Sydney', logo: '/unilogs/uniofsydney.png' },
    { name: 'University of Queensland', logo: '/unilogs/uniofqueensland.jpg' },
    { name: 'Monash University', logo: '/unilogs/monash-logo-mono.svg' },
    { name: 'UNSW Sydney', logo: '/unilogs/unsw.png' },
  ],
};

const countryTabs: CountryKey[] = ['USA', 'UK', 'Canada', 'Australia'];

const countryFlags: Record<CountryKey, string> = {
  USA: '/flag.svg',
  UK: '/flags/uk.svg',
  Canada: '/flags/ca.svg',
  Australia: '/flags/au.svg',
};

export default function PartnerUniversities() {
  const [selected, setSelected] = useState<CountryKey>('USA');

  return (
    <>
      {/* Study Abroad Options Section */}
      <div className="w-full">
        <div className="max-w-6xl mx-auto px-4 py-16">
          <div className="flex flex-col items-center mb-10">
            <span className="text-white font-semibold mb-2 bg-red-400 px-3 py-1 rounded-full text-xs">Popular Destinations</span>
            <h2 className="text-5xl font-extrabold text-slate-800 text-center mb-4 leading-tight">
              Explore Your Study Abroad Options
            </h2>
            <p className="text-gray-500 text-center max-w-2xl">
              Discover the top educational destinations for international students and find your perfect match.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* United States */}
            <div
              className="group relative overflow-hidden rounded-2xl shadow-lg min-h-[220px]"
            >
              {/* zoomable background */}
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-110"
                style={{
                  backgroundImage:
                    "url('https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=800&q=80')"
                }}
              />
              {/* gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent z-0"></div>
              <div className="p-8 z-10 relative">
                <h3 className="text-white text-2xl font-bold mb-2">United States</h3>
                <div className="text-gray-100 text-sm mb-2">
                  Universities: <span className="font-bold">1,000+</span> &nbsp; Programs: <span className="font-bold">5,000+</span>
                </div>
                <p className="text-gray-200 mb-4 text-sm">
                  Home to world-renowned institutions like Harvard, MIT, and Stanford with diverse programs across all disciplines.
                </p>
                <Link href="/universities" className="inline-flex bg-white/20 border border-white text-white px-4 py-2 rounded-lg font-semibold items-center gap-2 hover:bg-white/30 transition">
                  Explore Options
                  <span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </Link>
              </div>
            </div>
            {/* United Kingdom */}
            <div
              className="group relative overflow-hidden rounded-2xl shadow-lg min-h-[220px]"
            >
              {/* zoomable background */}
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-110"
                style={{
                  backgroundImage:
                    "url('https://images.unsplash.com/photo-1464983953574-0892a716854b?auto=format&fit=crop&w=800&q=80')"
                }}
              />
              {/* gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent z-0"></div>
              <div className="p-8 z-10 relative">
                <h3 className="text-white text-2xl font-bold mb-2">United Kingdom</h3>
                <div className="text-gray-100 text-sm mb-2">
                  Universities: <span className="font-bold">150+</span> &nbsp; Programs: <span className="font-bold">3,000+</span>
                </div>
                <p className="text-gray-200 mb-4 text-sm">
                  Historic excellence at Oxford, Cambridge and many modern universities with globally recognized qualifications.
                </p>
                <Link href="/universities" className="inline-flex bg-white/20 border border-white text-white px-4 py-2 rounded-lg font-semibold items-center gap-2 hover:bg-white/30 transition">
                  Explore Options
                  <span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </Link>
              </div>
            </div>
            {/* Canada */}
            <div
              className="group relative overflow-hidden rounded-2xl shadow-lg min-h-[220px]"
            >
              {/* zoomable background */}
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-110"
                style={{
                  backgroundImage:
                    "url('https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80')"
                }}
              />
              {/* gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent z-0"></div>
              <div className="p-8 z-10 relative">
                <h3 className="text-white text-2xl font-bold mb-2">Canada</h3>
                <div className="text-gray-100 text-sm mb-2">
                  Universities: <span className="font-bold">100+</span> &nbsp; Programs: <span className="font-bold">2,500+</span>
                </div>
                <p className="text-gray-200 mb-4 text-sm">
                  High-quality education with post-study work opportunities in a diverse, welcoming environment.
                </p>
                <Link href="/universities" className="inline-flex bg-white/20 border border-white text-white px-4 py-2 rounded-lg font-semibold items-center gap-2 hover:bg-white/30 transition">
                  Explore Options
                  <span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </Link>
              </div>
            </div>
            {/* Australia */}
            <div
              className="group relative overflow-hidden rounded-2xl shadow-lg min-h-[220px]"
            >
              {/* zoomable background */}
              <div
                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-110"
                style={{
                  backgroundImage:
                    "url('https://images.unsplash.com/photo-1501594907352-04cda38ebc29?auto=format&fit=crop&w=800&q=80')"
                }}
              />
              {/* gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent z-0"></div>
              <div className="p-8 z-10 relative">
                <h3 className="text-white text-2xl font-bold mb-2">Australia</h3>
                <div className="text-gray-100 text-sm mb-2">
                  Universities: <span className="font-bold">40+</span> &nbsp; Programs: <span className="font-bold">1,800+</span>
                </div>
                <p className="text-gray-200 mb-4 text-sm">
                  Dynamic learning environment with strong research facilities and excellent quality of life.
                </p>
                <Link href="/universities" className="inline-flex bg-white/20 border border-white text-white px-4 py-2 rounded-lg font-semibold items-center gap-2 hover:bg-white/30 transition">
                  Explore Options
                  <span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* ...existing Partner Universities code... */}
      <section className="py-20 bg-red-100">
        <div className="max-w-5xl mx-auto px-4">
          <div className="flex flex-col items-center mb-10">
            <span className="text-white font-semibold mb-2 bg-red-400 px-3 py-1 rounded-full text-xs">Partner Universities</span>
            <h2 className="text-4xl md:text-5xl font-extrabold text-slate-900 text-center mb-4 leading-tight">
              Access to World-Class<br />Institutions
            </h2>
            <p className="text-gray-500 text-center max-w-2xl">
              We have partnerships with leading universities across the globe to help you gain admission to prestigious institutions.
            </p>
          </div>
          {/* Tabs */}
          <div className="flex justify-center mb-8 gap-4">
            {countryTabs.map(tab => (
              <button
                key={tab}
                onClick={() => setSelected(tab)}
                className={`flex items-center justify-center gap-2 px-4 py-2 rounded-3xl font-semibold text-sm transition ${
                  selected === tab
                    ? 'bg-blue-600 text-white shadow'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-blue-50'
                }`}
              >
                <Image src={countryFlags[tab]} alt={`${tab} Flag`} width={20} height={14} />
                <span>{tab}</span>
              </button>
            ))}
          </div>

          {/* University Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {universities[selected].map(uni => (
              <div
                key={uni.name}
                className="relative bg-white rounded-xl shadow-md p-6 group transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:p-10 overflow-hidden"
              >
                {/* gradient background on hover */}
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-pink-100 to-indigo-100 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-0" />

                {/* university logo only */}
                <div className="flex justify-center mb-4 relative z-10">
                  <Image src={uni.logo} alt="Logo" width={120} height={120} />
                </div>

                {/* gradient text on hover */}
                <div className="text-lg font-bold text-slate-800 text-center mb-2 relative z-10
                  group-hover:bg-gradient-to-r group-hover:from-pink-500 group-hover:to-indigo-500 group-hover:bg-clip-text group-hover:text-transparent transition-all duration-300"
                >
                  {uni.name}
                </div>

                {/* dark gradient border at bottom inside card */}
                <div className="absolute left-0 right-0 bottom-0 h-2 rounded-b-xl bg-gradient-to-r from-red-200 to-red-400 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-0" />
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}