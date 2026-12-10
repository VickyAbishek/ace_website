import { Metadata } from 'next'
import ConsultationProcess from '@/components/ConsultationProcess'

export const metadata: Metadata = {
  title: 'Consultancy Services',
  description: 'Expert education consultancy services for studying abroad. Get personalized guidance on university selection, application process, visa support, and career counseling from experienced consultants.',
  keywords: ['education consultancy', 'study abroad consulting', 'university admission help', 'visa assistance', 'education counseling', 'overseas education consultant', 'career guidance'],
  openGraph: {
    title: 'Consultancy Services - Ace Group of Institutions',
    description: 'Expert education consultancy services for studying abroad. Get personalized guidance on university selection and visa support.',
    url: '/consultancy',
  },
}

export default function ConsultancyPage() {
  return <ConsultationProcess />
}
