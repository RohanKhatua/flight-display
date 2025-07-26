# Configuration Guide

The Aircraft Tracker application supports comprehensive configuration through JSON files. This allows you to customize all aspects of the application without modifying code.

## Quick Start

1. Generate an example configuration file:

   ```bash
   flight-display --create-config
   ```

2. Copy the example to your working configuration:

   ```bash
   cp config_example.json config.json
   ```

3. Edit `config.json` to customize the application to your preferences.

## Configuration Sections

### Location Configuration (`location`)

Controls default location settings and fallback coordinates.

```json
{
	"location": {
		"default_latitude": 40.7128,
		"default_longitude": -74.006,
		"default_location_name": "New York City, NY, USA",
		"default_radius_km": 50.0
	}
}
```

- **default_latitude/longitude**: Fallback coordinates when geolocation fails
- **default_location_name**: Human-readable name for the default location
- **default_radius_km**: Default search radius in kilometers

### API Configuration (`api`)

Controls API endpoints, timeouts, and data sources.

```json
{
	"api": {
		"opensky_base_url": "https://opensky-network.org/api/states/all",
		"adsbx_db_base_url": "https://adsbexchange.com/api/dbsearch.php",
		"ipapi_url": "http://ipapi.co/json/",
		"httpbin_ip_url": "https://httpbin.org/ip",
		"ipinfo_base_url": "https://ipinfo.io",
		"openflights_airlines_url": "https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat",
		"aircraft_data_timeout": 15,
		"geolocation_timeout": 10,
		"airline_codes_timeout": 10,
		"aircraft_details_timeout": 5
	}
}
```

- **URLs**: Configure different data sources if needed
- **Timeouts**: Adjust timeout values for different operations

### Retry Configuration (`retry`)

Controls retry behavior for API calls.

```json
{
	"retry": {
		"max_retries": 3,
		"base_delay": 5,
		"exponential_backoff": true
	}
}
```

- **max_retries**: Maximum number of retry attempts
- **base_delay**: Base delay in seconds between retries
- **exponential_backoff**: Whether to use exponential backoff

### Display Configuration (`display`)

Controls the appearance and behavior of the departure board display.

```json
{
	"display": {
		"max_aircraft_displayed": 12,
		"max_callsign_length": 10,
		"max_operator_length": 18,
		"operator_truncate_suffix": "...",
		"high_altitude_threshold": 30000,
		"medium_altitude_threshold": 10000,
		"high_climb_threshold": 500,
		"high_descent_threshold": -500,
		"low_climb_threshold": 100,
		"low_descent_threshold": -100,
		"close_distance_threshold": 10.0,
		"medium_distance_threshold": 25.0,
		"departure_board_title": "AIRCRAFT DEPARTURE BOARD",
		"departure_board_width": 100,
		"table_format": "fancy_grid",
		"table_alignment": "center",
		"default_update_interval": 10
	}
}
```

#### Key Display Settings:

- **max_aircraft_displayed**: Number of aircraft to show in the table
- **Altitude thresholds**: Control color coding for different flight levels
- **Vertical speed thresholds**: Control climb/descent indicator colors
- **Distance thresholds**: Control distance-based color coding
- **table_format**: Table style (fancy_grid, grid, simple, etc.)

### Unit Conversion (`conversion`)

Physical constants and conversion factors.

```json
{
	"conversion": {
		"km_per_degree_lat": 111.0,
		"earth_radius_km": 6371.0,
		"meters_to_feet": 3.28084,
		"ms_to_knots": 1.94384,
		"ms_to_fpm": 196.85
	}
}
```

### Aircraft Types (`aircraft_types`)

Configure aircraft type recognition and display.

```json
{
	"aircraft_types": {
		"type_mappings": {
			"Boeing 737": "B737",
			"Boeing 747": "B747",
			"Airbus A320": "A320",
			"...": "..."
		},
		"model_number_pattern": "[A-Z]\\d{3}",
		"unknown_aircraft_code": "UNK",
		"fallback_code_length": 4
	}
}
```

- **type_mappings**: Map full aircraft names to short codes
- **model_number_pattern**: Regex pattern for extracting model numbers
- **unknown_aircraft_code**: Code to display for unknown aircraft types

### Registration Patterns (`registration`)

Configure aircraft registration pattern recognition.

```json
{
	"registration": {
		"registration_patterns": {
			"N": ["US Registered", "United States"],
			"G-": ["UK Registered", "United Kingdom"],
			"D-": ["German Registered", "Germany"]
		},
		"private_callsign_patterns": ["JA", "HL", "VH", "ZK"],
		"private_registration_patterns": ["G-", "D-", "F-", "I-", "OE-"]
	}
}
```

- **registration_patterns**: Map registration prefixes to country/operator info
- **private\_\*\_patterns**: Patterns for identifying private aircraft

### Feature Flags

Control application features:

```json
{
	"fetch_online_codes": true,
	"enable_caching": true,
	"enable_color_output": true
}
```

## Configuration File Locations

The application looks for configuration files in the following order:

1. Path specified with `--config` parameter
2. `config.json` in the current directory
3. Built-in defaults

## Customization Examples

### Change Color Thresholds

To make high-altitude aircraft show as cyan above 35,000 feet:

```json
{
	"display": {
		"high_altitude_threshold": 35000
	}
}
```

### Add Custom Aircraft Types

To add recognition for specific aircraft:

```json
{
	"aircraft_types": {
		"type_mappings": {
			"Cessna 172": "C172",
			"Piper Cherokee": "PA28",
			"Boeing 737": "B737"
		}
	}
}
```

### Change Update Rate

To update every 5 seconds:

```json
{
	"display": {
		"default_update_interval": 5
	}
}
```

### Use Different Data Sources

To use alternative APIs (if available):

```json
{
	"api": {
		"opensky_base_url": "https://alternative-api.com/states/all"
	}
}
```

## Best Practices

1. **Start with the example**: Always begin with `--create-config` to get all available options
2. **Only include changes**: You don't need to include every setting - only change what you want
3. **Backup your config**: Keep a backup of working configurations
4. **Test incrementally**: Make small changes and test to ensure they work as expected
5. **Validate JSON**: Ensure your JSON is valid - malformed JSON will cause the application to fall back to defaults

## Troubleshooting

- **Invalid JSON**: The application will show an error and use defaults
- **Missing file**: If the specified config file doesn't exist, defaults are used
- **Invalid values**: Invalid values are usually ignored and defaults are used instead
- **Performance**: Reducing timeouts and retries can improve performance but may miss data

## Advanced Configuration

For advanced users, you can create environment-specific configurations:

```bash
# Development configuration
flight-display --config config-dev.json

# Production configuration
flight-display --config config-prod.json

# Testing with minimal timeouts
flight-display --config config-test.json
```
