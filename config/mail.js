const nodemailer = require("nodemailer");

// Use port 587 with STARTTLS + family: 4 (forces IPv4 to fix ENETUNREACH on Render/cloud hosts lacking IPv6)
const transporter = nodemailer.createTransport({
    // service:"gmail",
    host: "smtp.gmail.com",
    port: 587,
    secure: false, // false for port 587 (STARTTLS)
    family: 4,     // Force IPv4 DNS resolution (Render containers do NOT route IPv6 addresses like 2607:f8b0:...)
    requireTLS:true,
    logger:true,
    debug:true,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
    // tls: {
    //     rejectUnauthorized: false
    // }
});

const sendEmail = async (email, otp) => {
    await transporter.sendMail({
        from: `"Chaduvuko App" <${process.env.EMAIL_USER}>`,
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
};

module.exports = sendEmail;