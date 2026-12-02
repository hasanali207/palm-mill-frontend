import OrderTracking from "@/components/Tracking/TrackingDetailsPage";

type PageProps = {
  params: Promise<{
    orderNumber: string;
  }>;
};

export default async function Page({ params }: PageProps) {
  const { orderNumber } = await params;

  return (
    <div>
      <OrderTracking orderNumber={decodeURIComponent(orderNumber)} />
    </div>
  );
}
