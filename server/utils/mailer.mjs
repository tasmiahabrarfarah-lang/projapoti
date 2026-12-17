import net from 'node:net';
import tls from 'node:tls';
import { SERVER_CONFIG } from '../config.mjs';

export function isSmtpConfigured() {
  return Boolean(SERVER_CONFIG.smtp.host && SERVER_CONFIG.smtp.user && SERVER_CONFIG.smtp.pass);
}

function connectSmtpSocket({ host, port, secure }) {
  return new Promise((resolve, reject) => {
    const socket = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });

    socket.setTimeout(10000);
    socket.once('error', reject);
    socket.once('timeout', () => reject(new Error('SMTP connection timed out')));
    socket.once('connect', () => resolve(socket));
    if (secure) socket.once('secureConnect', () => resolve(socket));
  });
}

function readSmtpReply(socket) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/).filter(Boolean);
      const last = lines[lines.length - 1];
      if (last && /^\d{3} /.test(last)) {
        cleanup();
        resolve({ code: Number(last.slice(0, 3)), message: buffer.trim() });
      }
    };
    const onError = (err) => {
      cleanup();
      reject(err);
    };
    const cleanup = () => {
      socket.off('data', onData);
      socket.off('error', onError);
    };
    socket.on('data', onData);
    socket.on('error', onError);
  });
}

async function sendCommand(socket, cmd, expectedCodes) {
  if (cmd) socket.write(`${cmd}\r\n`);
  const reply = await readSmtpReply(socket);
  if (!expectedCodes.includes(reply.code)) {
    throw new Error(`SMTP error (${reply.code}): ${reply.message}`);
  }
  return reply;
}

/**
 * Dispatches password reset email via configured SMTP server.
 * When SMTP env vars are absent, returns { delivered: false, reason: 'SMTP_NOT_CONFIGURED' }
 * rather than pretending an external email was sent.
 */
export async function sendPasswordResetEmail({ toEmail, fullName, resetUrl }) {
  if (!isSmtpConfigured()) {
    return {
      delivered: false,
      reason: 'SMTP_NOT_CONFIGURED',
    };
  }

  const { host, port, secure, user, pass, from } = SERVER_CONFIG.smtp;
  const socket = await connectSmtpSocket({ host, port, secure });

  try {
    await sendCommand(socket, null, [220]);
    await sendCommand(socket, `EHLO ${SERVER_CONFIG.appOrigin.replace(/^https?:\/\//, '')}`, [250]);
    await sendCommand(socket, 'AUTH LOGIN', [334]);
    await sendCommand(socket, Buffer.from(user).toString('base64'), [334]);
    await sendCommand(socket, Buffer.from(pass).toString('base64'), [235]);
    await sendCommand(socket, `MAIL FROM:<${user}>`, [250]);
    await sendCommand(socket, `RCPT TO:<${toEmail}>`, [250, 251]);
    await sendCommand(socket, 'DATA', [354]);

    const body = [
      `From: ${from}`,
      `To: ${toEmail}`,
      'Subject: Reset Your Projapoti Account Password',
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=utf-8',
      '',
      `Hello ${fullName || 'there'},`,
      '',
      'We received a request to reset the password for your Projapoti account.',
      `Open the link below within 30 minutes to choose a new password:`,
      '',
      resetUrl,
      '',
      'If you did not request this, you can safely ignore this email.',
      '',
      'Warmly,',
      'Projapoti Boutique (Dhaka)',
      '.',
    ].join('\r\n');

    await sendCommand(socket, body, [250]);
    await sendCommand(socket, 'QUIT', [221]);
    return { delivered: true };
  } finally {
    socket.destroy();
  }
}
