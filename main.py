#!/usr/bin/env python3
"""
Aircraft Tracker - Airport Departure Board Style Display
Main entry point for the application

This is a simple script that demonstrates how to use the Aircraft Tracker
with custom configuration.
"""

from src.flight_display.tracker import AircraftTracker
from src.flight_display.config import TrackerConfig, load_config_from_file


def main():
    """Main function demonstrating Aircraft Tracker usage"""

    print("🛩️  Aircraft Tracker - Loading...")

    # Load configuration (you can specify a path, or it defaults to config.json)
    config = load_config_from_file()

    # Option 1: Auto-detect location
    print("🌍 Auto-detecting your location...")
    tracker = AircraftTracker(0, 0, config=config)  # Temporary coordinates
    lat, lon, location_name = tracker.get_current_location()

    # Create the actual tracker with detected location
    tracker = AircraftTracker(
        lat=lat,
        lon=lon,
        radius_km=config.location.default_radius_km,
        fetch_online_codes=config.fetch_online_codes,
        config=config,
    )
    tracker.location_name = location_name

    # Option 2: Use specific coordinates (uncomment to use)
    # tracker = AircraftTracker(
    #     lat=40.7128,      # New York City latitude
    #     lon=-74.0060,     # New York City longitude
    #     radius_km=50,     # 50km radius
    #     config=config
    # )
    # tracker.location_name = "New York City, NY, USA"

    print(
        f"🎯 Monitoring aircraft within {tracker.radius_km}km of {tracker.location_name}"
    )
    print(f"📊 Configuration: {len(tracker.airline_codes)} airline codes loaded")
    print("Press Ctrl+C to stop\n")

    try:
        # Start the display with update interval from config
        tracker.run_display(update_interval=config.display.default_update_interval)
    except KeyboardInterrupt:
        print("\n👋 Aircraft Tracker stopped. Safe travels!")


if __name__ == "__main__":
    main()
