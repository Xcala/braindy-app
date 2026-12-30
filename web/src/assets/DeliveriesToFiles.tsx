import { Navigate, useSearchParams } from 'react-router';

/** Old /deliveries links (alerts, chat, bookmarks) open Files filtered to approved deliveries, in the same folder if they named one. */
export function DeliveriesToFiles() {
  const folder = useSearchParams()[0].get('folder');
  return <Navigate to={`/assets?only=approved${folder ? `&folder=${encodeURIComponent(folder)}` : ''}`} replace />;
}
