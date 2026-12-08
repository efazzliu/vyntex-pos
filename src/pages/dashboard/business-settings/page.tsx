import { useParams } from "react-router-dom";
import { VenuesListPage } from "./venues-list.tsx";
import { VenueDetailPage } from "./venue-detail.tsx";
import { VenueEditLocationPage } from "./venue-edit-location.tsx";

export default function DashboardBusinessSettingsPage() {
  const { restaurantId, section } = useParams();
  if (restaurantId && section === "edit") {
    return <VenueEditLocationPage requestedId={restaurantId} />;
  }
  if (restaurantId) return <VenueDetailPage requestedId={restaurantId} />;
  return <VenuesListPage />;
}
