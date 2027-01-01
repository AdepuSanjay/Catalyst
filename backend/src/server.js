require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');

const { connectDB } = require('./config/db');
const { configureCloudinary, runCloudinaryDiagnostics } = require('./config/cloudinary');
const { startReminderScheduler } = require('./jobs/reminderJob');

const webhookRoutes = require('./routes/webhook');
const authRoutes = require('./routes/auth');
const activityRoutes = require('./routes/activities');
const facultyRoutes = require('./routes/faculty');
const activityTypeRoutes = require('./routes/activityTypes');
const reportRoutes = require('./routes/reports');
const userRoutes = require('./routes/users');

const app = express();

// Configure Cloudinary once on module load
configureCloudinary();

// Support comma-separated CORS_ORIGIN values (e.g. "http://localhost:5173,https://your-frontend.vercel.app")
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const clean = origin.replace(/\/$/, '');
      if (allowedOrigins.includes('*') || allowedOrigins.includes(clean)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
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

// Cached MongoDB connection helper for serverless environments (Vercel)
let dbConnectPromise = null;
async function ensureDbConnected() {
  if (mongoose.connection.readyState === 1) return;
  if (!dbConnectPromise) {
    dbConnectPromise = connectDB().catch((err) => {
      dbConnectPromise = null;
      throw err;
    });
  }
  await dbConnectPromise;
}

// Health check (does not require DB)
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'zero-login-accreditation-agent',
    dbReadyState: mongoose.connection.readyState,
    timestamp: new Date().toISOString(),
  });
});

// Temporary Cloudinary diagnostic endpoint (logs exact raw error in Vercel Logs & returns JSON)
app.get('/debug/cloudinary-test', async (_req, res) => {
  try {
    const report = await runCloudinaryDiagnostics();
    const ok = Boolean(report.sdkAuthenticated?.ok || report.sdkUpload?.ok);
    res.status(ok ? 200 : 500).json(report);
  } catch (err) {
    console.error('[CloudinaryTest] Fatal error:', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Ensure MongoDB is connected before handling webhook or API requests (critical for Vercel serverless)
app.use(['/webhook', '/api'], async (_req, res, next) => {
  try {
    await ensureDbConnected();
    next();
  } catch (err) {
    console.error('[DB] Serverless connection error:', err.message);
    res.status(503).json({ error: 'Database connection unavailable.' });
  }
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
    await ensureDbConnected();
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

// Only bind a TCP port when running locally/dedicated server (not on Vercel serverless)
if (require.main === module && !process.env.VERCEL) {
  bootstrap();
}

module.exports = app;
