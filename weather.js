(() => {
  const places = [
    { id: 'almaty-medeu', name: 'Almaty', area: 'Almaty Region', latitude: 43.2389, longitude: 76.8897 },
    { id: 'burabay', name: 'Burabay', area: 'Akmola Region', latitude: 53.084, longitude: 70.305 },
    { id: 'kolsai-kaindy', name: 'Kolsai & Kaindy', area: 'Almaty Region', latitude: 42.99, longitude: 78.32 },
    { id: 'mangystau-boszhira', name: 'Mangystau · Boszhira', area: 'Mangystau Region', latitude: 43.41, longitude: 54.07 },
    { id: 'charyn-canyon', name: 'Charyn Canyon', area: 'Almaty Region', latitude: 43.35, longitude: 79.08 },
    { id: 'altyn-emel', name: 'Altyn-Emel', area: 'Jetisu Region', latitude: 44.07, longitude: 78.45 },
    { id: 'turkistan', name: 'Turkistan', area: 'Turkistan Region', latitude: 43.297, longitude: 68.269 },
    { id: 'astana', name: 'Astana', area: 'Akmola Region', latitude: 51.128, longitude: 71.43 }
  ];

  function getCondition(code) {
    if (code === 0) return { icon: '☀', label: 'Clear sky' };
    if (code === 1) return { icon: '◐', label: 'Mainly clear' };
    if (code === 2) return { icon: '◐', label: 'Partly cloudy' };
    if (code === 3) return { icon: '☁', label: 'Overcast' };
    if (code === 45 || code === 48) return { icon: '≋', label: 'Fog' };
    if ([51, 53, 55, 56, 57].includes(code)) return { icon: '☂', label: 'Drizzle' };
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { icon: '☂', label: 'Rain showers' };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: '❄', label: 'Snowfall' };
    if ([95, 96, 99].includes(code)) return { icon: '⚡', label: 'Thunderstorm' };
    return { icon: '☁', label: 'Changeable' };
  }

  function makeCard(place) {
    const card = document.createElement('article');
    card.className = 'weather-card';
    card.dataset.placeId = place.id;
    card.innerHTML = `
      <div class="weather-card-heading">
        <div><h3>${place.name}</h3><p>${place.area}</p></div>
        <button class="weather-refresh" type="button" aria-label="Refresh weather for ${place.name}" title="Refresh weather">↻</button>
      </div>
      <div class="weather-main"><span class="weather-symbol" data-weather-icon aria-hidden="true">·</span><strong class="weather-temperature" data-weather-temperature>--°C</strong></div>
      <p class="weather-condition" data-weather-condition aria-live="polite">Loading current weather...</p>
      <div class="weather-stats">
        <span class="weather-stat">Feels like<strong data-weather-feels>--°C</strong></span>
        <span class="weather-stat">Low / high<strong data-weather-range>--°C / --°C</strong></span>
        <span class="weather-stat">Wind<strong data-weather-wind>-- km/h</strong></span>
      </div>
      <p class="weather-updated" data-weather-updated>Live forecast · Open-Meteo</p>`;
    card.querySelector('.weather-refresh').addEventListener('click', () => loadWeather(card, place));
    return card;
  }

  function makeParams(locations) {
    return new URLSearchParams({
      latitude: locations.map((place) => place.latitude).join(','),
      longitude: locations.map((place) => place.longitude).join(','),
      current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
      daily: 'temperature_2m_max,temperature_2m_min',
      forecast_days: '1',
      temperature_unit: 'celsius',
      wind_speed_unit: 'kmh',
      timezone: 'auto'
    });
  }

  function renderWeather(card, data) {
    const condition = getCondition(data.current.weather_code);
    card.querySelector('[data-weather-icon]').textContent = condition.icon;
    card.querySelector('[data-weather-temperature]').textContent = `${Math.round(data.current.temperature_2m)}°C`;
    card.querySelector('[data-weather-condition]').textContent = condition.label;
    card.querySelector('[data-weather-feels]').textContent = `${Math.round(data.current.apparent_temperature)}°C`;
    card.querySelector('[data-weather-range]').textContent = `${Math.round(data.daily.temperature_2m_min[0])}°C / ${Math.round(data.daily.temperature_2m_max[0])}°C`;
    card.querySelector('[data-weather-wind]').textContent = `${Math.round(data.current.wind_speed_10m)} km/h`;
    const observationTime = data.current.time.split('T')[1];
    card.querySelector('[data-weather-updated]').textContent = observationTime ? `Local observation · ${observationTime}` : 'Live forecast · Open-Meteo';
    card.dataset.state = 'ready';
  }

  function setUnavailable(card) {
    card.querySelector('[data-weather-condition]').textContent = 'Weather temporarily unavailable';
    card.querySelector('[data-weather-updated]').textContent = 'Check your connection, then refresh';
    card.dataset.state = 'error';
  }

  function setLoading(card, isLoading) {
    const refresh = card.querySelector('.weather-refresh');
    refresh.disabled = isLoading;
    if (isLoading) {
      card.dataset.state = 'loading';
      card.querySelector('[data-weather-condition]').textContent = 'Loading current weather...';
    }
  }

  async function loadWeather(card, place) {
    setLoading(card, true);
    try {
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${makeParams([place])}`);
      if (!response.ok) throw new Error('Weather service unavailable');
      const data = await response.json();
      renderWeather(card, Array.isArray(data) ? data[0] : data);
    } catch {
      setUnavailable(card);
    } finally {
      setLoading(card, false);
    }
  }

  async function loadWeatherBatch(entries) {
    entries.forEach(({ card }) => setLoading(card, true));
    try {
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${makeParams(places)}`);
      if (!response.ok) throw new Error('Weather service unavailable');
      const data = await response.json();
      const forecasts = Array.isArray(data) ? data : [data];
      if (forecasts.length !== entries.length) throw new Error('Incomplete weather response');
      entries.forEach(({ card }, index) => renderWeather(card, forecasts[index]));
    } catch {
      entries.forEach(({ card }) => setUnavailable(card));
    } finally {
      entries.forEach(({ card }) => setLoading(card, false));
    }
  }

  const weatherGrid = document.querySelector('#weather-grid');
  if (weatherGrid) {
    const entries = places.map((place) => {
      const card = makeCard(place);
      weatherGrid.append(card);
      return { card, place };
    });
    loadWeatherBatch(entries);
  }

  const detailTarget = document.querySelector('#destination-weather');
  if (detailTarget) {
    const place = places.find((item) => item.id === detailTarget.dataset.placeId);
    if (place) {
      const card = makeCard(place);
      detailTarget.append(card);
      loadWeather(card, place);
    }
  }
})();