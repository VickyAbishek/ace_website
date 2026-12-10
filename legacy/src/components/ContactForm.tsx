'use client';

import React, { useState } from 'react';

export default function ContactForm() {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    country: 'Select country',
    message: '',
    privacyConsent: false,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;

    if (type === 'checkbox') {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!formData.fullName || !formData.email || !formData.phone) {
      setSubmitStatus({
        type: 'error',
        message: 'Please fill in all required fields.',
      });
      return;
    }

    if (!formData.privacyConsent) {
      setSubmitStatus({
        type: 'error',
        message: 'Please agree to the Privacy Policy to continue.',
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus({ type: null, message: '' });

    try {
      // Prepare email content
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1a2950;">New Consultation Request</h2>
          <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px;">
            <p><strong>Full Name:</strong> ${formData.fullName}</p>
            <p><strong>Email:</strong> ${formData.email}</p>
            <p><strong>Phone:</strong> ${formData.phone}</p>
            <p><strong>Interested Country:</strong> ${formData.country}</p>
            <p><strong>Message:</strong></p>
            <p>${formData.message || 'No message provided'}</p>
          </div>
          <p style="margin-top: 20px; color: #666; font-size: 12px;">
            This inquiry was submitted through the ACE Institutions website contact form.
          </p>
        </div>
      `;

      // Send email via API
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: process.env.NEXT_PUBLIC_CONTACT_EMAIL || 'info@aceinstitutions.com',
          subject: `New Consultation Request from ${formData.fullName}`,
          html: emailHtml,
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setSubmitStatus({
          type: 'success',
          message: 'Thank you! Your consultation request has been sent. We will contact you soon.',
        });
        // Reset form
        setFormData({
          fullName: '',
          email: '',
          phone: '',
          country: 'Select country',
          message: '',
          privacyConsent: false,
        });
      } else {
        throw new Error(result.error || 'Failed to send email');
      }
    } catch (error) {
      setSubmitStatus({
        type: 'error',
        message: 'Failed to send your request. Please try again or contact us directly.',
      });
      console.error('Form submission error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="py-28 px-4 bg-red-200">
      <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-12">
        {/* Left: Contact Info */}
        <div className="flex-1 flex flex-col justify-center pl-2 pr-4">
          <p className="text-teal-500 font-semibold mb-6 text-lg lg:text-xl">GET IN TOUCH</p>
          <h2 className="text-5xl font-extrabold text-[#1a2950] mb-8 leading-tight">
            Let's Discuss Your Study Abroad Plans
          </h2>
          <p className="text-gray-700 mb-12 text-xl lg:text-2xl">
            Have questions or need personalized advice? Our education experts are here to guide you.
          </p>
          <ul className="space-y-8 mb-12">
            <li className="flex items-center">
              <span className="flex-shrink-0 mr-5 w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span className="text-gray-800 text-lg lg:text-xl">Free initial consultation with expert counselors</span>
            </li>
            <li className="flex items-center">
              <span className="flex-shrink-0 mr-5 w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span className="text-gray-800 text-lg lg:text-xl">Personalized university and course recommendations</span>
            </li>
            <li className="flex items-center">
              <span className="flex-shrink-0 mr-5 w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span className="text-gray-800 text-lg lg:text-xl">Scholarship and funding options assessment</span>
            </li>
          </ul>
        </div>
        {/* Right: Form */}
        <div className="flex-1 bg-white rounded-2xl shadow-lg p-10">
          <h3 className="text-3xl font-extrabold text-slate-800 mb-6">Get Your Free Expert Consultation</h3>

          {submitStatus.type && (
            <div
              className={`mb-6 p-4 rounded-lg ${
                submitStatus.type === 'success'
                  ? 'bg-green-100 text-green-800 border border-green-300'
                  : 'bg-red-100 text-red-800 border border-red-300'
              }`}
            >
              {submitStatus.message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex-1">
                <label className="block font-semibold mb-2 text-slate-800">Full Name *</label>
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleInputChange}
                  required
                  className="w-full border border-gray-200 rounded-lg px-4 py-2 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                  placeholder="Your full name"
                />
              </div>
              <div className="flex-1">
                <label className="block font-semibold mb-2 text-slate-800">Email Address *</label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  className="w-full border border-gray-200 rounded-lg px-4 py-2 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                  placeholder="Your email"
                />
              </div>
            </div>
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex-1">
                <label className="block font-semibold mb-2 text-slate-800">Phone Number *</label>
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  required
                  className="w-full border border-gray-200 rounded-lg px-4 py-2 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                  placeholder="Your phone number"
                />
              </div>
              <div className="flex-1">
                <label className="block font-semibold mb-2 text-slate-800">Interested Country</label>
                <select
                  name="country"
                  value={formData.country}
                  onChange={handleInputChange}
                  className="w-full border border-gray-200 rounded-lg px-4 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-200"
                >
                  <option>Select country</option>
                  <option>Any</option>
                  <option>USA</option>
                  <option>UK</option>
                  <option>Canada</option>
                  <option>Australia</option>
                  <option>Germany</option>
                  <option>France</option>
                  <option>Japan</option>
                  <option>Singapore</option>
                  <option>Netherlands</option>
                  <option>Sweden</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-2 text-slate-800">Your Message</label>
              <textarea
                name="message"
                value={formData.message}
                onChange={handleInputChange}
                className="w-full border border-gray-200 rounded-lg px-4 py-2 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-200"
                rows={4}
                placeholder="Tell us about your study abroad plans"
              ></textarea>
            </div>
            <div className="flex items-start">
              <input
                type="checkbox"
                name="privacyConsent"
                checked={formData.privacyConsent}
                onChange={handleInputChange}
                className="mt-1 mr-2"
                id="privacy"
              />
              <label htmlFor="privacy" className="text-sm text-slate-800">
                I agree to the <a href="#" className="text-blue-600 underline">Privacy Policy</a> and consent to being contacted regarding my inquiry.
              </label>
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`w-full font-bold bg-gradient-to-r from-red-600 to-red-300 text-gray-100 text-2xl py-3 rounded-lg mt-2 transition-all duration-300 ease-in-out transform hover:scale-105 hover:shadow-xl hover:bg-gradient-to-r hover:from-red-700 hover:to-red-400 ${
                isSubmitting ? 'opacity-60 cursor-not-allowed' : ''
              }`}
            >
              {isSubmitting ? 'Sending...' : 'Book my consultation'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
