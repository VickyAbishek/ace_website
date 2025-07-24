'use client'
import React, { useState, useEffect, Suspense } from 'react'
import Image from 'next/image';
import dynamic from 'next/dynamic'

// dynamically import client-only Map
const Map = dynamic(() => import('./Map'), { ssr: false })

const HeroSection = () => {
  // cycle through top 10 study destinations
    const countries = [
      'USA','UK','Canada','Australia',
      'Germany','France','Japan','Singapore',
      'Netherlands','Sweden'
    ]
    const [idx, setIdx] = useState(0)
    useEffect(() => {
      const id = setInterval(
        () => setIdx(i => (i + 1) % countries.length),
        1000
      )
      return () => clearInterval(id)
    }, [])
  return (
    //  - dont remove this comment
    <section className="min-w min-h bg-gradient-to-br from-red-100 via-red-50 to-white flex flex-col lg:flex-row pt-40 sm:pt-36 md:pt-32 lg:pt-28 px-4 sm:px-8 lg:px-24 pb-8 lg:pb-24">
        {/* <HatPaths /> */}
    
      {/* Left Section: Text Content */}
      <div className="w-full lg:w-1/2 h-auto flex flex-col justify-center pr-0 lg:pr-8 pl-0 lg:pl-32">
        <div className="text-left">
          <div className="inline-block bg-white shadow-md rounded-full px-4 py-1 text-sm font-semibold text-red-500">
            #1 Overseas Education Consultancy
          </div>

          <h1 className="text-5xl font-bold mt-4 leading-tight">
            Your Journey to <br />
            <span className="text-red-500">Global Education</span> <br />
            Starts Here
          </h1>

          <p className="mt-6 text-lg text-gray-600 max-w-2xl">
            Expert guidance for international education opportunities in prestigious
            universities across USA, UK, Canada, Australia, and more.
          </p>

          <div className="mt-8 flex gap-4">
            <button className="bg-red-600 text-white px-6 py-3 rounded-md font-semibold hover:bg-red-700 transition">
              Book Free Consultation
            </button>
            <button className="bg-white text-red-600 px-6 py-3 rounded-md font-semibold border border-red-600 hover:bg-red-50 transition">
              Learn More
            </button>
          </div>

          <HeroStats />
        {/* Countries Slider */}
        <div className="overflow-hidden bg-transparent py-6 mt-12">
          <div className="flex space-x-8 animate-marquee items-center">
            {[
              { src: "/flags/ae.svg", alt: "Berkeley" },
              { src: "/flags/au.svg", alt: "Seattle" },
              { src: "/flags/ca.svg", alt: "UCLA" },
              { src: "/flags/fr.svg", alt: "Birmingham" },
              { src: "/flags/germany.svg", alt: "Berlin" },
              { src: "/flags/ru.svg", alt: "Oxford" },
              { src: "/flags/uk.svg", alt: "Cambridge" },
              { src: "/flags/us.svg", alt: "Melbourne" }
            ].map((img, i) => (
              <Image key={i} src={img.src} alt={img.alt} width={40} height={40} />
            ))}
          </div>
        </div>
          
        </div>
      </div>

      {/* Right Section: Globe Animation */}
       {/* <div className="w-1/2 h-full flex items-center justify-center  border-gray-400"> */}
       {/* <Map />
      </div> */}
      <div className="w-full lg:w-1/2 flex justify-center pt-8 lg:pt-20 relative">
        <div className="w-[16rem] h-[16rem] sm:w-[20rem] sm:h-[20rem] md:w-[24rem] md:h-[24rem] lg:w-[32rem] lg:h-[32rem] rounded-full bg-gray-100 p-3 sm:p-6 shadow-2xl globe overflow-hidden">
          <Suspense
            fallback={ <div className="w-full h-full bg-gray-200 rounded-full animate-pulse" /> } >
          <Map />
          </Suspense>
        </div>
        {/* overlay cards */}
        <HeroOverlayCards countries={countries} idx={idx} />
      </div>
          
    </section>
  );
};

// --- Overlay Cards Component ---
function HeroOverlayCards({ countries, idx }: { countries: string[]; idx: number }) {
  return (
    <>
      <div className="absolute top-10 left-20 bg-gradient-to-br from-red-100 to-red-200 px-8 py-4 rounded-2xl shadow-xl hover:scale-105 transition-transform float1">
        <p className="text-base font-semibold text-red-900">
          Study in {countries[idx]}
        </p>
        <p className="text-sm text-gray-800">500+ Universities</p>
      </div>
      <div className="absolute top-64 right-8 bg-gradient-to-br from-red-100 to-red-200 px-8 py-4 rounded-2xl shadow-xl hover:scale-105 transition-transform float2">
        <p className="text-base font-semibold text-red-900">Scholarships</p>
        <p className="text-sm text-gray-800">$10M+ Awarded</p>
      </div>
      <div className="absolute bottom-10 right-24 bg-gradient-to-br from-red-100 to-red-200 px-8 py-4 rounded-2xl shadow-xl hover:scale-105 transition-transform float3">
        <p className="text-base font-semibold text-red-900">Visa Support</p>
        <p className="text-sm text-gray-800">99% Approval Rate</p>
      </div>
    </>
  );
}

