import CustomerMenuExperience from '@/components/customer/CustomerMenuExperience';

export default function CustomerCafeMenuPage({ params }: { params: { cafeId: string } }) {
  return <CustomerMenuExperience cafeId={params.cafeId} />;
}
