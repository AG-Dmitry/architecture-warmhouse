import http from 'node:http';

// Matches the TemperatureResponse format expected by the smart_home monolith
interface TemperatureResponse {
  value: number;
  unit: string;
  timestamp: string;
  location: string;
  status: string;
  sensor_id: string;
  sensor_type: string;
  description: string;
}

function writeJSON(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function writeError(res: http.ServerResponse, status: number, message: string): void {
  writeJSON(res, status, { error: message });
}

function resolve(location: string, sensorId: string): { location: string; sensorId: string } {
  // If no location is provided, use a default based on sensor ID
  if (location === '') {
    switch (sensorId) {
      case '1':
        location = 'Living Room';
        break;
      case '2':
        location = 'Bedroom';
        break;
      case '3':
        location = 'Kitchen';
        break;
      default:
        location = 'Unknown';
    }
  }

  // If no sensor ID is provided, generate one based on location
  if (sensorId === '') {
    switch (location) {
      case 'Living Room':
        sensorId = '1';
        break;
      case 'Bedroom':
        sensorId = '2';
        break;
      case 'Kitchen':
        sensorId = '3';
        break;
      default:
        sensorId = '0';
    }
  }

  return { location, sensorId };
}

// Serves /temperature?location= and /temperature/{id}?location=
function handleTemperature(url: URL, res: http.ServerResponse): void {
  const idFromPath = url.pathname.slice('/temperature'.length).replaceAll('/', '');
  if (idFromPath.includes('/')) {
    writeError(res, 404, 'not found');
    return;
  }

  const sensorIdInput =
    idFromPath || url.searchParams.get('sensor_id') || url.searchParams.get('sensorId') || '';
  const { location, sensorId } = resolve(url.searchParams.get('location') ?? '', sensorIdInput);

  // Random temperature between 15.0 and 30.0 with one decimal place
  const value = Math.floor((15 + Math.random() * 15) * 10) / 10;

  const body: TemperatureResponse = {
    value,
    unit: '°C',
    timestamp: new Date().toISOString(),
    location,
    status: 'active',
    sensor_id: sensorId,
    sensor_type: 'temperature',
    description: `Temperature sensor in ${location}`,
  };
  writeJSON(res, 200, body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const isTemperature = url.pathname === '/temperature' || url.pathname.startsWith('/temperature/');

  if (url.pathname === '/health') {
    writeJSON(res, 200, { status: 'ok' });
  } else if (isTemperature) {
    if (req.method !== 'GET') {
      writeError(res, 405, 'method not allowed');
      return;
    }
    handleTemperature(url, res);
  } else {
    writeError(res, 404, 'not found');
  }
});

const port = Number(process.env.PORT?.replace(/^:/, '') || 8081);

server.listen(port, () => {
  console.log(`temperature-api listening on :${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
  });
}
