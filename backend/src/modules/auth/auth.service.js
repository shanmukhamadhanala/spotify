import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { User } from "../../models/User.js";
import { Library } from "../../models/Library.js";
import { AppError } from "../../utils/AppError.js";
import { hashToken, signAccessToken, signRefreshToken } from "./tokens.js";

const safeUser = (user) => {
  const value = user.toObject();
  delete value.password;
  delete value.refreshToken;
  return value;
};

const issueTokens = async (user) => {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshToken = hashToken(refreshToken);
  await user.save();
  return { accessToken, refreshToken };
};

export class AuthService {
  async register({ name, email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      throw new AppError(409, "EMAIL_IN_USE", "Email is already in use");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    let user;
    try {
      user = await User.create({
        name,
        email: normalizedEmail,
        password: passwordHash,
        role: "user",
      });
    } catch (error) {
      if (error?.code === 11000) {
        throw new AppError(409, "EMAIL_IN_USE", "Email is already in use");
      }
      throw error;
    }

    await Library.create({ user: user._id });
    const tokens = await issueTokens(user);

    return { user: safeUser(user), ...tokens };
  }

  async login({ email, password }) {
    const invalidCredentials = () =>
      new AppError(401, "INVALID_CREDENTIALS", "Invalid credentials");

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!user || user.isActive === false) {
      throw invalidCredentials();
    }

    const passwordMatches =
      typeof user.password === "string" &&
      (await bcrypt.compare(password, user.password));

    if (!passwordMatches) {
      throw invalidCredentials();
    }

    const tokens = await issueTokens(user);
    return { user: safeUser(user), ...tokens };
  }

  async refresh({ refreshToken }) {
    let payload;
    try {
      payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET);
    } catch {
      throw new AppError(
        401,
        "REFRESH_TOKEN_INVALID",
        "Refresh token is invalid or expired",
      );
    }

    const user = await User.findById(payload.sub).select("+refreshToken");
    if (!user || user.isActive === false) {
      throw new AppError(
        401,
        "REFRESH_TOKEN_INVALID",
        "Refresh token is invalid or expired",
      );
    }

    if (!user.refreshToken || hashToken(refreshToken) !== user.refreshToken) {
      await User.updateOne({ _id: user._id }, { $unset: { refreshToken: 1 } });
      throw new AppError(
        401,
        "REFRESH_TOKEN_INVALID",
        "Refresh token is invalid or expired",
      );
    }

    const accessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    user.refreshToken = hashToken(newRefreshToken);
    await user.save();

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(userId) {
    await User.updateOne({ _id: userId }, { $unset: { refreshToken: 1 } });
  }

  async getMe(userId) {
    const user = await User.findById(userId);
    if (!user || user.isActive === false) {
      throw new AppError(401, "UNAUTHORIZED", "Unauthorized");
    }
    return safeUser(user);
  }
}
