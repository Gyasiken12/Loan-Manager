import { useQuery } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { getCustomerPhotoFn } from "@/lib/plms/customer-photo.functions";

export function CustomerProfilePhoto({
  customerId,
  customerName,
}: {
  customerId: string;
  customerName: string;
}) {
  const photo = useQuery({
    queryKey: ["customer-profile-photo", customerId],
    queryFn: () => getCustomerPhotoFn({ data: { customerId } }),
  });

  if (photo.isPending)
    return <p className="text-xs text-muted-foreground">Loading passport photo…</p>;
  if (photo.isError)
    return (
      <p role="alert" className="text-xs text-destructive">
        {photo.error.message}
      </p>
    );
  if (!photo.data)
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <UserRound size={20} />
        No passport photo uploaded.
      </div>
    );

  return (
    <img
      src={`data:${photo.data.mimeType};base64,${photo.data.base64}`}
      alt={`Passport portrait of ${customerName}`}
      className="h-28 w-28 rounded-lg border object-cover"
    />
  );
}
