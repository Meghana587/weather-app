// ==== ELEMENT REFERENCES ====
const searchForm = document.getElementById('searchForm');
const cityInput = document.getElementById('cityInput');
const result = document.getElementById('result');
const cityName = document.getElementById('cityName');
const tempValue = document.getElementById('tempValue');
const desc = document.getElementById('desc');
const humidity = document.getElementById('humidity');
const wind = document.getElementById('wind');
const icon = document.getElementById('icon');
const msg = document.getElementById('msg');
const geoBtn = document.getElementById('geoBtn');


// ==== UTILITY FUNCTIONS ====
function showMessage(text, isError = true) {
  msg.textContent = text;
  msg.style.color = isError ? '#b91c1c' : '#0b6623';
}
function clearMessage() {
  msg.textContent = '';
}
function showResultSection() {
  result.classList.remove('hidden');
}

// ==== FETCH HELPERS ====

// Convert city name -> coordinates via OpenStreetMap Nominatim API
async function getCoordsByCity(city) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(city)}&limit=1`;
  const res = await fetch(url, { headers: { 'User-Agent': 'weather-app-demo' } });
  if (!res.ok) throw new Error('Geocoding failed.');
  const data = await res.json();
  if (!data || data.length === 0) throw new Error('City not found.');
  return { lat: data[0].lat, lon: data[0].lon, name: data[0].display_name };
}

// Fetch weather data from Open-Meteo using coordinates
async function getWeatherByCoords(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch weather data.');
  const data = await res.json();
  return data.current_weather;
}

// Optional: get location name from reverse geocoding (lat/lon -> city)
async function getCityNameByCoords(lat, lon) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'weather-app-demo' } });
  if (!res.ok) return '';
  const data = await res.json();
  return data.address?.city || data.address?.town || data.address?.village || data.display_name || '';
}


// ==== RENDER FUNCTION ====
function renderWeather(info) {
  const { name, weather } = info;
  const temp = weather.temperature;
  const windspeed = weather.windspeed;
  const weathercode = weather.weathercode;

  cityName.textContent = name || 'Unknown Location';
  tempValue.textContent = Math.round(temp);
  wind.textContent = windspeed;

  // crude mapping of Open-Meteo weather codes to descriptions/icons
  const weatherMap = {
    0: ['Clear sky', '☀️'],
    1: ['Mainly clear', '🌤️'],
    2: ['Partly cloudy', '⛅'],
    3: ['Overcast', '☁️'],
    45: ['Fog', '🌫️'],
    48: ['Rime fog', '🌫️'],
    51: ['Light drizzle', '🌦️'],
    53: ['Moderate drizzle', '🌦️'],
    55: ['Dense drizzle', '🌧️'],
    61: ['Slight rain', '🌧️'],
    63: ['Moderate rain', '🌧️'],
    65: ['Heavy rain', '🌧️'],
    71: ['Slight snow fall', '❄️'],
    73: ['Moderate snow fall', '❄️'],
    75: ['Heavy snow fall', '❄️'],
    80: ['Rain showers', '🌦️'],
    81: ['Heavy rain showers', '🌧️'],
    82: ['Violent rain showers', '⛈️'],
  };

  const [description, emoji] = weatherMap[weathercode] || ['Unknown', '❔'];
  desc.textContent = description;
  icon.src = ''; // no external icons; using emoji
  icon.alt = description;
  icon.style.display = 'none';
  desc.textContent = `${emoji} ${description}`;
  humidity.textContent = '--'; // Open-Meteo doesn't provide humidity in current_weather

  showResultSection();
}


// ==== EVENT HANDLERS ====

// Handle city search
searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const city = cityInput.value.trim();
  if (!city) return;
  showMessage('Loading...', false);

  try {
    const coords = await getCoordsByCity(city);
    const weather = await getWeatherByCoords(coords.lat, coords.lon);
    renderWeather({ name: coords.name, weather });
    localStorage.setItem('lastCity', city);
    clearMessage();
  } catch (err) {
    showMessage(err.message || 'Error fetching weather.');
  }
});

// Handle geolocation
geoBtn.addEventListener('click', async () => {
  clearMessage();
  if (!navigator.geolocation) {
    showMessage('Geolocation not supported.');
    return;
  }

  showMessage('Fetching location...', false);
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      const { latitude, longitude } = pos.coords;
      const name = await getCityNameByCoords(latitude, longitude);
      const weather = await getWeatherByCoords(latitude, longitude);
      renderWeather({ name, weather });
      localStorage.setItem('lastCity', name || 'My Location');
      clearMessage();
    } catch (err) {
      showMessage(err.message || 'Failed to get weather for your location.');
    }
  }, (err) => {
    showMessage('Permission denied or location unavailable.');
  });
});

// Auto-load last searched city
window.addEventListener('DOMContentLoaded', async () => {
  const last = localStorage.getItem('lastCity');
  if (last) {
    cityInput.value = last;
    try {
      showMessage('Loading last city...', false);
      const coords = await getCoordsByCity(last);
      const weather = await getWeatherByCoords(coords.lat, coords.lon);
      renderWeather({ name: coords.name, weather });
      clearMessage();
    } catch {
      clearMessage();
    }
  }
});
