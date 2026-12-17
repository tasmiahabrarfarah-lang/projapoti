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

async function sendPlainOrHtmlEmail({ toEmail, subject, textBody, htmlBody }) {
  if (!isSmtpConfigured()) {
    return {
      delivered: false,
      reason: 'SMTP_NOT_CONFIGURED',
    };
  }

  const { host, port, secure, user, pass, from } = SERVER_CONFIG.smtp;
  const socket = await connectSmtpSocket({ host, port, secure });
  const boundary = `projapoti_${Date.now().toString(16)}`;

  try {
    await sendCommand(socket, null, [220]);
    await sendCommand(socket, `EHLO ${SERVER_CONFIG.appOrigin.replace(/^https?:\/\//, '')}`, [250]);
    await sendCommand(socket, 'AUTH LOGIN', [334]);
    await sendCommand(socket, Buffer.from(user).toString('base64'), [334]);
    await sendCommand(socket, Buffer.from(pass).toString('base64'), [235]);
    await sendCommand(socket, `MAIL FROM:<${user}>`, [250]);
    await sendCommand(socket, `RCPT TO:<${toEmail}>`, [250, 251]);
    await sendCommand(socket, 'DATA', [354]);

    const lines = [
      `From: ${from}`,
      `To: ${toEmail}`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      htmlBody
        ? `Content-Type: multipart/alternative; boundary="${boundary}"`
        : 'Content-Type: text/plain; charset=utf-8',
      '',
    ];

    if (htmlBody) {
      lines.push(
        `--${boundary}`,
        'Content-Type: text/plain; charset=utf-8',
        '',
        textBody,
        `--${boundary}`,
        'Content-Type: text/html; charset=utf-8',
        '',
        htmlBody,
        `--${boundary}--`
      );
    } else {
      lines.push(textBody);
    }

    lines.push('.');
    await sendCommand(socket, lines.join('\r\n'), [250]);
    await sendCommand(socket, 'QUIT', [221]);
    return { delivered: true };
  } finally {
    socket.destroy();
  }
}

