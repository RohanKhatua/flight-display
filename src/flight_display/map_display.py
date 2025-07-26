#!/usr/bin/env python3
"""
Map Dis        # Use config if provided, otherwise use defaults
        if config and hasattr(config, 'map'):
            self.map_width = config.map.ascii_map_width
            self.map_height = config.map.ascii_map_height
            self.compact_width = config.map.compact_map_width
            self.compact_height = config.map.compact_map_height
            self.show_grid = config.map.show_grid_lines
            self.max_aircraft = config.map.max_aircraft_on_map
            self.zoom_level = config.map.default_zoom_level
            self.tile_provider = config.map.tile_provider
            self.enhanced_mode = config.map.enhanced_mode
        else:
            # ASCII map configuration defaults
            self.map_width = 80
            self.map_height = 24
            self.compact_width = 40
            self.compact_height = 12
            self.show_grid = True
            self.max_aircraft = 20
            self.zoom_level = 10
            self.tile_provider = "dark"
            self.enhanced_mode = Trueraft Tracker
Provides both ASCII and web-based map visualization of aircraft positions
"""

import math
import webbrowser
import tempfile
import os
from typing import List, Dict, Tuple, Optional
from colorama import Fore, Back, Style, init

# Initialize colorama for cross-platform colored output
init(autoreset=True)


