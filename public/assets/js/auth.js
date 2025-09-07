import { auth, db } from './firebase.js';
import { logger } from './logger.js';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut, updateProfile, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');

async function ensureRoleClaim(uid, role) {
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, { role, createdAt: new Date().toISOString() });
  }
}

loginForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  try {
    const res = await signInWithEmailAndPassword(auth, email, password);
    await logger.info('auth_login_success', { uid: res.user.uid, email });
    const userDoc = await getDoc(doc(db, 'users', res.user.uid));
    const role = userDoc.exists() ? (userDoc.data().role || 'user') : 'user';
    if (role === 'admin') window.location.href = 'admin.html';
    else window.location.href = 'user.html';
  } catch (err) {
    logger.error('auth_login_failed', { email, message: err?.message });
    alert('Login failed: ' + (err?.message || 'Unknown error'));
  }
});

registerForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const role = document.getElementById('regRole').value;
  try {
    const res = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(res.user, { displayName: name });
    await ensureRoleClaim(res.user.uid, role);
    await logger.info('auth_register_success', { uid: res.user.uid, role });
    if (role === 'admin') window.location.href = 'admin.html';
    else window.location.href = 'user.html';
  } catch (err) {
    logger.error('auth_register_failed', { email, message: err?.message });
    alert('Registration failed: ' + (err?.message || 'Unknown error'));
  }
});

onAuthStateChanged(auth, async (user) => {
  if (user) {
    await logger.info('auth_state_signed_in', { uid: user.uid });
  }
});

window.logout = async () => {
  try { await signOut(auth); logger.info('auth_logout', {}); } catch (e) {}
};

// Forgot Password functionality using Firebase Auth
const forgotPasswordLink = document.getElementById('forgotPasswordLink');
const forgotPasswordModal = document.getElementById('forgotPasswordModal');
const modalOverlay = document.getElementById('modalOverlay');
const cancelForgotPassword = document.getElementById('cancelForgotPassword');
const forgotPasswordForm = document.getElementById('forgotPasswordForm');

// Show forgot password modal
function showForgotPasswordModal() {
  forgotPasswordModal.style.display = 'block';
  modalOverlay.style.display = 'block';
  document.getElementById('forgotEmail').value = '';
}

// Hide forgot password modal
function hideForgotPasswordModal() {
  forgotPasswordModal.style.display = 'none';
  modalOverlay.style.display = 'none';
}

// Event listeners
forgotPasswordLink?.addEventListener('click', (e) => {
  e.preventDefault();
  showForgotPasswordModal();
});

cancelForgotPassword?.addEventListener('click', hideForgotPasswordModal);

// Close modal when clicking overlay
modalOverlay?.addEventListener('click', hideForgotPasswordModal);

// Send password reset email
forgotPasswordForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('forgotEmail').value.trim();
  
  if (!email) {
    alert('Please enter your email address');
    return;
  }

  try {
    const button = e.target.querySelector('button[type="submit"]');
    const originalText = button.textContent;
    button.textContent = 'Sending...';
    button.disabled = true;

    console.log('Sending password reset email to:', email);
    await sendPasswordResetEmail(auth, email);
    
    console.log('Password reset email sent successfully');
    alert('Password reset email sent! Please check your inbox (and spam folder) and follow the instructions to reset your password.');
    hideForgotPasswordModal();
    
    await logger.info('password_reset_email_sent', { email });
  } catch (error) {
    console.error('Error sending password reset email:', error);
    let errorMessage = 'Failed to send password reset email. ';
    
    switch (error.code) {
      case 'auth/user-not-found':
        errorMessage += 'No account found with this email address.';
        break;
      case 'auth/invalid-email':
        errorMessage += 'Please enter a valid email address.';
        break;
      case 'auth/too-many-requests':
        errorMessage += 'Too many requests. Please try again later.';
        break;
      default:
        errorMessage += error.message || 'Unknown error occurred.';
    }
    
    alert(errorMessage);
    await logger.error('password_reset_failed', { email, error: error.message });
  } finally {
    const button = e.target.querySelector('button[type="submit"]');
    button.textContent = 'Send Reset Email';
    button.disabled = false;
  }
});





