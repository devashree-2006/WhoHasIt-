
const Item = require("../models/Item");

// ADD ITEM
const addItem = async (req, res) => {
    try {
        const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
        const description = typeof req.body.description === "string" ? req.body.description.trim() : "";
        const category = typeof req.body.category === "string" ? req.body.category.trim() : "";

        if (!name || name.length > 120 || !category || category.length > 60 || description.length > 1000) {
            return res.status(400).json({
                message: "Item name and category are required"
            });
        }

        const item = await Item.create({
            name,
            description,
            category,
            owner: req.user.id
        });

        res.status(201).json({
            message: "Item added successfully",
            item
        });

    } catch (error) {
        console.error("Failed to add item:", error.message);
        res.status(500).json({ message: "Failed to add item. Please try again." });
    }
};


// GET ALL ITEMS OF LOGGED-IN USER
const getItems = async (req, res) => {
    try {
        const items = await Item.find({
            owner: req.user.id
        });

        res.status(200).json({
            count: items.length,
            items
        });

    } catch (error) {
        console.error("Failed to fetch items:", error.message);
        res.status(500).json({ message: "Failed to load your items. Please try again." });
    }
};

// UPDATE ITEM
const updateItem = async (req, res) => {
    try {
        const { name, description, category } = req.body;

        const updates = {};

        if (name !== undefined) updates.name = name;
        if (description !== undefined) updates.description = description;
        if (category !== undefined) updates.category = category;

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No valid fields provided for update"
            });
        }
        if ((updates.name !== undefined && (typeof updates.name !== "string" || !updates.name.trim() || updates.name.length > 120)) ||
            (updates.category !== undefined && (typeof updates.category !== "string" || !updates.category.trim() || updates.category.length > 60)) ||
            (updates.description !== undefined && (typeof updates.description !== "string" || updates.description.length > 1000))) {
            return res.status(400).json({ message: "Check the item details and try again." });
        }

        const updatedItem = await Item.findOneAndUpdate(
            {
                _id: req.params.id,
                owner: req.user.id
            },
            updates,
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedItem) {
            return res.status(404).json({
                message: "Item not found"
            });
        }

        res.status(200).json({
            message: "Item updated successfully",
            item: updatedItem
        });

    } catch (error) {
        console.error("Failed to update item:", error.message);
        res.status(500).json({ message: "Failed to update item. Please try again." });
    }
};




// DELETE ITEM
const deleteItem = async (req, res) => {
    try {
        const item = await Item.findOne({ _id: req.params.id, owner: req.user.id });

        if (!item) {
            return res.status(404).json({
                message: "Item not found"
            });
        }

        if (item.availability === "lent") {
            return res.status(400).json({
                message: "Cannot delete an item while it is lent"
            });
        }

        const deletedItem = await Item.findOneAndDelete({
            _id: item._id,
            owner: req.user.id,
            availability: "available"
        });
        if (!deletedItem) {
            return res.status(409).json({ message: "This item is no longer available to remove. Refresh and try again." });
        }

        res.status(200).json({
            message: "Item deleted successfully"
        });

    } catch (error) {
        console.error("Failed to delete item:", error.message);
        res.status(500).json({ message: "Failed to remove item. Please try again." });
    }
};

module.exports = {
    addItem,
    getItems,
    updateItem,
    deleteItem
};
