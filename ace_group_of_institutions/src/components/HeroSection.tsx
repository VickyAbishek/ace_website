'use client'
import React from 'react'
import HeroLeft from './HeroLeft'
import HeroRight from './HeroRight'

interface HeroSectionProps {
  onBookConsultation?: () => void;
  onLearnMore?: () => void;
}

const HeroSection: React.FC<HeroSectionProps> = ({ onBookConsultation, onLearnMore }) => {
  return (
    <section className="relative min-h-screen bg-[#FAF9F6] flex flex-col lg:flex-row items-center pt-24 sm:pt-28 lg:pt-32 xl:pt-28 pb-8 lg:pb-12 overflow-hidden">
      {/* Decorative Background Elements */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Large gradient blob - top left - White/Purple tones */}
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-gradient-to-br from-white/60 to-purple-200/50 rounded-full blur-3xl animate-blob"></div>

        {/* Medium gradient blob - top right - Red/Orange */}
        <div className="absolute top-20 -right-20 w-80 h-80 bg-gradient-to-br from-red-300/40 to-orange-200/40 rounded-full blur-3xl animate-blob animation-delay-2000"></div>

        {/* Small gradient blob - bottom left - Pink/White */}
        <div className="absolute -bottom-20 left-1/4 w-72 h-72 bg-gradient-to-br from-pink-300/35 to-white/50 rounded-full blur-3xl animate-blob animation-delay-4000"></div>

        {/* Additional blob - center right */}
        <div className="absolute top-1/2 right-0 w-64 h-64 bg-gradient-to-br from-rose-300/30 to-red-200/30 rounded-full blur-3xl animate-blob animation-delay-1000"></div>

        {/* Decorative circles with better visibility */}
        <div className="absolute top-1/4 right-1/3 w-40 h-40 border-2 border-white/40 rounded-full"></div>
        <div className="absolute top-1/3 right-1/4 w-32 h-32 border border-red-300/40 rounded-full"></div>
        <div className="absolute bottom-1/3 left-1/3 w-28 h-28 border-2 border-pink-300/35 rounded-full"></div>

        {/* Floating dots */}
        <div className="absolute top-1/4 left-1/4 w-3 h-3 bg-red-400/60 rounded-full animate-float-slow"></div>
        <div className="absolute top-2/3 right-1/3 w-2 h-2 bg-pink-400/60 rounded-full animate-float-medium"></div>
        <div className="absolute bottom-1/4 left-1/2 w-4 h-4 bg-rose-400/50 rounded-full animate-float-fast"></div>

        {/* Subtle grid pattern */}
        <div className="absolute inset-0 opacity-[0.015]" style={{
          backgroundImage: 'linear-gradient(#dc2626 1px, transparent 1px), linear-gradient(90deg, #dc2626 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }}></div>
      </div>

      <div className="w-full max-w-7xl mx-auto flex flex-col lg:flex-row items-center gap-8 lg:gap-4 relative z-10">
        {/* Left Section: Text Content */}
        <HeroLeft onBookConsultation={onBookConsultation} onLearnMore={onLearnMore} />

        {/* Right Section: Globe Animation */}
        <HeroRight />
      </div>

      <style jsx>{`
        @keyframes blob {
          0%, 100% {
            transform: translate(0, 0) scale(1);
          }
          33% {
            transform: translate(30px, -50px) scale(1.1);
          }
          66% {
            transform: translate(-20px, 20px) scale(0.9);
          }
        }

        @keyframes float-slow {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-20px);
          }
        }

        @keyframes float-medium {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-15px);
          }
        }

        @keyframes float-fast {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-25px);
          }
        }

        :global(.animate-blob) {
          animation: blob 7s infinite;
        }

        :global(.animation-delay-1000) {
          animation-delay: 1s;
        }

        :global(.animation-delay-2000) {
          animation-delay: 2s;
        }

        :global(.animation-delay-4000) {
          animation-delay: 4s;
        }

        :global(.animate-float-slow) {
          animation: float-slow 4s ease-in-out infinite;
        }

        :global(.animate-float-medium) {
          animation: float-medium 3s ease-in-out infinite;
        }

        :global(.animate-float-fast) {
          animation: float-fast 2.5s ease-in-out infinite;
        }
      `}</style>
    </section>
  )
}

export default HeroSection
