import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function FoodLiveMap({ restaurantCoords, riderCoords }) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const restMarkerRef = useRef(null);
    const riderMarkerRef = useRef(null);

    useEffect(() => {
        if (!containerRef.current || mapRef.current) return;

        const center = restaurantCoords
            ? [restaurantCoords[1], restaurantCoords[0]]
            : [23.0225, 72.5714];

        const map = L.map(containerRef.current).setView(center, 13);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors"
        }).addTo(map);

        mapRef.current = map;

        return () => {
            map.remove();
            mapRef.current = null;
        };
    }, [restaurantCoords]);

    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        if (restaurantCoords) {
            const latLng = [restaurantCoords[1], restaurantCoords[0]];
            if (!restMarkerRef.current) {
                restMarkerRef.current = L.circleMarker(latLng, {
                    radius: 9,
                    color: "#ea580c",
                    fillColor: "#ea580c",
                    fillOpacity: 0.9
                })
                    .bindPopup("Restaurant")
                    .addTo(map);
            } else {
                restMarkerRef.current.setLatLng(latLng);
            }
        }

        if (riderCoords) {
            const latLng = [riderCoords[1], riderCoords[0]];
            if (!riderMarkerRef.current) {
                riderMarkerRef.current = L.circleMarker(latLng, {
                    radius: 9,
                    color: "#0f766e",
                    fillColor: "#14b8a6",
                    fillOpacity: 0.95
                })
                    .bindPopup("Delivery Partner")
                    .addTo(map);
            } else {
                riderMarkerRef.current.setLatLng(latLng);
            }
            map.panTo(latLng);
        }
    }, [restaurantCoords, riderCoords]);

    return <div ref={containerRef} className="fd-map-box" />;
}

export default FoodLiveMap;
