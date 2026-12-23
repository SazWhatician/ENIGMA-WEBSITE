const { getDb } = require('./_firebase');
const nodemailer = require('nodemailer');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

module.exports = async (req, res) => {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed. Use POST.' });
    }

    try {
        const body = req.body || {};
        const user_name = typeof body.user_name === 'string' ? body.user_name.trim() : '';
        const user_email = typeof body.user_email === 'string' ? body.user_email.trim() : '';
        const message = typeof body.message === 'string' ? body.message.trim() : '';

        if (!user_name || !user_email || !message) {
            return res.status(400).json({ error: 'Please fill in your name, email, and message.' });
        }

        if (!EMAIL_REGEX.test(user_email)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }

        if (user_name.length > 120) {
            return res.status(400).json({ error: 'Name must be 120 characters or fewer.' });
        }

        if (user_email.length > 254) {
            return res.status(400).json({ error: 'Email address is too long.' });
        }

        if (message.length > 5000) {
            return res.status(400).json({ error: 'Message must be 5000 characters or fewer.' });
        }

        let savedToDb = false;
        let emailSent = false;

        // 1. Save to Firebase Firestore (if configured)
        try {
            const db = getDb();
            if (db) {
                await db.collection('contacts').add({
                    name: user_name,
                    email: user_email,
                    message: message,
                    timestamp: new Date().toISOString(),
                    status: 'unread'
                });
                savedToDb = true;
                console.log(`✅ Contact from ${user_email} saved to Firebase.`);
            }
        } catch (dbErr) {
            console.error('⚠️ Firebase save failed (continuing to email):', dbErr.message);
        }

        // 2. Send Email via Nodemailer (Gmail SMTP)
        const gmailUser = (process.env.GMAIL_USER || 'enigma.vssut@gmail.com').trim();
        const emailPass = (process.env.GMAIL_APP_PASSWORD || process.env.GMAIL_PASS || '').trim();
        const toEmail = (process.env.CONTACT_TO_EMAIL || gmailUser).trim();

        if (emailPass) {
            try {
                const transporter = nodemailer.createTransport({
                    service: 'gmail',
                    auth: {
                        user: gmailUser,
                        pass: emailPass
                    }
                });

                const safeName = escapeHtml(user_name);
                const safeEmail = escapeHtml(user_email);
                const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');

                const mailOptions = {
                    from: `"ENIGMA Website" <${gmailUser}>`,
                    to: toEmail,
                    replyTo: user_email,
                    subject: `New Contact Message from ${user_name}`,
                    text: `New contact form submission:\n\nName: ${user_name}\nEmail: ${user_email}\n\nMessage:\n${message}`,
                    html: `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0a0a0a; color: #f5f5f5; border: 1px solid #2BA648; border-radius: 8px; overflow: hidden;">
                            <div style="background: #2BA648; color: #000; padding: 16px 24px; font-weight: bold; letter-spacing: 2px;">
                                ENIGMA // NEW TRANSMISSION
                            </div>
                            <div style="padding: 24px;">
                                <p style="margin: 0 0 12px;"><strong>Name:</strong> ${safeName}</p>
                                <p style="margin: 0 0 12px;"><strong>Email:</strong> <a href="mailto:${safeEmail}" style="color: #2BA648;">${safeEmail}</a></p>
                                <p style="margin: 16px 0 8px;"><strong>Message:</strong></p>
                                <div style="background: #141414; border-left: 3px solid #2BA648; padding: 14px 16px; line-height: 1.6; color: #e5e5e5;">
                                    ${safeMessage}
                                </div>
                            </div>
                            <div style="padding: 12px 24px; font-size: 12px; color: #888; border-top: 1px solid #222;">
                                Sent via the ENIGMA website contact form. Hit reply to respond directly to ${safeName}.
                            </div>
                        </div>
                    `
                };

                await transporter.sendMail(mailOptions);
                emailSent = true;
                console.log(`✉️ Email successfully sent to ${toEmail}`);
            } catch (mailErr) {
                console.error('❌ Nodemailer Error:', mailErr.message);
            }
        } else {
            console.warn('⚠️ Email sending skipped (No GMAIL_APP_PASSWORD found in environment variables).');
        }

        if (!emailSent && !savedToDb) {
            if (!emailPass) {
                return res.status(503).json({
                    error: 'Email service is not configured yet. Please set GMAIL_APP_PASSWORD.'
                });
            }
            return res.status(500).json({
                error: 'Failed to send email. Please verify email credentials and try again.'
            });
        }

        return res.status(200).json({
            success: true,
            emailSent,
            savedToDb,
            message: emailSent
                ? 'Transmission received and email sent.'
                : 'Transmission saved, but email notification could not be sent.'
        });

    } catch (err) {
        console.error('❌ Contact API Error:', err);
        return res.status(500).json({ error: 'Failed to process transmission.' });
    }
};
