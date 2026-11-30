
const Lending = require("../models/Lending");
const Item = require("../models/Item");
const User = require("../models/User");
const Notification = require("../models/Notification");
const mongoose = require("mongoose");
const crypto = require("crypto");

const notify = async (details) => {
    try { await Notification.create(details); }
    catch (error) { console.error("Could not create notification:", error.message); }
};

// CREATE A LENDING RECORD
const createLending = async (req, res) => {
    try {
        const { itemId, expectedReturnDate } = req.body;
        const borrowerEmail = typeof req.body.borrowerEmail === "string" ? req.body.borrowerEmail.trim().toLowerCase() : "";

        if (!itemId || !borrowerEmail || !expectedReturnDate) {
            return res.status(400).json({
                message: "Please provide all required details"
            });
        }

        const returnDate = new Date(expectedReturnDate);

        if (isNaN(returnDate.getTime()) || returnDate <= new Date()) {
            return res.status(400).json({
                message: "Please provide a valid future return date"
            });
        }

        const borrower = await User.findOne({ email: borrowerEmail });

        if (!borrower) {
            return res.status(404).json({
                message: "Borrower not found"
            });
        }

        if (borrower._id.toString() === req.user.id) {
            return res.status(400).json({
                message: "You cannot lend an item to yourself"
            });
        }

        if (!mongoose.isValidObjectId(itemId)) {
            return res.status(404).json({ message: "Item not found or is already lent" });
        }
        const qrToken = crypto.randomBytes(32).toString("hex");
        const session = await mongoose.startSession();
        let item;
        let lending;
        try {
            await session.withTransaction(async () => {
                item = await Item.findOneAndUpdate(
                    { _id: itemId, owner: req.user.id, availability: "available" },
                    { $set: { availability: "lent" } },
                    { new: true, session }
                );
                if (!item) {
                    const error = new Error("Item not found or is already lent");
                    error.statusCode = 404;
                    throw error;
                }

                [lending] = await Lending.create([{
                    item: item._id,
                    lender: req.user.id,
                    borrower: borrower._id,
                    expectedReturnDate: returnDate,
                    status: "lent",
                    qrToken
                }], { session });
                await Notification.create([{
                    recipient: borrower._id,
                    message: `${req.user.name} lent you “${item.name}”. Please confirm you received it.`,
                    type: "general",
                    relatedLending: lending._id
                }], { session });
            });
        } finally {
            await session.endSession();
        }

        res.status(201).json({
            message: "Item lent successfully",
            lending: { ...lending.toObject(), qrToken: undefined }
        });

    } catch (error) {
        console.error("Failed to create lending record:", error.message);
        res.status(error.statusCode || 500).json({ message: error.statusCode ? error.message : "Failed to create lending record. Please try again." });
    }
};


// GET LENDING RECORDS
const getLendings = async (req, res) => {
    try {
        const lendings = await Lending.find({
            $or: [
                { lender: req.user.id },
                { borrower: req.user.id }
            ]
        })
        .select("+qrToken")
        .populate("item", "name category")
        .populate("lender", "name email")
        .populate("borrower", "name email")
        .sort({ createdAt: -1 });

        // Send QR token only to borrower
        const safeLendings = lendings.map((lending) => {
            const data = lending.toObject();

            if (
                !lending.borrower ||
                lending.borrower._id.toString() !== req.user.id
            ) {
                delete data.qrToken;
            }

            return data;
        });

        res.status(200).json({
            count: safeLendings.length,
            lendings: safeLendings
        });

    } catch (error) {
        console.error("Failed to fetch lending records:", error.message);
        res.status(500).json({
            message: "Failed to fetch lending records",
        });
    }
};


// CONFIRM ITEM RETURN
const confirmReturn = async (req, res) => {
    try {
        const { qrToken } = req.body;

        if (!qrToken) {
            return res.status(400).json({
                message: "QR token is required"
            });
        }

        const session = await mongoose.startSession();
        let lending;
        let updated;
        try {
            await session.withTransaction(async () => {
                lending = await Lending.findOne({ qrToken, status: "lent" }).select("+qrToken").session(session);
                if (!lending) {
                    const error = new Error("Invalid QR code");
                    error.statusCode = 404;
                    throw error;
                }
                if (lending.lender.toString() !== req.user.id) {
                    const error = new Error("Only the lender can confirm the return");
                    error.statusCode = 403;
                    throw error;
                }

                updated = await Lending.findOneAndUpdate(
                    { _id: lending._id, lender: req.user.id, status: "lent", qrToken },
                    { $set: { status: "returned", returnedAt: new Date() }, $unset: { qrToken: 1 } },
                    { new: true, session }
                );
                if (!updated) {
                    const error = new Error("This return was already confirmed. Refresh and check the record.");
                    error.statusCode = 409;
                    throw error;
                }

                const releasedItem = await Item.findOneAndUpdate(
                    { _id: lending.item, owner: req.user.id, availability: "lent" },
                    { $set: { availability: "available" } },
                    { new: true, session }
                );
                if (!releasedItem) throw new Error("The lent item could not be released");
                await Notification.create([{
                    recipient: lending.borrower,
                    message: "The lender confirmed your item was returned.",
                    type: "return",
                    relatedLending: lending._id
                }], { session });
            });
        } finally {
            await session.endSession();
        }

        res.status(200).json({
            message: "Item return confirmed successfully",
            lending: updated
        });

    } catch (error) {
        console.error("Failed to confirm return:", error.message);
        res.status(error.statusCode || 500).json({
            message: error.statusCode ? error.message : "Failed to confirm return",
        });
    }
};


