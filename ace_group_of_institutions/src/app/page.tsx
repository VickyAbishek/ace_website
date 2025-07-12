import NavBar from '../components/NavBar'
import HeroSection from '../components/HeroSection';
import Image from "next/image";

export default function Home() {
  return (
    <>
      <NavBar
        logoSrc="/logo.svg"
        logoAlt="Ace Group"
        title="Ace Group of Institutions"
        navLinks={[
          { label: 'Consultancy', href: '/consultancy' },
          { label: 'Training', href: '/training' },
          { label: 'Contact Us', href: '/contact' },
        ]}
        ctaText="Contact Us"
        ctaHref="/contact"
      />
      <HeroSection />
    </>
  );
}
