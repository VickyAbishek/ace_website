'use client'
import React, { useState, useEffect, Suspense } from 'react'
import dynamic from 'next/dynamic'

// Dynamically import client-only Map
const Map = dynamic(() => import('./Map'), { ssr: false })

const HeroRight = () => {
  // Cycle through top study destinations
  const countries = [
    'USA', 'UK', 'Canada', 'Australia',
    'Germany', 'France', 'Japan', 'Singapore',
    'Netherlands', 'Sweden'
  ]

  const [idx, setIdx] = useState(0)

  useEffect(() => {
    const id = setInterval(
      () => setIdx(i => (i + 1) % countries.length),
      2000
    )
    return () => clearInterval(id)
  }, [countries.length])

  return (
    <div className="w-full lg:w-1/2 flex items-center justify-center px-4 sm:px-8 lg:px-4 py-8 lg:py-0">
      <div className="relative w-full max-w-sm sm:max-w-md lg:max-w-lg">
        {/* Globe Container */}
        <div className="relative aspect-square w-full">
          <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white to-gray-50 p-4 sm:p-6 md:p-8 shadow-2xl globe-container">
            <Suspense
              fallback={
                <div className="w-full h-full bg-gray-200 rounded-full animate-pulse" />
              }
            >
              <Map />
            </Suspense>
          </div>

          {/* Floating Info Cards */}
          <div className="absolute top-4 sm:top-8 left-0 sm:left-4 md:left-8 lg:left-4 xl:left-8 bg-gradient-to-br from-red-100 to-red-200 px-4 sm:px-6 py-2 sm:py-3 rounded-xl sm:rounded-2xl shadow-xl hover:scale-105 transition-transform float-animation-1 z-10">
            <p className="text-xs sm:text-sm md:text-base font-semibold text-red-900">
              Study in {countries[idx]}
            </p>
            <p className="text-[10px] sm:text-xs md:text-sm text-gray-800">500+ Universities</p>
          </div>

          <div className="absolute top-1/2 right-0 sm:right-2 md:right-4 lg:right-0 xl:right-4 transform translate-y-8 sm:translate-y-12 bg-gradient-to-br from-red-100 to-red-200 px-4 sm:px-6 py-2 sm:py-3 rounded-xl sm:rounded-2xl shadow-xl hover:scale-105 transition-transform float-animation-2 z-10">
            <p className="text-xs sm:text-sm md:text-base font-semibold text-red-900">Scholarships</p>
            <p className="text-[10px] sm:text-xs md:text-sm text-gray-800">$10M+ Awarded</p>
          </div>

          <div className="absolute bottom-4 sm:bottom-8 right-4 sm:right-8 md:right-12 lg:right-8 xl:right-12 bg-gradient-to-br from-red-100 to-red-200 px-4 sm:px-6 py-2 sm:py-3 rounded-xl sm:rounded-2xl shadow-xl hover:scale-105 transition-transform float-animation-3 z-10">
            <p className="text-xs sm:text-sm md:text-base font-semibold text-red-900">Visa Support</p>
            <p className="text-[10px] sm:text-xs md:text-sm text-gray-800">99% Approval Rate</p>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-12px) scale(1.02); }
        }

        @keyframes rotateGlobe {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        :global(.globe-container) {
          animation: rotateGlobe 50s linear infinite;
        }

        :global(.float-animation-1) {
          animation: float 3s ease-in-out infinite;
        }

        :global(.float-animation-2) {
          animation: float 3.5s ease-in-out infinite 0.5s;
        }

        :global(.float-animation-3) {
          animation: float 2.8s ease-in-out infinite 1s;
        }
      `}</style>
    </div>
  )
}

export default HeroRight