// BORROWER ACKNOWLEDGES ITEM RECEIPT
const acknowledgeLending = async (req, res) => {
    try {
        const lending = await Lending.findOneAndUpdate(
            { _id: req.params.id, borrower: req.user.id, status: "lent", borrowerAcknowledged: false },
            { $set: { borrowerAcknowledged: true } },
            { new: true }
        );
        if (!lending) return res.status(409).json({ message: "This item is unavailable or has already been acknowledged." });
        await notify({ recipient: lending.lender, message: `${req.user.name} confirmed receiving the item.`, type: "general", relatedLending: lending._id });

        res.status(200).json({
            message: "Item receipt acknowledged successfully",
            lending
        });

    } catch (error) {
        console.error("Failed to acknowledge item:", error.message);
        res.status(500).json({
            message: "Failed to acknowledge item",
        });
    }
};


// BORROWER REQUESTS RETURN DATE EXTENSION
const requestExtension = async (req, res) => {
    try {
        const { requestedReturnDate } = req.body;

        if (
            !requestedReturnDate ||
            isNaN(new Date(requestedReturnDate).getTime())
        ) {
            return res.status(400).json({
                message: "Please provide a valid requested return date"
            });
        }

        const lending = await Lending.findOne({
            _id: req.params.id,
            borrower: req.user.id
        });

        if (!lending) {
            return res.status(404).json({
                message: "Lending record not found"
            });
        }

        if (lending.status === "returned") {
            return res.status(400).json({
                message: "Item has already been returned"
            });
        }

        if (lending.extensionStatus === "pending") {
            return res.status(400).json({
                message: "An extension request is already pending"
            });
        }

        const newDate = new Date(requestedReturnDate);

        if (
            newDate <= lending.expectedReturnDate ||
            newDate <= new Date()
        ) {
            return res.status(400).json({
                message: "New return date must be later than the current return date and today"
            });
        }

        const updated = await Lending.findOneAndUpdate(
            { _id: lending._id, borrower: req.user.id, status: "lent", extensionStatus: { $ne: "pending" }, expectedReturnDate: lending.expectedReturnDate },
            { $set: { requestedReturnDate: newDate, extensionRequestedAt: new Date(), extensionStatus: "pending" } },
            { new: true }
        );
        if (!updated) return res.status(409).json({ message: "The return date changed or another request is pending. Refresh and try again." });
        await notify({ recipient: updated.lender, message: `${req.user.name} requested a later return date.`, type: "extension", relatedLending: updated._id });

        res.status(200).json({
            message: "Extension request submitted successfully",
            lending: updated
        });

    } catch (error) {
        console.error("Failed to request extension:", error.message);
        res.status(500).json({
            message: "Failed to request extension",
        });
    }
};


// LENDER APPROVES OR REJECTS EXTENSION
const respondToExtension = async (req, res) => {
    try {
        const { action } = req.body;

        if (!["approved", "rejected"].includes(action)) {
            return res.status(400).json({
                message: "Action must be approved or rejected"
            });
        }

        const lending = await Lending.findOne({
            _id: req.params.id,
            lender: req.user.id
        });

        if (!lending) {
            return res.status(404).json({
                message: "Lending record not found"
            });
        }

        if (lending.status === "returned") {
            return res.status(400).json({
                message: "Item has already been returned"
            });
        }

        if (lending.extensionStatus !== "pending") {
            return res.status(400).json({
                message: "No pending extension request found"
            });
        }

        const updates = { extensionStatus: action };
        if (action === "approved") updates.expectedReturnDate = lending.requestedReturnDate;
        const updated = await Lending.findOneAndUpdate(
            { _id: lending._id, lender: req.user.id, status: "lent", extensionStatus: "pending" },
            { $set: updates },
            { new: true }
        );
        if (!updated) return res.status(409).json({ message: "This extension request has already been answered." });
        await notify({ recipient: updated.borrower, message: action === "approved" ? `Your new return date was approved: ${new Date(updated.expectedReturnDate).toLocaleDateString()}.` : "Your request for a later return date was declined.", type: "extension", relatedLending: updated._id });

        res.status(200).json({
            message: `Extension request ${action} successfully`,
            lending: updated
        });

    } catch (error) {
        console.error("Failed to respond to extension:", error.message);
        res.status(500).json({
            message: "Failed to respond to extension request",
        });
    }
};


module.exports = {
    createLending,
    getLendings,
    confirmReturn,
    acknowledgeLending,
    requestExtension,
    respondToExtension
};
