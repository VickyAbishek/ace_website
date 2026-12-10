import React from 'react';
import Image from 'next/image';

export default function EducationJourney() {
  return (
    <section className="w-full bg-white">
      {/* Section header */}
      <div className="w-full text-center px-8 py-12">
        <p className="text-teal-400 uppercase letter-spacing-wide mb-2">How It Works</p>
        <h2 className="text-4xl md:text-5xl font-extrabold text-slate-800 mb-2">
          Your Journey With Ace
        </h2>
        <div className="w-16 h-1 bg-teal-400 mx-auto mb-4"></div>
        <p className="text-gray-600 max-w-2xl mx-auto">
          We've simplified the complex process of studying abroad into clear, manageable steps.
        </p>
      </div>

      {/* timeline + image wrapper */}
      <div className="flex flex-col lg:flex-row">
        {/* timeline half: align right up to center */}
        <div className="w-full lg:w-1/2 flex justify-end">
          <div className="max-w-3xl p-8 flex flex-col justify-center ">
            {/* Step 1 */}
            <div className="flex items-start mb-8">
              <div className="flex flex-col items-center">
                <span className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-red-400 text-2xl border-2 font-extrabold">
                  1
                </span> 
                <div className="w-px bg-gray-300 flex-1 mt-2"></div>
              </div>
              <div className="ml-6 flex-1">
                <h3 className="font-extrabold text-xl text-red-400 mb-2">Free Consultation</h3>
                <p className="text-gray-600 whitespace-pre-line mt-2">
                  {`Receive a personalized one-on-one call with our expert counselors. Explore the ideal study paths and institutions tailored to your goals.`}
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex items-start mb-8">
              <div className="relative flex flex-col items-center">
                <div className="absolute -top-14 w-px h-14 bg-gray-300"></div>
                <span className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-red-400 text-2xl border-2 font-extrabold">
                  2
                </span>
                <div className="w-px bg-gray-300 flex-1 mt-2"></div>
              </div>
              <div className="ml-6 flex-1">
                <h3 className="font-extrabold text-xl text-red-400 mb-2">Personalized Planning</h3>
                <p className="text-gray-600 whitespace-pre-line mt-2">
                  {`Develop a tailored study plan based on your academic profile. Set achievable milestones and deadlines to track your progress.`}
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex items-start mb-8">
              <div className="relative flex flex-col items-center">
                <div className="absolute -top-14 w-px h-14 bg-gray-300"></div>
                <span className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-red-400 text-2xl border-2 font-extrabold">
                  3
                </span>
                <div className="w-px bg-gray-300 flex-1 mt-2"></div>
              </div>
              <div className="ml-6 flex-1">
                <h3 className="font-extrabold text-xl text-red-400 mb-2">Application Submission</h3>
                <p className="text-gray-600 whitespace-pre-line mt-2">
                  {`Complete all application forms accurately and thoroughly. Submit your applications ahead of institutional deadlines.`}
                </p>
              </div>
            </div>

            {/* Step 4 */}
            <div className="flex items-start mb-8">
              <div className="relative flex flex-col items-center">
                <div className="absolute -top-14 w-px h-14 bg-gray-300"></div>
                <span className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-red-400 text-2xl border-2 font-extrabold">
                  4
                </span>
              </div>
              <div className="ml-6 flex-1">
                <h3 className="font-extrabold text-xl text-red-400 mb-2">Visa & Pre Departure</h3>
                <p className="text-gray-600 whitespace-pre-line mt-2">
                  {`Prepare and submit visa documentation with expert support. Attend pre-departure orientation for a smooth transition.`}
                </p>
              </div>
            </div>

            {/* Step 5 */}
            <div className="flex items-start mb-8">
              <div className="relative flex flex-col items-center">
                <div className="absolute -top-14 w-px h-14 bg-gray-300"></div>
                <span className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-red-400 text-2xl border-2 font-extrabold">
                  5
                </span>
              </div>
              <div className="ml-6 flex-1">
                <h3 className="font-extrabold text-xl text-red-400 mb-2">Documents Pre Check</h3>
                <p className="text-gray-600 whitespace-pre-line mt-2">
                  {`Finalize your travel plans and pack essentials confidently. Kickstart your academic journey with orientation sessions.`}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* image half: align left */}
        <div className="w-full lg:w-1/2 flex justify-start p-8">
          <Image
            src="/classroom.jpg"
            alt="Education Journey"
            width={500}
            height={600}
            className="object-cover h-full rounded-2xl shadow-lg"
          />
        </div>
      </div>
    </section>
  );
}