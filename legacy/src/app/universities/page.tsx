import { Metadata } from 'next'
import UniversitiesGrid from '../../components/UniversitiesGrid'

export const metadata: Metadata = {
  title: 'Partner Universities',
  description: 'Explore our partner universities across USA, UK, Canada, and Australia. Find top-ranked institutions including Harvard, MIT, Oxford, Cambridge, University of Toronto, and more.',
  keywords: ['partner universities', 'study abroad universities', 'top universities', 'USA universities', 'UK universities', 'Canada universities', 'Australia universities', 'Harvard', 'MIT', 'Oxford', 'Cambridge'],
  openGraph: {
    title: 'Partner Universities - Ace Group of Institutions',
    description: 'Explore our partner universities across USA, UK, Canada, and Australia.',
    url: '/universities',
  },
}

export default function UniversitiesPage() {
  return <UniversitiesGrid />
}
