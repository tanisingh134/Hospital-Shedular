u/**
 * Import function triggers from their respective submodules:
 *
 * const {onCall} = require("firebase-functions/v2/https");
 * const {onDocumentWritten} = require("firebase-functions/v2/firestore");
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

const {setGlobalOptions} = require("firebase-functions");
const {onRequest, onCall} = require("firebase-functions/https");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");

// Initialize Firebase Admin
admin.initializeApp();

// For cost control, you can set the maximum number of containers that can be
// running at the same time. This helps mitigate the impact of unexpected
// traffic spikes by instead downgrading performance. This limit is a
// per-function limit. You can override the limit for each function using the
// `maxInstances` option in the function's options, e.g.
// `onRequest({ maxInstances: 5 }, (req, res) => { ... })`.
// NOTE: setGlobalOptions does not apply to functions using the v1 API. V1
// functions should each use functions.runWith({ maxInstances: 10 }) instead.
// In the v1 API, each function can only serve one request per container, so
// this will be the maximum concurrent request count.
setGlobalOptions({ maxInstances: 10 });

// Email configuration - Gmail with app password
const emailConfig = {
  service: 'gmail',
  auth: {
    user: 'tanisingh6392@gmail.com',
    pass: 'dmhgjfejnlrcmcau'
  }
};

// Create nodemailer transporter
const transporter = nodemailer.createTransporter(emailConfig);

// Generate 6-digit OTP
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Send OTP email
exports.sendPasswordResetOTP = onCall(async (request) => {
  try {
    const { email } = request.data;
    
    if (!email) {
      throw new Error('Email is required');
    }

    // Check if user exists in Firebase Auth
    try {
      await admin.auth().getUserByEmail(email);
    } catch (error) {
      // Don't reveal if user exists or not for security
      logger.info('Password reset requested for non-existent email', { email });
      return { success: true, message: 'If the email exists, an OTP has been sent.' };
    }

    // Generate OTP
    const otp = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

    // Store OTP in Firestore
    await admin.firestore().collection('password_resets').doc(email).set({
      otp,
      expiresAt,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      attempts: 0
    });

    // Send email
    const mailOptions = {
      from: emailConfig.auth.user,
      to: email,
      subject: 'Password Reset OTP - Operation Scheduler',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #22c55e;">Password Reset Request</h2>
          <p>You have requested to reset your password for Operation Scheduler.</p>
          <p>Your OTP code is: <strong style="font-size: 24px; color: #22c55e; letter-spacing: 2px;">${otp}</strong></p>
          <p>This code will expire in 10 minutes.</p>
          <p>If you did not request this password reset, please ignore this email.</p>
          <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 12px;">Operation Scheduler - Hospital Management System</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    
    logger.info('Password reset OTP sent', { email });
    return { success: true, message: 'If the email exists, an OTP has been sent.' };
    
  } catch (error) {
    logger.error('Error sending password reset OTP', { error: error.message });
    throw new Error('Failed to send OTP. Please try again.');
  }
});

// Verify OTP and reset password
exports.verifyOTPAndResetPassword = onCall(async (request) => {
  try {
    const { email, otp, newPassword } = request.data;
    
    if (!email || !otp || !newPassword) {
      throw new Error('Email, OTP, and new password are required');
    }

    // Get OTP record from Firestore
    const otpDoc = await admin.firestore().collection('password_resets').doc(email).get();
    
    if (!otpDoc.exists) {
      throw new Error('Invalid or expired OTP');
    }

    const otpData = otpDoc.data();
    
    // Check if OTP has expired
    if (new Date() > otpData.expiresAt.toDate()) {
      await admin.firestore().collection('password_resets').doc(email).delete();
      throw new Error('OTP has expired. Please request a new one.');
    }

    // Check if too many attempts
    if (otpData.attempts >= 3) {
      await admin.firestore().collection('password_resets').doc(email).delete();
      throw new Error('Too many failed attempts. Please request a new OTP.');
    }

    // Verify OTP
    if (otpData.otp !== otp) {
      // Increment attempts
      await admin.firestore().collection('password_resets').doc(email).update({
        attempts: admin.firestore.FieldValue.increment(1)
      });
      throw new Error('Invalid OTP');
    }

    // Get user by email and update password
    const userRecord = await admin.auth().getUserByEmail(email);
    await admin.auth().updateUser(userRecord.uid, {
      password: newPassword
    });

    // Delete OTP record
    await admin.firestore().collection('password_resets').doc(email).delete();
    
    logger.info('Password reset successful', { email, uid: userRecord.uid });
    return { success: true, message: 'Password has been reset successfully.' };
    
  } catch (error) {
    logger.error('Error verifying OTP and resetting password', { error: error.message });
    throw new Error(error.message || 'Failed to reset password. Please try again.');
  }
});
