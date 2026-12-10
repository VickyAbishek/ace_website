import { Metadata } from 'next'
import CoursesGrid from '@/components/CoursesGrid'

export const metadata: Metadata = {
  title: 'Popular Courses',
  description: 'Discover popular courses abroad including Computer Science, Business Administration, Engineering, Medicine, Law, Data Science, and more. Find the right program for your career goals.',
  keywords: ['study abroad courses', 'computer science abroad', 'MBA abroad', 'engineering courses', 'medicine abroad', 'law degree', 'data science', 'international programs'],
  openGraph: {
    title: 'Popular Courses - Ace Group of Institutions',
    description: 'Discover popular courses abroad including Computer Science, Business Administration, Engineering, and more.',
    url: '/courses',
  },
}

export default function CoursesPage() {
  return <CoursesGrid />
}
