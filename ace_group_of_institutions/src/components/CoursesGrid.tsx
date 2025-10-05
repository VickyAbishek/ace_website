'use client'
import React, { useState } from 'react'
import TopBar from './TopBar'
import ScrollDownButton from './ScrollDownButton'
import ReactDOM from 'react-dom'
import NavigationShortcuts from './NavigationShortcuts'

// --- Course Data JSON ---
export const coursesData = [
  {
    title: "UPSC Civil Services",
    category: "Government Exams",
    description: "Comprehensive UPSC preparation with experienced faculty and proven methodology.",
    nextBatch: "August 15, 2024",
    duration: "12 months",
    icon: "🏛️",
    mode: "Offline",
    aboutExam: "UPSC Civil Services Examination is conducted by Union Public Service Commission for recruitment to various Group A and Group B services.",
    courseDetails: "Comprehensive UPSC preparation with experienced faculty and proven methodology.",
    batches: [
      {
        name: "Morning Batch",
        startDate: "2024-08-15",
        timing: "9:00 AM - 1:00 PM",
        duration: "12 months",
      },
      {
        name: "Evening Batch",
        startDate: "2024-08-20",
        timing: "5:00 PM - 9:00 PM",
        duration: "12 months",
      },
      {
        name: "Weekend Batch",
        startDate: "2024-08-25",
        timing: "9:00 AM - 5:00 PM",
        duration: "14 months",
      },
    ],
    features: [
      "Weekly mock tests",
      "Current affairs updates",
      "Answer writing practice",
      "Personal mentorship",
      "Study materials included",
    ],
  },
  {
    title: "NEET Medical",
    category: "Medical",
    description: "Expert NEET coaching with focus on Biology, Chemistry, and Physics.",
    nextBatch: "September 5, 2025",
    duration: "18 months",
    icon: "🧬",
    mode: "Offline",
    aboutExam: "NEET is the national level entrance exam for medical courses in India.",
    courseDetails: "Expert NEET coaching with focus on Biology, Chemistry, and Physics.",
    batches: [
      {
        name: "Morning Batch",
        startDate: "2025-09-05",
        timing: "8:00 AM - 12:00 PM",
        duration: "18 months",
      },
      {
        name: "Weekend Batch",
        startDate: "2025-09-10",
        timing: "9:00 AM - 5:00 PM",
        duration: "20 months",
      },
    ],
    features: [
      "Experienced faculty for Biology, Chemistry, Physics",
      "Doubt clearing sessions",
      "Regular practice tests",
      "Comprehensive study material",
      "Personal mentorship",
    ],
  },
  {
    title: "JEE Main & Advanced",
    category: "Engineering",
    description: "Complete JEE preparation with IIT alumni faculty and proven results.",
    nextBatch: "August 20, 2025",
    duration: "24 months",
    icon: "⚙️",
    mode: "Offline",
    aboutExam: "JEE Main & Advanced are entrance exams for engineering colleges in India.",
    courseDetails: "Complete JEE preparation with IIT alumni faculty and proven results.",
    batches: [
      {
        name: "Morning Batch",
        startDate: "2025-08-20",
        timing: "7:00 AM - 11:00 AM",
        duration: "24 months",
      },
      {
        name: "Evening Batch",
        startDate: "2025-08-25",
        timing: "4:00 PM - 8:00 PM",
        duration: "24 months",
      },
    ],
    features: [
      "IIT alumni faculty",
      "Advanced problem solving sessions",
      "Regular mock tests",
      "Doubt clearing classes",
      "Study materials included",
    ],
  },
  {
    title: "CAT MBA",
    category: "MBA",
    description: "CAT preparation with focus on Quantitative Aptitude, Verbal, and Logical Reasoning.",
    nextBatch: "August 9, 2025",
    duration: "8 months",
    icon: "📊",
    mode: "Online",
    aboutExam: "CAT is the entrance exam for MBA programs in India.",
    courseDetails: "CAT preparation with focus on Quantitative Aptitude, Verbal, and Logical Reasoning.",
    batches: [
      {
        name: "Online Batch",
        startDate: "2025-08-09",
        timing: "6:00 PM - 8:00 PM",
        duration: "8 months",
      },
    ],
    features: [
      "Live online classes",
      "Sectional tests",
      "Mock interviews",
      "Personal mentorship",
      "Study materials included",
    ],
  },
  {
    title: "TNPSC Group Services",
    category: "Government Exams",
    description: "Complete TNPSC preparation with Tamil Nadu specific syllabus coverage.",
    nextBatch: "September 10, 2024",
    duration: "10 months",
    icon: "🏛️",
    mode: "Offline",
    aboutExam: "TNPSC Group Services exam is conducted for recruitment to Tamil Nadu state government services.",
    courseDetails: "Complete TNPSC preparation with Tamil Nadu specific syllabus coverage.",
    batches: [
      {
        name: "Morning Batch",
        startDate: "2024-09-10",
        timing: "8:00 AM - 12:00 PM",
        duration: "10 months",
      },
    ],
    features: [
      "Tamil Nadu syllabus focus",
      "Current affairs updates",
      "Mock tests",
      "Personal mentorship",
      "Study materials included",
    ],
  },
  {
    title: "SSC CGL & CHSL",
    category: "Government Exams",
    description: "SSC preparation with focus on Quantitative Aptitude, Reasoning, and General Knowledge.",
    nextBatch: "August 25, 2024",
    duration: "6 months",
    icon: "📚",
    mode: "Online",
    aboutExam: "SSC CGL & CHSL are exams for recruitment to various posts in Government of India.",
    courseDetails: "SSC preparation with focus on Quantitative Aptitude, Reasoning, and General Knowledge.",
    batches: [
      {
        name: "Online Batch",
        startDate: "2024-08-25",
        timing: "7:00 PM - 9:00 PM",
        duration: "6 months",
      },
    ],
    features: [
      "Live online classes",
      "Practice questions",
      "Mock tests",
      "Personal mentorship",
      "Study materials included",
    ],
  },
]

