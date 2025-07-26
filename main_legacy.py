#!/usr/bin/env python3
"""
Compatibility script for the original main.py functionality
This file maintains backward compatibility with the old script while
redirecting to the new CLI interface
"""

import sys
import time
from src.flight_display.tracker import AircraftTracker


def main():
    print("🛩️  Aircraft Tracker - Airport Departure Board Style Display")
    print("=" * 60)

    # Check for command line arguments for manual coordinates
    if len(sys.argv) == 3:
        try:
            latitude = float(sys.argv[1])
            longitude = float(sys.argv[2])
            location_name = "Manual Coordinates"
            print(f"📍 Using manual coordinates: {latitude:.4f}°, {longitude:.4f}°")
        except ValueError:
            print("❌ Invalid coordinates provided. Using automatic detection...")
            temp_tracker = AircraftTracker(0, 0, fetch_online_codes=False)
            latitude, longitude, location_name = temp_tracker.get_current_location()
    else:
        print("🌍 Detecting your current location...")
        temp_tracker = AircraftTracker(0, 0, fetch_online_codes=False)
        latitude, longitude, location_name = temp_tracker.get_current_location()

    # Adaptive radius search - start small and expand until aircraft are found
    initial_radius = 25
    max_radius = 200  # Maximum search radius in km
    radius_step = 25  # Increase by 25km each time

    print(f"🔍 Starting adaptive search from {initial_radius} km...")
    print("📡 Will automatically expand radius to find aircraft...")
    print("💡 Tip: You can manually set coordinates by running:")
    print(f"   python main.py <latitude> <longitude>")
    print("=" * 60)

    # Find aircraft by expanding radius
    tracker = None
    aircraft_data = []
    optimal_radius = initial_radius

    # Initialize tracker once with online database loading
    print("🌐 Initializing enhanced airline database...")
    temp_tracker_for_db = AircraftTracker(
        latitude, longitude, initial_radius, fetch_online_codes=True
    )
    temp_tracker_for_db.location_name = location_name
    print("📊 Enhanced database ready!")

    for radius in range(initial_radius, max_radius + 1, radius_step):
        print(f"🔍 Searching within {radius} km radius...")

        tracker = AircraftTracker(latitude, longitude, radius, fetch_online_codes=False)
        tracker.location_name = location_name
        # Copy the enhanced database from our initialized tracker
        tracker.airline_codes = temp_tracker_for_db.airline_codes.copy()
        aircraft_data = tracker.fetch_aircraft_data()

        if aircraft_data:
            optimal_radius = radius
            print(f"✅ Found {len(aircraft_data)} aircraft within {radius} km!")
            break
        else:
            print(f"❌ No aircraft found within {radius} km")
            # Add a longer delay to avoid hitting API rate limits too frequently
            if radius < max_radius:
                print("⏳ Waiting 30 seconds before expanding search radius...")
                time.sleep(30)

    if not aircraft_data:
        print(f"⚠️  No aircraft found even within {max_radius} km.")
        print("🔄 This could be due to:")
        print("   • API rate limiting (429 errors)")
        print("   • Low air traffic in your area")
        print("   • Temporary API issues")
        print("")
        print("💡 Suggestions:")
        print("   • Wait a few minutes and try again")
        print("   • Check if you're near a major airport or flight path")
        print("   • Try running during peak travel hours")
        print("")
        print(
            f"🌐 Will monitor with maximum radius ({max_radius} km) - aircraft may appear later."
        )
        optimal_radius = max_radius
        tracker = AircraftTracker(
            latitude, longitude, max_radius, fetch_online_codes=False
        )
        tracker.location_name = location_name
        # Copy the enhanced database
        tracker.airline_codes = temp_tracker_for_db.airline_codes.copy()

    print("=" * 60)
    print(f"🎯 Using optimal radius: {optimal_radius} km")

    # Ensure tracker is properly initialized
    if tracker is None:
        tracker = AircraftTracker(
            latitude, longitude, optimal_radius, fetch_online_codes=False
        )
        tracker.location_name = location_name
        tracker.airline_codes = temp_tracker_for_db.airline_codes.copy()

    tracker.run_display(update_interval=15)  # Update every 15 seconds


if __name__ == "__main__":
    main()
