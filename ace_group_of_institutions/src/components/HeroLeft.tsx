'use client'
import React from 'react'
import Image from 'next/image'

interface HeroLeftProps {
  onBookConsultation?: () => void;
  onLearnMore?: () => void;
}

const HeroLeft: React.FC<HeroLeftProps> = ({ onBookConsultation, onLearnMore }) => {
  return (
    <div className="w-full lg:w-1/2 flex flex-col justify-center px-4 sm:px-8 lg:px-8">
      <div className="max-w-xl lg:max-w-none">
        {/* Badge */}
        <div className="inline-block bg-white shadow-md rounded-full px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold text-red-500 mb-4 sm:mb-6">
          #1 Overseas Education Consultancy
        </div>

        {/* Main Heading */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-5xl xl:text-6xl font-bold leading-tight text-gray-900">
          Your Journey to <br />
          <span className="text-red-500">Global Education</span> <br />
          Starts Here
        </h1>

        {/* Description */}
        <p className="mt-4 sm:mt-6 text-base sm:text-lg text-gray-600 leading-relaxed">
          Expert guidance for international education opportunities in prestigious
          universities across USA, UK, Canada, Australia, and more.
        </p>

        {/* CTA Buttons */}
        <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row gap-3 sm:gap-4">
          <button
            onClick={onBookConsultation}
            className="bg-red-600 text-white px-6 py-3 rounded-md font-semibold hover:bg-red-700 transition-all duration-200 shadow-md hover:shadow-lg text-sm sm:text-base"
          >
            Book Free Consultation
          </button>
          <button
            onClick={onLearnMore}
            className="bg-white text-red-600 px-6 py-3 rounded-md font-semibold border-2 border-red-600 hover:bg-red-50 transition-all duration-200 text-sm sm:text-base"
          >
            Learn More
          </button>
        </div>

        {/* Stats */}
        <div className="mt-8 sm:mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 text-gray-700">
          <div className="flex items-center gap-2 sm:gap-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-5 h-5 sm:w-6 sm:h-6 text-red-500 flex-shrink-0"
            >
              <path
                fillRule="evenodd"
                d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25ZM6.262 6.072a8.25 8.25 0 1 0 10.562-.766 4.5 4.5 0 0 1-1.318 1.357L14.25 7.5l.165.33a.809.809 0 0 1-1.086 1.085l-.604-.302a1.125 1.125 0 0 0-1.298.21l-.132.131c-.439.44-.439 1.152 0 1.591l.296.296c.256.257.622.374.98.314l1.17-.195c.323-.054.654.036.905.245l1.33 1.108c.32.267.46.694.358 1.1a8.7 8.7 0 0 1-2.288 4.04l-.723.724a1.125 1.125 0 0 1-1.298.21l-.153-.076a1.125 1.125 0 0 1-.622-1.006v-1.089c0-.298-.119-.585-.33-.796l-1.347-1.347a1.125 1.125 0 0 1-.21-1.298L9.75 12l-1.64-1.64a6 6 0 0 1-1.676-3.257l-.172-1.03Z"
                clipRule="evenodd"
              />
            </svg>
            <span className="text-sm sm:text-base font-medium">50+ Countries</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-5 h-5 sm:w-6 sm:h-6 text-red-500 flex-shrink-0"
            >
              <path d="M11.7 2.805a.75.75 0 0 1 .6 0A60.65 60.65 0 0 1 22.83 8.72a.75.75 0 0 1-.231 1.337 49.948 49.948 0 0 0-9.902 3.912l-.003.002c-.114.06-.227.119-.34.18a.75.75 0 0 1-.707 0A50.88 50.88 0 0 0 7.5 12.173v-.224c0-.131.067-.248.172-.311a54.615 54.615 0 0 1 4.653-2.52.75.75 0 0 0-.65-1.352 56.123 56.123 0 0 0-4.78 2.589 1.858 1.858 0 0 0-.859 1.228 49.803 49.803 0 0 0-4.634-1.527.75.75 0 0 1-.231-1.337A60.653 60.653 0 0 1 11.7 2.805Z"/>
              <path d="M13.06 15.473a48.45 48.45 0 0 1 7.666-3.282c.134 1.414.22 2.843.255 4.284a.75.75 0 0 1-.46.711 47.87 47.87 0 0 0-8.105 4.342.75.75 0 0 1-.832 0 47.87 47.87 0 0 0-8.104-4.342.75.75 0 0 1-.461-.71c.035-1.442.121-2.87.255-4.286.921.304 1.83.634 2.726.99v1.27a1.5 1.5 0 0 0-.14 2.508c-.09.38-.222.753-.397 1.11.452.213.901.434 1.346.66a6.727 6.727 0 0 0 .551-1.607 1.5 1.5 0 0 0 .14-2.67v-.645a48.549 48.549 0 0 1 3.44 1.667 2.25 2.25 0 0 0 2.12 0Z"/>
              <path d="M4.462 19.462c.42-.419.753-.89 1-1.395.453.214.902.435 1.347.662a6.742 6.742 0 0 1-1.286 1.794.75.75 0 0 1-1.06-1.06Z"/>
            </svg>
            <span className="text-sm sm:text-base font-medium">1000+ Universities</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-5 h-5 sm:w-6 sm:h-6 text-red-500 flex-shrink-0"
            >
              <path
                fillRule="evenodd"
                d="M11.99 2.243a4.49 4.49 0 0 0-3.398 1.55 4.49 4.49 0 0 0-3.497 1.306 4.491 4.491 0 0 0-1.307 3.498 4.491 4.491 0 0 0-1.548 3.397c0 1.357.6 2.573 1.548 3.397a4.491 4.491 0 0 0 1.307 3.498 4.49 4.49 0 0 0 3.498 1.307 4.49 4.49 0 0 0 3.397 1.549 4.49 4.49 0 0 0 3.397-1.549 4.49 4.49 0 0 0 3.497-1.307 4.491 4.491 0 0 0 1.306-3.497 4.491 4.491 0 0 0 1.55-3.398c0-1.357-.601-2.573-1.549-3.397a4.491 4.491 0 0 0-1.307-3.498 4.49 4.49 0 0 0-3.498-1.307 4.49 4.49 0 0 0-3.396-1.549Zm3.53 7.28a.75.75 0 0 0-1.06-1.06l-6 6a.75.75 0 1 0 1.06 1.06l6-6Zm-5.78-.905a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25Zm4.5 4.5a1.125 1.125 0 1 0 0 2.25 1.125 1.125 0 0 0 0-2.25Z"
                clipRule="evenodd"
              />
            </svg>
            <span className="text-sm sm:text-base font-medium">98% Success Rate</span>
          </div>
        </div>

        {/* Country Flags Slider */}
        <div className="mt-8 sm:mt-12 overflow-hidden">
          <div className="flex gap-4 sm:gap-6 md:gap-8 animate-marquee">
            {[
              { src: "/flags/fr.svg", alt: "France" },
              { src: "/flags/ca.svg", alt: "Canada" },
              { src: "/flags/germany.svg", alt: "Germany" },
              { src: "/flags/ru.svg", alt: "Russia" },
              { src: "/flags/uk.svg", alt: "UK" },
              { src: "/flags/us.svg", alt: "USA" },
              { src: "/flags/ae.svg", alt: "UAE" },
              { src: "/flags/au.svg", alt: "Australia" }
            ].map((img, i) => (
              <div key={i} className="flex-shrink-0">
                <Image
                  src={img.src}
                  alt={img.alt}
                  width={40}
                  height={40}
                  className="w-8 h-8 sm:w-10 sm:h-10 object-contain opacity-70 hover:opacity-100 transition-opacity"
                />
              </div>
            ))}
            {/* Duplicate for seamless loop */}
            {[
              { src: "/flags/fr.svg", alt: "France" },
              { src: "/flags/ca.svg", alt: "Canada" },
              { src: "/flags/germany.svg", alt: "Germany" },
              { src: "/flags/ru.svg", alt: "Russia" },
              { src: "/flags/uk.svg", alt: "UK" },
              { src: "/flags/us.svg", alt: "USA" },
              { src: "/flags/ae.svg", alt: "UAE" },
              { src: "/flags/au.svg", alt: "Australia" }
            ].map((img, i) => (
              <div key={`dup-${i}`} className="flex-shrink-0">
                <Image
                  src={img.src}
                  alt={img.alt}
                  width={40}
                  height={40}
                  className="w-8 h-8 sm:w-10 sm:h-10 object-contain opacity-70 hover:opacity-100 transition-opacity"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 25s linear infinite;
        }
      `}</style>
    </div>
  )
}

export default HeroLeft