// --- Typescript type for course ---
type Course = typeof coursesData[number];

function CourseDetailsModal({
  open,
  onClose,
  course,
}: {
  open: boolean
  onClose: () => void
  course: Course | null
}) {
  const [tab, setTab] = useState<'Overview' | 'Batches' | 'Features'>('Overview')

  if (!open || !course) return null

  return ReactDOM.createPortal(
    <div className="fixed z-50 inset-0 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/30" aria-hidden="true" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl max-w-2xl w-full mx-4 p-6 z-10">
        <button
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-2xl"
          onClick={onClose}
          aria-label="Close"
        >
          &times;
        </button>
        <div className="flex items-center gap-3 mb-4">
          <span
            className="text-[56px] leading-none"
            style={{ fontSize: 56, lineHeight: 1 }}
          >
            {course.icon}
          </span>
          <span className="text-2xl font-bold">{course.title}</span>
        </div>
        <div className="w-full mb-6">
          <div className="flex w-full bg-gray-100 rounded-lg p-1.5">
            {['Overview', 'Batches', 'Features'].map((t) => (
              <button
                key={t}
                className={`flex-1 px-5 py-2 rounded-lg text-base font-medium transition ${
                  tab === t
                    ? 'bg-white shadow text-black font-semibold'
                    : 'bg-gray-100 text-gray-500'
                }`}
                onClick={() => setTab(t as any)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="px-1 pb-2">
          {tab === 'Overview' && (
            <>
              <div className="mb-4">
                <div className="font-bold text-lg mb-1">About the Exam</div>
                <div className="text-gray-700 mb-4">
                  {course.aboutExam}
                </div>
                <div className="font-bold text-lg mb-1">Course Details</div>
                <div className="text-gray-700">{course.courseDetails}</div>
              </div>
            </>
          )}
          {tab === 'Batches' && (
            <div>
              <div className="font-bold text-lg mb-4">Upcoming Batches</div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm border-separate border-spacing-0">
                  <thead>
                    <tr className="bg-gray-50 text-gray-700 font-semibold">
                      <th className="px-4 py-3 text-left">Batch Name</th>
                      <th className="px-4 py-3 text-left">Start Date</th>
                      <th className="px-4 py-3 text-left">Timing</th>
                      <th className="px-4 py-3 text-left">Duration</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {course.batches.map((batch) => (
                      <tr className="border-b" key={batch.name}>
                        <td className="px-4 py-3">{batch.name}</td>
                        <td className="px-4 py-3">{batch.startDate}</td>
                        <td className="px-4 py-3">{batch.timing}</td>
                        <td className="px-4 py-3">{batch.duration}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {tab === 'Features' && (
            <div>
              <div className="font-bold text-lg mb-4">Course Features</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {course.features.map((feature) => (
                  <div key={feature} className="flex items-center bg-blue-50 rounded-xl px-4 py-3">
                    <StarIcon />
                    <span className="font-medium text-gray-900">{feature}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="flex gap-4 mt-6">
          <button className="flex-1 bg-gradient-to-r from-blue-600 to-purple-500 text-white py-3 rounded-lg font-semibold hover:from-blue-700 hover:to-purple-600 transition">
            Enroll Now
          </button>
          <button className="flex-1 border border-gray-300 py-3 rounded-lg font-semibold hover:bg-gray-50 transition">
            Book Free Counseling
          </button>
        </div>
      </div>
    </div>,
    typeof window !== "undefined" ? document.body : (null as any)
  )
}

function StarIcon() {
  return (
    <svg className="mr-3" width="22" height="22" fill="none" viewBox="0 0 24 24">
      <path
        d="M12 17.75l-6.16 3.24 1.18-6.88L2 9.76l6.92-1L12 2.5l3.08 6.26 6.92 1-5.02 4.35 1.18 6.88z"
        fill="#FFD700"
        stroke="#FFD700"
        strokeWidth="1"
      />
    </svg>
  );
}

export default function CoursesGrid() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Any');
  const [mode, setMode] = useState('Any');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showModeDropdown, setShowModeDropdown] = useState(false);
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null)

  // Use the exported JSON for all course data
  const courses = coursesData;

  const allCategories = ["Any", ...Array.from(new Set(courses.map(c => c.category)))];
  const allModes = ["Any", "Offline", "Online"];

  const filteredCourses = courses.filter(course =>
    (category === 'Any' || course.category === category) &&
    (mode === 'Any' || course.mode === mode) &&
    course.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-red-100">
      <TopBar />
      <ScrollDownButton />
      {/* Hero/Intro Section */}
      <section className="w-full bg-gradient-to-br from-blue-400 via-red-300 to-gray-400 py-16 px-2 sm:px-0 flex flex-col items-center justify-center rounded-b-2xl mt-16">
        <div className="w-full max-w-3xl" style={{ maxWidth: '60%' }}>
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white text-center mb-4">
            Ace Your Exams with Expert <span className="text-blue-900">Offline Coaching</span>
          </h1>
        </div>
        <p className="text-lg sm:text-xl text-white/90 text-center mb-8 max-w-2xl">
          Find the right course, check upcoming batches, and start your preparation journey with India's leading coaching institute.
        </p>
      </section>
      {/* Filter/Search Bar */}
      <section className="w-full bg-gray-50 py-6 px-2 sm:px-0 flex flex-col items-center ">
        <div className="w-full max-w-5xl flex flex-col sm:flex-row gap-4 items-center">
          {/* Search */}
          <div className="flex items-center bg-white rounded-lg border border-gray-200 px-4 py-2 flex-1">
            <span className="text-gray-400 mr-2">
              <svg width="20" height="20" fill="none" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2"/><path d="M20 20l-3-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
            </span>
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by exam name (e.g., UPSC, NEET, JEE)"
              className="w-full bg-transparent outline-none text-gray-700"
            />
          </div>
          {/* Category Filter */}
          <div className="relative min-w-[160px]">
            <button
              className="flex items-center bg-white rounded-lg border border-gray-200 px-4 py-2 w-full justify-between text-gray-700 font-medium focus:outline-none"
              onClick={e => {
                e.preventDefault();
                setShowCategoryDropdown(v => !v);
              }}
              type="button"
            >
              <span className="flex items-center gap-2">
                <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path d="M3 6h18M6 12h12M9 18h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                {category}
              </span>
              <svg className="ml-2" width="18" height="18" fill="none" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
            </button>
            {showCategoryDropdown && (
              <ul className="absolute left-0 mt-2 w-full bg-white border border-gray-200 rounded-lg shadow-lg z-20 animate-dropdown">
                {allCategories.map(cat => (
                  <li
                    key={cat}
                    className={`px-4 py-2 cursor-pointer hover:bg-gray-100 flex items-center ${category === cat ? 'font-semibold text-blue-600 bg-gray-50' : ''}`}
                    onClick={() => {
                      setCategory(cat);
                      setShowCategoryDropdown(false);
                    }}
                  >
                    {category === cat && (
                      <svg className="mr-2" width="18" height="18" fill="none" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                    )}
                    {cat}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* Mode Filter */}
          <div className="relative min-w-[140px]">
            <button
              className="flex items-center bg-white rounded-lg border border-gray-900 px-4 py-2 w-full justify-between text-gray-900 font-semibold focus:outline-none"
              onClick={e => {
                e.preventDefault();
                setShowModeDropdown(v => !v);
              }}
              type="button"
            >
              <span className="flex items-center gap-2">
                <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="10" r="3" stroke="currentColor" strokeWidth="2"/><path d="M12 2v2m0 16v2m10-10h-2M4 12H2m15.07-7.07l-1.42 1.42M6.34 17.66l-1.42 1.42m12.02 0l-1.42-1.42M6.34 6.34L4.92 4.92" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                {mode}
              </span>
              <svg className="ml-2" width="18" height="18" fill="none" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
            </button>
            {showModeDropdown && (
              <ul className="absolute left-0 mt-2 w-full bg-white border border-gray-200 rounded-lg shadow-lg z-20 animate-dropdown">
                {allModes.map(m => (
                  <li
                    key={m}
                    className={`px-4 py-2 cursor-pointer hover:bg-gray-100 flex items-center ${mode === m ? 'font-semibold text-blue-600 bg-gray-50' : ''}`}
                    onClick={() => {
                      setMode(m);
                      setShowModeDropdown(false);
                    }}
                  >
                    {mode === m && (
                      <svg className="mr-2" width="18" height="18" fill="none" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
                    )}
                    {m}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
      <section className="w-full max-w-7xl mx-auto px-2 sm:px-4 py-12">
        <h2 className="text-3xl sm:text-4xl font-bold text-center mb-2">Our Coaching Programs</h2>
        <p className="text-center text-gray-600 mb-8 max-w-2xl mx-auto">
          Choose from our comprehensive range of offline coaching programs designed to help you succeed in competitive exams.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredCourses.map((course, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl shadow-md p-6 flex flex-col items-center transition-all duration-300 hover:shadow-2xl hover:scale-[1.04] hover:z-10"
              style={{ willChange: 'transform' }}
            >
              <div className="mb-2 flex flex-col items-center w-full">
                <div className="flex justify-center items-center mb-2">
                  <span className="text-[48px] leading-none" style={{ fontSize: 48, lineHeight: 1 }}>
                    {course.icon}
                  </span>
                </div>
                <div className="text-2xl font-bold text-blue-700 text-center mb-2">{course.title}</div>
                <div className="mb-2">
                  <span className="inline-block bg-gray-100 text-gray-700 text-xs font-semibold rounded-full px-4 py-1">
                    {course.category}
                  </span>
                </div>
              </div>
              <div className="text-gray-700 text-base mb-4 text-center">{course.description}</div>
              <div className="flex flex-col gap-2 text-sm text-gray-600 mb-4 w-full">
                <div className="flex items-center gap-2">
                  <span className="text-gray-400">
                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24">
                      <rect x="3" y="4" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="2"/>
                      <path d="M16 2v4M8 2v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                      <path d="M3 10h18" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </span>
                  <span className="text-gray-500">Next Batch</span>
                  <span className="ml-auto text-blue-600 font-bold">{course.nextBatch}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-gray-400">
                    <svg width="18" height="18" fill="none" viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                      <path d="M12 6v6l4 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </span>
                  <span className="text-gray-500">Duration</span>
                  <span className="ml-auto text-black font-bold">{course.duration}</span>
                </div>
              </div>
              <button
                className="bg-red-400 text-white w-full py-2 rounded-lg font-semibold mt-auto hover:bg-red-700 transition"
                onClick={() => {
                  setSelectedCourse(course)
                  setModalOpen(true)
                }}
              >
                View Details
              </button>
            </div>
          ))}
        </div>
        <CourseDetailsModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          course={selectedCourse}
        />
        
      </section>
      <NavigationShortcuts /> 
      <style jsx>{`
        @keyframes dropdown {
          0% {
            opacity: 0;
            transform: translateY(-10px) scaleY(0.95);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scaleY(1);
          }
        }
        .animate-dropdown {
          animation: dropdown 0.25s cubic-bezier(0.4,0,0.2,1);
        }
      `}</style>
    </div>
  )
}