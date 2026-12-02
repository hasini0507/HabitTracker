
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    // Basic account information
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false,
    },

    // Profile information
    avatar: {
      type: String,
      default: "",
    },

    avatarColor: {
      type: String,
      default: "#7c3aed",
      match: /^#[0-9a-fA-F]{6}$/,
    },

    username: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 24,
      match: /^[a-z0-9_]+$/,
    },

    bio: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },

    // Account preferences
    morningMotivation: {
      type: Boolean,
      default: true,
    },

    timezone: {
      type: String,
      default: "UTC",
      trim: true,
      maxlength: 100,
      validate: {
        validator: function (value) {
          try {
            new Intl.DateTimeFormat("en-US", {
              timeZone: value,
            });
            return true;
          } catch {
            return false;
          }
        },
        message: "Invalid timezone.",
      },
    },
// JWT session security
tokenVersion: {
  type: Number,
  default: 0,
  min: 0,
},
    // Password recovery
    resetPasswordToken: {
      type: String,
      select: false,
    },

    resetPasswordExpires: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

// Hash password before saving
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 12);
});

// Compare password securely
userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

// Remove sensitive information from API responses
userSchema.methods.toJSON = function () {
  const value = this.toObject();

  delete value.password;
  delete value.resetPasswordToken;
  delete value.resetPasswordExpires;
  delete value.tokenVersion;

  return value;
};

export default mongoose.model("User", userSchema);
