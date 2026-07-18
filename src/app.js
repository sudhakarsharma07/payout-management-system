const express = require('express');
const cors = require('cors');
const usersRoutes = require('./routes/users.routes');
const salesRoutes = require('./routes/sales.routes');
const payoutsRoutes = require('./routes/payouts.routes');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/users', usersRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/payouts', payoutsRoutes);

// Central error handler (catches anything not already handled in routes)
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
