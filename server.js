const express = require('express');
const axios = require('axios');
const client = require('prom-client');
const app = express();
const PORT = 3000;

const register = new client.Registry();

client.collectDefaultMetrics({ register });

const httpRequestDurationMicroseconds = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'route', 'code'],
    buckets: [0.1, 0.5, 1, 1.5, 2, 5] // Buckets for latency
});
register.registerMetric(httpRequestDurationMicroseconds);

app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        httpRequestDurationMicroseconds.observe(
            { method: req.method, route: req.path, code: res.statusCode },
            duration / 1000
        );
    });
    next();
});



app.get('/', (req, res) => {
    res.send('Hello! Try /users or /slow');
});

// 1. A "Fast" endpoint
app.get('/users', (req, res) => {
    res.json({ users: [{ id: 1, name: 'Alice' }] });
});

// 2. A "Slow" endpoint (Simulate DB latency)
app.get('/slow', async (req, res) => {
    // Simulate a 500ms database query
    await new Promise(resolve => setTimeout(resolve, 500));
    res.json({ message: 'Finally done.' });
});

// 3. An "External Call" endpoint
app.get('/weather', async (req, res) => {
    try {
        // Call another public API
        const response = await axios.get('https://jsonplaceholder.typicode.com/todos/1');
        res.json(response.data);
    } catch (error) {
        res.status(500).json({ error: 'External API failed' });
    }
});

app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
});

app.listen(PORT, () => {
    console.log(`Backend running at http://localhost:${PORT}`);
});