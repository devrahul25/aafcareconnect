import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables from .env file if present
dotenv.config();

// Sample values that have appeared in the code or .env.example, so they are not secret
const SAMPLE_JWT_SECRETS = [
  'your-super-secret-jwt-key-for-dev-only-min-32-chars',
  'super_secret_jwt_key_that_is_at_least_32_chars',
];

const envSchema = z.object({
  // Application
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3001),
  // Enables the built-in test logins. Only honoured when NODE_ENV is development.
  ALLOW_TEST_LOGINS: z.enum(['true', 'false']).default('false'),
  FRONTEND_URL: z.string().url(),
  API_URL: z.string().url().optional(),

  // Database
  DATABASE_URL: z.string().url(),

  // Firebase Authentication
  FIREBASE_API_KEY: z.string().min(1).optional(),
  FIREBASE_AUTH_DOMAIN: z.string().min(1).optional(),

  // Firebase Admin SDK
  FIREBASE_PROJECT_ID: z.string().min(1),
  FIREBASE_CLIENT_EMAIL: z.string().email().optional(),
  FIREBASE_PRIVATE_KEY: z.string().min(1).optional(),
  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(), // Fallback if using file

  // AWS S3
  AWS_REGION: z.string().default('eu-west-2'),
  AWS_ACCESS_KEY_ID: z.string().min(1),
  AWS_SECRET_ACCESS_KEY: z.string().min(1),
  AWS_S3_BUCKET: z.string().min(1),

  // CloudFront
  AWS_CLOUDFRONT_DOMAIN: z.string().min(1),
  AWS_CLOUDFRONT_KEY_PAIR_ID: z.string().min(1).optional(),
  AWS_CLOUDFRONT_PRIVATE_KEY: z.string().min(1).optional(),

  // JWT & Authentication
  // No default: anyone who knows this value can forge a login for any user
  JWT_SECRET: z
    .string({ required_error: 'Required. Set a private random value of at least 32 characters' })
    .min(32, 'Must be at least 32 characters')
    .refine((value) => !SAMPLE_JWT_SECRETS.includes(value), 'This is a sample value. Set a private random one'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  OTP_SECRET: z.string().min(32),

  // Stripe
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),

  // Email Providers
  RESEND_API_KEY: z.string().optional(),
  BREVO_API_KEY: z.string().optional(),
  SENDGRID_API_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: z.preprocess((val) => val === true || val === 'true' || val === '1', z.boolean()).default(false),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM_EMAIL: z.string().email().default('no-reply@aafcareconnect.com'),
  SMTP_FROM_NAME: z.string().default('AAF CareConnect'),

  // Logging
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly']).default('info'),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('\n======================================');
  console.error('❌ Environment Validation Failed');
  console.error('======================================\n');
  _env.error.issues.forEach(issue => {
    console.error(`❌ ${issue.path.join('.')}: ${issue.message}`);
  });
  console.error('\nPlease check your .env file or environment variables.\n');
  process.exit(1);
}

export const env = _env.data;

// Needs an explicit opt-in as well as development mode, because NODE_ENV falls back
// to development when a server is deployed without it.
export const testLoginsEnabled = env.NODE_ENV === 'development' && env.ALLOW_TEST_LOGINS === 'true';
