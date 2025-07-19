'use client'
import React, { useState } from 'react';
import Image from 'next/image';

const ribbonStyles: Record<string,string> = {
  'Top 10': 'bg-red-400 text-gray-900',
  'Fast-track': 'bg-teal-400 text-white',
  'Scholarship': 'bg-green-400 text-white',
};

type CountryKey = 'USA' | 'UK' | 'Canada' | 'Australia'

const universities: Record<CountryKey, { name: string; ribbons: string[]; logo: string }[]> = {
  USA: [
    { name: 'Harvard University', ribbons: ['Top 10'], logo: '/unilogs/berkeley.png' },
    { name: 'MIT', ribbons: ['Top 10','Fast-track'], logo: '/unilogs/berlin.png' },
    { name: 'Stanford University', ribbons: ['Top 10'], logo: '/unilogs/birmingham.png' },
    { name: 'Yale University', ribbons: [], logo: '/unilogs/leicester.png' },
    { name: 'Princeton University', ribbons: [], logo: '/unilogs/seattle.png' },
    { name: 'Columbia University', ribbons: ['Scholarship'], logo: '/unilogs/ucla.png' },
  ],
  UK: [
    { name: 'University of Oxford', ribbons: ['Top 10'], logo: '/unilogs/berkeley.png' },
    { name: 'University of Cambridge', ribbons: ['Top 10','Scholarship'], logo: '/unilogs/berlin.png' },
    { name: 'Imperial College London', ribbons: [], logo: '/unilogs/imperial.png' },
    { name: 'UCL', ribbons: ['Scholarship'], logo: '/unilogs/ucl.png' },
    { name: 'University of Edinburgh', ribbons: ['Fast-track'], logo: '/unilogs/edinburgh.png' },
    { name: 'King\'s College London', ribbons: [], logo: '/unilogs/kings.png' },
  ],
  Canada: [
    { name: 'University of Toronto', ribbons: ['Top 10'], logo: '/unilogs/toronto.png' },
    { name: 'McGill University', ribbons: ['Top 10','Scholarship'], logo: '/unilogs/berlin.png' },
    { name: 'University of British Columbia', ribbons: [], logo: '/unilogs/ubc.png' },
    { name: 'University of Alberta', ribbons: [], logo: '/unilogs/alberta.png' },
    { name: 'McMaster University', ribbons: ['Fast-track'], logo: '/unilogs/mcmaster.png' },
    { name: 'University of Waterloo', ribbons: [], logo: '/unilogs/waterloo.png' },
  ],
  Australia: [
    { name: 'University of Melbourne', ribbons: ['Top 10'], logo: '/unilogs/melbourne.png' },
    { name: 'Australian National University', ribbons: ['Top 10','Scholarship'], logo: '/unilogs/anu.png' },
    { name: 'University of Sydney', ribbons: [], logo: '/unilogs/sydney.png' },
    { name: 'University of Queensland', ribbons: [], logo: '/unilogs/uq.png' },
    { name: 'Monash University', ribbons: ['Fast-track'], logo: '/unilogs/monash.png' },
    { name: 'UNSW Sydney', ribbons: [], logo: '/unilogs/unsw.png' },
  ],
};

const countryTabs: CountryKey[] = ['USA', 'UK', 'Canada', 'Australia'];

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
                <button className="bg-white/20 border border-white text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2 hover:bg-white/30 transition">
                  Explore Options
                  <span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </button>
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
                <button className="bg-white/20 border border-white text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2 hover:bg-white/30 transition">
                  Explore Options
                  <span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </button>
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
                <button className="bg-white/20 border border-white text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2 hover:bg-white/30 transition">
                  Explore Options
                  <span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </button>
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
                <button className="bg-white/20 border border-white text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2 hover:bg-white/30 transition">
                  Explore Options
                  <span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </button>
              </div>
            </div>
          </div>
          {/* View all CTA */}
          <div className="mt-8 text-center">
            <button className="inline-flex items-center text-red-500 font-semibold hover:underline">
              View all study destinations
              <svg
                className="w-5 h-5 ml-2"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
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
                className={`flex items-center px-4 py-2 rounded-full font-semibold text-sm transition ${
                  selected === tab
                    ? 'bg-blue-600 text-white shadow'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-blue-50'
                }`}
              >
                <Image src="/flag.svg" alt="Flag" width={20} height={14} />
                <span className="ml-2">{tab}</span>
              </button>
            ))}
          </div>

          {/* University Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {universities[selected].map(uni => (
              <div
                key={uni.name}
                className="relative bg-white rounded-xl shadow-md p-6 group transition-all duration-300 hover:scale-105 hover:shadow-2xl hover:p-10"
              >
                {/* dynamic ribbons (max 2) */}
                {uni.ribbons?.slice(0, 2).map((r, i) => (
                  <span
                    key={i}
                    className={`absolute top-2 ${i===0?'left-2':'right-2'} text-xs font-semibold px-2 py-1 rounded ${ribbonStyles[r]}`}
                  >
                    {r}
                  </span>
                ))}
                {/* university logo only */}
                <div className="flex justify-center mb-4">
                  <Image src={uni.logo} alt="Logo" width={120} height={120} />
                </div>
                <div className="text-lg font-bold text-slate-800 text-center mb-2">
                  {uni.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