export async function sendPasswordResetEmail({ toEmail, fullName, resetUrl }) {
  const textBody = [
    `Hello ${fullName || 'there'},`,
    '',
    'We received a request to reset the password for your Projapoti account.',
    'Open the link below within 30 minutes to choose a new password:',
    '',
    resetUrl,
    '',
    'If you did not request this, you can safely ignore this email.',
    '',
    'Warmly,',
    'Projapoti Boutique (Dhaka)',
  ].join('\r\n');

  return sendPlainOrHtmlEmail({
    toEmail,
    subject: 'Reset Your Projapoti Account Password',
    textBody,
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildOrderEmailContent({ event, order }) {
  const eventLabels = {
    order_placed: {
      subject: `Order Received: ${order.orderNumber} — Projapoti`,
      headline: 'Thank you for your order!',
      intro:
        order.paymentMethod === 'cod'
          ? 'Your Cash on Delivery order has been received and is awaiting confirmation. Payment will be collected upon delivery.'
          : 'Your order has been created and is awaiting payment verification.',
    },
    payment_success: {
      subject: `Payment Confirmed: ${order.orderNumber} — Projapoti`,
      headline: 'Payment Received',
      intro: `We have verified your payment for order ${order.orderNumber}.`,
    },
    payment_failed: {
      subject: `Payment Unsuccessful: ${order.orderNumber} — Projapoti`,
      headline: 'Payment Could Not Be Completed',
      intro: `Your payment attempt for order ${order.orderNumber} was not completed.`,
    },
    order_confirmed: {
      subject: `Order Confirmed: ${order.orderNumber} — Projapoti`,
      headline: 'Your Projapoti order is confirmed',
      intro: `Our Dhaka atelier has confirmed your order ${order.orderNumber}.`,
    },
    order_shipped: {
      subject: `Order Shipped: ${order.orderNumber} — Projapoti`,
      headline: 'Your little treasures are on the way!',
      intro: `Order ${order.orderNumber} has been handed over for delivery.`,
    },
    order_delivered: {
      subject: `Order Delivered: ${order.orderNumber} — Projapoti`,
      headline: 'Your order has been delivered',
      intro: `Thank you for shopping with Projapoti. Order ${order.orderNumber} is marked delivered.`,
    },
    order_cancelled: {
      subject: `Order Cancelled: ${order.orderNumber} — Projapoti`,
      headline: 'Order Cancellation Recorded',
      intro: `Order ${order.orderNumber} has been cancelled as requested.`,
    },
  };

  const meta = eventLabels[event] || eventLabels.order_placed;
  const itemLines = (order.items || [])
    .map(
      (it) =>
        `- ${it.productName} × ${it.quantity} — ৳${it.itemSubtotal}`
    )
    .join('\r\n');

  const textBody = [
    `Hello ${order.customerName},`,
    '',
    meta.headline,
    meta.intro,
    '',
    `Order Number: ${order.orderNumber}`,
    `Order Status: ${order.orderStatus}`,
    `Payment Method: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus})`,
    `Delivery Zone: ${order.deliveryZoneName}`,
    `Total Payable: ৳${order.finalTotal}`,
    '',
    'Items:',
    itemLines,
    '',
    'Projapoti (প্রজাপতি) · Dhaka, Bangladesh',
  ].join('\r\n');

  const htmlRows = (order.items || [])
    .map(
      (it) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #e7f4fc;">${escapeHtml(
          it.productName
        )} × ${it.quantity}</td><td style="padding:8px 0;text-align:right;border-bottom:1px solid #e7f4fc;">৳${it.itemSubtotal}</td></tr>`
    )
    .join('');

  const htmlBody = `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#FFFCF7;font-family:Arial,sans-serif;color:#344454;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #D8BC7C;border-radius:16px;overflow:hidden;">
      <div style="padding:20px 24px;background:linear-gradient(135deg,#E7F4FC,#FAF3E0);border-bottom:1px solid #D8BC7C;">
        <h1 style="margin:0;font-size:22px;color:#243240;">Projapoti (প্রজাপতি)</h1>
        <p style="margin:4px 0 0;font-size:13px;color:#4F92BA;">${escapeHtml(meta.headline)}</p>
      </div>
      <div style="padding:24px;">
        <p style="margin-top:0;">Hello ${escapeHtml(order.customerName)},</p>
        <p style="line-height:1.55;">${escapeHtml(meta.intro)}</p>
        <div style="padding:14px;border-radius:12px;background:#F4FAFE;border:1px solid #CFE8F8;margin:16px 0;font-size:13px;">
          <div><strong>Order Number:</strong> ${escapeHtml(order.orderNumber)}</div>
          <div><strong>Order Status:</strong> ${escapeHtml(order.orderStatus)}</div>
          <div><strong>Payment:</strong> ${escapeHtml(order.paymentMethod.toUpperCase())} · ${escapeHtml(order.paymentStatus)}</div>
          <div><strong>Delivery Zone:</strong> ${escapeHtml(order.deliveryZoneName)}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:14px;">
          ${htmlRows}
          <tr>
            <td style="padding:10px 0 4px;">Delivery Charge</td>
            <td style="padding:10px 0 4px;text-align:right;">৳${order.deliveryCharge}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;font-weight:bold;font-size:16px;">Total</td>
            <td style="padding:6px 0;text-align:right;font-weight:bold;font-size:16px;">৳${order.finalTotal}</td>
          </tr>
        </table>
      </div>
      <div style="padding:14px 24px;background:#192836;color:#DBE8F3;font-size:12px;text-align:center;">
        Projapoti · Dhaka, Bangladesh
      </div>
    </div>
  </body>
</html>`;

  return { subject: meta.subject, textBody, htmlBody };
}

export async function sendOrderNotificationEmail({ event, order }) {
  if (!order?.customerEmail) {
    return { delivered: false, reason: 'NO_RECIPIENT' };
  }
  const { subject, textBody, htmlBody } = buildOrderEmailContent({ event, order });
  return sendPlainOrHtmlEmail({
    toEmail: order.customerEmail,
    subject,
    textBody,
    htmlBody,
  });
}

export async function sendRegistrationConfirmationEmail({ toEmail, fullName }) {
  const textBody = [
    `Hello ${fullName},`,
    '',
    'Welcome to Projapoti (প্রজাপতি)! Your customer account has been created.',
    'You can now save favourites to your wishlist, keep your bag synced, and manage delivery addresses.',
    '',
    'Warmly,',
    'Projapoti Boutique (Dhaka)',
  ].join('\r\n');

  return sendPlainOrHtmlEmail({
    toEmail,
    subject: 'Welcome to Projapoti (প্রজাপতি)!',
    textBody,
  });
}
