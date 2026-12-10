'use client';
import React from 'react'
import TopBar from '../components/TopBar'
import HeroSection from '../components/HeroSection'
import Image from "next/image"
import ContactForm from '@/components/ContactForm'
import NavigationShortcuts from '@/components/NavigationShortcuts'
import PartnerUniversities from '../components/PartnerUniversities'
import EducationJourney from '@/components/EducationJourney'

export default function Home() {
  // Section refs
  const sectionRefs = [
    React.useRef<HTMLDivElement>(null), // HeroSection
    React.useRef<HTMLDivElement>(null), // PartnerUniversities
    React.useRef<HTMLDivElement>(null), // EducationJourney
    React.useRef<HTMLDivElement>(null), // ContactForm
    React.useRef<HTMLDivElement>(null), // NavigationShortcuts
  ];

  // Function to scroll to contact form
  const scrollToContactForm = () => {
    sectionRefs[3].current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Function to scroll to Partner Universities section (Learn More)
  const scrollToLearnMore = () => {
    sectionRefs[1].current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Track current section index
  const [currentSection, setCurrentSection] = React.useState(0);

  // Scroll to next section based on current scroll position
  const scrollToNextSection = () => {
    const offsets = sectionRefs.map(ref => ref.current?.getBoundingClientRect().top ?? Infinity);
    const nextIdx = offsets.findIndex(offset => offset > 40); // 40px threshold for "below the fold"
    if (nextIdx !== -1 && sectionRefs[nextIdx].current) {
      sectionRefs[nextIdx].current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Update current section on scroll
  React.useEffect(() => {
    const handleScroll = () => {
      const offsets = sectionRefs.map(ref => ref.current?.getBoundingClientRect().top ?? Infinity);
      const idx = offsets.findIndex(offset => offset > 0);
      setCurrentSection(idx === -1 ? sectionRefs.length - 1 : Math.max(0, idx - 1));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      <div ref={sectionRefs[0]}>
        <TopBar />
        <HeroSection onBookConsultation={scrollToContactForm} onLearnMore={scrollToLearnMore} />
      </div>
      <div ref={sectionRefs[1]}>
        <PartnerUniversities />
      </div>
      <div ref={sectionRefs[2]}>
        <EducationJourney />
      </div>
      <div ref={sectionRefs[3]} id="contact">
        <ContactForm />
      </div>
      <div ref={sectionRefs[4]}>
        <NavigationShortcuts />
      </div>
      {/* Floating Down Arrow Button */}
      <button
        className="fixed z-50 right-6 bottom-6 bg-red-600 hover:bg-red-700 text-white rounded-full p-3 shadow-lg flex items-center justify-center transition"
        style={{ width: 56, height: 56 }}
        onClick={scrollToNextSection}
        aria-label="Scroll to next section"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
          <path d="M12 5v14m0 0l-7-7m7 7l7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
    </>
  );
}

