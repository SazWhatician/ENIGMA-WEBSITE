const nodemailer = require('nodemailer');
require('dotenv').config();

const testEmail = async () => {
    const gmailUser = (process.env.GMAIL_USER || 'enigma.vssut@gmail.com').trim();
    const emailPass = (process.env.GMAIL_APP_PASSWORD || process.env.GMAIL_PASS || '').trim();
    const toEmail = (process.env.CONTACT_TO_EMAIL || gmailUser).trim();

    if (!emailPass || emailPass === 'YOUR_APP_PASSWORD_HERE') {
        console.error('❌ Error: Set GMAIL_APP_PASSWORD in your .env file before running this test.');
        process.exitCode = 1;
        return;
    }

    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: gmailUser,
            pass: emailPass
        }
    });

    const mailOptions = {
        from: `"ENIGMA Website" <${gmailUser}>`,
        to: toEmail,
        subject: 'Test Email from Enigma Website',
        text: 'This is a test email to verify that Nodemailer SMTP is configured correctly.'
    };

    try {
        console.log(`Verifying SMTP connection for ${gmailUser}...`);
        await transporter.verify();
        console.log('✅ SMTP connection verified. Sending test email...');
        const info = await transporter.sendMail(mailOptions);
        console.log(`✅ Email successfully sent to ${toEmail}! Message ID: ${info.messageId}`);
    } catch (error) {
        console.error('❌ Failed to send email:', error.message);
        process.exitCode = 1;
    }
};

testEmail();
