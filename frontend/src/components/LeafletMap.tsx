import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { MapPoint, VerificationStatus } from '../types/api';
import { VerificationBadge } from './StatusBadge';

const STATUS_COLOR: Record<VerificationStatus, string> = {
  accepted: '#16a34a',
  pending: '#d97706',
  rejected: '#dc2626',
};

function createMarkerIcon(status: VerificationStatus) {
  const color = STATUS_COLOR[status];
  return L.divIcon({
    className: 'lapro-map-pin',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.45);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  });
}

export function LeafletMap({
  points,
  onSelectPhoto,
}: {
  points: MapPoint[];
  onSelectPhoto: (photoId: string) => void;
}) {
  const firstPoint = points[0];
  const center: [number, number] = firstPoint
    ? [firstPoint.latitude, firstPoint.longitude]
    : [-0.7895, 120.175];

  return (
    <div className="w-full h-[540px] rounded-xl overflow-hidden border border-[#d4dad6] bg-[#eceee9]">
      <MapContainer center={center} zoom={10} className="w-full h-full">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {points.map((pt) => (
          <Marker
            key={pt.id}
            position={[pt.latitude, pt.longitude]}
            icon={createMarkerIcon(pt.verificationStatus)}
          >
            <Popup minWidth={230}>
              <div className="space-y-2 text-[#141a17]">
                <img
                  src={pt.thumbnailUrl}
                  alt={pt.activityName}
                  className="w-full h-28 object-cover rounded border border-[#d4dad6]"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono-tabular font-semibold">{pt.activityCode}</span>
                  <VerificationBadge status={pt.verificationStatus} />
                </div>
                <div className="text-xs font-medium">{pt.workerName}</div>
                <div className="text-[11px] text-[#424a45] font-mono-tabular">
                  {pt.latitude.toFixed(5)}, {pt.longitude.toFixed(5)} (±{pt.gpsAccuracy.toFixed(1)} m)
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPhoto(pt.id)}
                  className="w-full py-1.5 px-3 rounded bg-[#0066a1] text-white text-xs font-medium hover:bg-[#005282]"
                >
                  Lihat Detail & Periksa
                </button>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
