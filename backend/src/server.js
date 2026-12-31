require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { connectDB } = require('./config/db');
const { configureCloudinary } = require('./config/cloudinary');
const { startReminderScheduler } = require('./jobs/reminderJob');

const webhookRoutes = require('./routes/webhook');
const authRoutes = require('./routes/auth');
const activityRoutes = require('./routes/activities');
const facultyRoutes = require('./routes/faculty');
const activityTypeRoutes = require('./routes/activityTypes');
const reportRoutes = require('./routes/reports');
const userRoutes = require('./routes/users');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Capture raw body Buffer so Meta X-Hub-Signature-256 HMAC verification is exact
app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

// Health check
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'zero-login-accreditation-agent',
    timestamp: new Date().toISOString(),
  });
});

// Meta WhatsApp Cloud API Webhook (GET verification + POST incoming messages)
app.use('/webhook', webhookRoutes);
app.use('/api/whatsapp/webhook', webhookRoutes);

// Dashboard REST APIs
app.use('/api/auth', authRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/activity-types', activityTypeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/users', userRoutes);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[Server] Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

async function bootstrap() {
  try {
    configureCloudinary();
    await connectDB();
    startReminderScheduler();

    const port = parseInt(process.env.PORT || '5000', 10);
    app.listen(port, () => {
      console.log(`[Server] Accreditation Evidence Agent listening on port ${port}`);
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  bootstrap();
}

module.exports = app;
