# Map Features for Flight Display

## Overview

The Flight Display CLI tool now includes comprehensive map functionality to visualize aircraft positions both in ASCII format and interactive web maps.

## Features Added

### 1. Enhanced ASCII Map Display (`--map`)

- **Directional Arrows**: Aircraft symbols show actual heading direction (↑ ↗ → ↘ ↓ ↙ ← ↖)
- **Inline Flight Details**: Callsign and altitude displayed directly on the map when space permits
- **Color-coded Altitude**: Different colors for high (>30k ft), medium (10-30k ft), and low (<10k ft) aircraft
- **Intelligent Label Placement**: Flight details positioned to avoid overlap
- **Grid Reference**: Optional grid lines for spatial orientation
- **Configurable**: Enhanced mode can be toggled on/off

### 2. Basic ASCII Map Mode (`--basic-map`)

- Original numbered aircraft display (1-9) with legend
- Fallback mode for compatibility or simpler display
- Works with all map options (--map, --map-only, --compact-map)

### 3. Interactive Web Map (`--web-map`)

- Professional HTML map using Leaflet.js
- Real-time aircraft markers with popups showing detailed information
- Multiple map tile providers (dark, light, satellite)
- Radius circle showing monitoring area
- Responsive design with modern UI

### 4. Map-Only Mode (`--map-only`)

- Display only the ASCII map without the departure board table
- Perfect for focusing on spatial relationships
- Real-time updates showing aircraft movement
- Uses enhanced mode by default

### 5. Compact Map Mode (`--compact-map`)

- Side-by-side display with compact map and departure board
- Space-efficient layout for smaller terminals
- Automatically uses basic (numbered) mode for clarity in limited space

## Configuration Options

The map behavior can be customized through the configuration file:

```json
{
	"map": {
		"ascii_map_width": 80,
		"ascii_map_height": 24,
		"compact_map_width": 40,
		"compact_map_height": 12,
		"show_grid_lines": true,
		"show_coordinates": true,
		"max_aircraft_on_map": 20,
		"enhanced_mode": true,
		"default_zoom_level": 10,
		"tile_provider": "dark",
		"auto_refresh_seconds": 60,
		"center_symbol": "◉",
		"aircraft_symbol": "✈",
		"climb_symbol": "↑",
		"descent_symbol": "↓"
	}
}
```

## CLI Usage Examples

```bash
# Show enhanced ASCII map with departure board
flight-display --map

# Show basic ASCII map with numbered aircraft
flight-display --basic-map --map

# Open interactive web map
flight-display --web-map

# Show only enhanced ASCII map (no departure board)
flight-display --map-only

# Show only basic ASCII map
flight-display --basic-map --map-only

# Show compact map alongside departure board
flight-display --compact-map

# Combine web map with enhanced ASCII display
flight-display --web-map --map

# Use specific coordinates with enhanced map
flight-display --lat 40.7128 --lon -74.0060 --map
```

## Map Symbols and Colors

### Enhanced ASCII Map

- **◉** (Red) - Your location
- **↑ ↗ → ↘ ↓ ↙ ← ↖** - Directional arrows showing aircraft heading
- **Color-coded arrows** - Aircraft altitude classification:
  - **Cyan** - High altitude (>30,000 ft)
  - **Yellow** - Medium altitude (10,000-30,000 ft)
  - **Green** - Low altitude (<10,000 ft)
- **CALLSIGN ALT** (Light cyan) - Flight details displayed inline when space permits
  - Examples: `UAL123 35k`, `DAL456 GND`, `N123AB 15k`
- **Intelligent positioning** - Labels placed to avoid overlap
- **Grid lines** - Spatial reference (configurable)

### Basic ASCII Map

- **◉** (Red) - Your location
- **1-9** (Blue background) - Numbered aircraft for easy reference
- **✈** (Color-coded) - Additional aircraft beyond first 9
  - **Cyan** - High altitude (>30,000 ft)
  - **Yellow** - Medium altitude (10,000-30,000 ft)
  - **Green** - Low altitude (<10,000 ft)
- **↑↓↗↘** - Climbing/descending indicators
- **Grid lines** - Spatial reference (configurable)### Web Map

- **📍** - Your location (red marker)
- **✈** - Aircraft markers (color-coded by altitude)
- **Circle** - Monitoring radius boundary
- **Popups** - Detailed aircraft information on click

## Technical Implementation

### Architecture

- `MapDisplay` class in `src/flight_display/map_display.py`
- Integration with existing `AircraftTracker` class
- Configuration through `TrackerConfig.map` section
- CLI options in `cli.py`

### Key Components

1. **Coordinate Conversion** - Lat/lon to screen coordinates
2. **Directional Arrow System** - 8-direction heading indicators based on aircraft track
3. **Intelligent Label Placement** - Dynamic positioning to avoid overlap
4. **Symbol Generation** - Dynamic aircraft symbols based on flight data
5. **Enhanced/Basic Mode Toggle** - Configurable display complexity
6. **HTML Generation** - Interactive web map creation
7. **Layout Management** - Side-by-side display formatting

### Dependencies

- `colorama` - Terminal color output
- `webbrowser` - Web map opening
- `tempfile` - Temporary HTML file creation
- Leaflet.js (CDN) - Interactive mapping

## Performance Considerations

- Map rendering is lightweight and fast
- Web maps use CDN resources (requires internet)
- ASCII maps work completely offline
- Configurable aircraft limits prevent overcrowding
- Efficient coordinate transformation algorithms

## Future Enhancements

Potential improvements that could be added:

- Trail/path visualization showing aircraft movement history
- Filtering by aircraft type, altitude, or operator
- Export functionality for maps
- Custom map styling and themes
- Integration with flight tracking APIs for enhanced data
- Real-time web map updates without page refresh

## Browser Compatibility

The web map feature supports all modern browsers including:

- Chrome/Chromium
- Firefox
- Safari
- Edge

## Error Handling

- Graceful fallback if web browser cannot be opened
- Safe handling of missing coordinate data
- Boundary checking for screen coordinate conversion
- Configuration validation and defaults
