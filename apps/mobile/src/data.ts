import type { ImageSourcePropType } from 'react-native';

export const colors = { blue: '#2F63E8', navy: '#18315B', muted: '#6D7C95', cream: '#F7F6F2', pale: '#EAF0FF', line: '#E3E7EF', white: '#FFFFFF' };
// This is the saved onboarding preference; discovery never edits it.
export const onboardingProfile = { name: 'Yatin', language: 'English', city: 'Busan' } as const;
export type Helper = { id: string; name: string; country: string; languages: string[]; area: string; tagline: string; bio: string; services: string[]; rate: string; image: ImageSourcePropType; color: string; availability: string };
export const services = [
  { id: 'bank', name: 'Bank visits', icon: 'Landmark', description: 'Opening accounts, debit cards, transfers & Korean banking apps.' },
  { id: 'phone', name: 'Phone setup', icon: 'Smartphone', description: 'SIM & eSIM cards, Korean carrier plans & identity verification.' },
  { id: 'forms', name: 'Government forms', icon: 'FileText', description: 'ARC residence cards, immigration visits & address registration.' },
  { id: 'housing', name: 'Housing appointments', icon: 'House', description: 'Apartment viewings, lease terms, deposits & utility setup.' },
  { id: 'university', name: 'University admin', icon: 'GraduationCap', description: 'Enrollment, tuition, dorm check-in & campus paperwork.' },
  { id: 'shopping', name: 'Shopping & reservations', icon: 'ShoppingBag', description: 'Restaurant bookings, local shopping, errands & reservations.' },
] as const;

const serviceExplanations: Record<string, string> = Object.fromEntries(
  services.map(service => [service.id, service.description]),
);

export function getServiceExplanation(service: { slug?: string; id?: string; description: string }): string {
  const key = service.slug ?? service.id;
  if (key && key in serviceExplanations) {
    return serviceExplanations[key];
  }
  return service.description;
}
export const helpers: Helper[] = [
  { id: 'ananya', name: 'Ananya Rao', country: 'India', languages: ['English', 'Hindi', 'Korean'], area: 'Nam-gu', tagline: 'A little local knowledge. A lot of understanding.', bio: 'I moved to Busan for university and stayed for the sea, the food, and the people. I remember how much easier the first few appointments felt with someone beside me. Happy to do the same for you.', services: ['Bank visits', 'Phone setup', 'University admin'], rate: '₩18,000', image: require('../assets/ananya.jpg'), color: '#E8DED1', availability: 'Available this week' },
  { id: 'daniel', name: 'Daniel Reyes', country: 'Philippines', languages: ['English', 'Tagalog', 'Korean'], area: 'Suyeong-gu', tagline: 'Let’s figure out your next step together.', bio: 'Busan has been home for four years. From finding a place to live to sorting out a phone plan, I can walk through the everyday details with you, in a language that feels comfortable.', services: ['Housing appointments', 'Phone setup', 'Shopping & reservations'], rate: '₩20,000', image: require('../assets/daniel.jpg'), color: '#DCE5DD', availability: 'Available tomorrow' },
  { id: 'sarah', name: 'Sarah Kim', country: 'United States', languages: ['English', 'Korean'], area: 'Haeundae-gu', tagline: 'Making a new city feel a little more like home.', bio: 'I grew up between Korea and the US. I love helping newcomers feel at ease, whether we’re visiting an office, reading through forms, or working out what to do next.', services: ['Government forms', 'Bank visits', 'Housing appointments'], rate: '₩22,000', image: require('../assets/sarah.jpg'), color: '#DFE5F1', availability: 'Available this week' },
];
export const matchingHelpers = helpers.filter(person => person.languages.includes(onboardingProfile.language));
