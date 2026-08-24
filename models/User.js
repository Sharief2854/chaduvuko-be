const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            default:""
        },

        email: {
            type: String,
            required: true,
            unique: true,
        },
        password: {
            type: String,
            default: ""
        },
        role: {
            type: String,
            enum: ["student", "admin", "trainer"],
            default: "admin",
        },
        isActive:{
            type:Boolean,
            default:true
        },
        googleId: {
            type: String,
            default: null,
        },
        authProvider: {
            type: String,
            enum: ["local", "google"],
            default: "local",
        },
        avatar: {
            type: String,
            default: null,
        },
        avatarPublicId: {
            type: String,
            default: null,
        },
        bio: {
            type: String,
            default: "",
            maxlength: 500,
        },
        phone: {
            type: String,
            default: "",
        },
        location: {
            type: String,
            default: "",
        },
        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Batch",
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("User", userSchema);