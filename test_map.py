#!/usr/bin/env python3
"""
Test script for the map functionality
"""

from src.flight_display.map_display import MapDisplay
from src.flight_display.config import TrackerConfig

# Test data
test_aircraft = [
    {
        "callsign": "UAL123",
        "operator": "United Airlines",
        "altitude": 35000,
        "velocity": 450,
        "track": 90,
        "vertical_rate": 0,
        "latitude": 40.7580,
        "longitude": -73.9855,
        "distance": 15.2,
    },
    {
        "callsign": "AAL456",
        "operator": "American Airlines",
        "altitude": 25000,
        "velocity": 380,
        "track": 180,
        "vertical_rate": -500,
        "latitude": 40.6892,
        "longitude": -74.1745,
        "distance": 8.7,
    },
    {
        "callsign": "DAL789",
        "operator": "Delta Air Lines",
        "altitude": 15000,
        "velocity": 320,
        "track": 45,
        "vertical_rate": 800,
        "latitude": 40.7831,
        "longitude": -73.9712,
        "distance": 5.3,
    },
]


def test_ascii_map():
    """Test the ASCII map generation"""
    print("Testing ASCII Map Display")
    print("=" * 50)

    config = TrackerConfig()
    map_display = MapDisplay(40.7128, -74.0060, 50, config)

    ascii_map = map_display.generate_ascii_map(test_aircraft)
    print(ascii_map)


def test_compact_map():
    """Test the compact map generation"""
    print("\n\nTesting Compact Map Display")
    print("=" * 50)

    config = TrackerConfig()
    map_display = MapDisplay(40.7128, -74.0060, 50, config)

    compact_map = map_display.display_compact_map(test_aircraft)
    print(compact_map)


def test_web_map():
    """Test the web map generation"""
    print("\n\nTesting Web Map Generation")
    print("=" * 50)

    config = TrackerConfig()
    map_display = MapDisplay(40.7128, -74.0060, 50, config)

    html_file = map_display.generate_web_map(test_aircraft, "New York City, NY, USA")
    print(f"Web map generated: {html_file}")


if __name__ == "__main__":
    test_ascii_map()
    test_compact_map()
    test_web_map()
