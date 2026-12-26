import net from 'node:net';
import tls from 'node:tls';
import { SERVER_CONFIG } from '../config.mjs';

export function isSmtpConfigured() {
  return Boolean(SERVER_CONFIG.smtp.host && SERVER_CONFIG.smtp.user && SERVER_CONFIG.smtp.pass);
}

function extractEmailAddress(headerValue) {
  if (!headerValue || typeof headerValue !== 'string') return '';
  const match = /<([^>]+)>/.exec(headerValue);
  if (match) return match[1].trim();
  return headerValue.trim();
}

function connectSmtpSocket({ host, port, secure }) {
  return new Promise((resolve, reject) => {
    const socket = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });

    socket.setTimeout(12000);
    socket.once('error', reject);
    socket.once('timeout', () => reject(new Error('SMTP connection timed out')));
    socket.once(secure ? 'secureConnect' : 'connect', () => resolve(socket));
  });
}

function upgradeSocketToTls(plainSocket, host) {
  return new Promise((resolve, reject) => {
    const tlsSocket = tls.connect(
      {
        socket: plainSocket,
        servername: host,
      },
      () => resolve(tlsSocket)
    );
    tlsSocket.setTimeout(12000);
    tlsSocket.once('error', reject);
    tlsSocket.once('timeout', () => reject(new Error('SMTP TLS handshake timed out')));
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

async function sendPlainOrHtmlEmail({ toEmail, subject, textBody, htmlBody }) {
  if (!isSmtpConfigured()) {
    return {
      delivered: false,
      reason: 'SMTP_NOT_CONFIGURED',
    };
  }

  const { host, port, secure, user, pass, from } = SERVER_CONFIG.smtp;
  const envelopeFrom = extractEmailAddress(from) || user;
  const ehloHost = SERVER_CONFIG.appOrigin.replace(/^https?:\/\//, '').split('/')[0] || 'localhost';

  let socket = await connectSmtpSocket({ host, port, secure });
  const boundary = `projapoti_${Date.now().toString(16)}`;

  try {
    await sendCommand(socket, null, [220]);
    const ehloReply = await sendCommand(socket, `EHLO ${ehloHost}`, [250]);

    // Brevo & standard port 587 SMTP servers require STARTTLS upgrade before AUTH LOGIN
    if (!secure && /STARTTLS/i.test(ehloReply.message)) {
      await sendCommand(socket, 'STARTTLS', [220]);
      socket = await upgradeSocketToTls(socket, host);
      await sendCommand(socket, `EHLO ${ehloHost}`, [250]);
    }

    await sendCommand(socket, 'AUTH LOGIN', [334]);
    await sendCommand(socket, Buffer.from(user).toString('base64'), [334]);
    await sendCommand(socket, Buffer.from(pass).toString('base64'), [235]);
    await sendCommand(socket, `MAIL FROM:<${envelopeFrom}>`, [250]);
    await sendCommand(socket, `RCPT TO:<${toEmail}>`, [250, 251]);
    await sendCommand(socket, 'DATA', [354]);

    const lines = [
      `From: ${from}`,
      `To: <${toEmail}>`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      '',
      textBody,
      '',
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      '',
      htmlBody,
      '',
      `--${boundary}--`,
      '.',
    ];

    await sendCommand(socket, lines.join('\r\n'), [250]);
    await sendCommand(socket, 'QUIT', [221, 250]).catch(() => null);
    return { delivered: true };
  } finally {
    socket.destroy();
  }
}

export async function sendPasswordResetEmail({ toEmail, fullName, resetUrl }) {
  const subject = 'Reset your Projapoti account password';
  const textBody = [
    `Hello ${fullName || 'Friend'},`,
    '',
    'We received a request to reset your Projapoti password.',
    `Open this link within 30 minutes to choose a new password: ${resetUrl}`,
    '',
    'If you did not request this, you can safely ignore this email.',
    '— Projapoti Boutique, Cambridge, Massachusetts',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #344454; max-width: 560px; margin: 0 auto; padding: 24px; background: #FFFCF7; border: 1px solid #D8BC7C; border-radius: 14px;">
      <h2 style="color: #243445; margin-top: 0;">Projapoti Password Reset</h2>
      <p>Hello ${fullName || 'Friend'},</p>
      <p>We received a request to reset your password for your Projapoti account. Click the button below within 30 minutes:</p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="background: #78B5D8; color: #FFFFFF; padding: 12px 22px; text-decoration: none; border-radius: 999px; font-weight: bold;">Reset Password</a>
      </p>
      <p style="font-size: 13px; color: #617386;">Or paste this link into your browser: ${resetUrl}</p>
      <p style="font-size: 12px; color: #8A9BAC;">If you did not request a password reset, no action is needed.</p>
    </div>
  `;

  return sendPlainOrHtmlEmail({ toEmail, subject, textBody, htmlBody });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatMoney(amount) {
  const num = Number(amount || 0);
  const symbol = SERVER_CONFIG.currencySymbol || '$';
  const formatted = num % 1 === 0 ? String(num) : num.toFixed(2);
  return `${symbol}${formatted}`;
}

export async function sendOrderNotificationEmail({ event, order, customMessage = '' }) {
  if (!order?.customerEmail) {
    return { delivered: false, reason: 'NO_CUSTOMER_EMAIL' };
  }

  const eventLabels = {
    order_placed: `Order Confirmation — ${order.orderNumber}`,
    status_updated: `Order Update (${order.orderStatus}) — ${order.orderNumber}`,
    order_cancelled: `Order Cancelled — ${order.orderNumber}`,
  };

  const subject = eventLabels[event] || `Projapoti Order ${order.orderNumber}`;
  const orderLink = `${SERVER_CONFIG.appOrigin}/orders/${encodeURIComponent(order.orderNumber)}`;

  const itemSummaryText = (order.items || [])
    .map(
      (item) =>
        `• ${item.productName} × ${item.quantity} — ${formatMoney(item.itemSubtotal)}`
    )
    .join('\n');

  const textBody = [
    `Hello ${order.customerName},`,
    '',
    customMessage ||
      (event === 'order_placed'
        ? 'Thank you for shopping with Projapoti! We have received your order.'
        : event === 'order_cancelled'
          ? 'Your Projapoti order has been cancelled.'
          : `Your order status is now: ${order.orderStatus}.`),
    '',
    `Order Number: ${order.orderNumber}`,
    `Order Status: ${order.orderStatus}`,
    `Payment Method: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus})`,
    `Delivery Zone: ${order.deliveryZoneName} (${formatMoney(order.deliveryCharge)})`,
    `Total Payable: ${formatMoney(order.finalTotal)}`,
    '',
    'Items:',
    itemSummaryText,
    '',
    `View order details: ${orderLink}`,
    '— Projapoti Boutique, Cambridge, Massachusetts',
  ].join('\n');

  const itemsHtml = (order.items || [])
    .map(
      (item) =>
        `<li><strong>${escapeHtml(item.productName)}</strong> × ${item.quantity} — ${formatMoney(item.itemSubtotal)}</li>`
    )
    .join('');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #344454; max-width: 580px; margin: 0 auto; padding: 24px; background: #FFFCF7; border: 1px solid #D8BC7C; border-radius: 14px;">
      <h2 style="color: #243445; margin-top: 0;">${escapeHtml(subject)}</h2>
      <p>Hello ${escapeHtml(order.customerName)},</p>
      <p>${escapeHtml(
        customMessage ||
          (event === 'order_placed'
            ? 'Thank you for your order with Projapoti! Here is your order summary:'
            : event === 'order_cancelled'
              ? 'Your order has been cancelled as requested.'
              : `Your order status has been updated to "${order.orderStatus}".`)
      )}</p>
      <div style="background: #F4FAFE; border: 1px solid #B9DDF3; border-radius: 10px; padding: 14px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Order Number:</strong> ${escapeHtml(order.orderNumber)}</p>
        <p style="margin: 4px 0;"><strong>Order Status:</strong> ${escapeHtml(order.orderStatus)}</p>
        <p style="margin: 4px 0;"><strong>Payment:</strong> ${escapeHtml(order.paymentMethod.toUpperCase())} (${escapeHtml(order.paymentStatus)})</p>
        <p style="margin: 4px 0;"><strong>Total:</strong> ${formatMoney(order.finalTotal)}</p>
      </div>
      <ul style="padding-left: 18px;">${itemsHtml}</ul>
      <p style="margin-top: 20px;">
        <a href="${orderLink}" style="background: #78B5D8; color: #FFFFFF; padding: 10px 20px; text-decoration: none; border-radius: 999px; font-weight: bold;">View Order Details</a>
      </p>
      <p style="font-size: 12px; color: #617386; margin-top: 20px;">Projapoti Boutique · Cambridge, Massachusetts, USA</p>
    </div>
  `;

  return sendPlainOrHtmlEmail({
    toEmail: order.customerEmail,
    subject,
    textBody,
    htmlBody,
  });
}
