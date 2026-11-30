
const cron = require("node-cron");
const Lending = require("../models/Lending");
const Notification = require("../models/Notification");

// Run every day at 9:00 AM
const startReminderJob = () => {
    cron.schedule("0 9 * * *", async () => {
        try {
            console.log("Checking lending records for reminders...");

            const now = new Date();

            const dateParts = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Kolkata",
                year: "numeric",
                month: "2-digit",
                day: "2-digit"
            }).formatToParts(now).reduce((parts, part) => {
                parts[part.type] = part.value;
                return parts;
            }, {});
            const startOfToday = new Date(`${dateParts.year}-${dateParts.month}-${dateParts.day}T00:00:00+05:30`);
            const tomorrow = new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000);
            const dayAfterTomorrow = new Date(tomorrow.getTime() + 24 * 60 * 60 * 1000);

            const lendings = await Lending.find({
                status: "lent",
                expectedReturnDate: { $lt: dayAfterTomorrow },
                $or: [
                    { lastReminderDate: null },
                    { lastReminderDate: { $lt: startOfToday } }
                ]
            });

            let remindersClaimed = 0;
            for (const candidate of lendings) {
                const lending = await Lending.findOneAndUpdate({
                    _id: candidate._id,
                    status: "lent",
                    $or: [
                        { lastReminderDate: null },
                        { lastReminderDate: { $lt: startOfToday } }
                    ]
                }, { $set: { lastReminderDate: now } }, { new: true });
                if (!lending) continue;
                remindersClaimed += 1;

                const isOverdue = lending.expectedReturnDate < startOfToday;
                const isDueToday = lending.expectedReturnDate < tomorrow;

                const message = isOverdue
                    ? "Your borrowed item is overdue. Please return it as soon as possible."
                    : isDueToday
                        ? "Your borrowed item is due today. Please remember to return it."
                        : "Your borrowed item is due tomorrow. Please remember to return it.";

                await Notification.create([
                    {
                        recipient: lending.borrower,
                        message,
                        type: "reminder",
                        relatedLending: lending._id
                    },
                    {
                        recipient: lending.lender,
                        message: isOverdue
                            ? "An item you lent is overdue."
                            : isDueToday
                                ? "An item you lent is due today."
                                : "An item you lent is due tomorrow.",
                        type: "reminder",
                        relatedLending: lending._id
                    }
                ]);
            }

            console.log(`${remindersClaimed} reminders created.`);

        } catch (error) {
            console.error("Reminder job failed:", error.message);
        }
    }, {
        timezone: "Asia/Kolkata"
    });
};

module.exports = startReminderJob;
