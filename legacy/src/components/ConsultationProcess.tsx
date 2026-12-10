'use client'
import React, { useEffect, useState, useRef } from 'react'
import TopBar from './TopBar'
import NavigationShortcuts from './NavigationShortcuts'

export default function ConsultationProcess() {
  const [currentSection, setCurrentSection] = useState(0);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const navbarHeight = 30; // Approximate height of the navbar in pixels
  const [showCounselingForm, setShowCounselingForm] = useState(false);

  // Form state management
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    preferredCountry: '',
    interestedCourse: '',
    preferredDate: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{success?: boolean; message?: string} | null>(null);

  useEffect(() => {
    // Initialize refs array with section elements
    const sections = document.querySelectorAll('section');
    sectionRefs.current = Array.from(sections);
  }, []);

  // Custom smooth scroll function with controlled speed
  const smoothScrollTo = (targetPosition: number, duration: number) => {
    const startPosition = window.scrollY;
    const distance = targetPosition - startPosition;
    let startTime: number | null = null;

    function animation(currentTime: number) {
      if (startTime === null) startTime = currentTime;
      const timeElapsed = currentTime - startTime;
      const run = ease(timeElapsed, startPosition, distance, duration);
      window.scrollTo(0, run);
      if (timeElapsed < duration) requestAnimationFrame(animation);
    }

    // Easing function for smoother animation
    function ease(t: number, b: number, c: number, d: number) {
      t /= d / 2;
      if (t < 1) return c / 2 * t * t + b;
      t--;
      return -c / 2 * (t * (t - 2) - 1) + b;
    }

    requestAnimationFrame(animation);
  };

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { id, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [id]: value
    }));
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus(null);

    try {
      // Simple validation
      if (!formData.fullName || !formData.email || !formData.phone) {
        throw new Error('Please fill in all required fields');
      }

      // Email data structure
      const emailData = {
        to: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "office@acegroupofinstitute.in",
        subject: `New Consultation Request from ${formData.fullName}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #1a2950;">New Consultation Request</h2>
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
              This inquiry was submitted through the ACE Institutions Consultancy page.
            </p>
          </div>
        `
      };

      // Send email
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(emailData),
      });

      if (!response.ok) {
        throw new Error('Failed to send email');
      }

      // Success handling
      setSubmitStatus({
        success: true,
        message: 'Thank you! Your consultation request has been submitted. We will contact you soon.'
      });

      // Reset form after successful submission
      setFormData({
        fullName: '',
        email: '',
        phone: '',
        preferredCountry: '',
        interestedCourse: '',
        preferredDate: '',
        message: ''
      });

      // Close the form after 3 seconds
      setTimeout(() => {
        setShowCounselingForm(false);
        setSubmitStatus(null);
      }, 3000);

    } catch (error) {
      setSubmitStatus({
        success: false,
        message: error instanceof Error ? error.message : 'Something went wrong. Please try again.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const scrollToNextSection = () => {
    if (!sectionRefs.current.length) return;
    
    // Find current section based on scroll position
    const scrollPosition = window.scrollY + navbarHeight; // Add some offset
    let activeIndex = 0;
    
    sectionRefs.current.forEach((section, index) => {
      if (!section) return;
      if (section.offsetTop <= scrollPosition) {
        activeIndex = index;
      }
    });
    
    // Scroll to next section
    const nextIndex = Math.min(activeIndex + 1, sectionRefs.current.length - 1);
    const nextSection = sectionRefs.current[nextIndex];
    
    if (nextSection) {
      // Remove slow animation: always use regular smooth scroll
      window.scrollTo({
        top: nextSection.offsetTop - navbarHeight,
        behavior: 'smooth'
      });
      setCurrentSection(nextIndex);
    }
  };

  // Scroll to next section from hero button
  const handleHeroScroll = () => {
    if (!sectionRefs.current.length) return;
    const nextSection = sectionRefs.current[1];
    if (nextSection) {
      window.scrollTo({
        top: nextSection.offsetTop - navbarHeight,
        behavior: 'smooth'
      });
      setCurrentSection(1);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 relative">
      <TopBar />
      
      {/* Hero Section with Gradient Background */}
      <section className="relative w-full bg-gradient-to-br from-pink-500 via-red-500 to-blue-600 py-24 px-4 mt-16">
        <div className="absolute inset-0 bg-black/20"></div> {/* Overlay for better text readability */}
        
        {/* Floating Dots/Circles for visual effect */}
        <div className="absolute left-10 top-20 w-12 h-12 rounded-full bg-white/10"></div>
        <div className="absolute right-20 bottom-20 w-16 h-16 rounded-full bg-white/10"></div>
        <div className="absolute left-1/4 bottom-10 w-8 h-8 rounded-full bg-white/10"></div>
        
        <div className="relative z-10 max-w-6xl mx-auto flex flex-col items-center">
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-extrabold text-white text-center mb-6 leading-tight">
            Your Gateway to World-
            <br />Class Education
          </h1>
          
          <p className="text-lg sm:text-xl text-white/90 text-center mb-12 max-w-3xl">
            Expert guidance for your international education journey. From
            college selection to visa assistance, we're with you every step of
            the way.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4">
            <button
              className="bg-white text-red-600 px-8 py-4 rounded-full font-bold text-lg shadow-lg transition duration-150 active:scale-95 hover:bg-red-50 hover:text-red-700 hover:ring-2 hover:ring-red-300"
              onClick={handleHeroScroll}
            >
              Start Your Journey
            </button>
            
            {/* <button className="bg-transparent border-2 border-white text-white px-8 py-4 rounded-full font-semibold text-lg hover:bg-white/10 transition duration-300">
              Learn More
            </button> */}
          </div>
        </div>
      </section>
      
      {/* Comprehensive Services Section */}
      <section className="py-20 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4">
            Our <span className="text-pink-600">Comprehensive</span> Consultancy Services
          </h2>
          <p className="text-gray-600 text-center mb-16 max-w-3xl mx-auto">
            From college selection to visa processing, we provide end-to-end support for
            your educational journey.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* College Branding Service */}
            <div className="bg-pink-100 rounded-xl shadow-sm p-6 transition-transform hover:scale-105 hover:shadow-xl">
              <div className="w-16 h-16 rounded-full bg-pink-500 flex items-center justify-center mb-6 mx-auto">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-white">
                  <path d="M12 3L1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3zm6.82 6L12 12.72 5.18 9 12 5.28 18.82 9zM17 15.99l-5 2.73-5-2.73v-3.72L12 15l5-2.73v3.72z" fill="currentColor"/>
                </svg>
              </div>
              <h3 className="text-xl font-bold text-center mb-3">College branding & Selection</h3>
              <p className="text-gray-600 text-center">
                We connect you with top-quality colleges known for their exceptional academic
                standards and global reputation.
              </p>
            </div>
            
            {/* Loan Assistance Service */}
            <div className="bg-blue-100 rounded-xl shadow-sm p-6 transition-transform hover:scale-105 hover:shadow-xl">
              <div className="w-16 h-16 rounded-full bg-blue-500 flex items-center justify-center mb-6 mx-auto">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-white">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1.41 16.09V20h-2.67v-1.93c-1.71-.36-3.16-1.46-3.27-3.4h1.96c.1.93.82 1.62 2.02 1.62 1.19 0 1.78-.63 1.78-1.53 0-.9-.59-1.46-1.95-1.79l-1.42-.34c-1.96-.49-2.99-1.61-2.99-3.12 0-1.72 1.39-2.84 3.2-3.14V5h2.67v1.95c1.86.45 2.79 1.86 2.85 3.39h-1.85c-.1-.92-.72-1.62-1.74-1.62-1.11 0-1.79.6-1.79 1.48 0 .81.6 1.31 1.95 1.64l1.42.35c1.99.48 2.99 1.61 2.99 3.16 0 1.79-1.39 2.87-3.16 3.16z" fill="currentColor"/>
                </svg>
              </div>
              <h3 className="text-xl font-bold text-center mb-3">Loan Assistance</h3>
              <p className="text-gray-600 text-center">
                Tailored loan assistance to help you secure the financial support needed for
                your education abroad.
              </p>
            </div>
            
            {/* Accommodation Service */}
            <div className="bg-green-100 rounded-xl shadow-sm p-6 transition-transform hover:scale-105 hover:shadow-xl">
              <div className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center mb-6 mx-auto">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-white">
                  <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5z" fill="currentColor"/>
                </svg>
              </div>
              <h3 className="text-xl font-bold text-center mb-3">Accommodation Support</h3>
              <p className="text-gray-600 text-center">
                We assist in finding comfortable and convenient accommodation to make
                your hassle-free stay.
              </p>
            </div>
            
            {/* Expert Consulting Service */}
            <div className="bg-purple-100 rounded-xl shadow-sm p-6 transition-transform hover:scale-105 hover:shadow-xl">
              <div className="w-16 h-16 rounded-full bg-purple-500 flex items-center justify-center mb-6 mx-auto">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-white">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" fill="currentColor"/>
                </svg>
              </div>
              <h3 className="text-xl font-bold text-center mb-3">Expert Consulting</h3>
              <p className="text-gray-600 text-center">
                Our consultation services provide expert guidance in selecting the best colleges,
                tailored to your goals.
              </p>
            </div>
          </div>
        </div>
      </section>
      
      {/* Premier Institutions Section */}
      <section className="py-20 px-4 bg-red-50 text-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4 text-black">
            Premier Institutions <span className="text-red-400">Across the Globe</span>
          </h2>
          <p className="text-black/80 text-center mb-16 max-w-3xl mx-auto">
            Comprehensive support for institutions and services in top educational
            destinations worldwide.
          </p>
          
          <div className="mb-16 overflow-hidden rounded-xl shadow-2xl">
            <img 
              src="/image.png"
              alt="University Campus" 
              className="w-full h-80 object-cover"
            />
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-8 mb-16">
            <div className="text-center hover:scale-110 transition-all duration-300">
              <img src="/flags/fr.svg" alt="France flag" className="h-16 mx-auto mb-3" />
              <div className="font-bold text-black">France</div>
            </div>
            <div className="text-center hover:scale-110 transition-all duration-300">
              <img src="/flags/uk.svg" alt="UK flag" className="h-16 mx-auto mb-3" />
              <div className="font-bold text-black">UK</div>
            </div>
            <div className="text-center hover:scale-110 transition-all duration-300">
              <img src="/flags/us.svg" alt="USA flag" className="h-16 mx-auto mb-3" />
              <div className="font-bold text-black">USA</div>
            </div>
            <div className="text-center hover:scale-110 transition-all duration-300">
              <img src="/flags/ca.svg" alt="Canada flag" className="h-16 mx-auto mb-3" />
              <div className="font-bold text-black">Canada</div>
            </div>
            <div className="text-center hover:scale-110 transition-all duration-300">
              <img src="/flags/au.svg" alt="Australia flag" className="h-16 mx-auto mb-3" />
              <div className="font-bold text-black">Australia</div>
            </div>
            <div className="text-center hover:scale-110 transition-all duration-300">
              <img src="/flags/ae.svg" alt="UAE flag" className="h-16 mx-auto mb-3" />
              <div className="font-bold text-black">UAE</div>
            </div>
            <div className="text-center hover:scale-110 transition-all duration-300">
              <img src="/flags/ru.svg" alt="Russia flag" className="h-16 mx-auto mb-3" />
              <div className="font-bold text-black">Russia</div>
            </div>
            <div className="text-center hover:scale-110 transition-all duration-300">
              <img src="/flags/germany.svg" alt="Germany flag" className="h-16 mx-auto mb-3" />
              <div className="font-bold text-black">Germany</div>
            </div>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-4xl sm:text-5xl font-bold text-black mb-2">1000+</div>
              <div className="text-black/70">Partner Universities</div>
            </div>
            <div>
              <div className="text-4xl sm:text-5xl font-bold text-black mb-2">2000+</div>
              <div className="text-black/70">Students Guided</div>
            </div>
            <div>
              <div className="text-4xl sm:text-5xl font-bold text-black mb-2">25+</div>
              <div className="text-black/70">Countries Covered</div>
            </div>
            <div>
              <div className="text-4xl sm:text-5xl font-bold text-black mb-2">99%</div>
              <div className="text-black/70">Success Rate</div>
            </div>
          </div>
        </div>
      </section>
      
      {/* Available Top Majors Section */}
      <section className="py-20 px-4 bg-gray-50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4">
            Available in <span className="text-pink-600">Top Majors</span>
          </h2>
          <p className="text-gray-600 text-center mb-16 max-w-3xl mx-auto">
            Explore a wide range of courses across all majors, including Bachelor's,
            Master's, Diploma, and Research programs.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Medical Fields */}
            <div className="bg-pink-50 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-pink-500 flex items-center justify-center text-white">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M19 3H5C3.9 3 3 3.9 3 5v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 3c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm7 13H5v-.23c0-.62.28-1.2.76-1.58C7.47 15.82 9.64 15 12 15s4.53.82 6.24 2.19c.48.38.76.97.76 1.58V19z" fill="currentColor"/>
                  </svg>
                </div>
                <h3 className="text-2xl font-bold">Medical Fields</h3>
              </div>
              
              <div>
                <img 
                  src="doctor.jpg" 
                  alt="Medical Fields" 
                  className="w-full h-48 object-cover rounded-lg mb-6"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-pink-500">❤️</span>
                  <span className="font-medium">General Medicine</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-pink-500">🩺</span>
                  <span className="font-medium">Surgery</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-pink-500">🦷</span>
                  <span className="font-medium">Dentistry</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-pink-500">🧠</span>
                  <span className="font-medium">Psychology</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-pink-500">👨‍⚕️</span>
                  <span className="font-medium">Nursing</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-pink-500">🧘</span>
                  <span className="font-medium">Physiotherapy</span>
                </div>
              </div>
            </div>
            
            {/* Engineering & Arts */}
            <div className="bg-blue-50 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path d="M13.783 15.172l2.121-2.121 5.996 5.996-2.121 2.121-5.996-5.996zm-7.07 0l5.996 5.996-2.121 2.121-5.996-5.996 2.121-2.121z" fill="currentColor"/>
                    <path d="M12 2c-5.522 0-10 4.478-10 10s4.478 10 10 10 10-4.478 10-10-4.478-10-10-10zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z" fill="currentColor"/>
                    <path d="M13 7h-2v6h2V7zm0 8h-2v2h2v-2z" fill="currentColor"/>
                  </svg>
                </div>
                <h3 className="text-2xl font-bold">Engineering & Arts</h3>
              </div>
              
              <div>
                <img 
                  src="/engineering2.jpg" 
                  alt="Engineering & Arts" 
                  className="w-full h-48 object-cover rounded-lg mb-6"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-blue-500">💻</span>
                  <span className="font-medium">Computer Science</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-blue-500">📊</span>
                  <span className="font-medium">Management</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-blue-500">🎨</span>
                  <span className="font-medium">Arts & Design</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-blue-500">🧪</span>
                  <span className="font-medium">Sciences</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-blue-500">🏗️</span>
                  <span className="font-medium">Civil Engineering</span>
                </div>
                <div className="bg-white rounded-lg p-4 flex items-center gap-2">
                  <span className="text-blue-500">🔌</span>
                  <span className="font-medium">Electronics</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      {/* Specialized Support Services Section */}
      <section className="py-20 px-4 bg-red-50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4">
            <span className="text-pink-600">Specialized</span> Support Services
          </h2>
          <p className="text-gray-600 text-center mb-16 max-w-3xl mx-auto">
            Beyond basic consultation, we provide comprehensive support services to
            ensure your complete success.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Visa & Immigration */}
            <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-2xl transition-transform hover:scale-105">
              <div className="mb-6 rounded-xl overflow-hidden">
                <img 
                  src="https://images.unsplash.com/photo-1556741533-6e6a62bd8b49?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=80" 
                  alt="Visa & Immigration" 
                  className="w-full h-48 object-cover"
                />
              </div>
              
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-pink-100 flex items-center justify-center">
                  <svg width="24" height="24" fill="none" viewBox="0 0 24 24" className="text-pink-600">
                    <path d="M20 4H4C2.9 4 2 4.9 2 6v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-7 2h2.5v12H13V6zm-2 12H8.5V6H11v12zM4 6h2.5v12H4V6zm16 12h-2.5V6H20v12z" fill="currentColor"/>
                  </svg>
                </div>
                <h3 className="text-xl font-bold">Visa & Immigration</h3>
              </div>
              
              <p className="text-gray-600 mb-5">
                Our dedicated visa and immigration team ensures you navigate the complexities of
                the visa application process with ease and efficiency, guaranteeing a smooth
                transition to your studies abroad.
              </p>
              
              <ul className="space-y-3">
                <li className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-pink-500 shrink-0">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                  </svg>
                  <span>Document preparation assistance</span>
                </li>
                <li className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-pink-500 shrink-0">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                  </svg>
                  <span>Interview preparation coaching</span>
                </li>
                <li className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-pink-500 shrink-0">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                  </svg>
                  <span>Application tracking support</span>
                </li>
              </ul>
            </div>
            
            {/* Language & Test Prep */}
            <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-2xl transition-transform hover:scale-105">
              <div className="mb-6 rounded-xl overflow-hidden">
                <img 
                  src="https://images.unsplash.com/photo-1434030216411-0b793f4b4173?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2070&q=80" 
                  alt="Language & Test Prep" 
                  className="w-full h-48 object-cover"
                />
              </div>
              
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <svg width="24" height="24" fill="none" viewBox="0 0 24 24" className="text-blue-600">
                    <path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z" fill="white"/>
                  </svg>
                </div>
                <h3 className="text-xl font-bold">Language & Test Prep</h3>
              </div>
              
              <p className="text-gray-600 mb-5">
                Get ahead with our expert guidance in language skills and test preparation to
                enhance your study abroad experience with comprehensive training programs.
              </p>
              
              <ul className="space-y-3">
                <li className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-blue-500 shrink-0">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                  </svg>
                  <span>IELTS/TOEFL preparation</span>
                </li>
                <li className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-blue-500 shrink-0">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                  </svg>
                  <span>GRE/GMAT coaching</span>
                </li>
                <li className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-blue-500 shrink-0">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                  </svg>
                  <span>Local language basics</span>
                </li>
              </ul>
            </div>
            
            {/* Loan & Accommodation */}
            <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-2xl transition-transform hover:scale-105">
              <div className="mb-6 rounded-xl overflow-hidden">
                <img 
                  src="https://images.unsplash.com/photo-1555854877-bab0e564b8d5?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=2069&q=80" 
                  alt="Loan & Accommodation" 
                  className="w-full h-48 object-cover"
                />
              </div>
              
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-pink-100 flex items-center justify-center">
                  <svg width="24" height="24" fill="none" viewBox="0 0 24 24" className="text-pink-600">
                    <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5z" fill="currentColor"/>
                  </svg>
                </div>
                <h3 className="text-xl font-bold">Loan & Accommodation</h3>
              </div>
              
              <p className="text-gray-600 mb-5">
                We assist with navigating loan options and securing comfortable
                accommodation, crafted to meet your needs while studying abroad with
                personalized support.
              </p>
              
              <ul className="space-y-3">
                <li className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-pink-500 shrink-0">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                  </svg>
                  <span>Education loan guidance</span>
                </li>
                <li className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-pink-500 shrink-0">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                  </svg>
                  <span>Housing placement assistance</span>
                </li>
                <li className="flex items-center gap-2">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-pink-500 shrink-0">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                  </svg>
                  <span>Budget planning support</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
      
      {/* Step by Step Process Section - New Timeline Design */}
      <section className="py-24 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4">
            Our <span className="text-pink-600">Comprehensive</span> Student Journey
          </h2>
          <p className="text-gray-600 text-center mb-20 max-w-3xl mx-auto">
            A structured roadmap from initial consultation to settling abroad - your complete international education journey simplified.
          </p>
          
          <div className="relative">
            {/* Vertical Line bg-gradient-to-b from-pink-500 via-red-600 to-red-700*/}
            <div className="absolute left-1/2 transform -translate-x-1/2 h-full w-1 bg-red-500 "></div>
            
            {/* Step 1 */}
            <div className="relative mb-16">
              <div className="flex items-center justify-center">
                <div className="absolute left-1/2 transform -translate-x-1/2 z-10">
                  <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M20 4H4C2.9 4 2 4.9 2 6v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-9 13H7v-2h4v2zm0-4H7v-2h4v2zm0-4H7V7h4v2zm6 8h-4v-2h4v2zm0-4h-4v-2h4v2zm0-4h-4V7h4v2z" fill="white"/>
                    </svg>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                  <div className="md:text-right pr-0 md:pr-8 flex items-center justify-end">
                    <div className="bg-pink-50 rounded-xl p-6 shadow-md hover:shadow-xl hover:scale-105 transition-all duration-300 max-w-md ml-auto">
                      <h3 className="text-xl font-bold mb-2">1. Initial Consultation</h3>
                      <p className="text-gray-600">
                        We start with understanding your goals, preferences, and academic background 
                        to create a personalized education plan.
                      </p>
                    </div>
                  </div>
                  <div className="pl-0 md:pl-8"></div>
                </div>
              </div>
            </div>
            
            {/* Step 2 */}
            <div className="relative mb-16">
              <div className="flex items-center justify-center">
                <div className="absolute left-1/2 transform -translate-x-1/2 z-10">
                  <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="white"/>
                    </svg>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                  <div className="md:text-right pr-0 md:pr-8"></div>
                  <div className="pl-0 md:pl-8 flex items-center">
                    <div className="bg-blue-50 rounded-xl p-6 shadow-md hover:shadow-xl hover:scale-105 transition-all duration-300 max-w-md">
                      <h3 className="text-xl font-bold mb-2">2. College Selection</h3>
                      <p className="text-gray-600">
                        Based on your profile, we identify and recommend the best-fit universities 
                        and programs that align with your career aspirations.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Step 3 */}
            <div className="relative mb-16">
              <div className="flex items-center justify-center">
                <div className="absolute left-1/2 transform -translate-x-1/2 z-10">
                  <div className="w-12 h-12 bg-pink-500 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M14 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6zm-2 8c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm4 8H8v-1.5c0-1.1 2-2 4-2s4 .9 4 2V18z" fill="white"/>
                    </svg>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                  <div className="md:text-right pr-0 md:pr-8 flex items-center justify-end">
                    <div className="bg-pink-50 rounded-xl p-6 shadow-md hover:shadow-xl hover:scale-105 transition-all duration-300 max-w-md ml-auto">
                      <h3 className="text-xl font-bold mb-2">3. Application Preparation</h3>
                      <p className="text-gray-600">
                        We guide you through the entire application process, including document 
                        preparation, essays, and submission strategies.
                      </p>
                    </div>
                  </div>
                  <div className="pl-0 md:pl-8"></div>
                </div>
              </div>
            </div>
            
            {/* Step 4 - Financial Planning */}
            <div className="relative mb-16">
              <div className="flex items-center justify-center">
                <div className="absolute left-1/2 transform -translate-x-1/2 z-10">
                  <div className="w-12 h-12 bg-green-600 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z" fill="white"/>
                    </svg>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                  <div className="md:text-right pr-0 md:pr-8"></div>
                  <div className="pl-0 md:pl-8 flex items-center">
                    <div className="bg-green-50 rounded-xl p-6 shadow-md hover:shadow-xl hover:scale-105 transition-all duration-300 max-w-md">
                      <h3 className="text-xl font-bold mb-2">4. Financial Planning</h3>
                      <p className="text-gray-600">
                        We assist with scholarship applications and education loan options, helping you 
                        secure the financial support needed for your international education.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Step 5 - Visa Processing */}
            <div className="relative mb-16">
              <div className="flex items-center justify-center">
                <div className="absolute left-1/2 transform -translate-x-1/2 z-10">
                  <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z" fill="white"/>
                    </svg>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                  <div className="md:text-right pr-0 md:pr-8 flex items-center justify-end">
                    <div className="bg-purple-50 rounded-xl p-6 shadow-md hover:shadow-xl hover:scale-105 transition-all duration-300 max-w-md ml-auto">
                      <h3 className="text-xl font-bold mb-2">5. Visa Processing</h3>
                      <p className="text-gray-600">
                        Our expert team guides you through the entire visa process, including document preparation,
                        application submission, and interview preparation.
                      </p>
                    </div>
                  </div>
                  <div className="pl-0 md:pl-8"></div>
                </div>
              </div>
            </div>
            
            {/* Step 6 - Language & Test Training */}
            <div className="relative mb-16">
              <div className="flex items-center justify-center">
                <div className="absolute left-1/2 transform -translate-x-1/2 z-10">
                  <div className="w-12 h-12 bg-blue-500 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z" fill="white"/>
                    </svg>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                  <div className="md:text-right pr-0 md:pr-8"></div>
                  <div className="pl-0 md:pl-8 flex items-center">
                    <div className="bg-blue-50 rounded-xl p-6 shadow-md hover:shadow-xl hover:scale-105 transition-all duration-300 max-w-md">
                      <h3 className="text-xl font-bold mb-2">6. Language & Test Training <span className="text-sm text-gray-500">(Optional)</span></h3>
                      <p className="text-gray-600">
                        If needed, we offer comprehensive preparation for language proficiency tests 
                        like IELTS, TOEFL, and other standardized examinations.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Step 7 - Accommodation */}
            <div className="relative">
              <div className="flex items-center justify-center">
                <div className="absolute left-1/2 transform -translate-x-1/2 z-10">
                  <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5z" fill="white"/>
                    </svg>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
                  <div className="md:text-right pr-0 md:pr-8 flex items-center justify-end">
                    <div className="bg-orange-50 rounded-xl p-6 shadow-md hover:shadow-xl hover:scale-105 transition-all duration-300 max-w-md ml-auto">
                      <h3 className="text-xl font-bold mb-2">7. Accommodation Assistance</h3>
                      <p className="text-gray-600">
                        We help secure comfortable and convenient accommodation options that suit your
                        budget and preferences for a smooth transition abroad.
                      </p>
                    </div>
                  </div>
                  <div className="pl-0 md:pl-8"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Students Choose Us Section */}
      <section className="py-20 px-4 bg-red-50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-16">
            Why Students Choose Us
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            {/* Proven Track Record */}
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 rounded-full bg-gradient-to-r from-teal-400 to-blue-400 flex items-center justify-center mb-6 shadow-xl transition-transform duration-300 hover:scale-110">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-white">
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" fill="currentColor"/>
                </svg>
              </div>
              <h3 className="text-xl font-bold mb-4">Proven Track Record</h3>
              <p className="text-gray-600">
                Over 5000 students successfully placed in top universities worldwide with a 95% success rate.
              </p>
            </div>
            
            {/* Expert Guidance */}
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 rounded-full bg-gradient-to-r from-purple-400 to-pink-400 flex items-center justify-center mb-6 shadow-xl transition-transform duration-300 hover:scale-110">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-white">
                  <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" fill="currentColor"/>
                </svg>
              </div>
              <h3 className="text-xl font-bold mb-4">Expert Guidance</h3>
              <p className="text-gray-600">
                Personalized consultation from experienced education counselors who understand your unique goals.
              </p>
            </div>
            
            {/* Global Network */}
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 rounded-full bg-gradient-to-r from-orange-400 to-red-400 flex items-center justify-center mb-6 shadow-xl transition-transform duration-300 hover:scale-110">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="text-white">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" fill="currentColor"/>
                </svg>
              </div>
              <h3 className="text-xl font-bold mb-4">Global Network</h3>
              <p className="text-gray-600">
                Strong partnerships with premier institutions across 8 countries ensuring quality education opportunities.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="bg-gray-100 py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold text-center mb-16">What Our Students Say</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Testimonial 1 */}
            <div className="bg-white rounded-xl shadow-md p-8">
              <div className="flex gap-1 mb-4 text-yellow-400">
                {[...Array(5)].map((_, i) => (
                  <svg key={i} width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                  </svg>
                ))}
              </div>
              <p className="text-gray-600 italic mb-6">
                "The consultants were incredibly helpful in guiding me through the entire process. I'm now studying at my dream university in the UK!"
              </p>
              <div className="flex items-center gap-3">
                <img src="https://randomuser.me/api/portraits/women/32.jpg" alt="Student" className="w-10 h-10 rounded-full" />
                <div>
                  <h4 className="font-semibold">Priya Sharma</h4>
                  <p className="text-sm text-gray-500">MSc Finance, University of Manchester</p>
                </div>
              </div>
            </div>
            
            {/* Testimonial 2 */}
            <div className="bg-white rounded-xl shadow-md p-8">
              <div className="flex gap-1 mb-4 text-yellow-400">
                {[...Array(5)].map((_, i) => (
                  <svg key={i} width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                  </svg>
                ))}
              </div>
              <p className="text-gray-600 italic mb-6">
                "From university selection to visa approval, the team was with me at every step. Couldn't have done it without them!"
              </p>
              <div className="flex items-center gap-3">
                <img src="https://randomuser.me/api/portraits/men/45.jpg" alt="Student" className="w-10 h-10 rounded-full" />
                <div>
                  <h4 className="font-semibold">Rajiv Mehta</h4>
                  <p className="text-sm text-gray-500">MS Computer Science, University of Toronto</p>
                </div>
              </div>
            </div>
            
            {/* Testimonial 3 */}
            <div className="bg-white rounded-xl shadow-md p-8">
              <div className="flex gap-1 mb-4 text-yellow-400">
                {[...Array(5)].map((_, i) => (
                  <svg key={i} width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                  </svg>
                ))}
              </div>
              <p className="text-gray-600 italic mb-6">
                "The personalized approach to my application strategy helped me secure scholarships at multiple universities!"
              </p>
              <div className="flex items-center gap-3">
                <img src="https://randomuser.me/api/portraits/women/54.jpg" alt="Student" className="w-10 h-10 rounded-full" />
                <div>
                  <h4 className="font-semibold">Ananya Krishnan</h4>
                  <p className="text-sm text-gray-500">MBA, Australian National University</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      {/* CTA Section */}
      <section className="py-20 px-4 bg-red-400">
        <div className="max-w-6xl mx-auto text-center text-white">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">
            Ready to Begin Your Educational Journey?
          </h2>
          <p className="text-lg sm:text-xl mb-8 max-w-3xl mx-auto">
            Schedule a free consuldtation with our education experts and take the first step towards your dream university.
          </p>
          
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <button
              type="button"
              onClick={() => setShowCounselingForm(true)}
              className="bg-white text-pink-600 px-8 py-3 rounded-full font-semibold flex items-center justify-center gap-2 hover:bg-gray-100 active:bg-gray-200 transition-colors cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
              </svg>
              Book Free Consultation
            </button>
            
            <button 
              type="button"
              onClick={() => window.open('/brochure.pdf', '_blank')}
              className="border-2 border-white text-white px-8 py-3 rounded-full font-semibold flex items-center justify-center gap-2 hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
              Download Brochure
            </button>
          </div>
        </div>
      </section>
      
      {/* Floating Down Arrow */}
      <button 
        onClick={scrollToNextSection}
        className="fixed bottom-6 right-6 z-40 bg-red-500 hover:bg-red-600 text-white w-12 h-12 rounded-full flex items-center justify-center shadow-lg hover:shadow-xl "
        aria-label="Scroll to next section"
      >
        <svg 
          xmlns="http://www.w3.org/2000/svg" 
          className="h-6 w-6" 
          fill="none" 
          viewBox="0 0 24 24" 
          stroke="currentColor"
        >
          <path 
            strokeLinecap="round" 
            strokeLinejoin="round" 
            strokeWidth={2} 
            d="M19 14l-7 7m0 0l-7-7m7 7V3" 
          />
        </svg>
      </button>

      {/* Counseling Form Popup */}
      {showCounselingForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-gray-200 flex justify-between items-center rounded-t-2xl">
              <h2 className="text-2xl font-bold text-center text-red-400 mb-0">Book Free Consultation</h2>
              <button
                onClick={() => setShowCounselingForm(false)}
                className="text-gray-500 hover:text-gray-700 transition-colors"
                aria-label="Close"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {/* Progress Indicator */}
              {isSubmitting && (
                <div className="mb-4">
                  <div className="flex items-center justify-center gap-3 mb-2">
                    <svg className="animate-spin h-5 w-5 text-red-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span className="text-red-400 font-medium">Sending your request...</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                    <div className="bg-gradient-to-r from-red-300 to-red-400 h-2 rounded-full animate-progress"></div>
                  </div>
                </div>
              )}

              {submitStatus && (
                <div className={`p-4 rounded-lg ${submitStatus.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                  {submitStatus.message}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    id="fullName"
                    value={formData.fullName}
                    onChange={handleInputChange}
                    required
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-300"
                    placeholder="Your full name"
                  />
                </div>

                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    id="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-300"
                    placeholder="your.email@example.com"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    required
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-300"
                    placeholder="+1 (555) 000-0000"
                  />
                </div>

                <div>
                  <label htmlFor="preferredCountry" className="block text-sm font-medium text-gray-700 mb-1">
                    Preferred Country
                  </label>
                  <select
                    id="preferredCountry"
                    value={formData.preferredCountry}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-300"
                  >
                    <option value="">Select a country</option>
                    <option value="USA">USA</option>
                    <option value="UK">UK</option>
                    <option value="Canada">Canada</option>
                    <option value="Australia">Australia</option>
                    <option value="Germany">Germany</option>
                    <option value="France">France</option>
                    <option value="Singapore">Singapore</option>
                    <option value="New Zealand">New Zealand</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="interestedCourse" className="block text-sm font-medium text-gray-700 mb-1">
                    Interested Course
                  </label>
                  <input
                    type="text"
                    id="interestedCourse"
                    value={formData.interestedCourse}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-300"
                    placeholder="e.g., Computer Science"
                  />
                </div>

                <div>
                  <label htmlFor="preferredDate" className="block text-sm font-medium text-gray-700 mb-1">
                    Preferred Consultation Date
                  </label>
                  <input
                    type="date"
                    id="preferredDate"
                    value={formData.preferredDate}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-300"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-1">
                  Additional Message
                </label>
                <textarea
                  id="message"
                  value={formData.message}
                  onChange={handleInputChange}
                  rows={4}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-300"
                  placeholder="Tell us about your goals, concerns, or any specific questions..."
                ></textarea>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`flex-1 bg-red-400 text-white py-3 rounded-lg font-semibold hover:bg-red-500 transition-colors ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Request'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCounselingForm(false)}
                  className="px-6 py-3 border border-gray-300 rounded-lg font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <NavigationShortcuts />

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