class MapDisplay:
    def __init__(
        self, center_lat: float, center_lon: float, radius_km: float, config=None
    ):
        """
        Initialize the map display

        Args:
            center_lat: Center latitude for the map
            center_lon: Center longitude for the map
            radius_km: Radius in kilometers for the map coverage
            config: TrackerConfig instance (optional)
        """
        self.center_lat = center_lat
        self.center_lon = center_lon
        self.radius_km = radius_km

        # Use config if provided, otherwise use defaults
        if config and hasattr(config, "map"):
            self.map_width = config.map.ascii_map_width
            self.map_height = config.map.ascii_map_height
            self.compact_width = config.map.compact_map_width
            self.compact_height = config.map.compact_map_height
            self.show_grid = config.map.show_grid_lines
            self.max_aircraft = config.map.max_aircraft_on_map
            self.zoom_level = config.map.default_zoom_level
            self.tile_provider = config.map.tile_provider
            self.enhanced_mode = config.map.enhanced_mode
        else:
            # ASCII map configuration defaults
            self.map_width = 80
            self.map_height = 24
            self.compact_width = 40
            self.compact_height = 12
            self.show_grid = True
            self.max_aircraft = 20
            self.zoom_level = 10
            self.tile_provider = "dark"
            self.enhanced_mode = True

        # Calculate the lat/lon bounds for the map
        # Rough approximation: 1 degree latitude ≈ 111 km
        lat_offset = radius_km / 111.0
        lon_offset = radius_km / (111.0 * math.cos(math.radians(center_lat)))

        self.min_lat = center_lat - lat_offset
        self.max_lat = center_lat + lat_offset
        self.min_lon = center_lon - lon_offset
        self.max_lon = center_lon + lon_offset

    def haversine_distance(
        self, lat1: float, lon1: float, lat2: float, lon2: float
    ) -> float:
        """Calculate distance between two points using Haversine formula"""
        R = 6371.0  # Earth's radius in kilometers

        lat1, lon1, lat2, lon2 = map(math.radians, [lat1, lon1, lat2, lon2])
        dlat = lat2 - lat1
        dlon = lon2 - lon1

        a = (
            math.sin(dlat / 2) ** 2
            + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
        )
        c = 2 * math.asin(math.sqrt(a))

        return R * c

    def lat_lon_to_screen(self, lat: float, lon: float) -> Tuple[int, int]:
        """Convert latitude/longitude to screen coordinates"""
        # Normalize to 0-1 range
        lat_norm = (lat - self.min_lat) / (self.max_lat - self.min_lat)
        lon_norm = (lon - self.min_lon) / (self.max_lon - self.min_lon)

        # Convert to screen coordinates (flip Y axis for screen display)
        x = int(lon_norm * (self.map_width - 1))
        y = int((1 - lat_norm) * (self.map_height - 1))

        # Clamp to screen bounds
        x = max(0, min(self.map_width - 1, x))
        y = max(0, min(self.map_height - 1, y))

        return x, y

    def get_directional_arrow(self, track: int) -> str:
        """Get directional arrow based on aircraft heading/track"""
        if track is None:
            return "●"

        # Convert track to 8 directional arrows
        # Normalize to 0-360 range
        track = track % 360

        # Define direction ranges (45 degrees each)
        if 337.5 <= track or track < 22.5:
            return "↑"  # North
        elif 22.5 <= track < 67.5:
            return "↗"  # Northeast
        elif 67.5 <= track < 112.5:
            return "→"  # East
        elif 112.5 <= track < 157.5:
            return "↘"  # Southeast
        elif 157.5 <= track < 202.5:
            return "↓"  # South
        elif 202.5 <= track < 247.5:
            return "↙"  # Southwest
        elif 247.5 <= track < 292.5:
            return "←"  # West
        elif 292.5 <= track < 337.5:
            return "↖"  # Northwest
        else:
            return "●"  # Unknown

    def get_aircraft_symbol_with_direction(self, aircraft: Dict) -> str:
        """Get aircraft symbol with directional arrow and altitude color"""
        altitude = aircraft.get("altitude", 0)
        vertical_rate = aircraft.get("vertical_rate", 0)
        track = aircraft.get("track", 0)

        # Get directional arrow
        arrow = self.get_directional_arrow(track)

        # Color based on altitude
        if altitude > 30000:
            color = Fore.CYAN  # High altitude
        elif altitude > 10000:
            color = Fore.YELLOW  # Medium altitude
        else:
            color = Fore.GREEN  # Low altitude or ground

        # Modify arrow based on vertical rate for additional context
        if vertical_rate > 500:
            # Climbing - use upward arrows regardless of direction
            if arrow in ["→", "←"]:
                arrow = "↗" if arrow == "→" else "↖"
            elif arrow in ["↘", "↙"]:
                arrow = "↗" if arrow == "↘" else "↖"
        elif vertical_rate < -500:
            # Descending - use downward arrows
            if arrow in ["→", "←"]:
                arrow = "↘" if arrow == "→" else "↙"
            elif arrow in ["↗", "↖"]:
                arrow = "↘" if arrow == "↗" else "↙"

        return f"{color}{arrow}{Style.RESET_ALL}"

    def can_place_text(
        self,
        map_grid: List[List[str]],
        x: int,
        y: int,
        text_length: int,
        direction: str = "right",
    ) -> bool:
        """Check if text can be placed at given position without overlap"""
        if direction == "right":
            return x + text_length < self.map_width and all(
                map_grid[y][x + i] == " " or "LIGHTBLACK_EX" in map_grid[y][x + i]
                for i in range(text_length)
            )
        elif direction == "left":
            return x - text_length >= 0 and all(
                map_grid[y][x - i] == " " or "LIGHTBLACK_EX" in map_grid[y][x - i]
                for i in range(text_length)
            )
        elif direction == "above":
            return (
                y - 1 >= 0
                and x + text_length < self.map_width
                and all(
                    map_grid[y - 1][x + i] == " "
                    or "LIGHTBLACK_EX" in map_grid[y - 1][x + i]
                    for i in range(text_length)
                )
            )
        elif direction == "below":
            return (
                y + 1 < self.map_height
                and x + text_length < self.map_width
                and all(
                    map_grid[y + 1][x + i] == " "
                    or "LIGHTBLACK_EX" in map_grid[y + 1][x + i]
                    for i in range(text_length)
                )
            )
        return False

    def place_aircraft_label(
        self, map_grid: List[List[str]], aircraft: Dict, x: int, y: int
    ):
        """Place aircraft label (callsign and altitude) near the aircraft symbol"""
        callsign = aircraft.get("callsign", "UNK")[:6]  # Limit callsign length
        altitude = aircraft.get("altitude", 0)

        # Format altitude
        if altitude > 0:
            if altitude >= 1000:
                alt_str = (
                    f"{altitude//1000}k" if altitude < 10000 else f"{altitude//1000}k"
                )
            else:
                alt_str = f"{altitude}"
        else:
            alt_str = "GND"

        # Create label
        label = f"{callsign} {alt_str}"
        label_length = len(label)

        # Try different positions for the label (priority order)
        positions = [
            ("right", x + 1, y, label_length),
            ("above", x - label_length // 2, y - 1, label_length),
            ("below", x - label_length // 2, y + 1, label_length),
            ("left", x - label_length, y, label_length),
        ]

        for direction, px, py, length in positions:
            if direction == "right" and self.can_place_text(
                map_grid, px, py, length, "right"
            ):
                # Place label to the right
                for i, char in enumerate(label):
                    if px + i < self.map_width:
                        map_grid[py][
                            px + i
                        ] = f"{Fore.LIGHTCYAN_EX}{char}{Style.RESET_ALL}"
                return
            elif direction == "above" and self.can_place_text(
                map_grid, px, py, length, "above"
            ):
                # Place label above
                for i, char in enumerate(label):
                    if px + i >= 0 and px + i < self.map_width:
                        map_grid[py][
                            px + i
                        ] = f"{Fore.LIGHTCYAN_EX}{char}{Style.RESET_ALL}"
                return
            elif direction == "below" and self.can_place_text(
                map_grid, px, py, length, "below"
            ):
                # Place label below
                for i, char in enumerate(label):
                    if px + i >= 0 and px + i < self.map_width:
                        map_grid[py][
                            px + i
                        ] = f"{Fore.LIGHTCYAN_EX}{char}{Style.RESET_ALL}"
                return
            elif direction == "left" and self.can_place_text(
                map_grid, px, py, length, "left"
            ):
                # Place label to the left
                for i, char in enumerate(label):
                    if px + i >= 0:
                        map_grid[py][
                            px + i
                        ] = f"{Fore.LIGHTCYAN_EX}{char}{Style.RESET_ALL}"
                return

    def get_aircraft_symbol(self, aircraft: Dict) -> str:
        """Get the appropriate symbol for an aircraft based on its properties"""
        altitude = aircraft.get("altitude", 0)
        vertical_rate = aircraft.get("vertical_rate", 0)

        # Different symbols based on altitude and climb/descent
        if altitude > 30000:
            if vertical_rate > 500:
                return f"{Fore.CYAN}↑{Style.RESET_ALL}"  # High climbing
            elif vertical_rate < -500:
                return f"{Fore.CYAN}↓{Style.RESET_ALL}"  # High descending
            else:
                return f"{Fore.CYAN}✈{Style.RESET_ALL}"  # High level
        elif altitude > 10000:
            if vertical_rate > 500:
                return f"{Fore.YELLOW}↗{Style.RESET_ALL}"  # Medium climbing
            elif vertical_rate < -500:
                return f"{Fore.YELLOW}↘{Style.RESET_ALL}"  # Medium descending
            else:
                return f"{Fore.YELLOW}✈{Style.RESET_ALL}"  # Medium level
        else:
            if vertical_rate > 100:
                return f"{Fore.GREEN}↗{Style.RESET_ALL}"  # Low climbing
            elif vertical_rate < -100:
                return f"{Fore.GREEN}↘{Style.RESET_ALL}"  # Low descending
            else:
                return f"{Fore.GREEN}✈{Style.RESET_ALL}"  # Low level or ground

    def generate_enhanced_ascii_map(self, aircraft_list: List[Dict]) -> str:
        """Generate an enhanced ASCII map with directional arrows and inline flight details"""
        # Initialize map grid with spaces
        map_grid = [
            [" " for _ in range(self.map_width)] for _ in range(self.map_height)
        ]

        # Add coordinate grid lines
        if self.show_grid:
            for y in range(self.map_height):
                for x in range(self.map_width):
                    # Add grid lines every 10 characters
                    if x % 10 == 0 and y % 6 == 0:
                        map_grid[y][x] = f"{Fore.LIGHTBLACK_EX}+{Style.RESET_ALL}"
                    elif x % 10 == 0:
                        map_grid[y][x] = f"{Fore.LIGHTBLACK_EX}|{Style.RESET_ALL}"
                    elif y % 6 == 0:
                        map_grid[y][x] = f"{Fore.LIGHTBLACK_EX}-{Style.RESET_ALL}"

        # Add center point (your location)
        center_x, center_y = self.lat_lon_to_screen(self.center_lat, self.center_lon)
        map_grid[center_y][center_x] = f"{Fore.RED}{Back.WHITE}◉{Style.RESET_ALL}"

        # First pass: Place aircraft symbols
        aircraft_positions = []
        for i, aircraft in enumerate(aircraft_list[: self.max_aircraft]):
            lat = aircraft.get("latitude")
            lon = aircraft.get("longitude")

            if lat is None or lon is None:
                continue

            x, y = self.lat_lon_to_screen(lat, lon)

            # Use directional arrows for aircraft symbols
            symbol = self.get_aircraft_symbol_with_direction(aircraft)
            map_grid[y][x] = symbol

            aircraft_positions.append((aircraft, x, y))

        # Second pass: Place flight labels
        for aircraft, x, y in aircraft_positions:
            self.place_aircraft_label(map_grid, aircraft, x, y)

        # Convert grid to string
        map_lines = []
        for row in map_grid:
            map_lines.append("".join(row))

        # Add map border and labels
        title = f"{Back.BLUE}{Fore.WHITE}{Style.BRIGHT}{'ENHANCED AIRCRAFT MAP':^{self.map_width}}{Style.RESET_ALL}"
        border_top = f"{Fore.LIGHTBLACK_EX}{'┌' + '─' * (self.map_width - 2) + '┐'}{Style.RESET_ALL}"
        border_bottom = f"{Fore.LIGHTBLACK_EX}{'└' + '─' * (self.map_width - 2) + '┘'}{Style.RESET_ALL}"

        # Add side borders
        bordered_lines = []
        for line in map_lines:
            bordered_lines.append(
                f"{Fore.LIGHTBLACK_EX}│{Style.RESET_ALL}{line}{Fore.LIGHTBLACK_EX}│{Style.RESET_ALL}"
            )

        # Create legend for enhanced map
        legend_lines = []
        legend_lines.append(f"\n{Fore.WHITE}{Style.BRIGHT}LEGEND:{Style.RESET_ALL}")
        legend_lines.append(
            f"{Fore.RED}{Back.WHITE}◉{Style.RESET_ALL} Your Location ({self.center_lat:.4f}°, {self.center_lon:.4f}°)"
        )

        # Arrow direction legend
        legend_lines.append(
            f"\n{Fore.WHITE}{Style.BRIGHT}DIRECTIONAL ARROWS:{Style.RESET_ALL}"
        )
        legend_lines.append(
            f"{Fore.CYAN}↑ ↗ → ↘ ↓ ↙ ← ↖{Style.RESET_ALL} Aircraft heading directions"
        )

        # Color coding legend
        legend_lines.append(
            f"\n{Fore.WHITE}{Style.BRIGHT}ALTITUDE COLORS:{Style.RESET_ALL}"
        )
        legend_lines.append(
            f"{Fore.CYAN}High (>30k ft){Style.RESET_ALL} {Fore.YELLOW}Medium (10-30k ft){Style.RESET_ALL} {Fore.GREEN}Low (<10k ft){Style.RESET_ALL}"
        )

        # Flight details legend
        legend_lines.append(
            f"\n{Fore.WHITE}{Style.BRIGHT}FLIGHT DETAILS:{Style.RESET_ALL}"
        )
        legend_lines.append(
            f"{Fore.LIGHTCYAN_EX}CALLSIGN ALT{Style.RESET_ALL} - Displayed next to aircraft when space permits"
        )
        legend_lines.append(
            f"ALT formats: {Fore.LIGHTCYAN_EX}35k{Style.RESET_ALL}=35,000ft {Fore.LIGHTCYAN_EX}GND{Style.RESET_ALL}=Ground"
        )

        # Map info
        info_lines = [
            f"\n{Fore.CYAN}Map Coverage: {self.radius_km} km radius{Style.RESET_ALL}",
            f"{Fore.LIGHTBLUE_EX}Bounds: {self.min_lat:.3f}° to {self.max_lat:.3f}° lat, {self.min_lon:.3f}° to {self.max_lon:.3f}° lon{Style.RESET_ALL}",
            f"{Fore.MAGENTA}Aircraft Count: {len(aircraft_list)} total, {len(aircraft_positions)} displayed{Style.RESET_ALL}",
        ]

        # Combine all parts
        result = "\n".join(
            [
                title,
                border_top,
                *bordered_lines,
                border_bottom,
                *legend_lines,
                *info_lines,
            ]
        )

        return result

    def generate_ascii_map(self, aircraft_list: List[Dict]) -> str:
        """Generate an ASCII map showing aircraft positions"""
        # Use enhanced map if enabled, otherwise use basic map
        if self.enhanced_mode:
            return self.generate_enhanced_ascii_map(aircraft_list)
        else:
            return self.generate_basic_ascii_map(aircraft_list)

    def generate_basic_ascii_map(self, aircraft_list: List[Dict]) -> str:
        """Generate a basic ASCII map (original functionality)"""
        # Initialize map grid with spaces
        map_grid = [
            [" " for _ in range(self.map_width)] for _ in range(self.map_height)
        ]

        # Add coordinate grid lines
        if self.show_grid:
            for y in range(self.map_height):
                for x in range(self.map_width):
                    # Add grid lines every 10 characters
                    if x % 10 == 0 and y % 6 == 0:
                        map_grid[y][x] = f"{Fore.LIGHTBLACK_EX}+{Style.RESET_ALL}"
                    elif x % 10 == 0:
                        map_grid[y][x] = f"{Fore.LIGHTBLACK_EX}|{Style.RESET_ALL}"
                    elif y % 6 == 0:
                        map_grid[y][x] = f"{Fore.LIGHTBLACK_EX}-{Style.RESET_ALL}"

        # Add center point (your location)
        center_x, center_y = self.lat_lon_to_screen(self.center_lat, self.center_lon)
        map_grid[center_y][center_x] = f"{Fore.RED}{Back.WHITE}◉{Style.RESET_ALL}"

        # Add aircraft to the map
        aircraft_info = []
        for i, aircraft in enumerate(
            aircraft_list[: self.max_aircraft]
        ):  # Limit based on config
            lat = aircraft.get("latitude")
            lon = aircraft.get("longitude")

            if lat is None or lon is None:
                continue

            x, y = self.lat_lon_to_screen(lat, lon)

            # Use numbered symbols for aircraft to avoid overlap
            if i < 9:
                symbol = f"{Fore.WHITE}{Back.BLUE}{i+1}{Style.RESET_ALL}"
            else:
                symbol = self.get_aircraft_symbol(aircraft)

            map_grid[y][x] = symbol

            # Store aircraft info for legend
            aircraft_info.append(
                {
                    "number": i + 1 if i < 9 else "●",
                    "callsign": aircraft.get("callsign", "Unknown"),
                    "operator": aircraft.get("operator", "Unknown"),
                    "altitude": aircraft.get("altitude", 0),
                    "distance": aircraft.get("distance", 0),
                }
            )

        # Convert grid to string
        map_lines = []
        for row in map_grid:
            map_lines.append("".join(row))

        # Add map border and labels
        title = f"{Back.BLUE}{Fore.WHITE}{Style.BRIGHT}{'AIRCRAFT MAP':^{self.map_width}}{Style.RESET_ALL}"
        border_top = f"{Fore.LIGHTBLACK_EX}{'┌' + '─' * (self.map_width - 2) + '┐'}{Style.RESET_ALL}"
        border_bottom = f"{Fore.LIGHTBLACK_EX}{'└' + '─' * (self.map_width - 2) + '┘'}{Style.RESET_ALL}"

        # Add side borders
        bordered_lines = []
        for line in map_lines:
            bordered_lines.append(
                f"{Fore.LIGHTBLACK_EX}│{Style.RESET_ALL}{line}{Fore.LIGHTBLACK_EX}│{Style.RESET_ALL}"
            )

        # Create legend
        legend_lines = []
        legend_lines.append(f"\n{Fore.WHITE}{Style.BRIGHT}LEGEND:{Style.RESET_ALL}")
        legend_lines.append(
            f"{Fore.RED}{Back.WHITE}◉{Style.RESET_ALL} Your Location ({self.center_lat:.4f}°, {self.center_lon:.4f}°)"
        )

        if aircraft_info:
            legend_lines.append(
                f"\n{Fore.WHITE}{Style.BRIGHT}AIRCRAFT:{Style.RESET_ALL}"
            )
            for info in aircraft_info[:9]:  # Show legend for numbered aircraft only
                callsign = info["callsign"][:8]  # Truncate long callsigns
                operator = info["operator"][:15]  # Truncate long operators
                legend_lines.append(
                    f"{Fore.WHITE}{Back.BLUE}{info['number']}{Style.RESET_ALL} "
                    f"{callsign:<8} {operator:<15} "
                    f"{Fore.CYAN}{info['altitude']:,} ft{Style.RESET_ALL} "
                    f"{Fore.YELLOW}{info['distance']:.1f} km{Style.RESET_ALL}"
                )

            if len(aircraft_info) > 9:
                legend_lines.append(
                    f"  {Fore.LIGHTBLACK_EX}... and {len(aircraft_info) - 9} more aircraft{Style.RESET_ALL}"
                )

        # Map info
        info_lines = [
            f"\n{Fore.CYAN}Map Coverage: {self.radius_km} km radius{Style.RESET_ALL}",
            f"{Fore.LIGHTBLUE_EX}Bounds: {self.min_lat:.3f}° to {self.max_lat:.3f}° lat, {self.min_lon:.3f}° to {self.max_lon:.3f}° lon{Style.RESET_ALL}",
            f"{Fore.MAGENTA}Symbols: {Fore.CYAN}✈ High Alt{Style.RESET_ALL} {Fore.YELLOW}✈ Med Alt{Style.RESET_ALL} {Fore.GREEN}✈ Low Alt{Style.RESET_ALL} {Fore.CYAN}↑↓{Style.RESET_ALL} Climbing/Descending",
        ]

        # Combine all parts
        result = "\n".join(
            [
                title,
                border_top,
                *bordered_lines,
                border_bottom,
                *legend_lines,
                *info_lines,
            ]
        )

        return result

    def generate_web_map(
        self, aircraft_list: List[Dict], location_name: str = "Current Location"
    ) -> str:
        """Generate an HTML file with an interactive web map"""
        html_content = f"""
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Flight Display - Aircraft Map</title>
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
        body {{
            margin: 0;
            padding: 0;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            background-color: #1a1a1a;
            color: white;
        }}
        
        .header {{
            background-color: #2c3e50;
            padding: 15px;
            text-align: center;
            box-shadow: 0 2px 10px rgba(0,0,0,0.3);
        }}
        
        .header h1 {{
            margin: 0;
            color: #3498db;
            font-size: 24px;
        }}
        
        .info-bar {{
            background-color: #34495e;
            padding: 10px;
            text-align: center;
            font-size: 14px;
        }}
        
        #map {{
            height: calc(100vh - 140px);
            width: 100%;
        }}
        
        .aircraft-popup {{
            max-width: 250px;
        }}
        
        .aircraft-popup h3 {{
            margin: 0 0 10px 0;
            color: #3498db;
            font-size: 16px;
        }}
        
        .aircraft-popup .detail {{
            margin: 5px 0;
            font-size: 13px;
        }}
        
        .aircraft-popup .label {{
            font-weight: bold;
            color: #ecf0f1;
        }}
        
        .leaflet-popup-content-wrapper {{
            background-color: #2c3e50;
            color: white;
            border-radius: 8px;
        }}
        
        .leaflet-popup-tip {{
            background-color: #2c3e50;
        }}
        
        .update-time {{
            position: absolute;
            bottom: 10px;
            right: 10px;
            background-color: rgba(44, 62, 80, 0.9);
            padding: 5px 10px;
            border-radius: 5px;
            font-size: 12px;
            z-index: 1000;
        }}
    </style>
</head>
<body>
    <div class="header">
        <h1>✈️ Flight Display - Live Aircraft Map</h1>
    </div>
    
    <div class="info-bar">
        📍 Monitoring: {location_name} | 🎯 Radius: {self.radius_km} km | ✈️ Aircraft: {len(aircraft_list)}
    </div>
    
    <div id="map"></div>
    
    <div class="update-time">
        🕒 Last updated: <span id="timestamp"></span>
    </div>

    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script>
        // Initialize the map
        const map = L.map('map').setView([{self.center_lat}, {self.center_lon}], {self.zoom_level});
        
        // Add tile layer based on configuration
        let tileUrl, attribution;
        switch ('{self.tile_provider}') {{
            case 'light':
                tileUrl = 'https://{{s}}.basemaps.cartocdn.com/light_all/{{z}}/{{x}}/{{y}}{{r}}.png';
                attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
                break;
            case 'satellite':
                tileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{{z}}/{{y}}/{{x}}';
                attribution = '&copy; <a href="https://www.esri.com/">Esri</a>, DigitalGlobe, GeoEye, Earthstar Geographics, CNES/Airbus DS, USDA, USGS, AeroGRID, IGN, and the GIS User Community';
                break;
            default: // 'dark'
                tileUrl = 'https://{{s}}.basemaps.cartocdn.com/dark_all/{{z}}/{{x}}/{{y}}{{r}}.png';
                attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
                break;
        }}
        
        L.tileLayer(tileUrl, {{
            attribution: attribution,
            subdomains: 'abcd',
            maxZoom: 20
        }}).addTo(map);
        
        // Add your location marker
        const homeIcon = L.divIcon({{
            html: '<div style="background-color: #e74c3c; width: 20px; height: 20px; border-radius: 50%; border: 3px solid white; display: flex; align-items: center; justify-content: center; color: white; font-size: 12px; font-weight: bold;">📍</div>',
            className: 'home-marker',
            iconSize: [26, 26],
            iconAnchor: [13, 13]
        }});
        
        L.marker([{self.center_lat}, {self.center_lon}], {{icon: homeIcon}})
         .addTo(map)
         .bindPopup(`
            <div class="aircraft-popup">
                <h3>📍 Your Location</h3>
                <div class="detail"><span class="label">Location:</span> {location_name}</div>
                <div class="detail"><span class="label">Coordinates:</span> {self.center_lat:.6f}°, {self.center_lon:.6f}°</div>
                <div class="detail"><span class="label">Monitoring Radius:</span> {self.radius_km} km</div>
            </div>
         `);
        
        // Add radius circle
        L.circle([{self.center_lat}, {self.center_lon}], {{
            color: '#3498db',
            fillColor: '#3498db',
            fillOpacity: 0.1,
            radius: {self.radius_km * 1000}  // Convert to meters
        }}).addTo(map);
"""

        # Add aircraft markers
        for i, aircraft in enumerate(aircraft_list):
            lat = aircraft.get("latitude")
            lon = aircraft.get("longitude")

            if lat is None or lon is None:
                continue

            callsign = aircraft.get("callsign", "Unknown")
            operator = aircraft.get("operator", "Unknown")
            altitude = aircraft.get("altitude", 0)
            velocity = aircraft.get("velocity", 0)
            track = aircraft.get("track", 0)
            vertical_rate = aircraft.get("vertical_rate", 0)
            distance = aircraft.get("distance", 0)
            aircraft_type = aircraft.get("aircraft_type", "Unknown")

            # Determine aircraft icon based on properties
            if altitude > 30000:
                icon_color = "#3498db"  # Blue for high altitude
                size = "large"
            elif altitude > 10000:
                icon_color = "#f39c12"  # Orange for medium altitude
                size = "medium"
            else:
                icon_color = "#27ae60"  # Green for low altitude
                size = "small"

            # Direction arrow based on track
            arrow_rotation = track if track else 0

            html_content += f"""
        // Aircraft {i+1}: {callsign}
        const aircraft{i}Icon = L.divIcon({{
            html: '<div style="background-color: {icon_color}; width: 16px; height: 16px; border-radius: 3px; border: 2px solid white; display: flex; align-items: center; justify-content: center; color: white; font-size: 10px; font-weight: bold; transform: rotate({arrow_rotation}deg);">✈</div>',
            className: 'aircraft-marker',
            iconSize: [20, 20],
            iconAnchor: [10, 10]
        }});
        
        L.marker([{lat}, {lon}], {{icon: aircraft{i}Icon}})
         .addTo(map)
         .bindPopup(`
            <div class="aircraft-popup">
                <h3>✈️ {callsign}</h3>
                <div class="detail"><span class="label">Operator:</span> {operator}</div>
                <div class="detail"><span class="label">Aircraft Type:</span> {aircraft_type}</div>
                <div class="detail"><span class="label">Altitude:</span> {altitude:,} ft</div>
                <div class="detail"><span class="label">Speed:</span> {velocity} knots</div>
                <div class="detail"><span class="label">Heading:</span> {track}°</div>
                <div class="detail"><span class="label">Vertical Rate:</span> {vertical_rate:+} ft/min</div>
                <div class="detail"><span class="label">Distance:</span> {distance:.1f} km</div>
                <div class="detail"><span class="label">Coordinates:</span> {lat:.6f}°, {lon:.6f}°</div>
            </div>
         `);
"""

        html_content += f"""
        
        // Set timestamp
        document.getElementById('timestamp').textContent = new Date().toLocaleString();
        
        // Auto-refresh functionality (optional)
        // setTimeout(() => {{ window.location.reload(); }}, 60000); // Refresh every minute
        
    </script>
</body>
</html>
"""

        # Write to temporary file
        temp_file = tempfile.NamedTemporaryFile(mode="w", suffix=".html", delete=False)
        temp_file.write(html_content)
        temp_file.close()

        return temp_file.name

    def open_web_map(
        self, aircraft_list: List[Dict], location_name: str = "Current Location"
    ) -> str:
        """Generate and open an interactive web map in the default browser"""
        html_file = self.generate_web_map(aircraft_list, location_name)

        try:
            webbrowser.open(f"file://{html_file}")
            return html_file
        except Exception as e:
            print(f"❌ Error opening web browser: {e}")
            print(f"📁 Map saved to: {html_file}")
            print("💡 You can manually open this file in your web browser")
            return html_file

    def display_compact_map(self, aircraft_list: List[Dict]) -> str:
        """Generate a compact ASCII representation for inline display"""
        # Use compact dimensions
        compact_width = self.compact_width
        compact_height = self.compact_height

        # Adjust map dimensions temporarily
        original_width = self.map_width
        original_height = self.map_height
        self.map_width = compact_width
        self.map_height = compact_height

        try:
            # Initialize compact map grid
            map_grid = [
                ["·" for _ in range(compact_width)] for _ in range(compact_height)
            ]

            # Add center point
            center_x, center_y = self.lat_lon_to_screen(
                self.center_lat, self.center_lon
            )
            map_grid[center_y][center_x] = f"{Fore.RED}◉{Style.RESET_ALL}"

            # Add aircraft
            for i, aircraft in enumerate(aircraft_list[:9]):  # Limit to 9 aircraft
                lat = aircraft.get("latitude")
                lon = aircraft.get("longitude")

                if lat is None or lon is None:
                    continue

                x, y = self.lat_lon_to_screen(lat, lon)
                map_grid[y][x] = f"{Fore.CYAN}{i+1}{Style.RESET_ALL}"

            # Convert to string
            map_lines = []
            for row in map_grid:
                map_lines.append("".join(row))

            # Add border
            border = f"{Fore.LIGHTBLACK_EX}{'┌' + '─' * (compact_width - 2) + '┐'}{Style.RESET_ALL}"
            bottom = f"{Fore.LIGHTBLACK_EX}{'└' + '─' * (compact_width - 2) + '┘'}{Style.RESET_ALL}"

            bordered_lines = [border]
            for line in map_lines:
                bordered_lines.append(
                    f"{Fore.LIGHTBLACK_EX}│{Style.RESET_ALL}{line}{Fore.LIGHTBLACK_EX}│{Style.RESET_ALL}"
                )
            bordered_lines.append(bottom)

            return "\n".join(bordered_lines)

        finally:
            # Restore original dimensions
            self.map_width = original_width
            self.map_height = original_height
