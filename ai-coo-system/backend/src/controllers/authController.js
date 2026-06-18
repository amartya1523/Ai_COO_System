import crypto from 'crypto';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ApiError, sendResponse } from '../utils/apiResponse.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateSecureToken,
  hashToken,
  setAuthCookies,
  clearAuthCookies,
} from '../services/tokenService.js';
import sendEmail from '../utils/email.js';

// @POST /api/auth/register
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, organizationName } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) throw new ApiError(409, 'Email already registered.');

  const verificationToken = generateSecureToken();
  const verificationHash = hashToken(verificationToken);

  // Step 1 — Create user first (needed for org owner reference)
  const user = await User.create({
    name,
    email,
    password,
    role: organizationName ? 'admin' : 'employee',
    emailVerificationToken: verificationHash,
    emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
  });

  // Step 2 — Create organization with valid owner reference
  if (organizationName) {
    const organization = await Organization.create({
      name: organizationName,
      owner: user._id,
      members: [{ user: user._id, role: 'admin' }],
    });

    // Link org back to user
    user.organization = organization._id;
    await user.save({ validateBeforeSave: false });
  }

  // Send verification email
  try {
    await sendEmail({
      to: email,
      type: 'verifyEmail',
      data: { token: verificationToken, name },
    });
  } catch (err) {
    // Don't fail registration if email fails
    console.error('Email send failed:', err.message);
  }

  sendResponse(res, 201, { userId: user._id }, 'Registration successful. Please verify your email.');
});

// @POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password').populate('organization');
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.isActive) throw new ApiError(403, 'Account has been deactivated.');

  const accessToken = generateAccessToken(user._id, user.role, user.organization?._id);
  const refreshToken = generateRefreshToken(user._id);

  // Store refresh token
  const tokenExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  user.refreshTokens.push({
    token: hashToken(refreshToken),
    expiresAt: tokenExpiry,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
  });

  // Keep only last 5 refresh tokens
  if (user.refreshTokens.length > 5) {
    user.refreshTokens = user.refreshTokens.slice(-5);
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  setAuthCookies(res, accessToken, refreshToken);

  sendResponse(
    res,
    200,
    {
      user: user.toSafeObject(),
      accessToken,
      refreshToken,
    },
    'Login successful.'
  );
});

// @POST /api/auth/logout
export const logout = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

  if (refreshToken && req.user) {
    const hashedToken = hashToken(refreshToken);
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { refreshTokens: { token: hashedToken } },
    });
  }

  clearAuthCookies(res);
  sendResponse(res, 200, null, 'Logged out successfully.');
});

// @POST /api/auth/refresh
export const refreshTokens = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!token) throw new ApiError(401, 'Refresh token not provided.');

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token.');
  }

  const hashedToken = hashToken(token);
  const user = await User.findOne({
    _id: decoded.id,
    'refreshTokens.token': hashedToken,
    'refreshTokens.expiresAt': { $gt: new Date() },
  }).populate('organization');

  if (!user || !user.isActive) throw new ApiError(401, 'Session expired. Please log in again.');

  const newAccessToken = generateAccessToken(user._id, user.role, user.organization?._id);
  const newRefreshToken = generateRefreshToken(user._id);

  // Rotate refresh token
  await User.findByIdAndUpdate(user._id, {
    $pull: { refreshTokens: { token: hashedToken } },
    $push: {
      refreshTokens: {
        token: hashToken(newRefreshToken),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        userAgent: req.headers['user-agent'],
        ip: req.ip,
      },
    },
  });

  setAuthCookies(res, newAccessToken, newRefreshToken);

  sendResponse(res, 200, {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  }, 'Tokens refreshed.');
});

// @POST /api/auth/verify-email
export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (!token) throw new ApiError(400, 'Verification token is required.');

  const hashedToken = hashToken(token);
  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: new Date() },
  });

  if (!user) throw new ApiError(400, 'Invalid or expired verification token.');

  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save({ validateBeforeSave: false });

  sendResponse(res, 200, null, 'Email verified successfully.');
});

// @POST /api/auth/forgot-password
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  // Always return success to prevent email enumeration
  if (user) {
    const resetToken = generateSecureToken();
    user.passwordResetToken = hashToken(resetToken);
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save({ validateBeforeSave: false });

    try {
      await sendEmail({
        to: email,
        type: 'resetPassword',
        data: { token: resetToken, name: user.name },
      });
    } catch (err) {
      user.passwordResetToken = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });
      throw new ApiError(500, 'Failed to send password reset email.');
    }
  }

  sendResponse(res, 200, null, 'If an account exists with that email, a reset link has been sent.');
});

// @POST /api/auth/reset-password
export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const hashedToken = hashToken(token);

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: new Date() },
  });

  if (!user) throw new ApiError(400, 'Invalid or expired reset token.');

  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.refreshTokens = []; // invalidate all sessions
  await user.save();

  sendResponse(res, 200, null, 'Password reset successfully. Please log in.');
});

// @GET /api/auth/me
export const getMe = asyncHandler(async (req, res) => {
  sendResponse(res, 200, req.user.toSafeObject());
});
