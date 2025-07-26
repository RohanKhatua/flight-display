# Aircraft Tracker Configuration Summary

The Aircraft Tracker application has been made fully configurable! Here's what changed:

## What's New

✅ **Fully Configurable**: All hardcoded values moved to configuration files  
✅ **Sensible Defaults**: Works out-of-the-box with reasonable settings  
✅ **Easy Customization**: Simple JSON configuration files  
✅ **Backwards Compatible**: Existing usage patterns still work

## Quick Start

### 1. Create a Configuration File

```bash
flight-display --create-config
```

This creates `config_example.json` with all available options.

### 2. Use Your Custom Configuration

```bash
cp config_example.json config.json
# Edit config.json to your preferences
flight-display --config config.json
```

### 3. Run with Default Settings

```bash
flight-display  # Uses config.json if present, otherwise uses built-in defaults
```

## What's Configurable Now

### Previously Hardcoded → Now Configurable

| Category           | What's Configurable                                                      |
| ------------------ | ------------------------------------------------------------------------ |
| **Location**       | Default coordinates (was NYC), fallback location name, default radius    |
| **Display**        | Max aircraft shown (was 12), color thresholds (30k/10k ft), table format |
| **Aircraft Types** | Type mappings (Boeing 737 → B737), unknown aircraft code (was "UNK")     |
| **Registration**   | Country patterns (N → US, G- → UK), private aircraft detection           |
| **API Settings**   | All endpoints, timeouts (was 15s), retry behavior (was 3 retries)        |
| **Units**          | Conversion factors, Earth radius (was 6371 km), distance calculations    |
| **Colors**         | Altitude thresholds, climb/descent indicators, distance color coding     |

### Example Customizations

**Change default location to London:**

```json
{
	"location": {
		"default_latitude": 51.5074,
		"default_longitude": -0.1278,
		"default_location_name": "London, UK"
	}
}
```

**Show more aircraft:**

```json
{
	"display": {
		"max_aircraft_displayed": 20
	}
}
```

**Faster updates:**

```json
{
	"display": {
		"default_update_interval": 5
	}
}
```

## Configuration File Structure

```json
{
	"location": {
		/* Default coordinates and radius */
	},
	"api": {
		/* API endpoints and timeouts */
	},
	"retry": {
		/* Retry behavior for API calls */
	},
	"display": {
		/* Colors, thresholds, table formatting */
	},
	"conversion": {
		/* Unit conversion factors */
	},
	"aircraft_types": {
		/* Aircraft type recognition */
	},
	"registration": {
		/* Country/operator detection */
	},
	"fetch_online_codes": true,
	"enable_caching": true,
	"enable_color_output": true
}
```

## Benefits

1. **No More Code Changes**: Customize behavior without touching Python code
2. **Environment-Specific**: Different configs for development, testing, production
3. **Easy Sharing**: Share configuration files with others
4. **Version Control**: Track configuration changes in git
5. **Validation**: Invalid configs fall back to safe defaults

## Migration

**Old way (still works):**

```python
tracker = AircraftTracker(lat=40.7, lon=-74.0, radius_km=25)
```

**New way (recommended):**

```python
config = load_config_from_file()
tracker = AircraftTracker(lat=40.7, lon=-74.0, config=config)
```

## Full Documentation

See [CONFIGURATION.md](CONFIGURATION.md) for complete details on all configuration options.

## Command Line

```bash
# Use custom config file
flight-display --config my-config.json

# Generate example config
flight-display --create-config

# Override config with command line
flight-display --radius 100 --interval 5

# All existing commands still work
flight-display --lat 40.7128 --lon -74.0060
```
