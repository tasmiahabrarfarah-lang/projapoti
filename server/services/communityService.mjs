import crypto from 'node:crypto';
import { HttpError } from '../utils/http.mjs';
import { isValidEmail } from '../utils/crypto.mjs';

export async function subscribeNewsletter(db, payload) {
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!isValidEmail(email) || email.length > 180) {
    throw new HttpError(400, 'Please enter a valid email address (e.g., name@example.com).');
  }

  const now = new Date().toISOString();
  const existing = await db.get(
    'SELECT id, email, status FROM newsletter_subscribers WHERE email = ?',
    email
  );

  if (existing) {
    if (existing.status === 'subscribed') {
      return {
        email,
        alreadySubscribed: true,
        message: 'You are already subscribed to our Projapoti updates list.',
      };
    }
    await db.run(
      "UPDATE newsletter_subscribers SET status = 'subscribed', updated_at = ? WHERE id = ?",
      now,
      existing.id
    );
    return {
      email,
      alreadySubscribed: false,
      message: 'Welcome back! Your newsletter subscription is active.',
    };
  }

  await db.run(
    `INSERT INTO newsletter_subscribers (id, email, status, source, created_at, updated_at)
     VALUES (?, ?, 'subscribed', 'storefront', ?, ?)`,
    `sub_${crypto.randomUUID()}`,
    email,
    now,
    now
  );

  return {
    email,
    alreadySubscribed: false,
    message: 'Welcome to Projapoti! Your email has been saved for new arrivals and collections.',
  };
}

export async function submitContactMessage(db, payload) {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const subject = typeof payload.subject === 'string' ? payload.subject.trim() : '';
  const message = typeof payload.message === 'string' ? payload.message.trim() : '';

  if (name.length < 2 || name.length > 120) {
    throw new HttpError(400, 'Please enter your name (2–120 characters).');
  }
  if (!isValidEmail(email) || email.length > 180) {
    throw new HttpError(400, 'Please provide a valid email address.');
  }
  if (subject.length < 2 || subject.length > 160) {
    throw new HttpError(400, 'Please enter a short subject (2–160 characters).');
  }
  if (message.length < 10 || message.length > 3000) {
    throw new HttpError(400, 'Please write a message between 10 and 3000 characters.');
  }

  const id = `msg_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO contact_messages (id, name, email, subject, message, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'new', ?)`,
    id,
    name,
    email,
    subject,
    message,
    now
  );

  return {
    id,
    name,
    email,
    subject,
    createdAt: now,
    message:
      'Your inquiry has been received and saved by our Cambridge, Massachusetts boutique team. We will reply to your email address shortly.',
  };
}