// --- Stats Component ---
function HeroStats() {
  return (
    <div className="flex space-x-10 mt-12 text-base text-gray-600">
      {/* 50+ Countries */}
      <div className="flex items-center space-x-2 float1">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="w-6 h-6"
        >
          <path
            fillRule="evenodd"
            d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25ZM6.262 6.072a8.25 8.25 0 1 0 10.562-.766 4.5 4.5 0 0 1-1.318 1.357L14.25 7.5l.165.33a.809.809 0 0 1-1.086 1.085l-.604-.302a1.125 1.125 0 0 0-1.298.21l-.132.131c-.439.44-.439 1.152 0 1.591l.296.296c.256.257.622.374.98.314l1.17-.195c.323-.054.654.036.905.245l1.33 1.108c.32.267.46.694.358 1.1a8.7 8.7 0 0 1-2.288 4.04l-.723.724a1.125 1.125 0 0 1-1.298.21l-.153-.076a1.125 1.125 0 0 1-.622-1.006v-1.089c0-.298-.119-.585-.33-.796l-1.347-1.347a1.125 1.125 0 0 1-.21-1.298L9.75 12l-1.64-1.64a6 6 0 0 1-1.676-3.257l-.172-1.03Z"
            clipRule="evenodd"
          />
        </svg>
        <span>50+ Countries</span>
      </div>
      {/* 1000+ Universities */}
      <div className="flex items-center space-x-2 float2">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="w-6 h-6"
        >
          <path d="M11.7 2.805a.75.75 0 0 1 .6 0A60.65 60.65 0 0 1 22.83 8.72a.75.75 0 0 1-.231 1.337 49.948 49.948 0 0 0-9.902 3.912l-.003.002c-.114.06-.227.119-.34.18a.75.75 0 0 1-.707 0A50.88 50.88 0 0 0 7.5 12.173v-.224c0-.131.067-.248.172-.311a54.615 54.615 0 0 1 4.653-2.52.75.75 0 0 0-.65-1.352 56.123 56.123 0 0 0-4.78 2.589 1.858 1.858 0 0 0-.859 1.228 49.803 49.803 0 0 0-4.634-1.527.75.75 0 0 1-.231-1.337A60.653 60.653 0 0 1 11.7 2.805Z"/>
          <path d="M13.06 15.473a48.45 48.45 0 0 1 7.666-3.282c.134 1.414.22 2.843.255 4.284a.75.75 0 0 1-.46.711 47.87 47.87 0 0 0-8.105 4.342.75.75 0 0 1-.832 0 47.87 47.87 0 0 0-8.104-4.342.75.75 0 0 1-.461-.71c.035-1.442.121-2.87.255-4.286.921.304 1.83.634 2.726.99v1.27a1.5 1.5 0 0 0-.14 2.508c-.09.38-.222.753-.397 1.11.452.213.901.434 1.346.66a6.727 6.727 0 0 0 .551-1.607 1.5 1.5 0 0 0 .14-2.67v-.645a48.549 48.549 0 0 1 3.44 1.667 2.25 2.25 0 0 0 2.12 0Z"/>
          <path d="M4.462 19.462c.42-.419.753-.89 1-1.395.453.214.902.435 1.347.662a6.742 6.742 0 0 1-1.286 1.794.75.75 0 0 1-1.06-1.06Z"/>
        </svg>
        <span>1000+ Universities</span>
      </div>
      {/* 98% Success Rate */}
      <div className="flex items-center space-x-2 float3">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="w-6 h-6"
        >
          <path
            fillRule="evenodd"
            d="M11.99 2.243a4.49 4.49 0 0 0-3.398 1.55 4.49 4.49 0 0 0-3.497 1.306 4.491 4.491 0 0 0-1.307 3.498 4.491 4.491 0 0 0-1.548 3.397c0 1.357.6 2.573 1.548 3.397a4.491 4.491 0 0 0 1.307 3.498 4.49 4.49 0 0 0 3.498 1.307 4.49 4.49 0 0 0 3.397 1.549 4.49 4.49 0 0 0 3.397-1.549 4.49 4.49 0 0 0 3.497-1.307 4.491 4.491 0 0 0 1.306-3.497 4.491 4.491 0 0 0 1.55-3.398c0-1.357-.601-2.573-1.549-3.397a4.491 4.491 0 0 0-1.307-3.498 4.49 4.49 0 0 0-3.498-1.307 4.49 4.49 0 0 0-3.396-1.549Zm3.53 7.28a.75.75 0 0 0-1.06-1.06l-6 6a.75.75 0 1 0 1.06 1.06l6-6Zm-5.78-.905a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25Zm4.5 4.5a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25Z"
            clipRule="evenodd"
          />
        </svg>
        <span>98% Success Rate</span>
      </div>
      {/* floating & rotation animations */}
      <style jsx>{`
        @keyframes float {
          0%,100% { transform: translateY(0) rotateX(0deg); }
          50%     { transform: translateY(-8px) rotateX(5deg); }
        }
        @keyframes rotateGlobe {
          0%   { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes marquee {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-100%); }
        }
        /* make our float1/2/3/globe classes global so they animate */
        :global(.float1) {
          animation: float 3s ease-in-out infinite;
        }
        :global(.float2) {
          animation: float 3.5s ease-in-out infinite 0.5s;
        }
        :global(.float3) {
          animation: float 2.8s ease-in-out infinite 1s;
        }
        :global(.globe) {
          animation: rotateGlobe 40s linear infinite;
          transform-origin: center;
        }
        :global(.animate-marquee) {
          display: inline-flex;
          animation: marquee 25s linear infinite;
        }
      `}</style>
    </div>
  );
}

export default HeroSection;
