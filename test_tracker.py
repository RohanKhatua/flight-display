#!/usr/bin/env python3
"""
Test script for the aircraft tracker - simulates successful aircraft detection
"""

import time
from main import AircraftTracker


def test_basic_functionality():
    """Test basic functionality without API calls"""
    print("🧪 Testing Aircraft Tracker Basic Functionality")
    print("=" * 50)

    # Test coordinates (San Francisco area - busy airspace)
    lat, lon = 37.7749, -122.4194
    radius = 50

    print(f"📍 Test Location: San Francisco, CA")
    print(f"🎯 Search Radius: {radius} km")
    print()

    # Test airline code lookup
    tracker = AircraftTracker(lat, lon, radius, fetch_online_codes=True)

    print("🔍 Testing Airline Code Lookup:")
    test_callsigns = ["UAL123", "AAL456", "SWA789", "DAL234", "JBU567"]

    for callsign in test_callsigns:
        operator = tracker.get_operator_from_callsign(callsign)
        print(f"   {callsign} → {operator}")

    print()
    print("✅ Basic functionality test completed!")
    print()
    print("💡 To test with real data, run the main script:")
    print("   python main.py")
    print("   or with custom coordinates:")
    print("   python main.py 37.7749 -122.4194  # San Francisco")
    print("   python main.py 40.7128 -74.0060   # New York")
    print("   python main.py 51.4700 -0.4543    # London Heathrow")


if __name__ == "__main__":
    test_basic_functionality()
