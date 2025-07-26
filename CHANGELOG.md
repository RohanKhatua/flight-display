# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-07-26

### 🎉 Major Release - Comprehensive Configuration System

This is a major release that introduces a complete configuration system while maintaining backwards compatibility.

### ✨ Added

- **Comprehensive JSON Configuration System**
  - All hardcoded values moved to configurable options
  - JSON-based configuration files with example templates
  - Command-line option to generate example configurations (`--create-config`)
  - Support for custom configuration file paths (`--config path/to/config.json`)
- **New Configuration Categories**
  - `location`: Default coordinates, fallback locations, radius settings
  - `api`: Endpoints, timeouts, retry behavior for all APIs
  - `display`: Colors, thresholds, table formatting, update intervals
  - `aircraft_types`: Type mappings, pattern recognition, fallback codes
  - `registration`: Country patterns, private aircraft detection
  - `conversion`: Unit conversion factors and physical constants
  - `retry`: Configurable retry logic for API calls
- **Enhanced Display Customization**
  - Configurable altitude thresholds for color coding
  - Customizable distance thresholds
  - Adjustable vertical speed indicators
  - Configurable table formatting and limits
- **Advanced Aircraft Recognition**
  - Configurable aircraft type mappings (e.g., "Boeing 737" → "B737")
  - Customizable registration patterns for country detection
  - Extensible private aircraft detection patterns
- **Flexible API Configuration**
  - All API endpoints now configurable
  - Adjustable timeout values for different operations
  - Configurable retry behavior with exponential backoff
- **Documentation**
  - Comprehensive [CONFIGURATION.md](CONFIGURATION.md) guide
  - Quick start [CONFIGURATION_SUMMARY.md](CONFIGURATION_SUMMARY.md)
  - Updated README with configuration examples

### 🔧 Changed

- **Version bumped to 1.0.0** - Production ready with stable configuration API
- **Development Status**: Beta → Production/Stable
- **Enhanced CLI help** - Added configuration examples and options
- **Improved error handling** - Better fallbacks when configuration is invalid
- **Default values** - All previous hardcoded values now serve as sensible defaults

### 🛠️ Technical Changes

- Added `config.py` module with dataclass-based configuration
- Refactored `AircraftTracker` to accept configuration objects
- Updated CLI to support configuration loading and creation
- Enhanced type hints and error handling
- Improved caching logic with optional disable

### 📦 Dependencies

- No new dependencies added
- Maintained compatibility with Python 3.8+
- All existing dependencies preserved

### 🔄 Backwards Compatibility

- **100% backwards compatible** - All existing code continues to work
- Existing command-line arguments work as before
- Default behavior unchanged when no configuration is provided
- Legacy initialization methods still supported

### 📖 Examples

**Previous usage (still works):**

```python
tracker = AircraftTracker(lat=40.7, lon=-74.0, radius_km=25)
```

**New recommended usage:**

```python
config = load_config_from_file()
tracker = AircraftTracker(lat=40.7, lon=-74.0, config=config)
```

**Command line configuration:**

```bash
# Generate example config
flight-display --create-config

# Use custom config
flight-display --config my-config.json
```

### 🐛 Bug Fixes

- Fixed potential issues with missing airline codes
- Improved error handling for malformed configuration files
- Better fallback behavior when APIs are unavailable

---

## [0.2.0] - Previous Release

### Added

- Basic CLI interface
- Auto-location detection
- Adaptive radius search
- Enhanced airline database
- Color-coded departure board display

### Changed

- Improved error handling
- Better API rate limiting

---

## [0.1.0] - Initial Release

### Added

- Basic aircraft tracking functionality
- OpenSky Network API integration
- Simple departure board display
