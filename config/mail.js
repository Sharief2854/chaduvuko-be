const nodemailer = require("nodemailer");

// Create Nodemailer Transporter (Flexible for Gmail, Brevo, Resend, or Custom SMTP)
const createMailTransporter = () => {
    const host = process.env.SMTP_HOST || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASS;

    return nodemailer.createTransport({
        host,
        port,
        secure: port === 465, // true for 465, false for 587
        family: 4,            // Force IPv4 to prevent IPv6 ENETUNREACH on Render/AWS
        auth: {
            user,
            pass,
        },
        tls: {
            rejectUnauthorized: false
        },
        connectionTimeout: 10000, // 10 seconds connection timeout
        greetingTimeout: 10000,
        socketTimeout: 15000,
    });
};

const sendEmail = async (email, otp) => {
    // Log OTP to server logs so registration can always be tested in Render logs even if cloud provider blocks SMTP
    console.log(`🔑 [OTP LOG] Generated OTP for ${email}: ${otp}`);

    const transporter = createMailTransporter();

    try {
        await transporter.sendMail({
            from: `"Chaduvuko App" <${process.env.EMAIL_USER || "no-reply@chaduvuko.app"}>`,
            to: email,
            subject: "Email Verification OTP - Chaduvuko",
            html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; max-width: 500px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 10px;">
            <h2 style="color: #0056D2; margin-top: 0;">Email Verification OTP</h2>
            <p style="font-size: 16px; color: #334155;">Your verification code for Chaduvuko App registration is:</p>
            <div style="background-color: #F1F5F9; padding: 15px; text-align: center; border-radius: 8px; font-size: 32px; font-weight: bold; letter-spacing: 5px; color: #0056D2; margin: 20px 0;">
              ${otp}
            </div>
            <p style="font-size: 14px; color: #64748B;">This OTP is valid for <strong>5 minutes</strong>. Do not share this code with anyone.</p>
          </div>
        `,
        });
        console.log(`✉️ [MAIL SUCCESS] OTP email successfully sent to ${email}`);
    } catch (error) {
        console.error(`⚠️ [MAIL WARNING] Could not send SMTP email on cloud host (${error.code || error.message}).`);
        console.log(`🔑 [FALLBACK OTP] Use ${otp} from Render logs to complete verification for ${email}.`);
        // Gracefully catch error so registration flow never crashes with a 500 error on Render!
    }
};

module.exports = sendEmail;