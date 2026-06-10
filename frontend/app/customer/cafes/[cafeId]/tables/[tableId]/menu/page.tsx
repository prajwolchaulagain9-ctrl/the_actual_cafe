import CustomerMenuExperience from '@/components/customer/CustomerMenuExperience';

export default function CustomerTableMenuPage({ params }: { params: { cafeId: string; tableId: string } }) {
  return <CustomerMenuExperience cafeId={params.cafeId} tableId={params.tableId} />;
}
